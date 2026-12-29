# Examples

These use Vue. In React, change the import, and use state where these use a `ref`. For the rest, see [other frameworks](#other-frameworks).

```typescript
import { createCacheHelpers } from 'tanstack-query-cache-helpers'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'

const queryClient = useQueryClient()
```

## A list and its mutations

```typescript
export const useUsers = () => {
  const queryKey = ['users']
  const users = createCacheHelpers<User>(useQueryClient(), queryKey)

  return {
    all: useQuery({ queryKey, queryFn: fetchUsers }),
    save: useMutation({
      mutationFn: saveUser,
      onSuccess: (response) => users.upsert(response.data)
    }),
    destroy: useMutation({
      mutationFn: deleteUser,
      onSuccess: (_, userId) => users.remove(userId)
    })
  }
}
```

## Comments on a post

```typescript
const posts = createCacheHelpers<Post>(queryClient, ['posts'])

useMutation({
  mutationFn: addComment,
  onSuccess: ({ data: comment }) => {
    posts.within(comment.post_id, 'comments').upsert(comment, { at: 'end' })
  }
})
```

## A menu nested to any depth

```typescript
const menu = createCacheHelpers<MenuItem>(queryClient, ['menu'], {
  tree: { children: 'items', parentId: 'parent_id' },
  sort: (a, b) => a.position - b.position
})

menu.upsert(item) // goes under its parent, or moves there if its parent changed
menu.remove(itemId) // takes its children with it
```

## A paginated table

```typescript
const page = ref(1)
const queryKey = ['users', page]

const { data } = useQuery({ queryKey, queryFn: () => fetchUsers(page.value) })
const users = createCacheHelpers<User>(queryClient, queryKey) // changes the page being shown

users.update(user)
```

A new item may belong on another page, and the total changes with it, so refetch after creating one:

```typescript
onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] })
```

## More than one query at once

```typescript
const all = createCacheHelpers<User>(queryClient, ['users'])
const admins = createCacheHelpers<User>(queryClient, ['users', 'admins'])

useMutation({
  mutationFn: updateUser,
  onSuccess: ({ data: user }) => {
    all.upsert(user)
    admins.update(user) // only if they're already in it
  }
})
```

## Changes from a websocket

```typescript
const users = createCacheHelpers<User>(queryClient, ['users'])

socket.on('user.saved', (user) => users.upsert(user))
socket.on('user.deleted', ({ id }) => users.remove(id))
```

The person who made the change gets it twice, from the mutation and from the socket. `upsert` doesn't add it a second time.

## Other frameworks

Give `createCacheHelpers` the query client from your framework's adapter. In Angular:

```typescript
import { createCacheHelpers } from 'tanstack-query-cache-helpers'
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query'

@Component({ /* ... */ })
export class UsersComponent {
  users = createCacheHelpers<User>(inject(QueryClient), ['users'])

  query = injectQuery(() => ({ queryKey: ['users'], queryFn: fetchUsers }))

  save = injectMutation(() => ({
    mutationFn: saveUser,
    onSuccess: (response) => this.users.upsert(response.data)
  }))
}
```

In Svelte, Solid and Preact, it's `useQueryClient()`, as in Vue and React. In Lit, pass the `QueryClient` you gave your `QueryClientProvider`.

## Keys that change

The key is read when the helpers are created, except for refs in Vue. If yours depends on a signal or on state, create the helpers at the time of the change:

```typescript
onSuccess: (response) => {
  createCacheHelpers<User>(queryClient, ['users', page()]).update(response.data)
}
```

## Optimistic updates

Change the cache before the server answers, and put it back if the request fails. Restoring a snapshot is safer than undoing the change by hand.

```typescript
const queryKey = ['users']
const users = createCacheHelpers<User>(queryClient, queryKey)

useMutation({
  mutationFn: createUser,
  onMutate: async (newUser) => {
    // A refetch that's under way would overwrite the change
    await queryClient.cancelQueries({ queryKey })

    const previous = queryClient.getQueryData<User[]>(queryKey)
    const temporaryId = -Date.now()
    users.upsert({ ...newUser, id: temporaryId })

    return { previous, temporaryId }
  },
  onSuccess: (response, _, { temporaryId }) => {
    // Swap the temporary item for the real one
    users.remove(temporaryId)
    users.upsert(response.data)
  },
  onError: (_, __, context) => {
    queryClient.setQueryData(queryKey, context?.previous)
  }
})
```

Updating and deleting work the same way, without the temporary id.

## Retrying a failed request

The helpers only change the cache, so there's nothing in them to retry. TanStack Query can retry the mutation itself:

```typescript
useMutation({ mutationFn: saveUser, retry: 3 })
```

## Testing

You don't need to mock the helpers. Give them a real `QueryClient` and check what it holds:

```typescript
import { QueryClient } from '@tanstack/vue-query'
import { createCacheHelpers } from 'tanstack-query-cache-helpers'

it('adds the saved user', () => {
  const queryClient = new QueryClient()
  queryClient.setQueryData(['users'], [{ id: 1, name: 'Ada' }])

  createCacheHelpers<User>(queryClient, ['users']).upsert({ id: 2, name: 'Grace' })

  expect(queryClient.getQueryData(['users'])).toHaveLength(2)
})
```
