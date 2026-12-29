<script>
    import { menusQuery, outline } from './suite'
    import { createQuery } from '@tanstack/svelte-query'

    const { client } = $props()
    const query = createQuery(() => menusQuery, () => client)
</script>

{outline(query.data)}
