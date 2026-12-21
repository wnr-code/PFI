// Minimal D1-shaped adapter for the legacy Node SQLite server. It lets the
// shared Google session/transaction primitives run without changing their SQL
// or weakening their atomic compare-and-swap behavior.
export function sqliteD1Adapter(database) {
  if (!database?.prepare) throw new TypeError('SQLite database is required');
  return {
    prepare(sql) {
      const statement = database.prepare(sql);
      let args = [];
      const api = {
        bind(...values) { args = values; return api; },
        async all() { return { results: statement.all(...args) }; },
        async first() { return statement.get(...args) || null; },
        async run() {
          const result = statement.run(...args);
          return { success: true, meta: { changes: Number(result.changes) } };
        },
      };
      return api;
    },
    async batch(statements) {
      database.exec('BEGIN');
      try {
        const results = [];
        for (const statement of statements) {
          try { results.push(await statement.all()); }
          catch (error) {
            if (!/does not return data/i.test(String(error?.message || error))) throw error;
            results.push(await statement.run());
          }
        }
        database.exec('COMMIT');
        return results;
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    },
  };
}
