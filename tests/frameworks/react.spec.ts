import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { menusQuery, outline, testRendering } from './suite'

const Menus = () => outline(useQuery(menusQuery).data)

testRendering('React', () => {
    const client = new QueryClient()
    const element = document.createElement('div')
    const root = createRoot(element)
    root.render(createElement(QueryClientProvider, { client }, createElement(Menus)))

    return { client, text: () => element.textContent, unmount: () => root.unmount() }
})
