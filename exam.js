/* Exam mode for Accounting Drill Pads
   Load after a drill's main <script>, sim.js and adapt.js:
     <script src="exam.js"></script>
   Adds an "Exam" button to the mode menu. An exam is a fixed set of questions spread
   evenly across the drill's topics (plus optional simulations at the end), with an
   optional countdown. No hints, no "Show answer" and no feedback until the end, then a
   score report by topic and a review of every question. Misses go to the drill's
   missed list like any other miss. It wraps the drill's own next() and record(), so
   the drill code itself doesn't change. Works on any drill that has GEN and TOPICS
   (the six CPA drills and the tax drill). */
(function () {
  if (typeof GEN === "undefined" || typeof TOPICS === "undefined" || typeof next !== "function" ||
      typeof record !== "function" || typeof S === "undefined" || typeof card === "undefined") return;

  const PAGE = (location.pathname.split("/").pop() || "index.html").replace(".html", "") || "index";
  const HKEY = "exam:" + PAGE;
  const LENGTHS = [10, 20, 30];
  const SEC_PER_Q = 90, SEC_PER_SIM = 420;
  const TBS = ["sim", "res", "drs"].filter(k => GEN[k] && GEN[k].length);   // task-based simulation types this drill has
  const hasSims = TBS.length > 0;
  const shuf = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const clock = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = String(s % 60).padStart(2, "0"); return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`; };
  const mins = s => `${Math.round(s / 60)} min`;
  const R = Math.round;
  const topicName = t => TOPICS[t] || (t === "sim" ? "Simulation" : t);
  const hist = {
    get() { try { const h = JSON.parse(localStorage.getItem(HKEY) || "[]"); return Array.isArray(h) ? h : []; } catch (e) { return []; } },
    add(r) { try { const h = this.get(); h.push(r); localStorage.setItem(HKEY, JSON.stringify(h.slice(-20))); } catch (e) {} }
  };

  /* Full mock CPA exam: the real structure for each section (AICPA blueprint as of 2026):
     testlets 1-2 multiple choice, testlets 3-5 task-based simulations, 4 hours,
     optional 15-minute standardized break after testlet 3 that doesn't use exam time. */
  const MOCKS = {
    risk: { sec: "AUD", mcq: [39, 39], tbs: [2, 3, 2], w: 0.5 },
    cl: { sec: "FAR", mcq: [25, 25], tbs: [2, 3, 2], w: 0.5 },
    bonds: { sec: "FAR", mcq: [25, 25], tbs: [2, 3, 2], w: 0.5 },
    ind: { sec: "REG", mcq: [36, 36], tbs: [2, 3, 3], w: 0.5 },
    man: { sec: "BAR", mcq: [25, 25], tbs: [2, 3, 2], w: 0.5 },
    itgc: { sec: "ISC", mcq: [41, 41], tbs: [1, 3, 2], w: 0.6 },
    ent: { sec: "TCP", mcq: [34, 34], tbs: [2, 3, 2], w: 0.5 }
  };
  const MOCK = TBS.length ? MOCKS[Object.keys(TOPICS)[0]] || null : null;
  const MKEY = HKEY + ":mock", MOCK_SECS = 4 * 3600, BREAK_SECS = 900;
  const mockSaved = {
    get() { try { const m = JSON.parse(localStorage.getItem(MKEY)); return m && Array.isArray(m.plan) ? m : null; } catch (e) { return null; } },
    set(m) { try { localStorage.setItem(MKEY, JSON.stringify(m)); } catch (e) {} },
    clear() { try { localStorage.removeItem(MKEY); } catch (e) {} }
  };

  let E = null;                       // the exam in progress
  let cfg = { n: 20, sims: hasSims ? 1 : 0, timed: true, type: "custom" };
  try { const p = JSON.parse(localStorage.getItem(HKEY + ":opts")); if (p && LENGTHS.includes(p.n)) cfg = Object.assign(cfg, p, { sims: hasSims ? Math.min(+p.sims || 0, 3) : 0 }); } catch (e) {}
  if (!MOCK) cfg.type = "custom";

  /* ---------- styles (theme tokens, so it follows the drill and the classic skin) ---------- */
  const css = document.createElement("style");
  css.textContent = `
.ex-bar{position:sticky;top:env(safe-area-inset-top,0px);z-index:20;display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;padding:10px 14px;border:1px solid var(--line);border-radius:10px;background:var(--card);font:600 .85rem var(--mono,monospace);color:var(--ink)}
.ex-bar .ex-t{font-variant-numeric:tabular-nums}
.ex-bar .ex-t.low{color:var(--bad)}
.ex-bar .ex-prog{flex:1;min-width:80px;height:6px;border-radius:3px;background:var(--rule);overflow:hidden}
.ex-bar .ex-prog i{display:block;height:100%;background:var(--accent)}
.ex-bar button{font:600 .78rem var(--mono,monospace);color:var(--muted);background:transparent;border:1px dashed var(--line);border-radius:6px;padding:4px 9px;cursor:pointer}
.ex-bar button.armed{color:var(--bad);border-color:var(--bad)}
.exam-on .stats,.exam-on .adapt-toast{visibility:hidden}
.exam-on details,.exam-on #missDet{display:none!important}
.exam-on .modes{opacity:.45}
.ex-set{display:flex;flex-direction:column;gap:14px;margin-top:6px}
.ex-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}
.ex-row>b{min-width:110px;font-size:.95rem}
.ex-chips{display:flex;flex-wrap:wrap;gap:6px}
.ex-chips button{font:600 .9rem var(--body,system-ui);padding:7px 14px;border-radius:8px;border:1px solid var(--line);background:var(--card);color:var(--ink);cursor:pointer}
.ex-chips button[aria-pressed="true"]{background:var(--accent);border-color:var(--accent);color:var(--card)}
.ex-sum{font-size:.95rem;color:var(--muted);margin:0}
.ex-rules{margin:0;padding-left:20px;font-size:.92rem;display:flex;flex-direction:column;gap:3px}
.ex-score{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 18px;margin:6px 0 4px}
.ex-score .big{font:800 2.4rem/1 var(--display,system-ui);font-variant-numeric:tabular-nums}
.ex-score span{color:var(--muted);font-size:.95rem}
.ex-tbl{width:100%;border-collapse:collapse;font-size:.92rem;min-width:360px;margin-top:6px}
.ex-tbl th{text-align:left;font:600 .7rem var(--mono,monospace);text-transform:uppercase;letter-spacing:.06em;color:var(--muted);padding:5px 6px;border-bottom:1px solid var(--line)}
.ex-tbl td{padding:7px 6px;border-bottom:1px solid var(--rule);vertical-align:middle}
.ex-tbl td.n{font-family:var(--mono,monospace);text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;width:70px}
.ex-tbl .bar{height:8px;border-radius:4px;background:var(--rule);overflow:hidden;min-width:70px}
.ex-tbl .bar i{display:block;height:100%;background:var(--good)}
.ex-tbl tr.weak .bar i{background:var(--bad)}
.ex-tbl .tag{font:600 .66rem var(--mono,monospace);text-transform:uppercase;letter-spacing:.05em;color:var(--bad);margin-left:6px}
.ex-hist{font-size:.9rem;margin:0;padding-left:20px;color:var(--muted);font-variant-numeric:tabular-nums}
.ex-rev{margin-top:14px}
.ex-rev summary{cursor:pointer;font-weight:700}
.ex-rev .miss{margin-top:10px}
.ex-rev .res{font:700 .78rem var(--mono,monospace)}
.ex-rev .res.ok{color:var(--good)}.ex-rev .res.no{color:var(--bad)}.ex-rev .res.skip{color:var(--muted)}
.ex-struct{width:100%;border-collapse:collapse;font-size:.92rem;min-width:300px}
.ex-struct td{padding:6px;border-bottom:1px solid var(--rule)}
.ex-struct td.n{font-family:var(--mono,monospace);text-align:right;font-variant-numeric:tabular-nums}
.ex-resume{border:1px solid var(--accent);border-radius:10px;padding:12px 14px;background:var(--accent-soft)}
.ex-gate .big{font:800 1.6rem/1.2 var(--display,system-ui);margin:4px 0 8px}
.modes button.examb::after{content:"NEW";font:700 .58rem var(--mono,monospace);margin-left:6px;padding:1px 4px;border-radius:4px;background:var(--accent-soft,rgba(0,0,0,.08));color:var(--accent);vertical-align:2px}
.modes button.examb[aria-pressed="true"]::after{background:rgba(255,255,255,.25);color:inherit}`;
  document.head.appendChild(css);

  /* ---------- mode button ---------- */
  const modes = document.querySelector(".modes");
  if (!modes) return;
  const btn = document.createElement("button");
  btn.type = "button"; btn.dataset.mode = "exam"; btn.className = "examb"; btn.textContent = "Exam";
  btn.setAttribute("aria-pressed", "false"); btn.title = "Timed practice exam with a score report by topic";
  btn.onclick = () => {
    if (typeof redoQ !== "undefined") redoQ = null;
    if (typeof updRedoBtn === "function") updRedoBtn();
    modes.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === btn));
    setup();
  };
  modes.appendChild(btn);

  /* ---------- setup screen ---------- */
  const limitFor = (n, sims) => n * SEC_PER_Q + sims * SEC_PER_SIM;
  function setup() {
    done = true;
    const h = hist.get().slice(-5).reverse();
    const chips = (name, vals, curV, label) => `<div class="ex-chips" role="group" aria-label="${name}">${vals.map(v => `<button type="button" data-${name}="${v}" aria-pressed="${v === curV}">${label(v)}</button>`).join("")}</div>`;
    if (cfg.type === "mock" && MOCK) return setupMock(chips);
    card.innerHTML = `<div class="eyebrow"><span class="topic">Exam mode</span><span>Practice exam</span></div>
      <div class="prompt">Test yourself the way the real exam does: a set of questions across every topic, no hints and no feedback until you finish.</div>
      <div class="ex-set">
        ${MOCK ? `<div class="ex-row"><b>Exam</b>${chips("type", ["custom", "mock"], cfg.type, v => v === "mock" ? `Full ${MOCK.sec} mock exam` : "Custom")}</div>` : ""}
        <div class="ex-row"><b>Questions</b>${chips("n", LENGTHS, cfg.n, v => v)}</div>
        ${hasSims ? `<div class="ex-row"><b>Simulations</b>${chips("sims", [0, 1, 2, 3], cfg.sims, v => v ? v : "None")}</div>` : ""}
        <div class="ex-row"><b>Timer</b>${chips("timed", ["on", "off"], cfg.timed ? "on" : "off", v => v === "on" ? "Timed" : "Untimed")}</div>
        <p class="ex-sum" id="exSum"></p>
        <ul class="ex-rules">
          <li>Questions are spread evenly across ${Object.keys(GEN).length} topics${hasSims ? "; simulations (task-based, research and document review) come last, like the real exam" : ""}.</li>
          <li>Your answer locks when you submit it, and the next question appears.</li>
          <li>Score, streak, hints and the reference sheet are hidden until you finish.</li>
          <li>Every miss is added to your missed list so you can redo it afterward.</li>
        </ul>
        ${histHTML(h)}
      </div>
      <div class="actions"><span class="spacer"></span><button class="btn primary" id="exStart" type="button">Start exam →</button></div>`;
    const sum = () => {
      const total = cfg.n + cfg.sims;
      document.getElementById("exSum").textContent = `${total} question${total === 1 ? "" : "s"}${cfg.sims ? ` (${cfg.n} + ${cfg.sims} simulation${cfg.sims > 1 ? "s" : ""})` : ""} · ${cfg.timed ? `time limit ${mins(limitFor(cfg.n, cfg.sims))}` : "no time limit"}`;
    };
    wireChips(sum);
    sum();
    document.getElementById("exStart").onclick = start;
  }
  const histHTML = h => h.length ? `<div><b style="font-size:.95rem">Your recent exams</b><ul class="ex-hist">${h.map(r => `<li>${r.d}${r.mock ? ` · full ${r.mock} mock` : ""}: ${r.right}/${r.total} (${r.pct}%)${r.wpct != null ? ` · weighted ${r.wpct}%` : ""} · ${clock(r.secs)}</li>`).join("")}</ul></div>` : "";
  function wireChips(sum) {
    card.querySelectorAll(".ex-chips button").forEach(b => b.onclick = () => {
      const k = Object.keys(b.dataset)[0], v = b.dataset[k];
      cfg[k] = k === "timed" ? v === "on" : k === "type" ? v : +v;
      b.parentElement.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b));
      try { localStorage.setItem(HKEY + ":opts", JSON.stringify(cfg)); } catch (e) {}
      if (k === "type") return setup();
      if (sum) sum();
    });
  }
  function setupMock(chips) {
    const M = MOCK, saved = mockSaved.get(), h = hist.get().slice(-5).reverse();
    const nm = M.mcq.reduce((a, b) => a + b, 0), nt = M.tbs.reduce((a, b) => a + b, 0);
    const rows = [...M.mcq.map((n, i) => [`Testlet ${i + 1}`, `${n} multiple-choice questions`]), ...M.tbs.map((n, i) => [`Testlet ${i + 3}`, `${n} simulation${n > 1 ? "s" : ""}`])];
    const kinds = [GEN.sim && "task-based simulations", GEN.res && "research", GEN.drs && "document review"].filter(Boolean);
    const savedAt = saved ? `Testlet ${saved.tl + 1}, question ${saved.i + 1} of ${saved.plan.length}, ${clock(saved.remaining)} left` : "";
    card.innerHTML = `<div class="eyebrow"><span class="topic">Exam mode</span><span>Full ${M.sec} mock exam</span></div>
      <div class="prompt">A full-length practice ${M.sec} exam with the real exam's structure: ${nm} multiple-choice questions and ${nt} simulations in five testlets, with 4 hours on the clock.</div>
      <div class="ex-set">
        <div class="ex-row"><b>Exam</b>${chips("type", ["custom", "mock"], "mock", v => v === "mock" ? `Full ${M.sec} mock exam` : "Custom")}</div>
        ${saved ? `<div class="ex-resume"><b>You have a mock exam in progress.</b><br><span class="note">${savedAt}. The clock was paused when you left.</span></div>` : ""}
        <div class="tw"><table class="ex-struct"><tbody>${rows.map(r => `<tr><td>${r[0]}</td><td class="n">${r[1]}</td></tr>`).join("")}<tr><td>Time</td><td class="n">4 hours</td></tr></tbody></table></div>
        <ul class="ex-rules">
          <li>Simulations are a mix of ${kinds.join(", ").replace(/, ([^,]*)$/, " and $1")}.</li>
          <li>Once you finish a testlet you can't go back to it, like the real exam.</li>
          <li>After testlet 3 you can take a 15-minute break that doesn't count against your 4 hours.</li>
          <li>Your progress saves as you go. If you close the page, come back here to resume; the clock pauses while you're away.</li>
          <li>Your report shows multiple-choice and simulation scores, a weighted score (${R(M.w * 100)}/${R((1 - M.w) * 100)}, like the real exam), and results by testlet and topic.</li>
        </ul>
        ${histHTML(h)}
      </div>
      <div class="actions">${saved ? `<button class="btn" id="exDiscard" type="button">Discard saved exam</button>` : ""}<span class="spacer"></span>
        ${saved ? `<button class="btn primary" id="exResume" type="button">Resume exam →</button>` : `<button class="btn primary" id="exStart" type="button">Start full exam →</button>`}</div>`;
    wireChips(null);
    const g = id => document.getElementById(id);
    if (g("exStart")) g("exStart").onclick = startMock;
    if (g("exResume")) g("exResume").onclick = () => startMock(saved);
    if (g("exDiscard")) {
      const d = g("exDiscard"); let armed = false;
      d.onclick = () => { if (!armed) { armed = true; d.textContent = "Click again to discard"; return; } mockSaved.clear(); setup(); };
    }
  }

  /* ---------- running the exam ---------- */
  let bar = null, tick = null;
  function plan(n, sims) {
    const topics = Object.keys(GEN);   // simulations are not enumerable, so they're left out here
    let out = [];
    while (out.length < n) out = out.concat(shuf(topics));
    const order = shuf(TBS);
    return shuf(out.slice(0, n)).concat(Array.from({ length: sims }, (_, k) => order[k % order.length]));
  }
  function mockPlan() {
    const M = MOCK, topics = Object.keys(GEN);
    const nm = M.mcq.reduce((a, b) => a + b, 0), nt = M.tbs.reduce((a, b) => a + b, 0);
    let mc = [];
    while (mc.length < nm) mc = mc.concat(shuf(topics));
    mc = shuf(mc.slice(0, nm));
    let tb = [];
    if (GEN.res) tb.push("res");
    if (GEN.drs) tb.push("drs"); if (GEN.drs && nt >= 7) tb.push("drs");
    const fill = GEN.sim ? "sim" : "drs";
    while (tb.length < nt) tb.push(fill);
    tb = shuf(tb.slice(0, nt));
    const sizes = [...M.mcq, ...M.tbs], bounds = [];
    let k = 0; sizes.forEach(n => { bounds.push(k); k += n; });
    return { plan: mc.concat(tb), bounds };
  }
  const testletOf = i => { let t = 0; E.bounds.forEach((b, k) => { if (i >= b) t = k; }); return t; };
  function startMock(saved) {
    const now = Date.now();
    if (saved && saved.plan) {
      E = { on: true, mock: MOCK.sec, plan: saved.plan, bounds: saved.bounds, i: saved.i, res: saved.res || [], tl: saved.tl, brkUsed: saved.brkUsed,
        t0: now - (saved.elapsed || 0) * 1000, limit: MOCK_SECS, end: now + saved.remaining * 1000, prevMode: saved.prevMode || S.mode, busy: false };
    } else {
      const p = mockPlan();
      E = { on: true, mock: MOCK.sec, plan: p.plan, bounds: p.bounds, i: 0, res: [], tl: 0, brkUsed: false, t0: now, limit: MOCK_SECS, end: now + MOCK_SECS * 1000, prevMode: S.mode, busy: false };
    }
    begin();
  }
  function saveMock() {
    if (!E || !E.mock) return;
    const paused = E.pauseAt ? Math.min(Date.now() - E.pauseAt, BREAK_SECS * 1000) : 0;
    mockSaved.set({ plan: E.plan, bounds: E.bounds, i: E.i, res: E.res, tl: E.tl, brkUsed: E.brkUsed, prevMode: E.prevMode,
      remaining: Math.max(1, (E.end + paused - Date.now()) / 1000), elapsed: (Date.now() - E.t0) / 1000 });
  }
  function gate(t) {
    // between testlets: you can't go back once you continue
    done = true; card.style.visibility = "";
    const sizes = [...MOCK.mcq, ...MOCK.tbs], n = sizes[t], isT = t >= MOCK.mcq.length;
    const canBreak = t === 3 && !E.brkUsed;
    card.innerHTML = `<div class="eyebrow"><span class="topic">Full ${MOCK.sec} mock exam</span><span>Testlet ${t} of 5 complete</span></div>
      <div class="ex-gate"><div class="big">Up next: Testlet ${t + 1}</div>
      <p class="prompt" style="margin:0 0 6px">${n} ${isT ? `simulation${n > 1 ? "s" : ""}` : "multiple-choice questions"}. Once you continue, you can't return to testlet ${t}.</p>
      ${canBreak ? `<p class="note" style="margin:0">You've reached the standardized break. Take up to 15 minutes; it doesn't count against your exam time.</p>` : ""}</div>
      <div class="actions"><span class="spacer"></span>${canBreak ? `<button class="btn" id="exBreak" type="button">Take the 15-minute break</button>` : ""}<button class="btn primary" id="exCont" type="button">${canBreak ? "Skip the break and continue" : "Continue"} →</button></div>`;
    document.getElementById("exCont").onclick = () => { if (canBreak) E.brkUsed = true; E.tl = t; saveMock(); next(); };
    if (canBreak) document.getElementById("exBreak").onclick = () => takeBreak(t);
    paintBar(); saveMock();
  }
  function takeBreak(t) {
    E.brkUsed = true; E.pauseAt = Date.now(); saveMock();
    card.innerHTML = `<div class="eyebrow"><span class="topic">Full ${MOCK.sec} mock exam</span><span>Standardized break</span></div>
      <div class="ex-gate"><div class="big">On break</div><p class="prompt" style="margin:0">The exam clock is paused for up to 15 minutes. After that, break time comes out of your remaining exam time.</p></div>
      <div class="actions"><span class="spacer"></span><button class="btn primary" id="exCont" type="button">End break and start testlet ${t + 1} →</button></div>`;
    document.getElementById("exCont").onclick = () => {
      E.end += Math.min(Date.now() - E.pauseAt, BREAK_SECS * 1000); E.pauseAt = 0; E.tl = t; saveMock(); next();
    };
    paintBar();
  }
  function lockUI(on) {
    document.body.classList.toggle("exam-on", on);
    modes.querySelectorAll("button").forEach(b => b.disabled = on);
    const lvl = document.getElementById("adaptMode"); if (lvl) lvl.disabled = on;
    window.onbeforeunload = on && !(E && E.mock) ? () => "Leave the exam? Your progress will be lost." : null;
  }
  function start() {
    const limit = cfg.timed ? limitFor(cfg.n, cfg.sims) : 0;
    E = { on: true, plan: plan(cfg.n, cfg.sims), i: 0, res: [], t0: Date.now(), limit, end: limit ? Date.now() + limit * 1000 : 0, prevMode: S.mode, busy: false };
    begin();
  }
  function begin() {
    if (typeof redoQ !== "undefined") redoQ = null;
    lockUI(true);
    bar = document.createElement("div");
    bar.className = "ex-bar"; bar.setAttribute("role", "status");
    card.parentNode.insertBefore(bar, card);
    tick = setInterval(paintBar, 1000);
    next();
  }
  function paintBar() {
    if (!E || !E.on || !bar) return;
    const total = E.plan.length, shown = Math.min(E.i + 1, total);
    const paused = E.pauseAt ? Math.min(Date.now() - E.pauseAt, BREAK_SECS * 1000) : 0;
    const left = E.end ? (E.end + paused - Date.now()) / 1000 : 0;
    if (E.end && left <= 0) return finish("time");
    const kind = (E.mock ? `Testlet ${Math.min(testletOf(E.i), 4) + 1} of 5 · ` : "") + (TBS.includes(E.plan[E.i]) ? "Simulation" : "Question");
    const armed = Date.now() < (E.armUntil || 0);
    bar.innerHTML = `<span>${kind} ${shown} of ${total}</span><span class="ex-prog" aria-hidden="true"><i style="width:${(E.i / total) * 100}%"></i></span>
      <span class="ex-t${E.end && left < 120 ? " low" : ""}">${E.pauseAt && paused < BREAK_SECS * 1000 ? `Break: ${clock(BREAK_SECS - paused / 1000)} left · exam clock paused` : E.end ? `${clock(left)} left` : `${clock((Date.now() - E.t0) / 1000)} elapsed`}</span>
      <button type="button" id="exEnd" class="${armed ? "armed" : ""}">${armed ? "Click again to end" : "End exam"}</button>`;
    bar.querySelector("#exEnd").onclick = () => {
      if (Date.now() < (E.armUntil || 0)) return finish("ended");
      E.armUntil = Date.now() + 4000; paintBar();
    };
  }
  function strip() {
    // no hints, no peeking
    ["show", "showAns", "hint"].forEach(id => { const b = card.querySelector("#" + id); if (b) b.hidden = true; });
    card.querySelectorAll("button").forEach(b => { const t = b.textContent.trim(); if (/^(Hint|Show answer|Show answers)$/i.test(t)) b.hidden = true; });
    card.querySelectorAll(".hint").forEach(h => h.hidden = true);
    const go = card.querySelector("#go");
    if (go && /^Check/.test(go.textContent)) go.textContent = E.i + 1 === E.plan.length ? "Submit and finish" : "Submit answer";
  }

  const innerNext = next;
  next = function () {
    if (!E || !E.on) return innerNext.apply(this, arguments);
    if (E.i >= E.plan.length) return finish("done");
    if (E.mock && testletOf(E.i) > E.tl) return gate(testletOf(E.i));
    E.busy = false;
    if (typeof redoQ !== "undefined") redoQ = null;
    S.mode = E.plan[E.i];
    innerNext.apply(this, arguments);
    card.style.visibility = "";
    strip(); paintBar();
    card.scrollIntoView({ block: "nearest" });
  };

  const innerRecord = record;
  record = function (ok) {
    const r = innerRecord.apply(this, arguments);
    if (E && E.on && !E.busy && typeof cur !== "undefined" && cur && !cur._mid) {
      E.busy = true;
      E.res.push({ topic: cur.topic, ok: !!ok, q: JSON.parse(JSON.stringify(cur)) });
      E.i++;
      if (E.mock) saveMock();
      card.style.visibility = "hidden";          // keep the right/wrong styling out of sight
      setTimeout(() => { if (E && E.on) next(); }, 0);
    }
    return r;
  };

  /* ---------- results ---------- */
  function finish(why) {
    if (!E || !E.on) return;
    E.on = false;
    clearInterval(tick); tick = null;
    if (bar) { bar.remove(); bar = null; }
    card.style.visibility = "";
    for (let k = E.i; k < E.plan.length; k++) E.res.push({ topic: E.plan[k], ok: false, skip: true });
    if (E.mock) mockSaved.clear();
    S.mode = E.prevMode;
    if (typeof persist === "function") persist();
    lockUI(false);
    done = true;

    const total = E.res.length, right = E.res.filter(x => x.ok).length, skipped = E.res.filter(x => x.skip).length;
    const pct = total ? Math.round((right / total) * 100) : 0;
    const secs = Math.min((Date.now() - E.t0) / 1000, E.limit || Infinity);
    let mockHTML = "", wpct = null;
    if (E.mock) {
      const nm = MOCK.mcq.reduce((a, b) => a + b, 0);
      const part = (a, b) => { const xs = E.res.slice(a, b); const r = xs.filter(x => x.ok).length; return { r, n: xs.length, p: xs.length ? r / xs.length : 0 }; };
      const mc = part(0, nm), tb = part(nm, E.res.length);
      wpct = Math.round((MOCK.w * mc.p + (1 - MOCK.w) * tb.p) * 100);
      const tls = E.bounds.map((b, k) => ({ k, ...part(b, E.bounds[k + 1] || E.res.length) }));
      mockHTML = `<div class="tw"><table class="ex-tbl"><thead><tr><th>Part</th><th style="text-align:right">Correct</th><th style="text-align:right">%</th><th></th></tr></thead><tbody>
        <tr><td><b>Multiple choice</b> (${R(MOCK.w * 100)}% of score)</td><td class="n">${mc.r}/${mc.n}</td><td class="n">${R(mc.p * 100)}%</td><td><div class="bar"><i style="width:${mc.p * 100}%"></i></div></td></tr>
        <tr><td><b>Simulations</b> (${R((1 - MOCK.w) * 100)}% of score)</td><td class="n">${tb.r}/${tb.n}</td><td class="n">${R(tb.p * 100)}%</td><td><div class="bar"><i style="width:${tb.p * 100}%"></i></div></td></tr>
        ${tls.map(t => `<tr><td>Testlet ${t.k + 1}</td><td class="n">${t.r}/${t.n}</td><td class="n">${R(t.p * 100)}%</td><td><div class="bar"><i style="width:${t.p * 100}%"></i></div></td></tr>`).join("")}
      </tbody></table></div>
      <p class="note" style="margin:6px 0 0">The real exam reports a scaled score from 0 to 99, with 75 needed to pass, and weights questions by difficulty. A percentage here isn't the same thing as that score; use it to track progress and find weak areas.</p>`;
    }
    hist.add({ d: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" }), right, total, pct, secs: Math.round(secs), mock: E.mock || undefined, wpct: wpct == null ? undefined : wpct });

    const by = {};
    E.res.forEach(x => { const t = by[x.topic] || (by[x.topic] = { right: 0, total: 0, seen: 0 }); t.total++; if (!x.skip) t.seen++; if (x.ok) t.right++; });
    const rows = Object.entries(by).map(([t, v]) => ({ t, ...v, p: v.right / v.total })).sort((a, b) => a.p - b.p || b.total - a.total);
    // weakest = lowest accuracy among topics you actually answered
    const tried = rows.filter(r => r.seen).map(r => ({ ...r, q: r.right / r.seen })).sort((a, b) => a.q - b.q || b.seen - a.seen);
    const weakest = tried.length > 1 && tried[0].q < 1 ? tried[0] : null;
    const misses = E.res.filter(x => !x.ok && !x.skip).length;

    const note = why === "time" ? "Time ran out." : why === "ended" ? "You ended the exam early." : "Exam complete.";
    const review = E.res.map((x, k) => ({ x, k })).sort((a, b) => (a.x.ok - b.x.ok) || a.k - b.k);
    card.innerHTML = `<div class="eyebrow"><span class="topic">Exam mode</span><span>${E.mock ? `Full ${E.mock} mock exam · ` : ""}Score report</span></div>
      <div class="ex-score"><span class="big">${wpct != null ? wpct : pct}%</span><span>${wpct != null ? "weighted · " : ""}${right} of ${total} correct · ${clock(secs)}${E.limit ? ` of ${E.mock ? "4 hours" : mins(E.limit)}` : ""}${skipped ? ` · ${skipped} unanswered` : ""}</span></div>
      <p class="note" style="margin:0">${note}${weakest ? ` Your weakest area this time: <b>${topicName(weakest.t)}</b>.` : pct === 100 ? " A perfect score. Try a longer exam or turn on the timer." : ""}</p>
      ${mockHTML}
      <div class="tw"><table class="ex-tbl"><thead><tr><th>Topic</th><th style="text-align:right">Correct</th><th style="text-align:right">%</th><th></th></tr></thead><tbody>
        ${rows.map(r => `<tr class="${weakest && r.t === weakest.t ? "weak" : ""}"><td>${topicName(r.t)}${weakest && r.t === weakest.t ? `<span class="tag">Weakest</span>` : ""}</td><td class="n">${r.right}/${r.total}</td><td class="n">${Math.round(r.p * 100)}%</td><td><div class="bar"><i style="width:${r.p * 100}%"></i></div></td></tr>`).join("")}
      </tbody></table></div>
      <div class="actions">
        ${weakest ? `<button class="btn primary" id="exWeak" type="button">Practice ${topicName(weakest.t)}</button>` : ""}
        ${misses ? `<button class="btn" id="exRedo" type="button">Redo my misses</button>` : ""}
        <span class="spacer"></span>
        <button class="btn" id="exAgain" type="button">Take another exam</button>
      </div>
      <details class="ex-rev"${misses && total <= 12 ? " open" : ""}><summary>Review all ${total} questions${misses ? ` (misses first)` : ""}</summary>
        ${review.map(({ x, k }) => `<div class="miss"><div class="when"><span class="res ${x.skip ? "skip" : x.ok ? "ok" : "no"}">${x.skip ? "— Unanswered" : x.ok ? "✓ Correct" : "✗ Missed"}</span> · Q${k + 1} · ${topicName(x.topic)}</div>
          ${x.q ? `<div class="mq">${x.q.q || x.q.t || ""}</div>${typeof answerHTML === "function" ? answerHTML(x.q) : `<div><b>Answer:</b> ${x.q.ans}</div>`}${x.q.w ? `<p>${x.q.w}</p>` : ""}` : `<p>Not reached before the exam ended.</p>`}</div>`).join("")}
      </details>`;

    const go = (id, fn) => { const b = document.getElementById(id); if (b) b.onclick = fn; };
    go("exWeak", () => { const b = modes.querySelector(`button[data-mode="${weakest.t}"]`); if (b) b.click(); else btn.click(); });
    go("exRedo", () => { const b = document.getElementById("redoBtn"); modes.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x.dataset.mode === S.mode)); if (b) { b.click(); } });
    go("exAgain", setup);
    E = null;
    card.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  // The home page's "Take a full practice CPA exam" links here with #mock
  if (MOCK && location.hash === "#mock") { cfg.type = "mock"; btn.click(); }
})();
