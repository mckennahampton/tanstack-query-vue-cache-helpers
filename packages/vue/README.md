# @tanstack-query-cache-helpers/vue

Update items in a TanStack Query cache in place, at any depth, without refetching. For Vue.

```typescript
import { useCacheHelpers } from '@tanstack-query-cache-helpers/vue'

const users = useCacheHelpers<User>(['users'])

users.upsert(user) // merges it into the cached user, or adds it
users.remove(userId)
users.within(userId, 'posts').upsert(post)
```

See the [documentation](https://github.com/mckennahampton/tanstack-query-vue-cache-helpers#readme).
