<script lang="ts">
	interface Props {
		size?: number;
	}

	let { size = 14 }: Props = $props();
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
	<path
		d="M9.5 6.5C5.9 6.5 3 9 3 12c0 1.4.6 2.6 1.6 3.6L3.8 19l3.7-1.5c.6.2 1.3.2 2 .2 3.6 0 6.5-2.5 6.5-5.7s-2.9-5.5-6.5-5.5Z"
		stroke="currentColor"
		stroke-width="2"
		stroke-linejoin="round"
	/>
	<path
		d="M18.2 8.2l2.1-1.3M19 12h2.4M18.2 15.8l2.1 1.3"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
	/>
</svg>
