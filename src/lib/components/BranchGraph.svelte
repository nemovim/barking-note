<script lang="ts">
	import {
		forceCenter,
		forceCollide,
		forceLink,
		forceManyBody,
		forceSimulation,
		type Simulation,
		type SimulationLinkDatum,
		type SimulationNodeDatum
	} from 'd3-force';
	import { onDestroy } from 'svelte';
	import type { GraphNode, GraphResponse } from '#lib/types.ts';

	interface Props {
		graph: GraphResponse | null;
		onSelectNode: (id: string) => void;
	}

	let { graph, onSelectNode }: Props = $props();

	type SimNode = GraphNode & SimulationNodeDatum;
	type SimLink = SimulationLinkDatum<SimNode> & { sourceId: string; targetId: string };

	const CHILD_DOTS = ['#c2a892', '#8aa99b', '#86a3bf', '#a396b8', '#d9a466'];

	function hashId(id: string): number {
		let h = 0;
		for (let i = 0; i < id.length; i++) {
			h = (h * 31 + id.charCodeAt(i)) | 0;
		}
		return Math.abs(h);
	}

	let canvasEl: HTMLCanvasElement | undefined = $state();
	let containerEl: HTMLDivElement | undefined = $state();

	let hoveredNode = $state<SimNode | null>(null);
	let hoverPos = $state({ x: 0, y: 0 });

	let nodes: SimNode[] = [];
	let links: SimLink[] = [];
	let subtreeSizes = new Map<string, number>();
	let nodePositions = new Map<string, { x: number; y: number }>();
	let simulation: Simulation<SimNode, SimLink> | null = null;

	let knownNodeIds = new Set<string>();
	let ripples: Array<{ nodeId: string; startedAt: number }> = [];
	const RIPPLE_DURATION_MS = 950;
	let panX = 0;
	let panY = 0;
	let scale = 1;
	let width = $state(340);
	let height = 340;
	let rafId = 0;

	let draggingNode: SimNode | null = null;
	let isPanning = false;
	let movedDuringDrag = false;
	let lastPointerX = 0;
	let lastPointerY = 0;

	function nodeRadius(node: SimNode): number {
		const weight = Math.max(node.subtreeCount, node.childCount, subtreeSizes.get(node.id) ?? 0);
		const scaled = Math.min(20, 4.5 + Math.log1p(weight) * 3.1);
		return node.role === 'center' ? Math.max(10, scaled) : scaled;
	}

	function nodeColor(node: SimNode): string {
		if (node.role === 'center') return '#e08d3f';
		if (node.role === 'ancestor') return '#b5a496';
		return CHILD_DOTS[hashId(node.id) % CHILD_DOTS.length];
	}

	function screenToWorld(sx: number, sy: number) {
		return {
			x: (sx - width / 2 - panX) / scale,
			y: (sy - height / 2 - panY) / scale
		};
	}

	function findNodeAt(sx: number, sy: number): SimNode | null {
		const { x, y } = screenToWorld(sx, sy);
		for (let i = nodes.length - 1; i >= 0; i--) {
			const n = nodes[i];
			const r = nodeRadius(n) + 7;
			const dx = x - (n.x ?? 0);
			const dy = y - (n.y ?? 0);
			if (dx * dx + dy * dy <= r * r) return n;
		}
		return null;
	}

	function scheduleDraw() {
		if (rafId) return;
		rafId = requestAnimationFrame(() => {
			rafId = 0;
			draw();
		});
	}

	function draw() {
		if (!canvasEl) return;
		const ctx = canvasEl.getContext('2d');
		if (!ctx) return;

		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, width, height);

		ctx.save();
		ctx.translate(width / 2 + panX, height / 2 + panY);
		ctx.scale(scale, scale);

		const nowMs = performance.now();
		const activeRipples = ripples.filter((rp) => nowMs - rp.startedAt < RIPPLE_DURATION_MS);
		ripples = activeRipples;

		const hoveredId = hoveredNode?.id ?? null;
		const centerNode = nodes.find((n) => n.role === 'center');
		const centerDepth = centerNode?.depth ?? 0;

		for (const link of links) {
			const source = link.source as SimNode;
			const target = link.target as SimNode;
			if (source.x == null || source.y == null || target.x == null || target.y == null) continue;

			const highlighted = hoveredId && (source.id === hoveredId || target.id === hoveredId);
			const onSpine =
				(source.role === 'ancestor' || source.role === 'center') &&
				(target.role === 'ancestor' || target.role === 'center');

			ctx.beginPath();
			ctx.moveTo(source.x, source.y);
			ctx.lineTo(target.x, target.y);
			ctx.strokeStyle = highlighted
				? '#3b2f2a'
				: onSpine
					? 'rgba(217, 130, 54, 0.55)'
					: 'rgba(154, 135, 122, 0.25)';
			ctx.lineWidth = highlighted ? 1.8 : onSpine ? 1.6 : 1;
			ctx.stroke();
		}

		// Expanding ripple waves
		for (const rp of activeRipples) {
			const node = nodes.find((n) => n.id === rp.nodeId);
			if (!node || node.x == null || node.y == null) continue;
			const t = (nowMs - rp.startedAt) / RIPPLE_DURATION_MS;
			const ease = 1 - (1 - t) * (1 - t);
			const radius = nodeRadius(node) + ease * 26;
			ctx.beginPath();
			ctx.arc(node.x, node.y, radius, 0, Math.PI * 2);
			ctx.strokeStyle = `rgba(217, 130, 54, ${(1 - t) * 0.65})`;
			ctx.lineWidth = Math.max(0.8, (1 - t) * 2.4);
			ctx.stroke();
		}

		for (const node of nodes) {
			if (node.x == null || node.y == null) continue;
			const r = nodeRadius(node);
			const isHovered = node.id === hoveredId;
			const depthDist = Math.abs(node.depth - centerDepth);
			const alpha =
				node.role === 'center' || isHovered ? 1 : Math.max(0.45, 1 - depthDist * 0.08);

			ctx.globalAlpha = alpha;

			if (node.role === 'center') {
				ctx.beginPath();
				ctx.arc(node.x, node.y, r + 6, 0, Math.PI * 2);
				ctx.fillStyle = 'rgba(217, 130, 54, 0.22)';
				ctx.fill();
			}

			ctx.beginPath();
			ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
			ctx.fillStyle = nodeColor(node);
			ctx.fill();
			ctx.strokeStyle = isHovered || node.role === 'center' ? '#2c2623' : 'rgba(255, 255, 255, 0.95)';
			ctx.lineWidth = isHovered ? 2 : 1.2;
			ctx.stroke();
		}

		ctx.globalAlpha = 1;

		ctx.restore();

		if (activeRipples.length > 0) {
			scheduleDraw();
		}
	}

	function rebuildSimulation(nextGraph: GraphResponse | null) {
		simulation?.stop();

		if (!nextGraph) {
			nodes = [];
			links = [];
			scheduleDraw();
			return;
		}

		const nextNodes: SimNode[] = nextGraph.nodes.map((n) => {
			const existingPos = nodePositions.get(n.id);
			const parentPos = n.parentId ? nodePositions.get(n.parentId) : undefined;
			const angle = Math.random() * Math.PI * 2;
			return {
				...n,
				x: existingPos?.x ?? (parentPos ? parentPos.x + Math.cos(angle) * 24 : Math.cos(angle) * 32),
				y: existingPos?.y ?? (parentPos ? parentPos.y + Math.sin(angle) * 24 : Math.sin(angle) * 32)
			};
		});

		const nowMs = performance.now();
		if (knownNodeIds.size > 0) {
			for (const n of nextNodes) {
				if (!knownNodeIds.has(n.id) || n.id === nextGraph.centerId) {
					ripples.push({ nodeId: n.id, startedAt: nowMs });
				}
			}
		} else {
			ripples.push({ nodeId: nextGraph.centerId, startedAt: nowMs });
		}
		knownNodeIds = new Set(nextNodes.map((n) => n.id));
		scheduleDraw();

		const nodeById = new Map(nextNodes.map((n) => [n.id, n]));
		const nextLinks: SimLink[] = nextGraph.edges
			.filter((e) => nodeById.has(e.source) && nodeById.has(e.target))
			.map((e) => ({
				source: e.source,
				target: e.target,
				sourceId: e.source,
				targetId: e.target
			}));

		// Compute visible subtree size per node (descendant count including unexpanded direct children)
		const childrenByParent = new Map<string, string[]>();
		for (const e of nextLinks) {
			const list = childrenByParent.get(e.sourceId);
			if (list) list.push(e.targetId);
			else childrenByParent.set(e.sourceId, [e.targetId]);
		}
		const memo = new Map<string, number>();
		const visiting = new Set<string>();
		const countSubtree = (id: string): number => {
			const cached = memo.get(id);
			if (cached !== undefined) return cached;
			if (visiting.has(id)) return 0;
			visiting.add(id);
			const node = nodeById.get(id);
			const direct = childrenByParent.get(id) ?? [];
			let descendantTotal = Math.max(direct.length, node?.childCount ?? 0);
			for (const childId of direct) {
				descendantTotal += countSubtree(childId);
			}
			const total = Math.max(descendantTotal, node?.subtreeCount ?? 0);
			visiting.delete(id);
			memo.set(id, total);
			return total;
		};
		const nextSizes = new Map<string, number>();
		for (const n of nextNodes) {
			nextSizes.set(n.id, countSubtree(n.id));
		}
		subtreeSizes = nextSizes;

		nodes = nextNodes;
		links = nextLinks;

		simulation = forceSimulation<SimNode>(nodes)
			.force(
				'link',
				forceLink<SimNode, SimLink>(links)
					.id((d) => d.id)
					.distance((l) => 22 + nodeRadius(l.source as SimNode) + nodeRadius(l.target as SimNode))
					.strength(0.9)
			)
			.force('charge', forceManyBody<SimNode>().strength(-95))
			.force('collide', forceCollide<SimNode>().radius((d) => nodeRadius(d) + 5))
			.force('center', forceCenter(0, 0).strength(0.06))
			.alpha(0.85)
			.on('tick', () => {
				for (const n of nodes) {
					if (n.x != null && n.y != null) {
						nodePositions.set(n.id, { x: n.x, y: n.y });
					}
				}
				scheduleDraw();
			});
	}

	function resizeCanvas() {
		if (!canvasEl || !containerEl) return;
		const rect = containerEl.getBoundingClientRect();
		width = Math.max(200, rect.width);
		height = Math.max(220, rect.height);
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		canvasEl.width = Math.floor(width * dpr);
		canvasEl.height = Math.floor(height * dpr);
		scheduleDraw();
	}

	function resetView() {
		panX = 0;
		panY = 0;
		scale = 1;
		scheduleDraw();
	}

	function handlePointerDown(event: PointerEvent) {
		if (!canvasEl) return;
		const rect = canvasEl.getBoundingClientRect();
		const sx = event.clientX - rect.left;
		const sy = event.clientY - rect.top;
		lastPointerX = sx;
		lastPointerY = sy;
		movedDuringDrag = false;

		const hit = findNodeAt(sx, sy);
		if (hit) {
			draggingNode = hit;
			hit.fx = hit.x;
			hit.fy = hit.y;
			simulation?.alphaTarget(0.25).restart();
		} else {
			isPanning = true;
		}
		canvasEl.setPointerCapture(event.pointerId);
	}

	function handlePointerMove(event: PointerEvent) {
		if (!canvasEl) return;
		const rect = canvasEl.getBoundingClientRect();
		const sx = event.clientX - rect.left;
		const sy = event.clientY - rect.top;
		const dx = sx - lastPointerX;
		const dy = sy - lastPointerY;
		if (Math.abs(dx) > 2 || Math.abs(dy) > 2) movedDuringDrag = true;

		if (draggingNode) {
			const world = screenToWorld(sx, sy);
			draggingNode.fx = world.x;
			draggingNode.fy = world.y;
			scheduleDraw();
		} else if (isPanning) {
			panX += dx;
			panY += dy;
			scheduleDraw();
		} else {
			const hit = findNodeAt(sx, sy);
			if (hit !== hoveredNode) {
				hoveredNode = hit;
				scheduleDraw();
			}
			hoverPos = { x: sx, y: sy };
			canvasEl.style.cursor = hit ? 'pointer' : 'grab';
		}

		lastPointerX = sx;
		lastPointerY = sy;
	}

	function handlePointerUp(event: PointerEvent) {
		if (!canvasEl) return;
		if (draggingNode) {
			const clicked = !movedDuringDrag ? draggingNode : null;
			draggingNode.fx = null;
			draggingNode.fy = null;
			draggingNode = null;
			simulation?.alphaTarget(0);
			if (clicked) onSelectNode(clicked.id);
		}
		isPanning = false;
		if (canvasEl.hasPointerCapture(event.pointerId)) {
			canvasEl.releasePointerCapture(event.pointerId);
		}
	}

	function handleWheel(event: WheelEvent) {
		event.preventDefault();
		const factor = event.deltaY < 0 ? 1.12 : 0.89;
		scale = Math.max(0.4, Math.min(3, scale * factor));
		scheduleDraw();
	}

	$effect(() => {
		rebuildSimulation(graph);
	});

	$effect(() => {
		if (!containerEl) return;
		resizeCanvas();
		const observer = new ResizeObserver(() => resizeCanvas());
		observer.observe(containerEl);
		return () => observer.disconnect();
	});

	onDestroy(() => {
		simulation?.stop();
		if (rafId) cancelAnimationFrame(rafId);
	});
</script>

<div class="graph-wrap" bind:this={containerEl} aria-label="가지 그래프">
	<canvas
		bind:this={canvasEl}
		onpointerdown={handlePointerDown}
		onpointermove={handlePointerMove}
		onpointerup={handlePointerUp}
		onpointerleave={() => {
			hoveredNode = null;
			scheduleDraw();
		}}
		onwheel={handleWheel}
	></canvas>

	<button type="button" class="reset-btn" onclick={resetView} aria-label="중앙으로" title="중앙으로">
		<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
			<circle cx="12" cy="12" r="5" stroke="currentColor" stroke-width="2" />
			<path d="M12 2v4M12 18v4M2 12h4M18 12h4" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
		</svg>
	</button>

	{#if hoveredNode}
		<div
			class="tooltip"
			style="left: {Math.min(width - 180, Math.max(8, hoverPos.x + 12))}px; top: {Math.max(8, hoverPos.y - 36)}px;"
		>
			{hoveredNode.preview}
		</div>
	{/if}
</div>

<style>
	.graph-wrap {
		position: relative;
		width: 100%;
		height: 100%;
		min-height: 260px;
		border: 1px solid var(--line);
		border-radius: 18px;
		background: var(--surface);
		box-shadow: var(--shadow-sm);
		touch-action: none;
		overflow: hidden;
	}

	canvas {
		width: 100%;
		height: 100%;
		display: block;
	}

	.reset-btn {
		position: absolute;
		top: 0.65rem;
		right: 0.65rem;
		width: 30px;
		height: 30px;
		display: grid;
		place-items: center;
		border: 1.5px solid var(--line);
		background: rgba(255, 250, 242, 0.94);
		border-radius: 999px;
		padding: 0;
		color: var(--ink-soft);
		cursor: pointer;
	}

	.reset-btn:hover {
		color: var(--ink);
		background: var(--shiba-soft);
		border-color: var(--shiba-border);
	}

	.tooltip {
		position: absolute;
		pointer-events: none;
		background: #3b2f2a;
		color: #fffaf2;
		padding: 0.34rem 0.7rem;
		border-radius: 999px;
		max-width: 180px;
		font-size: 0.74rem;
		line-height: 1.3;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		box-shadow: 0 4px 12px rgba(59, 47, 42, 0.18);
	}
</style>
