import type { PostMediaMap } from '../../lib/models/media.ts';
import type { PostSummary } from '../../lib/models/posts.ts';

/** Shortens large counts, e.g. 1234 becomes "1.2k". */
export function formatCount(count: number): string {
	if (count < 1000) return String(count);
	const thousands = Math.round(count / 100) / 10;
	return `${Number.isInteger(thousands) ? thousands : thousands.toFixed(1)}k`;
}

/** Builds the lowercase content-size hint shown for posts. */
export function formatPostGauge({ charCount, imageCount, videoCount }: Pick<PostSummary, 'charCount' | 'imageCount' | 'videoCount'>): string {
	const parts = [`${formatCount(charCount)} chars`];
	if (imageCount > 0) parts.push(`${imageCount} ${imageCount === 1 ? 'pic' : 'pics'}`);
	if (videoCount > 0) parts.push(`${videoCount} ${videoCount === 1 ? 'video' : 'videos'}`);
	return parts.join(' · ');
}

/** Counts a full post's media like the listing API does, ignoring generated video posters. */
export function countPostMedia(media: PostMediaMap): Pick<PostSummary, 'imageCount' | 'videoCount'> {
	const items = Object.values(media);
	const posterIds = new Set(items.map((item) => item.videoPosterId).filter(Boolean));
	return {
		imageCount: items.filter((item) => item.mediaKind === 'image' && !posterIds.has(item.id)).length,
		videoCount: items.filter((item) => item.mediaKind === 'video').length,
	};
}
