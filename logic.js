/* 集計・入力判定だけを DOM から切り離してテストできるようにする。 */
(function (root) {
  "use strict";
  const types = Object.freeze({office: "出社", remote: "リモート", leave: "年休", off: "休日"});
  const workTypes = new Set(["office", "remote"]);
  const seed = [
    ["2026-03-30", "leave", null], ["2026-04-03", "leave", null],
    ["2026-06-01", "office", 7.5], ["2026-06-02", "remote", 8],
    ["2026-06-03", "office", null], ["2026-06-04", "leave", null],
    ["2026-06-05", "office", 8], ["2026-06-06", "off", null],
    ["2026-07-01", "remote", 8.5]
  ];
  function samples() {return seed.map(([date,type,hours]) => ({date,type,hours}));}
  function validDate(date) {
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        date < "1900-01-01" || date > "9998-12-31") return false;
    const d = new Date(date + "T00:00:00Z");
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === date;
  }
  function normalize(date,type,rawHours) {
    if (!validDate(date)) throw new Error("実在する勤務日を指定してください。");
    if (typeof type !== "string" || !Object.hasOwn(types,type)) throw new Error("勤務区分を選んでください。");
    let hours = null;
    if (workTypes.has(type) && rawHours !== null && rawHours !== "") {
      if (!["string","number"].includes(typeof rawHours) ||
          !/^\d{1,2}(?:\.\d+)?$/.test(String(rawHours))) throw new Error("実働は0〜24時間の範囲で、0.5時間単位で入力してください。");
      hours = Number(rawHours);
      if (!Number.isFinite(hours) || hours > 24 || !Number.isInteger(hours * 2)) throw new Error("実働は0〜24時間の範囲で、0.5時間単位で入力してください。");
    }
    return {date,type,hours};
  }
  function sorted(entries) {return [...entries].sort((a,b) => a.date.localeCompare(b.date));}
  function upsert(entries,entry) {return sorted([...entries.filter(row => row.date !== entry.date),entry]);}
  function monthly(entries,month) {
    const rows = sorted(entries.filter(row => row.date.startsWith(month + "-")));
    const working = rows.filter(row => workTypes.has(row.type));
    return {rows, worked: working.length, missing: working.filter(row => row.hours === null).length,
      hours: working.reduce((sum,row) => sum + (row.hours ?? 0),0)};
  }
  function annual(entries,month) {
    const [year,m] = month.split("-").map(Number);
    const base = m < 4 ? year - 1 : year;
    const start = base + "-04-01", end = (base + 1) + "-03-31";
    const taken = entries.filter(row => row.type === "leave" && row.date >= start && row.date <= end).length;
    return {start,end,taken,remaining: Math.max(0,5-taken)};
  }
  function parseEntries(raw) {
    const rows = JSON.parse(raw);
    if (!Array.isArray(rows)) throw new Error("保存形式が一致しません。");
    const entries = rows.map(row => normalize(row.date,row.type,row.hours));
    if (new Set(entries.map(row => row.date)).size !== entries.length) throw new Error("保存データに同じ日付が重複しています。");
    return sorted(entries);
  }
  const api = {types, workTypes, samples, validDate, normalize, upsert, monthly, annual, parseEntries};
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KinmuDemo = api;
})(globalThis);

