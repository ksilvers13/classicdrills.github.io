var SHEET_URL = "https://script.google.com/macros/s/AKfycbwSxV-NHVT7AO1TBizdA6LS1GLosx7EjlVPxAglOS42aAY2my-pfLpuEbksraxLENIF8w/exec";
(function () {
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[^\s]+\/exec$/.test(SHEET_URL)) return;
  var KEYS = ["debitDrill", "periodEndDrill", "formulaDrill", "farDrill", "taxDrill", "audDrill", "regDrill", "barDrill", "iscDrill", "tcpDrill"];
  var vid = null;
  try {
    vid = localStorage.getItem("hubVid");
    if (!vid || !/^v[0-9a-f]{16,40}$/.test(vid)) {
      var b = new Uint8Array(10); crypto.getRandomValues(b);
      vid = "v" + Array.prototype.map.call(b, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
      localStorage.setItem("hubVid", vid);
    }
  } catch (e) { return; }
  function num(v) { v = Number(v); return isFinite(v) && v > 0 ? Math.floor(v) : 0; }
  function totals() {
    var a = 0, c = 0;
    KEYS.forEach(function (k) {
      try { var s = JSON.parse(localStorage.getItem(k) || "{}"); a += num(s.life); c += num(s.lifeOk); } catch (e) {}
    });
    return { a: a, c: c };
  }
  var lastA = -1, lastC = -1;
  function send(view) {
    var t = totals();
    if (!view && t.a === lastA && t.c === lastC) return;
    lastA = t.a; lastC = t.c;
    var body = JSON.stringify({ action: "visit", vid: vid, view: !!view, a: t.a, c: t.c });
    try { if (navigator.sendBeacon && navigator.sendBeacon(SHEET_URL, body)) return; } catch (e) {}
    try { fetch(SHEET_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: body, keepalive: true }); } catch (e) {}
  }
  send(true);
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") send(false); });
  window.addEventListener("pagehide", function () { send(false); });
})();
