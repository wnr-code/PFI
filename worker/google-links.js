// Read-only lookup for identity links created before login-only operation.
// This storage layer never authenticates callers, merges emails, or exposes routes.
const validSubject = value => typeof value === 'string' && /^[\x21-\x7e]{1,255}$/.test(value);
export async function getLinkedGoogleUserId(db, subject) {
  if (!validSubject(subject)) return null;
  const row = await db.prepare('SELECT user_id FROM google_identity_links WHERE google_sub=?').bind(subject).first();
  return row?.user_id || null;
}
