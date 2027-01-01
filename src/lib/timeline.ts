// Garis waktu ketersediaan ruangan: posisi rentang jam dalam jam buka 10.00–22.00 WIB
const OPEN = 10 * 60;
const SPAN = 12 * 60;
const DAY = 24 * 60;

/** Menit sejak 00.00 WIB dari waktu ISO */
export const wibMins = (iso: string) => (Math.floor(Date.parse(iso) / 60000) + 7 * 60) % DAY;

/** "HH:MM" → menit */
export const hhmm = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

/** left/width dalam % untuk rentang [start, end) menit; blokir sehari penuh dipotong server ke 00.00–00.00, jadi memenuhi garis */
export function barPos(start: number, end: number, wholeDay = false) {
  if (wholeDay) return { left: "0%", width: "100%" };
  const a = Math.max(0, start - OPEN);
  const b = Math.min(SPAN, (end <= start ? end + DAY : end) - OPEN);
  return { left: `${(a / SPAN) * 100}%`, width: `${(Math.max(0, b - a) / SPAN) * 100}%` };
}
