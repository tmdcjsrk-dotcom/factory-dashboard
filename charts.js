// 차트 그리기 도구 (외부 라이브러리 없음). 모두 SVG 문자열을 돌려줍니다.
window.CH = (() => {
  const { E, N } = APP, f1 = v => (+v).toFixed(1);
  const tx = (x, y, s, t, a = "") => `<text x="${f1(x)}" y="${f1(y)}" font-size="${s}" ${a}>${E(t)}</text>`;
  // 도넛: parts = [{n:이름, v:값, c:색}]
  function donut(parts, { top = "", sub = "", w = 30, fs = 38 } = {}) {
    const T = parts.reduce((a, p) => a + Math.max(0, p.v), 0), R = 100 - w / 2 - 2, C = 2 * Math.PI * R, many = parts.filter(p => p.v > 0).length > 1; let o = 0;
    const arcs = T ? parts.map(p => { const L = Math.max(0, p.v) / T * C, g = many ? Math.min(3, L * .4) : 0; const s = L > 0 ? `<circle cx="100" cy="100" r="${R}" fill="none" stroke="${p.c}" stroke-width="${w}" stroke-dasharray="${f1(L - g)} ${f1(C - L + g)}" stroke-dashoffset="${f1(-o)}" transform="rotate(-90 100 100)"><title>${E(p.n)} ${f1(p.v / T * 100)}%</title></circle>` : ""; o += L; return s }).join("") : "";
    return `<svg viewBox="0 0 200 200" role="img" aria-label="${E(parts.map(p => p.n + " " + f1(T ? p.v / T * 100 : 0) + "%").join(", "))}"><circle cx="100" cy="100" r="${R}" fill="none" stroke="var(--faint)" stroke-width="${w}"/>${arcs}${tx(100, sub ? 104 : 100 + fs * .35, fs, top, 'text-anchor="middle" font-weight="700" fill="var(--ink)"')}${sub ? tx(100, 128, 17, sub, 'text-anchor="middle" fill="var(--sub)"') : ""}</svg>`;
  }
  const legend = (parts, unit = "", dp = 0) => { const T = parts.reduce((a, p) => a + p.v, 0) || 1; return `<div class="lg">${parts.map(p => `<i style="background:${p.c}"></i><span>${E(p.n)}</span><b>${f1(p.v / T * 100)}%</b><em>${N(p.v, dp)}${unit}</em>`).join("")}</div>` };
  // 게이지형 링: 0~1 값 하나
  const ring = (v, c, top, sub) => donut([{ n: sub, v: v, c }, { n: "나머지", v: Math.max(0, 1 - v), c: "transparent" }], { top, sub, w: 22, fs: 44 });
  function line({ W, H, fs, series, x0, x1, y0, y1, xt = [], yt = [], hl = [], band, L = fs * 2.6, Rm = fs, dots, out }) {
    const B = fs * 1.7, Tp = fs * .7, X = v => L + (v - x0) / (x1 - x0) * (W - L - Rm), Y = v => H - B - (Math.min(y1, Math.max(y0, v)) - y0) / (y1 - y0) * (H - B - Tp);
    let s = "";
    if (band) s += `<rect x="${L}" width="${W - L - Rm}" y="${f1(Y(band[1]))}" height="${f1(Y(band[0]) - Y(band[1]))}" fill="var(--band)"/>`;
    s += yt.map(q => `<path d="M${L} ${f1(Y(q[0]))}H${W - Rm}" stroke="var(--line)"/>` + tx(L - fs * .5, Y(q[0]) + fs * .35, fs, q[1], 'text-anchor="end" fill="var(--sub)"')).join("");
    s += xt.map(q => tx(X(q[0]), H - fs * .3, fs, q[1], 'text-anchor="middle" fill="var(--sub)"')).join("");
    s += hl.map(q => `<path d="M${L} ${f1(Y(q.y))}H${W - Rm}" stroke="${q.c}" stroke-width="2" stroke-dasharray="8 6"/>` + (q.t ? tx(q.left ? L + 6 : W - Rm - 4, Y(q.y) + (q.under ? fs * 1.1 : -fs * .4), fs, q.t, `text-anchor="${q.left ? "start" : "end"}" fill="${q.c}" font-weight="600"`) : "")).join("");
    s += series.map(q => { const p = q.pts; if (!p.length) return ""; const e = p[p.length - 1];
      return `<path d="M${p.map(z => f1(X(z[0])) + " " + f1(Y(z[1]))).join("L")}" fill="none" stroke="${q.c}" stroke-width="${q.w || 3}" stroke-linejoin="round" stroke-linecap="round"/>` + (dots ? p.map(z => `<circle cx="${f1(X(z[0]))}" cy="${f1(Y(z[1]))}" r="${fs * .24}" fill="${out && out(z[1]) ? "var(--bad)" : q.c}"/>`).join("") : `<circle cx="${f1(X(e[0]))}" cy="${f1(Y(e[1]))}" r="5" fill="${q.c}"/>`) }).join("");
    return `<svg viewBox="0 0 ${W} ${H}">${s}</svg>`;
  }
  // 누적 막대: rows=[{l,v:[..],now}]
  function stack({ W, H, fs, rows, cols, max, yt, hl }) {
    const L = fs * 3.1, B = fs * 1.7, Tp = fs * 1.2, bw = (W - L) / rows.length, h = v => v / max * (H - B - Tp);
    return `<svg viewBox="0 0 ${W} ${H}">${yt.map(q => `<path d="M${L} ${f1(H - B - h(q))}H${W}" stroke="var(--line)"/>` + tx(L - fs * .5, H - B - h(q) + fs * .35, fs, N(q), 'text-anchor="end" fill="var(--sub)"')).join("")}${rows.map((r, i) => { let y = H - B; const x = L + i * bw + bw * .16; return r.v.map((v, k) => { const g = h(v); if (g <= 0) return ""; y -= g; return `<rect x="${f1(x)}" width="${f1(bw * .68)}" y="${f1(y)}" height="${f1(Math.max(1, g - 2))}" fill="${cols[k]}" ${r.now ? "" : 'opacity=".82"'}/>` }).join("") + tx(x + bw * .34, H - fs * .3, fs, r.l, `text-anchor="middle" fill="${r.now ? "var(--ink)" : "var(--sub)"}" ${r.now ? 'font-weight="700"' : ""}`) }).join("")}${hl ? `<path d="M${L} ${f1(H - B - h(hl))}H${W}" stroke="var(--warn)" stroke-width="2" stroke-dasharray="8 6"/>` : ""}</svg>`;
  }
  const SC = { run: "var(--ok)", warn: "var(--warn)", stop: "var(--bad)" };
  function gantt({ W, H, fs, rows, a, b, step = 1 }) { // step = 시간 눈금 간격
    const L = fs * 3.4, B = fs * 1.7, rh = (H - B) / rows.length, X = t => L + (t - a) / (b - a) * (W - L - fs); let s = "";
    for (let h = a; h <= b; h += 3600 * step) s += `<path d="M${f1(X(h))} 0V${H - B}" stroke="var(--line)"/>` + tx(X(h), H - fs * .3, fs, h / 3600, 'text-anchor="middle" fill="var(--sub)"');
    return `<svg viewBox="0 0 ${W} ${H}">${s}${rows.map((r, i) => tx(0, rh * i + rh * .5 + fs * .35, fs, r.l, 'font-weight="700" fill="var(--ink)"') + `<rect x="${L}" width="${W - L - fs}" y="${f1(rh * i + rh * .2)}" height="${f1(rh * .6)}" fill="var(--faint)"/>` + r.segs.map(q => `<rect x="${f1(X(q.a))}" width="${f1(Math.max(q.s === "run" ? 0 : 2, X(q.b) - X(q.a)))}" y="${f1(rh * i + rh * .2)}" height="${f1(rh * .6)}" fill="${SC[q.s]}"><title>${E(q.r || "가동")}</title></rect>`).join("")).join("")}</svg>`;
  }
  // 여러 화면이 같이 쓰는 조합
  const col = i => "var(--m" + i % 4 + ")", GR = ["#dfe3e6", "#7f8890", "var(--bad)", "#4a525a"];
  const mats = (s, f) => s.materials.map((m, i) => ({ n: m.grade, v: f(m, i), c: col(m.color) }));
  const DC = ["#f0605a", "#c94b8c", "#e8913a", "#8d979f"], DN = ["미성형", "플래시", "싱크마크", "은줄"];
  const top3 = v => { const e = 10 ** Math.floor(Math.log10(Math.max(1, v / 3))), u = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(k => k * e * 3 >= v) * e; return { max: u * 3, yt: [0, u, u * 2, u * 3] } };
  const hx = { x0: 8 * 3600, x1: 18 * 3600, xt: [8, 10, 12, 14, 16, 18].map(h => [h * 3600, h]) };
  const X = {
    // 수동 입력(구글 시트)용
    holdDev: (s, o) => { const tol = (window.CONFIG.holdTolerance || .05) * 100, S = s.machines.map(m => ({ c: col(m.color), pts: m.rows.filter(r => r.hold != null).map(r => [r.t, (r.hold / m.holdSet - 1) * 100]) })), y = Math.max(tol * 1.6, ...S.flatMap(q => q.pts.map(p => Math.abs(p[1]) * 1.15))); return line({ ...o, ...hx, y0: -y, y1: y, band: [-tol, tol], yt: [[-tol, "−" + tol + "%"], [0, "0"], [tol, "+" + tol + "%"]], series: S, dots: 1, out: v => Math.abs(v) > tol, L: o.fs * 3 }) },
    hold1: (m, o) => { const c = m.holdSet, tol = window.CONFIG.holdTolerance || .05, P = m.rows.filter(r => r.hold != null).map(r => [r.t, r.hold]), d = Math.max(tol * 1.5, ...P.map(p => Math.abs(p[1] / c - 1) * 1.2)); return line({ ...o, ...hx, y0: c * (1 - d), y1: c * (1 + d), band: [c * (1 - tol), c * (1 + tol)], yt: [[c, f1(c)]], series: [{ c: "var(--ink)", pts: P }], dots: 1, out: v => Math.abs(v / c - 1) > tol, L: o.fs * 2.6 }) },
    made1: (m, o) => stack({ ...o, rows: m.rows.map((r, i) => ({ l: r.t / 3600 % 1 ? (r.t / 3600).toFixed(1) : r.t / 3600, v: [r.good], now: i === m.rows.length - 1 })), cols: [col(m.color)], ...top3(Math.max(1, ...m.rows.map(r => r.good))) }),
    dryerDay: (s, o) => line({ ...o, ...hx, y0: -4, y1: 4, band: [-3, 3], yt: [[-3, "-3"], [0, "0"], [3, "+3"]], series: s.lanes.map(l => ({ c: col(l.color), w: 2, pts: l.temps.map(q => [q.t, q.v - l.dryer.set]) })), dots: 1, out: v => Math.abs(v) > 3 }),
    stock: s => mats(s, m => m.stock),
    vendor: s => { const v = {}; s.deliveries.forEach(d => v[d.vendor] = (v[d.vendor] || 0) + d.kg); return Object.keys(v).sort().map((k, i) => ({ n: k, v: v[k], c: ["#dfe3e6", "#939ca4", "#5d666e", "#3f474e"][i % 4] })) },
    balance: s => { const I = s.input; return [["양품", I.good], ["러너", I.runner], ["불량", I.ng], ["설비 안 잔량", I.wip]].slice(0, s.manual ? 3 : 4).map((p, i) => ({ n: p[0], v: p[1], c: GR[i] })) },
    used: s => mats(s, (m, i) => s.hourly.reduce((a, h) => a + (h.mat ? h.mat[i] : 0), 0)),
    defects: s => s.defects.map((d, i) => ({ n: d.type, v: d.n, c: DC[Math.max(0, DN.indexOf(d.type)) % 4] })),
    oee: s => s.machines.reduce((a, m) => a + m.oee, 0) / s.machines.length,
    avg: (s, k) => s.machines.reduce((a, m) => a + m[k], 0) / s.machines.length,
    forecast: (s, o) => { const top = Math.ceil(Math.max(200, ...s.materials.map(m => m.stock / m.safety * 100)) / 100) * 100; return line({ ...o, x0: 0, x1: 7, y0: 0, y1: top, xt: [0, 1, 2, 3, 4, 5, 6, 7].map(d => [d, d ? d + "일" : "오늘"]), yt: Array.from({ length: top / 100 + 1 }, (_, i) => [i * 100, i * 100 + "%"]), hl: [{ y: 100, c: "var(--bad)", t: "안전재고" }], series: s.materials.map(m => ({ c: col(m.color), pts: [[0, m.stock / m.safety * 100], m.days < 7 ? [m.days, 0] : [7, (m.stock - m.perDay * 7) / m.safety * 100]] })), Rm: o.fs * 1.4, L: o.fs * 3.2 }) },
    spcM: s => s.machines.find(m => m.status === "warn") || s.machines[Math.floor(s.time / 20) % s.machines.length],
    spc: (m, o) => { const c = m.holdSet, k = .026, dv = Math.max(.04, ...m.spc.map(v => Math.abs(v / c - 1))) * 1.2; return line({ ...o, x0: 0, x1: 39, y0: c * (1 - dv), y1: c * (1 + dv), band: [c * (1 - k), c * (1 + k)], yt: [[c, f1(c)]], xt: [[0, "40샷 전"], [39, "최근"]], hl: [{ y: c * (1 + k), c: "var(--sub)", t: "관리상한 " + f1(c * (1 + k)), left: 1 }, { y: c * (1 - k), c: "var(--sub)", t: "관리하한 " + f1(c * (1 - k)), under: 1, left: 1 }], series: [{ c: "var(--ink)", w: 2, pts: m.spc.map((v, i) => [i + 40 - m.spc.length, v]) }], dots: 1, out: v => Math.abs(v / c - 1) > k, Rm: o.fs * 1.8, L: o.fs * 3 }) },
    hourly: (s, o) => stack({ ...o, rows: s.hourly.map(h => ({ l: h.h, v: [h.qty], now: h.now })), cols: ["#c3cace"], ...top3(Math.max(s.hourPlan, ...s.hourly.map(h => h.qty))), hl: s.hourPlan }),
    consume: (s, o) => stack({ ...o, rows: s.hourly.map(h => ({ l: h.h, v: h.mat || [], now: h.now })), cols: s.materials.map(m => col(m.color)), ...top3(Math.max(40, ...s.hourly.map(h => (h.mat || []).reduce((a, v) => a + v, 0)))) }),
    ngrate: (s, o) => { const p = s.hourly.map((h, i) => [i, h.qty + h.ng > 200 ? h.ng / (h.qty + h.ng) * 100 : -1]).filter(q => q[1] >= 0), t = Math.max(.6, Math.ceil(Math.max(0, ...p.map(q => q[1])) * 5) / 5); return line({ ...o, x0: 0, x1: Math.max(1, s.hourly.length - 1), y0: 0, y1: t, xt: s.hourly.map((h, i) => [i, h.h]), yt: [[0, "0"], [t / 2, f1(t / 2)], [t, f1(t)]], hl: [{ y: .5, c: "var(--warn)", t: "목표 0.5%" }], series: [{ c: "var(--ink)", pts: p }], dots: 1, out: v => v > .5 }) },
    dryer: (s, o) => line({ ...o, x0: 0, x1: 30, y0: -4, y1: 4, band: [-3, 3], xt: [[0, "30분 전"], [15, "15분 전"], [30, "현재"]], yt: [[-3, "-3"], [0, "0"], [3, "+3"]], series: s.lanes.map(l => ({ c: col(l.color), w: 2.5, pts: (l.hist || []).map((v, i) => [i, v]) })), Rm: o.fs * 1.6 }),
    gantt: (s, o) => gantt({ ...o, rows: s.machines.map(m => ({ l: m.no + "호기", segs: m.segs || [] })), a: 28800, b: 64800 })
  };
  return { donut, legend, ring, line, stack, gantt, mats, ...X };
})();
