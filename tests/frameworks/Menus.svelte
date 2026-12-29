<script>
    import { createQuery } from '@tanstack/svelte-query'
    import { menusQuery, outline } from './suite'

    const { client } = $props()
    const query = createQuery(() => menusQuery, () => client)
</script>

{outline(query.data)}
