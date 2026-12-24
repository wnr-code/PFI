// Public events are separate from private membership agendas. They reuse the
// post table with a validated publication kind, not the private agendas table.
export function normalizeCommunityEvent(value, now = Date.now()) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const eventAt = typeof value.eventAt === 'string' ? value.eventAt.trim() : '';
  const location = typeof value.eventLocation === 'string' ? value.eventLocation.trim() : '';
  const organizerGroup = typeof value.organizerGroup === 'string' ? value.organizerGroup.trim() : '';
  const timestamp = Date.parse(eventAt);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(eventAt) || !Number.isFinite(timestamp) || timestamp <= now || timestamp > now + 2 * 365 * 86400000 ||
    !location || location.length > 120 || !/^[a-zA-Z0-9_-]{1,80}$/.test(organizerGroup)) return null;
  return { eventAt: new Date(timestamp).toISOString(), eventLocation: location, organizerGroup };
}
