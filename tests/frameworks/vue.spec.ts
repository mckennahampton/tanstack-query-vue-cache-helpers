import { expect, it } from 'vitest'
import { createApp, defineComponent, ref } from 'vue'
import { QueryClient, useQuery, VueQueryPlugin } from '@tanstack/vue-query'
import { createCacheHelpers } from '../../src'
import { menusQuery, outline, testRendering } from './suite'

const mount = (setup: () => () => string) => {
    const client = new QueryClient()
    const element = document.createElement('div')
    const app = createApp(defineComponent({ setup })).use(VueQueryPlugin, { queryClient: client })
    app.mount(element)

    return { client, text: () => element.textContent, unmount: () => app.unmount() }
}

testRendering('Vue', () => mount(() => {
    const { data } = useQuery(menusQuery)

    return () => outline(data.value)
}))

it('Vue follows a ref in the query key', async () => {
    const page = ref(1)
    const queryKey = ['paged', page]
    const { client, text, unmount } = mount(() => {
        const { data } = useQuery({
            queryKey,
            queryFn: async () => ({ data: [{ id: page.value, name: `page ${page.value}` }], total: 2 }),
            staleTime: Infinity,
        })

        return () => data.value?.data.map(row => row.name).join() ?? 'loading'
    })
    const rows = createCacheHelpers<{ id: number, name: string }>(client, queryKey)
    await expect.poll(text).toBe('page 1')

    page.value = 2
    await expect.poll(text).toBe('page 2')
    rows.update([{ id: 1, name: 'wrong page' }, { id: 2, name: 'changed' }])
    await expect.poll(text).toBe('changed')

    page.value = 1
    await expect.poll(text).toBe('page 1')
    unmount()
})
