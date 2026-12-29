import { h, render } from 'preact'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/preact-query'
import { menusQuery, outline, testRendering } from './suite'

const Menus = () => h('p', null, outline(useQuery(menusQuery).data))

testRendering('Preact', () => {
    const client = new QueryClient()
    const element = document.createElement('div')
    render(h(QueryClientProvider, { client }, h(Menus, null)), element)

    return { client, text: () => element.textContent, unmount: () => render(null, element) }
})
