// Transient, opt-in composer handoff. Never publish automatically or mark a calculation verified.
const KEY = 'pfi:calculation-draft';
export function shareCalculation(title, body, category = '') {
  if (!title || !body) return false;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ title: String(title).slice(0, 120), body: String(body).slice(0, 4000), category, at: Date.now() }));
    return true;
  } catch { return false; }
}
export function takeCalculationDraft() {
  try {
    const raw = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    const draft = raw && JSON.parse(raw);
    return draft && Date.now() - draft.at < 30 * 60 * 1000 ? draft : null;
  } catch { return null; }
}
