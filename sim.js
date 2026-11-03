/* Exam-style simulations for the Accounting Drill Pads CPA drills (AUD, FAR, REG, BAR, ISC, TCP).
   Load after a drill's main <script> (and before adapt.js in the classic version).
   Adds a "Simulations" mode: multi-part, randomized task-based problems with exhibits,
   graded part by part, with worked answers. It hooks into the drill's own engine
   (GEN, TOPICS, display, record, the missed list and redo), so the drill code doesn't change. */
(function () {
  if (typeof GEN === "undefined" || typeof TOPICS === "undefined" || typeof display !== "function" || typeof record !== "function") return;

  // ---------- helpers ----------
  const rnd = (lo, hi, step = 1) => lo + step * Math.floor(Math.random() * (Math.floor((hi - lo) / step + 1e-9) + 1));
  const pk = a => a[Math.floor(Math.random() * a.length)];
  const shuf = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const R = n => Math.round(n);
  const R2 = n => Math.round(n * 100) / 100;
  const fmt = (n, d = 0) => Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const usd = (n, d = 0) => (n < 0 ? "−" : "") + "$" + fmt(Math.abs(n), d);
  const acct = n => n < 0 ? `(${fmt(-n)})` : fmt(n);
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const CO = () => (typeof COS !== "undefined" ? pk(COS) : pk(["Harbor Lane Bikes", "Northgate Tutoring", "Pine Hollow Landscaping", "Summit Tech Repair", "Cobalt Coworking"]));
  const PEOPLE = ["Maria", "Devon", "Priya", "Luis", "Tanya", "Marcus", "Ellen", "Omar", "Grace", "Kevin", "Rosa", "Andre", "Nadia", "Caleb"];
  const MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const MS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  // Parts: num (typed amount), sel (dropdown), vr (amount + favorable/unfavorable)
  const num = (label, ans, o = {}) => ({ type: "num", label, ans, unit: o.unit ?? "$", dec: o.dec ?? 0, tol: o.tol ?? (o.unit === "%" || o.unit === "x" || o.unit === "yr" ? 0.02 : 1), why: o.why || "", signed: !!o.signed });
  const sel = (label, ans, opts, why = "") => ({ type: "sel", label, ans, opts: opts.includes(ans) ? opts : shuf([ans, ...opts]), why });
  const vr = (label, amt, why = "") => ({ type: "vr", label, ans: Math.abs(amt), fu: amt > 0 ? "U" : "F", unit: "$", dec: 0, tol: 2, why });
  const tbl = (head, rows, cls = "") => `<div class="tw"><table class="sim-t ${cls}">${head ? `<thead><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr></thead>` : ""}<tbody>${rows.map(r => `<tr${r._c ? ` class="${r._c}"` : ""}>${r.map(c => `<td${/^[−(\-$]?[\d$(][\d,.%$)]*[x%]?$|^\?$|^—$/.test(String(c).trim()) ? ' class="n"' : ""}>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  const tot = r => { r._c = "tot"; return r; };
  const shown = p => p.type === "sel" ? p.ans : p.type === "vr" ? `${usd(p.ans)} ${p.fu === "U" ? "unfavorable" : "favorable"}` : p.unit === "$" ? usd(p.ans, p.dec) : p.unit === "%" ? fmt(p.ans, p.dec) + "%" : p.unit === "x" ? fmt(p.ans, p.dec) : p.unit === "yr" ? fmt(p.ans, p.dec) + " years" : fmt(p.ans, p.dec);
  function sim(label, q, ex, parts, w) {
    return { kind: "sim", label, q, ex, parts, w, ans: `<ol class="sim-ans">${parts.map(p => `<li>${p.label}: <b>${shown(p)}</b></li>`).join("")}</ol>` };
  }

  // =====================================================================
  // AUD
  // =====================================================================
  function audMateriality() {
    const co = CO(), pti = rnd(1200000, 6000000, 10000), rev = R(pti * rnd(8, 15) / 10000) * 10000, ta = R(pti * rnd(5, 10) / 10000) * 10000;
    const mat = R(pti * 0.05), pmPct = pk([50, 60, 75]), pm = R(mat * pmPct / 100), triv = R(mat * 0.05);
    const acc = R(mat * pk([0.55, 0.7, 0.85, 1.15, 1.3, 1.45]) / 100) * 100;
    const a1 = R(acc * rnd(30, 45) / 10000) * 100, a2 = R(acc * rnd(20, 30) / 10000) * 100, a3 = acc - a1 - a2;
    const D = shuf([
      ["Revenue recorded for goods shipped after year-end (cutoff)", "Factual"], ["December wages earned but not accrued", "Factual"],
      ["Depreciation computed with the wrong useful life", "Factual"], ["Unrecorded December utility invoice", "Factual"],
      ["Allowance for doubtful accounts below the auditor's point estimate", "Judgmental"], ["Inventory obsolescence reserve below the auditor's estimate", "Judgmental"],
      ["Warranty accrual below the auditor's estimate", "Judgmental"]]);
    const corr = R(mat * rnd(25, 45) / 10000) * 100, small = Math.max(100, R(triv * rnd(30, 80) / 10000) * 100);
    const items = shuf([
      { d: D[0], a: a1, s: "Uncorrected", use: true }, { d: D[1], a: a2, s: "Uncorrected", use: true }, { d: D[2], a: a3, s: "Uncorrected", use: true },
      { d: D[3], a: corr, s: "Corrected by management", use: false, why: "corrected" }, { d: D[4], a: small, s: "Uncorrected", use: false, why: "trivial" }]);
    items.forEach((it, i) => it.n = i + 1);
    const inc = items.filter(i => i.use).map(i => `#${i.n} ${usd(i.a)}`).join(" + "), corrN = items.find(i => i.why === "corrected").n, trivN = items.find(i => i.why === "trivial").n;
    const material = acc >= mat;
    const OP = ["Unmodified opinion", "Qualified opinion", "Adverse opinion", "Disclaimer of opinion"];
    return sim("Materiality & misstatements",
      `You're the senior on the audit of <b>${co}</b>, a nonissuer. Use the exhibits to set materiality and evaluate the misstatements found during fieldwork. Every misstatement listed overstates pretax income. Treat any material misstatement as material but not pervasive.`,
      [{ t: "Draft financials", h: tbl(["Line item", "Amount"], [["Total revenue", usd(rev)], ["Pretax income", usd(pti)], ["Total assets", usd(ta)]]) },
       { t: "Firm policy", h: `<ul><li>Overall materiality: <b>5% of pretax income</b>.</li><li>Performance materiality: <b>${pmPct}%</b> of overall materiality.</li><li>Clearly trivial threshold: <b>5%</b> of overall materiality. Misstatements at or below it aren't accumulated.</li></ul>` },
       { t: "Misstatement summary", h: tbl(["#", "Description", "Type", "Overstates pretax income by", "Status"], items.map(i => [i.n, i.d[0], i.d[1], usd(i.a), i.s])) }],
      [num("Overall materiality", mat, { why: `5% × ${usd(pti)} = ${usd(mat)}.` }),
       num("Performance materiality", pm, { why: `${pmPct}% × ${usd(mat)} = ${usd(pm)}. Set below overall materiality so the total of undetected and uncorrected misstatements is unlikely to exceed it.` }),
       num("Clearly trivial threshold", triv, { why: `5% × ${usd(mat)} = ${usd(triv)}.` }),
       num("Total uncorrected misstatements to evaluate", acc, { why: `Add the accumulated items: ${inc} = ${usd(acc)}. Leave out #${corrN} (management corrected it) and #${trivN} (${usd(small)} is below the ${usd(triv)} clearly trivial threshold).` }),
       sel("Opinion if management won't correct them", material ? "Qualified opinion" : "Unmodified opinion", OP, material ? `${usd(acc)} is at or above overall materiality of ${usd(mat)}, and the case says it isn't pervasive, so the opinion is qualified.` : `${usd(acc)} is below overall materiality of ${usd(mat)}, so the statements aren't materially misstated and the opinion stays unmodified.`)],
      "Judgmental misstatements count too: they're the difference between management's estimate and the auditor's. Communicate all accumulated misstatements to management and ask for correction before evaluating the opinion.");
  }

  function udl(n, k) { // one-sided 95% upper limit (Clopper–Pearson), rounded up to 0.1%, as in the AICPA evaluation tables
    const cdf = p => { let s = 0, c = 1; for (let i = 0; i <= k; i++) { if (i > 0) c = c * (n - i + 1) / i; s += c * Math.pow(p, i) * Math.pow(1 - p, n - i); } return s; };
    let lo = 0, hi = 1; for (let t = 0; t < 60; t++) { const m = (lo + hi) / 2; cdf(m) > 0.05 ? lo = m : hi = m; }
    return Math.ceil(hi * 1000 - 1e-6) / 10;
  }
  function audSampling() {
    const co = CO(), sizes = [60, 80, 100, 120], n = pk(sizes), tdr = pk([5, 6, 7, 8, 9, 10]), k = rnd(0, 4);
    const [ctrl, pop] = pk([["An AP clerk matches each vendor invoice to an approved purchase order and a receiving report before payment, and initials the voucher.", "All paid vouchers for the year"],
      ["A supervisor approves every credit memo over $500 in the system before it posts.", "All credit memos over $500 for the year"],
      ["The payroll manager reviews and signs off on each new-hire setup against the signed offer letter.", "All new hires for the year"],
      ["Sales orders above a customer's credit limit are blocked until the credit manager approves them.", "All over-limit sales orders for the year"]]);
    const table = sizes.map(s => [s, ...[0, 1, 2, 3, 4].map(d => fmt(udl(s, d), 1) + "%")]);
    const u = udl(n, k), sdr = R2(k / n * 100), asr = R2(u - sdr), rely = u <= tdr;
    return sim("Attribute sampling",
      `${co}'s auditor is testing this control: <i>${ctrl}</i> The planned assessment of control risk is low. The auditor sets tolerable deviation rate at <b>${tdr}%</b>, accepts a <b>5%</b> risk of overreliance, and examines a random sample of <b>${n}</b> items, finding <b>${k}</b> deviation${k === 1 ? "" : "s"}.`,
      [{ t: "Evaluation table", h: `<p class="note">Upper deviation limit at a 5% risk of overreliance (binomial).</p>` + tbl(["Sample size", "0 deviations", "1", "2", "3", "4"], table) },
       { t: "Test results", h: tbl(["Item", "Result"], [["Population", pop], ["Sample size", String(n)], ["Deviations found", String(k)], ["Tolerable deviation rate", tdr + "%"], ["Risk of overreliance", "5%"]]) }],
      [num("Sample deviation rate", sdr, { unit: "%", dec: 2, tol: 0.06, why: `${k} ÷ ${n} = ${fmt(sdr, 2)}%.` }),
       num("Upper deviation limit", u, { unit: "%", dec: 1, tol: 0.06, why: `Read the row for a sample of ${n} and the column for ${k} deviation${k === 1 ? "" : "s"}: ${fmt(u, 1)}%.` }),
       num("Allowance for sampling risk", asr, { unit: "%", dec: 2, tol: 0.11, why: `Upper limit − sample rate = ${fmt(u, 1)}% − ${fmt(sdr, 2)}% = ${fmt(asr, 2)}%.` }),
       sel("Conclusion about the control", rely ? "Supports the planned reliance" : "Doesn't support the planned reliance", ["Supports the planned reliance", "Doesn't support the planned reliance"], rely ? `The upper limit (${fmt(u, 1)}%) is at or below the tolerable rate (${tdr}%).` : `The upper limit (${fmt(u, 1)}%) exceeds the tolerable rate (${tdr}%). Compare the upper limit, not the sample rate.`),
       sel("Effect on substantive procedures", rely ? "Perform them as planned" : "Increase them, because acceptable detection risk is now lower", ["Perform them as planned", "Increase them, because acceptable detection risk is now lower", "Reduce them, because control risk is lower", "Issue a qualified opinion instead"], rely ? "Control risk stays low as planned, so the substantive plan holds." : "Assessed control risk goes up, so acceptable detection risk goes down: more, better-timed or larger substantive tests.")],
      "Each deviation is also examined qualitatively: a deviation caused by fraud matters more than its rate suggests.");
  }

  function audBankRec() {
    const co = CO(), yr = 2026;
    const B = rnd(48000, 185000, 1), base = rnd(1040, 1960);
    const checks = [0, 1, 2, 3, 4, 5].map(i => ({ no: base + i, d: `Dec ${24 + i}`, amt: rnd(600, 9800, 1) }));
    const cleared = new Set(shuf([0, 1, 2, 3, 4, 5]).slice(0, 3));
    const errI = pk([...cleared]), ch = checks[errI];
    const a = String(ch.amt).split(""); const p = rnd(1, a.length - 2); [a[p], a[p + 1]] = [a[p + 1], a[p]];
    let recorded = +a.join(""); if (recorded === ch.amt) recorded = ch.amt + 90;
    const err = recorded - ch.amt; // positive: books recorded too much, add back
    const dep1 = rnd(3000, 16000, 1), dit = rnd(4000, 24000, 1);
    const svc = rnd(25, 95), nsf = rnd(350, 2900, 1), intr = rnd(30, 260);
    const oc = checks.filter((c, i) => !cleared.has(i)).reduce((t, c) => t + c.amt, 0);
    const adj = B + dit - oc, L = adj - intr + svc + nsf - err, netBook = adj - L;
    const OCP = ["Compare the check register with the checks that cleared on the December and cutoff bank statements, and investigate December checks that haven't cleared", "Recompute the bank's service charge", "Confirm the outstanding checks with the payees", "Vouch December deposits to remittance advices"];
    return sim("Bank reconciliation review",
      `Prepare the December 31, ${yr} proof of cash for ${co}'s operating account from the client's records and the bank statement. Then answer the review points.`,
      [{ t: "Cash ledger", h: tbl(["Item", "Amount"], [["Balance per general ledger, Dec 31", usd(L)], ["Deposit recorded Dec 30", usd(dep1)], ["Deposit recorded Dec 31", usd(dit)]]) },
       { t: "Check register", h: `<p class="note">Checks written December 24–29, as recorded in the cash disbursements journal.</p>` + tbl(["Check #", "Date", "Recorded amount"], checks.map((c, i) => [c.no, c.d, usd(i === errI ? recorded : c.amt)])) },
       { t: "Bank statement", h: `<p class="note">December activity after December 23. Ending balance <b>${usd(B)}</b>.</p>` + tbl(["Date", "Description", "Amount"], [
         ...[[30, "Deposit", usd(dep1)], ...checks.filter((c, i) => cleared.has(i)).map(c => [Math.min(31, +c.d.slice(4) + rnd(1, 3)), `Check #${c.no}`, `(${fmt(c.amt)})`])].sort((x, y) => x[0] - y[0]).map(r => [`Dec ${r[0]}`, r[1], r[2]]),
         ["Dec 31", "Returned item: customer check, NSF", `(${fmt(nsf)})`], ["Dec 31", "Service charge", `(${fmt(svc)})`], ["Dec 31", "Interest credited", fmt(intr)]]) }],
      [num("Deposits in transit", dit, { why: `The Dec 31 deposit (${usd(dit)}) is on the books but not on the bank statement.` }),
       num("Outstanding checks", oc, { why: `Checks not on the bank statement: ${checks.filter((c, i) => !cleared.has(i)).map(c => `#${c.no} ${usd(c.amt)}`).join(", ")} = ${usd(oc)}.` }),
       num("Correct cash balance, Dec 31", adj, { why: `Bank ${usd(B)} + deposits in transit ${usd(dit)} − outstanding checks ${usd(oc)} = ${usd(adj)}.` }),
       num("Net adjustment the client must book to cash", netBook, { signed: true, why: `Interest +${fmt(intr)}, service charge −${fmt(svc)}, NSF check −${fmt(nsf)}, and check #${ch.no} was recorded at ${usd(recorded)} but cleared at ${usd(ch.amt)}: ${err > 0 ? "+" : "−"}${fmt(Math.abs(err))}. Net ${netBook < 0 ? "−" : "+"}${usd(Math.abs(netBook))}, taking the ledger from ${usd(L)} to ${usd(adj)}. Enter a decrease as negative.` }),
       sel("Best procedure to test the outstanding-check list", OCP[0], OCP, "Checks dated before year-end that clear in January belong on the list. Ones that cleared in December don't. That catches both padding and omissions.")],
      "Book only the items the bank knew about first (interest, service charge, NSF) and client errors. Deposits in transit and outstanding checks are timing items and need no entry.");
  }

  const REPORT_OPTS = ["Unmodified", "Unmodified, with an emphasis-of-matter paragraph", "Unmodified, with a going concern section", "Qualified", "Adverse", "Disclaimer of opinion"];
  const REPORTS = [
    ["Inventory is overstated by a material amount that's confined to inventory and cost of sales. Management won't adjust.", "Qualified", "Material, not pervasive misstatement."],
    ["Management won't record a material impairment, and the effect runs through most of the balances, so the statements are misleading as a whole.", "Adverse", "Material and pervasive misstatement."],
    ["The client switched from FIFO to weighted average for a justified reason, applied it correctly and disclosed it. The effect is material.", "Unmodified, with an emphasis-of-matter paragraph", "A justified, properly applied change in principle gets an emphasis-of-matter paragraph on consistency."],
    ["The auditor couldn't observe the year-end inventory count, which is material but not pervasive, and alternative procedures didn't work.", "Qualified", "Scope limitation that's material but not pervasive."],
    ["Management won't let the auditor confirm receivables or review cash records, and the limits reach most of the statements.", "Disclaimer of opinion", "Pervasive scope limitation."],
    ["There's substantial doubt about going concern, and management's disclosure is adequate.", "Unmodified, with a going concern section", "Adequately disclosed going concern doubt gets a separate section; the opinion stays unmodified."],
    ["There's substantial doubt about going concern, but management left out the required disclosure. The omission is material, not pervasive.", "Qualified", "Missing disclosure is a misstatement: qualified when material but not pervasive."],
    ["The auditor found an immaterial misstatement in prepaid expenses that wasn't corrected.", "Unmodified", "Immaterial items don't change the opinion."],
    ["A large lawsuit's outcome is uncertain. It's properly disclosed, and the auditor wants to draw readers' attention to it.", "Unmodified, with an emphasis-of-matter paragraph", "A properly disclosed matter the auditor wants to highlight goes in an emphasis-of-matter paragraph."],
    ["The audit firm has a direct financial interest in the client, so it isn't independent.", "Disclaimer of opinion", "Without independence, the auditor disclaims and says it isn't independent."],
    ["A material subsidiary's records were destroyed, so the auditor can't audit that subsidiary. It isn't pervasive.", "Qualified", "Scope limitation that's material but not pervasive."]];
  function audReports() {
    const co = CO(), set = shuf(REPORTS).slice(0, 5);
    return sim("Report decisions",
      `For each separate situation at a nonissuer audit client like ${co}, choose the report the auditor should issue. Assume every other part of the audit is clean.`,
      [{ t: "Report guide", h: tbl(["Problem", "Material, not pervasive", "Material and pervasive"], [["Statements are misstated", "Qualified", "Adverse"], ["Can't get enough evidence", "Qualified", "Disclaimer"]]) }],
      set.map(s => sel(s[0], s[1], REPORT_OPTS, s[2])),
      "First ask whether the problem is a misstatement or a scope limitation, then whether it's material, then whether it's pervasive.");
  }

  // =====================================================================
  // FAR
  // =====================================================================
  function farBond() {
    const co = CO(), face = rnd(4, 12) * 100000, s = pk([4, 5, 6, 7, 8]), m = Math.max(3, s + pk([-2, -1, 1, 2])), yrs = pk([3, 4, 5, 6]);
    const n = yrs * 2, i = m / 200, c = R(face * s / 200);
    const price = R(c * (1 - Math.pow(1 + i, -n)) / i + face * Math.pow(1 + i, -n));
    const ie1 = R(price * i), am1 = ie1 - c, cv1 = price + am1, ie2 = R(cv1 * i), cv2 = cv1 + ie2 - c;
    const kind = price < face ? "Discount" : "Premium";
    return sim("Bond amortization schedule",
      `On January 1, ${co} issues bonds and uses the effective-interest method. Fill in the first two rows of the amortization schedule.`,
      [{ t: "Bond terms", h: tbl(["Term", "Detail"], [["Face amount", usd(face)], ["Stated rate", `${s}%, paid semiannually June 30 and Dec 31`], ["Market rate at issue", `${m}%`], ["Term", `${yrs} years`], ["Issue price", usd(price)]]) },
       { t: "Schedule", h: tbl(["Date", "Cash paid", "Interest expense", "Amortization", "Carrying value"], [["Jan 1", "—", "—", "—", fmt(price)], ["Jun 30", fmt(c), "?", "?", "?"], ["Dec 31", fmt(c), "?", "?", "?"]]) }],
      [sel("The bonds were issued at a", kind, ["Discount", "Premium", "Par"], `Market rate ${m}% ${m > s ? "exceeds" : "is below"} the stated ${s}%, so the price is ${kind === "Discount" ? "below" : "above"} face.`),
       num("June 30 interest expense", ie1, { tol: 2, why: `${usd(price)} × ${m}% ÷ 2 = ${usd(ie1)}.` }),
       num(`June 30 ${kind.toLowerCase()} amortization`, Math.abs(am1), { tol: 2, why: `|${usd(ie1)} expense − ${usd(c)} cash| = ${usd(Math.abs(am1))}.` }),
       num("Carrying value after June 30", cv1, { tol: 2, why: `${usd(price)} ${am1 > 0 ? "+" : "−"} ${usd(Math.abs(am1))} = ${usd(cv1)}.` }),
       num("December 31 interest expense", ie2, { tol: 3, why: `${usd(cv1)} × ${m / 2}% = ${usd(ie2)}.` }),
       num("Carrying value at December 31", cv2, { tol: 4, why: `${usd(cv1)} ${ie2 - c > 0 ? "+" : "−"} ${usd(Math.abs(ie2 - c))} = ${usd(cv2)}.` })],
      `Interest expense is always the carrying value times the market rate per period. Cash is face times the stated rate. The carrying value moves toward ${usd(face)} each period.`);
  }

  function farLease() {
    const co = CO(), asset = pk(["CNC machine", "delivery truck fleet", "packaging line", "server cluster", "forklift fleet"]);
    const P = rnd(40, 180) * 500, n = pk([4, 5, 6, 8, 10]), rt = pk([5, 6, 7, 8, 9]), idc = pk([0, rnd(2, 10) * 500]);
    const F = Math.round((1 - Math.pow(1 + rt / 100, -n)) / (rt / 100) * 10000) / 10000, L0 = R(P * F);
    const kase = pk(["term", "pv", "none", "none"]);
    let life, fv;
    if (kase === "term") { life = n + pk([0, 1]); fv = Math.round(L0 / 0.78 / 1000) * 1000; }
    else if (kase === "pv") { life = n * 2 + pk([1, 2, 3]); fv = Math.round(L0 / pk([0.93, 0.95, 0.97]) / 100) * 100; if (L0 / fv < 0.9) fv = Math.floor(L0 / 0.92 / 100) * 100; }
    else { life = n * 2 + pk([0, 2, 4]); fv = Math.round(L0 / pk([0.6, 0.7, 0.8]) / 1000) * 1000; }
    const fin = kase !== "none", rou = L0 + idc, int1 = R(L0 * rt / 100), L1 = L0 + int1 - P;
    const amort = R(rou / n), exp = fin ? int1 + amort : R((P * n + idc) / n);
    const pvPct = R2(L0 / fv * 100), termPct = R2(n / life * 100);
    return sim("Lessee lease accounting",
      `On January 1, ${co} (the lessee) leases a ${asset}. Payments are due each December 31. Ownership doesn't transfer, there's no purchase option, and the asset isn't specialized. Use the incremental borrowing rate.`,
      [{ t: "Lease terms", h: tbl(["Term", "Detail"], [["Annual payment, end of each year", usd(P)], ["Lease term", `${n} years`], ["Asset's remaining economic life", `${life} years`], ["Asset's fair value", usd(fv)], ["Incremental borrowing rate", `${rt}% (implicit rate unknown)`], ["Initial direct costs paid by lessee", usd(idc)]]) },
       { t: "PV table", h: tbl(["Periods", `PV of ordinary annuity at ${rt}%`], [[String(n), fmt(F, 4)]]) }],
      [sel("Classification", fin ? "Finance lease" : "Operating lease", ["Finance lease", "Operating lease"], fin ? (kase === "term" ? `The term is ${fmt(termPct, 0)}% of the economic life, which is a major part (75% or more).` : `PV of payments is ${fmt(pvPct, 1)}% of fair value, substantially all (90% or more).`) : `No test is met: term is ${fmt(termPct, 0)}% of life and PV is ${fmt(pvPct, 1)}% of fair value.`),
       num("Lease liability at commencement", L0, { tol: 2, why: `${usd(P)} × ${fmt(F, 4)} = ${usd(L0)}.` }),
       num("Right-of-use asset at commencement", rou, { tol: 2, why: `Liability ${usd(L0)} + initial direct costs ${usd(idc)} = ${usd(rou)}.` }),
       num("Lease liability at December 31, year 1", L1, { tol: 3, why: `${usd(L0)} + interest ${usd(int1)} (${rt}%) − payment ${usd(P)} = ${usd(L1)}.` }),
       num("Total lease expense in year 1", exp, { tol: 3, why: fin ? `Finance lease: interest ${usd(int1)} + ROU amortization ${usd(amort)} (${usd(rou)} ÷ ${n} years) = ${usd(exp)}.` : `Operating lease: one straight-line cost, (${usd(P)} × ${n} + ${usd(idc)}) ÷ ${n} = ${usd(exp)}.` })],
      "Both lease types put a liability and ROU asset on the balance sheet, and the liability is measured the same way. The difference is the income statement: finance leases split interest and amortization (front-loaded), operating leases show one straight-line cost.");
  }

  function farTax() {
    const co = CO(), BI = rnd(80, 300) * 10000, muni = rnd(10, 80) * 500, fines = rnd(4, 40) * 500, xdep = rnd(30, 200) * 1000;
    const wAcc = rnd(40, 150) * 1000, wPaid = R(wAcc * rnd(30, 70) / 100000) * 1000, wd = wAcc - wPaid;
    const TI = BI - muni + fines - xdep + wd, cur_ = R(TI * 0.21), dtl = R(xdep * 0.21), dta = R(wd * 0.21), tot_ = cur_ + dtl - dta, etr = R2(tot_ / BI * 100);
    return sim("Income tax provision",
      `${co} finished its first year of operations. Compute its income tax provision. The enacted rate is 21% for this year and all future years, and no valuation allowance is needed.`,
      [{ t: "Book-tax data", h: tbl(["Item", "Amount"], [["Pretax financial (book) income", usd(BI)], ["Interest on municipal bonds (in book income)", usd(muni)], ["Fines paid to a regulator (in book expenses)", usd(fines)], ["Tax depreciation in excess of book depreciation", usd(xdep)], ["Warranty expense accrued for books", usd(wAcc)], ["Warranty claims actually paid", usd(wPaid)]]) }],
      [num("Taxable income", TI, { why: `${usd(BI)} − ${usd(muni)} muni + ${usd(fines)} fines − ${usd(xdep)} depreciation + ${usd(wd)} warranty accrued but unpaid = ${usd(TI)}.` }),
       num("Current income tax expense", cur_, { tol: 2, why: `${usd(TI)} × 21% = ${usd(cur_)}.` }),
       num("Deferred tax liability at year-end", dtl, { tol: 2, why: `Depreciation is a taxable temporary difference: ${usd(xdep)} × 21% = ${usd(dtl)}.` }),
       num("Deferred tax asset at year-end", dta, { tol: 2, why: `Unpaid warranties will be deductible later: ${usd(wd)} × 21% = ${usd(dta)}.` }),
       num("Total income tax expense", tot_, { tol: 3, why: `Current ${usd(cur_)} + DTL ${usd(dtl)} − DTA ${usd(dta)} = ${usd(tot_)}.` }),
       num("Effective tax rate", etr, { unit: "%", dec: 2, tol: 0.06, why: `${usd(tot_)} ÷ ${usd(BI)} = ${fmt(etr, 2)}%. It differs from 21% only because of the permanent differences (muni interest, fines).` })],
      "Permanent differences change current and total tax. Temporary differences only move tax between current and deferred, leaving the total unchanged.");
  }

  function farRevenue() {
    const co = CO(), X = rnd(30, 120) * 5000, B = rnd(4, 20) * 1000;
    const ssp = [rnd(30, 110) * 2500, rnd(4, 24) * 1000, rnd(8, 40) * 1000];
    const tp = X + B, sum = ssp[0] + ssp[1] + ssp[2];
    const al = [R(tp * ssp[0] / sum), R(tp * ssp[1] / sum)]; al.push(tp - al[0] - al[1]);
    const sm = rnd(4, 10), months = 12 - sm + 1, mRev = R(al[2] * months / 12), rev = al[0] + al[1] + mRev, rem = al[2] - mRev;
    return sim("Revenue: five-step allocation",
      `On ${MON[sm - 1]} 1, ${co} signs a contract to deliver equipment, install it, and maintain it for 12 months starting ${MON[sm - 1]} 1. Each is a distinct performance obligation. The equipment is delivered and installed in ${MON[sm - 1]}. ${co}'s year ends December 31.`,
      [{ t: "Contract", h: `<ul><li>Fixed price: <b>${usd(X)}</b>, paid at signing.</li><li>Performance bonus: <b>${usd(B)}</b>, paid at the end of the maintenance year if the equipment runs at 98% uptime. Based on its track record, ${co} judges it 85% likely and uses the most likely amount. A significant reversal isn't probable.</li></ul>` },
       { t: "Standalone prices", h: tbl(["Obligation", "Standalone selling price", "Satisfied"], [["Equipment", usd(ssp[0]), "At delivery"], ["Installation", usd(ssp[1]), "At completion"], ["12 months of maintenance", usd(ssp[2]), "Evenly over time"], tot(["Total", usd(sum), ""])]) }],
      [num("Transaction price", tp, { why: `Fixed ${usd(X)} + most likely bonus ${usd(B)} = ${usd(tp)}.` }),
       num("Allocated to equipment", al[0], { tol: 2, why: `${usd(tp)} × ${fmt(ssp[0])} ÷ ${fmt(sum)} = ${usd(al[0])}.` }),
       num("Allocated to installation", al[1], { tol: 2, why: `${usd(tp)} × ${fmt(ssp[1])} ÷ ${fmt(sum)} = ${usd(al[1])}.` }),
       num("Allocated to maintenance", al[2], { tol: 2, why: `${usd(tp)} × ${fmt(ssp[2])} ÷ ${fmt(sum)} = ${usd(al[2])}.` }),
       num("Revenue recognized this year", rev, { tol: 3, why: `Equipment ${usd(al[0])} + installation ${usd(al[1])} + ${months}/12 of maintenance ${usd(mRev)} = ${usd(rev)}.` }),
       num("Maintenance obligation remaining at Dec 31", rem, { tol: 3, why: `${usd(al[2])} − ${usd(mRev)} = ${usd(rem)}, recognized next year.` })],
      "Variable consideration goes in the transaction price when a significant reversal isn't probable, and the discount or bonus spreads across all obligations by relative standalone price.");
  }

  // =====================================================================
  // REG
  // =====================================================================
  const SD_S = 16100, BR_S = [[12400, 0.10], [50400, 0.12], [105700, 0.22], [201775, 0.24]];
  const taxS = ti => { let t = 0, lo = 0; for (const [hi, rt] of BR_S) { if (ti <= lo) break; t += (Math.min(ti, hi) - lo) * rt; lo = hi; } return R(t); };
  function regReturn() {
    const nm = pk(PEOPLE), w = rnd(380, 680) * 100, intr = rnd(4, 150) * 10, muni = rnd(2, 90) * 10, unemp = pk([0, rnd(12, 60) * 100]);
    const slPaid = rnd(60, 320) * 10, sl = Math.min(2500, slPaid), gamb = pk([0, rnd(3, 25) * 100]);
    const gi = w + intr + unemp + gamb, agi = gi - sl, ti = Math.max(0, agi - SD_S), tax = taxS(ti);
    const wh = Math.round(tax * rnd(75, 130) / 1000) * 10, res = wh - tax;
    const docs = [["W-2", "Box 1 wages", usd(w)], ["W-2", "Box 2 federal income tax withheld", usd(wh)], ["1099-INT", "Box 1 interest (bank)", usd(intr)], ["1099-INT", "Box 8 tax-exempt interest (city bonds)", usd(muni)]];
    if (unemp) docs.push(["1099-G", "Box 1 unemployment compensation", usd(unemp)]);
    if (gamb) docs.push(["W-2G", "Box 1 gambling winnings", usd(gamb)]);
    docs.push(["1098-E", "Box 1 student loan interest paid", usd(slPaid)]);
    return sim("Form 1040 from source documents",
      `${nm} is single, 28, has no dependents, can't be claimed by anyone else, and takes the standard deduction for 2026. Use the documents to prepare the return. No other income, adjustments or credits apply.`,
      [{ t: "Tax documents", h: tbl(["Form", "Box", "Amount"], docs) },
       { t: "2026 tax figures", h: `<p class="note">Standard deduction, single: <b>${usd(SD_S)}</b>. Student loan interest deduction cap: <b>$2,500</b> (${nm}'s income is below the phaseout).</p>` + tbl(["Taxable income over", "Up to", "Rate"], [["$0", "$12,400", "10%"], ["$12,400", "$50,400", "12%"], ["$50,400", "$105,700", "22%"]]) }],
      [num("Total (gross) income", gi, { why: `Wages ${usd(w)} + interest ${usd(intr)}${unemp ? ` + unemployment ${usd(unemp)}` : ""}${gamb ? ` + gambling ${usd(gamb)}` : ""} = ${usd(gi)}. City bond interest (${usd(muni)}) is excluded.` }),
       num("Adjusted gross income", agi, { why: `${usd(gi)} − student loan interest ${usd(sl)}${slPaid > 2500 ? " (capped at $2,500)" : ""} = ${usd(agi)}.` }),
       num("Taxable income", ti, { why: `${usd(agi)} − standard deduction ${usd(SD_S)} = ${usd(ti)}.` }),
       num("Income tax", tax, { tol: 2, why: (() => { let lo = 0, s = []; for (const [hi, rt] of BR_S) { if (ti <= lo) break; s.push(`${R(rt * 100)}% × ${fmt(Math.min(ti, hi) - lo)}`); lo = hi; } return s.join(" + ") + ` = ${usd(tax)}.`; })() }),
       num("Refund (positive) or amount owed (negative)", res, { signed: true, tol: 2, why: `Withholding ${usd(wh)} − tax ${usd(tax)} = ${res >= 0 ? `${usd(res)} refund` : `${usd(-res)} owed`}.` })],
      "Order of the 1040: total income → adjustments → AGI → standard deduction → taxable income → tax → payments.");
  }

  function regProperty() {
    const nm = pk(PEOPLE), C = rnd(40, 160) * 1000, D = R(C * rnd(35, 80) / 100000) * 1000, S = R((C - D) * rnd(110, 170) / 100000) * 1000;
    const gainE = S - (C - D), r1245 = Math.min(gainE, D), g1231E = gainE - r1245;
    const BL = rnd(60, 220) * 1000, SL = R(BL * rnd(55, 95) / 100000) * 1000 + pk([0, R(BL * 0.6 / 1000) * 1000]), landGL = SL - BL;
    const sa = rnd(5, 40) * 500, sap = sa + pk([-1, 1]) * rnd(2, 20) * 250, st = sap - sa;
    const sb = rnd(10, 50) * 500, sbp = sb + pk([-1, 1, 1]) * rnd(4, 30) * 250, lt = sbp - sb;
    const net1231 = g1231E + landGL, ltTotal = lt + Math.max(0, net1231);
    return sim("Property transactions",
      `${nm} runs a sole proprietorship and sold these assets this year. ${nm} has no nonrecaptured §1231 losses from the last five years and no other capital transactions.`,
      [{ t: "Sales", h: tbl(["Asset", "Held", "Cost / basis", "Depreciation taken", "Sale price"], [["Equipment used in the business", "4 years", usd(C), usd(D), usd(S)], ["Land used as a parking lot", "6 years", usd(BL), "—", usd(SL)], ["Stock of Hollow Corp. (personal investment)", "7 months", usd(sa), "—", usd(sap)], ["Stock of Ridge Inc. (personal investment)", "3 years", usd(sb), "—", usd(sbp)]]) }],
      [num("§1245 ordinary income (depreciation recapture)", r1245, { why: `Gain ${usd(S)} − (${usd(C)} − ${usd(D)}) = ${usd(gainE)}. Recapture is the lesser of the gain or depreciation taken: ${usd(r1245)}.` }),
       num("Net §1231 gain (loss)", net1231, { signed: true, why: `Equipment gain above recapture ${usd(g1231E)} ${landGL >= 0 ? "+" : "−"} land ${landGL >= 0 ? "gain" : "loss"} ${usd(Math.abs(landGL))} = ${net1231 < 0 ? "−" : ""}${usd(Math.abs(net1231))}.` }),
       sel("How the net §1231 amount is treated", net1231 > 0 ? "Long-term capital gain" : "Ordinary loss", ["Long-term capital gain", "Ordinary loss", "Short-term capital gain", "Ordinary income"], "A net §1231 gain is long-term capital gain; a net §1231 loss is fully deductible as ordinary loss."),
       num("Net short-term capital gain (loss)", st, { signed: true, why: `Hollow Corp., held 7 months: ${usd(sap)} − ${usd(sa)}.` }),
       num("Net long-term capital gain (loss), including any §1231 gain", ltTotal, { signed: true, why: `Ridge Inc. ${lt < 0 ? "−" : ""}${usd(Math.abs(lt))}${net1231 > 0 ? ` + net §1231 gain ${usd(net1231)}` : " (the net §1231 loss is ordinary, not capital)"} = ${ltTotal < 0 ? "−" : ""}${usd(Math.abs(ltTotal))}.` })],
      "Work equipment first (recapture, then §1231), net all §1231 items, then sort the result into capital or ordinary.");
  }

  function regLikeKind() {
    const nm = pk(PEOPLE), Bo = rnd(150, 600) * 1000, Fn = R(Bo * rnd(90, 160) / 100000) * 1000, Cc = rnd(0, 12) * 5000, M = pk([0, 0, rnd(4, 30) * 5000]);
    const AR = Fn + Cc + M, real = AR - Bo, boot = Cc + M, rec = Math.max(0, Math.min(real, boot)), basisN = Bo - boot + rec;
    return sim("Like-kind exchange",
      `${nm} trades an office building held for investment for a warehouse that will also be held for investment. Both are U.S. real property.`,
      [{ t: "Exchange", h: tbl(["Item", "Amount"], [["Adjusted basis of the office building given up", usd(Bo)], ["Fair market value of the warehouse received", usd(Fn)], ["Cash received", usd(Cc)], ["Mortgage on the office building assumed by the other party", usd(M)]]) }],
      [num("Amount realized", AR, { why: `Warehouse ${usd(Fn)} + cash ${usd(Cc)} + mortgage relief ${usd(M)} = ${usd(AR)}.` }),
       num("Realized gain (loss)", real, { signed: true, why: `${usd(AR)} − basis ${usd(Bo)} = ${real < 0 ? "−" : ""}${usd(Math.abs(real))}.` }),
       num("Recognized gain", rec, { why: real <= 0 ? "A realized loss on a like-kind exchange isn't recognized." : `Lesser of realized gain ${usd(real)} or boot ${usd(boot)} (cash ${usd(Cc)} + mortgage relief ${usd(M)}) = ${usd(rec)}.` }),
       num("Basis of the warehouse", basisN, { why: `Old basis ${usd(Bo)} − boot received ${usd(boot)} + gain recognized ${usd(rec)} = ${usd(basisN)}. Check: FMV ${usd(Fn)} − deferred ${real >= 0 ? "gain" : "loss"} ${usd(Math.abs(real - rec))}.` }),
       sel("Holding period of the warehouse", "Includes the holding period of the office building", ["Includes the holding period of the office building", "Starts on the exchange date", "Is automatically long-term", "Starts when the deferred gain is recognized"], "In a like-kind exchange the holding period of the property given up tacks on.")],
      "Since 2018, §1031 applies only to real property held for business or investment. Liabilities the other party takes over count as boot received.");
  }

  const CONTRACT_OPTS = ["Valid and enforceable", "Void", "Voidable", "Unenforceable"];
  const CONTRACTS = [
    ["A 16-year-old signs a contract to buy a used car.", "Voidable", "A minor can disaffirm most contracts."],
    ["Two people agree on the sale of an illegal drug.", "Void", "An illegal purpose means there's no contract at all."],
    ["An oral agreement to sell land for $80,000, with no part performance.", "Unenforceable", "Land sales fall under the Statute of Frauds and need a writing."],
    ["A seller gets a buyer to sign by lying about a material fact the buyer relied on.", "Voidable", "Fraud in the inducement lets the victim rescind."],
    ["A signed agreement to paint a house for $6,000, with a clear offer, acceptance and consideration.", "Valid and enforceable", "Every element is present."],
    ["An oral employment contract for two years, starting next month.", "Unenforceable", "It can't be performed within one year, so the Statute of Frauds requires a writing."],
    ["A person signs after the other party threatens to harm her family.", "Voidable", "Duress by threat makes the contract voidable."],
    ["A contract signed by someone a court had already declared legally insane.", "Void", "After an adjudication of insanity, contracts are void."],
    ["An oral contract for the sale of goods for $300.", "Valid and enforceable", "The UCC writing rule starts at $500."],
    ["An oral promise to pay a friend's debt if the friend doesn't.", "Unenforceable", "A promise to answer for another's debt needs a writing."],
    ["Both parties believe a painting is an original, but it's a copy (mutual mistake of a basic fact).", "Voidable", "A mutual mistake about a basic assumption makes it voidable."],
    ["Two merchants agree orally on $2,000 of goods; one sends a signed confirmation and the other doesn't object within 10 days.", "Valid and enforceable", "The merchant's confirmation satisfies the UCC writing rule."]];
  function regContracts() {
    const set = shuf(CONTRACTS).slice(0, 5);
    return sim("Contract enforceability",
      "For each separate situation, choose the contract's status.",
      [{ t: "Definitions", h: `<ul><li><b>Void</b>: no contract ever existed.</li><li><b>Voidable</b>: valid until the protected party chooses to cancel.</li><li><b>Unenforceable</b>: valid, but a court won't enforce it, usually for lack of a required writing.</li></ul>` }],
      set.map(s => sel(s[0], s[1], CONTRACT_OPTS, s[2])),
      "Check legality and capacity first (void), then defects in consent like fraud, duress or mistake (voidable), then the Statute of Frauds (unenforceable).");
  }

  // =====================================================================
  // BAR
  // =====================================================================
  function barCVP() {
    const co = CO(), p = rnd(40, 180), vc = R(p * rnd(40, 70) / 100), cm = p - vc, FC = rnd(30, 240) * 10000, PT = rnd(10, 80) * 10000, T = R(PT * 0.79);
    const cmr = cm / p, beU = Math.ceil(FC / cm), beS = FC / cmr, tgU = Math.ceil((FC + T / 0.79) / cm), Ub = Math.ceil(FC / cm * rnd(120, 180) / 100 / 100) * 100;
    const mos = Ub * p - beS, oi = Ub * cm - FC, dol = Ub * cm / oi;
    return sim("Cost-volume-profit",
      `${co} sells one product and is planning next year. The tax rate is 21%.`,
      [{ t: "Budget data", h: tbl(["Item", "Amount"], [["Selling price per unit", usd(p)], ["Variable cost per unit", usd(vc)], ["Total fixed costs", usd(FC)], ["Budgeted sales", `${fmt(Ub)} units`], ["Target after-tax income", usd(T)]]) }],
      [num("Contribution margin ratio", R2(cmr * 100), { unit: "%", dec: 2, tol: 0.06, why: `(${usd(p)} − ${usd(vc)}) ÷ ${usd(p)} = ${fmt(cmr * 100, 2)}%.` }),
       num("Breakeven units (round up)", beU, { unit: "", tol: 1, why: `${usd(FC)} ÷ ${usd(cm)} = ${fmt(FC / cm, 2)}, so ${fmt(beU)} units.` }),
       num("Breakeven sales dollars", R(beS), { tol: p, why: `${usd(FC)} ÷ ${fmt(cmr * 100, 2)}% = ${usd(beS)}.` }),
       num("Units to earn the target after-tax income (round up)", tgU, { unit: "", tol: 1, why: `Pretax target = ${usd(T)} ÷ (1 − 21%) = ${usd(T / 0.79)}. (${usd(FC)} + ${usd(T / 0.79)}) ÷ ${usd(cm)} → ${fmt(tgU)} units.` }),
       num("Margin of safety in dollars", R(mos), { tol: p, why: `Budgeted sales ${usd(Ub * p)} − breakeven ${usd(beS)} = ${usd(mos)}.` }),
       num("Degree of operating leverage at budget", R2(dol), { unit: "x", dec: 2, tol: 0.02, why: `Contribution margin ${usd(Ub * cm)} ÷ operating income ${usd(oi)} = ${fmt(dol, 2)}.` })],
      "Tax only matters when the target is stated after tax: gross it up by dividing by (1 − rate). DOL is the reciprocal of the margin of safety ratio.");
  }

  function barVariance() {
    const co = CO();
    for (let tries = 0; tries < 20; tries++) {
      const q = rnd(2, 6), sp = rnd(6, 24) / 2, h = rnd(2, 12) / 4, sr = rnd(36, 80) / 2, U = rnd(40, 150) * 100;
      const AQ = R(U * q * rnd(94, 106) / 100), ACm = R(AQ * sp * rnd(93, 108) / 100), AH = R(U * h * rnd(94, 106) / 100), ACl = R(AH * sr * rnd(95, 106) / 100);
      const SQ = U * q, SH = U * h, mpv = R(ACm - AQ * sp), mqv = R((AQ - SQ) * sp), lrv = R(ACl - AH * sr), lev = R((AH - SH) * sr);
      if ([mpv, mqv, lrv, lev].some(v => Math.abs(v) < 100)) continue;
      return sim("Standard cost variances",
        `${co} uses a standard cost system. All materials bought this month were used this month. Compute each variance and mark it favorable or unfavorable.`,
        [{ t: "Standard cost card", h: tbl(["Input", "Standard quantity", "Standard price", "Per unit"], [["Direct materials", `${fmt(q)} lbs`, usd(sp, 2) + "/lb", usd(q * sp, 2)], ["Direct labor", `${fmt(h, 2)} hrs`, usd(sr, 2) + "/hr", usd(h * sr, 2)]]) },
         { t: "Actual results", h: tbl(["Item", "Actual"], [["Units produced", fmt(U)], ["Materials purchased and used", `${fmt(AQ)} lbs`], ["Total materials cost", usd(ACm)], ["Direct labor hours", fmt(AH)], ["Total direct labor cost", usd(ACl)]]) }],
        [vr("Materials price variance", mpv, `Actual cost ${usd(ACm)} − (${fmt(AQ)} lbs × ${usd(sp, 2)}) = ${usd(Math.abs(mpv))} ${mpv > 0 ? "U" : "F"}.`),
         vr("Materials quantity (usage) variance", mqv, `(${fmt(AQ)} − ${fmt(SQ)} standard lbs) × ${usd(sp, 2)} = ${usd(Math.abs(mqv))} ${mqv > 0 ? "U" : "F"}. Standard lbs = ${fmt(U)} units × ${q}.`),
         vr("Labor rate variance", lrv, `Actual cost ${usd(ACl)} − (${fmt(AH)} hrs × ${usd(sr, 2)}) = ${usd(Math.abs(lrv))} ${lrv > 0 ? "U" : "F"}.`),
         vr("Labor efficiency variance", lev, `(${fmt(AH)} − ${fmt(SH)} standard hrs) × ${usd(sr, 2)} = ${usd(Math.abs(lev))} ${lev > 0 ? "U" : "F"}. Standard hrs = ${fmt(U)} units × ${fmt(h, 2)}.`)],
        "Price variances use actual quantity; quantity variances use standard price and the standard allowed for actual output. Spending more than standard is unfavorable.");
    }
    return barVariance();
  }

  function barRatios() {
    const co = CO(), mk = () => { const cash = rnd(40, 300) * 1000, ar = rnd(150, 900) * 1000, inv = rnd(150, 1100) * 1000, pre = rnd(10, 60) * 1000, ppe = rnd(800, 4000) * 1000;
      const ca = cash + ar + inv + pre, ta = ca + ppe, ap = R(ca * rnd(25, 45) / 100000) * 1000, accr = rnd(30, 200) * 1000, ltd = R(ta * rnd(15, 40) / 100000) * 1000;
      return { cash, ar, inv, pre, ppe, ca, ta, ap, accr, ltd, cl: ap + accr, tl: ap + accr + ltd, eq: ta - ap - accr - ltd }; };
    const c = mk(), p = (() => { const sc = k => R(c[k] * rnd(80, 106) / 100000) * 1000, o = { cash: sc("cash"), ar: sc("ar"), inv: sc("inv"), pre: sc("pre"), ppe: sc("ppe"), ap: sc("ap"), accr: sc("accr"), ltd: sc("ltd") };
      o.ca = o.cash + o.ar + o.inv + o.pre; o.ta = o.ca + o.ppe; o.cl = o.ap + o.accr; o.tl = o.cl + o.ltd; o.eq = o.ta - o.tl; return o; })(), sales = R((c.ar + p.ar) / 2 * rnd(60, 120) / 10 / 1000) * 1000, cogs = R(sales * rnd(55, 72) / 100000) * 1000, ni = R(sales * rnd(4, 12) / 100000) * 1000;
    const avgAR = (c.ar + p.ar) / 2, avgInv = (c.inv + p.inv) / 2, avgTA = (c.ta + p.ta) / 2;
    const row = (l, k) => [l, fmt(c[k]), fmt(p[k])];
    return sim("Financial statement ratios",
      `Analyze ${co}'s statements. All sales are on credit. Use averages of the two year-end balances wherever a ratio mixes a balance sheet amount with an income statement amount.`,
      [{ t: "Balance sheet", h: tbl(["Dec 31", "This year", "Last year"], [row("Cash", "cash"), row("Accounts receivable, net", "ar"), row("Inventory", "inv"), row("Prepaid expenses", "pre"), tot(row("Total current assets", "ca")), row("Property and equipment, net", "ppe"), tot(row("Total assets", "ta")), row("Accounts payable", "ap"), row("Accrued liabilities", "accr"), tot(row("Total current liabilities", "cl")), row("Long-term debt", "ltd"), row("Stockholders' equity", "eq"), tot(row("Liabilities and equity", "ta"))]) },
       { t: "Income statement", h: tbl(["This year", "Amount"], [["Sales", fmt(sales)], ["Cost of goods sold", fmt(cogs)], ["Net income", fmt(ni)]]) }],
      [num("Current ratio", R2(c.ca / c.cl), { unit: "x", dec: 2, why: `${fmt(c.ca)} ÷ ${fmt(c.cl)} = ${fmt(c.ca / c.cl, 2)}.` }),
       num("Quick (acid-test) ratio", R2((c.cash + c.ar) / c.cl), { unit: "x", dec: 2, why: `(Cash + receivables) ${fmt(c.cash + c.ar)} ÷ ${fmt(c.cl)} = ${fmt((c.cash + c.ar) / c.cl, 2)}. Inventory and prepaids are left out.` }),
       num("Receivables turnover", R2(sales / avgAR), { unit: "x", dec: 2, why: `${fmt(sales)} ÷ average AR ${fmt(avgAR)} = ${fmt(sales / avgAR, 2)}.` }),
       num("Inventory turnover", R2(cogs / avgInv), { unit: "x", dec: 2, why: `COGS ${fmt(cogs)} ÷ average inventory ${fmt(avgInv)} = ${fmt(cogs / avgInv, 2)}.` }),
       num("Debt-to-equity ratio", R2(c.tl / c.eq), { unit: "x", dec: 2, why: `Total liabilities ${fmt(c.tl)} ÷ equity ${fmt(c.eq)} = ${fmt(c.tl / c.eq, 2)}.` }),
       num("Return on assets", R2(ni / avgTA * 100), { unit: "%", dec: 2, tol: 0.06, why: `${fmt(ni)} ÷ average total assets ${fmt(avgTA)} = ${fmt(ni / avgTA * 100, 2)}%.` })],
      "Turnover ratios divide a flow by an average balance. Inventory turnover uses COGS because inventory is carried at cost.");
  }

  function barCapital() {
    const co = CO(), I = rnd(20, 150) * 10000, n = pk([4, 5, 6, 7, 8]), CF = R(I / n * rnd(112, 165) / 100 / 100) * 100, rate = pk([8, 10, 12]);
    const fac = r => Math.round((1 - Math.pow(1 + r / 100, -n)) / (r / 100) * 1000) / 1000, F = fac(rate);
    const pv = R(CF * F), npv = pv - I, pay = R2(I / CF), pi = R2(pv / I), arr = R2((CF - I / n) / I * 100);
    return sim("Capital budgeting",
      `${co} is evaluating a project. It has no salvage value, and depreciation is straight-line over its life. Its hurdle rate is <b>${rate}%</b>.`,
      [{ t: "Project", h: tbl(["Item", "Amount"], [["Initial investment", usd(I)], ["Useful life", `${n} years`], ["Annual after-tax net cash inflow", usd(CF)]]) },
       { t: "PV factors", h: tbl(["Periods", "8%", "10%", "12%"], [[String(n), fmt(fac(8), 3), fmt(fac(10), 3), fmt(fac(12), 3)]]) }],
      [num("Net present value", npv, { signed: true, tol: 3, why: `${usd(CF)} × ${fmt(F, 3)} = ${usd(pv)}; − ${usd(I)} = ${npv < 0 ? "−" : ""}${usd(Math.abs(npv))}.` }),
       num("Payback period", pay, { unit: "yr", dec: 2, why: `${usd(I)} ÷ ${usd(CF)} = ${fmt(pay, 2)} years.` }),
       num("Profitability index", pi, { unit: "x", dec: 2, why: `PV of inflows ${usd(pv)} ÷ ${usd(I)} = ${fmt(pi, 2)}.` }),
       num("Accounting rate of return on initial investment", arr, { unit: "%", dec: 2, tol: 0.06, why: `Net income = ${usd(CF)} − depreciation ${usd(I / n)} = ${usd(CF - I / n)}; ÷ ${usd(I)} = ${fmt(arr, 2)}%.` }),
       sel("Decision under NPV", npv >= 0 ? "Accept" : "Reject", ["Accept", "Reject"], npv >= 0 ? "NPV is positive, so the project earns more than the hurdle rate." : "NPV is negative, so it earns less than the hurdle rate.")],
      "NPV and the profitability index use the time value of money; payback and ARR don't. ARR uses accrual income, not cash flow.");
  }

  // =====================================================================
  // ISC
  // =====================================================================
  const JOBS = { "AP clerk": ["Enter vendor invoices", "View vendor master"], "AR clerk": ["Post to customer accounts", "Issue customer statements"], "Staff accountant": ["Post journal entries", "Run trial balance"], "Controller": ["Approve journal entries", "Run financial reports"], "Programmer": ["Develop program changes", "Access test environment"], "Treasury analyst": ["Approve vendor payments", "View bank balances"], "Purchasing agent": ["Create purchase orders", "View vendor master"], "Cashier": ["Receive cash deposits", "Prepare deposit slips"] };
  const CONFLICT = { "AP clerk": "Approve vendor payments", "AR clerk": "Receive cash deposits", "Staff accountant": "Approve journal entries", "Controller": "Post journal entries", "Programmer": "Migrate changes to production", "Treasury analyst": "Create new vendors", "Purchasing agent": "Approve vendor payments", "Cashier": "Post to customer accounts" };
  const ACC_OPTS = ["No issue", "Segregation of duties conflict", "Terminated employee with active access", "Excessive privileged access"];
  function iscAccess() {
    const co = CO(), issues = shuf(["Segregation of duties conflict", "Segregation of duties conflict", "Terminated employee with active access", "Excessive privileged access", "No issue", "No issue"]).slice(0, 5);
    const names = shuf(["J. Alvarez", "K. Brooks", "M. Chen", "D. Okafor", "S. Patel", "R. Nguyen", "L. Fischer", "T. Rivera"]), jobs = shuf(Object.keys(JOBS));
    const rows = issues.map((iss, i) => {
      const job = jobs[i], perms = [...JOBS[job]]; let hr = "Active", last = `Dec ${rnd(15, 30)}`, why;
      if (iss === "Segregation of duties conflict") { perms.push(CONFLICT[job]); why = `${perms.find(x => x !== CONFLICT[job] && !/^View|^Run|^Issue|^Access|^Prepare/.test(x)) || perms[0]} and ${CONFLICT[job]} are incompatible duties for one person.`; }
      else if (iss === "Terminated employee with active access") { const d = rnd(3, 20); hr = `Terminated Nov ${d}`; last = `Dec ${rnd(2, 20)}`; why = "HR shows a termination, but the account is still active and was used afterward."; }
      else if (iss === "Excessive privileged access") { perms.push(pk(["System administrator (all modules)", "Database administrator", "Security settings: edit user roles"])); why = `${/^A[RP] /.test(job) ? "An " + job : "A " + job.toLowerCase()} doesn't need administrator rights; that's more access than the job requires.`; }
      else why = "Access fits the job and nothing conflicts.";
      return { name: names[i], job, perms, hr, last, iss, why };
    });
    return sim("User access review",
      `As part of testing IT general controls at ${co}, you're reviewing the ERP user listing against HR records as of December 31. Classify each user.`,
      [{ t: "ERP user listing", h: tbl(["User", "Job title", "Permissions", "Last login"], rows.map(u => [u.name, u.job, u.perms.join("<br>"), u.last])) },
       { t: "HR roster", h: tbl(["Employee", "Status"], rows.map(u => [u.name, u.hr])) }],
      rows.map(u => sel(`${u.name}, ${u.job}`, u.iss, ACC_OPTS, u.why)),
      "Access reviews look for three things: incompatible duties in one account, accounts that outlive employment, and privileges beyond the job (least privilege).");
  }

  const RISK_CTRL = [
    ["A developer moves untested code straight into production.", "Change management that requires testing and approval, with migration done by someone other than the developer", "Separating development from migration means no one can push their own untested change."],
    ["A terminated employee keeps logging in to the ERP.", "Disable accounts on the termination date, triggered by HR notices", "Tying deprovisioning to HR's termination notice closes the account before it can be misused."],
    ["Clerks key invoice amounts with extra zeros.", "Limit and reasonableness checks on input", "An input edit check flags amounts outside an expected range at the moment of entry."],
    ["Ransomware encrypts the file servers.", "Offline or immutable backups, with periodic restore tests", "Ransomware can't encrypt backups it can't reach, and restore tests prove recovery works."],
    ["Stolen passwords let outsiders into the VPN.", "Multi-factor authentication", "A stolen password alone isn't enough when a second factor is required."],
    ["The same vendor invoice gets paid twice.", "System check that rejects duplicate invoice numbers per vendor", "A duplicate check stops the second entry before it's paid."],
    ["Customer data is read off a lost laptop.", "Full-disk encryption", "Encrypted drives are unreadable without the key, so a lost device doesn't expose the data."],
    ["Employees pile up access as they change jobs.", "Periodic user access reviews by data owners", "Owners recertify access regularly and remove what a role no longer needs."],
    ["An overnight batch job fails and no one notices.", "Job scheduling with automatic failure alerts and follow-up", "Monitoring with alerts turns a silent failure into one someone has to resolve."],
    ["A fake email from a vendor changes its bank account for payments.", "Call-back verification of payment-instruction changes to a known number", "Calling a number already on file confirms the change came from the real vendor, not the email's sender."]];
  function iscControls() {
    const set = shuf(RISK_CTRL).slice(0, 5), extra = shuf(RISK_CTRL.filter(x => !set.includes(x))).slice(0, 2), opts = shuf([...set, ...extra].map(x => x[1]));
    return sim("Risk–control matching",
      `${CO()} is building its risk and control matrix. For each risk, pick the control that best prevents or detects it. Some controls aren't used.`,
      [{ t: "Control library", h: `<ol>${opts.map(o => `<li>${o}</li>`).join("")}</ol>` }],
      set.map(s => sel(s[0], s[1], opts, s[2])),
      "Match the control to the specific way the risk happens: access risks need access controls, input errors need edit checks, and availability risks need backups and monitoring.");
  }

  function iscSOC() {
    const co = CO(), svc = pk(["PayFlow Payroll Services", "Ledgerline Billing", "CloudVault Claims Processing"]), host = pk(["Nimbus Data Centers", "Skyrack Hosting"]);
    const em = pk([3, 6, 9, 10]), gap = 12 - em, endDay = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][em - 1];
    const periodStr = `${MON[em % 12]} 1, 2025 – ${MON[em - 1]} ${endDay}, 2026`;
    const dev = rnd(2, 4), sz = pk([25, 40, 60]);
    const cuecs = ["User entities review payroll change reports from the service organization each pay period", "User entities restrict who can submit employee changes to the service organization", "User entities notify the service organization promptly of terminated employees"];
    const svcCtrls = ["The service organization's programmers can't migrate their own changes", "The service organization reconciles input totals to output each pay run", "The service organization restricts data center access with badge readers"];
    return sim("SOC 1 report review",
      `${co} outsources payroll to ${svc}. ${co}'s fiscal year ends December 31, 2026, and its external auditor received the service organization's report below.`,
      [{ t: "Report excerpt", h: tbl(["Section", "Content"], [["Report title", `Report on ${svc}'s description of its payroll system and the suitability of the design and operating effectiveness of its controls relevant to user entities' internal control over financial reporting`], ["Period covered", periodStr], ["Opinion", "Unmodified, except for the exception noted in Section IV"], ["Subservice organization", `${host} provides data center hosting. The report uses the carve-out method.`]]) },
       { t: "Section IV: Exceptions", h: tbl(["Control", "Test", "Result"], [["Access for terminated service-organization staff is removed within 1 business day", `Sample of ${sz} terminations`, `${dev} removed 6–14 days late`]]) },
       { t: "CUECs", h: `<ul>${cuecs.map(c => `<li>${c}.</li>`).join("")}</ul>` }],
      [sel("Type of report", "SOC 1 Type 2", ["SOC 1 Type 1", "SOC 1 Type 2", "SOC 2 Type 2", "SOC 3"], "It covers controls relevant to financial reporting (SOC 1) and operating effectiveness over a period (Type 2)."),
       num(`Months of ${co}'s fiscal year the report doesn't cover`, gap, { unit: "", tol: 0, why: `The report ends ${MON[em - 1]} ${endDay}, 2026, leaving ${MON[em % 12]}–December: ${gap} months.` }),
       sel("Best evidence for that gap", "A bridge letter from the service organization, plus inquiry and other procedures", ["A bridge letter from the service organization, plus inquiry and other procedures", "A SOC 3 report for the gap", "Nothing; a Type 2 report covers the whole year by default", "A new engagement letter with the service organization"], "A bridge (gap) letter says whether controls changed after the period; the auditor adds procedures based on risk."),
       sel(`Which control must ${co} itself perform?`, pk(cuecs), [...svcCtrls.slice(0, 2)], `Complementary user entity controls are the customer's job; the service organization's controls only work as described if ${co} performs them.`),
       sel(`How the report treats ${host}'s controls`, "They're excluded, so the user auditor may need evidence about them from another source", ["They're excluded, so the user auditor may need evidence about them from another source", "They're included and tested in this report", "They're irrelevant because hosting isn't a financial process", "They're covered by the CUECs"], "Under the carve-out method, the subservice organization's controls are outside the report's scope."),
       sel("What the exception means for the user auditor", "Consider whether it affects relevant assertions and adjust planned reliance or procedures", ["Consider whether it affects relevant assertions and adjust planned reliance or procedures", "Ignore it because the overall opinion is modified only slightly", "Issue a qualified opinion on the user's statements", "Rely on the control as tested"], "An exception doesn't automatically change the audit opinion, but the user auditor evaluates its effect on the risk assessment.")],
      "Read a SOC report in this order: type and period, opinion and exceptions, carve-outs, then the CUECs your client has to operate.");
  }

  function iscRiskCalc() {
    const co = CO(), AV = rnd(20, 200) * 10000, EF = pk([20, 25, 30, 40, 50, 60]), ARO = pk([0.25, 0.5, 1, 2]), ARO2 = ARO / pk([4, 5]);
    const SLE = R(AV * EF / 100), ALE = R(SLE * ARO), ALE2 = R(SLE * ARO2), C = R((ALE - ALE2) * pk([0.6, 0.8, 1.2, 1.5]) / 100) * 100;
    const bk = pk([4, 6, 12, 24]), rpo = pk([4, 8, 12, 24]);
    return sim("Quantitative risk & recovery",
      `${co} is deciding whether to buy an intrusion prevention system for its order-processing platform and is checking its backup schedule.`,
      [{ t: "Risk data", h: tbl(["Item", "Value"], [["Asset value", usd(AV)], ["Exposure factor per incident", `${EF}%`], ["Annualized rate of occurrence today", `${ARO} per year`], ["Rate of occurrence with the system", `${ARO2} per year`], ["Annual cost of the system", usd(C)]]) },
       { t: "Backup policy", h: tbl(["Item", "Value"], [["Backups run", `Every ${bk} hours`], ["Recovery point objective (RPO)", `${rpo} hours`]]) }],
      [num("Single loss expectancy", SLE, { why: `${usd(AV)} × ${EF}% = ${usd(SLE)}.` }),
       num("Annualized loss expectancy today", ALE, { why: `${usd(SLE)} × ${ARO} = ${usd(ALE)}.` }),
       num("Annualized loss expectancy with the system", ALE2, { why: `${usd(SLE)} × ${ARO2} = ${usd(ALE2)}.` }),
       sel("Is the system cost-justified?", ALE - ALE2 > C ? "Yes" : "No", ["Yes", "No"], `Annual loss reduction ${usd(ALE - ALE2)} ${ALE - ALE2 > C ? "exceeds" : "is less than"} the ${usd(C)} annual cost.`),
       num("Worst-case data loss, in hours", bk, { unit: "", tol: 0, why: `If failure hits just before the next backup, up to ${bk} hours of data is lost.` }),
       sel("Does the backup schedule meet the RPO?", bk <= rpo ? "Yes" : "No", ["Yes", "No"], bk <= rpo ? `${bk} hours of possible loss is within the ${rpo}-hour RPO.` : `${bk} hours of possible loss exceeds the ${rpo}-hour RPO; back up more often or replicate.`)],
      "SLE = asset value × exposure factor; ALE = SLE × ARO. RPO is about how much data you can lose; RTO is about how long you can be down.");
  }

  // =====================================================================
  // TCP
  // =====================================================================
  function tcpM1() {
    const co = CO(), BI = rnd(40, 250) * 10000, FT = R(BI * rnd(18, 26) / 100000) * 1000, muni = rnd(4, 40) * 500, life = rnd(4, 24) * 500, meals = rnd(6, 40) * 1000;
    const capL = pk([0, rnd(4, 30) * 1000]), xdep = rnd(10, 120) * 1000, bde = rnd(15, 80) * 1000, wo = R(bde * rnd(40, 90) / 100000) * 1000;
    const TI = BI + FT - muni + life + meals / 2 + capL - xdep + (bde - wo), tax = R(TI * 0.21);
    const rows = [["Net income per books", usd(BI)], ["Federal income tax expense", usd(FT)], ["Interest on municipal bonds", usd(muni)], ["Premiums on key-officer life insurance (corporation is beneficiary)", usd(life)], ["Business meals with clients", usd(meals)]];
    if (capL) rows.push(["Capital losses in excess of capital gains", usd(capL)]);
    rows.push(["Tax depreciation in excess of book depreciation", usd(xdep)], ["Bad debt expense per books (allowance method)", usd(bde)], ["Accounts actually written off", usd(wo)]);
    return sim("Schedule M-1 and corporate tax",
      `${co} is a calendar-year C corporation. Reconcile book income to taxable income.`,
      [{ t: "Book data", h: tbl(["Item", "Amount"], rows) }],
      [num("Nondeductible portion of meals", meals / 2, { why: `Client meals are 50% deductible: ${usd(meals)} × 50% = ${usd(meals / 2)}.` }),
       num("Net adjustment for bad debts", bde - wo, { signed: true, why: `Tax uses the direct write-off method: add back expense ${usd(bde)}, deduct write-offs ${usd(wo)} → +${usd(bde - wo)}.` }),
       num("Taxable income", TI, { why: `${usd(BI)} + tax ${usd(FT)} − muni ${usd(muni)} + life insurance ${usd(life)} + meals ${usd(meals / 2)}${capL ? ` + capital loss ${usd(capL)}` : ""} − depreciation ${usd(xdep)} + bad debts ${usd(bde - wo)} = ${usd(TI)}.` }),
       num("Regular tax liability", tax, { tol: 2, why: `${usd(TI)} × 21% = ${usd(tax)}.` }),
       sel("A C corporation's net capital loss is", "Carried back 3 years and forward 5 years as a short-term capital loss", ["Carried back 3 years and forward 5 years as a short-term capital loss", "Deductible up to $3,000 a year against ordinary income", "Carried forward indefinitely as a long-term loss", "Deductible in full against ordinary income"], "Corporations can't deduct capital losses against ordinary income; they carry them back 3 and forward 5 years.")],
      "Start from book net income, add back federal tax and nondeductible items, subtract tax-exempt income, then adjust for timing differences.");
  }

  function tcpPartner() {
    const nm = pk(PEOPLE), pct = pk([20, 25, 40, 50]), B0 = rnd(4, 80) * 1000, obi = rnd(40, 400) * 1000, ltcg = rnd(0, 60) * 500, tex = rnd(2, 20) * 500, nd = rnd(1, 12) * 500, dL = rnd(-10, 60) * 1000;
    const sh = x => R(x * pct / 100), b1 = B0 + sh(obi) + sh(ltcg) + sh(tex) + sh(dL);
    const big = Math.random() < 0.35, D = big ? R(b1 * rnd(105, 130) / 100000) * 1000 : R(b1 * rnd(30, 80) / 100000) * 1000;
    const gain = Math.max(0, D - b1), b2 = Math.max(0, b1 - D), b3 = Math.max(0, b2 - sh(nd));
    return sim("Partner basis",
      `${nm} owns ${pct}% of a general partnership and shares all items, including liabilities, ${pct}%. Compute ${nm}'s outside basis for the year. Distributions are cash, nonliquidating, with no hot assets or marketable securities.`,
      [{ t: "Partnership totals", h: tbl(["Item", "Total (100%)"], [["Ordinary business income", usd(obi)], ["Net long-term capital gain", usd(ltcg)], ["Tax-exempt interest income", usd(tex)], ["Nondeductible expenses", usd(nd)], [`${dL >= 0 ? "Increase" : "Decrease"} in partnership liabilities`, usd(Math.abs(dL))]]) },
       { t: `${nm}'s data`, h: tbl(["Item", "Amount"], [["Outside basis, January 1", usd(B0)], ["Cash distributed to " + nm, usd(D)]]) }],
      [num(`Share of ordinary business income on ${nm}'s K-1`, sh(obi), { why: `${pct}% × ${usd(obi)} = ${usd(sh(obi))}.` }),
       num("Basis before the distribution", b1, { why: `${usd(B0)} + income ${usd(sh(obi))} + LTCG ${usd(sh(ltcg))} + tax-exempt ${usd(sh(tex))} ${dL >= 0 ? "+" : "−"} liability share ${usd(Math.abs(sh(dL)))} = ${usd(b1)}.` }),
       num("Gain recognized on the distribution", gain, { why: gain ? `Cash ${usd(D)} exceeds basis ${usd(b1)} by ${usd(gain)}, taxed as capital gain.` : `Cash ${usd(D)} is within basis ${usd(b1)}, so no gain.` }),
       num("Outside basis, December 31", b3, { why: `${usd(b1)} − distribution ${usd(Math.min(D, b1))} − nondeductible expenses ${usd(Math.min(sh(nd), b2))} = ${usd(b3)}. Basis can't go below zero.` }),
       sel("A decrease in a partner's share of liabilities is treated as", "A deemed cash distribution", ["A deemed cash distribution", "A capital loss", "Ordinary income", "A contribution of property"], "Liability relief is a deemed cash distribution; an increase is a deemed contribution.")],
      "Order: increase for income and liability increases, reduce for distributions (gain if cash exceeds basis), then for losses and nondeductible items.");
  }

  function tcpScorp() {
    const nm = pk(PEOPLE), B0 = rnd(10, 60) * 1000, tex = rnd(1, 10) * 500, G = rnd(0, 20) * 1000; let nd = rnd(1, 8) * 500;
    const over = Math.random() < 0.2; if (over) nd = 0;
    const b1 = B0 + tex + G, D = R(b1 * (over ? 1.15 : pk([0.3, 0.5, 0.7])) / 1000) * 1000, gain = Math.max(0, D - b1), b2 = Math.max(0, b1 - D), b3 = Math.max(0, b2 - nd);
    const L = Math.random() < 0.3 && b3 > 4000 ? Math.max(1000, R(b3 * rnd(30, 90) / 100000) * 1000) : R((b3 + rnd(5, 40) * 1000) / 1000) * 1000, allowed = Math.min(L, b3), susp = L - allowed, end = b3 - allowed;
    return sim("S corporation shareholder basis",
      `${nm} is the sole shareholder of a calendar-year S corporation that has always been an S corporation (no accumulated E&P). ${nm} hasn't lent it money.`,
      [{ t: "Year data", h: tbl(["Item", "Amount"], [["Stock basis, January 1", usd(B0)], ["Ordinary business loss", usd(L)], ["Tax-exempt interest income", usd(tex)], ["Net long-term capital gain", usd(G)], ["Nondeductible expenses (fines)", usd(nd)], ["Cash distributions to " + nm, usd(D)]]) }],
      [num("Basis after increases", b1, { why: `${usd(B0)} + tax-exempt ${usd(tex)} + LTCG ${usd(G)} = ${usd(b1)}.` }),
       num("Taxable gain from the distribution", gain, { why: gain ? `Distribution ${usd(D)} exceeds basis ${usd(b1)}: ${usd(gain)} capital gain.` : `Distribution ${usd(D)} is within basis, so it's tax-free.` }),
       num("Ordinary loss deductible this year", allowed, { why: `After the distribution (${usd(b2)}) and nondeductible expenses (${usd(b3)}), only ${usd(allowed)} of basis is left for the loss.` }),
       num("Loss suspended and carried forward", susp, { why: `${usd(L)} − ${usd(allowed)} = ${usd(susp)}, usable once ${nm} has basis again.` }),
       num("Stock basis, December 31", end, { why: `${usd(b3)} − ${usd(allowed)} = ${usd(end)}.` })],
      "S corporation basis order: income items first, then distributions, then nondeductible expenses, then losses. Distributions are tested before losses, so losses are what get suspended.");
  }

  function tcpGift() {
    const nm = pk(PEOPLE), EX = 19000, son = rnd(25, 90) * 1000, dau = rnd(10, 70) * 1000, trust = rnd(20, 60) * 1000, tui = rnd(20, 60) * 1000, spouse = rnd(30, 150) * 1000, charity = rnd(10, 80) * 1000;
    const noSplit = Math.max(0, son - EX) + Math.max(0, dau - EX) + trust, split = Math.max(0, son / 2 - EX) + Math.max(0, dau / 2 - EX) + trust / 2;
    return sim("Gift tax",
      `${nm} is married to a U.S. citizen and made the gifts below in 2026. ${nm} has made no taxable gifts before. The 2026 annual exclusion is $19,000 per donee, and the basic exclusion amount is $15,000,000.`,
      [{ t: "2026 gifts", h: tbl(["Gift", "Amount"], [["Cash to son", usd(son)], ["Stock to daughter (fair market value)", usd(dau)], ["Cash to an irrevocable trust; income accumulates until a grandchild turns 25", usd(trust)], ["Tuition paid directly to a nephew's university", usd(tui)], ["Cash to spouse", usd(spouse)], ["Cash to a qualified public charity", usd(charity)]]) }],
      [num("Taxable gifts without gift splitting", noSplit, { why: `Son ${usd(Math.max(0, son - EX))} + daughter ${usd(Math.max(0, dau - EX))} + trust ${usd(trust)} (no exclusion). Tuition paid directly, the spouse gift and charity are fully excluded or deducted.` }),
       num(`${nm}'s taxable gifts if the spouse consents to splitting`, split, { why: `Each spouse is treated as giving half: son ${usd(Math.max(0, son / 2 - EX))} + daughter ${usd(Math.max(0, dau / 2 - EX))} + trust ${usd(trust / 2)} = ${usd(split)}.` }),
       sel("Why the trust gift gets no annual exclusion", "It's a gift of a future interest", ["It's a gift of a future interest", "Gifts to trusts are never taxable", "Grandchildren can't receive excluded gifts", "It exceeds $19,000"], "The annual exclusion only applies to present interests; the grandchild can't use the money now."),
       sel("Gift tax payable for 2026", "None; the unified credit covers it", ["None; the unified credit covers it", "40% of the taxable gifts", "18% of the taxable gifts", "None, and no return is needed"], "Taxable gifts use up part of the $15,000,000 basic exclusion. A Form 709 is still required.")],
      "Work each gift: exclusions (annual, tuition and medical paid directly), deductions (marital, charitable), then future interests that get no annual exclusion.");
  }

  // ---------- which drill? ----------
  const first = Object.keys(TOPICS)[0];
  const SETS = { risk: [audMateriality, audSampling, audBankRec, audReports], bonds: [farBond, farLease, farTax, farRevenue], cl: [farBond, farLease, farTax, farRevenue],
    ind: [regReturn, regProperty, regLikeKind, regContracts], man: [barCVP, barVariance, barRatios, barCapital], itgc: [iscAccess, iscControls, iscSOC, iscRiskCalc], ent: [tcpM1, tcpPartner, tcpScorp, tcpGift] };
  const hit = SETS[first] ? [null, SETS[first]] : null;
  if (!hit) return;
  const SIMS = hit[1];
  Object.defineProperty(GEN, "sim", { value: SIMS.map(g => () => g()), enumerable: false, configurable: true });
  Object.defineProperty(TOPICS, "sim", { value: "Simulation", enumerable: false, configurable: true });
  window.__SIMS = SIMS; // exposed for testing

  // ---------- styles ----------
  const css = document.createElement("style");
  css.textContent = `
.sim-ex{margin:6px 0 16px;border:1px solid var(--line);border-radius:10px;background:var(--paper);overflow:hidden}
.sim-tabs{display:flex;flex-wrap:wrap;gap:2px;padding:6px 6px 0;border-bottom:1px solid var(--line);background:var(--card)}
.sim-tabs button{font:600 .78rem var(--mono,monospace);letter-spacing:.02em;border:1px solid transparent;border-bottom:0;background:transparent;color:var(--muted);padding:7px 10px;border-radius:7px 7px 0 0;cursor:pointer;margin-bottom:-1px}
.sim-tabs button[aria-selected="true"]{background:var(--paper);color:var(--ink);border-color:var(--line)}
.sim-doc{padding:12px 14px;font-size:.92rem}
.sim-doc ul,.sim-doc ol{margin:4px 0;padding-left:20px}.sim-doc li{margin:3px 0}
.sim-doc .note{margin:0 0 8px}
.sim-t{width:100%;border-collapse:collapse;font-size:.86rem;min-width:280px}
.sim-t th{font:600 .68rem var(--mono,monospace);text-transform:uppercase;letter-spacing:.05em;color:var(--muted);text-align:left;padding:6px 8px;border-bottom:1px solid var(--line);vertical-align:bottom}
.sim-t td{padding:6px 8px;border-bottom:1px solid var(--rule);vertical-align:top}
.sim-t td.n{font-family:var(--mono,monospace);text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.sim-t tr.tot td{font-weight:700;border-top:1.5px solid var(--ink)}
.sim-parts{display:flex;flex-direction:column;gap:8px;margin:0;padding:0;list-style:none}
.sim-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(170px,240px);gap:6px 12px;align-items:center;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--card)}
.sim-row.ok{border-color:var(--good);background:var(--good-soft)}.sim-row.no{border-color:var(--bad);background:var(--bad-soft)}
.sim-lb{font-size:.94rem;font-weight:500;display:flex;gap:8px;align-items:baseline}
.sim-n{font:600 .72rem var(--mono,monospace);color:var(--accent);flex:none}
.sim-in{display:flex;align-items:center;gap:6px;min-width:0}
.sim-in span{font:600 1rem var(--mono,monospace);color:var(--muted)}
.sim-in input,.sim-in select{width:100%;min-width:0;font:500 .92rem var(--mono,monospace);color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:8px;padding:8px 9px}
.sim-in input{text-align:right;font-variant-numeric:tabular-nums}
.sim-in select{font-family:var(--body,system-ui);font-size:.88rem}
.sim-in select.fu{width:auto;flex:none}
.sim-fb{grid-column:1/-1;font-size:.86rem;color:var(--ink)}
.sim-fb b{font-family:var(--mono,monospace)}
.sim-fb .x{color:var(--muted)}
.sim-ans{margin:4px 0 6px;padding-left:20px;font-size:.9rem}
.sim-why{margin:6px 0 0;padding-left:20px;font-size:.92rem;display:flex;flex-direction:column;gap:5px}
.sim-score{font:600 .78rem var(--mono,monospace);color:var(--muted);margin-left:auto}
.modes button.simb::after{content:"NEW";font:700 .58rem var(--mono,monospace);margin-left:6px;padding:1px 4px;border-radius:4px;background:var(--accent-soft,rgba(0,0,0,.08));color:var(--accent);vertical-align:2px}
.modes button.simb[aria-pressed="true"]::after{background:rgba(255,255,255,.25);color:inherit}
@media (max-width:560px){.sim-row{grid-template-columns:minmax(0,1fr)}.sim-lb{font-size:.92rem}}`;
  document.head.appendChild(css);

  // ---------- rendering ----------
  const parseN = v => { const s = String(v).trim(); if (!s) return NaN; const neg = /^\(.*\)$/.test(s) || /^[-−–]/.test(s); const n = parseFloat(s.replace(/[$,%\s()−–\-x]/gi, "").replace(/years?|yrs?/i, "")); return isFinite(n) ? (neg ? -1 : 1) * n : NaN; };
  function inputFor(p, i) {
    if (p.type === "sel") return `<select id="sp${i}" aria-label="Answer ${i + 1}"><option value="">Select…</option>${p.opts.map(o => `<option>${esc(o)}</option>`).join("")}</select>`;
    const pre = p.unit === "$" ? "<span>$</span>" : "", post = p.unit === "%" ? "<span>%</span>" : p.unit === "yr" ? "<span>yrs</span>" : "";
    const inp = `<input id="sp${i}" inputmode="decimal" autocomplete="off" placeholder="${p.signed ? "e.g. −1,250" : "0"}" aria-label="Answer ${i + 1}">`;
    return p.type === "vr" ? `${pre}${inp}<select class="fu" id="sf${i}" aria-label="Favorable or unfavorable ${i + 1}"><option value="">F/U</option><option value="F">F</option><option value="U">U</option></select>` : pre + inp + post;
  }
  function renderSim() {
    const c = cur, ex = c.ex || [];
    card.innerHTML = `${eyebrow(c.label)}<div class="prompt">${c.q}</div>
      <div class="sim-ex"><div class="sim-tabs" role="tablist">${ex.map((e, i) => `<button type="button" role="tab" aria-selected="${i === 0}" data-t="${i}">${e.t}</button>`).join("")}</div>${ex.map((e, i) => `<div class="sim-doc" role="tabpanel" ${i ? "hidden" : ""}>${e.h}</div>`).join("")}</div>
      <ol class="sim-parts">${c.parts.map((p, i) => `<li class="sim-row" id="sr${i}"><div class="sim-lb"><span class="sim-n">${String(i + 1).padStart(2, "0")}</span><span>${p.label.replace(/^\d+\.\s/, "")}</span></div><div class="sim-in">${inputFor(p, i)}</div><div class="sim-fb" id="sb${i}" hidden></div></li>`).join("")}</ol>
      ${c.parts.some(p => p.signed) ? `<p class="note" style="margin:8px 0 0">Enter decreases, losses and amounts owed as negatives.</p>` : ""}
      <div class="actions"><span class="spacer"></span><button class="btn" id="show" type="button">Show answer</button><button class="btn primary" id="go" type="button">Check all</button></div><div id="out"></div>`;
    const tabs = [...card.querySelectorAll(".sim-tabs button")], panes = [...card.querySelectorAll(".sim-doc")];
    tabs.forEach(t => t.onclick = () => { tabs.forEach(x => x.setAttribute("aria-selected", x === t)); panes.forEach((p, i) => p.hidden = i !== +t.dataset.t); });
    if (ex.length < 2) card.querySelector(".sim-tabs").hidden = true;
    const fields = c.parts.map((p, i) => document.getElementById("sp" + i));
    fields.forEach((el, i) => { if (el.tagName === "INPUT") el.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); if (done) return next(); const nx = document.getElementById("sf" + i) || fields[i + 1]; nx ? nx.focus() : grade(false); } }; });
    const go = document.getElementById("go"), show = document.getElementById("show");
    go.onclick = () => done ? next() : grade(false);
    show.onclick = () => { if (!done) grade(true); };
  }
  function grade(revealed) {
    const c = cur, out = document.getElementById("out");
    if (!revealed) {
      const any = c.parts.some((p, i) => document.getElementById("sp" + i).value.trim());
      if (!any) { out.innerHTML = `<div class="fb"><p class="note">Fill in at least one answer, or use Show answer.</p></div>`; return; }
    }
    let right = 0;
    c.parts.forEach((p, i) => {
      const el = document.getElementById("sp" + i), fb = document.getElementById("sb" + i), row = document.getElementById("sr" + i);
      let ok = false;
      if (!revealed) {
        if (p.type === "sel") ok = el.value === p.ans;
        else { const v = parseN(el.value); ok = isFinite(v) && Math.abs(v - p.ans) <= p.tol + 1e-9; if (p.type === "vr") ok = ok && document.getElementById("sf" + i).value === p.fu; }
      }
      if (ok) right++;
      el.disabled = true; const fu = document.getElementById("sf" + i); if (fu) fu.disabled = true;
      if (!revealed) row.classList.add(ok ? "ok" : "no");
      fb.hidden = false;
      fb.innerHTML = ok ? `✓ ${p.why}` : `<span class="x">${revealed ? "" : "✗ "}Answer:</span> <b>${shown(p)}</b>${p.why ? ` · ${p.why}` : ""}`;
    });
    done = true;
    const all = !revealed && right === c.parts.length;
    record(all);
    const n = c.parts.length;
    out.innerHTML = `<div class="fb ${revealed ? "" : all ? "good" : "bad"}"><h3>${revealed ? "Here are the answers" : all ? `All ${n} parts correct` : `${right} of ${n} parts correct`}</h3><p>${c.w}</p>${!revealed && !all ? `<p class="note">A simulation counts as correct only when every part is right. It's saved to your misses so you can redo it.</p>` : ""}</div>`;
    const go = document.getElementById("go"), show = document.getElementById("show");
    show.hidden = true; go.textContent = "Next simulation →"; go.focus({ preventScroll: true });
    out.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  const baseDisplay = display;
  display = function () { if (cur && cur.kind === "sim") { cur.topic = "sim"; return renderSim(); } return baseDisplay.apply(this, arguments); };

  // ---------- mode button ----------
  const modes = document.querySelector(".modes");
  if (modes) {
    const b = document.createElement("button");
    b.type = "button"; b.dataset.mode = "sim"; b.className = "simb"; b.textContent = "Simulations";
    b.setAttribute("aria-pressed", "false"); b.title = "Exam-style, multi-part task-based simulations";
    b.onclick = () => {
      S.mode = "sim"; if (typeof redoQ !== "undefined") redoQ = null;
      if (typeof persist === "function") persist(); if (typeof updRedoBtn === "function") updRedoBtn();
      document.querySelectorAll(".modes button").forEach(x => x.setAttribute("aria-pressed", x === b)); next();
    };
    modes.appendChild(b);
    let savedMode = null; try { savedMode = typeof store !== "undefined" ? store.get().mode : null; } catch (e) {}
    if (savedMode === "sim") b.onclick();
  }
  if (typeof renderMissed === "function") renderMissed();
})();
