/* I Learn English Here — "Learners around the world" live map, by Online Business Awareness.
   Put <div id="ileh-globe"></div> on a page and load this file with defer.
   - Everyone with the page open shows as a small anonymous "live" dot at their time-zone city (no IP lookup, no third party).
   - Students can CHOOSE to add a pin: colour + emoji avatar + level. No names, no photos, no free text.
   - A student's pin glows when they are online now, and stays as a "visited" pin when they're away.
   Map: Leaflet + OpenStreetMap tiles (free). Loads only when the map scrolls into view (light on phones). */
(function () {
  var EP = 'https://script.google.com/macros/s/AKfycbxBML0DpmUNRfGFTmIeBZNBbuNO03ovkRX06n8HDSMB91P9yEpZ8yZQvn6jqr0IAham5w/exec'; // ← Apps Script web app URL (…/exec). Empty = preview mode: only your own pin, saved on this device.
  var BEAT_MS = 60000;
  var COLOURS = ['#1f7a6c', '#e0a548', '#d9534f', '#3a7bd5', '#8e44ad', '#e67e22', '#2ecc71', '#e84393'];
  var COLOUR_NAMES = ['Teal', 'Gold', 'Red', 'Blue', 'Purple', 'Orange', 'Green', 'Pink'];
  var EMOJIS = ['🙂', '😎', '🤓', '🦁', '🐼', '🐯', '🦊', '🐸', '🐨', '🦉', '🐬', '🌟', '🚀', '🌸', '⚽', '📚'];
  var LEVELS = ['Just starting', 'Foundation', 'Beginner', 'Elementary', 'Intermediate', 'Advanced'];

  var box = document.getElementById('ileh-globe'); if (!box) return;
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }

  var myId = ls('ileh.mapId');
  if (!myId) { myId = ''; var ch = 'abcdefghijklmnopqrstuvwxyz0123456789'; for (var i = 0; i < 16; i++) myId += ch[Math.floor(Math.random() * 36)]; ls('ileh.mapId', myId); }
  var myPin = null; try { myPin = JSON.parse(ls('ileh.mapPin')); } catch (e) {}
  var tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
  var lang = (navigator.language || '').split('-'); var cc = (lang[1] || '').toUpperCase();
  var home = null; // [lat, lon] from time zone

  /* ---------- styles ---------- */
  var css = '#ileh-globe{background:#fff;border:1px solid var(--line,#dbe8e5);border-radius:18px;overflow:hidden;box-shadow:0 6px 24px rgba(19,42,46,.06)}' +
    '.ig-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.6rem;padding:1rem 1.1rem .7rem}' +
    '.ig-head h3{margin:0;font-size:1.15rem}.ig-stats{font-size:.9rem;color:var(--muted,#54706c)}.ig-stats b{color:var(--ink,#132a2e)}' +
    '.ig-dotlive{display:inline-block;width:9px;height:9px;border-radius:50%;background:#2ecc71;margin-right:.3em;box-shadow:0 0 0 0 rgba(46,204,113,.7);animation:igp 1.8s infinite}' +
    '.ig-map{height:min(62vh,440px);background:#cfe6ea}' +
    '.ig-bar{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;justify-content:space-between;padding:.7rem 1.1rem 1rem;font-size:.85rem;color:var(--muted,#54706c)}' +
    '.ig-legend span{margin-right:.9rem;white-space:nowrap}.ig-legend i{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:.3em;vertical-align:-1px}' +
    '.ig-btn{background:var(--accent,#1f7a6c);color:#fff;border:0;border-radius:999px;padding:.55rem 1.1rem;font:inherit;font-weight:600;cursor:pointer}.ig-btn:hover{background:var(--accent-dk,#175f54)}' +
    '.ig-btn.ghost{background:#fff;color:var(--accent,#1f7a6c);border:1px solid var(--line,#dbe8e5)}' +
    '.ig-pick{padding:0 1.1rem 1.1rem;display:none}.ig-pick.open{display:block}.ig-pick h4{margin:.6rem 0 .4rem;font-size:.95rem}' +
    '.ig-row{display:flex;flex-wrap:wrap;gap:.4rem}.ig-row button{border:2px solid transparent;background:#f1f6f5;border-radius:12px;min-width:42px;height:42px;font-size:1.3rem;cursor:pointer;padding:0 .5rem}' +
    '.ig-row button.on{border-color:var(--accent,#1f7a6c);background:#e3f2ef}.ig-row.c button{border-radius:50%;width:38px;min-width:38px;height:38px}.ig-row.c button.on{border-color:#132a2e;transform:scale(1.1)}' +
    '.ig-row.l button{font-size:.85rem;height:auto;padding:.45rem .7rem}' +
    '.ig-note{font-size:.8rem;color:var(--muted,#54706c);margin:.7rem 0}' +
    '.ig-pin{position:relative;width:38px;height:38px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center}' +
    '.ig-pin span{transform:rotate(45deg);font-size:18px;line-height:1}.ig-pin.away{opacity:.72;filter:saturate(.75)}.ig-pin.old{opacity:.45;filter:grayscale(.5)}' +
    '.ig-pin.live{animation:igp 1.8s infinite}.ig-pin.me{outline:3px dashed #132a2e;outline-offset:2px}' +
    '.ig-anon{width:14px;height:14px;border-radius:50%;background:#2ecc71;border:2px solid #fff;box-shadow:0 0 0 0 rgba(46,204,113,.7);animation:igp 1.8s infinite;font:700 9px/10px sans-serif;color:#fff;text-align:center}' +
    '.ig-anon.many{width:22px;height:22px;line-height:18px;font-size:11px}' +
    '@keyframes igp{0%{box-shadow:0 0 0 0 rgba(46,204,113,.75)}70%{box-shadow:0 0 0 12px rgba(46,204,113,0)}100%{box-shadow:0 0 0 0 rgba(46,204,113,0)}}' +
    '.ig-load{display:flex;align-items:center;justify-content:center;height:100%;color:#54706c;font-size:.95rem}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  box.innerHTML =
    '<div class="ig-head"><h3>🌍 Learners around the world</h3><div class="ig-stats" aria-live="polite"><span class="ig-dotlive"></span><b class="ig-n">…</b> learning now · <b class="ig-p">…</b> pins · <b class="ig-c">…</b> countries</div></div>' +
    '<div class="ig-map" role="region" aria-label="World map of learners"><div class="ig-load">Loading the world map…</div></div>' +
    '<div class="ig-bar"><div class="ig-legend"><span><i style="background:#2ecc71"></i>Online now (lights up)</span><span><i style="background:#1f7a6c;opacity:.7"></i>Visited</span><span><i style="background:#999;opacity:.45"></i>Not seen for a while</span></div>' +
    '<button class="ig-btn ig-open" type="button">📍 Add my pin</button></div>' +
    '<div class="ig-pick"><h4>1 · Choose your pin colour</h4><div class="ig-row c ig-cols"></div>' +
    '<h4>2 · Choose your avatar</h4><div class="ig-row ig-ems"></div>' +
    '<h4>3 · Your English level</h4><div class="ig-row l ig-lvs"></div>' +
    '<h4>4 · Your spot</h4><p class="ig-note" style="margin-top:0">We put you near your city using your phone’s time zone. <b>Tap the map</b> to move your pin closer to home (it’s rounded to about 10 km, so nobody sees your street).</p>' +
    '<div class="ig-acts" style="display:flex;flex-wrap:wrap;gap:.6rem"><button class="ig-btn ig-save" type="button">✅ Save my pin</button><button class="ig-btn ghost ig-del" type="button" style="display:none">Remove my pin</button><button class="ig-btn ghost ig-cancel" type="button">Close</button></div>' +
    '<p class="ig-note">Safe and private: no names, no photos, no sign-up. Only a colour, an emoji and an approximate spot. Your pin lights up when you’re on the site. <a href="privacy.html">Privacy</a></p></div>';

  var $ = function (s) { return box.querySelector(s); };
  var draft = myPin ? JSON.parse(JSON.stringify(myPin)) : { c: Math.floor(Math.random() * 8), e: 0, l: 0, lat: null, lon: null };
  function chips(sel, items, key, render) {
    var row = $(sel); row.innerHTML = '';
    items.forEach(function (it, i) {
      var b = document.createElement('button'); b.type = 'button'; render(b, it, i);
      if (draft[key] === i) b.className = 'on';
      b.onclick = function () { draft[key] = i; chips(sel, items, key, render); drawDraft(); };
      row.appendChild(b);
    });
  }
  function buildPicker() {
    chips('.ig-cols', COLOURS, 'c', function (b, c, i) { b.style.background = c; b.setAttribute('aria-label', COLOUR_NAMES[i]); });
    chips('.ig-ems', EMOJIS, 'e', function (b, e) { b.textContent = e; b.setAttribute('aria-label', 'avatar ' + e); });
    chips('.ig-lvs', LEVELS, 'l', function (b, l) { b.textContent = l; });
    $('.ig-del').style.display = myPin ? '' : 'none';
    $('.ig-save').textContent = myPin ? '✅ Update my pin' : '✅ Save my pin';
  }

  /* ---------- map ---------- */
  var L, map, layer, draftMarker, data = { live: [], pins: [], liveCount: 0 };
  function load(src, isCss) {
    return new Promise(function (ok, no) {
      var el = document.createElement(isCss ? 'link' : 'script');
      if (isCss) { el.rel = 'stylesheet'; el.href = src; } else { el.src = src; }
      el.onload = ok; el.onerror = no; document.head.appendChild(el);
    });
  }
  function pinIcon(p, cls) {
    return L.divIcon({ className: '', iconSize: [38, 38], iconAnchor: [19, 38], popupAnchor: [0, -34],
      html: '<div class="ig-pin ' + cls + '" style="background:' + (COLOURS[p.c] || COLOURS[0]) + '"><span>' + (EMOJIS[p.e] || EMOJIS[0]) + '</span></div>' });
  }
  function agoText(h) { if (h < 1) return 'within the last hour'; if (h < 24) return h + ' hours ago'; var d = Math.round(h / 24); return d === 1 ? 'yesterday' : d + ' days ago'; }
  function flag(c) { return /^[A-Z]{2}$/.test(c || '') ? String.fromCodePoint.apply(null, c.split('').map(function (x) { return 127397 + x.charCodeAt(0); })) + ' ' : ''; }

  function draw() {
    if (!map) return;
    layer.clearLayers();
    var countries = {}, mine = myId.slice(0, 6), pinnedHere = {};
    data.pins.forEach(function (p) {
      if (p.cc) countries[p.cc] = 1;
      var isMe = p.k === mine; if (isMe && myPin) { if (p.live) pinnedHere[p.lat + ',' + p.lon] = (pinnedHere[p.lat + ',' + p.lon] || 0) + 1; return; } // own pin drawn locally
      var cls = p.live ? 'live' : (p.ago > 24 * 30 ? 'old' : 'away');
      if (p.live) pinnedHere[p.lat + ',' + p.lon] = (pinnedHere[p.lat + ',' + p.lon] || 0) + 1;
      L.marker([p.lat, p.lon], { icon: pinIcon(p, cls), zIndexOffset: p.live ? 1000 : 0, keyboard: false })
        .bindPopup('<b>' + (EMOJIS[p.e] || '') + ' ' + flag(p.cc) + 'English learner</b><br>' + (LEVELS[p.l] || '') + '<br>' + (p.live ? '🟢 <b>Online now</b>' : 'Last here ' + agoText(p.ago)))
        .addTo(layer);
    });
    data.live.forEach(function (d) {
      if (d.cc) countries[d.cc] = 1;
      var anon = d.n - (pinnedHere[d.lat + ',' + d.lon] || 0); if (anon <= 0) return;
      L.marker([d.lat, d.lon], { icon: L.divIcon({ className: '', iconSize: anon > 1 ? [22, 22] : [14, 14], html: '<div class="ig-anon' + (anon > 1 ? ' many' : '') + '">' + (anon > 1 ? anon : '') + '</div>' }), keyboard: false })
        .bindPopup(anon + (anon > 1 ? ' learners' : ' learner') + ' online now 🟢').addTo(layer);
    });
    if (myPin) { countries[cc || 'XX'] = 1; drawMine(); }
    var pinsN = data.pins.length + (myPin && !data.pins.some(function (p) { return p.k === mine; }) ? 1 : 0);
    $('.ig-n').textContent = Math.max(1, data.liveCount || 0);
    $('.ig-p').textContent = pinsN;
    delete countries.XX;
    $('.ig-c').textContent = Math.max(1, Object.keys(countries).length);
  }
  function drawMine() {
    if (!myPin || myPin.lat === null) return;
    L.marker([myPin.lat, myPin.lon], { icon: pinIcon(myPin, 'live me'), zIndexOffset: 2000 })
      .bindPopup('<b>' + EMOJIS[myPin.e] + ' This is you!</b><br>' + LEVELS[myPin.l] + '<br>🟢 Online now').addTo(layer);
  }
  function drawDraft() {
    if (!map || !$('.ig-pick').classList.contains('open')) return;
    if (draft.lat === null && home) { draft.lat = home[0]; draft.lon = home[1]; }
    if (draft.lat === null) return;
    if (draftMarker) draftMarker.remove();
    draftMarker = L.marker([draft.lat, draft.lon], { icon: pinIcon(draft, 'live me'), zIndexOffset: 3000 }).addTo(map);
  }

  function init() {
    Promise.all([
      load('https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css', true),
      load('https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'),
      fetch('/assets/ileh-tz.json').then(function (r) { return r.json(); }).then(function (t) { home = t[tz] || null; }).catch(function () {})
    ]).then(function () {
      L = window.L; $('.ig-map').innerHTML = '';
      map = L.map($('.ig-map'), { worldCopyJump: true, minZoom: 1, maxZoom: 9, scrollWheelZoom: false, attributionControl: true }).setView([18, 20], 2);
      if (window.innerWidth < 600) map.setView([15, 30], 1);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 9, attribution: '© OpenStreetMap' }).addTo(map);
      layer = L.layerGroup().addTo(map);
      map.on('click', function (e) {
        if (!$('.ig-pick').classList.contains('open')) return;
        draft.lat = Math.round(e.latlng.lat * 10) / 10; draft.lon = Math.round(L.Util.wrapNum(e.latlng.lng, [-180, 180], true) * 10) / 10; drawDraft();
      });
      draw(); beat(); setInterval(function () { if (!document.hidden) beat(); }, BEAT_MS);
      document.addEventListener('visibilitychange', function () { if (!document.hidden) beat(); });
    }).catch(function () { $('.ig-map').innerHTML = '<div class="ig-load">The map couldn’t load on this connection. Try again later 🙂</div>'; });
  }

  /* ---------- backend ---------- */
  function send(body) {
    if (!EP) return Promise.resolve(null);
    return fetch(EP, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); }).catch(function () { return null; });
  }
  function beat() {
    var spot = myPin && myPin.lat !== null ? [myPin.lat, myPin.lon] : home;
    if (!EP) { draw(); return; }
    if (!spot) { fetch(EP).then(function (r) { return r.json(); }).then(function (d) { if (d && d.ok) { data = d; draw(); } }).catch(function () {}); return; }
    send({ a: 'beat', id: myId, lat: spot[0], lon: spot[1], cc: cc, pinned: myPin ? 1 : 0 }).then(function (d) { if (d && d.ok) { data = d; draw(); } });
  }

  $('.ig-open').onclick = function () {
    if (myPin) draft = JSON.parse(JSON.stringify(myPin));
    buildPicker(); $('.ig-pick').classList.add('open'); $('.ig-open').style.display = 'none';
    drawDraft(); if (map && draft.lat !== null) map.setView([draft.lat, draft.lon], 4);
  };
  function close() { $('.ig-pick').classList.remove('open'); $('.ig-open').style.display = ''; if (draftMarker) { draftMarker.remove(); draftMarker = null; } $('.ig-open').textContent = myPin ? '📍 Edit my pin' : '📍 Add my pin'; }
  $('.ig-cancel').onclick = close;
  $('.ig-save').onclick = function () {
    if (draft.lat === null) { alert('Tap the map to place your pin first 🙂'); return; }
    myPin = { c: draft.c, e: draft.e, l: draft.l, lat: draft.lat, lon: draft.lon };
    ls('ileh.mapPin', JSON.stringify(myPin)); close(); draw();
    send({ a: 'pin', id: myId, lat: myPin.lat, lon: myPin.lon, c: myPin.c, e: myPin.e, l: myPin.l, cc: cc }).then(function (d) { if (d && d.pins) { data = d; draw(); } });
    try { if (window.obaTrack) window.obaTrack('map_pin'); } catch (e) {}
  };
  $('.ig-del').onclick = function () {
    myPin = null; ls('ileh.mapPin', null); close(); draw(); send({ a: 'unpin', id: myId });
  };
  if (myPin) $('.ig-open').textContent = '📍 Edit my pin';

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); init(); } }, { rootMargin: '300px' });
    io.observe(box);
  } else init();
})();
