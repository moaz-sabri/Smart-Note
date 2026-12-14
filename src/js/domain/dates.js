// Calendar days are "YYYY-MM-DD" strings in local time; they sort as text.
const pad = n => String(n).padStart(2, "0");
export const toISO = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromISO = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const today = () => toISO(new Date());
export const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s ?? "") && toISO(fromISO(s)) === s;
export const weekday = s => fromISO(s).getDay();

export function addDays(date, n) {
    const d = fromISO(date);
    d.setDate(d.getDate() + n);
    return toISO(d);
}

export const lastDays = (n, end) => Array.from({ length: n }, (_, i) => addDays(end, i - n + 1));
