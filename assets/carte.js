// Cartes du monde : présence des anime dans le Top 10 hebdomadaire de Netflix, pays par pays.
// Carte schématique, un carré par pays, dessinée sans fond de carte externe.
(function () {
  'use strict';
  var S = window.SD;
  if (!S) return;
  var GEO = window.AM_GEO || null, h = S.h, el = S.el, fr = S.fr, T = S.T, norm = S.norm, byId = S.byId;
  // Position de chaque pays sur la grille : colonne, ligne
  var GRID = {
    is: [12, 1], no: [16, 1], se: [17, 1], fi: [18, 1],
    ca: [3, 2], ie: [12, 2], gb: [13, 2], dk: [16, 2], ee: [18, 2], ru: [20, 2],
    us: [3, 3], nl: [14, 3], de: [15, 3], pl: [16, 3], lt: [17, 3], lv: [18, 3],
    mx: [3, 4], bs: [6, 4], be: [14, 4], lu: [15, 4], cz: [16, 4], sk: [17, 4], ua: [18, 4],
    gt: [3, 5], hn: [4, 5], jm: [6, 5], do: [7, 5], gp: [8, 5], fr: [13, 5], ch: [14, 5], at: [15, 5], hu: [16, 5], ro: [17, 5], kr: [26, 5], jp: [27, 5],
    sv: [3, 6], ni: [4, 6], mq: [8, 6], pt: [11, 6], es: [12, 6], it: [15, 6], si: [16, 6], hr: [17, 6], rs: [18, 6], bg: [19, 6], tr: [20, 6],
    cr: [4, 7], pa: [5, 7], tt: [8, 7], ma: [12, 7], mt: [15, 7], gr: [18, 7], cy: [19, 7], lb: [20, 7], il: [20, 8], jo: [21, 8], kw: [22, 7], bh: [23, 7], pk: [24, 7], hk: [26, 7], tw: [27, 7],
    co: [6, 8], ve: [7, 8], eg: [18, 8], sa: [22, 8], qa: [23, 8], ae: [24, 8], in: [25, 8], bd: [26, 8], th: [27, 8], vn: [28, 8],
    ec: [5, 9], br: [7, 9], om: [24, 9], lk: [25, 9], mv: [24, 10], my: [27, 9], ph: [28, 9],
    pe: [5, 10], bo: [6, 10], py: [7, 10], ng: [14, 10], ke: [19, 10], sg: [27, 10],
    cl: [5, 11], ar: [6, 11], uy: [7, 11], re: [21, 12], mu: [22, 12], id: [28, 11],
    za: [16, 13], au: [27, 13], nc: [29, 12], nz: [29, 14]
  };
  var names = null; try { names = new Intl.DisplayNames([S.lang], { type: 'region' }); } catch (e) {}
  function pays(code) { try { return names.of(code.toUpperCase()) || code.toUpperCase(); } catch (e) { return code.toUpperCase(); } }
  var pct = function (v) { return fr(v, 1) + ' %'; }, sem = function (v) { return T(v > 1 ? '{0} semaines' : '{0} semaine', fr(v)); };
  var nom = function (id) { return byId[id] ? S.titre(byId[id]) : ''; };

  // o : { values: {code: nombre}, fmt, label, picked, onPick(code), lines(code) }
  function carte(box, o) {
    box.replaceChildren(); box.classList.add('chart');
    var vals = o.values || {}, max = 0, n = 0, codes = Object.keys(GRID);
    Object.keys(vals).forEach(function (c) { if (!GRID[c]) return; if (vals[c] > 0) { n++; if (vals[c] > max) max = vals[c]; } });
    var sc = h('div', { class: 'mapscroll' }), map = h('div', { class: 'map', role: 'group', 'aria-label': o.label || '' }), tip = S.tooltip(box);
    codes.forEach(function (c) {
      var v = vals[c], on = v > 0, suivi = GEO && GEO.pays[c], t = h(suivi && o.onPick ? 'button' : 'div', { class: 'tile' + (on ? '' : ' off') + (o.picked === c ? ' sel' : '') }, c.toUpperCase());
      if (suivi && o.onPick) { t.setAttribute('type', 'button'); t.addEventListener('click', function () { o.onPick(c); }); }
      t.style.gridColumn = GRID[c][0]; t.style.gridRow = GRID[c][1];
      if (on) { var p = Math.round(14 + 86 * Math.sqrt(v / max)); t.style.setProperty('--p', p + '%'); if (p > 58) t.classList.add('hi'); }
      t.setAttribute('aria-label', pays(c) + ' : ' + (on ? o.fmt(v) : T('pas de données')));
      t.addEventListener('pointermove', function (e) { tip.show(e, pays(c), on ? (o.lines ? o.lines(c) : [o.fmt(v)]) : [T(suivi ? 'Jamais entré dans le Top 10 de ce pays' : 'Pays non suivi')]); });
      t.addEventListener('pointerleave', tip.hide);
      map.appendChild(t);
    });
    sc.appendChild(map); box.appendChild(sc);
    var lg = h('div', { class: 'maplegend' });
    lg.appendChild(h('span', {}, T('moins'))); lg.appendChild(h('i')); lg.appendChild(h('span', {}, T('plus : {0}', max ? o.fmt(max) : '0'))); lg.appendChild(h('span', { class: 'cnt' }, T('{0} pays', n)));
    box.appendChild(lg);
  }

  // ---------- Une œuvre, pays par pays ----------
  function carteOeuvre(p, id) {
    var g = GEO && GEO.oeuvres[id]; if (!g) return false;
    var M = { cumul: {}, rang: {} }, tot = 0, now = 0, best = 99;
    Object.keys(g).forEach(function (k) { M.cumul[k] = g[k][0]; tot += g[k][0]; if (g[k][2]) { M.rang[k] = 11 - g[k][2]; now++; } if (g[k][1] < best) best = g[k][1]; });
    var tri = function (o) { return Object.keys(o).sort(function (a, b) { return o[b] - o[a]; }); }, tc = tri(M.cumul);
    var cards = el(p + '-cards'); cards.replaceChildren();
    S.kcard(p + '-cards', T('Premier pays'), pays(tc[0]), '', '', T('{0} dans le Top 10 Netflix', sem(M.cumul[tc[0]]))); cards.lastChild.querySelector('.val').className = 'val txt';
    S.kcard(p + '-cards', T('Pays où l’œuvre s’est classée'), fr(tc.length), '', '', T('depuis juillet 2021'));
    S.kcard(p + '-cards', T('Semaines cumulées'), fr(tot), '', '', T('tous pays additionnés'));
    S.kcard(p + '-cards', T('Meilleur rang atteint'), T('n° {0}', best), '', '', now ? T('classée dans {0} pays cette semaine', now) : T('absente des Top 10 cette semaine'));
    var mode = 'cumul', FMT = { cumul: sem, rang: function (v) { return T('n° {0}', 11 - v); } };
    function draw() {
      var vals = M[mode], order = tri(vals);
      document.querySelectorAll('#' + p + '-tabs [data-geo]').forEach(function (b) { var k = b.getAttribute('data-geo'); b.setAttribute('aria-pressed', k === mode ? 'true' : 'false'); b.hidden = !Object.keys(M[k]).length; });
      carte(el(p + '-map'), { values: vals, fmt: FMT[mode], label: T('Carte du monde de la présence de l’œuvre dans le Top 10 Netflix'), lines: function (k) {
        var l = [T('{0} dans le Top 10', sem(g[k][0])), T('Meilleur rang : n° {0}', g[k][1])]; if (g[k][2]) l.push(T('Cette semaine : n° {0}', g[k][2])); return l; } });
      S.drawH(p + '-top', order.slice(0, 10).map(function (k) { return { n: pays(k), v: vals[k] }; }), 'n', 'v', FMT[mode]);
      el(p + '-note').textContent = mode === 'cumul' ? T('Nombre de semaines passées dans le Top 10 Netflix de chaque pays depuis juillet 2021, films et séries. Toutes les saisons d’une série sont comptées ensemble. Netflix ne diffuse pas tous les anime : une œuvre absente du catalogue d’un pays ne peut pas y être classée.') : T('Rang dans le Top 10 Netflix de chaque pays, semaine du {0}.', S.longDate(GEO.semaine));
    }
    document.querySelectorAll('#' + p + '-tabs [data-geo]').forEach(function (b) { b.onclick = function () { mode = b.getAttribute('data-geo'); draw(); }; });
    draw(); return true;
  }

  // ---------- Un pays : ses anime de la semaine et de toujours ----------
  var hist = null;
  function historique(code) {
    if (!hist) { hist = {}; Object.keys(GEO.oeuvres).forEach(function (id) { var o = GEO.oeuvres[id]; Object.keys(o).forEach(function (k) { (hist[k] || (hist[k] = [])).push([+id, o[k][0], o[k][1]]); }); }); Object.keys(hist).forEach(function (k) { hist[k].sort(function (a, b) { return b[1] - a[1]; }); }); }
    return hist[code] || [];
  }
  function cartePays(p, depart) {
    if (!GEO || !el(p + '-map')) return;
    var vals = {}; Object.keys(GEO.pays).forEach(function (k) { vals[k] = GEO.pays[k].part; });
    var cur = GEO.pays[depart] ? depart : GEO.pays.fr ? 'fr' : Object.keys(GEO.pays)[0];
    function draw() {
      var py = GEO.pays[cur];
      carte(el(p + '-map'), { values: vals, fmt: pct, picked: cur, label: T('Carte du monde de la part des anime dans le Top 10 Netflix par pays'), onPick: function (k) { cur = k; draw(); },
        lines: function (k) { var q = GEO.pays[k]; return [T('Part des anime : {0}', pct(q.part)), T(q.top.length > 1 ? '{0} anime classés cette semaine' : '{0} anime classé cette semaine', q.top.length)]; } });
      el(p + '-title').textContent = pays(cur);
      el(p + '-date').textContent = T(py.top.length > 1 ? 'Les anime ont occupé {0} des places du Top 10 Netflix depuis juillet 2021. Semaine du {1} : {2} anime classés.' : 'Les anime ont occupé {0} des places du Top 10 Netflix depuis juillet 2021. Semaine du {1} : {2} anime classé.', pct(py.part), S.longDate(GEO.semaine), py.top.length);
      var H = historique(cur).slice(0, 10).filter(function (r) { return byId[r[0]]; });
      S.drawH(p + '-arts', H.map(function (r) { return { n: nom(r[0]), v: r[1], node: S.cell(byId[r[0]], 26) }; }), 'n', 'v', sem);
      var tb = el('tb-' + p); if (!tb) return;
      S.fill('tb-' + p, py.top.filter(function (r) { return byId[r[0]]; }), function (r) { var o = byId[r[0]], e = GEO.oeuvres[r[0]][cur]; return [[T('n° {0}', r[1]), 1], [S.cell(o, 38)], [T(r[2] === 'F' ? 'Films' : 'Séries')], [sem(e[0]), 1]]; });
      el(p + '-vide').hidden = py.top.length > 0; tb.hidden = !py.top.length;
    }
    draw(); S.redraws.push(draw);
  }

  S.carte = carte; S.carteOeuvre = carteOeuvre; S.cartePays = cartePays; S.pays = pays; S.GEO = GEO;
  var h0 = ''; try { h0 = decodeURIComponent(location.hash.slice(1)); } catch (e) {}
  cartePays('pm', /^[a-z]{2}$/.test(h0) ? h0 : S.lang === 'en' ? 'us' : 'fr');

  if (el('home-map') && GEO) (function () {
    var vals = {}; Object.keys(GEO.pays).forEach(function (k) { vals[k] = GEO.pays[k].part; });
    carte(el('home-map'), { values: vals, fmt: pct, label: T('Carte du monde de la part des anime dans le Top 10 Netflix par pays'), onPick: function (k) { location.href = 'cartes.html#' + k; } });
    S.drawH('home-top', Object.keys(vals).sort(function (a, b) { return vals[b] - vals[a]; }).slice(0, 10).map(function (k) { return { n: pays(k), v: vals[k] }; }), 'n', 'v', pct);
  })();

  // ---------- Page Cartes ----------
  if (el('geo-kpis') && GEO) (function () {
    var codes = Object.keys(GEO.pays), parPart = codes.slice().sort(function (a, b) { return GEO.pays[b].part - GEO.pays[a].part; });
    var arts = Object.keys(GEO.oeuvres).filter(function (id) { return byId[id]; }).map(function (id) {
      var g = GEO.oeuvres[id], ks = Object.keys(g), s = 0, now = 0, best = ks[0];
      ks.forEach(function (k) { s += g[k][0]; if (g[k][2]) now++; if (g[k][0] > g[best][0]) best = k; });
      return { id: +id, o: byId[id], nom: S.titre(byId[id]), n: ks.length, s: s, now: now, best: best, k: norm(byId[id][3]) + ' | ' + norm(byId[id][4]) };
    });
    var inter = arts.slice().sort(function (a, b) { return b.n - a.n || b.s - a.s; }), semaine = arts.slice().sort(function (a, b) { return b.now - a.now || b.s - a.s; });
    S.kcard('geo-kpis', T('Pays suivis'), fr(codes.length), '', '', T('Top 10 Netflix, semaine du {0}', S.longDate(GEO.semaine)));
    S.kcard('geo-kpis', T('Anime repérés'), fr(arts.length), '', '', T('entrés au moins une fois dans un Top 10'));
    S.kcard('geo-kpis', T('Pays le plus amateur d’anime'), pays(parPart[0]), '', '', T('{0} des places du Top 10 depuis 2021', pct(GEO.pays[parPart[0]].part)));
    S.kcard('geo-kpis', T('Le plus classé cette semaine'), semaine[0].now ? semaine[0].nom : T('Aucun'), '', '', T('présent dans {0} pays', semaine[0].now));
    [2, 3].forEach(function (i) { el('geo-kpis').children[i].querySelector('.val').className = 'val txt'; });
    S.fill('tb-pays', parPart, function (k, i) { var q = GEO.pays[k], t = q.top[0] && byId[q.top[0][0]]; return [[i + 1, 1], [pays(k)], [pct(q.part), 1], [fr(q.c), 1], [fr(q.top.length), 1], [t ? S.cell(t, 32) : T('aucun cette semaine')]]; });
    S.fill('tb-inter', inter.slice(0, 30), function (a, i) { return [[i + 1, 1], [S.cell(a.o, 36)], [fr(a.n), 1], [fr(a.s), 1], [fr(a.now), 1], [pays(a.best)]]; });
    var q = el('gq'), sugg = el('gsugg'), index = arts.slice().sort(function (a, b) { return b.s - a.s; });
    function choisir(a) {
      sugg.replaceChildren(); q.value = '';
      el('ga-name').replaceChildren(S.withThumb(S.poster(a.o[13], a.nom, 44), h('a', { href: S.lien(a.o) }, a.nom)));
      carteOeuvre('ga', a.id);
      try { history.replaceState(null, '', '#o=' + a.id); } catch (e) {}
    }
    function chercher() {
      var t = norm(q.value.trim()), res = []; sugg.replaceChildren(); if (!t) return res;
      for (var i = 0; i < index.length && res.length < 8; i++) if (index[i].k.indexOf(t) >= 0) res.push(index[i]);
      res.forEach(function (a) {
        var b = h('button', { type: 'button' }); b.appendChild(S.withThumb(S.poster(a.o[13], a.nom, 32), a.nom)); b.appendChild(h('small', {}, T('{0} pays', a.n)));
        b.addEventListener('click', function () { choisir(a); }); var li = h('li'); li.appendChild(b); sugg.appendChild(li);
      });
      if (!res.length) sugg.appendChild(h('li', { class: 'none' }, T('Aucun anime de ce nom n’est entré dans un Top 10 Netflix.')));
      return res;
    }
    q.addEventListener('input', chercher);
    el('gsearch').addEventListener('submit', function (e) { e.preventDefault(); var r = chercher(); if (r.length) choisir(r[0]); });
    var dep = /^o=/.test(h0) ? index.filter(function (a) { return String(a.id) === h0.slice(2); })[0] : null;
    choisir(dep || index[0]);
    S.redraws.push(function () { var id = /^#o=/.test(location.hash) ? +location.hash.slice(3) : index[0].id; carteOeuvre('ga', id); });
  })();
})();
