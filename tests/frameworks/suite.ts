import { describe, expect, it } from 'vitest'
import { createCacheHelpers, type CacheClient, type CacheHelpers } from '../../src'

interface Tag { id: number, name: string }
export interface Menu { id: number, name: string, parent_id: number | null, items: Menu[], tags: Tag[] }

const menu = (id: number, name: string, parent_id: number | null, items: Menu[] = []): Menu =>
    ({ id, name, parent_id, items, tags: [{ id: 1, name: `${name}-tag` }] })

export const menusQuery = {
    queryKey: ['menus'],
    queryFn: async () => [menu(1, 'admin', null, [menu(2, 'users', 1, [menu(3, 'roles', 2)])])],
    staleTime: Infinity,
}

/** What each framework renders: every name in the tree. Nothing forces a render, so it shows only what was noticed */
export const outline = (menus: readonly Menu[] | undefined): string => menus
    ? menus.map(item => `${item.name}[${item.tags.map(tag => tag.name)}](${outline(item.items)})`).join(' ')
    : 'loading'

const changes: [string, (menus: CacheHelpers<Menu>) => void, string][] = [
    ['update', menus => menus.update({ id: 3, name: 'changed' }), 'admin[admin-tag](users[users-tag](changed[roles-tag]()))'],
    ['upsert', menus => menus.upsert(menu(4, 'added', 3)), 'admin[admin-tag](users[users-tag](roles[roles-tag](added[added-tag]())))'],
    ['remove', menus => menus.remove(3), 'admin[admin-tag](users[users-tag]())'],
    ['change within an item', menus => menus.within(3, 'tags').update({ id: 1, name: 'x' }), 'admin[admin-tag](users[users-tag](roles[x]()))'],
]

interface Mounted {
    client: CacheClient
    text: () => string | null
    unmount: () => void
}

/** Checks that a change deep in the cache reaches the screen, in a component that renders outline() of menusQuery */
export const testRendering = (framework: string, mount: () => Mounted) => describe(framework, () => {
    it.each(changes)('renders a nested %s', async (_, change, expected) => {
        const { client, text, unmount } = mount()
        await expect.poll(text).toBe('admin[admin-tag](users[users-tag](roles[roles-tag]()))')

        change(createCacheHelpers<Menu>(client, ['menus'], { tree: { children: 'items', parentId: 'parent_id' } }))
        await expect.poll(text).toBe(expected)

        unmount()
    })
})
