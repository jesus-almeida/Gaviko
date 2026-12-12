const DAY = 86_400_000;
const at = (date: string) => Date.parse(`${date}T12:00:00Z`);

/** Próxima vez que ocurre una fecha; las anuales saltan al año que toque. */
export function nextOccurrence(date: string, yearly: boolean, today: string): { date: string; days: number; years: number } {
  let target = date;
  let years = 0;
  if (yearly && date < today) {
    const [y, m, d] = date.split("-").map(Number) as [number, number, number];
    const inYear = (year: number) => {
      const lastDay = new Date(Date.UTC(year, m, 0)).getUTCDate();
      return new Date(Date.UTC(year, m - 1, Math.min(d, lastDay))).toISOString().slice(0, 10);
    };
    let year = Number(today.slice(0, 4));
    if (inYear(year) < today) year++;
    target = inYear(year);
    years = year - y;
  }
  return { date: target, days: Math.round((at(target) - at(today)) / DAY), years };
}
