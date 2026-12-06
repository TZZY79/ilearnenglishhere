/* I Learn English Here — Study Browser (in-site research browser)
   Opens research links INSIDE the lesson in a side panel, so students never lose their place.
   • Sites that allow it (e.g. Wikipedia, maps) load directly in the panel.
   • GOV.UK pages are shown in a clean reader view (official GOV.UK content API).
   • Sites that refuse to be shown inside other websites (most property sites, search engines,
     AI chat, translators) get an in-site tool instead, plus an "Open beside the lesson" side window.
   Built-in tools: 🔎 Search (encyclopedia + GOV.UK), 🏛 GOV.UK reader, 🏠 House Price Explorer
   (official HM Land Registry sold prices), 🧮 Stamp Duty calculator, 🗺 Map, 🎬 Our videos.
   Free, no sign-up, no API keys.  API: ILEHBrowser.open(url, opts) · ILEHBrowser.tool(name, opts)
   © I Learn English Here · an Online Business Awareness project */
(function () {
  "use strict";
  if (window.ILEHBrowser) return;
  var me = document.currentScript;
  var BASE = me ? me.src.replace(/assets\/ileh-browser\.js.*$/, "") : "/";
  var VIDEO_FEEDS = ["https://raw.githubusercontent.com/TZZY79/ilearnenglishhere/theatre-data/videos.json", BASE + "theatre/videos.json"];
  /* Optional: a free Google Programmable Search Engine ID (cse.google.com) turns on whole-web search inside the panel. */
  var CSE_ID = "";

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function host(u) { try { return new URL(u, location.href).hostname.replace(/^www\./, ""); } catch (e) { return ""; } }
  function money(n) { return "£" + Math.round(n).toLocaleString("en-GB"); }

  /* ---------- styles ---------- */
  var css = el("style");
  css.textContent =
    ".sb-wrap{position:fixed;top:0;right:0;bottom:0;width:min(760px,100vw);z-index:2147483200;background:#fff;box-shadow:-10px 0 40px rgba(19,42,46,.28);display:flex;flex-direction:column;transform:translateX(105%);transition:transform .28s ease;font:15px/1.5 'Segoe UI',system-ui,-apple-system,sans-serif;color:#132a2e}" +
    ".sb-wrap.on{transform:none}" +
    "@media(min-width:1000px){body.sb-open #mk,body.sb-open .mk-nav .in{margin-left:14px;margin-right:auto;max-width:min(860px,calc(100vw - 790px))}body.sb-open .mk-nav{right:760px}}" +
    "@media(min-width:1000px) and (max-width:1350px){.sb-wrap{width:min(760px,55vw)}body.sb-open #mk,body.sb-open .mk-nav .in{max-width:calc(45vw - 30px)}body.sb-open .mk-nav{right:55vw}}" +
    ".sb-top{display:flex;align-items:center;gap:6px;padding:8px 10px;background:#132a2e;color:#fff}" +
    ".sb-top button{border:0;background:rgba(255,255,255,.12);color:#fff;border-radius:9px;min-width:36px;height:34px;font:600 15px inherit;cursor:pointer;padding:0 9px}" +
    ".sb-top button:hover{background:rgba(255,255,255,.24)}.sb-top button:disabled{opacity:.35;cursor:default}" +
    ".sb-addr{flex:1;min-width:0;background:rgba(255,255,255,.1);border-radius:9px;padding:6px 10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:.88rem}" +
    ".sb-addr b{color:#f4c46a}" +
    ".sb-tabs{display:flex;gap:4px;padding:6px 8px;background:#eef6f4;border-bottom:1px solid #d8e6e2;overflow-x:auto;scrollbar-width:none}.sb-tabs::-webkit-scrollbar{display:none}" +
    ".sb-tabs button{flex:0 0 auto;border:1.5px solid #d8e6e2;background:#fff;border-radius:99px;padding:5px 11px;font:600 13px inherit;cursor:pointer;color:#132a2e}" +
    ".sb-tabs button.on{background:#1f7a6c;border-color:#1f7a6c;color:#fff}" +
    ".sb-hint{display:none;background:#fff7e8;border-bottom:1px solid #f0d9ad;padding:6px 12px;font-size:.85rem}.sb-hint.on{display:block}" +
    ".sb-hint button,.sb-card .sb-b{font:600 13px inherit;border:1.5px solid #1f7a6c;background:#1f7a6c;color:#fff;border-radius:99px;padding:5px 12px;cursor:pointer;margin:2px 4px 2px 0}" +
    ".sb-card .sb-b.alt{background:#fff;color:#1f7a6c}" +
    ".sb-body{flex:1;min-height:0;position:relative;background:#f4f8f7}" +
    ".sb-body iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:#fff}" +
    ".sb-pane{position:absolute;inset:0;overflow:auto;padding:14px 16px 40px}" +
    ".sb-card{background:#fff;border:1px solid #d8e6e2;border-radius:16px;padding:14px 16px;margin:0 0 12px}" +
    ".sb-card h2{font-size:1.2rem;margin:.1rem 0 .5rem}.sb-card h3{font-size:1rem;margin:.8rem 0 .3rem}" +
    ".sb-k{font-size:.72rem;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#1f7a6c}" +
    ".sb-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;margin:.5rem 0}" +
    ".sb-grid label{font-size:.8rem;font-weight:700;color:#46625e;display:block}" +
    ".sb-in{width:100%;font:inherit;padding:8px 10px;border:1.5px solid #d8e6e2;border-radius:10px;background:#fff;color:#132a2e;box-sizing:border-box}" +
    ".sb-in:focus{outline:none;border-color:#1f7a6c}" +
    ".sb-row{display:flex;gap:6px;margin:.4rem 0}.sb-row .sb-in{flex:1}" +
    ".sb-res{display:grid;gap:8px;margin:.6rem 0}" +
    ".sb-r{background:#fff;border:1px solid #d8e6e2;border-radius:12px;padding:9px 11px;font-size:.92rem}" +
    ".sb-r .t{font-weight:700;display:block}.sb-r .m{color:#46625e;font-size:.84rem}" +
    ".sb-r .acts{display:flex;flex-wrap:wrap;gap:10px;margin-top:5px}" +
    ".sb-r .acts button,.sb-lnk{background:none;border:0;padding:0;font:600 .86rem inherit;color:#175f54;text-decoration:underline;cursor:pointer}" +
    ".sb-price{font-size:1.25rem;font-weight:800;color:#175f54}" +
    ".sb-tag{display:inline-block;font-size:.75rem;font-weight:700;border-radius:99px;padding:1px 8px;margin:2px 4px 2px 0;background:#eef7f4;color:#175f54}" +
    ".sb-tag.l{background:#fdf1dc;color:#8a5a12}" +
    ".sb-note{font-size:.8rem;color:#46625e;margin:.6rem 0}" +
    ".sb-tip{background:#fff7e8;border-left:4px solid #e0a548;border-radius:8px;padding:8px 10px;margin:8px 0;font-size:.9rem}" +
    ".sb-table{width:100%;border-collapse:collapse;font-size:.92rem;margin:.4rem 0}.sb-table td,.sb-table th{border-top:1px solid #d8e6e2;padding:6px 4px;text-align:left}.sb-table td:last-child,.sb-table th:last-child{text-align:right}" +
    ".sb-big{font-size:1.6rem;font-weight:800;color:#175f54}" +
    ".sb-gov h1{font-size:1.35rem;line-height:1.25}.sb-gov h2{font-size:1.15rem;margin-top:1.1rem}.sb-gov h3{font-size:1rem}.sb-gov a{color:#175f54}.sb-gov table{border-collapse:collapse;width:100%}.sb-gov td,.sb-gov th{border:1px solid #d8e6e2;padding:5px}" +
    ".sb-gov .call-to-action,.sb-gov .govuk-inset-text,.sb-gov .application-notice{background:#eef7f4;border-left:4px solid #1f7a6c;padding:8px 10px}" +
    ".sb-parts{display:flex;flex-wrap:wrap;gap:4px;margin:.5rem 0}.sb-parts button{font:600 12px inherit;border:1px solid #d8e6e2;background:#f6faf9;border-radius:8px;padding:4px 8px;cursor:pointer}.sb-parts button.on{background:#132a2e;color:#fff;border-color:#132a2e}" +
    ".sb-vid{display:grid;grid-template-columns:120px 1fr;gap:10px;align-items:center;cursor:pointer}.sb-vid img{width:120px;aspect-ratio:16/9;object-fit:cover;border-radius:8px;background:#132a2e}" +
    ".sb-player{position:relative;aspect-ratio:16/9;background:#000;border-radius:12px;overflow:hidden;margin-bottom:10px}.sb-player iframe,.sb-player video{position:absolute;inset:0;width:100%;height:100%;border:0}" +
    ".sb-spin{display:inline-block;width:14px;height:14px;border:2px solid #1f7a6c;border-right-color:transparent;border-radius:50%;animation:sbspin .8s linear infinite;vertical-align:-2px;margin-right:6px}@keyframes sbspin{to{transform:rotate(360deg)}}" +
    ".sb-fab{position:fixed;right:12px;bottom:140px;z-index:2147483100;border:0;border-radius:999px;background:#1f7a6c;color:#fff;font:700 14px 'Segoe UI',system-ui,sans-serif;padding:10px 14px;box-shadow:0 6px 18px rgba(0,0,0,.25);cursor:pointer;display:none}" +
    ".sb-fab.on{display:block}";
  document.head.appendChild(css);

  /* ---------- panel ---------- */
  var W = el("div", "sb-wrap"); W.setAttribute("role", "dialog"); W.setAttribute("aria-label", "Study Browser");
  W.innerHTML =
    '<div class="sb-top"><button data-a="back" title="Back" aria-label="Back">←</button><button data-a="fwd" title="Forward" aria-label="Forward">→</button>' +
    '<div class="sb-addr" id="sb-addr">🧭 Study Browser</div><button data-a="reload" title="Reload" aria-label="Reload">↻</button>' +
    '<button data-a="side" title="Open this page beside the lesson">↗ Beside</button><button data-a="close" title="Close and go back to the lesson" aria-label="Close">✕</button></div>' +
    '<div class="sb-tabs" id="sb-tabs"></div><div class="sb-hint" id="sb-hint"></div><div class="sb-body" id="sb-body"></div>';
  var FAB = el("button", "sb-fab", "🧭 Study Browser");
  function mount() { if (!W.parentNode) { document.body.appendChild(W); document.body.appendChild(FAB); } }

  var hist = [], hi = -1, opts = {}, curUrl = "";
  var TABS = [["search", "🔎 Search"], ["gov", "🏛 GOV.UK"], ["prices", "🏠 House prices"], ["sdlt", "🧮 Stamp Duty"], ["map", "🗺 Map"], ["videos", "🎬 Our videos"]];
  function drawTabs(active) {
    var show = opts.tools || ["search", "gov", "map", "videos"];
    $("#sb-tabs").innerHTML = TABS.filter(function (t) { return show.indexOf(t[0]) >= 0 || t[0] === active; })
      .map(function (t) { return '<button data-tool="' + t[0] + '" class="' + (t[0] === active ? "on" : "") + '">' + t[1] + '</button>'; }).join("");
  }
  function $(s) { return W.querySelector(s); }
  function body() { return $("#sb-body"); }
  function hint(html) { var h = $("#sb-hint"); h.innerHTML = html || ""; h.classList.toggle("on", !!html); }
  function addr(html) { $("#sb-addr").innerHTML = html; }
  function navBtns() { $("[data-a=back]").disabled = hi <= 0; $("[data-a=fwd]").disabled = hi >= hist.length - 1; $("[data-a=side]").style.display = /^https?:/.test(curUrl) ? "" : "none"; }
  function show() { mount(); W.classList.add("on"); document.body.classList.add("sb-open"); FAB.classList.remove("on"); }
  function hide() { W.classList.remove("on"); document.body.classList.remove("sb-open"); if (hist.length) FAB.classList.add("on"); if (body().querySelector("iframe,video")) body().innerHTML = ""; }
  var lastRendered = null;
  FAB.addEventListener("click", function () { show(); if (!body().innerHTML && hist[hi]) render(hist[hi]); });

  function go(entry) { hist = hist.slice(0, hi + 1); hist.push(entry); hi = hist.length - 1; render(entry); }
  function render(e) {
    show(); hint(""); curUrl = e.url || ""; lastRendered = e;
    if (e.tool) { drawTabs(e.tool); TOOLS[e.tool](e.arg || {}); }
    else route(e.url);
    navBtns();
  }

  function side(url) {
    var w = Math.round(screen.availWidth / 2), h = screen.availHeight;
    var win = window.open(url, "ilehside", "popup=yes,width=" + w + ",height=" + h + ",left=" + (screen.availWidth - w) + ",top=0");
    if (!win) window.open(url, "_blank", "noopener");
  }

  W.addEventListener("click", function (ev) {
    var a = ev.target.closest("[data-a]");
    if (a) {
      var t = a.getAttribute("data-a");
      if (t === "close") hide();
      else if (t === "back" && hi > 0) { hi--; render(hist[hi]); }
      else if (t === "fwd" && hi < hist.length - 1) { hi++; render(hist[hi]); }
      else if (t === "reload" && hist[hi]) render(hist[hi]);
      else if (t === "side" && curUrl) side(curUrl);
      return;
    }
    var tb = ev.target.closest("[data-tool]"); if (tb) { go({ tool: tb.getAttribute("data-tool"), arg: { q: opts.query } }); return; }
    var sd = ev.target.closest("[data-side]"); if (sd) { side(sd.getAttribute("data-side")); return; }
    var nt = ev.target.closest("[data-note]"); if (nt) { note(nt.getAttribute("data-note"), nt); return; }
    var gu = ev.target.closest("[data-go]"); if (gu) { ev.preventDefault(); go({ url: gu.getAttribute("data-go") }); return; }
    var lk = ev.target.closest(".sb-gov a[href]");
    if (lk) {
      var href = lk.getAttribute("href"); if (/^#/.test(href)) return;
      ev.preventDefault(); go({ url: new URL(href, "https://www.gov.uk/").href });
    }
  });
  function note(text, btn) {
    if (typeof opts.onNote === "function") { opts.onNote(text); if (btn) { btn.textContent = "✅ Added to your notes"; btn.disabled = true; } }
    else if (navigator.clipboard) { navigator.clipboard.writeText(text); if (btn) btn.textContent = "✅ Copied"; }
  }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && W.classList.contains("on")) hide(); });

  /* ---------- router ---------- */
  var BLOCKED = /(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com|youtube\.com|youtu\.be|zoopla\.co\.uk|onthemarket\.com|chatgpt\.com|openai\.com|translate\.google\.com|linkedin\.com|indeed\.com|booking\.com|facebook\.com|instagram\.com|x\.com|twitter\.com|amazon\.[a-z.]+|telegram\.org|whatsapp\.com|wa\.me|t\.me|udemy\.com|service\.gov\.uk)$/;
  var FRAME_OK = /(^|\.)(wikipedia\.org|openstreetmap\.org|youtube-nocookie\.com|player\.vimeo\.com|dailymotion\.com|rumble\.com|ilearnenglishhere\.academy)$/;
  function route(url) {
    var h = host(url), u;
    try { u = new URL(url); } catch (e) { return TOOLS.search({ q: url }); }
    if (u.origin === location.origin) return frame(url, "I Learn English Here", true);
    if (h === "gov.uk" && !/^\/(search|government\/uploads)/.test(u.pathname)) { drawTabs("gov"); return TOOLS.gov({ path: u.pathname }); }
    if (/rightmove\.co\.uk|zoopla\.co\.uk|onthemarket\.com/.test(h)) { drawTabs("prices"); return TOOLS.prices({ from: h, url: url }); }
    if (/tax\.service\.gov\.uk/.test(h) && /stamp-duty/.test(u.pathname)) { drawTabs("sdlt"); return TOOLS.sdlt({ url: url }); }
    if (/(duckduckgo\.com|google\.[a-z.]+|bing\.com)$/.test(h) && (u.searchParams.get("q"))) { drawTabs("search"); return TOOLS.search({ q: u.searchParams.get("q") }); }
    if (/youtube\.com$/.test(h) && u.searchParams.get("search_query")) { drawTabs("videos"); return TOOLS.videos({ q: u.searchParams.get("search_query"), yt: url }); }
    if (/wikipedia\.org$/.test(h) && /^\/wiki\//.test(u.pathname)) { url = url.replace(/\/\/(simple|en)\.wikipedia\.org/, "//$1.m.wikipedia.org"); return frame(url, "Wikipedia", true); }
    drawTabs("");
    if (BLOCKED.test(h)) return blocked(url, h);
    return frame(url, h, FRAME_OK.test(h));
  }
  function frame(url, label, trusted) {
    addr("<b>" + esc(label) + "</b> · " + esc(host(url)));
    body().innerHTML = '<iframe src="' + esc(url) + '" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox" title="' + esc(label) + '"></iframe>';
    if (!trusted) hint('Page blank or says “refused to connect”? Some websites don\'t allow other sites to show them. <button data-side="' + esc(url) + '">↗ Open it beside the lesson</button>');
  }
  var WHY = {
    "chatgpt.com": "AI chat websites only work on their own site.",
    "translate.google.com": "Google Translate only works on its own site. Tip: the 🌐 Translate button at the top of this lesson translates the whole page.",
    "youtube.com": "YouTube search only works on YouTube.",
    "service.gov.uk": "GOV.UK online services (calculators and forms) only work on GOV.UK, for security."
  };
  function blocked(url, h) {
    addr("<b>" + esc(h) + "</b>");
    var why = WHY[h] || WHY[h.replace(/^[^.]+\./, "")] || "This website doesn't allow other websites to show it inside them (it's their security setting, not a problem with your phone).";
    body().innerHTML = '<div class="sb-pane"><div class="sb-card"><div class="sb-k">Opens beside the lesson</div><h2>' + esc(h) + '</h2><p>' + esc(why) + '</p>' +
      '<p><button class="sb-b" data-side="' + esc(url) + '">↗ Open ' + esc(h) + ' beside the lesson</button></p>' +
      '<p class="sb-note">On a computer it opens in a window next to this lesson. On a phone it opens a new tab — your lesson stays open and your work is saved. Come back any time.</p></div>' +
      '<div class="sb-card"><h3>Or stay here and use our tools</h3><p><button class="sb-b alt" data-tool="search">🔎 Search inside this lesson</button><button class="sb-b alt" data-tool="videos">🎬 Our videos</button></p></div></div>';
    if (opts.autoSide) side(url);
  }

  /* ---------- tools ---------- */
  var TOOLS = {};
  function pane(html) { body().innerHTML = '<div class="sb-pane">' + html + '</div>'; return body().firstChild; }

  /* 🔎 Search: encyclopedia (Simple English first) + GOV.UK, all inside the site */
  TOOLS.search = function (a) {
    addr("🔎 <b>Search</b> · inside this lesson");
    var p = pane('<div class="sb-card"><div class="sb-k">Search without leaving the lesson</div><div class="sb-row"><input class="sb-in" id="sb-q" placeholder="Type 2–5 words" value="' + esc(a.q || opts.query || "") + '"><button class="sb-b" id="sb-go">Search</button></div>' +
      '<label class="sb-note"><input type="checkbox" id="sb-simple" checked> Simple English first</label></div>' +
      (CSE_ID ? '<div class="sb-card"><h3>🌍 The whole web</h3><div class="gcse-searchresults-only" data-queryParameterName="sbq" data-linkTarget="_self"></div></div>' : "") +
      '<div id="sb-out"></div>');
    var q = p.querySelector("#sb-q"), out = p.querySelector("#sb-out");
    function run() {
      var term = q.value.trim(); if (!term) return; opts.query = term;
      out.innerHTML = '<div class="sb-card"><span class="sb-spin"></span>Searching…</div>';
      var lang = p.querySelector("#sb-simple").checked ? "simple" : "en";
      Promise.all([
        fetch("https://" + lang + ".wikipedia.org/w/api.php?action=query&list=search&srlimit=5&format=json&origin=*&srsearch=" + encodeURIComponent(term)).then(function (r) { return r.json(); }).catch(function () { return {}; }),
        fetch("https://www.gov.uk/api/search.json?count=5&q=" + encodeURIComponent(term)).then(function (r) { return r.json(); }).catch(function () { return {}; })
      ]).then(function (res) {
        var wk = (res[0].query && res[0].query.search) || [], gv = res[1].results || [];
        var html = "";
        html += '<div class="sb-card"><h3>📚 Encyclopedia (' + (lang === "simple" ? "Simple English " : "") + 'Wikipedia)</h3><div class="sb-res">' +
          (wk.length ? wk.map(function (x) { var url = "https://" + lang + ".wikipedia.org/wiki/" + encodeURIComponent(x.title.replace(/ /g, "_")); return '<div class="sb-r"><span class="t">' + esc(x.title) + '</span><span class="m">' + esc(x.snippet.replace(/<[^>]+>/g, "")) + '…</span><div class="acts"><button data-go="' + esc(url) + '">📖 Read it here</button><button data-note="' + esc(x.title + " — " + url) + '">📝 Add to notes</button></div></div>'; }).join("") : '<div class="sb-r">No results. Try fewer words.</div>') + '</div></div>';
        html += '<div class="sb-card"><h3>🏛 Official UK government information (GOV.UK)</h3><div class="sb-res">' +
          (gv.length ? gv.map(function (x) { var url = "https://www.gov.uk" + x.link; return '<div class="sb-r"><span class="t">' + esc(x.title) + '</span><span class="m">' + esc(x.description || "") + '</span><div class="acts"><button data-go="' + esc(url) + '">📖 Read it here</button><button data-note="' + esc(x.title + " — " + url) + '">📝 Add to notes</button></div></div>'; }).join("") : '<div class="sb-r">No GOV.UK pages for this search.</div>') + '</div></div>';
        if (!CSE_ID) html += '<div class="sb-card"><p class="sb-note">Need the whole internet? <button class="sb-lnk" data-side="https://duckduckgo.com/?q=' + esc(encodeURIComponent(term)) + '">↗ Search the whole web beside the lesson</button></p></div>';
        out.innerHTML = html;
      });
      if (CSE_ID && window.google && google.search && google.search.cse) { try { google.search.cse.element.getElement("searchresults-only0").execute(term); } catch (e) {} }
    }
    p.querySelector("#sb-go").onclick = run; q.onkeydown = function (e) { if (e.key === "Enter") run(); };
    if (CSE_ID && !document.getElementById("sb-cse")) { var s = el("script"); s.id = "sb-cse"; s.async = true; s.src = "https://cse.google.com/cse.js?cx=" + CSE_ID; document.head.appendChild(s); }
    if (q.value) run();
  };

  /* 🏛 GOV.UK reader (official content API, Open Government Licence) */
  TOOLS.gov = function (a) {
    var path = a.path;
    if (!path) {
      addr("🏛 <b>GOV.UK</b> · official information");
      var p = pane('<div class="sb-card"><div class="sb-k">Official UK government information</div><h2>Search GOV.UK</h2><div class="sb-row"><input class="sb-in" id="sb-gq" value="' + esc(a.q || opts.query || "") + '" placeholder="e.g. stamp duty first time buyer"><button class="sb-b" id="sb-gg">Search</button></div></div><div id="sb-gr"></div>');
      var gq = p.querySelector("#sb-gq"), gr = p.querySelector("#sb-gr");
      var run = function () {
        gr.innerHTML = '<div class="sb-card"><span class="sb-spin"></span>Searching GOV.UK…</div>';
        fetch("https://www.gov.uk/api/search.json?count=8&q=" + encodeURIComponent(gq.value)).then(function (r) { return r.json(); }).then(function (j) {
          gr.innerHTML = '<div class="sb-res">' + (j.results || []).map(function (x) { return '<div class="sb-r"><span class="t">' + esc(x.title) + '</span><span class="m">' + esc(x.description || "") + '</span><div class="acts"><button data-go="https://www.gov.uk' + esc(x.link) + '">📖 Read it here</button></div></div>'; }).join("") + '</div>';
        }).catch(function () { gr.innerHTML = '<div class="sb-card">GOV.UK search is not available right now.</div>'; });
      };
      p.querySelector("#sb-gg").onclick = run; gq.onkeydown = function (e) { if (e.key === "Enter") run(); }; if (gq.value) run();
      return;
    }
    var url = "https://www.gov.uk" + path; curUrl = url;
    addr("🏛 <b>GOV.UK</b> · " + esc(path));
    pane('<div class="sb-card"><span class="sb-spin"></span>Loading the official page…</div>');
    var parts = path.split("/").filter(Boolean), base = "/" + parts[0], sub = parts[1] || "";
    fetch("https://www.gov.uk/api/content" + path).then(function (r) { if (!r.ok && parts.length > 1) return fetch("https://www.gov.uk/api/content" + base).then(function (x) { return x.json(); }); return r.json(); }).then(function (j) {
      var d = j.details || {}, html = "", ps = d.parts || [];
      if (ps.length) {
        var idx = Math.max(0, ps.map(function (x) { return x.slug; }).indexOf(sub));
        html = '<div class="sb-parts">' + ps.map(function (x, k) { return '<button data-go="https://www.gov.uk' + esc(j.base_path + (k ? "/" + x.slug : "")) + '" class="' + (k === idx ? "on" : "") + '">' + esc(x.title) + '</button>'; }).join("") + '</div><h2>' + esc(ps[idx].title) + '</h2>' + ps[idx].body;
      } else html = d.body || (d.introductory_paragraph || "") + (d.more_information || "") || (j.description ? "<p>" + esc(j.description) + "</p>" : "");
      if (!html) html = "<p>This GOV.UK page is an online service or form, so it only works on GOV.UK.</p>";
      var p = pane('<div class="sb-card sb-gov"><div class="sb-k">GOV.UK · official</div><h1>' + esc(j.title || "") + '</h1>' + (j.description ? '<p><i>' + esc(j.description) + '</i></p>' : "") + clean(html) +
        '<p class="sb-note">Contains public sector information licensed under the Open Government Licence v3.0. Last updated ' + esc((j.public_updated_at || "").slice(0, 10)) + '. <button class="sb-lnk" data-side="' + esc(url) + '">↗ Open on GOV.UK</button> · <button class="sb-lnk" data-note="' + esc((j.title || "GOV.UK") + " — " + url) + '">📝 Add link to notes</button></p></div>');
      p.scrollTop = 0;
    }).catch(function () { blocked(url, "gov.uk"); });
  };
  function clean(html) {
    var doc = new DOMParser().parseFromString("<div>" + html + "</div>", "text/html");
    Array.prototype.forEach.call(doc.querySelectorAll("script,style,iframe,object,embed,form"), function (n) { n.remove(); });
    Array.prototype.forEach.call(doc.querySelectorAll("*"), function (n) { Array.prototype.slice.call(n.attributes).forEach(function (at) { if (/^on/i.test(at.name) || (/^(href|src)$/i.test(at.name) && /^\s*javascript:/i.test(at.value))) n.removeAttribute(at.name); }); });
    return doc.body.firstChild.innerHTML;
  }

  /* 🏠 House Price Explorer — real sold prices from HM Land Registry (official, free, Open Government Licence) */
  var TYPES = { any: "Any type", detached: "Detached house", "semi-detached": "Semi-detached house", terraced: "Terraced house", "flat-maisonette": "Flat / maisonette" };
  TOOLS.prices = function (a) {
    addr("🏠 <b>House Price Explorer</b> · official HM Land Registry data");
    var town = (a.town || opts.town || "Leeds"), max = a.max || opts.maxPrice || 200000;
    var p = pane(
      (a.from ? '<div class="sb-tip"><b>' + esc(a.from) + '</b> doesn\'t work properly inside other websites, so here are <b>real homes sold recently</b> from official government records instead — perfect for your comparison. Want the adverts with photos and bedrooms too? <button class="sb-lnk" data-side="' + esc(a.url) + '">↗ Open ' + esc(a.from) + ' beside the lesson</button></div>' : "") +
      '<div class="sb-card"><div class="sb-k">Real homes, real prices</div><h2>🏠 House Price Explorer</h2><p class="sb-note" style="margin-top:0">Every home sold in England &amp; Wales is recorded by HM Land Registry. Search them here without leaving your lesson.</p>' +
      '<div class="sb-grid"><div><label for="sb-town">Town or city</label><input class="sb-in" id="sb-town" value="' + esc(town) + '"></div>' +
      '<div><label for="sb-max">Max price (£)</label><input class="sb-in" id="sb-max" type="number" step="5000" value="' + esc(max) + '"></div>' +
      '<div><label for="sb-type">Type</label><select class="sb-in" id="sb-type">' + Object.keys(TYPES).map(function (k) { return '<option value="' + k + '">' + TYPES[k] + '</option>'; }).join("") + '</select></div>' +
      '<div><label for="sb-ten">Freehold / leasehold</label><select class="sb-in" id="sb-ten"><option value="any">Either</option><option value="freehold">Freehold</option><option value="leasehold">Leasehold</option></select></div>' +
      '<div><label for="sb-since">Sold in the last…</label><select class="sb-in" id="sb-since"><option value="6">6 months</option><option value="12" selected>12 months</option><option value="24">2 years</option></select></div></div>' +
      '<button class="sb-b" id="sb-ps">🔎 Find homes</button></div><div id="sb-po"></div>' +
      '<p class="sb-note">Contains HM Land Registry data © Crown copyright and database right ' + new Date().getFullYear() + '. This data is licensed under the Open Government Licence v3.0. Bedrooms are not in official records — you can skip them, or check an advert beside the lesson.</p>');
    p.querySelector("#sb-ps").onclick = function () { priceSearch(p); };
    p.querySelector("#sb-town").onkeydown = function (e) { if (e.key === "Enter") priceSearch(p); };
  };
  function priceSearch(p) {
    var out = p.querySelector("#sb-po");
    var town = p.querySelector("#sb-town").value.toUpperCase().replace(/[^A-Z' -]/g, "").trim();
    var max = Math.max(10000, Math.min(20000000, +p.querySelector("#sb-max").value || 200000));
    var type = p.querySelector("#sb-type").value, ten = p.querySelector("#sb-ten").value, months = +p.querySelector("#sb-since").value;
    if (!town) { out.innerHTML = '<div class="sb-card">Type a town or city, e.g. Leeds.</div>'; return; }
    var since = new Date(); since.setMonth(since.getMonth() - months);
    var q = "PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>\nPREFIX lrppi: <http://landregistry.data.gov.uk/def/ppi/>\nPREFIX lrcommon: <http://landregistry.data.gov.uk/def/common/>\n" +
      "SELECT ?paon ?saon ?street ?postcode ?amount ?date ?type ?estate ?newb WHERE {\n VALUES ?town {\"" + town + "\"^^xsd:string}\n ?addr lrcommon:town ?town .\n" +
      " ?tx lrppi:propertyAddress ?addr ; lrppi:pricePaid ?amount ; lrppi:transactionDate ?date ; lrppi:propertyType ?type ; lrppi:estateType ?estate ; lrppi:newBuild ?newb .\n" +
      (type !== "any" ? " FILTER(?type = lrcommon:" + type + ")\n" : "") + (ten !== "any" ? " FILTER(?estate = lrcommon:" + ten + ")\n" : "") +
      " OPTIONAL {?addr lrcommon:paon ?paon} OPTIONAL {?addr lrcommon:saon ?saon} OPTIONAL {?addr lrcommon:street ?street} OPTIONAL {?addr lrcommon:postcode ?postcode}\n" +
      " FILTER(?amount <= " + max + " && ?amount >= 20000 && ?date >= \"" + since.toISOString().slice(0, 10) + "\"^^xsd:date)\n} ORDER BY DESC(?date) LIMIT 12";
    out.innerHTML = '<div class="sb-card"><span class="sb-spin"></span>Asking HM Land Registry… (this can take up to 20 seconds)</div>';
    var ctl = window.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (ctl) ctl.abort(); }, 45000);
    fetch("https://landregistry.data.gov.uk/landregistry/query", { method: "POST", signal: ctl && ctl.signal, headers: { "Content-Type": "application/x-www-form-urlencoded", "Accept": "application/sparql-results+json" }, body: "query=" + encodeURIComponent(q) })
      .then(function (r) { return r.json(); }).then(function (j) {
        clearTimeout(tm);
        var rows = (j.results && j.results.bindings) || [];
        if (!rows.length) { out.innerHTML = '<div class="sb-card">No sales found. Check the spelling of the town, raise the max price, or choose a longer time.</div>'; return; }
        var v = function (b, k) { return b[k] ? b[k].value : ""; }, tail = function (s) { return s.split("/").pop(); };
        var avg = rows.reduce(function (s, b) { return s + (+v(b, "amount")); }, 0) / rows.length;
        out.innerHTML = '<div class="sb-card"><b>' + rows.length + ' real homes</b> sold in ' + esc(town.charAt(0) + town.slice(1).toLowerCase()) + ' · average of these: <b>' + money(avg) + '</b></div><div class="sb-res">' + rows.map(function (b) {
          var t = tail(v(b, "type")), e = tail(v(b, "estate")), pc = v(b, "postcode");
          var adr = [v(b, "saon"), v(b, "paon"), v(b, "street")].filter(Boolean).join(" ").toLowerCase().replace(/\b\w/g, function (c) { return c.toUpperCase(); });
          var date = new Date(v(b, "date")).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
          var line = adr + ", " + pc + " — " + (TYPES[t] || t) + ", " + e + ", sold for " + money(+v(b, "amount")) + " (" + date + ")";
          return '<div class="sb-r"><span class="sb-price">' + money(+v(b, "amount")) + '</span><span class="t">' + esc(adr) + ', ' + esc(pc) + '</span>' +
            '<span class="sb-tag">' + esc(TYPES[t] || t) + '</span><span class="sb-tag ' + (e === "leasehold" ? "l" : "") + '">' + esc(e) + '</span>' + (v(b, "newb") === "true" ? '<span class="sb-tag">new build</span>' : "") +
            '<span class="m"> Sold ' + esc(date) + '</span><div class="acts"><button data-note="' + esc(line) + '">📝 Add to my notes</button>' + (pc ? '<button data-tool-map="' + esc(pc) + '">📍 See on map</button>' : "") + '</div></div>';
        }).join("") + '</div><div class="sb-tip">✍️ Pick <b>2 different homes</b> (e.g. a flat and a terraced house), tap <b>Add to my notes</b>, then compare them in your answer: “The first property is a… It is cheaper than…”</div>';
      }).catch(function () { clearTimeout(tm); out.innerHTML = '<div class="sb-card">The Land Registry service is busy. Wait a moment and tap <b>Find homes</b> again.</div>'; });
  }
  W.addEventListener("click", function (e) { var m = e.target.closest("[data-tool-map]"); if (m) go({ tool: "map", arg: { q: m.getAttribute("data-tool-map") } }); });

  /* 🧮 Stamp Duty (SDLT) calculator — England & Northern Ireland residential rates from 1 April 2025, checked on GOV.UK Dec 2026 */
  var BANDS = { std: [[125000, 0], [250000, .02], [925000, .05], [1500000, .10], [Infinity, .12]], ftb: [[300000, 0], [500000, .05]] };
  function sdlt(price, kind) {
    var bands = BANDS.std;
    if (kind === "ftb" && price <= 500000) bands = BANDS.ftb;
    var extra = kind === "add" ? .05 : 0, prev = 0, rows = [], total = 0;
    bands.forEach(function (b) { if (price > prev) { var part = Math.min(price, b[0]) - prev, rate = b[1] + extra, tax = part * rate; rows.push([prev, Math.min(price, b[0]), rate, tax]); total += tax; } prev = b[0]; });
    return { rows: rows, total: Math.floor(total), ftbLost: kind === "ftb" && price > 500000 };
  }
  TOOLS.sdlt = function (a) {
    addr("🧮 <b>Stamp Duty calculator</b> · practice tool");
    var p = pane('<div class="sb-card"><div class="sb-k">England &amp; Northern Ireland · homes</div><h2>🧮 Stamp Duty (SDLT) calculator</h2>' +
      '<div class="sb-grid"><div><label for="sb-pp">House price (£)</label><input class="sb-in" id="sb-pp" type="number" step="1000" value="' + esc(a.price || 350000) + '"></div>' +
      '<div><label for="sb-kind">The buyer is…</label><select class="sb-in" id="sb-kind"><option value="ftb">a first-time buyer</option><option value="move" selected>moving home (replacing their main home)</option><option value="add">buying an extra home (second home / buy-to-let)</option></select></div></div>' +
      '<div id="sb-so"></div><p class="sb-note">Uses the GOV.UK residential rates in force from 1 April 2025 (checked December 2026). This is a learning tool — for a real purchase, always check on GOV.UK. ' +
      '<button class="sb-lnk" data-side="https://www.tax.service.gov.uk/calculate-stamp-duty-land-tax/">↗ Open the official GOV.UK calculator beside the lesson</button> · <button class="sb-lnk" data-go="https://www.gov.uk/stamp-duty-land-tax/residential-property-rates">📖 Read the official rates here</button></p></div>');
    var calc = function () {
      var price = Math.max(0, +p.querySelector("#sb-pp").value || 0), kind = p.querySelector("#sb-kind").value, r = sdlt(price, kind);
      var label = { ftb: "first-time buyer", move: "buyer moving home", add: "buyer of an extra home" }[kind];
      p.querySelector("#sb-so").innerHTML = '<div class="sb-big">' + money(r.total) + '</div><div class="sb-note" style="margin-top:0">Stamp Duty for a ' + label + ' on a ' + money(price) + ' home</div>' +
        (r.ftbLost ? '<div class="sb-tip">First-time buyer relief only applies to homes costing <b>£500,000 or less</b>, so normal rates are used.</div>' : "") +
        '<table class="sb-table"><tr><th>Part of the price</th><th>Rate</th><th>Tax</th></tr>' + r.rows.map(function (x) { return '<tr><td>' + money(x[0]) + ' – ' + money(x[1]) + '</td><td>' + Math.round(x[2] * 100) + '%</td><td>' + money(x[3]) + '</td></tr>'; }).join("") + '</table>' +
        '<button class="sb-b alt" data-note="' + esc("Stamp Duty: " + money(r.total) + " for a " + label + " on a " + money(price) + " home (GOV.UK rates from 1 April 2025)") + '">📝 Add to my notes</button>';
    };
    p.querySelector("#sb-pp").oninput = calc; p.querySelector("#sb-kind").onchange = calc; calc();
  };

  /* 🗺 Map (OpenStreetMap) */
  TOOLS.map = function (a) {
    addr("🗺 <b>Map</b> · OpenStreetMap");
    var p = pane('<div class="sb-card"><div class="sb-row"><input class="sb-in" id="sb-mq" placeholder="UK postcode or place, e.g. LS6 1AN or York" value="' + esc(a.q || "") + '"><button class="sb-b" id="sb-mg">Show</button></div><div id="sb-mo" class="sb-note">Type a UK postcode or a town.</div></div><div class="sb-player" style="aspect-ratio:4/3" id="sb-map"></div>');
    var run = function () {
      var term = p.querySelector("#sb-mq").value.trim(); if (!term) return;
      var isPc = /^[A-Za-z]{1,2}\d[A-Za-z\d]?\s*\d[A-Za-z]{2}$/.test(term);
      var url = isPc ? "https://api.postcodes.io/postcodes/" + encodeURIComponent(term) : "https://api.postcodes.io/places?limit=1&q=" + encodeURIComponent(term);
      fetch(url).then(function (r) { return r.json(); }).then(function (j) {
        var r = isPc ? j.result : (j.result || [])[0]; if (!r) throw 0;
        var lat = r.latitude, lon = r.longitude, d = isPc ? .006 : .04;
        p.querySelector("#sb-mo").innerHTML = esc(isPc ? r.postcode + " · " + (r.admin_ward || "") + ", " + (r.admin_district || "") : r.name_1 + ", " + (r.county_unitary || r.region || ""));
        p.querySelector("#sb-map").innerHTML = '<iframe title="Map" src="https://www.openstreetmap.org/export/embed.html?bbox=' + (lon - d) + "," + (lat - d * .6) + "," + (lon + d) + "," + (lat + d * .6) + '&layer=mapnik&marker=' + lat + "," + lon + '"></iframe>';
      }).catch(function () { p.querySelector("#sb-mo").textContent = "Place not found. Try a full UK postcode."; });
    };
    p.querySelector("#sb-mg").onclick = run; p.querySelector("#sb-mq").onkeydown = function (e) { if (e.key === "Enter") run(); }; if (a.q) run();
  };

  /* 🎬 Our videos (from the I Learn English Here Cinema) */
  var vidCache = null;
  function loadVideos() {
    if (vidCache) return Promise.resolve(vidCache);
    var tryN = function (i) { if (i >= VIDEO_FEEDS.length) return Promise.resolve({ videos: [] }); return fetch(VIDEO_FEEDS[i], { cache: "no-cache" }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(function () { return tryN(i + 1); }); };
    return tryN(0).then(function (d) { vidCache = d; return d; });
  }
  function embed(v) {
    if (v.src === "youtube") return "https://www.youtube-nocookie.com/embed/" + v.vid + "?autoplay=1&rel=0&cc_load_policy=1&hl=en";
    if (v.src === "vimeo") return "https://player.vimeo.com/video/" + v.vid + "?autoplay=1";
    if (v.src === "dailymotion") return "https://www.dailymotion.com/embed/video/" + v.vid + "?autoplay=1";
    if (v.src === "rumble") return "https://rumble.com/embed/" + v.vid + "/?autoplay=2";
    if (v.src === "tiktok") return "https://www.tiktok.com/embed/v2/" + v.vid;
    return v.embed || "";
  }
  TOOLS.videos = function (a) {
    addr("🎬 <b>Our videos</b> · I Learn English Here Cinema");
    var p = pane('<div class="sb-card"><div class="sb-row"><input class="sb-in" id="sb-vq" placeholder="Search our videos" value="' + esc(a.q || opts.query || "") + '"><button class="sb-b" id="sb-vg">Search</button></div>' +
      (a.yt ? '<p class="sb-note">YouTube search only works on YouTube: <button class="sb-lnk" data-side="' + esc(a.yt) + '">↗ Open YouTube beside the lesson</button></p>' : "") + '</div><div id="sb-vp"></div><div id="sb-vo"></div>' +
      '<p class="sb-note"><a class="sb-lnk" href="' + BASE + 'cinema.html" target="_blank" rel="noopener">🎬 Open the full Cinema</a></p>');
    var run = function () {
      var term = p.querySelector("#sb-vq").value.toLowerCase().split(/\s+/).filter(function (w) { return w.length > 2; });
      p.querySelector("#sb-vo").innerHTML = '<div class="sb-card"><span class="sb-spin"></span>Loading…</div>';
      loadVideos().then(function (d) {
        var vs = (d.videos || []).map(function (v) { var t = (v.title + " " + (v.tags || []).join(" ")).toLowerCase(); return [term.filter(function (w) { return t.indexOf(w) >= 0; }).length, v]; })
          .sort(function (x, y) { return y[0] - x[0] || String(y[1].date).localeCompare(String(x[1].date)); }).slice(0, 12).map(function (x) { return x[1]; });
        p.querySelector("#sb-vo").innerHTML = vs.length ? '<div class="sb-res">' + vs.map(function (v, k) { return '<div class="sb-r sb-vid" data-vi="' + k + '"><img loading="lazy" alt="" src="' + esc(v.thumb || "") + '"><div><span class="t">' + esc(v.title) + '</span><span class="m">' + esc(v.channel || "") + '</span></div></div>'; }).join("") + '</div>' : '<div class="sb-card">No videos yet.</div>';
        p.querySelector("#sb-vo").onclick = function (e) { var c = e.target.closest("[data-vi]"); if (!c) return; var v = vs[+c.getAttribute("data-vi")];
          p.querySelector("#sb-vp").innerHTML = '<div class="sb-player">' + (v.src === "file" ? '<video controls autoplay playsinline src="' + esc(BASE + v.file) + '"></video>' : '<iframe allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen src="' + esc(embed(v)) + '"></iframe>') + '</div>'; p.scrollTop = 0; };
      });
    };
    p.querySelector("#sb-vg").onclick = run; p.querySelector("#sb-vq").onkeydown = function (e) { if (e.key === "Enter") run(); }; run();
  };

  /* ---------- public API ---------- */
  window.ILEHBrowser = {
    open: function (url, o) { opts = Object.assign(opts, o || {}); go({ url: url }); },
    tool: function (name, o) { opts = Object.assign(opts, o || {}); if (o && o.arg) go({ tool: name, arg: o.arg }); else go({ tool: name, arg: { q: opts.query } }); },
    side: side,
    set: function (o) { opts = Object.assign(opts, o || {}); },
    close: hide,
    loadVideos: loadVideos,
    embedUrl: embed
  };
  /* Any page can opt in: <a href="https://..." data-inbrowser>…</a> */
  document.addEventListener("click", function (e) { var a = e.target.closest("a[data-inbrowser]"); if (a && !e.ctrlKey && !e.metaKey) { e.preventDefault(); window.ILEHBrowser.open(a.href); } });
})();
