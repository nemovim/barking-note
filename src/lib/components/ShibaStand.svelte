<script lang="ts">
	import { DOG_HEAD, POTATO, wobble, type ShibaBody } from '#lib/shibaArt.ts';
	import { COAT_PALETTES, DEFAULT_COAT_CODES, getItemCode } from '#lib/shibaCatalog.ts';
	import type { ShibaStyle } from '#lib/types.ts';

	interface Props {
		size?: number;
		seed?: string;
		motionSeed?: string;
		flip?: boolean;
		talking?: boolean;
		paused?: boolean;
		style?: ShibaStyle | null;
	}

	let {
		size = 56,
		seed = 'shiba',
		motionSeed,
		flip = false,
		talking = false,
		paused = false,
		style = null
	}: Props = $props();

	function hashStr(str: string, salt = 0): number {
		let h = 2166136261 ^ salt;
		for (let i = 0; i < str.length; i++) {
			h ^= str.charCodeAt(i);
			h = Math.imul(h, 16777619);
		}
		return h >>> 0;
	}

	const DEFAULT_ACCESSORIES = [
		'round_glasses',
		'red_tie',
		'bowtie',
		'beret',
		null,
		'square_glasses',
		'blue_tie',
		'monocle',
		'sunglasses',
		null
	] as const;

	const ARM_TO_INDEX: Record<string, number> = {
		alt: 0,
		sync: 1,
		wild: 2,
		raise: 3,
		preach: 4,
		crossed: 5,
		clutch: 6,
		hips: 7,
		think: 8,
		facepalm: 9
	};

	const LEG_TO_INDEX: Record<string, number> = {
		planted: 0,
		stomp: 1,
		tap: 2,
		slam: 3,
		turbo: 3
	};

	const FACE_TO_INDEX: Record<string, number> = {
		fierce: 0,
		annoyed: 1,
		skeptical: 2,
		unhinged: 3,
		scowl: 4,
		stubborn: 5
	};

	const ENERGIES = [
		'podium',
		'frantic',
		'bouncy',
		'sassy',
		'howl',
		'tantrum',
		'march',
		'wobble',
		'calm',
		'sigh'
	] as const;

	const SPEED_BUCKETS = [
		0.25, 0.32, 0.4, 0.5, 0.58, 0.66, 0.74, 0.82, 0.9, 0.98, 1.06, 1.15, 1.24, 1.36, 1.5, 1.68
	];

	const GEAR = '#2c231f';

	/** Where movable parts attach, per body. */
	const FIT = {
		dog: {
			eyeL: 51, eyeR: 90, eyeY: 62, noseX: 69,
			armL: [70, 112], armR: [81, 111], armLen: 18,
			legL: [32, 113], legR: [44, 113],
			legLPath: 'M32 110L30 130', legRPath: 'M43 110L45 131',
			tail: [29, 99], tailPath: 'M29 99C13 98 10 84 21 82',
			top: [70, 31], neck: [75, 92, 0.72], phones: [36, 105, 60, 10],
			vein: [27, 37], ticks: [111, 66]
		},
		potato: {
			eyeL: 43, eyeR: 79, eyeY: 75, noseX: 60,
			armL: [24, 93], armR: [96, 93], armLen: 17,
			legL: [48, 120], legR: [72, 120],
			legLPath: 'M48 116L46 131L41 131', legRPath: 'M72 116L73 130L79 131',
			tail: [92, 106], tailPath: 'M92 106C109 107 112 92 101 90',
			top: [60, 38], neck: [61, 105, 0.6], phones: [20, 100, 72, 14],
			vein: [103, 42], ticks: [110, 68]
		}
	} as const;

	/** Closed mouths by face index: annoyed, skeptical, scowl, stubborn. */
	const QUIET_MOUTHS: Record<number, string> = {
		1: 'M-5 4.5L0 1.5L5 5',
		2: 'M-1 6L3 1L9 3',
		4: 'M-5 6Q-1 -1 5 5',
		5: 'M-6 4L-3 1.5L1 4.5'
	};

	interface Pose {
		d: string;
		shake?: boolean;
		palm?: readonly [number, number];
	}

	/** Bent-arm poses. Straight swinging arms (0-4) are animated in CSS instead. */
	const POSES: Record<ShibaBody, Record<number, Pose>> = {
		dog: {
			5: { d: 'M68 112L83 130M83 112L67 130' },
			6: { d: 'M72 110L50 101L42 76M83 108L108 94L101 70', shake: true },
			7: { d: 'M69 113L59 121L69 130M81 112L92 121L82 130' },
			8: { d: 'M69 113L68 130M82 109L100 102L84 85' },
			9: { d: 'M69 113L68 130M82 109L110 94L94 68', palm: [90, 63] }
		},
		potato: {
			5: { d: 'M24 97L50 111L70 105M96 97L72 112L50 104' },
			6: { d: 'M23 94L8 74L25 56M97 94L112 74L95 56', shake: true },
			7: { d: 'M23 92L9 101L25 109M97 92L111 101L95 109' },
			8: { d: 'M24 99L50 113L78 112M97 97L84 112L68 103' },
			9: { d: 'M24 94L20 110M97 95L110 82L84 78', palm: [79, 76] }
		}
	};

	const h1 = $derived(hashStr(seed, 1));
	const h2 = $derived(hashStr(seed, 7));
	const ah1 = $derived(hashStr(seed, 19));
	const ah2 = $derived(hashStr(seed, 31));
	const ah3 = $derived(hashStr(seed, 61));
	const mh1 = $derived(hashStr(motionSeed ?? seed, 13));
	const fh = $derived(hashStr(motionSeed ?? seed, 43));

	const coatCode = $derived(getItemCode(style?.coat) ?? DEFAULT_COAT_CODES[h1 % DEFAULT_COAT_CODES.length]);
	const coat = $derived(COAT_PALETTES[coatCode] ?? COAT_PALETTES.red);
	const accessoryCode = $derived(
		style !== null && style !== undefined
			? getItemCode(style.accessory)
			: DEFAULT_ACCESSORIES[h2 % DEFAULT_ACCESSORIES.length]
	);
	const armCode = $derived(getItemCode(style?.arm));
	const legCode = $derived(getItemCode(style?.leg));
	const faceCode = $derived(getItemCode(style?.face));

	// Body personality & speeds belong to the author (`seed`) so the same account behaves consistently everywhere
	const energy = $derived(legCode === 'turbo' ? 'frantic' : ENERGIES[ah1 % ENERGIES.length]);
	const armStyle = $derived(
		armCode && armCode in ARM_TO_INDEX ? ARM_TO_INDEX[armCode] : (mh1 >>> 4) % 10
	);
	const legStyle = $derived(
		legCode && legCode in LEG_TO_INDEX ? LEG_TO_INDEX[legCode] : (mh1 >>> 7) % 4
	);
	const headStyle = $derived((ah2 >>> 2) % 3); // 0: nod, 1: whip, 2: tilt-back
	const face = $derived(
		faceCode && faceCode in FACE_TO_INDEX ? FACE_TO_INDEX[faceCode] : fh % 6
	);

	// Skewed tempo buckets: consistent per author (`seed`), with phase offset per comment (`motionSeed`)
	const speed = $derived(legCode === 'turbo' ? 0.22 : SPEED_BUCKETS[ah2 % SPEED_BUCKETS.length]);
	const headSpeed = $derived(0.55 + ((ah3 % 11) * 0.1));
	const armSpeed = $derived(0.48 + (((ah3 >>> 4) % 11) * 0.1));
	const legSpeed = $derived(0.5 + (((ah3 >>> 8) % 10) * 0.1));
	const mouthSpeed = $derived(0.52 + (((ah3 >>> 12) % 10) * 0.1));
	const tailSpeed = $derived(0.42 + (((ah2 >>> 6) % 10) * 0.055));
	const phase = $derived(((mh1 >>> 8) % 47) * -0.09);

	const body = $derived<ShibaBody>(getItemCode(style?.body) === 'potato' ? 'potato' : 'dog');
	const isDog = $derived(body === 'dog');
	const fit = $derived(FIT[body]);
	const l = $derived(fit.eyeL);
	const r = $derived(fit.eyeR);
	const y = $derived(fit.eyeY);
	const eyeR = $derived(fit.eyeY + 1.5);
	const [hl, hr, hy, ht] = $derived(fit.phones);
	/** The dog stands up on its hind legs when both front legs are busy. */
	const rearing = $derived(isDog && [1, 2, 3, 6].includes(armStyle));
	const quiet = $derived(QUIET_MOUTHS[face] ?? QUIET_MOUTHS[1]);
	/** Raised arms lean outward; straight up they would vanish into the body outline. */
	const spread = $derived(armStyle === 3 || armStyle === 4 ? (isDog ? 40 : 32) : 0);
	const armLen = $derived(fit.armLen + (spread ? 5 : 0));
	const shouting = $derived(face === 0 || face === 3);
	const pose = $derived(POSES[body][armStyle]);
	/** Drawn in front of the head so raised paws are never hidden. */
	const armsInFront = $derived([2, 3, 4, 6, 8, 9].includes(armStyle));
	const drawnWidth = $derived(Math.round(size * 1.3));
</script>

<!-- Two alternating scribbles of the same line -->
{#snippet line(d: string, w = 3)}
	<g fill="none" stroke={coat.ink} stroke-width={w} stroke-linecap="round" stroke-linejoin="round">
		<path class="scribble-a" {d} />
		<path class="scribble-b" d={wobble(d)} />
	</g>
{/snippet}

{#snippet stroke(d: string, w = 2.6, color = coat.ink)}
	<path {d} fill="none" stroke={color} stroke-width={w} stroke-linecap="round" stroke-linejoin="round" />
{/snippet}

{#snippet arms()}
	{#if pose}
		<g class={pose.shake ? 'pose-clutch' : 'pose-huff'} style:transform-origin="60px 100px">
			{@render line(pose.d)}
			{#if pose.palm}
				<circle cx={pose.palm[0]} cy={pose.palm[1]} r="8" fill={coat.fur} stroke={coat.ink} stroke-width="2.6" />
				{@render stroke(`M${pose.palm[0] - 3} ${pose.palm[1] - 7}v5M${pose.palm[0] + 2} ${pose.palm[1] - 7}v5`, 2)}
			{/if}
		</g>
	{:else}
		<!-- The dog's far leg is mirrored so both front legs swing forward -->
		<g transform="translate({fit.armL[0]} {fit.armL[1]}) scale({isDog ? -1 : 1} 1) rotate({armStyle === 3 ? -spread : 0})">
			<g class="arm-left">{@render line(`M0 0L0.5 ${armLen}`)}</g>
		</g>
		<g transform="translate({fit.armR[0]} {fit.armR[1]}) rotate({spread})">
			<g class="arm-right">{@render line(`M0 0L0.5 ${armLen}`)}</g>
		</g>
	{/if}
{/snippet}

{#snippet features()}
	{#if accessoryCode !== 'sunglasses'}
		{#if face === 3}
			<!-- Mismatched spinning-out circles -->
			{@render stroke(`M${l} ${y - 6}C${l + 8} ${y - 6} ${l + 7} ${y + 6} ${l} ${y + 6}C${l - 7} ${y + 6} ${l - 8} ${y - 5} ${l + 1} ${y - 6.5}`, 2.4)}
			{@render stroke(`M${r} ${eyeR - 4}C${r + 5} ${eyeR - 4} ${r + 5} ${eyeR + 4} ${r} ${eyeR + 4}C${r - 5} ${eyeR + 4} ${r - 5} ${eyeR - 4} ${r + 1} ${eyeR - 4}`, 2.4)}
			<circle cx={l + 1} cy={y} r="1.6" fill={coat.ink} />
			<circle cx={r - 1} cy={eyeR} r="1.5" fill={coat.ink} />
		{:else if face === 1}
			{@render stroke(`M${l - 4} ${y}L${l + 4} ${y + 0.5}M${r - 4} ${eyeR}L${r + 4} ${eyeR - 0.5}`)}
		{:else if face === 4}
			{@render stroke(`M${l - 4} ${y - 2}L${l + 4} ${y + 2}M${r - 4} ${eyeR + 2}L${r + 4} ${eyeR - 2}`)}
		{:else if face === 5}
			{@render stroke(`M${l - 4} ${y - 3}L${l + 3} ${y}L${l - 4} ${y + 3}M${r + 4} ${eyeR - 3}L${r - 3} ${eyeR}L${r + 4} ${eyeR + 3}`)}
		{:else}
			{#if face === 0}
				<ellipse cx={l} cy={y} rx="2.7" ry="3" fill={coat.ink} />
			{:else}
				{@render stroke(`M${l - 4} ${y}L${l + 4} ${y + 1}`)}
			{/if}
			<ellipse cx={r} cy={eyeR} rx="2.7" ry="3" fill={coat.ink} />
		{/if}
	{/if}
	{#if face === 0}
		{@render stroke(`M${l - 5} ${y - 9}L${l + 4} ${y - 6}M${r - 4} ${eyeR - 5}L${r + 5} ${eyeR - 9.5}`)}
	{:else if face === 2}
		{@render stroke(`M${r - 4} ${eyeR - 8}L${r + 4} ${eyeR - 9}`)}
	{/if}

	<ellipse cx={fit.noseX} cy={y + 6} rx="3.4" ry="2.4" fill={coat.ink} />

	<!-- The mouth is one ㅅ stroke. It flips between two drawings instead of opening smoothly. -->
	<g transform="translate({fit.noseX + 1} {y + 12})">
		{#if shouting}
			<g class="mouth-a">{@render stroke(face === 3 ? 'M-10 13L0 0L12 12' : 'M-7 9L0 0L8 8', 2.8)}</g>
			<g class="mouth-b">{@render stroke('M-5.5 5L0 1.5L6 5.5', 2.8)}</g>
		{:else}
			<g class="mouth-a">{@render stroke(quiet, 2.8)}</g>
			<g class="mouth-b" transform="translate(0.6 2)">{@render stroke(quiet, 2.8)}</g>
		{/if}
	</g>

	{#if accessoryCode === 'round_glasses'}
		<g fill="rgba(255,255,255,0.25)" stroke={GEAR} stroke-width="2.5">
			<circle cx={l} cy={y} r="9" />
			<circle cx={r} cy={eyeR} r="8.6" />
			<path d="M{l + 9} {y}L{r - 8.6} {eyeR}" />
		</g>
	{:else if accessoryCode === 'square_glasses'}
		<g fill="rgba(255,255,255,0.25)" stroke={GEAR} stroke-width="2.5" stroke-linejoin="round">
			<path d="M{l - 9} {y - 7}L{l + 9} {y - 7.5}L{l + 9} {y + 7}L{l - 8.5} {y + 7.5}Z" />
			<path d="M{r - 9} {eyeR - 7.5}L{r + 9} {eyeR - 7}L{r + 8.5} {eyeR + 7}L{r - 9} {eyeR + 7}Z" />
			<path d="M{l + 9} {y - 1}L{r - 9} {eyeR - 1}" />
		</g>
	{:else if accessoryCode === 'monocle'}
		<circle cx={r} cy={eyeR} r="9" fill="rgba(255,255,255,0.25)" stroke="#b5852e" stroke-width="2.6" />
		{@render stroke(`M${r + 8} ${eyeR + 4}Q${r + 13} ${eyeR + 13} ${r + 7} ${eyeR + 22}`, 2, '#b5852e')}
	{:else if accessoryCode === 'sunglasses'}
		<g fill={GEAR} stroke={GEAR} stroke-width="2.5" stroke-linejoin="round">
			<path d="M{l - 10} {y - 6}L{l + 10} {y - 6}L{l + 7} {y + 6}L{l - 7} {y + 6.5}Z" />
			<path d="M{r - 10} {eyeR - 7}L{r + 10} {eyeR - 6.5}L{r + 7} {eyeR + 6}L{r - 7} {eyeR + 5.5}Z" />
			<path d="M{l + 9} {y - 4.5}L{r - 9} {eyeR - 5}" fill="none" />
		</g>
		{@render stroke(`M${l - 5} ${y + 1}L${l - 1} ${y - 3}M${r - 5} ${eyeR + 1}L${r - 1} ${eyeR - 3}`, 1.8, 'rgba(255,255,255,0.7)')}
	{:else if accessoryCode === 'mic'}
		<g transform="translate({fit.noseX + 15} {y + 20}) rotate(-38)">
			<path d="M-2.5 4L-1.5 20H1.5L2.5 4Z" fill={GEAR} stroke={GEAR} stroke-width="2" stroke-linejoin="round" />
			<circle r="5.5" fill="#8a817b" stroke={GEAR} stroke-width="2.4" />
		</g>
	{/if}
{/snippet}

{#snippet headgear()}
	{#if accessoryCode === 'headphones'}
		{@render stroke(`M${hl} ${hy}C${hl - 1} ${ht} ${hr + 1} ${ht} ${hr} ${hy}`, 4, GEAR)}
		<g fill="#d98236" stroke={GEAR} stroke-width="2.6">
			<rect x={hl - 5} y={hy - 8} width="9" height="18" rx="4" />
			<rect x={hr - 4} y={hy - 8} width="9" height="18" rx="4" />
		</g>
	{:else if accessoryCode === 'beret' || accessoryCode === 'gradcap' || accessoryCode === 'crown'}
		<g transform="translate({fit.top[0]} {fit.top[1]})" stroke={GEAR} stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">
			{#if accessoryCode === 'beret'}
				<path d="M-19 1C-22 -9 -8 -14 4 -13C17 -12 22 -4 17 1C6 5 -9 5 -19 1Z" fill="#8c4438" />
				<path d="M1 -13L3 -18" />
			{:else if accessoryCode === 'gradcap'}
				<path d="M-11 -5L-10 3Q0 7 11 3L11 -5Z" fill={GEAR} />
				<path d="M-22 -8L0 -16L22 -8L0 0Z" fill="#4a413c" />
				<path d="M19 -8L21 5" stroke="#f5b942" />
				<circle cx="21" cy="7" r="1.6" fill="#f5b942" stroke="#f5b942" />
			{:else}
				<path d="M-13 2L-15 -11L-6 -4L1 -16L7 -4L15 -12L13 2Z" fill="#f5b942" />
				<circle cx="0" cy="-3" r="2.2" fill="#d05f48" stroke="none" />
			{/if}
		</g>
	{/if}
{/snippet}

{#snippet neckwear()}
	{#if accessoryCode === 'red_tie' || accessoryCode === 'blue_tie'}
		<g
			transform="translate({fit.neck[0]} {fit.neck[1]}) scale({fit.neck[2]})"
			fill={accessoryCode === 'red_tie' ? '#c2523f' : '#3b6e8c'}
			stroke={GEAR}
			stroke-width="2.6"
			stroke-linejoin="round"
		>
			<path d="M-3 5L4 5L7 21L0 27L-6 20Z" />
			<path d="M-5 -1L5 -2L4 5L-4 5Z" />
		</g>
	{:else if accessoryCode === 'bowtie'}
		<g
			transform="translate({fit.neck[0]} {fit.neck[1] + 3}) scale({fit.neck[2] * 1.15})"
			fill="#d98236"
			stroke={GEAR}
			stroke-width="2.4"
			stroke-linejoin="round"
		>
			<path d="M0 0L-12 -6L-11 7ZM0 0L12 -7L12 6Z" />
			<circle r="2.4" fill={GEAR} />
		</g>
	{/if}
{/snippet}

<svg
	class={[
		'shiba-stand',
		`energy-${energy}`,
		`arms-${armStyle}`,
		`legs-${legStyle}`,
		`head-${headStyle}`,
		{ flip, talking, paused }
	]}
	style="--phase: {phase}s; --spd: {speed}; --hspd: {headSpeed}; --aspd: {armSpeed}; --lspd: {legSpeed}; --mspd: {mouthSpeed}; --tspd: {tailSpeed}s;"
	width={drawnWidth}
	height={Math.round((drawnWidth * 120) / 112)}
	viewBox="0 0 112 120"
	fill="none"
	aria-hidden="true"
>
	<g transform="translate(-5 -15)">
		<!-- Ground line stays on the floor -->
		<path class="shadow" d={isDog ? 'M20 133L104 132' : 'M24 133L98 132'} stroke="rgba(44, 35, 31, 0.16)" stroke-width="2.2" stroke-linecap="round" />

		<g class="whole-body">
			<g transform={rearing ? 'rotate(-13 38 130)' : undefined}>
				<g class="tail" style:transform-origin="{fit.tail[0]}px {fit.tail[1]}px">
					{@render stroke(fit.tailPath, 12)}
					{@render stroke(fit.tailPath, 6.2, coat.fur)}
				</g>

				<!-- Behind the body, so a lifted leg disappears into it -->
				<g class="leg-left" style:transform-origin="{fit.legL[0]}px {fit.legL[1]}px">
					{@render line(fit.legLPath)}
				</g>
				<g class="leg-right" style:transform-origin="{fit.legR[0]}px {fit.legR[1]}px">
					{@render line(fit.legRPath)}
				</g>

				{#if legStyle !== 0}
					<g class="stomp-dust-left" style:transform-origin="{fit.legL[0] - 8}px 131px">
						{@render stroke(`M${fit.legL[0] - 9} 128L${fit.legL[0] - 14} 125M${fit.legL[0] - 9} 132L${fit.legL[0] - 15} 132`, 2.2, '#d98236')}
					</g>
					<g class="stomp-dust-right" style:transform-origin="{fit.legR[0] + 9}px 131px">
						{@render stroke(`M${fit.legR[0] + 10} 128L${fit.legR[0] + 14} 125M${fit.legR[0] + 10} 132L${fit.legR[0] + 15} 132`, 2.2, '#d98236')}
					</g>
				{/if}

				{#if isDog}
					<path d="M42 82C27 85 23 96 26 112C42 116 70 116 84 113C91 106 90 94 85 84Z" fill={coat.muzzle} />
					<path d="M44 82C30 84 21 94 24 106C38 108 47 99 62 101C70 98 72 90 70 84Z" fill={coat.fur} />
					{@render line('M42 84C28 86 24 96 26 108C27 115 40 114 56 114L82 113C90 108 89 96 86 88')}
					{@render neckwear()}
					{#if !armsInFront}{@render arms()}{/if}
					<g class="head" style:transform-origin="70px 86px">
						<path d={DOG_HEAD.base} fill={coat.muzzle} />
						<path d={DOG_HEAD.cap} fill={coat.fur} />
						{@render line(DOG_HEAD.face)}
						{@render line(DOG_HEAD.ears)}
						{@render features()}
						{@render headgear()}
					</g>
				{:else}
					<path d={POTATO.base} fill={coat.muzzle} />
					<path d={POTATO.cap} fill={coat.fur} />
					{@render line(POTATO.outline)}
					{@render line(POTATO.ears)}
					{@render neckwear()}
					{#if !armsInFront}{@render arms()}{/if}
					<!-- No neck: only the face slides around on the potato -->
					<g class="head" style:transform-origin="61px 84px">{@render features()}</g>
					{@render headgear()}
				{/if}

				{#if armsInFront}{@render arms()}{/if}

				{#if shouting}
					<g transform="translate({fit.vein[0]} {fit.vein[1]})">
						<g class="anger-vein">
							{@render stroke('M-6 -2Q-2 -2 -2 -6M6 -2Q2 -2 2 -6M-6 2Q-2 2 -2 6M6 2Q2 2 2 6', 2.2, '#c84b31')}
						</g>
					</g>
				{/if}
				<g transform="translate({fit.ticks[0]} {fit.ticks[1]})">
					<g class="bark-ticks">
						{@render stroke('M-1 -7L4 -10M0 0L6 0M-2 7L3 11', 2.4, '#d98236')}
					</g>
				</g>
			</g>
		</g>
	</g>
</svg>

<style>
	@keyframes flip-frame {
		0% {
			opacity: 1;
		}
		50%,
		100% {
			opacity: 0;
		}
	}

	@keyframes insist-body {
		0%,
		100% {
			transform: translateY(0) scaleY(1) rotate(0deg);
		}
		22% {
			transform: translateY(0) scaleY(0.94) rotate(-3deg);
		}
		45% {
			transform: translateY(-3.5px) scaleY(1.05) rotate(2.8deg);
		}
		68% {
			transform: translateY(0) scaleY(0.95) rotate(-2.2deg);
		}
		86% {
			transform: translateY(-2.1px) scaleY(1.04) rotate(1.8deg);
		}
	}

	@keyframes frantic-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-2.8px) rotate(-3.8deg);
		}
		40% {
			transform: translateX(2.8px) rotate(3.8deg);
		}
		60% {
			transform: translateX(-2.1px) rotate(-3deg);
		}
		80% {
			transform: translateX(2.1px) rotate(3deg);
		}
	}

	@keyframes hop-body {
		0%,
		100% {
			transform: translateY(0) scaleY(0.96);
		}
		32% {
			transform: translateY(-9.1px) scaleY(1.04);
		}
		58% {
			transform: translateY(0) scaleY(0.95);
		}
		78% {
			transform: translateY(-4.9px) scaleY(1.02);
		}
	}

	@keyframes shadow-hop {
		0%,
		100% {
			transform: scaleX(1);
			opacity: 1;
		}
		32% {
			transform: scaleX(0.76);
			opacity: 0.65;
		}
		58% {
			transform: scaleX(1.04);
			opacity: 1;
		}
		78% {
			transform: scaleX(0.86);
			opacity: 0.8;
		}
	}

	@keyframes sassy-sway {
		0%,
		100% {
			transform: rotate(-5deg) translateX(-2px);
		}
		50% {
			transform: rotate(5deg) translateX(2px);
		}
	}

	@keyframes howl-lean {
		0%,
		100% {
			transform: rotate(0deg) scaleY(1);
		}
		35%,
		65% {
			transform: rotate(-6deg) scaleY(1.05);
		}
	}

	@keyframes tantrum-jump {
		0%,
		100% {
			transform: translate(0, 0) rotate(0deg);
		}
		18% {
			transform: translate(-2.5px, -5.6px) rotate(-5deg);
		}
		38% {
			transform: translate(2.5px, 0) rotate(4deg);
		}
		58% {
			transform: translate(-1.7px, -7px) rotate(-4deg);
		}
		78% {
			transform: translate(2px, 0) rotate(5deg);
		}
	}

	@keyframes shadow-tantrum {
		0%,
		100% {
			transform: scaleX(1);
			opacity: 1;
		}
		18% {
			transform: scaleX(0.8);
			opacity: 0.7;
		}
		38% {
			transform: scaleX(1.03);
			opacity: 1;
		}
		58% {
			transform: scaleX(0.76);
			opacity: 0.65;
		}
		78% {
			transform: scaleX(1.03);
			opacity: 1;
		}
	}

	@keyframes march-bob {
		0%,
		100% {
			transform: rotate(-3.5deg) translateY(0);
		}
		25% {
			transform: rotate(0deg) translateY(-3.5px);
		}
		50% {
			transform: rotate(3.5deg) translateY(0);
		}
		75% {
			transform: rotate(0deg) translateY(-3.5px);
		}
	}

	@keyframes wobble-lean {
		0%,
		100% {
			transform: rotate(-6.5deg);
		}
		50% {
			transform: rotate(6.5deg);
		}
	}

	@keyframes calm-breathe {
		0%,
		100% {
			transform: scaleY(1) rotate(-0.8deg);
		}
		50% {
			transform: scaleY(1.022) translateY(-1.1px) rotate(0.8deg);
		}
	}

	@keyframes sigh-slump {
		0%,
		100% {
			transform: translateY(0) scaleY(1);
		}
		35% {
			transform: translateY(-2.5px) scaleY(1.03) rotate(0.8deg);
		}
		68% {
			transform: translateY(1.5px) scaleY(0.955) rotate(-1.6deg);
		}
	}

	@keyframes pose-huff {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-1.3px);
		}
	}

	@keyframes clutch-tremble {
		0%,
		100% {
			transform: translate(0, 0) scaleX(1);
		}
		25% {
			transform: translate(-1.1px, -1.4px) scaleX(0.96);
		}
		50% {
			transform: translate(1.3px, 0.6px) scaleX(0.985);
		}
		75% {
			transform: translate(-0.8px, -1.1px) scaleX(0.955);
		}
	}

	@keyframes head-tremble-tight {
		0%,
		100% {
			transform: rotate(-2.2deg) translateX(-0.8px);
		}
		50% {
			transform: rotate(2.2deg) translateX(0.8px);
		}
	}

	@keyframes head-think-nod {
		0%,
		100% {
			transform: rotate(0deg) translateY(0);
		}
		50% {
			transform: rotate(-2.2deg) translateY(1.4px);
		}
	}

	@keyframes head-facepalm-shake {
		0%,
		100% {
			transform: rotate(-2.6deg) translateY(1.1px);
		}
		50% {
			transform: rotate(2.6deg) translateY(1.4px);
		}
	}

	@keyframes tail-wag-excited {
		0%,
		100% {
			transform: rotate(-11deg);
		}
		50% {
			transform: rotate(11deg);
		}
	}

	@keyframes head-nod-insist {
		0%,
		100% {
			transform: rotate(0deg) translateY(0);
		}
		22% {
			transform: rotate(-7.5deg) translateY(2px);
		}
		48% {
			transform: rotate(6.5deg) translateY(-1.4px);
		}
		74% {
			transform: rotate(-8deg) translateY(2.2px);
		}
	}

	@keyframes head-whip {
		0%,
		100% {
			transform: rotate(-9.5deg);
		}
		50% {
			transform: rotate(9.5deg);
		}
	}

	@keyframes head-howl {
		0%,
		100% {
			transform: rotate(0deg);
		}
		35%,
		65% {
			transform: rotate(-11deg) translateY(-1.7px);
		}
	}

	@keyframes arm-swing-left {
		0%,
		100% {
			transform: rotate(-18deg);
		}
		50% {
			transform: rotate(36deg);
		}
	}

	@keyframes arm-swing-right {
		0%,
		100% {
			transform: rotate(18deg);
		}
		50% {
			transform: rotate(-36deg);
		}
	}

	@keyframes arm-flap-left {
		0%,
		100% {
			transform: rotate(66deg);
		}
		50% {
			transform: rotate(106deg);
		}
	}

	@keyframes arm-flap-right {
		0%,
		100% {
			transform: rotate(-66deg);
		}
		50% {
			transform: rotate(-106deg);
		}
	}

	@keyframes arm-wild-left {
		0%,
		100% {
			transform: rotate(-28deg);
		}
		50% {
			transform: rotate(160deg);
		}
	}

	@keyframes arm-wild-right {
		0%,
		100% {
			transform: rotate(28deg);
		}
		50% {
			transform: rotate(-160deg);
		}
	}

	@keyframes arm-raise-left {
		0%,
		100% {
			transform: rotate(138deg);
		}
		45% {
			transform: rotate(168deg);
		}
	}

	@keyframes arm-raise-right {
		0%,
		100% {
			transform: rotate(-138deg);
		}
		45% {
			transform: rotate(-168deg);
		}
	}

	@keyframes arm-preach-rest {
		0%,
		100% {
			transform: rotate(6deg);
		}
		50% {
			transform: rotate(-8deg);
		}
	}

	@keyframes arm-preach-point {
		0%,
		100% {
			transform: rotate(-136deg);
		}
		30% {
			transform: rotate(-164deg);
		}
		60% {
			transform: rotate(-144deg);
		}
		80% {
			transform: rotate(-168deg);
		}
	}

	/* Lifted legs slide up behind the body */
	@keyframes leg-stomp-left {
		0%,
		48%,
		100% {
			transform: translateY(0) rotate(-1deg);
		}
		16%,
		28% {
			transform: translateY(-7px) rotate(13deg);
		}
		40% {
			transform: translateY(-2px) rotate(4deg);
		}
	}

	@keyframes leg-stomp-right {
		0%,
		48%,
		100% {
			transform: translateY(0) rotate(1deg);
		}
		16%,
		28% {
			transform: translateY(-7px) rotate(-13deg);
		}
		40% {
			transform: translateY(-2px) rotate(-4deg);
		}
	}

	@keyframes leg-drum-left {
		0%,
		100% {
			transform: translateY(0) rotate(-2deg);
		}
		45% {
			transform: translateY(-6px) rotate(10deg);
		}
	}

	@keyframes leg-drum-right {
		0%,
		100% {
			transform: translateY(0) rotate(2deg);
		}
		45% {
			transform: translateY(-6px) rotate(-10deg);
		}
	}

	@keyframes leg-tap-fast {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		45% {
			transform: translateY(-6px) rotate(-8deg);
		}
	}

	@keyframes stomp-dust-pop {
		0%,
		34%,
		70%,
		100% {
			opacity: 0;
			transform: scale(0.6);
		}
		46% {
			opacity: 0.95;
			transform: scale(1.22);
		}
		60% {
			opacity: 0.2;
			transform: scale(1.38);
		}
	}

	@keyframes drum-dust-pop {
		0%,
		100% {
			opacity: 0.12;
			transform: scale(0.85);
		}
		50% {
			opacity: 1;
			transform: scale(1.52);
		}
	}

	@keyframes vein-pulse {
		0%,
		100% {
			transform: scale(0.92);
			opacity: 0.8;
		}
		50% {
			transform: scale(1.16);
			opacity: 1;
		}
	}

	@keyframes ticks-pop {
		0%,
		100% {
			opacity: 0;
			transform: scale(0.75);
		}
		28%,
		55% {
			opacity: 0.92;
			transform: scale(1.08);
		}
		80% {
			opacity: 0.15;
			transform: scale(1.16);
		}
	}

	.shiba-stand {
		display: block;
		flex-shrink: 0;
		overflow: visible;
	}

	.shiba-stand.flip {
		transform: scaleX(-1);
	}

	/* Entire body (legs + torso + tail + arms + head) shares one root pivot so hips never disconnect */
	.whole-body {
		transform-box: view-box;
		transform-origin: 60px 131px;
		animation-delay: var(--phase);
	}

	.shadow {
		transform-box: view-box;
		transform-origin: 60px 132px;
	}

	.tail {
		transform-box: view-box;
		animation: tail-wag-excited var(--tspd) ease-in-out infinite;
		animation-delay: var(--phase);
	}

	.head {
		transform-box: view-box;
		animation-delay: var(--phase);
	}

	.head-0 .head {
		animation: head-nod-insist calc(0.86s * var(--spd) * var(--hspd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}
	.head-1 .head {
		animation: head-whip calc(0.64s * var(--spd) * var(--hspd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}
	.head-2 .head {
		animation: head-howl calc(1.12s * var(--spd) * var(--hspd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}

	.arm-left {
		transform-box: view-box;
		transform-origin: 0 0;
	}
	.arm-right {
		transform-box: view-box;
		transform-origin: 0 0;
	}

	/* Resting angles, seen when animation is off (shop thumbnails, reduced motion) */
	.arms-0 .arm-left {
		transform: rotate(24deg);
	}
	.arms-0 .arm-right {
		transform: rotate(-12deg);
	}
	.arms-1 .arm-left {
		transform: rotate(80deg);
	}
	.arms-1 .arm-right {
		transform: rotate(-80deg);
	}
	.arms-2 .arm-left {
		transform: rotate(120deg);
	}
	.arms-2 .arm-right {
		transform: rotate(-60deg);
	}
	.arms-3 .arm-left {
		transform: rotate(155deg);
	}
	.arms-3 .arm-right,
	.arms-4 .arm-right {
		transform: rotate(-155deg);
	}

	/* arms-0: steady opposite metronome swing */
	.arms-0 .arm-left {
		animation: arm-swing-left calc(0.78s * var(--spd) * var(--aspd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}
	.arms-0 .arm-right {
		animation: arm-swing-right calc(0.78s * var(--spd) * var(--aspd)) ease-in-out infinite;
		animation-delay: calc(var(--phase) - 0.39s * var(--spd) * var(--aspd));
	}

	/* arms-1: wide horizontal double-flap (진정해/파닥파닥) */
	.arms-1 .arm-left {
		animation: arm-flap-left calc(0.48s * var(--spd) * var(--aspd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}
	.arms-1 .arm-right {
		animation: arm-flap-right calc(0.48s * var(--spd) * var(--aspd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}

	/* arms-2: full chaotic thrash (-28deg to +160deg!) */
	.arms-2 .arm-left {
		animation: arm-wild-left calc(0.32s * var(--spd) * var(--aspd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}
	.arms-2 .arm-right {
		animation: arm-wild-right calc(0.32s * var(--spd) * var(--aspd)) ease-in-out infinite;
		animation-delay: calc(var(--phase) - 0.16s * var(--spd) * var(--aspd));
	}

	/* arms-3: both arms held straight up beside ears */
	.arms-3 .arm-left {
		animation: arm-raise-left calc(0.56s * var(--spd) * var(--aspd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}
	.arms-3 .arm-right {
		animation: arm-raise-right calc(0.56s * var(--spd) * var(--aspd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}

	/* arms-4: one arm down calm, right arm jabbing high skyward */
	.arms-4 .arm-left {
		animation: arm-preach-rest calc(1.1s * var(--spd) * var(--aspd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}
	.arms-4 .arm-right {
		animation: arm-preach-point calc(0.68s * var(--spd) * var(--aspd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}

	/* Two-drawing flipbook: a shows first, b fills the other half */
	.scribble-a {
		animation: flip-frame 0.5s steps(1) infinite;
	}
	.scribble-b {
		opacity: 0;
		animation: flip-frame 0.5s steps(1) -0.25s infinite;
	}
	.mouth-a,
	.mouth-b {
		--bark: max(0.24s, calc(0.7s * var(--spd) * var(--mspd)));
		animation: flip-frame var(--bark) steps(1) var(--phase) infinite;
	}
	.mouth-b {
		opacity: 0;
		animation-delay: calc(var(--phase) - var(--bark) / 2);
	}

	.bark-ticks {
		transform-box: view-box;
		transform-origin: 0 0;
		animation: ticks-pop calc(0.5s * var(--spd) * var(--mspd)) ease-in-out infinite;
		animation-delay: var(--phase);
		opacity: 0.55;
	}

	.talking .bark-ticks {
		opacity: 1;
	}

	.anger-vein {
		transform-box: view-box;
		transform-origin: 0 0;
		animation: vein-pulse calc(0.48s * var(--spd) * var(--mspd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}

	/* Hip-glued foot-stomping gestures */
	.leg-left {
		transform-box: view-box;
	}
	.leg-right {
		transform-box: view-box;
	}

	.stomp-dust-left {
		transform-box: view-box;
		opacity: 0;
	}
	.stomp-dust-right {
		transform-box: view-box;
		opacity: 0;
	}

	/* legs-1: heavy slow deliberate alternating stomp (쿵... 쿵...) */
	.legs-1 .leg-left {
		animation: leg-stomp-left calc(0.98s * var(--spd) * var(--lspd)) cubic-bezier(0.25, 0.9, 0.35, 1) infinite;
		animation-delay: var(--phase);
	}
	.legs-1 .leg-right {
		animation: leg-stomp-right calc(0.98s * var(--spd) * var(--lspd)) cubic-bezier(0.25, 0.9, 0.35, 1) infinite;
		animation-delay: calc(var(--phase) - 0.49s * var(--spd) * var(--lspd));
	}
	.legs-1 .stomp-dust-left {
		animation: stomp-dust-pop calc(0.98s * var(--spd) * var(--lspd)) ease-out infinite;
		animation-delay: var(--phase);
	}
	.legs-1 .stomp-dust-right {
		animation: stomp-dust-pop calc(0.98s * var(--spd) * var(--lspd)) ease-out infinite;
		animation-delay: calc(var(--phase) - 0.49s * var(--spd) * var(--lspd));
	}

	/* legs-2: impatient single right-foot tap (톡톡톡) */
	.legs-2 .leg-right {
		animation: leg-tap-fast calc(0.32s * var(--spd) * var(--lspd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}
	.legs-2 .stomp-dust-right {
		animation: stomp-dust-pop calc(0.32s * var(--spd) * var(--lspd)) ease-out infinite;
		animation-delay: var(--phase);
	}

	/* legs-3: rapid-fire drumroll double-stomp (다다다다닥!) */
	.legs-3 .leg-left {
		animation: leg-drum-left calc(0.24s * var(--spd) * var(--lspd)) linear infinite;
		animation-delay: var(--phase);
	}
	.legs-3 .leg-right {
		animation: leg-drum-right calc(0.24s * var(--spd) * var(--lspd)) linear infinite;
		animation-delay: calc(var(--phase) - 0.12s * var(--spd) * var(--lspd));
	}
	.legs-3 .stomp-dust-left {
		animation: drum-dust-pop calc(0.24s * var(--spd) * var(--lspd)) ease-out infinite;
		animation-delay: var(--phase);
	}
	.legs-3 .stomp-dust-right {
		animation: drum-dust-pop calc(0.24s * var(--spd) * var(--lspd)) ease-out infinite;
		animation-delay: calc(var(--phase) - 0.12s * var(--spd) * var(--lspd));
	}

	/* 8 chaotic whole-body personalities */
	.energy-podium .whole-body {
		animation: insist-body calc(0.84s * var(--spd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}
	.energy-frantic .whole-body {
		animation: frantic-shake calc(0.36s * var(--spd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}
	.energy-bouncy .whole-body {
		animation: hop-body calc(0.68s * var(--spd)) cubic-bezier(0.32, 0, 0.2, 1) infinite;
		animation-delay: var(--phase);
	}
	.energy-bouncy .shadow {
		animation: shadow-hop calc(0.68s * var(--spd)) cubic-bezier(0.32, 0, 0.2, 1) infinite;
		animation-delay: var(--phase);
	}
	.energy-sassy .whole-body {
		animation: sassy-sway calc(0.76s * var(--spd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}
	.energy-howl .whole-body {
		animation: howl-lean calc(1.12s * var(--spd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}
	.energy-tantrum .whole-body {
		animation: tantrum-jump calc(0.52s * var(--spd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}
	.energy-tantrum .shadow {
		animation: shadow-tantrum calc(0.52s * var(--spd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}
	.energy-march .whole-body {
		animation: march-bob calc(0.7s * var(--spd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}
	.energy-wobble .whole-body {
		animation: wobble-lean calc(0.88s * var(--spd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}
	.energy-calm .whole-body {
		animation: calm-breathe calc(2.2s * var(--spd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}
	.energy-sigh .whole-body {
		animation: sigh-slump calc(1.9s * var(--spd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}

	/* Expressive static+animated pose groups */
	.pose-huff {
		transform-box: view-box;
		animation: pose-huff calc(1.3s * var(--spd) * var(--aspd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}

	.pose-clutch {
		transform-box: view-box;
		animation: clutch-tremble calc(0.26s * var(--spd) * var(--aspd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}

	/* Keep head motion synced with paws resting on temples / chin / forehead */
	.shiba-stand.arms-6 .head {
		animation: head-tremble-tight calc(0.22s * var(--spd) * var(--hspd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}
	.shiba-stand.arms-8 .head {
		animation: head-think-nod calc(1.4s * var(--spd) * var(--hspd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}
	.shiba-stand.arms-9 .head {
		animation: head-facepalm-shake calc(1.5s * var(--spd) * var(--hspd)) ease-in-out infinite;
		animation-delay: var(--phase);
	}

	/* Disable all animations cleanly when paused (e.g., dense shop grid thumbnails) */
	.shiba-stand.paused * {
		animation: none !important;
	}

	@media (prefers-reduced-motion: reduce) {
		.shiba-stand * {
			animation: none !important;
		}
	}
</style>
