var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/planner/planner.ts
var planner_exports = {};
__export(planner_exports, {
  forecast: () => forecast,
  isoToday: () => isoToday,
  plan: () => plan,
  risks: () => risks,
  wdLeft: () => wdLeft
});
module.exports = __toCommonJS(planner_exports);
var PRI = [
  { k: "critical", w: 8 },
  { k: "high", w: 4 },
  { k: "medium", w: 2 },
  { k: "low", w: 1 }
];
var P = Object.fromEntries(
  PRI.map((p, i) => [p.k, { w: p.w, i }])
);
var iso = (d) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 6e4);
  return z.toISOString().slice(0, 10);
};
var isoToday = () => iso(/* @__PURE__ */ new Date());
var parse = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
var isWork = (d, settings) => settings.workdays.includes(d.getDay());
var rem = (t) => Math.max((Number(t.est) || 0) - (Number(t.spent) || 0), 0);
var isOpen = (t) => t.status !== "Done";
function wdLeft(dl, settings, today) {
  const t = parse(today), e = parse(dl);
  if (e < t) return -1;
  let n = 0;
  for (const d = new Date(t); d <= e; d.setDate(d.getDate() + 1)) if (isWork(d, settings)) n++;
  return n;
}
function plan(tickets, settings, today = isoToday()) {
  const cap = settings.hpd;
  const rows = tickets.filter((t) => isOpen(t) && t.status !== "Blocked" && rem(t) > 0).map((t) => {
    let days = null, over = false;
    if (t.due) {
      const n = wdLeft(t.due, settings, today);
      if (n < 0) {
        over = true;
        days = 1;
      } else days = Math.max(n, 1);
    }
    const r = rem(t);
    return { t, r, days, over, base: days ? r / days : 0, alloc: 0 };
  });
  rows.sort(
    (a, b) => Number(b.over) - Number(a.over) || P[a.t.pri].i - P[b.t.pri].i || ((a.t.due || "9") < (b.t.due || "9") ? -1 : 1)
  );
  let left = cap;
  for (const x of rows) {
    x.alloc = Math.min(x.base, left);
    left -= x.alloc;
  }
  const short = rows.filter((x) => x.alloc + 1e-6 < x.base);
  for (let g = 0; g < 40 && left > 0.01; g++) {
    const el = rows.filter((x) => x.r - x.alloc > 0.01);
    if (!el.length) break;
    const W = el.reduce((s, x) => s + P[x.t.pri].w, 0);
    let used = 0;
    for (const x of el) {
      const a = Math.min(left * P[x.t.pri].w / W, x.r - x.alloc);
      x.alloc += a;
      used += a;
    }
    left -= used;
    if (used < 1e-3) break;
  }
  rows.forEach((x) => {
    const r = Math.floor(x.alloc * 4 + 1e-6) / 4;
    x.alloc = x.alloc > 0 ? Math.max(r, 0.25) : 0;
  });
  let sum = rows.reduce((s, x) => s + x.alloc, 0), free = Math.floor((cap - sum) * 4 + 1e-6) / 4;
  for (const x of rows) {
    if (free < 0.25) break;
    const add = Math.min(free, Math.floor((x.r - x.alloc) * 4) / 4);
    if (add > 0) {
      x.alloc += add;
      free -= add;
    }
  }
  for (const x of [...rows].reverse()) {
    while (sum > cap + 1e-6 && x.alloc > 0.25 && x.alloc - 0.25 >= x.base - 1e-6) {
      x.alloc -= 0.25;
      sum -= 0.25;
    }
  }
  return {
    cap,
    rows: rows.filter((x) => x.alloc > 0),
    later: rows.filter((x) => !x.alloc),
    short
  };
}
function risks(tickets, settings, today = isoToday()) {
  const cap = settings.hpd;
  let cum = 0;
  const out = [];
  tickets.filter((t) => isOpen(t) && t.status !== "Blocked" && t.due && rem(t) > 0).sort((a, b) => a.due < b.due ? -1 : 1).forEach((t) => {
    cum += rem(t);
    const n = Math.max(wdLeft(t.due, settings, today), 0);
    if (cum > n * cap + 0.01) out.push({ t, gap: cum - n * cap });
  });
  return out;
}
function forecast(tickets, settings, today = isoToday(), n = 10) {
  const days = [], d = parse(today);
  if (!settings.workdays.length) return [];
  while (days.length < n) {
    if (isWork(d, settings)) days.push(iso(d));
    d.setDate(d.getDate() + 1);
  }
  const load = days.map(() => 0);
  tickets.filter((t) => isOpen(t) && t.status !== "Blocked" && t.due && rem(t) > 0).forEach((t) => {
    const k = Math.max(wdLeft(t.due, settings, today), 1), per = rem(t) / k;
    for (let i = 0; i < Math.min(k, n); i++) load[i] += per;
  });
  return days.map((d2, i) => ({ d: d2, h: load[i] }));
}
