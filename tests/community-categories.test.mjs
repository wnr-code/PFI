import test from 'node:test';
import assert from 'node:assert/strict';
import { COMMUNITY_CATEGORIES, validCommunityCategory } from '../src/lib/community-categories.js';
import { legacyPostDetails } from '../server/post-security.mjs';

test('community categories have unique stable identifiers and reject unknown values', () => {
  assert.equal(COMMUNITY_CATEGORIES.length, 10);
  assert.equal(new Set(COMMUNITY_CATEGORIES.map(([id]) => id)).size, 10);
  assert.equal(validCommunityCategory('observasi-langit'), true);
  assert.equal(validCommunityCategory('status-pribadi'), false);
  assert.equal(validCommunityCategory(''), false);
});

test('legacy post details preserve a scientific category without inventing one for old posts', () => {
  assert.equal(legacyPostDetails('{"category":"arah-kiblat"}').category, 'arah-kiblat');
  assert.equal(legacyPostDetails('{}').category, undefined);
});
