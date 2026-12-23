<script lang="ts">
	interface Props {
		size?: number;
	}

	let { size = 14 }: Props = $props();
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill="none"
	aria-hidden="true"
	class="bone-icon"
>
	<g transform="rotate(-32 12 12)" fill="currentColor">
		<rect x="5.8" y="9.8" width="12.4" height="4.4" rx="1" />
		<circle cx="5.6" cy="8.7" r="2.8" />
		<circle cx="5.6" cy="15.3" r="2.8" />
		<circle cx="18.4" cy="8.7" r="2.8" />
		<circle cx="18.4" cy="15.3" r="2.8" />
	</g>
</svg>

<style>
	.bone-icon {
		display: inline-block;
		flex-shrink: 0;
		vertical-align: -1px;
	}
</style>
