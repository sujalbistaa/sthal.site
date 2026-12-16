/**
 * Bikram Sambat date from an AD date.
 * 2083 BS began on 14 April 2026. Checked against paired dates printed in the NEA
 * annual report 2025/26 (22 Ashadh 2083 = 6 July 2026, 14 Ashadh 2083 = 28 June 2026).
 * Add each new year from a published patro; outside the table we show the AD date only.
 */
const MONTHS = ['Baishakh', 'Jestha', 'Ashadh', 'Shrawan', 'Bhadra', 'Ashwin', 'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra'];
const YEARS: { year: number; start: number; days: number[] }[] = [
  { year: 2083, start: Date.UTC(2026, 3, 14), days: [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30] },
];

export function toBikramSambat(y: number, m: number, d: number): string | null {
  const t = Date.UTC(y, m - 1, d);
  for (const { year, start, days } of YEARS) {
    let offset = Math.round((t - start) / 864e5);
    if (offset < 0) continue;
    for (const [i, len] of days.entries()) {
      if (offset < len) return `${offset + 1} ${MONTHS[i]} ${year}`;
      offset -= len;
    }
  }
  return null;
}
