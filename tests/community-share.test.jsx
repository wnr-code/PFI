// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { communityIdentity, communityCommentCount } from '../src/lib/community.js';
import { communityPostUrl, shareCommunityPost } from '../src/lib/community-share.js';

afterEach(() => vi.unstubAllGlobals());

const post = { id: 'post-1', title: 'Diskusi API', body: 'Isi diskusi' };
const location = { href: 'https://pfi.test/komunitas' };

describe('community identity and sharing', () => {
  it('normalizes author identity and uses a safe initials fallback', () => {
    expect(communityIdentity({ author: 'Pengamat API', authorUsername: '@api', authorAvatarUrl: '/avatar.jpg' })).toEqual({
      name: 'Pengamat API', username: 'api', avatarUrl: '/avatar.jpg', initial: 'PA',
    });
    expect(communityIdentity({ name: 'Penguji' }).initial).toBe('P');
    expect(communityCommentCount({ commentCount: 12, comments: [] })).toBe(12);
    expect(communityCommentCount({ comments: [{}, {}] })).toBe(2);
    expect(communityCommentCount({ commentCount: null, comments: [{}] })).toBe(1);
  });

  it('builds a clean detail URL and uses native sharing when available', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { share });
    await expect(shareCommunityPost(post, location)).resolves.toEqual({ status: 'shared', url: 'https://pfi.test/komunitas/post-1' });
    expect(communityPostUrl(post, location)).toBe('https://pfi.test/komunitas/post-1');
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ title: 'Diskusi API', url: 'https://pfi.test/komunitas/post-1' }));
  });

  it('copies the detail URL when Web Share is unavailable', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    await expect(shareCommunityPost(post, location)).resolves.toEqual({ status: 'copied', url: 'https://pfi.test/komunitas/post-1' });
    expect(writeText).toHaveBeenCalledWith('https://pfi.test/komunitas/post-1');
  });

  it('does not copy after the user cancels the native share sheet', async () => {
    const writeText = vi.fn();
    const share = vi.fn().mockRejectedValue(Object.assign(new Error('cancelled'), { name: 'AbortError' }));
    vi.stubGlobal('navigator', { share, clipboard: { writeText } });
    await expect(shareCommunityPost(post, location)).resolves.toEqual({ status: 'cancelled', url: 'https://pfi.test/komunitas/post-1' });
    expect(writeText).not.toHaveBeenCalled();
  });

  it('keeps the URL visible when both sharing and clipboard are blocked', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('blocked')) } });
    await expect(shareCommunityPost(post, location)).resolves.toEqual({ status: 'manual', url: 'https://pfi.test/komunitas/post-1' });
  });
});
