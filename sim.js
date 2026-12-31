// 시연용 가상 데이터. 모든 값이 "시각"만으로 계산되므로
// PC 3대에 따로 띄워도 세 화면의 숫자가 서로 맞습니다 (서버 불필요).
window.SIM = (() => {
  const H = 3600, OPEN = 8 * H, CLOSE = 18 * H, hm = (h, m = 0) => h * H + m * 60;
  const MAT = [
    { code: "PP", name: "폴리프로필렌", grade: "PP", open: 325, safety: 200, price: 1600, set: 80, dew: -32 },
    { code: "ABS", name: "범용 ABS", grade: "ABS", open: 400, safety: 225, price: 2300, set: 80, dew: -36 },
    { code: "PA66", name: "유리섬유 30%", grade: "PA66-GF30", open: 300, safety: 300, price: 4200, set: 85, dew: -41 },
    { code: "PC/ABS", name: "난연 PC/ABS", grade: "PC/ABS", open: 425, safety: 275, price: 3600, set: 100, dew: -39 }
  ];
  const MC = [
    { no: 1, ton: 80, product: "캡 28파이", mat: 0, cyc: 14, cav: 8, part: 3.2, runner: 4, temp: 215, mold: 40, press: 62, stops: [[hm(10, 20), 6, "노즐 청소"], [hm(15, 15), 5, "취출 로봇 점검"]], drift: [[hm(14, 50), hm(15, 15), "플래시"]] },
    { no: 2, ton: 120, product: "리모컨 커버", mat: 1, cyc: 28, cav: 2, part: 28, runner: 9, temp: 230, mold: 60, press: 78, stops: [[hm(9, 55), 8, "금형 온도 재설정"], [hm(16, 50), 6, "금형 온도 재설정"]], drift: [[hm(9, 30), hm(9, 55), "싱크마크"], [hm(16, 20), hm(16, 50), "싱크마크"]] },
    { no: 3, ton: 180, product: "모터 브라켓", mat: 2, cyc: 32, cav: 2, part: 41, runner: 12, temp: 285, mold: 85, press: 95, stops: [[hm(13, 50), 7, "보압 재설정"]], drift: [[hm(13, 5), hm(13, 50), "미성형"]] },
    { no: 4, ton: 250, product: "센서 하우징", mat: 3, cyc: 42, cav: 1, part: 118, runner: 14, temp: 250, mold: 70, press: 88, stops: [[hm(8), 35, "금형 교환"], [hm(11, 40), 8, "보압 재설정"], [hm(15, 30), 6, "취출 확인"]], drift: [[hm(11, 10), hm(11, 40), "싱크마크"]] }
  ];
  const DTYPES = ["미성형", "플래시", "싱크마크", "은줄"];
  const DEL = [
    [hm(8, 50), 0, 250, "A"], [hm(10, 10), 1, 200, "B"], [hm(11, 30), 2, 300, "C"],
    [hm(12, 55), 3, 300, "B"], [hm(14, 25), 0, 200, "A"], [hm(16), 1, 250, "B"]
  ];
  const TWEIGH = 20 * 60, TINSP = 40 * 60, HOLD = 2; // 3번째 입고분은 수분율 초과로 보류
  const p2 = n => String(n).padStart(2, "0");
  const hhmm = s => p2(Math.floor(s / H)) + ":" + p2(Math.floor(s % H / 60));
  const rnd = (...a) => { let x = 2166136261; for (const v of a) { x ^= v; x = Math.imul(x, 16777619); x ^= x >>> 13; x = Math.imul(x, 1540483477); x ^= x >>> 15 } return (x >>> 0) / 4294967296 };
  const upto = (arr, v) => { let a = 0, b = arr.length; while (a < b) { const m = (a + b) >> 1; arr[m] <= v ? a = m + 1 : b = m } return a };
  const cache = {};

  // 하루치 샷(shot)을 미리 계산
  function day(d) {
    if (cache[d]) return cache[d];
    const ms = MC.map((m, i) => {
      const s = [], e = [], ng = [0], type = [];
      let t = OPEN + i * 3, k = 0;
      while (t < CLOSE) {
        const st = m.stops.find(q => t + m.cyc > q[0] && t < q[0] + q[1] * 60);
        if (st) { t = st[0] + st[1] * 60; continue }
        const c = m.cyc * (1 + (rnd(d, i, k) - .5) * .03), dr = m.drift.find(q => t >= q[0] && t < q[1]);
        const bad = rnd(d, i, k, 7) < (dr ? .09 : .011);
        type.push(bad ? (dr && rnd(d, i, k, 3) < .8 ? dr[2] : DTYPES[Math.floor(rnd(d, i, k, 9) * 4)]) : null);
        ng.push(ng[k] + (bad ? 1 : 0)); s.push(t); e.push(t + c); t += c; k++;
      }
      const w = (m.part * m.cav + m.runner) / 1000, pulls = [], bags = [];
      for (let q = 1; ; q++) { const sh = Math.floor(1.2 * (q - 1) / w); if (sh >= s.length) break; pulls.push(s[sh] + .5) }
      for (let q = 1; ; q++) { const j = Math.floor((10 + 25 * (q - 1)) / 1.2) + 1; if (j > pulls.length) break; bags.push(pulls[j - 1] - 40) }
      return { s, e, ng, type, w, pulls, bags };
    });
    return cache[d] = ms;
  }

  // 사출 압력 곡선 (0~1 구간)
  function curve(m, x, drift, n) {
    const f = .16, h = .34; let y;
    if (x < .08) y = .02; else if (x < f) y = Math.pow((x - .08) / (f - .08), 1.6);
    else if (x < f + .03) y = 1 - (x - f) / .03 * .3;
    else if (x < h) y = .7 - (x - f) * .35; else if (x < .7) y = .637 * Math.pow(1 - (x - h) / .36, 1.7); else y = 0;
    if (drift && x > f) y *= drift === "플래시" ? 1.17 : .78;
    return Math.max(0, y) * m.press * (1 + n * .02);
  }
  const XS = Array.from({ length: 61 }, (_, i) => i / 60);
  const lot = (d, i, n) => MAT[i].code.replace("/", "") + "-" + String(d).slice(-4) + "-" + p2(n);

  function snapshot(t, d) {
    const D = day(d), wob = (a, b, s) => (Math.sin(t / 37 * s + a) + Math.sin(t / 11 * s + a * 2)) * b / 2;
    const mc = MC.map((m, i) => {
      const x = D[i], shots = upto(x.e, t), cur = upto(x.s, t) - 1;
      const running = cur >= shots && t < CLOSE, st = m.stops.find(q => t >= q[0] - m.cyc && t < q[0] + q[1] * 60);
      const dr = m.drift.find(q => t >= q[0] && t < q[1]), ng = x.ng[shots], parts = shots * m.cav;
      const cyc = running ? x.e[cur] - x.s[cur] : m.cyc, n = rnd(d, i, Math.max(cur, 0), 5) * 2 - 1;
      const stopSec = m.stops.reduce((a, q) => a + Math.max(0, Math.min(t, q[0] + q[1] * 60) - q[0]), 0);
      const A = 1 - stopSec / Math.max(1, t - OPEN), P = Math.min(1, shots * m.cyc * .96 / Math.max(1, t - OPEN - stopSec)), Qy = parts ? (parts - ng) / parts : 1;
      const holdOf = k => { const z = m.drift.find(q => x.s[k] >= q[0] && x.s[k] < q[1]); return m.press * .67 * (z ? (z[2] === "플래시" ? 1.17 : .78) : 1) * (1 + (rnd(d, i, k, 5) * 2 - 1) * .015) };
      const spc = []; for (let k = Math.max(0, shots - 40); k < shots; k++) spc.push(holdOf(k));
      const segs = [{ a: OPEN, b: t, s: "run" }, ...m.drift.filter(q => q[0] < t).map(q => ({ a: q[0], b: Math.min(t, q[1]), s: "warn", r: q[2] })), ...m.stops.filter(q => q[0] < t).map(q => ({ a: q[0], b: Math.min(t, q[0] + q[1] * 60), s: "stop", r: q[2] }))];
      const fed = x.pulls.filter(q => q <= t).length, bags = x.bags.filter(q => q <= t).length, used = (cur + 1) * x.w;
      return {
        no: m.no, ton: m.ton, product: m.product, mat: MAT[m.mat].code, grade: MAT[m.mat].grade, color: m.mat,
        status: running ? (dr ? "warn" : "run") : "stop", reason: running ? (dr ? dr[2] + " 위험" : "") : (st ? st[2] : t >= CLOSE ? "작업 종료" : "대기"),
        cycle: cyc, elapsed: running ? t - x.s[cur] : 0, stopFor: running || !st ? 0 : Math.max(0, t - st[0]),
        shots, qty: parts, good: parts - ng, ng, plan: Math.round(x.e.length * m.cav * 1.02 / 10) * 10,
        temp: m.temp + wob(i, .8, 1), mold: m.mold + wob(i + 4, .5, 1),
        hold: m.press * .67 * (dr ? (dr[2] === "플래시" ? 1.17 : .78) : 1) * (1 + n * .015), holdSet: m.press * .67,
        uptime: A, perf: P, qual: Qy, oee: A * P * Qy, stopMin: stopSec / 60, spc, segs, pmax: 110,
        curve: XS.map(q => curve(m, q, dr && dr[2], n)), ref: XS.map(q => curve(m, q, null, 0)),
        _: { good: (parts - ng) * m.part / 1000, ng: ng * m.part / 1000, runner: shots * m.runner / 1000, wip: running ? x.w : 0, fed, bags, used, i }
      };
    });
    const lanes = mc.map((q, i) => {
      const x = D[i], M = MAT[i], last = x.pulls[q._.fed - 1] ?? -1e9;
      return {
        no: q.no, mat: M.code, grade: M.grade, color: i, lot: lot(d, i, 1 + q._.bags), bags: q._.bags, status: q.status, reason: q.reason,
        kgh: x.w * 3600 / MC[i].cyc, hist: Array.from({ length: 31 }, (_, k) => { const z = t - (30 - k) * 60; return (Math.sin(z / 37 + i + 9) + Math.sin(z / 11 + (i + 9) * 2)) * .45 }),
        dryer: { kg: 40 + 25 * q._.bags - 1.2 * q._.fed, cap: 75, temp: M.set + wob(i + 9, .9, 1), set: M.set, dew: M.dew + wob(i, .6, 1) },
        hopper: { kg: .8 + 1.2 * q._.fed - q._.used, cap: 2.4 }, pulling: t - last < 14, fedKg: 25 * q._.bags
      };
    });
    const sum = (a, f) => a.reduce((s, v) => s + f(v), 0);
    const deliveries = DEL.map((q, i) => {
      const a = t - q[0], state = a < 0 ? "예정" : a < TWEIGH ? "계근" : a < TWEIGH + TINSP ? "검사" : i === HOLD ? "보류" : "완료", n = q[2] / 25;
      return { arr: hhmm(q[0]), vendor: "공급사 " + q[3], mat: MAT[q[1]].grade, color: q[1], kg: q[2], lot: lot(d, q[1], 40 + i), state, bags: n, weighed: a < 0 ? 0 : Math.min(n, Math.floor(a / TWEIGH * n)), eta: Math.max(0, -a), prog: a < 0 ? 0 : Math.min(1, a / (TWEIGH + TINSP)), _a: a, _m: q[1] };
    });
    const materials = MAT.map((M, i) => {
      const stock = M.open - 25 * lanes[i].bags + sum(deliveries, q => q._m === i && q.state === "완료" ? q.kg : 0);
      const perDay = Math.round(D[i].s.length * D[i].w);
      return { code: M.code, name: M.name, grade: M.grade, color: i, stock, safety: M.safety, perDay, days: stock / perDay, held: sum(deliveries, q => q._m === i && q.state === "보류" ? q.kg : 0) };
    });
    let act = deliveries.findIndex(q => q.state === "계근" || q.state === "검사");
    const focus = act >= 0 ? act : deliveries.findIndex(q => q.state === "예정");
    const fi = focus >= 0 ? focus : DEL.length - 1, F = deliveries[fi], ia = F._a - TWEIGH;
    const meas = (k, v, lo, hi, unit, dp, at) => ({ name: k, value: ia >= at ? v + wob(fi, (hi - lo) * .004, 3) : null, lo, hi, unit, dp, left: Math.max(0, at - ia) });
    const wet = [.10, .10, .20, .05][F._m];
    const inspect = [
      meas("용융지수 (MFI)", [12.4, 21.6, 28.7, 17.2][F._m], [10, 18, 24, 14][F._m], [15, 26, 34, 20][F._m], "g/10분", 1, 60),
      meas("수분율", fi === HOLD ? wet * 1.2 : wet * .62, 0, wet, "%", 3, 600),
      meas("이물 혼입", 1.1, 0, 5, "개/kg", 1, 1320)
    ];
    const tick = t % 100, wS = F.state === "계근" ? (tick < 12 ? 25 * tick / 12 : 25 + (rnd(fi, F.weighed) - .5) * .12 + wob(1, .015, 9)) : 0;
    const good = sum(mc, q => q._.good), ng = sum(mc, q => q._.ng), runner = sum(mc, q => q._.runner), bags = sum(lanes, q => q.bags);
    const wip = sum(lanes, q => q.dryer.kg + q.hopper.kg) + sum(mc, q => q.status === "stop" ? 0 : q._.wip);

    const log = [];
    D.forEach((x, i) => {
      x.bags.forEach((b, k) => b <= t && log.push({ t: b, kind: "bag", color: i, title: MAT[i].grade + " 1포 투입", sub: i + 1 + "호 건조기 · " + lot(d, i, 1 + k + 1) + " · LOT 일치" }));
      x.pulls.forEach(b => b <= t && b > t - 2400 && log.push({ t: b, kind: "pull", color: i, title: "호퍼 이송 1.2 kg", sub: i + 1 + "호기 · " + MAT[i].grade }));
    });
    [[hm(9, 47), 1, 3], [hm(12, 58), 3, 1], [hm(15, 12), 0, 2]].forEach(b => b[0] <= t && log.push({ t: b[0], kind: "block", color: b[1], title: "오투입 차단", sub: MAT[b[1]].grade + " 포대를 " + (b[2] + 1) + "호 건조기에 스캔" }));
    log.sort((a, b) => b.t - a.t);
    const blocks = log.filter(q => q.kind === "block"), feed = log.filter(q => q.kind !== "block").slice(0, 6);

    const hourly = Array.from({ length: 10 }, (_, k) => {
      const a = OPEN + k * H, g = z => sum(D.map((x, i) => { const n = upto(x.e, z); return (n * MC[i].cav - x.ng[n]) }), v => v);
      const c = z => D.map(x => upto(x.e, z)), n0 = c(a), n1 = c(Math.min(t, a + H));
      return { h: 8 + k, ng: a < t ? sum(D.map((x, i) => x.ng[n1[i]] - x.ng[n0[i]]), v => v) : 0, mat: D.map((x, i) => a < t ? (n1[i] - n0[i]) * x.w : 0), qty: a < t ? g(Math.min(t, a + H)) - g(a) : 0, now: t >= a && t < a + H };
    });
    const defects = DTYPES.map(n => ({ type: n, n: sum(D.map((x, i) => x.type.slice(0, mc[i].shots).filter(v => v === n).length), v => v) }));
    const total = sum(mc, q => q.good), plan = sum(mc, q => q.plan);
    mc.forEach(q => delete q._); deliveries.forEach(q => { delete q._a; delete q._m });
    return {
      time: t, day: d, demo: true, materials, deliveries, focus: fi, inspect, scale: { kg: wS },
      room: { temp: 21.4 + wob(2, .4, .3), hum: 43 + wob(5, 1.4, .3) },
      purchase: { kg: sum(deliveries, q => q.state === "완료" ? q.kg : 0), planKg: sum(DEL, q => q[2]), won: DEL.reduce((s, q, i) => s + (deliveries[i].state === "완료" ? q[2] * MAT[q[1]].price : 0), 0) },
      lanes, input: { bags, bagKg: bags * 25, carry: 163.2, good, ng, runner, wip }, log: feed.map(q => ({ ...q, t: hhmm(q.t) })), block: blocks[0] ? { ...blocks[0], t: hhmm(blocks[0].t), n: blocks.length, ago: t - blocks[0].t } : null,
      machines: mc, hourly, hourPlan: Math.round(plan / 10), defects, total: { good: total, plan, ng: sum(mc, q => q.ng) }
    };
  }
  return { snapshot, OPEN, CLOSE };
})();
