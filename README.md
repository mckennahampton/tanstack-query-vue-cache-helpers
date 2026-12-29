# TanStack Query Cache Helpers

Efficient cache mutations for TanStack Query - update only what changed, not everything.

## 🚀 Features

- **Efficient Cache Updates**: Add, update, or remove items from your TanStack Query cache without invalidating entire caches
- **Any Depth**: The same three helpers work on a list, a list inside an item, and a tree
- **Paginated and Infinite Queries**: Changes an item on whichever page it is
- **Framework Support**: Built for Vue 3 and React with TanStack Query v5, featuring proper reactivity, TypeScript support, and framework-specific optimizations
- **Framework Agnostic Core**: Core functionality is framework-agnostic, with Vue and React-specific implementations for seamless integration
- **Zero Dependencies**: Lightweight library with no additional dependencies beyond TanStack Query and your chosen framework

## 📖 Documentation

- [Getting Started](docs/getting-started.md)
- [API Reference](docs/api/index.md)
- [Examples](docs/examples/index.md)

## 🏗️ Architecture

```
@tanstack-query-cache-helpers/
├── core/          # Framework-agnostic core functions
├── vue/           # Vue-specific composables
└── react/         # React-specific hooks
```

## 🚀 Quick Start

### Installation

**For Vue:**
```bash
npm install @tanstack-query-cache-helpers/vue
# or
yarn add @tanstack-query-cache-helpers/vue
# or
pnpm add @tanstack-query-cache-helpers/vue
```

**For React:**
```bash
npm install @tanstack-query-cache-helpers/react
# or
yarn add @tanstack-query-cache-helpers/react
# or
pnpm add @tanstack-query-cache-helpers/react
```

### Basic Usage

```typescript
import { useCacheHelpers } from '@tanstack-query-cache-helpers/vue' // or /react
import { useQuery, useMutation } from '@tanstack/vue-query' // or react-query

interface User {
  id: number
  name: string
  email: string
}

const queryKey = ['users']
const { data } = useQuery({ queryKey, queryFn: fetchUsers })
const users = useCacheHelpers<User>(queryKey)

const saveUserMutation = useMutation({
  mutationFn: saveUser,
  onSuccess: (response) => users.upsert(response.data)
})

const deleteUserMutation = useMutation({
  mutationFn: deleteUser,
  onSuccess: (_, userId) => users.remove(userId)
})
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
const users = useCacheHelpers<User>(['users'])

users.within(userId, 'posts').upsert(post)
users.within(userId, 'posts').remove(postId)
```

### Items nested to any depth

Say where an item keeps its children and its parent's id, and the same helpers work on the whole tree. An item whose parent changes moves with its children.

```typescript
const menu = useCacheHelpers<MenuItem>(['menu'], {
  tree: { children: 'items', parentId: 'parent_id' }
})

menu.upsert(item) // goes under its parent
menu.remove(itemId) // wherever it is
```

### Other options

```typescript
useCacheHelpers<Bin>(['bins'], {
  id: bin => `${bin.warehouse}-${bin.name}`, // or a property name; defaults to 'id'
  sort: (a, b) => a.name.localeCompare(b.name) // keeps the list in order after every change
})
```

Outside a component, such as in a websocket handler, use `createCacheHelpers(queryClient, queryKey, options)`.

### Paginated and infinite queries

A query can hold an array, a paginated response, or an infinite query's pages of either. In a response object the list is read from `data`; if yours is somewhere else, set `listKey`:

```typescript
useCacheHelpers<User>(['users', page], { listKey: 'results' })
```

In an infinite query, `update` and `remove` find an item on any page. `upsert` adds new items to the first page, or to the last with `{ at: 'end' }`.

Only the list changes. Counts such as `total` stay as the server sent them, so refetch if you show one after adding or removing.

## 🎯 Why Use Cache Helpers?

### The Problem

When using TanStack Query, the typical pattern for handling data mutations is:

```typescript
// After creating/updating/deleting a record
queryClient.invalidateQueries({ queryKey: ['users'] })
// This refetches ALL users, even though only one changed
```

This approach:
- ❌ Refetches unnecessary data
- ❌ Causes loading states for unchanged data
- ❌ Increases network requests
- ❌ Slows down the UI

### The Solution

With TanStack Query Cache Helpers, you can update your cache using the response from your mutation API calls:

```typescript
const users = useCacheHelpers<User>(['users'])

// After creating or updating a user
useMutation({
  mutationFn: saveUser,
  onSuccess: (response) => users.upsert(response.data)
})

// After deleting a user
useMutation({
  mutationFn: deleteUser,
  onSuccess: (_, userId) => users.remove(userId)
})
```

This approach:
- ✅ Updates only the changed data
- ✅ Maintains cache consistency
- ✅ Reduces network requests
- ✅ Provides instant UI updates
- ✅ Uses real server data for cache updates

## 📦 Packages

- **`@tanstack-query-cache-helpers/core`**: Framework-agnostic core functions
- **`@tanstack-query-cache-helpers/vue`**: Vue-specific composables
- **`@tanstack-query-cache-helpers/react`**: React-specific hooks

## 🤝 Contributing

We welcome contributions! Please see our [Contributing Guide](CONTRIBUTING.md) for details.

## 📄 License

MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- Built on top of [TanStack Query](https://tanstack.com/query)
- Inspired by the need for more efficient cache management patterns
- Thanks to the Vue.js, React, and TanStack communities for their excellent work
