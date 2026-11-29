/* I Learn English Here — News article engine
   Tap-to-see word meanings · Listen button · Stop and think · 3-question quick check
   · Write-your-own check · Worksheet download for an email · In-article ad slots
   © I Learn English Here · an Online Business Awareness project */
(function () {
  "use strict";
  /* AdSense: auto ads already run on every page. To add fixed in-article units,
     create an "In-article" ad unit in AdSense and paste its slot number here. */
  var AD_CLIENT = "ca-pub-7046048459108768";
  var AD_SLOT_IN_ARTICLE = "";            // e.g. "1234567890" — leave empty = auto ads only
  /* Leads go to the same Google Apps Script as Site Pulse (it must handle k:"lead"). */
  var LEAD_EP = "https://script.google.com/macros/s/AKfycbyKDp7kVVLgZ_XQ4iWl63mBRnwCUk4WX9GvMXUiSfctos9s_RuTRt3xO1hLQqgDyGBq/exec";

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function I() { return window.ILEH || null; }
  function say(t, rate) {
    var i = I(); if (i && i.speak) return i.speak(t, rate);
    if (!("speechSynthesis" in window)) return;
    speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(String(t).replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, " ")); u.lang = "en-GB"; u.rate = rate || 0.95; speechSynthesis.speak(u);
  }
  function track(a, b) { try { if (window.obaTrack) window.obaTrack(a, b || ""); } catch (e) {} }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* ---------- tap-to-see meanings ---------- */
  var pop = null, cur = null;
  function closePop() { if (pop) pop.remove(); pop = null; if (cur) { cur.classList.remove("on"); cur.setAttribute("aria-expanded", "false"); } cur = null; }
  function openPop(w) {
    if (cur === w) return closePop();
    closePop(); cur = w; w.classList.add("on"); w.setAttribute("aria-expanded", "true");
    pop = document.createElement("div"); pop.className = "nw-pop"; pop.setAttribute("role", "tooltip");
    pop.innerHTML = "<b>" + esc(w.dataset.word || w.textContent) + "</b> — " + esc(w.dataset.m) + (w.dataset.ex ? '<span class="ex">' + esc(w.dataset.ex) + "</span>" : "") + '<br><button type="button">🔊 Hear it</button>';
    document.body.appendChild(pop);
    var r = w.getBoundingClientRect(), pw = pop.offsetWidth, x = Math.min(Math.max(8, r.left + window.scrollX + r.width / 2 - pw / 2), window.scrollX + document.documentElement.clientWidth - pw - 8);
    pop.style.left = x + "px"; pop.style.top = (r.bottom + window.scrollY + 8) + "px";
    pop.querySelector("button").onclick = function (e) { e.stopPropagation(); say((w.dataset.word || w.textContent) + ". " + (w.dataset.ex || ""), 0.85); };
    track("news word", w.dataset.word || w.textContent);
  }
  function words() {
    $$(".w").forEach(function (w) {
      w.setAttribute("type", "button"); w.setAttribute("aria-expanded", "false");
      w.addEventListener("click", function (e) { e.stopPropagation(); openPop(w); });
    });
    document.addEventListener("click", function (e) { if (pop && !pop.contains(e.target)) closePop(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closePop(); });
    window.addEventListener("resize", closePop);
  }

  /* ---------- listen buttons ---------- */
  function listen() {
    $$("[data-listen]").forEach(function (b) {
      var label = b.innerHTML, playing = false;
      b.addEventListener("click", function () {
        if (playing) { try { speechSynthesis.cancel(); } catch (e) {} playing = false; b.innerHTML = label; return; }
        var text = b.dataset.listen.split(",").map(function (id) { var el = document.getElementById(id.trim()); return el ? (el.innerText || el.textContent) : ""; }).join(". ");
        var u = say(text, 0.95); playing = true; b.innerHTML = "⏹ Stop";
        var done = function () { playing = false; b.innerHTML = label; };
        if (u) { var o = u.onend; u.onend = function (e) { done(); if (o) o(e); }; } else setTimeout(done, 1500);
        track("news listen", b.dataset.listen);
      });
    });
    $$("[data-say]").forEach(function (b) { b.addEventListener("click", function () { say(b.dataset.say, 0.85); }); });
  }

  /* ---------- stop and think ---------- */
  function reveals() {
    $$("[data-reveal]").forEach(function (b) {
      b.addEventListener("click", function () { var t = document.getElementById(b.dataset.reveal); if (t) { t.hidden = !t.hidden; b.setAttribute("aria-expanded", String(!t.hidden)); } track("news reveal", b.dataset.reveal); });
    });
  }

  /* ---------- quick check ---------- */
  function quiz() {
    var box = $("#nwQuiz"); if (!box) return;
    var qs = $$(".nw-q", box), got = 0, answered = 0, topic = box.dataset.topic || "news";
    qs.forEach(function (q) {
      var right = q.dataset.a;
      $$(".nw-opts button", q).forEach(function (btn) {
        btn.addEventListener("click", function () {
          if (q.dataset.done) return; q.dataset.done = "1"; answered++;
          var ok = btn.dataset.v === right; if (ok) got++;
          $$(".nw-opts button", q).forEach(function (x) { x.disabled = true; if (x.dataset.v === right) x.classList.add("ok"); });
          if (!ok) btn.classList.add("no");
          $(".nw-fb", q).innerHTML = (ok ? "✅ Right! " : "❌ Not quite. ") + q.dataset.why;
          var i = I(); if (i && i.log) i.log(topic, ok);
          if (answered === qs.length) {
            $("#nwScore").innerHTML = '<span class="nw-score">You scored ' + got + " / " + qs.length + ".</span> " + (got === qs.length ? "Brilliant — you got it! Now try the worksheet below." : "Read the grammar box again, then try the worksheet below.");
            track("news quiz finished", got);
          }
        });
      });
    });
  }

  /* ---------- write your own sentence ---------- */
  function writer() {
    var b = $("#nwCheck"); if (!b) return;
    b.addEventListener("click", function () {
      var t = ($("#nwMine").value || "").trim(), out = $("#nwMineFb");
      if (t.length < 12) { out.innerHTML = "✍️ Write a full sentence first."; return; }
      var has = /\b(should|shouldn['’]t|should not)\s+have\s+([a-z]+)/i.exec(t);
      if (!has) { out.innerHTML = "🤔 I can't see <b>should have</b> + past participle. Example: <i>When I started learning English, I should have <b>listened</b> to more music.</i>"; return; }
      var pp = has[2].toLowerCase(), irr = { go: "gone", do: "done", speak: "spoken", take: "taken", write: "written", see: "seen", eat: "eaten", be: "been", begin: "begun", give: "given", get: "got", learn: "learnt", study: "studied", read: "read", buy: "bought", bring: "brought", know: "known", make: "made", practise: "practised", practice: "practised", watch: "watched", listen: "listened", ask: "asked", start: "started", try: "tried", use: "used", sing: "sung" };
      if (irr[pp] && irr[pp] !== pp) { out.innerHTML = "⚠️ Nearly! After <b>should have</b> use the past participle: <b>" + irr[pp] + "</b>, not <b>" + esc(pp) + "</b>."; var i = I(); if (i && i.log) i.log("should-have", false); return; }
      out.innerHTML = "✅ Great sentence. <b>should have " + esc(pp) + "</b> — that's the pattern! Share it with a friend who is learning too.";
      var j = I(); if (j && j.log) j.log("should-have", true); track("news sentence", "ok");
    });
  }

  /* ---------- worksheet for an email ---------- */
  function gate() {
    $$(".nw-gate").forEach(function (g) {
      var key = "ileh.news.gate", f = $("form", g);
      try { if (localStorage.getItem(key)) g.classList.add("unlocked"); } catch (e) {}
      if (!f) return;
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        var em = ($("input[type=email]", f).value || "").trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) { $(".err", g).textContent = "Please type a real email address."; return; }
        if (!$("input[type=checkbox]", f).checked) { $(".err", g).textContent = "Please tick the box so we can email you."; return; }
        var body = JSON.stringify({ k: "lead", h: location.hostname, em: em, src: g.dataset.src || "news", pg: location.pathname, t: new Date().toISOString() });
        try { if (navigator.sendBeacon) navigator.sendBeacon(LEAD_EP, new Blob([body], { type: "text/plain" })); else fetch(LEAD_EP, { method: "POST", mode: "no-cors", body: body }); } catch (x) {}
        try { localStorage.setItem(key, "1"); } catch (x) {}
        g.classList.add("unlocked"); track("worksheet unlocked", g.dataset.src || "");
      });
    });
    $$("a[data-dl]").forEach(function (a) { a.addEventListener("click", function () { track("download", a.dataset.dl); }); });
  }

  /* ---------- in-article ad slots ---------- */
  function ads() {
    if (!AD_SLOT_IN_ARTICLE) return;   // auto ads only until a slot number is set
    $$(".nw-ad[data-ad]").forEach(function (box) {
      box.innerHTML = '<span class="lbl">Advertisement</span><ins class="adsbygoogle" style="display:block;text-align:center" data-ad-layout="in-article" data-ad-format="fluid" data-ad-client="' + AD_CLIENT + '" data-ad-slot="' + AD_SLOT_IN_ARTICLE + '"></ins>';
      try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
    });
  }

  function share() {
    var b = $("#nwShare"); if (!b) return;
    b.addEventListener("click", function () { var i = I(); if (i && i.openShare) i.openShare(b.dataset.text || document.title + " "); else if (navigator.share) navigator.share({ title: document.title, url: location.href }); });
  }

  function init() { words(); listen(); reveals(); quiz(); writer(); gate(); ads(); share(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
