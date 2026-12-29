import { h, render } from 'preact'
import { menusQuery, outline, testRendering } from './suite'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/preact-query'

const Menus = () => h('p', null, outline(useQuery(menusQuery).data))

testRendering('Preact', () => {
    const client = new QueryClient()
    const element = document.createElement('div')
    render(h(QueryClientProvider, { client }, h(Menus, null)), element)

    return { client, text: () => element.textContent, unmount: () => render(null, element) }
})
