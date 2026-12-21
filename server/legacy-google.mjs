import { getLinkedGoogleUserId } from '../worker/google-links.js';
import { hash } from '../worker/google-transactions.js';
import { usernameBase, usernameCandidate } from '../worker/user-schema.js';

const authError = (code) => Object.assign(new Error(code), { code });
const usernameConflict = (error) => /UNIQUE constraint failed:\s*accounts\.username|accounts_username_unique/i.test(String(error?.message || error || ''));

// Legacy accounts use the accounts table instead of the Worker users table.
// This provisioner is deliberately separate from email-based account recovery:
// an existing email without a verified Google link is always a conflict.
export function legacyGoogleProvisioner(db) {
  return async function provisionLegacyGoogleIdentity({ subject, claims, prepareSessionStatements }) {
    const linked = await getLinkedGoogleUserId(db, subject);
    let userId = linked;
    let user = null;
    let newUser = false;

    if (linked) {
      user = await db.prepare('SELECT id,name,email,username,onboarding_required FROM accounts WHERE id=?').bind(userId).first();
      if (!user) throw authError('GOOGLE_LINK_INVALID');
    } else {
      // Never select an existing row by email. A verified link is the only
      // ownership signal accepted by this flow.
      const existingEmail = await db.prepare(
        'SELECT id FROM accounts WHERE lower(email)=lower(?) LIMIT 1'
      ).bind(claims.email).first();
      if (existingEmail) throw authError('GOOGLE_EMAIL_CONFLICT');
      userId = `google-${await hash(subject)}`;
      newUser = true;
      const existingId = await db.prepare('SELECT id FROM accounts WHERE id=?').bind(userId).first();
      if (existingId) throw authError('GOOGLE_LINK_CONFLICT');
    }

    const sessionStatements = await prepareSessionStatements(userId);
    const result = { userId, isNewUser: newUser, onboardingRequired: newUser || Boolean(user?.onboarding_required) };

    // Match the Worker's readable username provisioning for both new and
    // already-linked accounts. Each attempt is an atomic batch, so a collision
    // cannot leave a user, link, username update, or session behind.
    const base = usernameBase(user?.name || user?.email || claims.name || claims.email);
    for (let suffix = 1; suffix <= 9999; suffix += 1) {
      const candidate = usernameCandidate(base, suffix);
      const statements = [];
      if (newUser) {
        statements.push(
          db.prepare(`INSERT INTO accounts
            (id,email,name,password,org,bio,avatar_url,role,verification,evidence,review_note,prefs,created,username,onboarding_required)
            VALUES (?,?,?,'','','',?,'observer','none','','','{}',?,?,1)`)
            .bind(userId, claims.email, claims.name, claims.picture || '', new Date().toISOString(), candidate),
          db.prepare('INSERT INTO google_identity_links (google_sub,user_id) VALUES (?,?)')
            .bind(subject, userId),
        );
      } else if (!user.username) {
        statements.push(db.prepare("UPDATE accounts SET username=? WHERE id=? AND username=''")
          .bind(candidate, userId));
      }
      statements.push(...sessionStatements);
      try {
        await db.batch(statements);
        return result;
      } catch (error) {
        if ((newUser || !user.username) && usernameConflict(error)) continue;
        const message = String(error?.message || error || '');
        if (/UNIQUE constraint failed:\s*accounts\.email/i.test(message)) throw authError('GOOGLE_EMAIL_CONFLICT');
        if (/UNIQUE constraint failed:\s*(?:accounts\.id|google_identity_links)/i.test(message) || /FOREIGN KEY constraint failed/i.test(message)) {
          throw authError('GOOGLE_LINK_CONFLICT');
        }
        throw error;
      }
    }
    throw authError('GOOGLE_PROFILE_CONFLICT');
  };
}
