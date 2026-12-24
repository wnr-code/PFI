import { effectiveRole } from '../worker/user-schema.js';

const DETAIL_FIELDS = [
  'latitude', 'longitude', 'observedAt', 'timeZone', 'utcOffsetMinutes', 'weather',
  'instrument', 'visibility', 'elevation', 'accuracyMeters',
  // Legacy rows used these names; retain them as known public observation data.
  'lat', 'lon', 'offset', 'result', 'category', 'publicationKind', 'object', 'eventAt', 'eventLocation', 'organizerGroup',
];
const REVIEWER_ROLES = new Set(['reviewer', 'admin', 'owner']);
const canReview = (user) => REVIEWER_ROLES.has(effectiveRole(user));

export function legacyPostDetails(value) {
  let details = {};
  try { details = typeof value === 'string' ? JSON.parse(value || '{}') : value; }
  catch { details = {}; }
  if (!details || typeof details !== 'object' || Array.isArray(details)) return {};
  const safe = {};
  for (const field of DETAIL_FIELDS) {
    const value = details[field];
    if (value === null || ['string', 'number', 'boolean'].includes(typeof value)) safe[field] = value;
  }
  return safe;
}

export function canViewLegacyPost(post, user) {
  if (!post || post.type !== 'rukyat' || post.status === 'verified') return Boolean(post);
  return Boolean(user && (user.id === post.user_id || canReview(user)));
}

export function canAccessLegacyPost(db, post, user) {
  if (!canViewLegacyPost(post, user)) return false;
  if (!post.group_id) return true;
  if (!user) return false;
  if (canReview(user)) return true;
  return Boolean(db.prepare(
    'SELECT 1 AS yes FROM memberships WHERE group_id=? AND user_id=?'
  ).get(post.group_id, user.id));
}

function legacyIdentityColumns(db) {
  try {
    const rows = db.prepare('PRAGMA table_info(accounts)').all();
    const names = new Set((Array.isArray(rows) ? rows : []).map((column) => column.name));
    return { username: names.has('username'), avatarUrl: names.has('avatar_url'), role: names.has('role'), ownerFlag: names.has('is_owner') };
  } catch {
    // Lightweight SQLite-compatible adapters may not expose PRAGMA. The
    // original name-only shape is still safe and works on older schemas.
    return { username: false, avatarUrl: false };
  }
}

function legacyIdentityFields(columns, alias = '') {
  return [
    `${alias}id`, `${alias}name`,
    columns.username ? `${alias}username` : '',
    columns.avatarUrl ? `${alias}avatar_url` : '',
    columns.role ? `${alias}role` : '',
    columns.ownerFlag ? `${alias}is_owner` : '',
  ].filter(Boolean).join(',');
}

export function legacyPostView(db, post, user, { includeComments = true, includeAllComments = false, summary = null, identityColumns = null } = {}) {
  const columns = identityColumns || legacyIdentityColumns(db);
  const photo = summary ? summary.photo : db.prepare('SELECT id,sha256 FROM photos WHERE post_id=?').get(post.id);
  const likes = summary ? { n: summary.likes || 0 } : db.prepare('SELECT COUNT(*) AS n FROM likes WHERE post_id=?').get(post.id);
  const commentCount = summary ? { n: summary.commentCount || 0 } : db.prepare('SELECT COUNT(*) AS n FROM comments WHERE post_id=?').get(post.id);
  const liked = summary
    ? (summary.liked ? { yes: 1 } : null)
    : user
      ? db.prepare('SELECT 1 AS yes FROM likes WHERE post_id=? AND user_id=?').get(post.id, user.id)
      : null;
  const author = summary
    ? summary.author
    : post.user_id
      ? db.prepare(`SELECT ${legacyIdentityFields(columns)} FROM accounts WHERE id=?`).get(post.user_id)
      : null;
  const commentIdentity = [
    'a.name AS author',
    columns.username ? 'a.username AS authorUsername' : '',
    columns.avatarUrl ? 'a.avatar_url AS authorAvatarUrl' : '',
  ].filter(Boolean).join(',');
  const comments = includeComments ? db.prepare(`
    SELECT c.id,c.body AS text,c.created date,${commentIdentity}
    FROM comments c JOIN accounts a ON a.id=c.user_id
    WHERE c.post_id=? ORDER BY c.created ${includeAllComments ? '' : 'LIMIT 150'}
  `).all(post.id).map((comment) => ({
    id: comment.id,
    text: comment.text,
    date: comment.date,
    author: comment.author,
    ...(comment.authorUsername ? { authorUsername: comment.authorUsername } : {}),
    ...(comment.authorAvatarUrl ? { authorAvatarUrl: comment.authorAvatarUrl } : {}),
  })) : [];
  const mayReview = user && (user.id === post.user_id || canReview(user));
  const authorName = author?.name || post.author || 'PFI';
  const authorUsername = author?.username || '';
  const authorAvatarUrl = author?.avatar_url || '';
  return {
    ...legacyPostDetails(post.details),
    id: post.id,
    author: authorName,
    authorId: post.user_id,
    ...(authorUsername ? { authorUsername } : {}),
    ...(authorAvatarUrl ? { authorAvatarUrl } : {}),
    ...(author && effectiveRole(author) === 'owner' ? { authorRole: 'owner' } : {}),
    type: post.type,
    title: post.title,
    body: post.body,
    city: post.city,
    group: post.group_id || '',
    date: post.created,
    status: post.status,
    reviewNote: mayReview ? post.review_note : '',
    photo: photo ? `/api/photos/${photo.id}` : null,
    photoHash: photo?.sha256 || null,
    initial: authorName.split(' ').slice(0, 2).map((part) => part[0]).join(''),
    likes: likes?.n || 0,
    liked: Boolean(liked),
    commentCount: commentCount?.n || 0,
    ...(includeComments ? { comments } : {}),
  };
}

// Keep the legacy feed at a fixed query count as well as the Worker feed.
export function legacyPostViews(db, posts, user) {
  const rows = Array.isArray(posts) ? posts : [];
  if (!rows.length) return [];
  const ids = rows.map((post) => post.id);
  const userIds = [...new Set(rows.map((post) => post.user_id).filter(Boolean))];
  const idPlaceholders = ids.map(() => '?').join(',');
  const userPlaceholders = userIds.map(() => '?').join(',');
  const identityColumns = legacyIdentityColumns(db);
  const photos = db.prepare(`SELECT id,post_id,sha256 FROM photos WHERE post_id IN (${idPlaceholders})`).all(...ids);
  const likes = db.prepare(`SELECT post_id,COUNT(*) AS n FROM likes WHERE post_id IN (${idPlaceholders}) GROUP BY post_id`).all(...ids);
  const commentCounts = db.prepare(`SELECT post_id,COUNT(*) AS n FROM comments WHERE post_id IN (${idPlaceholders}) GROUP BY post_id`).all(...ids);
  const authors = userIds.length
    ? db.prepare(`SELECT ${legacyIdentityFields(identityColumns)} FROM accounts WHERE id IN (${userPlaceholders})`).all(...userIds)
    : [];
  const liked = user
    ? db.prepare(`SELECT post_id FROM likes WHERE post_id IN (${idPlaceholders}) AND user_id=?`).all(...ids, user.id)
    : [];
  const photoByPost = new Map(photos.map((photo) => [photo.post_id, photo]));
  const likeByPost = new Map(likes.map((like) => [like.post_id, like.n || 0]));
  const commentsByPost = new Map(commentCounts.map((comment) => [comment.post_id, comment.n || 0]));
  const authorById = new Map(authors.map((author) => [author.id, author]));
  const likedPosts = new Set(liked.map((like) => like.post_id));
  let institutionPages = [];
  try { institutionPages = db.prepare(`SELECT fp.post_id,f.slug,f.display_name AS name,f.avatar_url AS avatarUrl
    FROM institution_page_posts fp JOIN institution_pages f ON f.institution_id=fp.institution_id
    WHERE fp.post_id IN (${idPlaceholders})`).all(...ids); }
  catch (error) { if (!/no such table: institution_page_posts/i.test(String(error?.message || error))) throw error; }
  const institutionByPost = new Map(institutionPages.map(page => [page.post_id,{slug:page.slug,name:page.name,avatarUrl:page.avatarUrl || ''}]));
  return rows.map((post) => ({ ...legacyPostView(db, post, user, {
    includeComments: false,
    identityColumns,
    summary: {
      photo: photoByPost.get(post.id) || null,
      likes: likeByPost.get(post.id) || 0,
      commentCount: commentsByPost.get(post.id) || 0,
      author: authorById.get(post.user_id) || null,
      liked: likedPosts.has(post.id),
    },
  }), ...(institutionByPost.has(post.id) ? {institution:institutionByPost.get(post.id)} : {}) }));
}
