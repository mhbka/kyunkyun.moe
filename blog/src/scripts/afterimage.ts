/**
 * Creates a non-interactive visual copy of an element, pinned over its current
 * on-screen rect, for afterimage effects. The copy leaves layout untouched
 * (fixed positioning) and is inserted next to the original so inherited
 * selectors keep styling it. Callers animate it and must remove it afterwards.
 *
 * A hollow copy skips the element's children and is cut to the visible part of
 * the viewport, so afterimages of very tall cards stay cheap.
 */
export interface AfterimageOptions {
	hollow?: boolean;
}

export function createAfterimage(
	element: HTMLElement,
	placement: 'beforebegin' | 'afterend' = 'beforebegin',
	{ hollow = false }: AfterimageOptions = {},
): HTMLElement | null {
	const parent = element.parentElement;
	const rect = element.getBoundingClientRect();
	if (!parent || rect.width === 0 || rect.height === 0) return null;

	const top = hollow ? Math.max(rect.top, 0) : rect.top;
	const height = hollow ? Math.min(rect.bottom, window.innerHeight) - top : rect.height;
	if (height <= 0) return null;

	const ghost = element.cloneNode(!hollow) as HTMLElement;
	ghost.removeAttribute('id');
	ghost.removeAttribute('data-sfx');
	ghost.classList.remove('click-feedback-pressed');
	ghost.classList.remove('click-feedback-pop');
	ghost.setAttribute('aria-hidden', 'true');
	ghost.setAttribute('inert', '');
	ghost.tabIndex = -1;
	if (!hollow) {
		for (const node of ghost.querySelectorAll('[id]')) node.removeAttribute('id');
		for (const media of ghost.querySelectorAll<HTMLMediaElement>('video, audio')) {
			media.removeAttribute('autoplay');
			media.pause();
		}
	}

	const style = ghost.style;
	style.setProperty('position', 'fixed', 'important');
	style.setProperty('inset', 'auto', 'important');
	style.setProperty('top', `${top}px`, 'important');
	style.setProperty('left', `${rect.left}px`, 'important');
	style.setProperty('width', `${rect.width}px`, 'important');
	style.setProperty('height', `${height}px`, 'important');
	style.setProperty('margin', '0', 'important');
	style.setProperty('box-sizing', 'border-box', 'important');
	style.setProperty('z-index', '0', 'important');
	style.setProperty('pointer-events', 'none', 'important');
	style.setProperty('animation', 'none', 'important');
	style.setProperty('transition', 'none', 'important');
	style.setProperty('view-transition-name', 'none', 'important');

	element.insertAdjacentElement(placement, ghost);
	return ghost;
}
