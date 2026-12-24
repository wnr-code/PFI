import { validCommunityCategory } from '../src/lib/community-categories.js';
import { effectiveRole } from './user-schema.js';

export class PostManagementError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const reject = (status, message) => { throw new PostManagementError(status, message); };
const allowedStatuses = new Set(['', 'revision']);

export function authorizePostChange(post, profile, { institution = false } = {}) {
  if (!profile) reject(401, 'Silakan masuk.');
  if (!post) reject(404, 'Kiriman tidak ditemukan.');
  // Official page publishing has its own delegated manager permissions.
  if (institution) reject(409, 'Konten resmi harus dikelola melalui fanpage lembaga.');
  const owner = effectiveRole(profile) === 'owner';
  if (!owner && post.user_id !== profile.id) reject(403, 'Anda tidak memiliki izin untuk mengelola kiriman ini.');
  return { owner, otherUser: owner && post.user_id !== profile.id };
}

export function normalizePostEdit(post, input, { owner = false } = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) reject(400, 'Perubahan kiriman tidak valid.');
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const body = typeof input.body === 'string' ? input.body.trim() : '';
  if (title.length < 3 || title.length > 120 || body.length < 3 || body.length > 4000 || !validCommunityCategory(input.category)) reject(400, 'Judul, isi, dan kategori bidang ilmu wajib diisi dengan benar.');
  let details = {};
  try { details = JSON.parse(post.details || '{}'); } catch { /* legacy metadata */ }
  if (!details || typeof details !== 'object' || Array.isArray(details)) details = {};
  const kind = details.publicationKind || '';
  if ((post.type === 'rukyat' || kind === 'penelitian') && !owner && !allowedStatuses.has(post.status)) reject(409, 'Kiriman sedang ditinjau atau sudah diverifikasi; perubahan memerlukan peninjauan ulang.');
  let status = post.status;
  let reviewNote = post.review_note;
  if (post.type === 'rukyat') {
    status = 'pending';
    if (post.status === 'verified' || post.status === 'pending') reviewNote = 'Konten diubah oleh owner; perlu verifikasi ulang.';
  } else if (kind === 'penelitian' && owner && !allowedStatuses.has(post.status)) {
    status = 'revision';
    reviewNote = 'Konten diubah oleh owner; perlu telaah ulang.';
  }
  return { title, body, details: JSON.stringify({ ...details, category: input.category }), status, reviewNote };
}

export function requireOwnerReason(input) {
  const reason = typeof input?.reason === 'string' ? input.reason.trim() : '';
  if (reason.length < 8 || reason.length > 500) reject(400, 'Owner wajib mencatat alasan tindakan sepanjang 8–500 karakter.');
  return reason;
}

// Minimal durable audit: identifiers, action and reason only. Do not retain deleted post content.
export const POST_AUDIT_SCHEMA = `CREATE TABLE IF NOT EXISTS post_management_audit (
  id TEXT PRIMARY KEY, post_id TEXT NOT NULL, actor_id TEXT NOT NULL,
  author_id TEXT NOT NULL DEFAULT '', action TEXT NOT NULL,
  reason TEXT NOT NULL, outcome TEXT NOT NULL, created TEXT NOT NULL
)`;
