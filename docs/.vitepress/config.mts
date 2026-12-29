import { defineConfig } from 'vitepress'

// https://vitepress.dev/reference/site-config
export default defineConfig({
  title: "TanStack Query Cache Helpers",
  description: "Efficient cache mutations for TanStack Query - add, update, and remove items without invalidating entire caches",
  themeConfig: {
    // https://vitepress.dev/reference/default-theme-config
    nav: [
      { text: 'Home', link: '/' },
      { text: 'Getting Started', link: '/getting-started' },
      { text: 'API Reference', link: '/api/' },
      { text: 'Examples', link: '/examples/' }
    ],
    outline: {
      level: 'deep'
    },
    sidebar: [
      { text: 'Getting Started', link: '/getting-started' },
      { text: 'API Reference', link: '/api/' },
      { text: 'Examples', link: '/examples/' }
    ],

    socialLinks: [
      { icon: 'github', link: 'https://github.com/mckennahampton/tanstack-query-vue-cache-helpers' }
    ],

    footer: {
      message: 'Released under the MIT License.',
      copyright: 'Copyright © 2024-present'
    }
  }
})
