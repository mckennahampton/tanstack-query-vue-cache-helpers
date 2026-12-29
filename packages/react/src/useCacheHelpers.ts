import { type QueryKey, useQueryClient } from '@tanstack/react-query'
import { createCacheHelpers, type QueryOptions } from '@tanstack-query-cache-helpers/core'

/** createCacheHelpers with the app's query client */
export const useCacheHelpers = <T extends object>(queryKey: QueryKey, options?: QueryOptions<T>) =>
    createCacheHelpers<T>(useQueryClient(), queryKey, options)
