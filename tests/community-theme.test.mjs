import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
const communityTheme = css.slice(css.indexOf('/* Community surfaces follow the active palette'));

test('community cards and comments consume the active palette tokens', () => {
  assert.match(communityTheme, /\.community-post\{[^}]*background:var\(--community-surface\)/);
  assert.match(communityTheme, /\.community-comments\{[^}]*background:var\(--community-surface\)/);
  assert.match(communityTheme, /\.community-comment-list p\{[^}]*color:var\(--community-ink\)/);
  assert.match(communityTheme, /:root\[data-theme="solar"\]:not\(\[data-red-vision="on"\]\)\{[^}]*--community-ink:#1c1917/);
  assert.match(communityTheme, /:root\[data-red-vision="on"\]\{[^}]*--community-accent:var\(--field-accent\)/);
});

test('community avatar fallback and share controls retain theme-aware surfaces', () => {
  assert.match(communityTheme, /\.community-avatar img\{[^}]*object-fit:cover/);
  assert.match(communityTheme, /\.community-share-post\{[^}]*color:var\(--community-accent\)/);
  assert.match(communityTheme, /\.community-page \.community-post-actions button\{[^}]*color:var\(--community-muted\)/);
  assert.match(communityTheme, /\.community-page \.community-comment-list \.avatar\.small\{[^}]*color:var\(--community-accent\)/);
  assert.match(communityTheme, /\.community-page \.community-search input\{[^}]*color:var\(--community-ink\)/);
});

test('social community author and comment names use the social foreground', () => {
  assert.match(communityTheme, /\.community-page\.community-social-page \.community-author-name b,\s*\.community-page\.community-social-page \.community-comment-identity b\{[^}]*color:var\(--social-ink\)/);
});
