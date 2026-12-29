import { html, LitElement } from 'lit'
import { menusQuery, outline, testRendering } from './suite'
import { createQueryController, QueryClient } from '@tanstack/lit-query'

class Menus extends LitElement {
    client = new QueryClient()
    query = createQueryController(this, menusQuery, this.client)

    render() {
        return html`${outline(this.query().data)}`
    }
}
customElements.define('test-menus', Menus)

testRendering('Lit', () => {
    const element = document.createElement('test-menus') as Menus
    document.body.append(element)

    return { client: element.client, text: () => element.shadowRoot!.textContent, unmount: () => element.remove() }
})
