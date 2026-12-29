import { render } from 'solid-js/web'
import { QueryClient, useQuery } from '@tanstack/solid-query'
import { menusQuery, outline, testRendering } from './suite'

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
