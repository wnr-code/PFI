import { routePath } from './router.js';

export function communityPostUrl(post, browserLocation = globalThis.location) {
  if (!post?.id) throw new Error('Postingan tidak memiliki identitas.');
  const path = routePath(`komunitas/${encodeURIComponent(post.id)}`);
  const base = browserLocation?.href;
  if (!base) return path;
  try { return new URL(path, base).href; }
  catch { return path; }
}

async function copyText(value) {
  const clipboard = globalThis.navigator?.clipboard;
  if (typeof clipboard?.writeText === 'function') {
    await clipboard.writeText(value);
    return;
  }

  // Older browsers can still copy from a temporary, non-visible input. If the
  // browser blocks that as well, the caller keeps the URL visible for manual copy.
  if (typeof document === 'undefined' || typeof document.execCommand !== 'function') {
    throw new Error('Clipboard is not available');
  }
  const input = document.createElement('textarea');
  input.value = value;
  input.setAttribute('readonly', '');
  input.style.position = 'fixed';
  input.style.opacity = '0';
  input.style.pointerEvents = 'none';
  document.body.appendChild(input);
  try {
    input.select();
    if (!document.execCommand('copy')) throw new Error('Copy was blocked');
  } finally { input.remove(); }
}

export async function shareCommunityPost(post, browserLocation = globalThis.location, options = {}) {
  const url = options.url || communityPostUrl(post, browserLocation);
  const title = String(post.title || post.body || 'PFI Komunitas').slice(0, 120);
  const text = String(post.body || '').trim().slice(0, 280);
  const navigator = globalThis.navigator;

  if (typeof navigator?.share === 'function') {
    try {
      await navigator.share({ title, ...(text ? { text } : {}), url });
      return { status: 'shared', url };
    } catch (error) {
      // Cancelling the native sheet is not a failed share and must not trigger
      // an unexpected clipboard write.
      if (error?.name === 'AbortError') return { status: 'cancelled', url };
    }
  }

  try {
    await copyText(url);
    return { status: 'copied', url };
  } catch {
    return { status: 'manual', url };
  }
}
