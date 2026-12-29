# API Reference

## `createCacheHelpers`

```typescript
import { createCacheHelpers } from 'tanstack-query-cache-helpers'

const users = createCacheHelpers<User>(queryClient, queryKey, options)
```

Returns the [helpers](#helpers) for one cached query.

- **`queryClient`** is your app's query client. In a component, get it the way your framework's adapter does, such as `useQueryClient()`. Outside one, such as in a websocket handler, pass the client itself.
- **`queryKey`** is the query's full key. In Vue it can contain refs, so `['users', page]` always changes the page being shown. In other frameworks, see [keys that change](/examples/#keys-that-change).
- **`options`** are [below](#options).

### The item type

`User` is the type of one item, not of the whole response. It stays the same whether the query holds `User[]`, `{ data: User[] }` or an infinite query's pages of either.

With a key from TanStack Query's `queryOptions()` or `infiniteQueryOptions()`, leave the type out. It's worked out from what the query function returns, and from `listKey` if you set one:

```typescript
const usersQuery = queryOptions({ queryKey: ['users'], queryFn: fetchUsers })

const users = createCacheHelpers(queryClient, usersQuery.queryKey) // CacheHelpers<User>
```

A key written by hand, such as `['users']`, says nothing about the query, so pass the type yourself. Do the same when the query function returns `any`. A type you pass isn't checked against the query.

## Helpers

### `upsert(items, { at })`

Merges each item into the cached item with the same id, or adds it when there isn't one.

```typescript
users.upsert(user)
users.upsert([user, otherUser], { at: 'end' })
```

New items go to the `'start'` of the list unless `at` is `'end'`.

### `update(items)`

Merges each item into the cached item with the same id. Items that aren't cached are ignored, which suits a filtered list that a new item might not belong in.

```typescript
users.update({ id: 1, name: 'Ada' }) // only the name changes
```

### `remove(ids)`

```typescript
users.remove(1)
users.remove([1, 2])
```

### `within(id, field, options)`

The same helpers for a list held by one item. It takes the [options](#options) below, except `listKey`, and can be chained.

```typescript
users.within(userId, 'posts').upsert(post)
users.within(userId, 'posts').within(postId, 'comments').remove(commentId)
```

If the item isn't cached, or its list hasn't been loaded, nothing happens.

## Options

| Option | Default | What it does |
| --- | --- | --- |
| `id` | `'id'` | The property that identifies an item, or a function that returns its id |
| `sort` | none | A compare function that keeps the list in order after every change. Takes the place of `at` |
| `tree` | none | For items nested to any depth: `children` is the property that holds an item's children, and `parentId` the one that holds its parent's id |
| `listKey` | `'data'` | Where the list is when a query, or a page of an infinite query, holds an object |

## How changes are made

- **Updates merge.** Fields missing from the new item keep their cached value.
- **Ids are compared as strings**, so `'5'` from a route matches `5` from an API. Items without an id never match.
- **Only what changed gets a new reference.** The item is copied along with every list and item above it, which is what makes the framework render it.
- **A query with no list throws a `TypeError`** that names the query, since that's a mistake in the key or `listKey`.

### In a tree

- A new item goes under its parent, or at the top level when its parent id is empty (`null`, `undefined`, `0` or `''`).
- An item whose parent id changes moves there, along with its children.
- An item whose parent isn't cached is left out.
- Removing an item removes its children.

### In paginated and infinite queries

- `update` and `remove` find an item on any page of an infinite query.
- `upsert` adds to the first page, or to the last with `{ at: 'end' }`.
- `sort` orders all the loaded pages as one list and keeps their sizes.
- Counts such as `total` stay as the server sent them.

## Types

`CacheHelpers<T>`, `QueryOptions<T>`, `ListOptions<T>`, `UpsertOptions`, `ListField<T>`, `ListItem<T, K>`, `Item`, `ItemOfKey<Key, ListKey>`, `CacheClient` and `Id` are exported too.
