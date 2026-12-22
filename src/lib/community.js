export function communityIdentity(value = {}) {
  const source = value && typeof value === 'object' ? value : {};
  const author = source.author && typeof source.author === 'object' ? source.author : {};
  const name = String(source.author && typeof source.author === 'string' ? source.author : author.name || source.name || 'PFI');
  const username = String(source.authorUsername || source.username || author.username || '').replace(/^@/, '');
  const avatarUrl = String(source.authorAvatarUrl || source.authorAvatar || source.avatarUrl || author.avatarUrl || author.avatar_url || '');
  const initial = name.split(' ').filter(Boolean).map((word) => word[0]).join('').slice(0, 2) || '?';
  return { name, username, avatarUrl, initial };
}

export function communityCommentCount(post) {
  if (!post) return 0;
  const count = Number(post.commentCount);
  if (post.commentCount !== null && post.commentCount !== undefined && post.commentCount !== '' && Number.isFinite(count) && count >= 0) return count;
  return Array.isArray(post.comments) ? post.comments.length : 0;
}

export function zoneForOffset(offsetHours) {
  const offset = Number(offsetHours);
  if (offset === 7) return 'WIB';
  if (offset === 8) return 'WITA';
  if (offset === 9) return 'WIT';
  return null;
}

export function toLocalInputValue(value, offsetHours) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  const offset = Number(offsetHours) || 0;
  return new Date(date.getTime() + offset * 60 * 60 * 1000).toISOString().slice(0, 16);
}

export function observationTimestamp(value, offsetHours) {
  const input = String(value || '').trim();
  const pattern = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?$/;
  const match = input.match(pattern);
  if (!match) throw new Error('Waktu pengamatan harus berupa tanggal dan waktu yang valid.');
  const [, year, month, day, hour, minute, second = '00'] = match;
  const calendar = new Date(`${year}-${month}-${day}T12:00:00.000Z`);
  const validDate = Number.isFinite(calendar.getTime()) && calendar.toISOString().slice(0, 10) === `${year}-${month}-${day}`;
  if (!validDate || Number(hour) > 23 || Number(minute) > 59 || Number(second) > 59) {
    throw new Error('Waktu pengamatan tidak valid.');
  }
  const zone = zoneForOffset(offsetHours);
  if (!zone) throw new Error('Laporan rukyat saat ini memerlukan zona waktu WIB, WITA, atau WIT.');
  const offsetMinutes = Math.round(Number(offsetHours) * 60);
  const sign = offsetMinutes < 0 ? '-' : '+';
  const absolute = Math.abs(offsetMinutes);
  const suffix = `${sign}${String(Math.floor(absolute / 60)).padStart(2, '0')}:${String(absolute % 60).padStart(2, '0')}`;
  const local = input.length === 16 ? `${input}:00` : input;
  const timestamp = `${local}${suffix}`;
  if (!Number.isFinite(Date.parse(timestamp))) throw new Error('Waktu pengamatan tidak valid.');
  return { observedAt: timestamp, timeZone: zone, utcOffsetMinutes: offsetMinutes };
}
