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
  let raw = null, sample = false, tick = 0, snap = null, got = 0, err = "";
  const SHEET = Q.get("src") === "sheet" && !!C.sheetId, LIVE = SHEET || !!C.dataUrl, REPLAY = SHEET && C.sheetReplay && Q.get("replay") !== "0";
  // 재생 시각: 08시~18시를 replaySeconds 동안 훑고 10초 멈춘 뒤 반복. PC 시계만 맞으면 모니터 3대가 같이 움직입니다
  const rt = () => { const D = C.replaySeconds || 300, o = (C.dayStart || 8) * H; return Math.floor(o + Math.min(1, (Math.floor(Date.now() / 1000) % (D + 10) + 1) / D) * 10 * H) };
  const link = o => { const q = new URLSearchParams(location.search); for (const k in o) o[k] == null ? q.delete(k) : q.set(k, o[k]); const s = q.toString(); return location.pathname.split("/").pop() + (s ? "?" + s : "") + location.hash };
  const mode = () => SHEET ? (C.sheetReplay ? [link({ replay: REPLAY ? "0" : null }), REPLAY ? "전체 기록" : "하루 재생"] : null) : C.dataUrl ? null : [link({ speed: speed === 1 ? 5 : speed < 20 ? 20 : 1, t: null }), speed + "배속"];
  const other = () => { const q = new URLSearchParams(location.search); SHEET ? q.delete("src") : q.set("src", "sheet"); q.delete("t"); q.delete("speed"); q.delete("replay"); const s = q.toString(); return location.pathname.split("/").pop() + (s ? "?" + s : "") + location.hash };

  function head(k) {
    const h = document.querySelector("header");
    h.innerHTML = `<h1>${PAGES[k][1]}</h1><p id="msg"></p><div class="clk"><small id="day"></small><b id="clk"></b><nav aria-label="화면 이동">${PAGES.map((p, i) => `<a href="${p[0]}${E(location.search)}" ${i === k ? 'aria-current="page"' : ""}>${p[1]}</a>`).join("")}<a href="${E(other())}">${SHEET ? "시연 보기" : "시트 보기"}</a>${mode() ? `<a href="${E(mode()[0])}">${mode()[1]}</a>` : ""}<button id="fs">전체화면</button></nav></div>`;
    const fs = () => { try { const d = document; const r = d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen(); r && r.catch && r.catch(() => { }) } catch (e) { } };
    $("fs").onclick = fs;
    addEventListener("keydown", e => { if (e.key === "f" || e.key === "F") fs(); if ("123".includes(e.key) && e.key.length === 1) location.href = PAGES[e.key - 1][0] + location.search });
  }
  function clock() {
    const n = new Date(), ds = n.getFullYear() + "." + p2(n.getMonth() + 1) + "." + p2(n.getDate());
    const at = () => { const g = new Date(got); return fmt(g.getHours() * H + g.getMinutes() * 60 + g.getSeconds()) };
    if (SHEET) {
      $("clk").textContent = fmt(REPLAY && snap ? snap.time : secs());
      if (REPLAY && snap) $("day").innerHTML = `${sample ? "저장된 샘플" : "구글 시트"} · ${E(snap.day.replace(/-/g, "."))} 기록 재생<br>${sample ? "시트 연결 안 됨" : err ? "연결 끊김 · 마지막 " + at() : "입력 사이 값은 추정"}`;
      else $("day").innerHTML = snap ? `구글 시트 · ${E(snap.day.replace(/-/g, "."))} 기록<br>${err ? "연결 끊김 · 마지막 " : "갱신 "}${at()}` : err ? "구글 시트 연결 안 됨" : "구글 시트 읽는 중";
      if (!snap && err) msg(err, 1); else if (!snap) msg("구글 시트를 읽고 있습니다");
    } else if (C.dataUrl) {
      $("clk").textContent = fmt(secs());
      $("day").innerHTML = E(C.plant) + "<br>" + (err ? `연결 끊김 · 마지막 수신 ${got ? fmt(new Date(got).getHours() * H + new Date(got).getMinutes() * 60 + new Date(got).getSeconds()) : "없음"}` : ds);
    } else {
      $("clk").textContent = fmt(vt());
      $("day").innerHTML = E(C.plant) + " · " + ds + "<br>시연용 가상 데이터" + (speed > 1 ? " · " + speed + "배속" : "");
    }
  }
  async function poll() {
    try {
      if (SHEET) {
        try { raw = await window.GS.load(C.sheetId); sample = false; err = "" }
        catch (e) { if (!C.sampleFile || (raw && !sample)) throw e; if (!raw) { raw = await (await fetch(C.sampleFile)).json(); sample = true } }
        got = Date.now(); tick = 0; setTimeout(poll, C.sheetPollSeconds * 1000); return }
      const r = await fetch(C.dataUrl + (C.dataUrl.includes("?") ? "&" : "?") + "_=" + Date.now(), { cache: "no-store" });
      if (!r.ok) throw Error(r.status);
      snap = await r.json(); got = Date.now(); err = "";
    } catch (e) { err = e instanceof TypeError ? "구글 시트를 읽지 못했습니다. 시트의 링크 공유를 확인하세요" : e.message; console.error("데이터 수신 실패:", e) }
    setTimeout(poll, (SHEET ? C.sheetPollSeconds : C.pollSeconds) * 1000);
  }
  function run(k, render, anim) {
    if (k !== null) head(k);
    const step = () => {
      if (!LIVE) { const n = new Date(); snap = window.SIM.snapshot(vt(), n.getFullYear() * 1e4 + (n.getMonth() + 1) * 100 + n.getDate()); got = Date.now() }
      if (SHEET && raw) { const k = REPLAY ? rt() : 1; if (k !== tick) { tick = k; try { snap = window.GS.build(raw, REPLAY ? k : undefined) } catch (e) { snap = null; err = e.message } } }
      clock(); if (snap) try { render(snap); if (snap.issues && snap.issues.length) msg(`시트 확인 필요: ${snap.issues[0]}${snap.issues.length > 1 ? ` 외 ${snap.issues.length - 1}건` : ""}`, 1) } catch (e) { console.error("화면 그리기 오류:", e) }
    };
    if (LIVE) poll();
    step(); setInterval(step, 250);
    if (anim) { const f = ts => { if (snap) anim(snap, (Date.now() - got) / 1000 * speed, ts / 1000); requestAnimationFrame(f) }; requestAnimationFrame(f) }
  }
  const msg = (t, a) => { const m = $("msg"); if (m.textContent !== t) m.textContent = t; m.className = a ? "alert" : "" };
  const set = (id, h) => { const e = $(id); if (!e || e._h === h) return; const o = e._h && e.querySelectorAll("b,.q"), t = o && [...o].map(x => x.textContent); e._h = h; e.innerHTML = h;
    // 값이 바뀐 숫자는 잠깐 밝게 표시
    if (t) { const n = e.querySelectorAll("b,.q"); if (n.length === t.length && !/^(al|log|tg|mt|sm)$/.test(id)) n.forEach((x, i) => { if (x.textContent !== t[i] && /\d/.test(t[i])) x.classList.add("up") }) } };
  return { SHEET, other, mode, run, msg, set, E, N, $, col, PAGES };
})();
