export type RandomMode = 'any' | 'leaf' | 'deep' | 'active';

export type ShibaItemCategory = 'body' | 'coat' | 'accessory' | 'arm' | 'leg' | 'face';
export type ShibaItemRarity = 'common' | 'rare' | 'legendary';

export interface ShibaStyle {
	body?: string | null;
	coat?: string | null;
	accessory?: string | null;
	arm?: string | null;
	leg?: string | null;
	face?: string | null;
}

export interface AuthorDTO {
	id: string;
	nickname: string;
	influence: number;
	spent: number;
	balance: number;
	shibaStyle: ShibaStyle | null;
	noteCount: number;
}

export interface RankedAuthorDTO extends AuthorDTO {
	rank: number;
}

export interface ThreadDTO {
	id: string;
	parentId: string | null;
	authorId: string | null;
	authorNickname: string | null;
	authorStyle: ShibaStyle | null;
	content: string;
	depth: number;
	childCount: number;
	subtreeCount: number;
	createdAt: number;
	updatedAt: number;
}

export interface ThreadBreadcrumb {
	id: string;
	preview: string;
	depth: number;
}

export interface StatsBucket {
	totalNotes: number;
	totalAuthors: number;
	maxDepth: number;
}

export interface SiteStats {
	today: StatsBucket;
	all: StatsBucket;
}

export interface ThreadViewResponse {
	main: ThreadDTO;
	parent: ThreadDTO | null;
	grandparent: ThreadDTO | null;
	children: ThreadDTO[];
	ancestors: ThreadBreadcrumb[];
	version: string;
}

export interface GraphNode {
	id: string;
	parentId: string | null;
	preview: string;
	depth: number;
	childCount: number;
	subtreeCount: number;
	role: 'center' | 'ancestor' | 'descendant';
}

export interface GraphEdge {
	source: string;
	target: string;
}

export interface GraphResponse {
	centerId: string;
	depth: number;
	nodes: GraphNode[];
	edges: GraphEdge[];
	truncated: boolean;
}
