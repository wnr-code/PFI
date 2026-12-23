import { routePath } from './router.js';
import { shareCommunityPost } from './community-share.js';

export function institutionPageUrl(page, post = null, browserLocation = globalThis.location) {
  if (!page?.slug) throw new Error('Fanpage tidak memiliki slug.');
  const suffix = post?.id ? `/${encodeURIComponent(post.id)}` : '';
  const path = routePath(`lembaga/${encodeURIComponent(page.slug)}${suffix}`);
  const base = browserLocation?.href;
  if (!base) return path;
  try { return new URL(path, base).href; } catch { return path; }
}

export async function shareInstitutionPage(page, post = null, browserLocation = globalThis.location) {
  const url = institutionPageUrl(page, post, browserLocation);
  const value = post || {
    id: 'page', title: page.name, body: page.tagline || page.description || '',
  };
  return shareCommunityPost(value, browserLocation, { url });
}
