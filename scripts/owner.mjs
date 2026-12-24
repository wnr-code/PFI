/*
 * Assign the first owner from a trusted local operator shell.
 * Usage: node scripts/owner.mjs <registered-account-email>
 * This is intentionally a CLI, not a public role-escalation endpoint.
 */
import { database } from '../server/database.mjs';

const email = process.argv[2]?.trim().toLowerCase();
if (!email) throw new Error('Usage: node scripts/owner.mjs <registered-account-email>');
const db = database();
try {
  const accounts = db.prepare('SELECT id FROM accounts WHERE lower(email)=lower(?)').all(email);
  if (accounts.length !== 1) {
    throw new Error(accounts.length ? 'Email tidak unik; gunakan SQL operator berdasarkan ID akun.' : 'Akun belum terdaftar.');
  }
  db.prepare('UPDATE accounts SET is_owner=1,updated=? WHERE id=?')
    .run(new Date().toISOString(), accounts[0].id);
  console.log('Flag owner diberikan tanpa mengubah role lama. Muat ulang aplikasi.');
} finally {
  db.close();
}
