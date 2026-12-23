<script lang="ts">
	import ThreadWorkspace from '#lib/components/ThreadWorkspace.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<ThreadWorkspace initialView={data.view} initialGraph={data.graph} initialStats={data.stats} />
