/**
 * Keeps most of a long post out of the router's body swap. The part of an incoming post past the first
 * screens is parked in inert `<post-chunk>` templates, which cost no style, layout or media work, and is
 * put back in small idle batches once the page has settled. Direct page loads still get the full HTML.
 */

/** Rendered height, in rem, past which the rest of a post is parked. */
const LIVE_HEIGHT_REM = 120;
/** Posts with fewer parked blocks than this aren't worth splitting. */
const MIN_PARKED_BLOCKS = 12;
const MAX_BLOCKS_PER_CHUNK = 8;
const BLOCK_GAP_REM = 1;
const START_DELAY_MS = 300;
const HEADING = /^h[1-6]$/;

const pending = new Set<PostChunk>();
let scheduled = 0;

/** Rough rendered height of a block, mirroring the intrinsic sizes in markdown-content.css. */
function estimateBlockRem(block: Element): number {
	if (block.localName === 'post-gallery' || block.matches('figure.video')) return 28;
	if (block.localName === 'pre' || block.localName === 'table') return 12;
	if (block.querySelector('img, video, post-video')) return 20;
	const lines = Math.max(1, Math.ceil((block.textContent?.length ?? 0) / 90));
	return lines * 1.7;
}

type IdleDeadline = { timeRemaining(): number };

function whenIdle(callback: (deadline: IdleDeadline) => void) {
	if (typeof requestIdleCallback === 'function') return requestIdleCallback(callback, { timeout: 400 });
	return window.setTimeout(() => callback({ timeRemaining: () => 10 }), 50);
}

function schedule(delay = 0) {
	if (scheduled || pending.size === 0) return;
	scheduled = window.setTimeout(() => {
		whenIdle((deadline) => {
			scheduled = 0;
			do {
				pending.values().next().value?.materialize();
			} while (pending.size > 0 && deadline.timeRemaining() > 8);
			schedule();
		});
	}, delay);
}

/** Puts every parked chunk back right away, for anything that needs the whole post to exist. */
export function materializeAllChunks() {
	for (const chunk of [...pending]) chunk.materialize();
}

/** Stands in for a run of consecutive post blocks until it is restored from its template. */
class PostChunk extends HTMLElement {
	connectedCallback() {
		pending.add(this);
		schedule(START_DELAY_MS);
	}

	disconnectedCallback() {
		pending.delete(this);
	}

	/** Replaces this placeholder with its blocks; safe to call more than once. */
	materialize() {
		pending.delete(this);
		const template = this.querySelector('template');
		if (!template || !this.parentNode) return;
		this.replaceWith(document.importNode(template.content, true));
	}
}

/** Parks the blocks of a not-yet-displayed post that fall past its first screens. */
export function deferPostBlocks(doc: Document) {
	const root = doc.getElementById('post-content');
	if (!root) return;
	const blocks = Array.from(root.children);

	let height = 0;
	let start = 0;
	while (start < blocks.length && height < LIVE_HEIGHT_REM) {
		height += estimateBlockRem(blocks[start]) + BLOCK_GAP_REM;
		start++;
	}
	if (blocks.slice(start).filter((block) => !HEADING.test(block.localName)).length < MIN_PARKED_BLOCKS) return;

	// Headings stay in place because the table of contents reads them.
	let run: Element[] = [];
	const park = () => {
		if (run.length === 0) return;
		const chunk = doc.createElement('post-chunk');
		const template = doc.createElement('template');
		const rem = run.reduce((total, block) => total + estimateBlockRem(block) + BLOCK_GAP_REM, 0);
		chunk.setAttribute('style', `height:${rem.toFixed(1)}rem`);
		run[0].before(chunk);
		template.content.append(...run);
		chunk.append(template);
		run = [];
	};
	for (const block of blocks.slice(start)) {
		if (HEADING.test(block.localName)) park();
		else {
			run.push(block);
			if (run.length === MAX_BLOCKS_PER_CHUNK) park();
		}
	}
	park();
}

/** Registers the placeholder element and parks the posts of incoming client-routed pages. */
export function initDeferredPost() {
	if (customElements.get('post-chunk')) return;
	customElements.define('post-chunk', PostChunk);

	// Anything that jumps around or searches the page needs real content, not estimated heights.
	document.addEventListener('click', (event) => {
		if (pending.size > 0 && event.target instanceof Element && event.target.closest('a[href*="#"]')) materializeAllChunks();
	}, true);
	document.addEventListener('keydown', (event) => {
		if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') materializeAllChunks();
	}, true);
	window.addEventListener('hashchange', materializeAllChunks);
	window.addEventListener('beforeprint', materializeAllChunks);

	document.addEventListener('astro:before-preparation', (event) => {
		const loader = event.loader;
		event.loader = async () => {
			await loader();
			if (event.defaultPrevented || event.newDocument === document) return;
			// Restored scroll positions and hash targets are only right once the post has its real height.
			if (event.navigationType === 'traverse' || event.to.hash) return;
			deferPostBlocks(event.newDocument);
		};
	});
}
