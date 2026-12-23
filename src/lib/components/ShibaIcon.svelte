<script lang="ts">
	import {
		DOG_HEAD,
		MARK_CREAM,
		MARK_DOTS,
		MARK_FUR,
		MARK_INK,
		MARK_LINES,
		MARK_SCALE,
		MARK_STROKE,
		MARK_X,
		MARK_Y
	} from '#lib/shibaArt.ts';

	interface Props {
		size?: number;
		mono?: boolean;
	}

	let { size = 36, mono = false }: Props = $props();

	const ink = $derived(mono ? 'currentColor' : MARK_INK);
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 64 64"
	fill="none"
	aria-hidden="true"
	class="shiba-icon"
>
	<g transform="translate({MARK_X} {MARK_Y}) scale({MARK_SCALE})">
		{#if !mono}
			<path d={DOG_HEAD.base} fill={MARK_CREAM} />
		{/if}
		<path d={DOG_HEAD.cap} fill={mono ? 'currentColor' : MARK_FUR} />
		<g stroke={ink} stroke-width={mono ? 6 : MARK_STROKE} stroke-linecap="round" stroke-linejoin="round">
			{#each mono ? [DOG_HEAD.face, DOG_HEAD.ears] : MARK_LINES as d (d)}
				<path {d} />
			{/each}
		</g>
		{#each MARK_DOTS as [cx, cy, rx, ry] (cx)}
			<ellipse {cx} {cy} rx={mono ? rx + 1.5 : rx} ry={mono ? ry + 1.5 : ry} fill={ink} />
		{/each}
	</g>
</svg>

<style>
	.shiba-icon {
		display: block;
		flex-shrink: 0;
	}
</style>
