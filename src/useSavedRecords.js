import { useEffect, useState } from "react";
const legacyKey = "pw.v1.saved",
  prefix = "pw.v22.purchase.";
import { purchaseStorageKey as keyFor } from "./purchase.js";
const keys = () =>
  Object.keys(localStorage).filter((k) => k.startsWith(prefix));
function legacyRecords() {
  const records = JSON.parse(localStorage.getItem(legacyKey) || "[]");
  if (!Array.isArray(records)) throw Error("历史方案格式异常");
  return records;
}
function read() {
  const old = legacyRecords();
  const current = [],
    updates = [];
  for (const k of keys()) {
    const path = k.slice(prefix.length).split("/");
    const raw = localStorage.getItem(k);
    if (raw === null) continue;
    if (path.length === 1) current.push(JSON.parse(raw));
    else updates.push([path, JSON.parse(raw)]);
  }
  const map = new Map(current.map((s) => [s.id, s]));
  for (const [[key, field, task], value] of updates) {
    const record = map.get(decodeURIComponent(key));
    if (record && (field === "checks" || field === "progress"))
      record[field] = { ...record[field], [decodeURIComponent(task)]: value };
  }
  return [
    ...current.sort((a, b) => b.created.localeCompare(a.created)),
    ...old.filter((s) => !map.has(s.id)),
  ];
}
export function useSavedRecords(notify) {
  const [saved, setSaved] = useState(() => {
    try {
      return read();
    } catch {
      return [];
    }
  });
  useEffect(() => {
    function sync(e) {
      if (!e.key || e.key === legacyKey || e.key.startsWith(prefix)) {
        try {
          setSaved(read());
        } catch {
          notify("历史方案暂时无法读取，请检查浏览器存储。");
        }
      }
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [notify]);
  function update(change) {
    try {
      const before = read(),
        after = change(before),
        prior = new Map(before.map((s) => [s.id, s])),
        next = new Set(after.map((s) => s.id));
      // Write new snapshots synchronously in one operation, so an immediate reload
      // cannot lose a purchase plan. Each task gets its own key across browser tabs.
      for (const s of after) {
        const key = keyFor(s.id),
          old = prior.get(s.id);
        if (!old) {
          localStorage.setItem(key, JSON.stringify(s));
          continue;
        }
        if (s === old) continue;
        for (const field of ["progress", "checks"])
          for (const [task, value] of Object.entries(s[field] || {}))
            if (JSON.stringify(old[field]?.[task]) !== JSON.stringify(value))
              localStorage.setItem(
                key + "/" + field + "/" + encodeURIComponent(task),
                JSON.stringify(value),
              );
      }
      for (const old of before.filter((s) => !next.has(s.id))) {
        const key = keyFor(old.id);
        if (localStorage.getItem(key) !== null) localStorage.removeItem(key);
        else
          localStorage.setItem(
            legacyKey,
            JSON.stringify(legacyRecords().filter((x) => x.id !== old.id)),
          );
        for (const k of keys().filter((k) => k.startsWith(key + "/")))
          localStorage.removeItem(k);
      }
      setSaved(read());
      return true;
    } catch {
      notify("未能保存购买记录，请检查浏览器存储空间或权限后重试。");
      return false;
    }
  }
  return [saved, update];
}
