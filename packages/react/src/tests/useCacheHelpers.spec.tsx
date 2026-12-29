import React from 'react'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { act, render, screen, waitFor, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { useCacheHelpers, type CacheHelpers } from '../index'

interface Tag { id: number, name: string }
interface Menu { id: number, name: string, parent_id: number | null, items: Menu[], tags: Tag[] }

const menu = (id: number, name: string, parent_id: number | null, items: Menu[] = []): Menu =>
    ({ id, name, parent_id, items, tags: [{ id: 1, name: `${name}-tag` }] })

const names = (list: Menu[]): string => list
    .map(item => `${item.name}[${item.tags.map(tag => tag.name)}](${names(item.items)})`)
    .join(' ')

let helpers: CacheHelpers<Menu>

const Menus = () => {
    const { data } = useQuery({
        queryKey: ['menus'],
        queryFn: async () => [menu(1, 'admin', null, [menu(2, 'users', 1, [menu(3, 'roles', 2)])])],
        staleTime: Infinity,
    })
    helpers = useCacheHelpers<Menu>(['menus'], { tree: { children: 'items', parentId: 'parent_id' } })

    return <p data-testid="menus">{data ? names(data) : 'loading'}</p>
}

const changes: [string, () => void, string][] = [
    ['update', () => helpers.update({ id: 3, name: 'changed' }), 'admin[admin-tag](users[users-tag](changed[roles-tag]()))'],
    ['upsert', () => helpers.upsert(menu(4, 'added', 3)), 'admin[admin-tag](users[users-tag](roles[roles-tag](added[added-tag]())))'],
    ['remove', () => helpers.remove(3), 'admin[admin-tag](users[users-tag]())'],
    ['within', () => helpers.within(3, 'tags').update({ id: 1, name: 'x' }), 'admin[admin-tag](users[users-tag](roles[x]()))'],
]

describe('useCacheHelpers', () => {
    afterEach(cleanup)

    it.each(changes)('renders a deeply nested %s', async (_, change, expected) => {
        render(<QueryClientProvider client={new QueryClient()}><Menus /></QueryClientProvider>)
        const text = () => screen.getByTestId('menus').textContent
        await waitFor(() => expect(text()).toBe('admin[admin-tag](users[users-tag](roles[roles-tag]()))'))

        act(change)
        await waitFor(() => expect(text()).toBe(expected))
    })
})
