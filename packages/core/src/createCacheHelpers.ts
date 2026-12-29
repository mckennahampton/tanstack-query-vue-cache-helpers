import { type QueryClient, type QueryKey } from '@tanstack/query-core'
import { listOperations, toKey } from './listOperations'
import { type CacheHelpers, type ListItem, type ListOptions, type QueryOptions } from './types'

type Change<T> = (pages: T[][]) => T[][]

const toArray = <V>(value: V | V[]): V[] => Array.isArray(value) ? value : [value]

/** Helpers for whichever pages `apply` reaches: a query's own, or a list held by an item in them */
const helpersFor = <T extends object>(apply: (change: Change<T>) => void, options: ListOptions<T>): CacheHelpers<T> => {
    const { keyOf, mapPages, update, upsert, remove } = listOperations(options)

    return {
        upsert: (items, { at = 'start' } = {}) => apply(pages => upsert(pages, toArray(items), at)),
        update: items => apply(pages => update(pages, toArray(items))),
        remove: ids => apply(pages => remove(pages, toArray(ids))),

        within: (id, field, nestedOptions = {}) => {
            type Nested = ListItem<T, typeof field>
            const ownerKey = toKey(id)

            return helpersFor<Nested>(change => apply(pages => mapPages(pages, item => {
                const nested = item[field] as unknown

                // A list that isn't there hasn't been loaded, and adding to it would make it look complete
                if (ownerKey === null || keyOf(item) !== ownerKey || !Array.isArray(nested)) return item

                const [next] = change([nested])

                return next === nested ? item : { ...item, [field]: next }
            })), nestedOptions)
        },
    }
}

type Holder = Record<string, unknown> | unknown[]

const isInfinite = (data: Holder): data is { pages: Holder[], pageParams: unknown[] } =>
    !Array.isArray(data) && Array.isArray(data.pages) && Array.isArray(data.pageParams)

/**
 * Helpers that change the items in a cached query in place of refetching it. The query can hold an array, an object
 * with the array under `listKey` (a paginated response), or an infinite query's pages of either.
 *
 * A query that hasn't loaded is left alone, since its first fetch will bring the change with it.
 */
export const createCacheHelpers = <T extends object>(
    queryClient: QueryClient,
    queryKey: QueryKey,
    { listKey = 'data', ...options }: QueryOptions<T> = {},
): CacheHelpers<T> => {
    const listIn = (holder: Holder): T[] => {
        const list = Array.isArray(holder) ? holder : holder?.[listKey]
        if (Array.isArray(list)) return list

        throw new TypeError(`Cache helpers found no list in the "${String(queryKey[0])}" query. It has to hold an array, or an object with one under "${listKey}" (see the listKey option).`)
    }

    return helpersFor<T>(change => {
        queryClient.setQueryData<Holder>(queryKey, data => {
            if (data === undefined || data === null) return undefined

            const holders = isInfinite(data) ? data.pages : [data]
            const pages = holders.map(listIn)
            const next = change(pages)

            // Returning undefined tells TanStack Query that there's nothing to update
            if (next === pages) return undefined

            const nextHolders = holders.map((holder, index) => {
                if (next[index] === pages[index]) return holder

                return Array.isArray(holder) ? next[index] : { ...holder, [listKey]: next[index] }
            })

            return isInfinite(data) ? { ...data, pages: nextHolders } : nextHolders[0]
        })
    }, options)
}
