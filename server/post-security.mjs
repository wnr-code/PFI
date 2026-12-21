const DETAIL_FIELDS = [
  'latitude', 'longitude', 'observedAt', 'timeZone', 'utcOffsetMinutes', 'weather',
  'instrument', 'visibility', 'elevation', 'accuracyMeters',
  // Legacy rows used these names; retain them as known public observation data.
  'lat', 'lon', 'offset', 'result',
];
const REVIEWER_ROLES = new Set(['reviewer', 'admin']);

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
  return Boolean(user && (user.id === post.user_id || REVIEWER_ROLES.has(user.role)));
}

export function canAccessLegacyPost(db, post, user) {
  if (!canViewLegacyPost(post, user)) return false;
  if (!post.group_id) return true;
  if (!user) return false;
  if (REVIEWER_ROLES.has(user.role)) return true;
  return Boolean(db.prepare(
    'SELECT 1 AS yes FROM memberships WHERE group_id=? AND user_id=?'
  ).get(post.group_id, user.id));
}

export function legacyPostView(db, post, user) {
  const photo = db.prepare('SELECT id,sha256 FROM photos WHERE post_id=?').get(post.id);
  const likes = db.prepare('SELECT COUNT(*) AS n FROM likes WHERE post_id=?').get(post.id);
  const liked = user
    ? db.prepare('SELECT 1 AS yes FROM likes WHERE post_id=? AND user_id=?').get(post.id, user.id)
    : null;
  const comments = db.prepare(`
    SELECT c.id,c.body AS text,c.created date,a.name author
    FROM comments c JOIN accounts a ON a.id=c.user_id
    WHERE c.post_id=? ORDER BY c.created LIMIT 150
  `).all(post.id);
  const canReview = user && (user.id === post.user_id || REVIEWER_ROLES.has(user.role));
  return {
    ...legacyPostDetails(post.details),
    id: post.id,
    author: post.author,
    authorId: post.user_id,
    type: post.type,
    title: post.title,
    body: post.body,
    city: post.city,
    group: post.group_id || '',
    date: post.created,
    status: post.status,
    reviewNote: canReview ? post.review_note : '',
    photo: photo ? `/api/photos/${photo.id}` : null,
    photoHash: photo?.sha256 || null,
    initial: String(post.author || 'PFI').split(' ').slice(0, 2).map((part) => part[0]).join(''),
    likes: likes?.n || 0,
    liked: Boolean(liked),
    comments,
  };
}
