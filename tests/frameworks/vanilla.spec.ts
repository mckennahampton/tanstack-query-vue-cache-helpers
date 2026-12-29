import { QueryClient, QueryObserver } from '@tanstack/query-core'
import { menusQuery, outline, testRendering } from './suite'

testRendering('Plain JavaScript', () => {
    const client = new QueryClient()
    const element = document.createElement('div')

    // Like the adapters, only hears about a change to the data
    const observer = new QueryObserver(client, { ...menusQuery, notifyOnChangeProps: ['data'] })
    const unmount = observer.subscribe(({ data }) => element.textContent = outline(data))

    return { client, text: () => element.textContent, unmount }
})
