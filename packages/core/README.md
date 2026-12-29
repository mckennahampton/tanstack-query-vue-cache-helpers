# @tanstack-query-cache-helpers/core

Update items in a TanStack Query cache in place, at any depth, without refetching. For Vue or React, install `@tanstack-query-cache-helpers/vue` or `@tanstack-query-cache-helpers/react` instead. This package is for every other framework, such as Angular, Svelte or Solid, and for plain JavaScript.

```typescript
import { createCacheHelpers } from '@tanstack-query-cache-helpers/core'

const users = createCacheHelpers<User>(queryClient, ['users'])

users.upsert(user) // merges it into the cached user, or adds it
users.remove(userId)
users.within(userId, 'posts').upsert(post)
```

See the [documentation](https://github.com/mckennahampton/tanstack-query-vue-cache-helpers#readme).
