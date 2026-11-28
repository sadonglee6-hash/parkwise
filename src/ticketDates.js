// Admission days, sale dates and the park days available for reservation have
// distinct meanings. All stored dates are Beijing calendar dates (YYYY-MM-DD).
export function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const time = Date.parse(value);
  return (
    Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value
  );
}
export function dateIssue(q) {
  if (q.duration > 1) {
    if (q.usePattern === "unknown") return "多日票使用方式待确认";
    if (q.usePattern === "other") return "该多日使用规则暂未支持";
    if (q.usePattern === "twoInSeven" && +q.duration !== 2)
      return "七日内选两天仅适用于两日联票";
    if (q.dateRule === "single") return "请核实多日票的指定首日或使用区间";
  }
  if (
    q.dateRule === "unknown" ||
    (q.dateRule === "first" && !q.firstVisit) ||
    (q.dateRule === "after" && !q.from) ||
    (q.dateRule === "before" && !q.to) ||
    (q.dateRule === "single" && (!q.from || q.from !== q.to)) ||
    (q.dateRule === "range" && (!q.from || !q.to))
  )
    return "适用日期待确认";
  if (q.firstVisit && !validDate(q.firstVisit)) return "首日入园日期无效";
  for (const [start, end, label] of [
    [q.from, q.to, "入园"],
    [q.reserveFrom, q.reserveTo, "可预约"],
    [q.saleFrom, q.saleTo, "销售"],
  ]) {
    if (
      (start && !validDate(start)) ||
      (end && !validDate(end)) ||
      (start && end && start > end)
    )
      return label + "日期区间无效";
  }
  if (
    (q.reserveFrom || q.reserveTo) &&
    q.duration > 1 &&
    !["first", "next", "each"].includes(q.reserveScope)
  )
    return "请核实预约日历适用于哪次入园";
  return "";
}
function inRange(day, from, to) {
  return (!from || day >= from) && (!to || day <= to);
}
export function appliesOn(q, date) {
  if (!inRange(date, q.from, q.to)) return false;
  const weekday = new Date(date + "T12:00:00Z").getUTCDay();
  return (
    q.calendar === "any" ||
    (q.calendar === "weekday"
      ? weekday > 0 && weekday < 6
      : weekday === 0 || weekday === 6)
  );
}
// Each option contains the actual indices covered by one purchase, including
// a potential non-consecutive second visit. The solver allocates every guest
// against those indices, using the same options as applicability and diagnosis.
export function useWindows(q, dates) {
  const windows = [];
  for (let start = 0; start < dates.length; start++) {
    if (q.firstVisit && dates[start] !== q.firstVisit) continue;
    let candidates;
    if (q.usePattern === "twoInSeven" && +q.duration === 2) {
      candidates = dates.flatMap((date, j) =>
        j > start && Date.parse(date) - Date.parse(dates[start]) <= 6 * 86400000
          ? [[start, j]]
          : [],
      );
    } else {
      if (start + +q.duration > dates.length) continue;
      candidates = [Array.from({ length: +q.duration }, (_, i) => start + i)];
    }
    for (const indices of candidates) {
      const valid = indices.every((index, offset) => {
        const date = dates[index];
        const checkReservation =
          q.duration === 1 ||
          q.reserveScope === "each" ||
          (q.reserveScope === "first" && offset === 0) ||
          (q.reserveScope === "next" && offset > 0);
        return (
          appliesOn(q, date) &&
          (!checkReservation || inRange(date, q.reserveFrom, q.reserveTo))
        );
      });
      if (valid) windows.push(indices);
    }
  }
  return windows;
}
export function rangeLabel(from, to) {
  if (from && from === to) return from;
  if (from && to) return from + " 至 " + to;
  return from ? from + " 起" : to ? "截至 " + to : "";
}
export function visitLabel(q) {
  if (q.dateRule === "unknown") return "待确认";
  const range = rangeLabel(q.from, q.to);
  if (q.firstVisit)
    return "首日 " + q.firstVisit + (range ? " · 入园区间 " + range : "");
  return range || "无日期区间限制";
}
