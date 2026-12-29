---
# https://vitepress.dev/reference/default-theme-home-page
layout: home

hero:
  name: "TanStack Query"
  text: "Cache Helpers"
  tagline: Efficient cache mutations for TanStack Query - update only what changed, not everything
  actions:
    - theme: brand
      text: Get Started
      link: /getting-started
    - theme: alt
      text: View API
      link: /api/
    - theme: alt
      text: Examples
      link: /examples/

features:
  - title: 🚀 Efficient Cache Updates
    details: Add, update, or remove items from your TanStack Query cache without invalidating entire caches. Only update what actually changed.
  - title: 🔍 Any Depth
    details: The same three helpers work on a list, a list inside an item, and a tree.
  - title: 📄 Paginated and Infinite Queries
    details: Changes an item on whichever page it is, and leaves the other pages alone.
  - title: ⚡ Framework Support
    details: Built for Vue 3 and React with TanStack Query v5, featuring proper reactivity, TypeScript support, and framework-specific optimizations.
  - title: 🔧 Framework Agnostic Core
    details: Core functionality is framework-agnostic, with Vue and React-specific implementations for seamless integration.
  - title: 📦 Zero Dependencies
    details: Lightweight library with no additional dependencies beyond TanStack Query and your chosen framework.
---

