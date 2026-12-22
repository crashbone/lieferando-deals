const MONTHS = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
const money = (s) => {
  const m = String(s).match(/(-?)\s?(\d{1,3}(?:\.\d{3})*,\d{2})\s*€/);
  return m ? +(m[1] + m[2].replace(/\./g, '').replace(',', '.')) : null;
};

// "Vor 5 Minuten", "Heute um 12:05", "Gestern um 17:07", "12. Dezember 2026 um 17:55".
function orderDate(s) {
  const rel = s.match(/vor\s+(\d+)\s+(minute|stunde)/i);
  if (rel) return Date.now() - rel[1] * (/stunde/i.test(rel[2]) ? 3600e3 : 60e3);
  const time = s.match(/(\d{1,2}):(\d{2})/);
  const d = new Date();
  if (/gestern/i.test(s)) d.setDate(d.getDate() - 1);
  else if (!/heute/i.test(s)) {
    const m = s.match(/(\d{1,2})\.\s*([a-zä]+)\s+(\d{4})/i);
    const month = m ? MONTHS.indexOf(m[2].toLowerCase()) : -1;
    if (month < 0) return null;
    d.setFullYear(+m[3], month, +m[1]);
  }
  d.setHours(time ? +time[1] : 12, time ? +time[2] : 0, 0, 0);
  return d.getTime();
}
