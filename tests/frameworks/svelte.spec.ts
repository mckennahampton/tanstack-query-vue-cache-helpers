import { mount, unmount } from 'svelte'
import { QueryClient } from '@tanstack/svelte-query'
import Menus from './Menus.svelte'
import { testRendering } from './suite'

testRendering('Svelte', () => {
    const client = new QueryClient()
    const element = document.createElement('div')
    const menus = mount(Menus, { target: element, props: { client } })

    return { client, text: () => element.textContent.trim(), unmount: () => unmount(menus) }
})
