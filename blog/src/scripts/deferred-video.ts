/**
 * Keeps post videos out of the router's body swap. Astro re-creates every `<video>` it swaps in,
 * so videos in an incoming page are parked in `<post-video>` templates (which the swap cannot see)
 * and turned back into real videos once they are near the viewport.
 */

const ACTIVATION_MARGIN = '800px 0px';

/** Real videos only replace a placeholder whose frame already reserves their final size. */
const DEFERRABLE_VIDEO = '.media-frame.media-sized > video';

/** Stands in for one video until it is near the viewport, then swaps the real element in. */
class PostVideo extends HTMLElement {
	#observer?: IntersectionObserver;

	connectedCallback() {
		if (typeof IntersectionObserver === 'undefined') {
			this.activate();
			return;
		}
		this.#observer = new IntersectionObserver((entries) => {
			if (entries.some((entry) => entry.isIntersecting)) this.activate();
		}, { rootMargin: ACTIVATION_MARGIN });
		this.#observer.observe(this);
	}

	disconnectedCallback() {
		this.#observer?.disconnect();
	}

	/** Replaces this placeholder with its video; safe to call more than once. */
	activate() {
		const template = this.querySelector('template');
		if (!template || !this.parentNode) return;
		this.#observer?.disconnect();
		this.replaceWith(document.importNode(template.content, true));
	}
}

/** Swaps every deferrable video in a not-yet-displayed document for a placeholder. */
export function deferVideos(doc: Document) {
	doc.querySelectorAll<HTMLVideoElement>(DEFERRABLE_VIDEO).forEach((video) => {
		const placeholder = doc.createElement('post-video');
		const template = doc.createElement('template');
		video.replaceWith(placeholder);
		template.content.append(video);
		placeholder.append(template);
	});
}

/** Starts any placeholders inside `root`, such as the slide a gallery is about to show. */
export function activateDeferredVideos(root: ParentNode) {
	root.querySelectorAll<PostVideo>('post-video').forEach((placeholder) => placeholder.activate());
}

/** Registers the placeholder element and parks videos of incoming client-routed pages. */
export function initDeferredVideo() {
	if (!customElements.get('post-video')) customElements.define('post-video', PostVideo);
	document.addEventListener('astro:before-preparation', (event) => {
		const loader = event.loader;
		event.loader = async () => {
			await loader();
			if (!event.defaultPrevented && event.newDocument !== document) deferVideos(event.newDocument);
		};
	});
}
