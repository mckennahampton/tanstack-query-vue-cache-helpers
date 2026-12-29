import { defineConfig } from 'vitest/config'
import { svelte } from '@sveltejs/vite-plugin-svelte'

// Svelte and Solid resolve to their server builds in Node, and those never render a change
const conditions = ['browser', 'development']

export default defineConfig({
    plugins: [svelte()],
    resolve: { conditions },
    ssr: { resolve: { conditions } },
    test: {
        environment: 'jsdom',
        include: ['tests/**/*.spec.ts'],
        server: { deps: { inline: [/svelte/, /solid/] } },
    },
})
