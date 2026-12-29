/**
 * The types an app sees when it uses createCacheHelpers. The comments on them are what an editor shows for each option
 * and helper, so they're written for someone using the package.
 */

export type Id = string | number

/**
 * The one part of a QueryClient the helpers use. Asking for no more than this lets the client of any framework's
 * adapter fit, even when an app has more than one version of TanStack Query's core installed.
 */
export interface CacheClient {
    setQueryData: (queryKey: readonly unknown[], updater: (data: any) => any) => unknown
}

/** The keys of T that hold a list of objects, such as a user's `posts` */
export type ListField<T> = {
    [K in keyof T]-?: NonNullable<T[K]> extends readonly object[] ? K : never
}[keyof T]

/** The type of the items in one of T's lists */
export type ListItem<T, K extends keyof T> = NonNullable<T[K]> extends readonly (infer U extends object)[] ? U : never

export interface ListOptions<T extends object> {
    /** The property that identifies an item, or a function that returns its id. Defaults to `id` */
    id?: keyof T | ((item: T) => unknown)

    /** For items nested inside each other to any depth: where an item keeps its children, and its parent's id */
    tree?: {
        children: ListField<T>
        parentId: keyof T
    }

    /** Keeps the list in this order after every change. Takes the place of `at` */
    sort?: (a: T, b: T) => number
}

export interface QueryOptions<T extends object> extends ListOptions<T> {
    /** Where the list is in a query, or a page of an infinite query, that holds an object. Defaults to `data` */
    listKey?: string
}

export interface UpsertOptions {
    /** Which end of the list new items go to. Defaults to `start` */
    at?: 'start' | 'end'
}

export interface CacheHelpers<T extends object> {
    /** Merge each item into the cached item with the same id, or add it when there isn't one */
    upsert: (items: T | T[], options?: UpsertOptions) => void

    /** Merge each item into the cached item with the same id. Items that aren't cached are ignored */
    update: (items: Partial<T> | Partial<T>[]) => void

    /** Remove items by id */
    remove: (ids: Id | Id[]) => void

    /** The same helpers for a list held by one item, such as one user's `posts` */
    within: <K extends ListField<T>>(
        id: Id,
        field: K,
        options?: ListOptions<ListItem<T, K>>,
    ) => CacheHelpers<ListItem<T, K>>
}
