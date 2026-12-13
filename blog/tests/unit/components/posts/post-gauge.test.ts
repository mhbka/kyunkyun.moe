import assert from 'node:assert/strict';
import test from 'node:test';

import type { PostMedia } from '../../../../src/lib/models/media.ts';
import { countPostMedia, formatCount, formatPostGauge } from '../../../../src/components/posts/post-gauge.ts';

/** Builds minimal media for counting tests. */
function media(id: string, mediaKind: PostMedia['mediaKind'], videoPosterId: string | null = null): PostMedia {
	return { id, postId: 'post', mediaKind, status: 'ready', publicUrl: null, videoPosterId, posterUrl: null, contentType: '', width: null, height: null, createdAt: '' };
}

test('counts post media without video poster images', () => {
	const items = [media('a', 'image'), media('b', 'image'), media('v', 'video', 'p'), media('p', 'image')];
	const counts = countPostMedia(Object.fromEntries(items.map((item) => [item.id, item])));
	assert.deepEqual(counts, { imageCount: 2, videoCount: 1 });
});

test('abbreviates counts from one thousand upward', () => {
	assert.equal(formatCount(0), '0');
	assert.equal(formatCount(999), '999');
	assert.equal(formatCount(1000), '1k');
	assert.equal(formatCount(1234), '1.2k');
	assert.equal(formatCount(12500), '12.5k');
});

test('omits media that a post does not have and pluralizes the rest', () => {
	assert.equal(formatPostGauge({ charCount: 800, imageCount: 0, videoCount: 0 }), '800 chars');
	assert.equal(formatPostGauge({ charCount: 1500, imageCount: 1, videoCount: 1 }), '1.5k chars · 1 pic · 1 video');
	assert.equal(formatPostGauge({ charCount: 3000, imageCount: 4, videoCount: 2 }), '3k chars · 4 pics · 2 videos');
});
