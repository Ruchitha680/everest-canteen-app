const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function formatClock(date: Date): string {
  const hours12 = date.getHours() % 12 || 12;
  const minutes = date.getMinutes().toString().padStart(2, '0');
  const period = date.getHours() >= 12 ? 'PM' : 'AM';
  return `${hours12}:${minutes} ${period}`;
}

export function formatOrderTimestamp(
  isoTimestamp: string,
  now: Date = new Date(),
): string {
  const date = new Date(isoTimestamp);

  if (date.toDateString() === now.toDateString()) {
    return `Today · ${formatClock(date)}`;
  }

  return `${date.getDate()} ${MONTHS[date.getMonth()] ?? ''} ${date.getFullYear()} · ${formatClock(date)}`;
}
