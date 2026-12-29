# TanStack Query Cache Helpers

Add, change and remove items in a [TanStack Query](https://tanstack.com/query) cache, at any depth, without refetching.

```bash
npm install tanstack-query-cache-helpers
```

It works with TanStack Query v5 in Vue, React, Angular, Svelte, Solid, Preact, Lit and plain JavaScript, and has no dependencies.

## Usage

```typescript
import { createCacheHelpers } from 'tanstack-query-cache-helpers'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query' // or react-query

interface User {
  id: number
  name: string
  email: string
}

const queryKey = ['users']
const { data } = useQuery({ queryKey, queryFn: fetchUsers })
const users = createCacheHelpers<User>(useQueryClient(), queryKey)

const saveUserMutation = useMutation({
  mutationFn: saveUser,
  onSuccess: (response) => users.upsert(response.data)
})

const deleteUserMutation = useMutation({
  mutationFn: deleteUser,
  onSuccess: (_, userId) => users.remove(userId)
})
```

### Types

The type you pass is the type of one item, whether the query holds an array, a paginated response or an infinite query. If you define the query with TanStack Query's `queryOptions()`, leave it out. The key already carries the type:

```typescript
const usersQuery = queryOptions({ queryKey: ['users'], queryFn: fetchUsers })
const users = createCacheHelpers(useQueryClient(), usersQuery.queryKey) // each item is a User
```

## The Helpers

| Helper | What it does |
| --- | --- |
| `upsert(items, { at })` | Merges each item into the cached one with the same id, or adds it. `at` is `'start'` (default) or `'end'` |
| `update(items)` | Merges each item into the cached one with the same id, and ignores items that aren't cached |
| `remove(ids)` | Removes items by id |
| `within(id, field)` | The same helpers, for a list held by one item |

Each takes one item or an array. Updates merge, so fields missing from a response keep their cached value. A query that hasn't loaded yet is left alone.

### A list inside an item

```typescript
const users = createCacheHelpers<User>(queryClient, ['users'])

users.within(userId, 'posts').upsert(post)
users.within(userId, 'posts').remove(postId)
```

### Items nested to any depth

Say where an item keeps its children and its parent's id, and the same helpers work on the whole tree. An item whose parent changes moves with its children.

```typescript
const menu = createCacheHelpers<MenuItem>(queryClient, ['menu'], {
  tree: { children: 'items', parentId: 'parent_id' }
})

menu.upsert(item) // goes under its parent
menu.remove(itemId) // wherever it is
```

### Other options

```typescript
createCacheHelpers<Bin>(queryClient, ['bins'], {
  id: bin => `${bin.warehouse}-${bin.name}`, // or a property name; defaults to 'id'
  sort: (a, b) => a.name.localeCompare(b.name) // keeps the list in order after every change
})
```

### Paginated and infinite queries

A query can hold an array, a paginated response, or an infinite query's pages of either. In a response object the list is read from `data`; if yours is somewhere else, set `listKey`:

```typescript
createCacheHelpers<User>(queryClient, ['users', page], { listKey: 'results' })
```

In an infinite query, `update` and `remove` find an item on any page. `upsert` adds new items to the first page, or to the last with `{ at: 'end' }`.

Only the list changes. Counts such as `total` stay as the server sent them, so refetch if you show one after adding or removing.

## Why

After a mutation you can refetch the whole query, or write the server's response into the cache yourself with `setQueryData`. Writing it yourself saves a request, but every list and item above the change has to be copied. Miss one, and the cache updates while the screen doesn't, in every framework TanStack Query supports.

These helpers do that copying, and leave everything else in the cache as it was.

## How it compares to Normy

[Normy](https://github.com/klis87/normy) tracks every cached object by its id, and updates it in every query that holds it. These helpers change the one query you name.

- **Choose Normy** when the same objects appear in many queries and one response should update them all. You set it up for the whole app. Ids have to be unique across that app, or you supply a function that makes them so, and adding or removing list items takes some extra configuration.
- **Choose these helpers** when you know which query to change and don't want to set anything up. Ids only have to be unique within a list or tree, so ordinary database ids work, even when user 1 holds post 1.

## Documentation

- [Getting Started](docs/getting-started.md)
- [API Reference](docs/api/index.md)
- [Examples](docs/examples/index.md)
- [Contributing](CONTRIBUTING.md)

## License

[MIT](LICENSE). This is a community package, not affiliated with or endorsed by TanStack.
