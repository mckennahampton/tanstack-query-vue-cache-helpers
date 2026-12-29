import { QueryClient } from '@tanstack/query-core'
import { describe, expect, it, vi } from 'vitest'
import { createCacheHelpers, type ListOptions, type QueryOptions } from '../index'

interface Post { id: number, title: string }
interface User { id: number, name: string, email?: string, posts?: Post[] }
interface Menu { id: number, name: string, parent_id?: number | null, items?: Menu[] }

// Frozen data throws if anything tries to change it in place
const freeze = <V>(value: V): V => {
    if (typeof value === 'object' && value !== null) {
        Object.values(value).forEach(freeze)
        Object.freeze(value)
    }

    return value
}

const setup = <T extends object>(data: T[] | undefined, options?: ListOptions<T>) => {
    const queryClient = new QueryClient()
    if (data) queryClient.setQueryData(['list'], freeze(data))

    return {
        queryClient,
        helpers: createCacheHelpers<T>(queryClient, ['list'], options),
        cached: () => queryClient.getQueryData<T[]>(['list'])!,
    }
}

const users = (): User[] => [
    { id: 1, name: 'Ada', email: 'ada@example.com', posts: [{ id: 10, title: 'One' }, { id: 11, title: 'Two' }] },
    { id: 2, name: 'Grace' },
]

const menus = (): Menu[] => [
    { id: 1, name: 'Admin', parent_id: null, items: [
        { id: 2, name: 'Users', parent_id: 1, items: [{ id: 3, name: 'Roles', parent_id: 2, items: [] }] },
    ] },
    { id: 4, name: 'Sales', parent_id: null },
]
const tree = { children: 'items', parentId: 'parent_id' } as const

const outline = (list: Menu[]): unknown[] => list.map(menu => menu.items?.length ? [menu.name, outline(menu.items)] : menu.name)

describe('a list', () => {
    it('upsert merges into cached items and adds new ones at the start', () => {
        const { helpers, cached } = setup(users())
        helpers.upsert([{ id: 3, name: 'Alan' }, { id: 2, name: 'Grace H' }, { id: 4, name: 'Edsger' }])

        expect(cached().map(user => user.name)).toEqual(['Alan', 'Edsger', 'Ada', 'Grace H'])
    })

    it('upsert can add at the end', () => {
        const { helpers, cached } = setup(users())
        helpers.upsert({ id: 3, name: 'Alan' }, { at: 'end' })

        expect(cached().map(user => user.id)).toEqual([1, 2, 3])
    })

    it('upsert never adds the same id twice', () => {
        const { helpers, cached } = setup(users())
        helpers.upsert([{ id: 3, name: 'First' }, { id: 3, name: 'Last' }])
        helpers.upsert({ id: 3, name: 'Again' })

        expect(cached().filter(user => user.id === 3)).toEqual([{ id: 3, name: 'Again' }])
    })

    it('update merges, so fields the server left out are kept', () => {
        const { helpers, cached } = setup(users())
        helpers.update({ id: 1, name: 'Ada L' })

        expect(cached()[0]).toEqual({ ...users()[0], name: 'Ada L' })
    })

    it('update ignores items that are not cached', () => {
        const { helpers, cached } = setup(users())
        helpers.update([{ id: 99, name: 'Nobody' }, { name: 'No id' }])

        expect(cached()).toEqual(users())
    })

    it('remove takes one id or several, as numbers or strings', () => {
        const { helpers, cached } = setup([...users(), { id: 3, name: 'Alan' }])
        helpers.remove('2')
        expect(cached().map(user => user.id)).toEqual([1, 3])

        helpers.remove([1, 3])
        expect(cached()).toEqual([])
    })

    it('uses another id property, or a function', () => {
        const byCode = setup([{ code: 'a', n: 1 }], { id: 'code' })
        byCode.helpers.upsert({ code: 'a', n: 2 })
        expect(byCode.cached()).toEqual([{ code: 'a', n: 2 }])

        const byPair = setup([{ warehouse: 1, bin: 'x', n: 1 }], { id: row => `${row.warehouse}-${row.bin}` })
        byPair.helpers.upsert([{ warehouse: 1, bin: 'x', n: 2 }, { warehouse: 2, bin: 'x', n: 3 }])
        expect(byPair.cached().map(row => row.n)).toEqual([3, 2])
    })

    it('never matches items that have no id', () => {
        const { helpers, cached } = setup<{ id?: number, name: string }>([{ name: 'Draft' }])
        helpers.update({ name: 'Changed' })
        helpers.upsert({ name: 'Second draft' })

        expect(cached().map(item => item.name)).toEqual(['Second draft', 'Draft'])
    })

    it('stays sorted after adding and updating', () => {
        const { helpers, cached } = setup(users(), { sort: (a, b) => a.name.localeCompare(b.name) })
        helpers.upsert({ id: 3, name: 'Barbara' })
        expect(cached().map(user => user.name)).toEqual(['Ada', 'Barbara', 'Grace'])

        helpers.update({ id: 1, name: 'Zed' })
        expect(cached().map(user => user.name)).toEqual(['Barbara', 'Grace', 'Zed'])
    })
})

describe('a list within an item', () => {
    it('upserts, updates and removes', () => {
        const { helpers, cached } = setup(users())
        const posts = helpers.within(1, 'posts')

        posts.upsert({ id: 12, title: 'Three' }, { at: 'end' })
        posts.update({ id: 10, title: 'One!' })
        posts.remove(11)

        expect(cached()[0].posts).toEqual([{ id: 10, title: 'One!' }, { id: 12, title: 'Three' }])
        expect(cached()[1]).toEqual(users()[1])
    })

    it('leaves a list that has not been loaded alone', () => {
        const { helpers, cached } = setup(users())
        helpers.within(2, 'posts').upsert({ id: 12, title: 'Three' })

        expect(cached()).toEqual(users())
    })

    it('reaches items at any depth of a tree, and can be nested', () => {
        interface Tag { id: number, name: string }
        interface Folder { id: number, parent?: number, folders?: Folder[], files?: { id: number, tags: Tag[] }[] }
        const { helpers, cached } = setup<Folder>(
            [{ id: 1, folders: [{ id: 2, parent: 1, files: [{ id: 5, tags: [] }] }] }],
            { tree: { children: 'folders', parentId: 'parent' } },
        )
        helpers.within(2, 'files').within(5, 'tags').upsert({ id: 9, name: 'new' })

        expect(cached()[0].folders![0].files![0].tags).toEqual([{ id: 9, name: 'new' }])
    })
})

describe('a tree', () => {
    it('updates and removes at any depth', () => {
        const { helpers, cached } = setup(menus(), { tree })
        helpers.update({ id: 3, name: 'Permissions' })
        expect(outline(cached())).toEqual([['Admin', [['Users', ['Permissions']]]], 'Sales'])

        helpers.remove(2)
        expect(outline(cached())).toEqual(['Admin', 'Sales'])
    })

    it('adds under the parent, or at the top level without one', () => {
        const { helpers, cached } = setup(menus(), { tree })
        helpers.upsert([
            { id: 5, name: 'Groups', parent_id: 2 },
            { id: 6, name: 'Quotes', parent_id: 4 },
            { id: 7, name: 'Home', parent_id: null },
        ])

        expect(outline(cached())).toEqual(['Home', ['Admin', [['Users', ['Groups', 'Roles']]]], ['Sales', ['Quotes']]])
    })

    it('adds a parent and its children together, in any order', () => {
        const { helpers, cached } = setup(menus(), { tree })
        helpers.upsert([
            { id: 7, name: 'Leaf', parent_id: 6 },
            { id: 6, name: 'Branch', parent_id: 5 },
            { id: 5, name: 'Root', parent_id: null },
        ])

        expect(outline(cached())[0]).toEqual(['Root', [['Branch', ['Leaf']]]])
    })

    it('moves an item with its children when its parent changes', () => {
        const { helpers, cached } = setup(menus(), { tree })
        helpers.update([{ id: 2, parent_id: 4 }, { id: 3, name: 'Permissions' }])
        expect(outline(cached())).toEqual(['Admin', ['Sales', [['Users', ['Permissions']]]]])

        helpers.upsert({ id: 3, name: 'Permissions', parent_id: null }, { at: 'end' })
        expect(outline(cached())).toEqual(['Admin', ['Sales', ['Users']], 'Permissions'])
    })

    it('ignores a new item whose parent is not cached', () => {
        const { helpers, cached } = setup(menus(), { tree })
        helpers.upsert({ id: 8, name: 'Orphan', parent_id: 99 })

        expect(cached()).toEqual(menus())
    })

    it('stays sorted at every level', () => {
        const { helpers, cached } = setup(menus(), { tree, sort: (a, b) => a.name.localeCompare(b.name) })
        helpers.upsert([{ id: 5, name: 'Audit', parent_id: 1 }, { id: 6, name: 'Zones', parent_id: 1 }])
        helpers.update({ id: 1, name: 'Tools' })

        expect(outline(cached())).toEqual(['Sales', ['Tools', ['Audit', ['Users', ['Roles']], 'Zones']]])
    })
})

describe('references', () => {
    it('replaces everything above a change and nothing else', () => {
        const { helpers, cached } = setup(menus(), { tree })
        const before = cached()
        helpers.update({ id: 3, name: 'Permissions' })
        const after = cached()

        expect(after).not.toBe(before)
        expect(after[0]).not.toBe(before[0])
        expect(after[0].items![0]).not.toBe(before[0].items![0])
        expect(after[0].items![0].items![0]).not.toBe(before[0].items![0].items![0])
        expect(after[1]).toBe(before[1])
    })

    it('does not touch the query when nothing changed', () => {
        const { queryClient, helpers } = setup(menus(), { tree })
        const listener = vi.fn()
        queryClient.getQueryCache().subscribe(listener)

        helpers.remove(99)
        helpers.update({ id: 99, name: 'Nobody' })
        helpers.within(99, 'items').remove(1)

        expect(listener).not.toHaveBeenCalled()
    })
})

describe('queries it cannot change', () => {
    it('leaves a query that has not loaded alone', () => {
        const { queryClient, helpers } = setup<User>(undefined)
        helpers.upsert({ id: 1, name: 'Ada' })

        expect(queryClient.getQueryData(['list'])).toBeUndefined()
    })

    it('says so when the query does not hold a list', () => {
        const { queryClient, helpers } = setup<User>(undefined)
        queryClient.setQueryData(['list'], { results: users(), total: 2 })

        expect(() => helpers.remove(1)).toThrow('no list in the "list" query')
    })
})

describe('a paginated query', () => {
    const paginated = (listKey?: string) => {
        const queryClient = new QueryClient()
        queryClient.setQueryData(['list'], freeze({ [listKey ?? 'data']: users(), total: 40, current_page: 1 }))

        return { queryClient, helpers: createCacheHelpers<User>(queryClient, ['list'], { listKey }) }
    }

    it('changes the list and keeps the rest of the response', () => {
        const { queryClient, helpers } = paginated()
        helpers.update({ id: 2, name: 'Grace H' })
        helpers.within(1, 'posts').remove(10)
        helpers.upsert({ id: 3, name: 'Alan' }, { at: 'end' })

        expect(queryClient.getQueryData(['list'])).toEqual({
            data: [{ ...users()[0], posts: [{ id: 11, title: 'Two' }] }, { id: 2, name: 'Grace H' }, { id: 3, name: 'Alan' }],
            total: 40,
            current_page: 1,
        })
    })

    it('finds the list under another key', () => {
        const { queryClient, helpers } = paginated('results')
        helpers.remove(1)

        expect(queryClient.getQueryData(['list'])).toEqual({ results: [users()[1]], total: 40, current_page: 1 })
    })
})

describe('an infinite query', () => {
    type Row = { id: number, name: string, parent_id?: number | null, items?: Row[] }
    const row = (id: number, name = `row ${id}`): Row => ({ id, name })

    const infinite = (pages: unknown[], options?: QueryOptions<Row>) => {
        const queryClient = new QueryClient()
        queryClient.setQueryData(['list'], freeze({ pages, pageParams: pages.map((_, index) => index) }))

        return {
            helpers: createCacheHelpers<Row>(queryClient, ['list'], options),
            cached: () => queryClient.getQueryData<{ pages: any[], pageParams: number[] }>(['list'])!,
        }
    }

    it('updates and removes on whichever page an item is, and leaves the other pages alone', () => {
        const { helpers, cached } = infinite([[row(1), row(2)], [row(3), row(4)], [row(5)]])
        const before = cached()
        helpers.update({ id: 4, name: 'changed' })
        helpers.remove(3)

        expect(cached().pages).toEqual([[row(1), row(2)], [row(4, 'changed')], [row(5)]])
        expect(cached().pages[0]).toBe(before.pages[0])
        expect(cached().pages[2]).toBe(before.pages[2])
        expect(cached().pageParams).toEqual([0, 1, 2])
    })

    it('adds to the first or last page, and never an item another page has', () => {
        const { helpers, cached } = infinite([{ data: [row(1)], next: 2 }, { data: [row(2)], next: null }])
        helpers.upsert([row(3), row(2, 'changed')])
        helpers.upsert(row(4), { at: 'end' })

        expect(cached().pages).toEqual([
            { data: [row(3), row(1)], next: 2 },
            { data: [row(2, 'changed'), row(4)], next: null },
        ])
    })

    it('sorts the pages as one list and keeps their sizes', () => {
        const { helpers, cached } = infinite([[row(1, 'b'), row(2, 'd')], [row(3, 'f')]], {
            sort: (a, b) => a.name.localeCompare(b.name),
        })
        helpers.upsert(row(4, 'e'))
        expect(cached().pages.map(page => page.map((item: Row) => item.name))).toEqual([['b', 'd', 'e'], ['f']])

        helpers.update({ id: 1, name: 'z' })
        expect(cached().pages.map(page => page.map((item: Row) => item.name))).toEqual([['d', 'e', 'f'], ['z']])
    })

    it('moves an item of a tree to a parent on another page', () => {
        const { helpers, cached } = infinite(
            [[{ ...row(1), items: [{ ...row(2), parent_id: 1 }] }], [{ ...row(3), items: [] }]],
            { tree: { children: 'items', parentId: 'parent_id' } },
        )
        helpers.update({ id: 2, parent_id: 3 })

        expect(cached().pages).toEqual([[{ ...row(1), items: [] }], [{ ...row(3), items: [{ ...row(2), parent_id: 3 }] }]])
    })
})
