// 구글 시트(수동 입력) → 현황판 데이터 변환
// 시트는 "링크가 있는 모든 사용자: 뷰어"로 공유되어 있어야 읽을 수 있습니다.
window.GS = (() => {
  const H = 3600, p2 = n => String(n).padStart(2, "0"), sum = (a, f) => a.reduce((s, v) => s + f(v), 0);
  const num = v => { const n = parseFloat(String(v ?? "").replace(/[,%\s]/g, "")); return isFinite(n) ? n : null };
  const sec = v => { const m = /(오전|오후|AM|PM)?\s*(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?/i.exec(v || ""); if (!m) return null; let h = +m[2]; const a = (m[1] || m[4] || "").toUpperCase(); if ((a === "오후" || a === "PM") && h < 12) h += 12; if ((a === "오전" || a === "AM") && h === 12) h = 0; return h * H + m[3] * 60 };
  const date = v => { const m = /(\d{4})\D+(\d{1,2})\D+(\d{1,2})/.exec(v || ""); return m ? m[1] + "-" + p2(m[2]) + "-" + p2(m[3]) : null };
  const hm = s => s == null ? "–" : p2(Math.floor(s / H)) + ":" + p2(Math.floor(s % H / 60));
  function csv(t) {
    const R = [[]]; let q = false, c = "";
    for (let i = 0; i < t.length; i++) {
      const k = t[i];
      if (q) { if (k === '"') { if (t[i + 1] === '"') { c += '"'; i++ } else q = false } else c += k }
      else if (k === '"') q = true; else if (k === ",") { R[R.length - 1].push(c); c = "" }
      else if (k === "\n") { R[R.length - 1].push(c); c = ""; R.push([]) } else if (k !== "\r") c += k;
    }
    R[R.length - 1].push(c); return R;
  }
  // 읽을 범위: [시트, 범위, 꼭 있어야 할 제목 칸]
  const TABS = {
    mat: ["기준정보", "A5:I11", ["원재료", "시작 재고(kg)", "안전재고(kg)"]],
    mc: ["기준정보", "A15:K21", ["호기", "원재료", "캐비티 수", "기준 보압(MPa)"]],
    buy: ["사입입고", "A4:N2000", ["날짜", "도착", "원재료", "포대 수", "판정"]],
    feed: ["공정투입", "A4:K2000", ["날짜", "시각", "호기", "포대에 적힌 원재료", "확인"]],
    prod: ["생산실적", "A4:N2000", ["날짜", "마감 시각", "호기", "샷 수", "보압(MPa)"]],
    stop: ["정지기록", "A4:H2000", ["날짜", "호기", "정지 시작", "정지 사유"]]
  };
  async function load(id) {
    const out = {};
    await Promise.all(Object.entries(TABS).map(async ([k, [tab, range, need]]) => {
      const r = await fetch(`https://docs.google.com/spreadsheets/d/${encodeURIComponent(id)}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent(tab)}&range=${range}&_=${Date.now()}`, { cache: "no-store" });
      if (!r.ok) throw Error(tab + " " + r.status);
      const R = csv(await r.text()), h = R[0].map(v => v.trim()), miss = need.filter(n => !h.includes(n));
      if (miss.length) throw Error(`${tab} 시트에 "${miss[0]}" 칸이 없습니다`);
      out[k] = R.slice(1).map((c, i) => Object.assign(Object.fromEntries(h.map((n, j) => [n, (c[j] || "").trim()])), { _r: i + 5 }));
    }));
    return out;
  }
  // now 를 주면 그 시각까지의 기록만 보여줍니다(재생). 2시간 단위 실적은 그 사이를 고르게 나눠 채웁니다.
  function build(d, now) {
    const C = window.CONFIG, OPEN = (C.dayStart || 8) * H, TOL = C.holdTolerance || .05, bad = [];
    const M = d.mat.filter(r => r["원재료"]).map((r, i) => ({ code: r["원재료"], grade: r["원재료"], name: r["원재료"], color: i, open: num(r["시작 재고(kg)"]) || 0, safety: num(r["안전재고(kg)"]) || 0, price: num(r["단가(원/kg)"]) || 0, set: num(r["건조 설정(℃)"]), lim: [[num(r["용융지수 하한"]), num(r["용융지수 상한"])], [0, num(r["수분율 상한(%)"])], [0, num(r["이물 상한(개/kg)"])]] }));
    const mi = n => M.findIndex(m => m.code === n), G = d.mc.filter(r => r["호기"]);
    const log = (k, tm, tab) => d[k].filter(r => r["날짜"]).map(r => { const o = { ...r, day: date(r["날짜"]), t: sec(r[tm]) }; if (!o.day || o.t == null) { bad.push(`${tab} ${r._r}행 날짜·시각`); return null } if (r["호기"] !== undefined && !G.some(g => g["호기"] === r["호기"])) { bad.push(`${tab} ${r._r}행 호기`); return null } const mn = r["원재료"] ?? r["포대에 적힌 원재료"]; if (mn !== undefined && mi(mn) < 0) { bad.push(`${tab} ${r._r}행 원재료`); return null } return o }).filter(Boolean).sort((a, b) => a.day < b.day ? -1 : a.day > b.day ? 1 : a.t - b.t);
    const buy = log("buy", "도착", "사입입고"), feed = log("feed", "시각", "공정투입"), prod = log("prod", "마감 시각", "생산실적"), stop = log("stop", "정지 시작", "정지기록");
    const all = [...buy, ...feed, ...prod, ...stop], day = all.reduce((a, r) => r.day > a ? r.day : a, "");
    if (!day) throw Error("시트에 기록이 없습니다");
    const T = a => a.filter(r => r.day === day), RP = now != null, upto = a => T(a).filter(r => !RP || r.t <= now);
    const buyT = upto(buy).map(r => RP && now < r.t + 1200 ? { ...r, "판정": "검사 중" } : r), feedT = upto(feed), stopT = upto(stop);
    const prodT = RP ? T(prod).map(r => { const a = Math.max(OPEN, ...T(prod).filter(q => q["호기"] === r["호기"] && q.t < r.t).map(q => q.t)), f = Math.min(1, (now - a) / (r.t - a)); if (f <= 0) return null; if (f === 1) return r; const o = { ...r, "보압(MPa)": "" }; for (const k of ["샷 수", "미성형", "플래시", "싱크마크", "은줄"]) o[k] = Math.floor((num(r[k]) || 0) * f); return o }).filter(Boolean) : T(prod);
    const last = RP ? now : Math.max(...T(all).map(r => r.t));
    const kg = r => (num(r["포대 수"]) || 0) * (num(r["포대당 kg"]) || 25), okFeed = r => r["확인"] === "일치";
    const times = [...new Set(prodT.map(r => r.t))].sort((a, b) => a - b), TY = ["미성형", "플래시", "싱크마크", "은줄"];
    const machines = G.map(g => {
      const no = g["호기"].replace(/호기$/, ""), c = mi(g["원재료"]), cav = num(g["캐비티 수"]) || 1, part = num(g["제품 중량(g)"]) || 0, run = num(g["러너 중량(g)"]) || 0, cyc = num(g["표준 사이클(초)"]) || 0, planMin = num(g["계획 가동(분)"]) || 600, holdSet = num(g["기준 보압(MPa)"]);
      const rows = prodT.filter(r => r["호기"] === g["호기"]).map(r => { const s = num(r["샷 수"]) || 0, ng = sum(TY, n => num(r[n]) || 0); return { t: r.t, shots: s, made: s * cav, ng, good: s * cav - ng, hold: num(r["보압(MPa)"]) } });
      const st = stopT.filter(r => r["호기"] === g["호기"]).map(r => ({ a: r.t, b: RP && sec(r["가동 시작"]) > now ? null : sec(r["가동 시작"]), r: r["정지 사유"] })), openStop = st.find(q => q.b == null);
      const pEnd = RP ? now : rows.length ? rows[rows.length - 1].t : OPEN, el = Math.max(0, Math.min(planMin, (pEnd - OPEN) / 60)), stopMin = sum(st, q => Math.max(0, Math.min(q.b ?? pEnd, pEnd) - q.a) / 60), shots = sum(rows, r => r.shots), qty = shots * cav, ng = sum(rows, r => r.ng);
      const A = el ? Math.max(0, 1 - stopMin / el) : 0, P = el > stopMin ? Math.min(1, shots * cyc / ((el - stopMin) * 60)) : 0, Ql = qty ? (qty - ng) / qty : 0;
      const hold = [...rows].reverse().find(r => r.hold != null)?.hold ?? null, dv = hold != null && holdSet ? hold / holdSet - 1 : 0, status = openStop ? "stop" : Math.abs(dv) > TOL ? "warn" : "run";
      return { no, ton: num(g["톤수"]), product: g["제품"], grade: g["원재료"], mat: g["원재료"], color: Math.max(0, c), set: M[c]?.set, status, reason: openStop ? openStop.r || "정지" : status === "warn" ? (dv < 0 ? "보압 저하" : "보압 과다") : "", rows, shots, qty, good: qty - ng, ng, plan: num(g["하루 계획(개)"]) || 0, hold: hold ?? holdSet ?? 0, holdSet: holdSet || 1, uptime: A, perf: P, qual: Ql, oee: A * P * Ql, stopMin, cav, part, run, el,
        segs: [{ a: OPEN, b: Math.max(last, pEnd), s: "run" }, ...st.map(q => ({ a: q.a, b: q.b ?? Math.max(last, pEnd), s: "stop", r: q.r }))] };
    });
    const consKg = m => m.shots * (m.part * m.cav + m.run) / 1000;
    const perDay = i => sum(machines.filter(m => m.color === i), m => m.plan / m.cav * (m.part * m.cav + m.run) / 1000);
    const materials = M.map((m, i) => { const B = [...buy.filter(r => r.day < day), ...buyT].filter(r => r["원재료"] === m.code), stock = m.open + sum(B.filter(r => r["판정"] === "합격"), kg) - sum([...feed.filter(r => r.day < day), ...feedT].filter(r => okFeed(r) && r["포대에 적힌 원재료"] === m.code), r => (num(r["포대 수"]) || 0) * 25), pd = perDay(i) || 1; return { ...m, stock, perDay: pd, days: stock / pd, held: sum(B.filter(r => r["판정"] === "보류"), kg) } });
    const SM = { "합격": "완료", "보류": "보류" }, deliveries = buyT.map(r => ({ arr: hm(r.t), vendor: r["공급사"] || "–", mat: r["원재료"], color: mi(r["원재료"]), kg: kg(r), lot: r.LOT || "–", state: SM[r["판정"]] || "검사", bags: num(r["포대 수"]) || 0, weighed: num(r["포대 수"]) || 0, eta: 0, prog: 1 }));
    let focus = deliveries.findIndex(q => q.state === "검사"); if (focus < 0) focus = deliveries.length - 1;
    const fr = buyT[focus], lim = fr ? M[mi(fr["원재료"])].lim : [];
    const inspect = fr ? [["용융지수 (MFI)", "용융지수", "g/10분", 1], ["수분율", "수분율(%)", "%", 3], ["이물 혼입", "이물(개/kg)", "개/kg", 1]].map((q, i) => ({ name: q[0], value: num(fr[q[1]]), lo: lim[i][0] ?? 0, hi: lim[i][1] ?? 1, unit: q[2], dp: q[3], left: 0 })) : [];
    const lanes = machines.map(m => { const F = feedT.filter(r => r["호기"] === m.no + "호기" && okFeed(r)), l = F[F.length - 1], temps = F.filter(r => num(r["건조 온도(℃)"]) != null).map(r => ({ t: r.t, v: num(r["건조 온도(℃)"]) })); return { no: m.no, mat: m.mat, grade: m.grade, color: m.color, lot: l?.LOT || "기록 없음", at: hm(l?.t), bags: sum(F, r => num(r["포대 수"]) || 0), status: m.status, reason: m.reason, temps, dryer: { temp: temps.length ? temps[temps.length - 1].v : null, set: m.set }, cons: consKg(m), kgh: m.el ? consKg(m) / (m.el / 60) : 0 } });
    const bl = feedT.filter(r => r["확인"] === "불일치"), b = bl[bl.length - 1];
    const hourly = times.map((t, i) => { const R = machines.map(m => m.rows.filter(r => r.t === t)), g = f => sum(R.flat(), f); return { h: hm(t).replace(/^0/, "").replace(":00", "시"), qty: g(r => r.good), ng: g(r => r.ng), mat: M.map((_, k) => sum(machines, (m, j = machines.indexOf(m)) => m.color === k ? sum(R[j], r => r.shots) * (m.part * m.cav + m.run) / 1000 : 0)), now: i === times.length - 1 } });
    const good = sum(machines, m => m.good * m.part / 1000), ng = sum(machines, m => m.ng * m.part / 1000), runner = sum(machines, m => m.shots * m.run / 1000), bags = sum(lanes, l => l.bags), plan = sum(machines, m => m.plan);
    return {
      manual: true, replay: RP, time: last, day, lastAt: hm(last), issues: bad, materials, deliveries, focus: Math.max(0, focus), inspect, scale: { kg: 0 }, room: null,
      purchase: { kg: sum(deliveries.filter(q => q.state === "완료"), q => q.kg), planKg: sum(deliveries, q => q.kg) || 1, won: sum(deliveries.filter(q => q.state === "완료"), q => q.kg * M[q.color].price) },
      lanes, input: { bags, bagKg: bags * 25, carry: 0, good, ng, runner, wip: 0 },
      log: feedT.filter(okFeed).slice(-6).reverse().map(r => ({ t: hm(r.t), kind: "bag", color: mi(r["포대에 적힌 원재료"]), title: `${r["포대에 적힌 원재료"]} ${num(r["포대 수"]) || 0}포 투입`, sub: `${r["호기"]} · ${r.LOT || "LOT 없음"}` })),
      block: b ? { t: hm(b.t), n: bl.length, ago: last - b.t, color: mi(b["포대에 적힌 원재료"]), sub: `${b["포대에 적힌 원재료"]} 포대를 ${b["호기"]}에 투입 시도` } : null,
      machines, hourly, hourPlan: times.length ? plan / (600 / ((times[0] - OPEN) / 60 || 120)) : 0, defects: TY.map(n => ({ type: n, n: sum(prodT, r => num(r[n]) || 0) })), total: { good: sum(machines, m => m.good), plan: plan || 1, ng: sum(machines, m => m.ng) }
    };
  }
  return { load, build };
})();
