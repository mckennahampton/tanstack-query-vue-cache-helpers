# Getting Started

## What is TanStack Query Cache Helpers?

TanStack Query Cache Helpers is a library that provides efficient cache mutation utilities for TanStack Query. Instead of the standard approach of invalidating entire caches when data changes, this allows you to update only the affected records in the cache, and remains reactive in every framework TanStack Query supports, leading to better performance and user experience.

### The Problem

When using TanStack Query, the typical pattern for handling data mutations is either:

 - Invalidating the entire cache (requiring a full refresh)
```typescript
useMutation({
    mutationFn: (newUser) => {
      // Return the new user object
      return axios.post('/users', newUser)
    },
    onSuccess: (response) => {
      // Invalidate & refetch the cache
      queryClient.invalidateQueries({ queryKey: ['users'] })
    }
})
```

This approach:
- ❌ Refetches unnecessary data
- ❌ Waits on a second request before the screen updates
- ❌ Increases network requests
- ❌ Slows down the UI

Or:
 - Manually updating the existing query data with the mutated data:
```typescript
useMutation({
    mutationFn: (newUser) => {
      // Return the new user object
      return axios.post('/users', newUser)
    },
    onSuccess: (response) => {
      // Add it to the existing cache
      queryClient.setQueryData(['users'], (oldData) => [...oldData, response.data])
    }
})
```

This approach is straightforward and works for simple cases. However, what about when you update an existing record? Then it would look something like this:
```typescript
useMutation({
    mutationFn: (updatedUser) => {
      // Return the updated user object
      return axios.patch('/users', updatedUser)
    },
    onSuccess: (response) => {
      // Update the item in the cache
      queryClient.setQueryData(
        ['users'],
        (oldData) => [...oldData.map(user => {
          if (user.id == response.data.id) return response.data
          else return user
        })]
      )
    }
})
```

Here is where complications start coming into play. If you update the user *in-place* in the existing array, it may not trigger a re-render, as the underlying array is still the same one being referenced:
```typescript
queryClient.setQueryData(['users'], (oldData) => {
  const user = oldData.find(user => user.id == response.data.id)
  Object.assign(user, response.data) // <-- This will not work

  return oldData
})
```

A subtle difference, but one not immediately apparent (at least to me while I was figuring out how to use TanStack Query).

Even still, that is simple enough. What if there are multiple caches that need to be updated? What if you're updating a *sub-item* of one of the users?

You would have to map the existing cache, update just the sub-item of that user, and return a new array. If the sub-item was an array itself (an array of the user's comments for example) you would have to also return a new, spread array.

For more advanced scenarios, such as a create/update/delete operation on an item at an unknown depth, things get more involved.

While simple in concept, in practice I found remembering & implementing all these nuances to be worth abstracting into their own helpers. I wanted some simple functions that would properly update the query cache while maintaining full reactivity.

### The Solution

With TanStack Query Cache Helpers, you can update your cache using the response from your mutation API calls:

```typescript
const users = createCacheHelpers<User>(queryClient, ['users'])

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

## Installation

```bash
npm install tanstack-query-cache-helpers
```

It works with TanStack Query v5 in Vue, React, Angular, Svelte, Solid, Preact, Lit and plain JavaScript, and has no dependencies.

## Basic Usage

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

See [the item type](/api/#the-item-type) for keys written by hand and untyped responses.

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

## Next Steps

- Check out the [API Reference](/api/) for every option
- Explore [Examples](/examples/) to see real-world usage patterns
- See how to handle [optimistic updates](/examples/#optimistic-updates) and [testing](/examples/#testing)
