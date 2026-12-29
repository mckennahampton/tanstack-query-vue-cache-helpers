import { render } from 'solid-js/web'
import { menusQuery, outline, testRendering } from './suite'
import { QueryClient, useQuery } from '@tanstack/solid-query'

testRendering('Solid', () => {
    const client = new QueryClient()
    const element = document.createElement('div')
    const unmount = render(() => {
        const query = useQuery(() => menusQuery, () => client)

        // Solid renders a function as text that updates
        return (() => outline(query.data)) as unknown as string
    }, element)

    return { client, text: () => element.textContent, unmount }
})
