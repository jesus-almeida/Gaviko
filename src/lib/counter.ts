export const START_DATE = new Date("2024-11-27T10:00:00-04:00");

const addMonths = (date: Date, months: number): Date => {
  const result = new Date(date);
  result.setDate(1);
  result.setMonth(result.getMonth() + months);
  const lastDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(date.getDate(), lastDay));
  return result;
};

/** Tiempo de calendario transcurrido desde `start`. */
export function elapsed(start: Date, now: Date) {
  let months = (now.getFullYear() - start.getFullYear()) * 12 + now.getMonth() - start.getMonth();
  if (addMonths(start, months) > now) months -= 1;
  let rest = Math.max(0, Math.floor((now.getTime() - addMonths(start, months).getTime()) / 1000));
  const days = Math.floor(rest / 86400);
  rest -= days * 86400;
  return {
    years: Math.floor(months / 12),
    months: months % 12,
    days,
    hours: Math.floor(rest / 3600),
    minutes: Math.floor((rest % 3600) / 60),
    seconds: rest % 60,
  };
}
