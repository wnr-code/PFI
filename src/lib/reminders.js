// In-app reminders only: no background delivery, push permission, or remote email.
export function upcomingReminders(events, groupAgendas, now, location, lang = 'id') {
  const time = new Date(now).getTime();
  if (!Number.isFinite(time)) return [];
  const today = new Date(time + Number(location?.offset ?? 7) * 3600000).toISOString().slice(0, 10);
  const astronomy = (events || []).filter((event) => {
    const at = new Date(event.date).getTime();
    return Number.isFinite(at) && at >= time && at <= time + 24 * 3600000;
  }).map((event) => ({ id: `sky-${event.id}`, title: lang === 'en' ? (event.en || event.title) : event.title, date: event.date, kind: 'astronomy' }));
  const groups = (groupAgendas || []).filter((item) => item.date === today).map((item) => ({ id: `group-${item.id}`, title: item.title, date: item.date, kind: 'group' }));
  return [...groups, ...astronomy];
}
