/* I Learn English Here — Podcast Lesson player
   One page plays any episode as a full lesson: podcast-lesson.html?ep=EPISODE_ID[&m=transcript|dictation|shadow|cards|teacher]
   Data: podcast/episodes.json (audio, title, cover) + podcast/lessons.json (lesson content) + podcast/transcripts/ID.json ([[seconds,"line"],…])
   Progress and writing are stored only on the learner's device.
   © I Learn English Here · an Online Business Awareness project */
(function () {
  "use strict";
  var qs = new URLSearchParams(location.search), EP = qs.get("ep"), MODE = qs.get("m") || "lesson";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var head = $("#head"), view = $("#view"), au = $("#au"), modes = $("#modes");
  var E = null, L = null, TX = [], ALL = null, LESSONS = null;
  var SKN = { L: "👂 Listening", V: "🔤 Vocabulary", S: "🗣️ Speaking", W: "✍️ Writing", G: "🧩 Grammar", R: "📖 Reading" };
  var SKEY = "ileh.pl." + EP;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function sec(t) { if (typeof t === "number") return t; var p = String(t || "0").split(":"); return p.length > 1 ? (+p[0]) * 60 + (+p[1]) : +p[0]; }
  function mmss(s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ":" + ("0" + s % 60).slice(-2); }
  function store() { try { return JSON.parse(localStorage.getItem(SKEY)) || {}; } catch (e) { return {}; } }
  function keep(k, v) { var d = store(); d[k] = v; try { localStorage.setItem(SKEY, JSON.stringify(d)); } catch (e) {} }
  function log(topic, ok) { try { if (topic && window.ILEH && ILEH.log) ILEH.log(topic, ok); } catch (e) {} }
  function say(text, rate) {
    if (!("speechSynthesis" in window)) return; speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(String(text).replace(/\p{Extended_Pictographic}/gu, " ")); u.lang = "en-GB"; u.rate = rate || 0.9;
    var v = speechSynthesis.getVoices().filter(function (x) { return /en-GB/i.test(x.lang); })[0]; if (v) u.voice = v;
    speechSynthesis.speak(u);
  }

  /* ---------- audio: play one part of the episode ---------- */
  var stopAt = null;
  function lineEnd(i) { return i + 1 < TX.length ? TX[i + 1][0] : (au.duration || TX[i][0] + 6); }
  function playRange(t0, t1) { stopAt = t1 || null; au.currentTime = Math.max(0, t0 - 0.15); var p = au.play(); if (p && p.catch) p.catch(function () {}); }
  function playLine(i) { playRange(TX[i][0], lineEnd(i)); }
  function lineAt(t) { var i = 0; for (var k = 0; k < TX.length; k++) { if (TX[k][0] <= t + 0.05) i = k; else break; } return i; }
  au.addEventListener("timeupdate", function () {
    if (stopAt && au.currentTime >= stopAt) { au.pause(); stopAt = null; }
    var cur = view.querySelector(".tx-line.on"), i = lineAt(au.currentTime), el = view.querySelector('.tx-line[data-i="' + i + '"]');
    if (el && el !== cur) { if (cur) cur.classList.remove("on"); el.classList.add("on"); if ($("#follow") && $("#follow").checked) el.scrollIntoView({ block: "center", behavior: "smooth" }); }
  });
  $("#player").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.dataset.sp) { au.playbackRate = +b.dataset.sp; this.querySelectorAll("[data-sp]").forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); }
    if (b.dataset.back) au.currentTime = Math.max(0, au.currentTime - 5);
  });
  function hearBtn(t, label) { return '<button type="button" class="hear" data-t="' + sec(t) + '">🎧 ' + (label || "Hear it") + " (" + mmss(sec(t)) + ")</button>"; }
  view.addEventListener("click", function (e) {
    var h = e.target.closest(".hear"); if (h) { var t = +h.dataset.t, i = lineAt(t); playRange(TX.length ? TX[i][0] : t, TX.length ? lineEnd(Math.min(i + 1, TX.length - 1)) : t + 8); }
    var s = e.target.closest("[data-say]"); if (s) say(s.dataset.say);
  });

  /* ---------- header ---------- */
  function drawHead() {
    document.title = (L.short || E.title) + " — Podcast Lesson | I Learn English Here";
    var cov = E.cover || "podcast/covers/show-learn-english.svg";
    var src = (E.sources || []).map(function (s) { return '<a href="' + esc(s.url) + '" rel="noopener" target="_blank">▶️ ' + esc(s.title) + "</a>"; }).join("");
    var d = L.levelD || 3, dots = "●●●●●●".slice(0, d) + "○○○○○○".slice(0, 6 - d);
    head.innerHTML = '<div class="pl-head"><img src="' + esc(cov) + '" alt="" width="300" height="300"><div>' +
      '<span class="tag">🎧 Podcast Lesson · ' + esc(L.series || "") + "</span>" +
      "<h1>" + esc(L.short || E.title) + "</h1>" +
      '<p class="meta"><b>' + esc(L.level) + '</b> <span title="Difficulty ' + d + ' of 6">' + dots + "</span> · " + esc(E.length || "") + " episode · about " + esc(L.minutes || 30) + " min lesson</p>" +
      '<p class="skills">' + (L.skills || "LV").split("").map(function (k) { return "<span>" + (SKN[k] || k) + "</span>"; }).join("") + "</p>" +
      "<p>" + esc(L.about || E.summary || "") + "</p>" +
      (src ? '<details class="src"><summary>Watch the original videos</summary>' + src + "</details>" : "") +
      "</div></div>";
    var cn = document.querySelector('link[rel="canonical"]'); if (cn) cn.href = "https://ilearnenglishhere.academy/podcast-lesson.html?ep=" + encodeURIComponent(EP);
    au.src = E.audio; $("#player").hidden = false; modes.hidden = false;
  }

  /* ---------- LESSON mode ---------- */
  var score = { ok: 0, n: 0 };
  function mark(ok) { score.n++; if (ok) score.ok++; var b = $("#score"); if (b) b.textContent = score.ok + " / " + score.n; }
  function mcq(id, q, opts, ans, topic, after) {
    return '<div class="q" data-q="' + id + '" data-a="' + ans + '"' + (topic ? ' data-topic="' + esc(topic) + '"' : "") + "><p>" + esc(q) + '</p><div class="opts">' +
      opts.map(function (o, i) { return '<button type="button" data-o="' + i + '">' + esc(o) + "</button>"; }).join("") + '</div><div class="why" hidden>' + (after || "") + "</div></div>";
  }
  function step(n, icon, title, body, open) {
    return '<details class="step"' + (open ? " open" : "") + ' data-step="' + n + '"><summary><span class="n">' + n + "</span>" + icon + " " + esc(title) + '<span class="done">✓</span></summary><div class="body">' + body + "</div></details>";
  }
  function lessonView() {
    score = { ok: 0, n: 0 };
    var h = '<div class="scorebar">⭐ Score: <b id="score">0 / 0</b> <span>Answer, then press 🎧 to hear the proof.</span></div>', n = 0;
    // 1 before you listen
    var b1 = (L.context ? '<div class="ctx"><b>🌍 Context</b><p>' + esc(L.context) + "</p></div>" : "") +
      (L.predict ? '<div class="poll"><p><b>🤔 Guess first:</b> ' + esc(L.predict.q) + '</p><div class="opts">' + L.predict.o.map(function (o) { return '<button type="button" class="pick">' + esc(o) + "</button>"; }).join("") + '</div><p class="soft">There is no wrong answer — listen and find out.</p></div>' : "");
    h += step(++n, "🤔", "Before you listen", b1, true);
    // 2 key words
    var b2 = '<p class="soft">Learn these first. 🔊 = hear the word · 🎧 = hear it in the episode.</p><div class="words">' + (L.words || []).map(function (w) {
      return '<div class="word"><b>' + esc(w.w) + '</b> <button type="button" class="mini" data-say="' + esc(w.w) + '" aria-label="Say it">🔊</button><p>' + esc(w.m) + '</p><p class="ex">“' + esc(w.ex) + "”</p>" + (w.t != null ? hearBtn(w.t) : "") + "</div>";
    }).join("") + "</div>";
    h += step(++n, "🔤", "Key words (" + (L.words || []).length + ")", b2);
    // 3 gist
    var b3 = '<p class="soft">Play the whole episode once. Don\'t stop — just get the big picture.</p>' + (L.gist || []).map(function (g, i) { return mcq("g" + i, g.q, g.o, g.a, null, g.why ? esc(g.why) : ""); }).join("");
    h += step(++n, "👂", "Listen 1 — the big picture", b3);
    // 4 detail true/false
    var b4 = '<p class="soft">Listen again. True or false?</p>' + (L.detail || []).map(function (d, i) {
      return mcq("d" + i, d.s, ["✅ True", "❌ False"], d.a ? 0 : 1, null, esc(d.why || "") + " " + (d.t != null ? hearBtn(d.t, "Hear the proof") : ""));
    }).join("");
    h += step(++n, "🔎", "Listen 2 — the details", b4);
    // 5 gaps
    var b5 = '<p class="soft">Choose the word the speakers used.</p>' + (L.gaps || []).map(function (g, i) {
      return mcq("p" + i, g.s.replace("___", "______"), g.o, g.a, null, "✔ " + esc(g.s.replace("___", g.o[g.a])) + " " + (g.t != null ? hearBtn(g.t) : ""));
    }).join("");
    if (L.gaps && L.gaps.length) h += step(++n, "🧩", "Words in context", b5);
    // 6 british
    if (L.brit && L.brit.length) h += step(++n, "🇬🇧", "What Brits say — and what they mean", '<div class="brit">' + L.brit.map(function (b) {
      return '<button type="button" class="flip"><span class="f">💬 “' + esc(b.say) + '”</span><span class="b">👉 ' + esc(b.mean) + "</span></button>";
    }).join("") + '</div><p class="soft">Tap a card to see the meaning. Then say the phrase out loud 3 times.</p>');
    // 7 grammar
    var g = L.grammar;
    if (g) h += step(++n, "🧠", "Grammar spotlight: " + g.title, '<div class="formula">' + esc(g.formula) + "</div><p>" + esc(g.explain) + "</p><ul>" + (g.examples || []).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" +
      (g.practice || []).map(function (p, i) { return mcq("gr" + i, p.q, p.o, p.a, g.topic, esc(p.why || "")); }).join("") + (g.topic ? '<p class="soft">Need more? <a href="coach.html?topic=' + esc(g.topic) + '">Practise this with the Coach →</a></p>' : ""));
    // 8 speak
    if (L.speak && L.speak.length) h += step(++n, "🗣️", "Speak", '<p class="soft">Answer out loud for 30 seconds each. Use at least 2 key words. Studying with a friend? Ask each other.</p><ol class="talk">' + L.speak.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + '</ol><p><button type="button" class="btn" data-goto="shadow">🗣️ Practise the speakers\' lines (Shadowing) →</button></p>');
    // 9 write
    if (L.write) {
      var saved = store().write || "";
      h += step(++n, "✍️", "Write", "<p>" + esc(L.write.task) + "</p>" + (L.write.frame ? '<p class="soft">Help: ' + L.write.frame.map(esc).join(" · ") + "</p>" : "") +
        '<textarea id="pl-write" rows="7" aria-label="My writing">' + esc(saved) + '</textarea><p class="soft"><span id="wc">0</span> words · aim for ' + (L.write.min || 60) + '+ · saved on this device <button type="button" class="mini" id="wdl">⬇️ Download</button></p>');
    }
    // 10 finish
    h += step(++n, "🏁", "Finish", '<div id="fin"></div>');
    view.innerHTML = h;
    var ta = $("#pl-write"); if (ta) { var cnt = function () { $("#wc").textContent = (ta.value.trim().match(/\S+/g) || []).length; }; cnt(); ta.addEventListener("input", function () { cnt(); keep("write", ta.value); }); $("#wdl").onclick = function () { dl("my-writing-" + EP + ".txt", "I Learn English Here — Podcast Lesson\n" + (L.short || E.title) + "\n\n" + L.write.task + "\n\n" + ta.value); }; }
    view.querySelectorAll("details.step").forEach(function (d) { d.addEventListener("toggle", function () { if (d.open && d.dataset.step == n) finish(); }); });
  }
  function finish() {
    var pct = score.n ? Math.round(100 * score.ok / score.n) : 0, d = store();
    d.best = Math.max(d.best || 0, pct); d.done = 1; try { localStorage.setItem(SKEY, JSON.stringify(d)); } catch (e) {}
    var nxt = nextEp(), msg = pct >= 80 ? "🎉 Brilliant — you're ready for the next episode." : pct >= 50 ? "👍 Good. Listen once more with the transcript, then try Dictation." : "💪 Keep going: open the Transcript, read and listen together, then answer again.";
    $("#fin").innerHTML = '<p class="big">' + score.ok + " / " + score.n + " (" + pct + "%)</p><p>" + msg + '</p><div class="acts">' +
      (nxt ? '<a class="btn btn-primary" href="podcast-lesson.html?ep=' + esc(nxt.id) + '">Next lesson: ' + esc(nxt.short) + " →</a>" : "") +
      '<button type="button" class="btn" data-goto="dictation">✍️ Try Dictation</button><button type="button" class="btn" id="share">📤 Share this lesson</button></div>';
    try { if (pct >= 80 && window.ILEH_RW) ILEH_RW.confetti(70); } catch (e) {}
    $("#share").onclick = function () { var url = location.origin + location.pathname + "?ep=" + EP; var t = "Free English lesson from a real story: " + (L.short || E.title); if (navigator.share) navigator.share({ title: t, url: url }).catch(function () {}); else if (navigator.clipboard) { navigator.clipboard.writeText(t + " " + url); this.textContent = "✅ Link copied"; } };
  }
  function nextEp() { var ids = Object.keys(LESSONS), i = ids.indexOf(EP); return i > -1 && ids[i + 1] ? { id: ids[i + 1], short: LESSONS[ids[i + 1]].short } : null; }
  function dl(name, text) { var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 400); }

  view.addEventListener("click", function (e) {
    var o = e.target.closest(".q .opts button");
    if (o) {
      var q = o.closest(".q"); if (q.dataset.done) return; q.dataset.done = 1;
      var ok = +o.dataset.o === +q.dataset.a; o.classList.add(ok ? "right" : "wrong");
      if (!ok) q.querySelector('[data-o="' + q.dataset.a + '"]').classList.add("right");
      var w = q.querySelector(".why"); w.hidden = false; w.insertAdjacentHTML("afterbegin", ok ? "<b>✅ Yes!</b> " : "<b>Not quite.</b> ");
      mark(ok); log(q.dataset.topic, ok);
      var st = q.closest("details.step"); if (st && !st.querySelector(".q:not([data-done])")) st.classList.add("ok");
    }
    var p = e.target.closest(".pick"); if (p) { p.parentNode.querySelectorAll(".pick").forEach(function (x) { x.classList.toggle("on", x === p); }); }
    var f = e.target.closest(".flip"); if (f) f.classList.toggle("on");
    var gt = e.target.closest("[data-goto]"); if (gt) go(gt.dataset.goto);
  });

  /* ---------- TRANSCRIPT mode ---------- */
  function keyRe() {
    var ws = (L.words || []).map(function (w) { return w.w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+"); }).filter(Boolean);
    return ws.length ? new RegExp("\\b(" + ws.join("|") + ")\\b", "gi") : null;
  }
  function transcriptView() {
    if (!TX.length) { view.innerHTML = '<p class="empty">The transcript for this episode is coming soon.</p>'; return; }
    view.innerHTML = '<div class="tx-tools"><label><input type="checkbox" id="follow" checked> Follow the audio</label><label><input type="checkbox" id="gapmode"> 🙈 Hide key words (gap listening)</label><button type="button" class="mini" id="txdl">⬇️ Download</button></div>' +
      '<p class="soft">Tap any line to hear it. Turn on <b>Hide key words</b>, listen, and guess each missing word before you tap it.</p><div class="tx" id="tx"></div><p class="soft small">Transcript made with speech-to-text and checked by our team. If you spot a mistake, tell us on the <a href="contact.html">contact page</a>.</p>';
    drawTx(false);
    $("#gapmode").onchange = function () { drawTx(this.checked); };
    $("#txdl").onclick = function () { dl("transcript-" + EP + ".txt", (L.short || E.title) + "\nI Learn English Here — ilearnenglishhere.academy\n\n" + TX.map(function (l) { return "[" + mmss(l[0]) + "] " + l[1]; }).join("\n")); };
    $("#tx").addEventListener("click", function (e) {
      var g = e.target.closest(".gap"); if (g) { g.classList.add("shown"); e.stopPropagation(); return; }
      var l = e.target.closest(".tx-line"); if (l) playRange(TX[+l.dataset.i][0], null);
    });
  }
  function drawTx(gaps) {
    var re = keyRe();
    $("#tx").innerHTML = TX.map(function (l, i) {
      var t = esc(l[1]); if (re) t = t.replace(re, function (m) { return gaps ? '<span class="gap" title="Tap to show">' + m + "</span>" : "<mark>" + m + "</mark>"; });
      return '<p class="tx-line" data-i="' + i + '"><span class="ts">' + mmss(l[0]) + "</span> " + t + "</p>";
    }).join("");
  }

  /* ---------- DICTATION mode ---------- */
  var dq = [], di = 0, dstat = { ok: 0, n: 0 };
  function norm(s) { return s.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim(); }
  function dictationView() {
    if (!TX.length) { view.innerHTML = '<p class="empty">Dictation opens when the transcript is ready.</p>'; return; }
    dq = TX.map(function (l, i) { return i; }).filter(function (i) { var n = TX[i][1].split(/\s+/).length; return n >= 5 && n <= 15; });
    dq.sort(function () { return Math.random() - 0.5; }); di = 0; dstat = { ok: 0, n: 0 };
    view.innerHTML = '<div class="dict"><p class="soft">Listen to one line. Type exactly what you hear. Play it as many times as you need — use 🐢 0.75× above to slow it down.</p>' +
      '<div class="acts"><button type="button" class="btn btn-primary" id="dplay">▶ Play the line</button><button type="button" class="btn" id="dhint">💡 First letters</button></div>' +
      '<p id="dh" class="hint"></p><textarea id="din" rows="3" aria-label="Type what you hear" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>' +
      '<div class="acts"><button type="button" class="btn btn-primary" id="dcheck">Check</button><button type="button" class="btn" id="dnext">Next line →</button><span class="soft">Lines right: <b id="dsc">0 / 0</b></span></div><div id="dres"></div></div>';
    $("#dplay").onclick = function () { playLine(dq[di]); };
    $("#dhint").onclick = function () { $("#dh").textContent = TX[dq[di]][1].split(/\s+/).map(function (w) { return w.replace(/^([^A-Za-z0-9]*[A-Za-z0-9])[\w'’-]*/, "$1…"); }).join(" "); };
    $("#dcheck").onclick = function () {
      var want = norm(TX[dq[di]][1]).split(" "), got = norm($("#din").value).split(" "), right = 0;
      var out = want.map(function (w, k) { var ok = got.indexOf(w) > -1 && (got[k] === w || got.indexOf(w) > -1); if (ok) right++; return '<span class="' + (ok ? "ok" : "miss") + '">' + esc(w) + "</span>"; }).join(" ");
      var pct = Math.round(100 * right / want.length); dstat.n++; if (pct >= 90) dstat.ok++;
      $("#dsc").textContent = dstat.ok + " / " + dstat.n;
      $("#dres").innerHTML = '<p><b>' + pct + "% of the words.</b> " + (pct >= 90 ? "🎉 Excellent ear!" : "Green = you got it, orange = listen again for these.") + '</p><p class="answer">' + out + "</p>";
    };
    $("#dnext").onclick = function () { di = (di + 1) % dq.length; $("#din").value = ""; $("#dres").innerHTML = ""; $("#dh").textContent = ""; playLine(dq[di]); };
  }

  /* ---------- SHADOWING mode ---------- */
  var rec = null, chunks = [];
  function shadowView() {
    if (!TX.length) { view.innerHTML = '<p class="empty">Shadowing opens when the transcript is ready.</p>'; return; }
    var pick = (L.shadow && L.shadow.length ? L.shadow.map(function (t) { return lineAt(sec(t)); }) :
      TX.map(function (l, i) { return i; }).filter(function (i) { var n = TX[i][1].split(/\s+/).length; return n >= 5 && n <= 13; }).slice(0, 10));
    var canRec = !!(navigator.mediaDevices && window.MediaRecorder);
    view.innerHTML = '<p class="soft"><b>Shadowing</b> = copy a native speaker\'s rhythm, stress and music. 1) ▶ Listen. 2) Say it at the same speed. 3) ' + (canRec ? "🎙️ Record yourself and compare." : "Say it again, louder.") + ' Do each line 3 times.</p><ol class="shadow">' +
      pick.map(function (i) { return '<li data-i="' + i + '"><p>' + esc(TX[i][1]) + '</p><div class="acts"><button type="button" class="btn" data-sh="play">▶ Listen</button>' + (canRec ? '<button type="button" class="btn" data-sh="rec">🎙️ Record</button><audio controls hidden></audio>' : "") + "</div></li>"; }).join("") + "</ol>";
    view.querySelector(".shadow").addEventListener("click", function (e) {
      var b = e.target.closest("[data-sh]"); if (!b) return; var li = b.closest("li"), i = +li.dataset.i;
      if (b.dataset.sh === "play") return playLine(i);
      if (rec && rec.state === "recording") { rec.stop(); return; }
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (st) {
        chunks = []; rec = new MediaRecorder(st); b.textContent = "⏹ Stop";
        rec.ondataavailable = function (ev) { chunks.push(ev.data); };
        rec.onstop = function () { st.getTracks().forEach(function (t) { t.stop(); }); var a = li.querySelector("audio"); a.src = URL.createObjectURL(new Blob(chunks)); a.hidden = false; b.textContent = "🎙️ Record again"; };
        rec.start(); setTimeout(function () { if (rec.state === "recording") rec.stop(); }, Math.max(4000, (lineEnd(i) - TX[i][0]) * 2000));
      }).catch(function () { b.textContent = "🎙️ Mic blocked — say it out loud"; b.disabled = true; });
    });
  }

  /* ---------- WORD CARDS mode ---------- */
  function cardsView() {
    var deck = (L.words || []).concat((L.brit || []).map(function (b) { return { w: b.say, m: b.mean }; })), q = deck.map(function (x, i) { return i; }), known = 0;
    if (!deck.length) { view.innerHTML = '<p class="empty">No word cards yet.</p>'; return; }
    view.innerHTML = '<p class="soft">Say the meaning before you flip. Then be honest: did you know it?</p><button type="button" class="card-big" id="cb"></button><div class="acts"><button type="button" class="btn" id="cagain">🔁 Again later</button><button type="button" class="btn btn-primary" id="cknow">✅ I knew it</button><button type="button" class="btn" id="csay">🔊 Say it</button></div><p class="soft" id="cleft"></p>';
    function show() {
      if (!q.length) { $("#cb").innerHTML = "<b>🎉 All " + deck.length + " cards done!</b><br><small>Come back tomorrow — reviewing again the next day makes words stick.</small>"; $("#cleft").textContent = ""; return; }
      var c = deck[q[0]]; $("#cb").classList.remove("on"); $("#cb").innerHTML = '<span class="f">' + esc(c.w) + '</span><span class="b">' + esc(c.m) + (c.ex ? "<br><small>“" + esc(c.ex) + "”</small>" : "") + "</span>";
      $("#cleft").textContent = q.length + " cards left · " + known + " known";
    }
    $("#cb").onclick = function () { this.classList.toggle("on"); };
    $("#cknow").onclick = function () { if (q.length) { q.shift(); known++; show(); } };
    $("#cagain").onclick = function () { if (q.length) { q.push(q.shift()); show(); } };
    $("#csay").onclick = function () { if (q.length) say(deck[q[0]].w); };
    show();
  }

  /* ---------- TEACHER plan + printable worksheet ---------- */
  function teacherView() {
    var w = L.words || [], tf = L.detail || [], gp = L.gaps || [], letters = "abcdefghij";
    var shuffled = w.map(function (x, i) { return i; }).sort(function (a, b) { return (w[a].m < w[b].m) ? -1 : 1; });
    view.innerHTML = '<div class="no-print"><p>Using this in class or with a private student? Here is a ready plan for one lesson, plus a worksheet you can print or save as a PDF. <b>Free to use in classrooms</b> — please keep the I Learn English Here name on it.</p><p><button type="button" class="btn btn-primary" onclick="window.print()">🖨️ Print / save as PDF</button></p></div>' +
      '<div class="sheet"><div class="sheet-h"><b>I Learn English Here</b> · Podcast Lesson · ilearnenglishhere.academy</div><h2>' + esc(L.short || E.title) + "</h2><p>Level: " + esc(L.level) + " · Episode length: " + esc(E.length || "") + " · Audio: ilearnenglishhere.academy/podcast-lesson.html?ep=" + esc(EP) + "</p>" +
      '<h3 class="no-print-sheet">Lesson plan (about ' + esc(L.minutes || 45) + " min)</h3><table class=\"plan\"><tr><th>Time</th><th>Stage</th><th>What to do</th></tr>" +
      "<tr><td>5 min</td><td>Warm-up</td><td>" + esc(L.predict ? L.predict.q : "Show the cover. What do you think happens?") + " Pairs guess, then share.</td></tr>" +
      "<tr><td>8 min</td><td>Pre-teach words</td><td>Teach the " + w.length + " key words (Part A). Drill pronunciation. Students match words to meanings.</td></tr>" +
      "<tr><td>7 min</td><td>Listen 1 — gist</td><td>Play the whole episode. Students answer Part B. Check in pairs, then as a class.</td></tr>" +
      "<tr><td>10 min</td><td>Listen 2 — detail</td><td>Play again. Students do Part C (true/false) and Part D (gaps). Replay the timestamps for any disagreements.</td></tr>" +
      "<tr><td>8 min</td><td>Language focus</td><td>" + esc(L.grammar ? L.grammar.title + ": " + L.grammar.formula : "British expressions") + ". Elicit examples from the episode.</td></tr>" +
      "<tr><td>7 min</td><td>Speaking</td><td>Part E in small groups. Monitor and note good language and errors for feedback.</td></tr>" +
      "<tr><td>Homework</td><td>Writing</td><td>" + esc(L.write ? L.write.task : "Summarise the episode in 5 sentences.") + "</td></tr></table>" +
      "<h3>A. Match the words to the meanings</h3><div class=\"cols\"><ol>" + w.map(function (x) { return "<li>" + esc(x.w) + "</li>"; }).join("") + "</ol><ol type=\"a\">" + shuffled.map(function (i) { return "<li>" + esc(w[i].m) + "</li>"; }).join("") + "</ol></div>" +
      "<h3>B. Listen. Choose the best answer.</h3><ol>" + (L.gist || []).map(function (g) { return "<li>" + esc(g.q) + "<br>" + g.o.map(function (o, i) { return letters[i] + ") " + esc(o); }).join(" &nbsp; ") + "</li>"; }).join("") + "</ol>" +
      "<h3>C. True or false?</h3><ol>" + tf.map(function (d) { return "<li>" + esc(d.s) + " &nbsp; <b>T / F</b></li>"; }).join("") + "</ol>" +
      (gp.length ? "<h3>D. Complete the sentences.</h3><ol>" + gp.map(function (g) { return "<li>" + esc(g.s.replace("___", "__________")) + " <i>(" + g.o.map(esc).join(" / ") + ")</i></li>"; }).join("") + "</ol>" : "") +
      "<h3>E. Talk about it</h3><ol>" + (L.speak || []).map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ol>" +
      '<div class="key"><h3>Answer key</h3><p>A: ' + w.map(function (x, i) { return (i + 1) + "-" + letters[shuffled.indexOf(i)]; }).join(", ") + "</p><p>B: " + (L.gist || []).map(function (g, i) { return (i + 1) + "-" + letters[g.a]; }).join(", ") + "</p><p>C: " + tf.map(function (d, i) { return (i + 1) + "-" + (d.a ? "T" : "F"); }).join(", ") + "</p>" + (gp.length ? "<p>D: " + gp.map(function (g, i) { return (i + 1) + "-" + esc(g.o[g.a]); }).join(", ") + "</p>" : "") + "</div>" +
      '<p class="sheet-f">© I Learn English Here · an Online Business Awareness project · free lessons at ilearnenglishhere.academy</p></div>';
  }

  /* ---------- router ---------- */
  var VIEWS = { lesson: lessonView, transcript: transcriptView, dictation: dictationView, shadow: shadowView, cards: cardsView, teacher: teacherView };
  function go(m) {
    if (!VIEWS[m]) m = "lesson"; MODE = m;
    modes.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.m === m); });
    VIEWS[m](); var u = new URL(location.href); if (m === "lesson") u.searchParams.delete("m"); else u.searchParams.set("m", m); history.replaceState(null, "", u);
    if (m !== "lesson") modes.scrollIntoView({ block: "start", behavior: "smooth" });
  }
  modes.addEventListener("click", function (e) { var b = e.target.closest("[data-m]"); if (b) go(b.dataset.m); });

  function fail(msg) { head.innerHTML = '<div class="empty"><p>' + msg + '</p><p><a class="btn btn-primary" href="podcast-lessons.html">See all podcast lessons →</a></p></div>'; }
  if (!EP) { location.replace("podcast-lessons.html"); return; }
  Promise.all([
    fetch("podcast/episodes.json", { cache: "no-cache" }).then(function (r) { return r.json(); }),
    fetch("podcast/lessons.json", { cache: "no-cache" }).then(function (r) { return r.json(); })
  ]).then(function (res) {
    ALL = res[0].episodes || []; LESSONS = res[1].lessons || {};
    E = ALL.filter(function (x) { return x.id === EP; })[0]; L = LESSONS[EP];
    if (!E || !L) return fail("We couldn't find that lesson. It may have moved.");
    drawHead();
    return fetch("podcast/transcripts/" + EP + ".json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });
  }).then(function (tx) { if (!E || !L) return; TX = tx || []; go(MODE); })
    .catch(function () { fail("The lesson didn't load. Check your internet and try again."); });
})();
