/**
 * What TypeScript should accept, reject and work out for createCacheHelpers. Nothing here runs: `pnpm types` checks it,
 * and a line under `@ts-expect-error` fails that check if it ever compiles.
 */
import { ref } from 'vue'
import { expectTypeOf } from 'vitest'
import * as lit from '@tanstack/lit-query'
import * as vue from '@tanstack/vue-query'
import * as react from '@tanstack/react-query'
import * as solid from '@tanstack/solid-query'
import * as preact from '@tanstack/preact-query'
import * as svelte from '@tanstack/svelte-query'
import * as angular from '@tanstack/angular-query'
import { createCacheHelpers, type CacheClient, type CacheHelpers, type Item } from '../src'

interface Post { id: number, title: string }
interface User { id: number, name: string, posts: Post[] }
interface Paginated { data: User[], total: number }

declare const client: CacheClient
declare const user: User
declare const fetchUsers: () => Promise<User[]>
declare const fetchPage: () => Promise<Paginated>

const queryKey = ['users', 1]
const paging = { initialPageParam: 1, getNextPageParam: () => 2 }

// Every framework's queryOptions() says what its query holds
expectTypeOf(createCacheHelpers(client, lit.queryOptions({ queryKey, queryFn: fetchUsers }).queryKey)).toEqualTypeOf<CacheHelpers<User>>()
expectTypeOf(createCacheHelpers(client, vue.queryOptions({ queryKey, queryFn: fetchUsers }).queryKey)).toEqualTypeOf<CacheHelpers<User>>()
expectTypeOf(createCacheHelpers(client, react.queryOptions({ queryKey, queryFn: fetchUsers }).queryKey)).toEqualTypeOf<CacheHelpers<User>>()
expectTypeOf(createCacheHelpers(client, solid.queryOptions({ queryKey, queryFn: fetchUsers }).queryKey)).toEqualTypeOf<CacheHelpers<User>>()
expectTypeOf(createCacheHelpers(client, preact.queryOptions({ queryKey, queryFn: fetchUsers }).queryKey)).toEqualTypeOf<CacheHelpers<User>>()
expectTypeOf(createCacheHelpers(client, svelte.queryOptions({ queryKey, queryFn: fetchUsers }).queryKey)).toEqualTypeOf<CacheHelpers<User>>()
expectTypeOf(createCacheHelpers(client, angular.queryOptions({ queryKey, queryFn: fetchUsers }).queryKey)).toEqualTypeOf<CacheHelpers<User>>()

// So do paginated and infinite queries, whichever way they hold the list
const page = react.queryOptions({ queryKey, queryFn: fetchPage })
expectTypeOf(createCacheHelpers(client, page.queryKey)).toEqualTypeOf<CacheHelpers<User>>()

const infinite = react.infiniteQueryOptions({ queryKey, queryFn: fetchPage, ...paging })
expectTypeOf(createCacheHelpers(client, infinite.queryKey)).toEqualTypeOf<CacheHelpers<User>>()

const infiniteArrays = react.infiniteQueryOptions({ queryKey, queryFn: fetchUsers, ...paging })
expectTypeOf(createCacheHelpers(client, infiniteArrays.queryKey)).toEqualTypeOf<CacheHelpers<User>>()

const vueInfinite = vue.infiniteQueryOptions({ queryKey, queryFn: fetchPage, ...paging })
expectTypeOf(createCacheHelpers(client, vueInfinite.queryKey)).toEqualTypeOf<CacheHelpers<User>>()

const results = react.queryOptions({ queryKey, queryFn: async () => ({ results: [user] }) })
expectTypeOf(createCacheHelpers(client, results.queryKey, { listKey: 'results' })).toEqualTypeOf<CacheHelpers<User>>()

const nullable = react.queryOptions({ queryKey, queryFn: async (): Promise<User[] | null> => null })
expectTypeOf(createCacheHelpers(client, nullable.queryKey)).toEqualTypeOf<CacheHelpers<User>>()

// An app's own error type doesn't get in the way
declare const anyError: react.DataTag<string[], User[], any>
declare const unknownError: react.DataTag<string[], User[], unknown>
expectTypeOf(createCacheHelpers(client, anyError)).toEqualTypeOf<CacheHelpers<User>>()
expectTypeOf(createCacheHelpers(client, unknownError)).toEqualTypeOf<CacheHelpers<User>>()

// The options and helpers follow from it
const users = createCacheHelpers(client, page.queryKey, { id: 'id', sort: (a, b) => a.name.localeCompare(b.name) })
users.upsert([user], { at: 'end' })
users.update({ id: 1, name: 'Ada' })
expectTypeOf(users.within(1, 'posts')).toEqualTypeOf<CacheHelpers<Post>>()

// @ts-expect-error a post isn't a user
users.upsert({ id: 1, title: 'One' })
// @ts-expect-error users have no `email`
createCacheHelpers(client, page.queryKey, { id: 'email' })

// Any other key needs the type of one item
expectTypeOf(createCacheHelpers<User>(client, ['users'])).toEqualTypeOf<CacheHelpers<User>>()
expectTypeOf(createCacheHelpers<User>(client, ['users', ref(1)], { listKey: 'results' })).toEqualTypeOf<CacheHelpers<User>>()

// @ts-expect-error the type of one item, not of the list
createCacheHelpers<User[]>(client, ['users'])

// An untyped response has nothing to work out, so it takes the type of one item too
const untyped = react.queryOptions({ queryKey, queryFn: async (): Promise<any> => [] })
expectTypeOf(createCacheHelpers<User>(client, untyped.queryKey)).toEqualTypeOf<CacheHelpers<User>>()

// An app can wrap it in a generic function of its own
export const wrapped = <T extends object>(key: string[]) => createCacheHelpers<T>(client, key)
export const wrappedItem = <T extends Item>(key: string[]) => createCacheHelpers<T>(client, key)
export const wrappedModel = <T extends { id: number }>(key: string[]) => createCacheHelpers<T>(client, key, { id: 'id' })
expectTypeOf(wrapped<User>).returns.toEqualTypeOf<CacheHelpers<User>>()
