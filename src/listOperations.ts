import { type ListOptions, type UpsertOptions } from './types'

type Position = NonNullable<UpsertOptions['at']>

/** Ids are compared as strings, so an id from a route ('5') matches one from an API (5) */
export const toKey = (id: unknown): string | null => id === null || id === undefined ? null : String(id)

/**
 * The changes the cache helpers make, as pure functions from one set of pages to the next. Only an infinite query has
 * more than one page: any other list is a single page.
 *
 * None of them touch the pages they're given. An item that changes is copied, along with every list and item above it,
 * because the framework only re-renders when it's handed a new reference. Everything else keeps the reference it
 * had, and a change that affects nothing returns the original pages.
 */
export const listOperations = <T extends object>({ id = 'id' as keyof T, tree, sort }: ListOptions<T>) => {
    const keyOf = (item: Partial<T>) => toKey(typeof id === 'function' ? id(item as T) : item[id])

    // An empty parent id (null, undefined, 0 or '') means the item is at the top level
    const parentKeyOf = (item: Partial<T>) => tree && item[tree.parentId] ? String(item[tree.parentId]) : null

    const childrenOf = (item: T): T[] | null => {
        const children = tree && item[tree.children]

        return Array.isArray(children) ? children : null
    }

    /** Pass every item, at every depth, through fn. Returning null removes the item. Children go before parents */
    const mapItems = (list: T[], fn: (item: T) => T | null): T[] => {
        let changed = false
        const next: T[] = []

        for (const item of list) {
            const children = childrenOf(item)
            const nextChildren = children && mapItems(children, fn)
            const mapped = fn(nextChildren === children ? item : { ...item, [tree!.children]: nextChildren })

            if (mapped !== item) changed = true
            if (mapped) next.push(mapped)
        }

        if (!changed) return list

        return sort ? next.sort(sort) : next
    }

    const place = (list: T[], items: T[], at: Position): T[] => {
        const next = at === 'end' ? [...list, ...items] : [...items, ...list]

        return sort ? next.sort(sort) : next
    }

    const mapPages = (pages: T[][], fn: (item: T) => T | null): T[][] => {
        const next = pages.map(page => mapItems(page, fn))

        return next.some((page, index) => page !== pages[index]) ? next : pages
    }

    /** Sort the pages as one list, keeping each page's size */
    const sortPages = (pages: T[][]): T[][] => {
        if (!sort || pages.length < 2) return pages

        const items = pages.flat().sort(sort)
        let start = 0

        return pages.map(page => items.slice(start, start += page.length))
    }

    /** Add items without checking whether they're already there. In a tree, each goes under its parent */
    const insert = (pages: T[][], items: T[], at: Position): T[][] => {
        const topLevel: T[] = []
        const waiting = new Map<string, T[]>()

        for (const item of items) {
            const parentKey = parentKeyOf(item)
            if (parentKey === null) topLevel.push(item)
            else waiting.set(parentKey, [...(waiting.get(parentKey) ?? []), item])
        }

        const target = at === 'end' ? pages.length - 1 : 0
        let next = topLevel.length > 0
            ? pages.map((page, index) => index === target ? place(page, topLevel, at) : page)
            : pages

        // A new item's parent can be new as well, so keep going for as long as parents turn up
        while (waiting.size > 0) {
            const placed: string[] = []

            next = mapPages(next, item => {
                const key = keyOf(item)
                const children = key === null ? undefined : waiting.get(key)
                if (!children) return item

                placed.push(key!)

                return { ...item, [tree!.children]: place(childrenOf(item) ?? [], children, at) }
            })

            if (placed.length === 0) break
            placed.forEach(key => waiting.delete(key))
        }

        return next
    }

    const applyChanges = (pages: T[][], items: Partial<T>[], at: Position): T[][] => {
        const changes = new Map(items.map(item => [keyOf(item), item]))
        changes.delete(null)

        const moved: T[] = []
        const next = mapPages(pages, item => {
            const change = changes.get(keyOf(item))
            if (!change) return item

            const merged = { ...item, ...change }
            const hasMoved = tree
                && tree.parentId in item
                && tree.parentId in change
                && parentKeyOf(item) !== parentKeyOf(change)

            if (!hasMoved) return merged

            moved.push(merged)

            return null
        })

        return moved.length > 0 ? insert(next, moved, at) : next
    }

    const settle = (pages: T[][], next: T[][]) => next === pages ? pages : sortPages(next)

    const update = (pages: T[][], items: Partial<T>[]) => settle(pages, applyChanges(pages, items, 'start'))

    const upsert = (pages: T[][], items: T[], at: Position) => {
        const cached = new Set<string | null>()
        mapPages(pages, item => {
            cached.add(keyOf(item))

            return item
        })
        cached.delete(null)

        const added = items.filter(item => {
            const key = keyOf(item)
            if (cached.has(key)) return false
            if (key !== null) cached.add(key)

            return true
        })

        return settle(pages, applyChanges(insert(pages, added, at), items, at))
    }

    const remove = (pages: T[][], ids: unknown[]) => {
        const keys = new Set(ids.map(toKey))
        keys.delete(null)

        return settle(pages, mapPages(pages, item => keys.has(keyOf(item)) ? null : item))
    }

    return { keyOf, mapPages, update, upsert, remove }
}
