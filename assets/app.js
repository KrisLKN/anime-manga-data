// Anime et manga en chiffres : script commun à toutes les pages, sans dépendance.
(function () {
  'use strict';
  var CSV = window.AM_CSV || {}, LIVE = window.AM_LIVE || null;
  var NS = 'http://www.w3.org/2000/svg', CUR = null, redraws = [];
  var I = window.I18N || { lang: 'fr', T: function (t) { var a = arguments; return t.replace(/\{(\d)\}/g, function (_, i) { return a[+i + 1]; }); } };
  var T = I.T, LOC = I.lang === 'en' ? 'en-US' : 'fr-FR';

  // ---------- Outils ----------
  var fr = function (n, d) { return Number(n).toLocaleString(LOC, { maximumFractionDigits: d == null ? 2 : d }); };
  var sign = function (n) { return (n > 0 ? '+' : '') + fr(n, 1) + ' %'; };
  var norm = function (t) { return t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); };
  var el = function (id) { return document.getElementById(id); };
  function parse(name) {
    if (!CSV[name]) return [];
    var lines = CSV[name].split(/\r?\n/), head = lines.shift().split(',');
    return lines.map(function (l) { var c = l.split(','), o = {}; head.forEach(function (k, i) { o[k] = c[i] === undefined ? '' : c[i]; }); return o; });
  }
  function h(tag, attrs, text) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  function s(tag, attrs, text) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  function css(name) { return getComputedStyle(CUR || document.documentElement).getPropertyValue(name).trim(); }
  function longDate(iso) {
    var d = new Date(iso.length === 10 ? iso + 'T00:00:00Z' : iso);
    return isNaN(d) ? '' : d.toLocaleDateString(LOC, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  }
  function tooltip(box) {
    var t = h('div', { class: 'tip' }); t.hidden = true; box.appendChild(t);
    return {
      show: function (evt, title, lines) {
        t.replaceChildren(h('b', {}, title)); lines.forEach(function (l) { t.appendChild(h('div', {}, l)); });
        t.hidden = false;
        var b = box.getBoundingClientRect(), x = evt.clientX - b.left + 14, y = evt.clientY - b.top + 14;
        if (x + t.offsetWidth > b.width) x = Math.max(0, evt.clientX - b.left - t.offsetWidth - 14);
        t.style.left = x + 'px'; t.style.top = y + 'px';
      },
      hide: function () { t.hidden = true; }
    };
  }
  function legend(box, items) {
    var l = h('div', { class: 'legend' });
    items.forEach(function (it) { var sp = h('span'), i = h('i'); i.style.background = it[1]; sp.appendChild(i); sp.appendChild(document.createTextNode(it[0])); l.appendChild(sp); });
    box.appendChild(l);
  }
  function niceMax(v) { var p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
  function yAxis(svg, max, m, W, H) {
    for (var i = 0; i <= 4; i++) {
      var v = max * i / 4, y = H - m.b - (H - m.b - m.t) * i / 4;
      svg.appendChild(s('line', { x1: m.l, x2: W - m.r, y1: y, y2: y, stroke: css('--grid') }));
      svg.appendChild(s('text', { x: m.l - 8, y: y + 4, 'text-anchor': 'end' }, fr(v)));
    }
  }
  function kcard(target, lab, val, unit, chg, rest) {
    var card = h('div', { class: 'card kpi' }); card.appendChild(h('div', { class: 'lab' }, lab));
    var v = h('div', { class: 'val' }, val + ' '); v.appendChild(h('small', {}, T(unit))); card.appendChild(v);
    var c = h('div', { class: 'chg' }); if (chg) c.appendChild(h('span', { class: chg.charAt(0) === '-' ? 'down' : 'up' }, chg));
    c.appendChild(document.createTextNode(rest || '')); card.appendChild(c); el(target).appendChild(card);
  }
  function fill(id, rows, cells) {
    var tb = document.querySelector('#' + id + ' tbody'); tb.replaceChildren();
    rows.forEach(function (r, i) {
      var tr = h('tr');
      cells(r, i).forEach(function (c) { var td = h('td', c[1] ? { class: c[1] === 1 ? 'n' : c[1] } : {}); if (c[0] instanceof Node) td.appendChild(c[0]); else td.textContent = typeof c[0] === 'string' ? T(c[0]) : c[0]; tr.appendChild(td); });
      tb.appendChild(tr);
    });
  }
  // Barres horizontales en HTML
  function drawH(id, rows, lab, val, fmt, highlight) {
    var box = el(id); box.replaceChildren(); CUR = box;
    var wrap = h('div', { class: 'hbar', role: 'img', 'aria-label': rows.map(function (r) { return T(String(r[lab])) + ' ' + fmt(r[val]); }).join(', ') });
    var max = Math.max.apply(null, rows.map(function (r) { return +r[val]; }));
    rows.forEach(function (r) {
      if (r.node) { var lc = h('div'); lc.appendChild(r.node); wrap.appendChild(lc); } else wrap.appendChild(h('div', {}, T(String(r[lab]))));
      var tr = h('div', { class: 'track' }), b = h('div', { class: 'bar' + (highlight && r[lab] !== highlight ? ' ctx' : '') });
      b.style.width = (+r[val] / max * 100) + '%'; tr.appendChild(b); wrap.appendChild(tr);
      wrap.appendChild(h('div', { class: 'num' }, fmt(r[val])));
    });
    box.appendChild(wrap);
  }
  // Barres verticales (empilées ou simples)
  function drawBars(id, rows, xKey, parts, unit, label, dec) {
    var box = el(id); box.replaceChildren(); CUR = box;
    if (parts.length > 1) legend(box, parts.map(function (p) { return [p.name, css(p.color)]; }));
    var W = Math.max(280, box.clientWidth), H = 280, m = { t: 20, r: 8, b: 28, l: 44 };
    var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': label });
    var tot = function (r) { return parts.reduce(function (a, p) { return a + p.get(r); }, 0); };
    var max = niceMax(Math.max.apply(null, rows.map(tot)));
    var step = (W - m.l - m.r) / rows.length, bw = Math.min(46, step * 0.7);
    var Y = function (v) { return H - m.b - (H - m.b - m.t) * v / max; };
    yAxis(svg, max, m, W, H);
    box.appendChild(svg);
    var tip = tooltip(box), every = step < 38 ? 2 : 1;
    rows.forEach(function (r, i) {
      var cx = m.l + step * (i + 0.5), acc = 0, g = s('g');
      parts.forEach(function (p, pi) {
        var v = p.get(r), y1 = Y(acc + v), hgt = Y(acc) - y1 - (pi < parts.length - 1 ? 1.5 : 0);
        g.appendChild(s('rect', { x: cx - bw / 2, y: y1, width: bw, height: Math.max(0, hgt), fill: css(p.color), rx: 2 })); acc += v;
      });
      if ((rows.length - 1 - i) % every === 0) {
        svg.appendChild(s('text', { x: cx, y: H - 8, 'text-anchor': 'middle' }, r[xKey]));
        var t = s('text', { x: cx, y: Y(acc) - 5, 'text-anchor': 'middle' }, fr(acc, dec)); t.style.fill = css('--fg'); svg.appendChild(t);
      }
      g.addEventListener('pointermove', function (e) {
        var lines = parts.map(function (p) { return p.name + ' : ' + fr(p.get(r)) + ' ' + unit; });
        if (parts.length > 1) lines.push(T('Total : {0}', fr(acc) + ' ' + unit));
        tip.show(e, r[xKey], lines);
      });
      g.addEventListener('pointerleave', tip.hide);
      svg.appendChild(g);
    });
  }

  // ---------- Œuvres : une ligne par anime ou manga (voir scripts/update.js) ----------
  var CDN = 'https://s4.anilist.co/file/anilistcdn/media/';
  var O = LIVE ? LIVE.oeuvres : [], byId = {}; O.forEach(function (o) { byId[o[0]] = o; });
  var big = function (n) { return n >= 1e6 ? fr(n / 1e6, 2) + ' M' : n >= 1e4 ? fr(n / 1e3, 0) + ' k' : fr(n); };
  var titre = function (o) { return o[4] || o[3]; };
  var FORMATS = { TV: 'Série TV', TV_SHORT: 'Série courte', MOVIE: 'Film', SPECIAL: 'Épisode spécial', OVA: 'OAV', ONA: 'Série en ligne', MUSIC: 'Clip', MANGA: 'Manga', NOVEL: 'Light novel', ONE_SHOT: 'One shot' };
  var STATUTS = { FINISHED: 'Terminé', RELEASING: 'En cours', NOT_YET_RELEASED: 'À venir', CANCELLED: 'Annulé', HIATUS: 'En pause' };
  var format = function (f) { return T(FORMATS[f] || f || 'Œuvre'); }, statut = function (s) { return T(STATUTS[s] || s || ''); };
  var GENRES = { Adventure: 'Aventure', Comedy: 'Comédie', Drama: 'Drame', Horror: 'Horreur', 'Mahou Shoujo': 'Magical girl', Music: 'Musique', Mystery: 'Mystère', Psychological: 'Psychologique', 'Sci-Fi': 'Science-fiction', 'Slice of Life': 'Tranche de vie', Sports: 'Sport', Supernatural: 'Surnaturel' };
  var genre = function (g) { return I.lang === 'en' ? g : GENRES[g] || g; };
  var note = function (v) { return v ? fr(v / 10, 1) : T('n. c.'); };
  var lien = function (o) { return 'oeuvre.html#' + o[0]; };
  function poster(path, label, w) {
    var sp = h('span', { class: 'thumb poster' }); if (w) { sp.style.width = w + 'px'; sp.style.fontSize = Math.round(w * 0.4) + 'px'; }
    sp.appendChild(h('i', {}, (String(label || '?').trim().charAt(0) || '?').toUpperCase()));
    var src = /^https:\/\//.test(path || '') ? path : path ? CDN + (w && w <= 60 ? path : path.replace('/small/', '/medium/')) : '';
    if (src) { var im = h('img', { src: src, alt: '', loading: 'lazy' }); im.addEventListener('error', function () { im.remove(); }); sp.appendChild(im); }
    return sp;
  }
  function withThumb(t, node) { var w = h('span', { class: 'withthumb' }); w.appendChild(t); w.appendChild(node instanceof Node ? node : h('span', {}, node)); return w; }
  var cell = function (o, w) { return withThumb(poster(o[13], titre(o), w || 34), h('a', { href: lien(o), class: 'linkbtn' }, titre(o))); };

  window.SD = { LIVE: LIVE, O: O, byId: byId, fr: fr, sign: sign, big: big, norm: norm, el: el, h: h, kcard: kcard, fill: fill, withThumb: withThumb, poster: poster, cell: cell, titre: titre, lien: lien,
    format: format, statut: statut, genre: genre, note: note, drawBars: drawBars, drawH: drawH, longDate: longDate, redraws: redraws, T: T, lang: I.lang, loc: LOC, tooltip: tooltip, parse: parse, CDN: CDN };

  document.querySelectorAll('[data-maj]').forEach(function (e) { e.textContent = LIVE ? T('Données mises à jour le {0}', longDate(LIVE.maj)) : T('Données indisponibles'); });
  document.querySelectorAll('.hero > .in').forEach(function (e) { var s2 = h('div', { class: 'swoosh', 'aria-hidden': 'true' }); s2.appendChild(h('i')); s2.appendChild(h('i')); s2.appendChild(h('i')); e.parentNode.insertBefore(s2, e); });

  var anime = O.filter(function (o) { return o[1] === 'A'; }), manga = O.filter(function (o) { return o[1] === 'M'; });
  var strip = el('strip');
  if (strip && LIVE) {
    var row = h('div', { class: 'row' }), list = LIVE.classements.tendances_anime.liste.slice(0, 16);
    list.concat(list).forEach(function (o, i) {
      var l = h('a', { href: lien(o) }); if (i >= list.length) { l.setAttribute('aria-hidden', 'true'); l.setAttribute('tabindex', '-1'); }
      l.appendChild(poster(o[13], titre(o), 104)); l.appendChild(h('b', {}, titre(o))); l.appendChild(h('small', {}, T('{0} utilisateurs', big(o[5])))); row.appendChild(l);
    });
    strip.appendChild(row);
  }

  // ---------- Page Marché ----------
  if (el('gkpis')) (function () {
    var R = {}; parse('reperes').forEach(function (r) { R[r.id] = +r.valeur; });
    var marche = parse('anime_marche'), mf = parse('manga_france');
    el('lead').textContent = T('En 2025, l’animation japonaise a généré {0} milliards de yens, dont {1} % hors du Japon. C’est {2} % de plus qu’en 2024, et la troisième année de suite où l’étranger pèse plus lourd que le marché japonais.', fr(R.anime_total_2025 * 1000), fr(R.anime_part_etranger_2025, 1), fr(R.anime_croissance_2025, 1));
    kcard('gkpis', T('Marché mondial de l’anime'), fr(R.anime_total_2025 * 1000), 'Md¥', sign(R.anime_croissance_2025), T(' en 2025 · AJA, provisoire'));
    kcard('gkpis', T('Part réalisée hors du Japon'), fr(R.anime_part_etranger_2025, 1), '%', '', T('des revenus 2025 · AJA'));
    kcard('gkpis', T('Abonnés payants de Crunchyroll'), fr(R.crunchyroll_abonnes_2026), 'M', '', T('en mars 2026, contre {0} M un an plus tôt · Sony', fr(R.crunchyroll_abonnes_2025)));
    kcard('gkpis', T('Mangas vendus en France'), fr(R.manga_france_ex_2024, 1), 'M', sign(R.manga_france_var_2024), T(' en 2024 · GfK'));
    kcard('fr', T('Chiffre d’affaires de la BD en 2025'), fr(R.bd_france_ca_2025, 1), 'M€', sign(R.bd_france_var_ca_2025), T(' sur un an, mangas compris'));
    kcard('fr', T('Exemplaires de BD vendus'), fr(R.bd_france_ex_2025, 1), 'M', sign(R.bd_france_var_ex_2025), T(' sur un an, mangas compris'));
    kcard('fr', T('Chiffre d’affaires du manga'), fr(R.manga_france_ca_2024), 'M€', '', T('en 2024 · GfK'));
    kcard('fr', T('Prix moyen d’une BD'), fr(R.bd_france_prix_2025, 2), '€', '', T('en 2025, mangas compris'));
    function draw() {
      drawBars('ch-marche', marche, 'annee', [
        { name: T('Japon'), color: '--c2', get: function (r) { return Math.round(r.japon * 1000); } },
        { name: T('Hors du Japon'), color: '--c1', get: function (r) { return Math.round(r.etranger * 1000); } }
      ], T('Md¥'), T('Marché de l’animation japonaise par année, en milliards de yens, Japon et étranger'), 0);
      drawBars('ch-manga-fr', mf, 'annee', [{ name: T('Exemplaires'), color: '--c1', get: function (r) { return +r.exemplaires_m; } }], 'M', T('Mangas vendus en France par année, en millions d’exemplaires'), 1);
      if (!LIVE) return;
      drawH('ch-top-anime', anime.slice(0, 10).map(function (o) { return { n: titre(o), v: o[5], node: cell(o, 28) }; }), 'n', 'v', big);
      drawH('ch-top-manga', manga.slice(0, 10).map(function (o) { return { n: titre(o), v: o[5], node: cell(o, 28) }; }), 'n', 'v', big);
      var g = {}; anime.forEach(function (o) { o[12].forEach(function (i) { g[i] = (g[i] || 0) + 1; }); });
      drawH('ch-genres', Object.keys(g).sort(function (a, b) { return g[b] - g[a]; }).slice(0, 12).map(function (i) { return { n: genre(LIVE.genres[i]), v: g[i] / anime.length * 100 }; }), 'n', 'v', function (v) { return fr(v, 0) + ' %'; });
    }
    draw(); redraws.push(draw);
  })();

  // ---------- Page Catalogue ----------
  if (el('q') && LIVE) (function () {
    var index = O.map(function (o) { return { o: o, n: norm(o[3]) + ' | ' + norm(o[4]) }; });
    var q = el('q'), sugg = el('sugg'), filtre = 'tout', shown = 0, vue = [];
    var rangs = {}; anime.forEach(function (o, i) { rangs[o[0]] = i + 1; }); manga.forEach(function (o, i) { rangs[o[0]] = i + 1; });
    function find(text) {
      var t = norm(text.trim()), st = [], inc = []; if (!t) return [];
      for (var k = 0; k < index.length && st.length < 8; k++) { var n = index[k].n, p = n.indexOf(t); if (p === 0 || n.indexOf('| ' + t) >= 0) st.push(index[k].o); else if (inc.length < 8 && p > 0) inc.push(index[k].o); }
      return st.sort(function (a, b) { return b[5] - a[5]; }).concat(inc).slice(0, 8);
    }
    function suggest() {
      var res = find(q.value); sugg.replaceChildren();
      res.forEach(function (o) {
        var b = h('button', { type: 'button' }); b.appendChild(withThumb(poster(o[13], titre(o), 32), titre(o))); b.appendChild(h('small', {}, format(o[2]) + (o[10] ? ' · ' + o[10] : '') + ' · ' + note(o[7])));
        b.addEventListener('click', function () { location.href = lien(o); }); var li = h('li'); li.appendChild(b); sugg.appendChild(li);
      });
      if (q.value.trim() && !res.length) sugg.appendChild(h('li', { class: 'none' }, T('Aucun résultat parmi les {0} œuvres les plus suivies. Appuyez sur Entrée pour chercher dans tout le catalogue AniList.', fr(O.length))));
      return res;
    }
    q.addEventListener('input', suggest);
    el('search').addEventListener('submit', function (e) { e.preventDefault(); var res = suggest(); if (res.length) location.href = lien(res[0]); else if (q.value.trim()) location.href = 'oeuvre.html#q=' + encodeURIComponent(q.value.trim()); });
    function more() {
      var tb = document.querySelector('#tb-oeuvres tbody');
      vue.slice(shown, shown + 50).forEach(function (o) {
        var tr = h('tr'), td = h('td'); td.appendChild(cell(o, 38));
        tr.appendChild(h('td', { class: 'n' }, rangs[o[0]])); tr.appendChild(td); tr.appendChild(h('td', {}, format(o[2]) + (o[10] ? ' · ' + o[10] : '')));
        tr.appendChild(h('td', { class: 'n' }, fr(o[5]))); tr.appendChild(h('td', { class: 'n' }, o[15] ? fr(o[15]) : T('n. c.'))); tr.appendChild(h('td', { class: 'n' }, fr(o[6]))); tr.appendChild(h('td', { class: 'n' }, note(o[7]))); tb.appendChild(tr);
      });
      shown += 50; el('more').hidden = shown >= vue.length;
    }
    function pick(f) {
      filtre = f; vue = f === 'anime' ? anime : f === 'manga' ? manga : O.slice().sort(function (a, b) { return b[5] - a[5]; }); shown = 0;
      document.querySelector('#tb-oeuvres tbody').replaceChildren();
      document.querySelectorAll('[data-type]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-type') === f ? 'true' : 'false'); });
      more();
    }
    document.querySelectorAll('[data-type]').forEach(function (b) { b.addEventListener('click', function () { pick(b.getAttribute('data-type')); }); });
    el('more').addEventListener('click', more); pick('anime');
    el('count').textContent = fr(O.length);
  })();

  // ---------- Page Classements ----------
  if (el('tb-chart') && LIVE) (function () {
    var C = LIVE.classements, mv = function (m) {
      if (!m) return ''; if (m === '=') return h('span', { class: 'muted' }, '=');
      if (/^\+/.test(m)) return h('span', { class: 'up' }, '▲ ' + m.slice(1));
      if (/^-/.test(m)) return h('span', { class: 'down' }, '▼ ' + m.slice(1));
      return h('span', { class: 'tag' }, T('nouveau'));
    };
    var NAMES = { tendances_anime: T('Anime en tendance'), tendances_manga: T('Mangas en tendance'), saison: T('Anime de la saison'), films: T('Films les plus suivis'), mangas_en_cours: T('Mangas en cours'), notes: T('Anime les mieux notés') };
    function pick(key) {
      var c = C[key], L = c.liste;
      document.querySelectorAll('[data-chart]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-chart') === key ? 'true' : 'false'); });
      el('chart-date').textContent = NAMES[key] + ' · ' + T('relevé le {0} sur AniList', longDate(c.date));
      el('c-cards').replaceChildren();
      [T('Numéro un'), T('Numéro deux'), T('Numéro trois')].forEach(function (lab, i) { if (L[i]) { kcard('c-cards', lab, titre(L[i]), '', '', (L[i][14] || format(L[i][2])) + ' · ' + T('note {0}', note(L[i][7]))); var cd = el('c-cards').lastChild; cd.querySelector('.val').className = 'val txt'; cd.classList.add('podium'); cd.insertBefore(poster(L[i][13], titre(L[i]), 70), cd.firstChild); } });
      el('tb-chart').classList.toggle('no-move', !L.some(function (r) { return r[18]; }));
      fill('tb-chart', L, function (r, i) { return [[i + 1, 1], [mv(r[18]), 'n'], [cell(r, 40)], [r[14] || format(r[2])], [note(r[7]), 1], [fr(r[5]), 1], [fr(r[8]), 1]]; });
    }
    document.querySelectorAll('[data-chart]').forEach(function (b) { b.addEventListener('click', function () { pick(b.getAttribute('data-chart')); }); });
    pick('tendances_anime');
    var row = function (o, i) { return [[i + 1, 1], [cell(o, 40)], [o[14] || format(o[2])], [fr(o[5]), 1], [note(o[7]), 1]]; };
    fill('tb-alltime-a', anime.slice(0, 50), row); fill('tb-alltime-m', manga.slice(0, 50), row);
  })();

  // ---------- Page Studios ----------
  if (el('st-kpis') && LIVE) (function () {
    var S2 = {}; anime.forEach(function (o) { if (!o[14]) return; var s3 = S2[o[14]] || (S2[o[14]] = { nom: o[14], n: 0, pop: 0, sn: 0, ss: 0, phare: o }); s3.n++; s3.pop += o[5]; if (o[7]) { s3.sn++; s3.ss += o[7]; } if (o[5] > s3.phare[5]) s3.phare = o; });
    var L = Object.keys(S2).map(function (k) { var s3 = S2[k]; s3.note = s3.sn ? s3.ss / s3.sn : 0; return s3; });
    var parPop = L.slice().sort(function (a, b) { return b.pop - a.pop; }), parN = L.slice().sort(function (a, b) { return b.n - a.n; }), parNote = L.filter(function (s3) { return s3.n >= 8; }).sort(function (a, b) { return b.note - a.note; });
    function txt(lab, val, rest) { kcard('st-kpis', lab, val, '', '', rest); el('st-kpis').lastChild.querySelector('.val').className = 'val txt'; }
    kcard('st-kpis', T('Studios représentés'), fr(L.length), '', '', T('parmi les {0} anime les plus suivis', fr(anime.length)));
    txt(T('Le plus suivi'), parPop[0].nom, T('{0} utilisateurs cumulés', big(parPop[0].pop)));
    txt(T('Le plus présent'), parN[0].nom, T('{0} anime dans le classement', parN[0].n));
    txt(T('Le mieux noté'), parNote[0].nom, T('note moyenne de {0} sur {1} anime', note(parNote[0].note), parNote[0].n));
    fill('tb-studios', parPop.slice(0, 40), function (s3, i) { return [[i + 1, 1], [s3.nom], [fr(s3.n), 1], [note(s3.note), 1], [big(s3.pop), 1], [cell(s3.phare, 34)]]; });
    var an = {}; anime.forEach(function (o) { if (o[10] >= 2005) an[o[10]] = (an[o[10]] || 0) + 1; });
    var fo = {}; anime.forEach(function (o) { fo[o[2]] = (fo[o[2]] || 0) + 1; });
    var src = {}; manga.forEach(function (o) { src[o[17]] = (src[o[17]] || 0) + 1; });
    var PAYS = { JP: 'Japon (manga)', KR: 'Corée du Sud (manhwa)', CN: 'Chine (manhua)', TW: 'Taïwan' };
    function draw() {
      drawH('ch-studios', parPop.slice(0, 15).map(function (s3) { return { n: s3.nom, v: s3.pop }; }), 'n', 'v', big);
      drawH('ch-studios-note', parNote.slice(0, 15).map(function (s3) { return { n: s3.nom, v: s3.note }; }), 'n', 'v', note);
      drawBars('ch-annees', Object.keys(an).sort().map(function (y) { return { annee: y, n: an[y] }; }), 'annee', [{ name: T('Anime'), color: '--c1', get: function (r) { return r.n; } }], T('anime'), T('Nombre d’anime du classement par année de sortie'), 0);
      drawH('ch-formats', Object.keys(fo).sort(function (a, b) { return fo[b] - fo[a]; }).map(function (f) { return { n: format(f), v: fo[f] }; }), 'n', 'v', function (v) { return fr(v); });
      drawH('ch-origine', Object.keys(src).sort(function (a, b) { return src[b] - src[a]; }).map(function (c) { return { n: T(PAYS[c] || c), v: src[c] / manga.length * 100 }; }), 'n', 'v', function (v) { return fr(v, 1) + ' %'; });
    }
    draw(); redraws.push(draw);
  })();

  var to; window.addEventListener('resize', function () { clearTimeout(to); to = setTimeout(function () { redraws.forEach(function (f) { f(); }); }, 150); });
})();
