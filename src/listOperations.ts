/**
 * Works out what a cached list looks like after a change. createCacheHelpers runs these each time a helper is called,
 * and takes care of the query around the list: reading it from the cache, and putting the result back.
 *
 * They exist because changing a cached item in place updates the cache but not the screen. A framework re-renders when
 * it's handed a new reference, so an item that changes is copied, along with every list and item above it. Everything
 * else keeps the reference it had, and a change that affects nothing returns the original pages.
 *
 * Lists are passed around as pages because an infinite query has several. Any other list is a single page.
 */
import { type ListOptions, type UpsertOptions } from './types'

type Position = NonNullable<UpsertOptions['at']>

/** Ids are compared as strings, so an id from a route ('5') matches one from an API (5) */
export const toKey = (id: unknown): string | null => {
    if (id === null || id === undefined) return null

    return String(id)
}

export const listOperations = <T extends object>({ id = 'id' as keyof T, tree, sort }: ListOptions<T>) => {
    const keyOf = (item: Partial<T>): string | null => {
        if (typeof id === 'function') return toKey(id(item as T))

        return toKey(item[id])
    }

    /** Null means the item is at the top level. So does an empty parent id: undefined, 0 or '' */
    const parentKeyOf = (item: Partial<T>): string | null => {
        if (!tree || !item[tree.parentId]) return null

        return String(item[tree.parentId])
    }

    const childrenOf = (item: T): T[] | null => {
        const children = tree && item[tree.children]

        return Array.isArray(children) ? children : null
    }

    const withChildren = (item: T, children: T[]): T => ({ ...item, [tree!.children]: children })

    /** Pass every item, at every depth, through fn. Returning null removes the item */
    const mapItems = (list: T[], fn: (item: T) => T | null): T[] => {
        const next: T[] = []
        let changed = false

        for (const item of list) {
            // Children go first, so fn gets an item whose children are already up to date
            const children = childrenOf(item)
            let current = item
            if (children) {
                const nextChildren = mapItems(children, fn)
                if (nextChildren !== children) current = withChildren(item, nextChildren)
            }

            const mapped = fn(current)
            if (mapped !== item) changed = true
            if (mapped) next.push(mapped)
        }

        if (!changed) return list

        return sort ? next.sort(sort) : next
    }

    const mapPages = (pages: T[][], fn: (item: T) => T | null): T[][] => {
        const next = pages.map(page => mapItems(page, fn))
        const changed = next.some((page, index) => page !== pages[index])

        return changed ? next : pages
    }

    /** Add items to one end of a list, or wherever `sort` puts them */
    const place = (list: T[], items: T[], at: Position): T[] => {
        const next = at === 'end' ? [...list, ...items] : [...items, ...list]

        return sort ? next.sort(sort) : next
    }

    /** Sort the pages as one list, keeping each page's size */
    const sortPages = (pages: T[][]): T[][] => {
        if (!sort || pages.length < 2) return pages

        const sorted = pages.flat().sort(sort)
        const next: T[][] = []
        let start = 0

        for (const page of pages) {
            const end = start + page.length
            next.push(sorted.slice(start, end))
            start = end
        }

        return next
    }

    /** Put each item under its parent. An item whose parent isn't cached is left out */
    const insertUnderParents = (pages: T[][], items: T[], at: Position): T[][] => {
        // Group the items by the parent they're waiting for
        const waiting = new Map<string, T[]>()
        for (const item of items) {
            const parentKey = parentKeyOf(item)!
            const siblings = waiting.get(parentKey) ?? []
            waiting.set(parentKey, [...siblings, item])
        }

        // A parent can be one of the new items too, so keep going for as long as parents turn up
        let next = pages
        while (waiting.size > 0) {
            const found: string[] = []

            next = mapPages(next, item => {
                const key = keyOf(item)
                const children = key === null ? undefined : waiting.get(key)
                if (key === null || !children) return item

                found.push(key)

                return withChildren(item, place(childrenOf(item) ?? [], children, at))
            })

            if (found.length === 0) break
            found.forEach(key => waiting.delete(key))
        }

        return next
    }

    /** Add items without checking whether they're already there */
    const insert = (pages: T[][], items: T[], at: Position): T[][] => {
        const topLevel = items.filter(item => parentKeyOf(item) === null)
        const nested = items.filter(item => parentKeyOf(item) !== null)

        // Top level items go on the first page or the last one
        let next = pages
        if (topLevel.length > 0) {
            const target = at === 'end' ? pages.length - 1 : 0
            next = pages.map((page, index) => index === target ? place(page, topLevel, at) : page)
        }

        return insertUnderParents(next, nested, at)
    }

    /** Whether a change gives an item another parent. One that doesn't mention the parent leaves it where it is */
    const changesParent = (item: T, change: Partial<T>): boolean => {
        if (!tree || !(tree.parentId in item) || !(tree.parentId in change)) return false

        return parentKeyOf(item) !== parentKeyOf(change)
    }

    /** Merge each change into the item with the same id, and move the items whose parent changed */
    const merge = (pages: T[][], items: Partial<T>[], at: Position): T[][] => {
        // Without an id there's nothing to match on
        const changes = new Map(items.map(item => [keyOf(item), item]))
        changes.delete(null)

        // Take the items that move out of the list
        const moved: T[] = []
        const next = mapPages(pages, item => {
            const change = changes.get(keyOf(item))
            if (!change) return item

            const merged = { ...item, ...change }
            if (!changesParent(item, change)) return merged

            moved.push(merged)

            return null
        })

        // Then add them under their new parents
        return insert(next, moved, at)
    }

    /** Add the id of every item, at every depth, to `keys` */
    const collectKeys = (list: T[], keys: Set<string>) => {
        for (const item of list) {
            const key = keyOf(item)
            if (key !== null) keys.add(key)

            collectKeys(childrenOf(item) ?? [], keys)
        }
    }

    const update = (pages: T[][], items: Partial<T>[]): T[][] => {
        const next = merge(pages, items, 'start')

        return next === pages ? pages : sortPages(next)
    }

    const upsert = (pages: T[][], items: T[], at: Position): T[][] => {
        const cachedKeys = new Set<string>()
        pages.forEach(page => collectKeys(page, cachedKeys))

        // Pick out the items that aren't cached. An id that's passed twice is only added once
        const added: T[] = []
        for (const item of items) {
            const key = keyOf(item)
            if (key !== null && cachedKeys.has(key)) continue

            if (key !== null) cachedKeys.add(key)
            added.push(item)
        }

        // Merging afterwards covers the items that were cached, and the second copy of an id that's passed twice
        const next = merge(insert(pages, added, at), items, at)

        return next === pages ? pages : sortPages(next)
    }

    const remove = (pages: T[][], ids: unknown[]): T[][] => {
        const keys = new Set(ids.map(toKey))
        keys.delete(null)

        const next = mapPages(pages, item => keys.has(keyOf(item)) ? null : item)

        return next === pages ? pages : sortPages(next)
    }

    return { keyOf, mapPages, update, upsert, remove }
}
