/**
 * The package's one function: upsert, update, remove and within for the items in a cached query. An app calls it with
 * its QueryClient and a query key, then uses the helpers where a change is known, usually a mutation's onSuccess.
 *
 * TanStack Query leaves this to a setQueryData callback written by hand for each query, and one that changes an item in
 * place updates the cache without updating the screen. This module finds the list inside the query and writes the
 * result back. listOperations works out what the list becomes.
 */
import { listOperations, toKey } from './listOperations'
import {
    type CacheClient, type CacheHelpers, type Item, type ItemOfKey, type ListItem, type ListOptions, type QueryOptions,
} from './types'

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

            // Changing the nested list changes the item that holds it, so the change goes through that item's own list
            const applyToNested = (change: Change<Nested>) => apply(pages => mapPages(pages, item => {
                if (ownerKey === null || keyOf(item) !== ownerKey) return item

                // A list that isn't there hasn't been loaded, and adding to it would make it look complete
                const nested = item[field] as unknown
                if (!Array.isArray(nested)) return item

                const next = change([nested])[0]
                if (next === nested) return item

                return { ...item, [field]: next }
            }))

            return helpersFor<Nested>(applyToNested, nestedOptions)
        },
    }
}

/** What holds a list: the array itself, or an object with the array under `listKey` */
type Holder = Record<string, unknown> | unknown[]

const isInfinite = (data: Holder): data is { pages: Holder[], pageParams: unknown[] } =>
    !Array.isArray(data) && Array.isArray(data.pages) && Array.isArray(data.pageParams)

/**
 * Helpers that change the items in a cached query without refetching it. The query can hold an array, an object with
 * the array under `listKey` (a paginated response), or an infinite query's pages of either.
 *
 * A key from `queryOptions()` says what the query holds, so the type of its items is worked out from that.
 *
 * A query that hasn't loaded is left alone, since its first fetch will bring the change with it.
 */
export function createCacheHelpers<Key extends readonly unknown[], ListKey extends string = 'data'>(
    queryClient: CacheClient,
    // TypeScript shows this text as the error for `createCacheHelpers<User[]>`, which it reads as the type of the key
    queryKey: [ItemOfKey<Key, ListKey>] extends [never] ? 'Pass the type of one item: <User>, not <User[]>' : Key,
    options?: QueryOptions<ItemOfKey<Key, ListKey>> & { listKey?: ListKey },
): CacheHelpers<ItemOfKey<Key, ListKey>>

/**
 * Helpers that change the items in a cached query without refetching it. The query can hold an array, an object with
 * the array under `listKey` (a paginated response), or an infinite query's pages of either.
 *
 * T is the type of one item, whichever of those the query holds: `createCacheHelpers<User>(queryClient, ['users'])`.
 *
 * A query that hasn't loaded is left alone, since its first fetch will bring the change with it.
 */
export function createCacheHelpers<T extends Item>(
    queryClient: CacheClient,
    queryKey: readonly unknown[],
    options?: QueryOptions<NoInfer<T>>,
): CacheHelpers<T>

export function createCacheHelpers<T extends object>(
    queryClient: CacheClient,
    queryKey: readonly unknown[],
    { listKey = 'data', ...options }: QueryOptions<T> = {},
): CacheHelpers<T> {
    const listIn = (holder: Holder): T[] => {
        const list = Array.isArray(holder) ? holder : holder?.[listKey]
        if (Array.isArray(list)) return list

        throw new TypeError(`Cache helpers found no list in the "${String(queryKey[0])}" query. It has to hold an array, or an object with one under "${listKey}" (see the listKey option).`)
    }

    const applyToQuery = (change: Change<T>) => {
        // Returning undefined from this callback tells TanStack Query that there's nothing to update
        queryClient.setQueryData(queryKey, (data?: Holder | null) => {
            if (data === undefined || data === null) return undefined

            // Take the list out of each page. A query that isn't infinite counts as one page
            const holders = isInfinite(data) ? data.pages : [data]
            const pages = holders.map(listIn)

            const nextPages = change(pages)
            if (nextPages === pages) return undefined

            // Put the lists that changed back where they came from
            const nextHolders = holders.map((holder, index) => {
                if (nextPages[index] === pages[index]) return holder
                if (Array.isArray(holder)) return nextPages[index]

                return { ...holder, [listKey]: nextPages[index] }
            })

            if (isInfinite(data)) return { ...data, pages: nextHolders }

            return nextHolders[0]
        })
    }

    return helpersFor<T>(applyToQuery, options)
}
