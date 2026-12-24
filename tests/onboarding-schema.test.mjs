import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFile, readdir } from 'node:fs/promises';
import { ensureUserSchema } from '../worker/user-schema.js';
import { sqliteD1Adapter } from '../server/d1-adapter.mjs';

test('migration 0011 preserves existing users and Google links with safe defaults', async () => {
  const sqlite = new DatabaseSync(':memory:');
  try {
    const files = (await readdir(new URL('../migrations/', import.meta.url)))
      .filter((name) => name.endsWith('.sql') && name < '0011_')
      .sort();
    for (const file of files) sqlite.exec(await readFile(new URL(`../migrations/${file}`, import.meta.url), 'utf8'));
    sqlite.prepare("INSERT INTO users(id,email,name,created) VALUES ('old-user','old@example.test','Akun Lama','2026-01-01')").run();
    sqlite.prepare("INSERT INTO google_identity_links(google_sub,user_id) VALUES ('old-subject','old-user')").run();
    sqlite.exec(await readFile(new URL('../migrations/0011_google_onboarding.sql', import.meta.url), 'utf8'));

    const user = sqlite.prepare("SELECT * FROM users WHERE id='old-user'").get();
    assert.equal(user.id, 'old-user');
    assert.equal(user.email, 'old@example.test');
    assert.equal(user.name, 'Akun Lama');
    assert.equal(user.whatsapp, '');
    assert.equal(user.onboarding_required, 0);
    assert.equal(sqlite.prepare("SELECT user_id FROM google_identity_links WHERE google_sub='old-subject'").get().user_id, 'old-user');
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM users').get().n, 1);
  } finally { sqlite.close(); }
});

test('runtime profile schema upgrade preserves existing onboarding values and is idempotent', async () => {
  const sqlite = new DatabaseSync(':memory:');
  try {
    sqlite.exec(`CREATE TABLE users(
      id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
      whatsapp TEXT NOT NULL DEFAULT '', onboarding_required INTEGER NOT NULL DEFAULT 0
    )`);
    sqlite.prepare("INSERT INTO users(id,email,name,whatsapp,onboarding_required) VALUES (?,?,?,?,?)")
      .run('existing-user', 'existing@example.test', 'Akun Lama', '+628123456789', 1);
    const database = sqliteD1Adapter(sqlite);
    await ensureUserSchema(database);
    await ensureUserSchema(database);
    const user = sqlite.prepare('SELECT * FROM users WHERE id=?').get('existing-user');
    assert.equal(user.name, 'Akun Lama');
    assert.equal(user.whatsapp, '+628123456789');
    assert.equal(user.onboarding_required, 1);
  } finally { sqlite.close(); }
});

test('ensureUserSchema never issues schema writes on an already migrated database', async () => {
  const sqlite=new DatabaseSync(':memory:');
  try {
    for(const file of (await readdir(new URL('../migrations/',import.meta.url))).filter(name=>name.endsWith('.sql')).sort())
      sqlite.exec(await readFile(new URL(`../migrations/${file}`,import.meta.url),'utf8'));
    const adapter=sqliteD1Adapter(sqlite);
    const database={prepare(sql){
      if(/^\s*(CREATE|ALTER|DROP)\b/i.test(sql)) throw new Error('DDL is not allowed on a migrated database');
      return adapter.prepare(sql);
    }};
    await ensureUserSchema(database);
  }finally{sqlite.close();}
});
