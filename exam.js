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
  const hasSims = !!(GEN.sim && GEN.sim.length);
  const shuf = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const clock = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const mins = s => `${Math.round(s / 60)} min`;
  const topicName = t => TOPICS[t] || (t === "sim" ? "Simulation" : t);
  const hist = {
    get() { try { const h = JSON.parse(localStorage.getItem(HKEY) || "[]"); return Array.isArray(h) ? h : []; } catch (e) { return []; } },
    add(r) { try { const h = this.get(); h.push(r); localStorage.setItem(HKEY, JSON.stringify(h.slice(-20))); } catch (e) {} }
  };

  let E = null;                       // the exam in progress
  let cfg = { n: 20, sims: hasSims ? 1 : 0, timed: true };
  try { const p = JSON.parse(localStorage.getItem(HKEY + ":opts")); if (p && LENGTHS.includes(p.n)) cfg = Object.assign(cfg, p, { sims: hasSims ? Math.min(+p.sims || 0, 3) : 0 }); } catch (e) {}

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
    card.innerHTML = `<div class="eyebrow"><span class="topic">Exam mode</span><span>Practice exam</span></div>
      <div class="prompt">Test yourself the way the real exam does: a set of questions across every topic, no hints and no feedback until you finish.</div>
      <div class="ex-set">
        <div class="ex-row"><b>Questions</b>${chips("n", LENGTHS, cfg.n, v => v)}</div>
        ${hasSims ? `<div class="ex-row"><b>Simulations</b>${chips("sims", [0, 1, 2, 3], cfg.sims, v => v ? v : "None")}</div>` : ""}
        <div class="ex-row"><b>Timer</b>${chips("timed", ["on", "off"], cfg.timed ? "on" : "off", v => v === "on" ? "Timed" : "Untimed")}</div>
        <p class="ex-sum" id="exSum"></p>
        <ul class="ex-rules">
          <li>Questions are spread evenly across ${Object.keys(GEN).length} topics${hasSims ? "; simulations come last, like the real exam" : ""}.</li>
          <li>Your answer locks when you submit it, and the next question appears.</li>
          <li>Score, streak, hints and the reference sheet are hidden until you finish.</li>
          <li>Every miss is added to your missed list so you can redo it afterward.</li>
        </ul>
        ${h.length ? `<div><b style="font-size:.95rem">Your recent exams</b><ul class="ex-hist">${h.map(r => `<li>${r.d}: ${r.right}/${r.total} (${r.pct}%) · ${clock(r.secs)}</li>`).join("")}</ul></div>` : ""}
      </div>
      <div class="actions"><span class="spacer"></span><button class="btn primary" id="exStart" type="button">Start exam →</button></div>`;
    const sum = () => {
      const total = cfg.n + cfg.sims;
      document.getElementById("exSum").textContent = `${total} question${total === 1 ? "" : "s"}${cfg.sims ? ` (${cfg.n} + ${cfg.sims} simulation${cfg.sims > 1 ? "s" : ""})` : ""} · ${cfg.timed ? `time limit ${mins(limitFor(cfg.n, cfg.sims))}` : "no time limit"}`;
    };
    card.querySelectorAll(".ex-chips button").forEach(b => b.onclick = () => {
      const k = Object.keys(b.dataset)[0], v = b.dataset[k];
      cfg[k] = k === "timed" ? v === "on" : +v;
      b.parentElement.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b));
      try { localStorage.setItem(HKEY + ":opts", JSON.stringify(cfg)); } catch (e) {}
      sum();
    });
    sum();
    document.getElementById("exStart").onclick = start;
  }

  /* ---------- running the exam ---------- */
  let bar = null, tick = null;
  function plan(n, sims) {
    const topics = Object.keys(GEN);   // simulations are not enumerable, so they're left out here
    let out = [];
    while (out.length < n) out = out.concat(shuf(topics));
    return shuf(out.slice(0, n)).concat(Array(sims).fill("sim"));
  }
  function lockUI(on) {
    document.body.classList.toggle("exam-on", on);
    modes.querySelectorAll("button").forEach(b => b.disabled = on);
    const lvl = document.getElementById("adaptMode"); if (lvl) lvl.disabled = on;
    window.onbeforeunload = on ? () => "Leave the exam? Your progress will be lost." : null;
  }
  function start() {
    const limit = cfg.timed ? limitFor(cfg.n, cfg.sims) : 0;
    E = { on: true, plan: plan(cfg.n, cfg.sims), i: 0, res: [], t0: Date.now(), limit, end: limit ? Date.now() + limit * 1000 : 0, prevMode: S.mode, busy: false };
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
    const left = E.end ? (E.end - Date.now()) / 1000 : 0;
    if (E.end && left <= 0) return finish("time");
    const kind = E.plan[E.i] === "sim" ? "Simulation" : "Question";
    const armed = Date.now() < (E.armUntil || 0);
    bar.innerHTML = `<span>${kind} ${shown} of ${total}</span><span class="ex-prog" aria-hidden="true"><i style="width:${(E.i / total) * 100}%"></i></span>
      <span class="ex-t${E.end && left < 120 ? " low" : ""}">${E.end ? `${clock(left)} left` : `${clock((Date.now() - E.t0) / 1000)} elapsed`}</span>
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
    S.mode = E.prevMode;
    if (typeof persist === "function") persist();
    lockUI(false);
    done = true;

    const total = E.res.length, right = E.res.filter(x => x.ok).length, skipped = E.res.filter(x => x.skip).length;
    const pct = total ? Math.round((right / total) * 100) : 0;
    const secs = Math.min((Date.now() - E.t0) / 1000, E.limit || Infinity);
    hist.add({ d: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" }), right, total, pct, secs: Math.round(secs) });

    const by = {};
    E.res.forEach(x => { const t = by[x.topic] || (by[x.topic] = { right: 0, total: 0, seen: 0 }); t.total++; if (!x.skip) t.seen++; if (x.ok) t.right++; });
    const rows = Object.entries(by).map(([t, v]) => ({ t, ...v, p: v.right / v.total })).sort((a, b) => a.p - b.p || b.total - a.total);
    // weakest = lowest accuracy among topics you actually answered
    const tried = rows.filter(r => r.seen).map(r => ({ ...r, q: r.right / r.seen })).sort((a, b) => a.q - b.q || b.seen - a.seen);
    const weakest = tried.length > 1 && tried[0].q < 1 ? tried[0] : null;
    const misses = E.res.filter(x => !x.ok && !x.skip).length;

    const note = why === "time" ? "Time ran out." : why === "ended" ? "You ended the exam early." : "Exam complete.";
    const review = E.res.map((x, k) => ({ x, k })).sort((a, b) => (a.x.ok - b.x.ok) || a.k - b.k);
    card.innerHTML = `<div class="eyebrow"><span class="topic">Exam mode</span><span>Score report</span></div>
      <div class="ex-score"><span class="big">${pct}%</span><span>${right} of ${total} correct · ${clock(secs)}${E.limit ? ` of ${mins(E.limit)}` : ""}${skipped ? ` · ${skipped} unanswered` : ""}</span></div>
      <p class="note" style="margin:0">${note}${weakest ? ` Your weakest area this time: <b>${topicName(weakest.t)}</b>.` : pct === 100 ? " A perfect score. Try a longer exam or turn on the timer." : ""}</p>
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
})();
