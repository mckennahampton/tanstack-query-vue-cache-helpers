import { VueQueryPlugin, useQuery } from '@tanstack/vue-query'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { useCacheHelpers, type CacheHelpers } from '../index'

interface Tag { id: number, name: string }
interface Menu { id: number, name: string, parent_id: number | null, items: Menu[], tags: Tag[] }

const menu = (id: number, name: string, parent_id: number | null, items: Menu[] = []): Menu =>
    ({ id, name, parent_id, items, tags: [{ id: 1, name: `${name}-tag` }] })

// Prints every name in the tree. It has no key or watcher to force a render, so it only shows what Vue noticed
const Menus = defineComponent({
    setup(_, { expose }) {
        const { data } = useQuery({
            queryKey: ['menus'],
            queryFn: async () => [menu(1, 'admin', null, [menu(2, 'users', 1, [menu(3, 'roles', 2)])])],
            staleTime: Infinity,
        })
        const helpers = useCacheHelpers<Menu>(['menus'], { tree: { children: 'items', parentId: 'parent_id' } })
        expose({ helpers })

        const names = (list: readonly Menu[]): string => list
            .map(item => `${item.name}[${item.tags.map(tag => tag.name)}](${names(item.items)})`)
            .join(' ')

        return () => h('p', data.value ? names(data.value as Menu[]) : 'loading')
    },
})

const changes: [string, (helpers: CacheHelpers<Menu>) => void, string][] = [
    ['update', helpers => helpers.update({ id: 3, name: 'changed' }), 'admin[admin-tag](users[users-tag](changed[roles-tag]()))'],
    ['upsert', helpers => helpers.upsert(menu(4, 'added', 3)), 'admin[admin-tag](users[users-tag](roles[roles-tag](added[added-tag]())))'],
    ['remove', helpers => helpers.remove(3), 'admin[admin-tag](users[users-tag]())'],
    ['within', helpers => helpers.within(3, 'tags').update({ id: 1, name: 'x' }), 'admin[admin-tag](users[users-tag](roles[x]()))'],
]

describe('useCacheHelpers', () => {
    it.each(changes)('renders a deeply nested %s', async (_, change, expected) => {
        const wrapper = mount(Menus, { global: { plugins: [VueQueryPlugin] } })
        await expect.poll(() => wrapper.text()).toBe('admin[admin-tag](users[users-tag](roles[roles-tag]()))')

        change((wrapper.vm as unknown as { helpers: CacheHelpers<Menu> }).helpers)
        await nextTick()
        await expect.poll(() => wrapper.text()).toBe(expected)
        wrapper.unmount()
    })

    it('follows a ref in the query key', async () => {
        const Page = defineComponent({
            setup(_, { expose }) {
                const page = ref(1)
                const queryKey = ['paged', page]
                const { data } = useQuery({
                    queryKey,
                    queryFn: async () => ({ data: [{ id: page.value, name: `page ${page.value}` }], total: 2 }),
                    staleTime: Infinity,
                })
                expose({ page, rows: useCacheHelpers<Tag>(queryKey) })

                return () => h('p', data.value?.data.map(row => row.name).join() ?? 'loading')
            },
        })
        const wrapper = mount(Page, { global: { plugins: [VueQueryPlugin] } })
        const vm = wrapper.vm as unknown as { page: number, rows: CacheHelpers<Tag> }
        await expect.poll(() => wrapper.text()).toBe('page 1')

        vm.page = 2
        await expect.poll(() => wrapper.text()).toBe('page 2')
        vm.rows.update([{ id: 1, name: 'wrong page' }, { id: 2, name: 'changed' }])
        await expect.poll(() => wrapper.text()).toBe('changed')

        vm.page = 1
        await expect.poll(() => wrapper.text()).toBe('page 1')
    })
})
