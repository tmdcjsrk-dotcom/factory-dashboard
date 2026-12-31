// 세 화면이 함께 쓰는 부분: 시계, 데이터 읽기, 머리글
window.APP = (() => {
  const C = window.CONFIG, Q = new URLSearchParams(location.search), H = 3600;
  const speed = Math.min(60, Math.max(1, +Q.get("speed") || C.speed || 1));
  const E = v => String(v ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
  const N = (v, d = 0) => Number(v || 0).toLocaleString("ko-KR", { minimumFractionDigits: d, maximumFractionDigits: d });
  const $ = i => document.getElementById(i), col = i => "var(--m" + (i % 4) + ")";
  const secs = () => { const n = new Date(); return n.getHours() * H + n.getMinutes() * 60 + n.getSeconds() + n.getMilliseconds() / 1000 };
  const m = /^(\d{1,2}):(\d{2})$/.exec(Q.get("t") || ""), start = secs();
  const off = m ? m[1] * H + m[2] * 60 - Math.floor(start / 60) * 60 : 0;
  const mod = (a, b) => ((a % b) + b) % b;
  // 09~18시에는 실제 시각 그대로, 그 외 시간에는 근무시간 장면을 재생
  function vt() {
    let r = secs();
    if (speed > 1) r = m ? start + off + mod(r - start, 86400) * speed : 9 * H + mod(Date.now() / 1000 * speed, 9 * H); else r += off;
    return r >= 9 * H && r < 18 * H ? r : 9 * H + mod(r - 14 * H, 9 * H);
  }
  const p2 = n => String(Math.floor(n)).padStart(2, "0"), fmt = t => p2(t / H) + ":" + p2(t % H / 60) + ":" + p2(t % 60);
  const PAGES = [["1-saip.html", "사입"], ["2-tuip.html", "공정투입"], ["3-sachul.html", "사출"]];
  let snap = null, got = 0, err = false;

  function head(k) {
    const h = document.querySelector("header");
    h.innerHTML = `<h1>${PAGES[k][1]}</h1><p id="msg"></p><div class="clk"><small id="day"></small><b id="clk"></b><nav aria-label="화면 이동">${PAGES.map((p, i) => `<a href="${p[0]}${E(location.search)}" ${i === k ? 'aria-current="page"' : ""}>${p[1]}</a>`).join("")}<button id="fs">전체화면</button></nav></div>`;
    const fs = () => { try { const d = document; const r = d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen(); r && r.catch && r.catch(() => { }) } catch (e) { } };
    $("fs").onclick = fs;
    addEventListener("keydown", e => { if (e.key === "f" || e.key === "F") fs(); if ("123".includes(e.key) && e.key.length === 1) location.href = PAGES[e.key - 1][0] + location.search });
  }
  function clock() {
    const n = new Date(), ds = n.getFullYear() + "." + p2(n.getMonth() + 1) + "." + p2(n.getDate());
    if (C.dataUrl) {
      $("clk").textContent = fmt(secs());
      $("day").innerHTML = E(C.plant) + "<br>" + (err ? `연결 끊김 · 마지막 수신 ${got ? fmt(new Date(got).getHours() * H + new Date(got).getMinutes() * 60 + new Date(got).getSeconds()) : "없음"}` : ds);
    } else {
      $("clk").textContent = fmt(vt());
      $("day").innerHTML = E(C.plant) + " · " + ds + "<br>시연용 가상 데이터" + (speed > 1 ? " · " + speed + "배속" : "");
    }
  }
  async function poll() {
    try {
      const r = await fetch(C.dataUrl + (C.dataUrl.includes("?") ? "&" : "?") + "_=" + Date.now(), { cache: "no-store" });
      if (!r.ok) throw Error(r.status);
      snap = await r.json(); got = Date.now(); err = false;
    } catch (e) { err = true; console.error("데이터 수신 실패:", e) }
    setTimeout(poll, C.pollSeconds * 1000);
  }
  function run(k, render, anim) {
    if (k !== null) head(k);
    const step = () => {
      if (!C.dataUrl) { const n = new Date(); snap = window.SIM.snapshot(vt(), n.getFullYear() * 1e4 + (n.getMonth() + 1) * 100 + n.getDate()); got = Date.now() }
      clock(); if (snap) try { render(snap) } catch (e) { console.error("화면 그리기 오류:", e) }
    };
    if (C.dataUrl) poll();
    step(); setInterval(step, 250);
    if (anim) { const f = ts => { if (snap) anim(snap, (Date.now() - got) / 1000 * speed, ts / 1000); requestAnimationFrame(f) }; requestAnimationFrame(f) }
  }
  const msg = (t, a) => { const m = $("msg"); if (m.textContent !== t) m.textContent = t; m.className = a ? "alert" : "" };
  const set = (id, h) => { const e = $(id); if (e && e._h !== h) { e._h = h; e.innerHTML = h } };
  return { run, msg, set, E, N, $, col, PAGES };
})();
