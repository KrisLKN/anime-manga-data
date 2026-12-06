// Fiche d'une œuvre : interroge AniList en direct, puis Wikipédia et Jikan, et complète avec le relevé quotidien.
(function () {
  'use strict';
  var S = window.SD; if (!S || !document.getElementById('o-head')) return;
  var el = S.el, h = S.h, fr = S.fr, T = S.T, byId = S.byId, O = S.O;
  var show = function (id, on) { el(id).hidden = on === false; };
  window.addEventListener('hashchange', function () { location.reload(); });

  var hash = ''; try { hash = decodeURIComponent(location.hash.slice(1)); } catch (e) {}
  var id = /^\d+$/.test(hash) ? +hash : 0, cherche = hash.indexOf('q=') === 0 ? hash.slice(2).trim().slice(0, 80) : '';
  if (!id && !cherche) { show('o-load', false); show('o-empty'); return; }

  var Q = 'query($id:Int,$s:String){Media(id:$id,search:$s,sort:[SEARCH_MATCH,POPULARITY_DESC]){id idMal type format status title{romaji english native} description(asHtml:false) siteUrl startDate{year month day} endDate{year month day} season seasonYear episodes duration chapters volumes source countryOfOrigin popularity favourites averageScore trending genres rankings{rank type allTime year season} stats{scoreDistribution{score amount} statusDistribution{status amount}} studios{edges{isMain node{name}}} staff(perPage:6,sort:RELEVANCE){edges{role node{name{full}}}} characters(perPage:12,sort:[FAVOURITES_DESC]){edges{role node{name{full} image{medium} favourites}}} relations{edges{relationType node{id type format title{romaji english} coverImage{medium} startDate{year}}}} recommendations(perPage:10,sort:RATING_DESC){nodes{rating mediaRecommendation{id type format title{romaji english} coverImage{medium} averageScore}}} externalLinks{site url type} coverImage{large} nextAiringEpisode{episode airingAt}}}';

  var SOURCES = { ORIGINAL: 'Création originale', MANGA: 'Manga', LIGHT_NOVEL: 'Light novel', VISUAL_NOVEL: 'Visual novel', VIDEO_GAME: 'Jeu vidéo', NOVEL: 'Roman', WEB_NOVEL: 'Roman en ligne', DOUJINSHI: 'Doujinshi', ANIME: 'Anime', GAME: 'Jeu', COMIC: 'Bande dessinée', MULTIMEDIA_PROJECT: 'Projet multimédia', PICTURE_BOOK: 'Livre illustré', LIVE_ACTION: 'Prises de vues réelles', OTHER: 'Autre' };
  var SAISONS = { WINTER: 'Hiver', SPRING: 'Printemps', SUMMER: 'Été', FALL: 'Automne' };
  var RELS = { ADAPTATION: 'Adaptation', PREQUEL: 'Épisode précédent', SEQUEL: 'Suite', PARENT: 'Œuvre principale', SIDE_STORY: 'Histoire parallèle', SPIN_OFF: 'Série dérivée', ALTERNATIVE: 'Version alternative', SOURCE: 'Œuvre d’origine', SUMMARY: 'Résumé', CHARACTER: 'Personnages communs', COMPILATION: 'Compilation', CONTAINS: 'Contient', OTHER: 'Autre lien' };
  var ORIGINES = { JP: 'Japon', KR: 'Corée du Sud', CN: 'Chine', TW: 'Taïwan' };

  function date(d) {
    if (!d || !d.year) return '';
    if (!d.month) return String(d.year);
    var o = { month: 'long', year: 'numeric', timeZone: 'UTC' }; if (d.day) o.day = 'numeric';
    return new Date(Date.UTC(d.year, d.month - 1, d.day || 1)).toLocaleDateString(S.loc, o);
  }
  function idRow(lab, val, sub) {
    if (!val && val !== 0) return;
    var d = h('div'); d.appendChild(h('dt', {}, lab)); d.appendChild(h('dd', {}, val)); if (sub) d.appendChild(h('small', {}, sub)); el('o-id').appendChild(d);
  }
  function card(lab, val, rest) { S.kcard('o-key', lab, val, '', '', rest); return el('o-key').lastChild; }
  function tuile(box, href, img, nom, sous) {
    var a = h(href ? 'a' : 'div', href ? { class: 'disc', href: href } : { class: 'disc' });
    a.appendChild(S.poster(img, nom)); a.appendChild(h('b', {}, nom)); if (sous) a.appendChild(h('small', {}, sous)); box.appendChild(a);
  }
  var nomDe = function (t) { return (t && (t.english || t.romaji)) || ''; };
  function propre(t) {
    t = String(t || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/\(Source:[^)]*\)/gi, '').replace(/\s+/g, ' ').trim();
    if (t.length <= 720) return t;
    var c = t.slice(0, 720), p = c.lastIndexOf('. '); return (p > 300 ? c.slice(0, p + 1) : c + '…');
  }

  // Résumé Wikipédia dans la langue du site, seulement si la page parle bien d'un anime ou d'un manga
  function wikipedia(titres, i, m) {
    if (i >= titres.length) return Promise.reject();
    return fetch('https://' + S.lang + '.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(titres[i].replace(/ /g, '_')) + '?redirect=true')
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (d) {
        var txt = (d.extract || '') + ' ' + (d.description || '');
        if (d.type !== 'standard' || !d.extract || d.extract.length < 120 || !/anime|manga|animation|light novel|manhwa|manhua|webtoon|shōnen|shonen|seinen|shōjo/i.test(txt)) throw 0;
        return d;
      }).catch(function () { return wikipedia(titres, i + 1, m); });
  }

  // Titres essayés sur Wikipédia : le titre seul, puis avec la précision habituelle des pages homonymes
  function candidats(m) {
    var base = [m.title.english, m.title.romaji].filter(function (t, i, a) { return t && a.indexOf(t) === i; }), suf = m.type === 'ANIME' ? ['anime', S.lang === 'en' ? 'TV series' : 'série télévisée d’animation', 'manga'] : ['manga', S.lang === 'en' ? 'manhwa' : 'manhwa'];
    var out = base.slice(); base.forEach(function (t) { suf.forEach(function (s) { out.push(t + ' (' + s + ')'); }); }); return out.slice(0, 7);
  }
  function rendre(m, hors) {
    var titre = nomDe(m.title), an = m.type === 'ANIME', row = byId[m.id];
    document.title = titre + ' | ' + T('Anime et manga en chiffres');
    show('o-load', false); show('o-head');
    var ph = S.poster(m.coverImage && m.coverImage.large, titre); ph.id = 'a-photo'; el('a-photo').replaceWith(ph);
    if (row) { var liste = O.filter(function (o) { return o[1] === row[1]; }), rg = liste.indexOf(row) + 1; el('o-rank').textContent = T(an ? 'n° {0} des anime les plus suivis' : 'n° {0} des mangas les plus suivis', fr(rg)); } else el('o-rank').hidden = true;
    el('o-format').textContent = S.format(m.format); el('o-statut').textContent = S.statut(m.status); if (!m.status) el('o-statut').hidden = true;
    el('o-title').textContent = titre;
    var alt = [m.title.romaji, m.title.native].filter(function (t, i, a) { return t && t !== titre && a.indexOf(t) === i; });
    el('o-alt').textContent = alt.join(' · '); if (!alt.length) el('o-alt').hidden = true;
    (m.genres || []).forEach(function (g) { el('o-genres').appendChild(h('li', {}, S.genre(g))); });

    // Synopsis
    var desc = propre(m.description);
    function anilistSyn() { if (!desc) return; el('o-syn').textContent = desc; show('o-syn'); el('o-syn-src').textContent = T(S.lang === 'en' ? 'Synopsis : AniList.' : 'Synopsis en anglais fourni par AniList, faute de page Wikipédia en français reconnue.'); show('o-syn-src'); }
    if (hors) anilistSyn(); else wikipedia(candidats(m), 0, m).then(function (d) {
      el('o-syn').textContent = d.extract; show('o-syn');
      var p = el('o-syn-src'); p.textContent = T('Résumé : ') + ' '; var url = d.content_urls && d.content_urls.desktop && d.content_urls.desktop.page;
      p.appendChild(url ? h('a', { href: url }, T('Wikipédia')) : document.createTextNode(T('Wikipédia'))); p.appendChild(document.createTextNode(', licence CC BY-SA.')); show('o-syn-src');
      if (url) lienExt(T('Wikipédia'), url);
    }).catch(anilistSyn);

    // Fiche d'identité
    var debut = date(m.startDate), fin = date(m.endDate), ans = m.startDate && m.startDate.year ? new Date().getUTCFullYear() - m.startDate.year : 0;
    idRow(T(an ? 'Première diffusion' : 'Début de parution'), debut, ans > 0 ? T(ans > 1 ? 'il y a {0} ans' : 'il y a {0} an', ans) : '');
    if (m.status === 'RELEASING' || m.status === 'HIATUS') idRow(T(an ? 'Fin de diffusion' : 'Fin de parution'), S.statut(m.status), m.nextAiringEpisode ? T('épisode {0} le {1}', m.nextAiringEpisode.episode, new Date(m.nextAiringEpisode.airingAt * 1000).toLocaleDateString(S.loc, { day: 'numeric', month: 'long' })) : '');
    else if (fin && fin !== debut) idRow(T(an ? 'Fin de diffusion' : 'Fin de parution'), fin, '');
    if (an) { if (m.episodes) idRow(T('Épisodes'), fr(m.episodes), m.duration ? T('{0} minutes chacun', m.duration) : ''); else if (m.duration) idRow(T('Durée'), T('{0} minutes', m.duration), ''); }
    else { if (m.chapters) idRow(T('Chapitres'), fr(m.chapters), m.volumes ? T(m.volumes > 1 ? '{0} tomes' : '{0} tome', m.volumes) : ''); else if (m.volumes) idRow(T('Tomes'), fr(m.volumes), ''); }
    var studios = ((m.studios && m.studios.edges) || []).filter(function (e) { return e.isMain; }).map(function (e) { return e.node.name; });
    if (studios.length) idRow(T(studios.length > 1 ? 'Studios' : 'Studio'), studios.slice(0, 2).join(', '), '');
    var auteur = ((m.staff && m.staff.edges) || []).filter(function (e) { return /original creator|story & art|^story$|original story/i.test(e.role || ''); })[0];
    if (auteur) idRow(T(an ? 'Auteur de l’œuvre d’origine' : 'Auteur'), auteur.node.name.full, '');
    if (m.source) idRow(T('Œuvre d’origine'), T(SOURCES[m.source] || 'Autre'), '');
    if (m.countryOfOrigin) idRow(T('Pays d’origine'), T(ORIGINES[m.countryOfOrigin] || m.countryOfOrigin), '');
    if (an && m.season && m.seasonYear) idRow(T('Saison de sortie'), T(SAISONS[m.season]) + ' ' + m.seasonYear, '');

    // Chiffres cumulés, source par source
    card(T('AniList · utilisateurs'), S.big(m.popularity || 0), T('ont l’œuvre dans leur liste'));
    card(T('AniList · favoris'), S.big(m.favourites || 0), T('l’ont mise en favori'));
    if (m.averageScore) card(T('AniList · note'), S.note(m.averageScore), T('sur 10, moyenne pondérée'));
    if (row && row[15]) card(T('Kitsu · utilisateurs'), S.big(row[15]), T('relevé du jour'));
    var g = S.GEO && S.GEO.oeuvres[m.id];
    if (g) { var sem = 0, np = Object.keys(g).length; Object.keys(g).forEach(function (k) { sem += g[k][0]; }); card(T('Netflix · Top 10'), fr(sem), T(np > 1 ? 'semaines cumulées dans {0} pays' : 'semaines cumulées dans {0} pays', np)); }
    el('o-key-note').textContent = T('AniList est lu en direct à l’ouverture de la fiche. Ces chiffres comptent des utilisateurs inscrits et non des spectateurs ou des lecteurs : ils mesurent l’engagement d’une communauté.');
    if (m.idMal && !hors) fetch('https://api.jikan.moe/v4/' + (an ? 'anime' : 'manga') + '/' + m.idMal).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) {
      var d = j.data; if (!d || !d.members) return;
      card(T('MyAnimeList · membres'), S.big(d.members), d.rank ? T('n° {0} du classement par note', fr(d.rank)) : T('relevé en direct'));
      if (d.score) card(T('MyAnimeList · note'), fr(d.score, 2), d.scored_by ? T('sur 10, {0} votes', S.big(d.scored_by)) : T('sur 10'));
    }).catch(function () {});

    lienExt('AniList', m.siteUrl || 'https://anilist.co/' + (an ? 'anime' : 'manga') + '/' + m.id);
    if (m.idMal) lienExt('MyAnimeList', 'https://myanimelist.net/' + (an ? 'anime' : 'manga') + '/' + m.idMal);

    // Public : notes et statuts
    var sd = m.stats && m.stats.scoreDistribution, st = m.stats && m.stats.statusDistribution;
    if (sd && sd.length && st && st.length) {
      show('sec-public');
      var max = Math.max.apply(null, sd.map(function (x) { return x.amount; })) || 1, box = h('div', { class: 'dist', role: 'img', 'aria-label': T('Répartition des notes de 1 à 10') });
      sd.slice().sort(function (a, b) { return a.score - b.score; }).forEach(function (x) { var c = h('div', { title: T('Note {0} : {1} utilisateurs', x.score / 10, fr(x.amount)) }), b = h('i'); b.style.height = Math.max(1, x.amount / max * 100) + '%'; c.appendChild(b); c.appendChild(document.createTextNode(x.score / 10)); box.appendChild(c); });
      el('ch-notes').replaceChildren(box);
      var NS = { CURRENT: an ? 'En cours de visionnage' : 'En cours de lecture', PLANNING: 'Prévu', COMPLETED: 'Terminé', DROPPED: 'Abandonné', PAUSED: 'En pause' }, tot = st.reduce(function (a, x) { return a + x.amount; }, 0) || 1;
      var dessin = function () { S.drawH('ch-statuts', st.slice().sort(function (a, b) { return b.amount - a.amount; }).map(function (x) { return { n: T(NS[x.status] || x.status), v: x.amount / tot * 100 }; }), 'n', 'v', function (v) { return fr(v, 1) + ' %'; }); };
      dessin(); S.redraws.push(dessin);
      var R = (m.rankings || []).slice().sort(function (a, b) { return (b.allTime ? 1 : 0) - (a.allTime ? 1 : 0) || a.rank - b.rank; }).slice(0, 6);
      if (R.length) { show('o-rangs-box'); R.forEach(function (r) {
        var li = h('li'); li.appendChild(h('b', {}, T('n° {0}', fr(r.rank))));
        li.appendChild(document.createTextNode(T(r.type === 'RATED' ? 'des mieux notés' : 'des plus populaires') + ', ' + (r.allTime ? T('tous temps confondus') : (r.season ? T(SAISONS[r.season]).toLowerCase() + ' ' : '') + (r.year || '')))); el('o-rangs').appendChild(li);
      }); }
    }

    // Carte du monde
    if (g && S.carteOeuvre) { show('sec-geo'); S.carteOeuvre('go', m.id); S.redraws.push(function () { S.carteOeuvre('go', m.id); }); }

    // Personnages, franchise, recommandations
    var pers = ((m.characters && m.characters.edges) || []).filter(function (e) { return e.node && e.node.name; });
    if (pers.length) { show('sec-persos'); pers.forEach(function (e) { tuile(el('o-persos'), '', e.node.image && e.node.image.medium, e.node.name.full, T(e.role === 'MAIN' ? 'Principal' : 'Secondaire') + ' · ' + T('{0} favoris', S.big(e.node.favourites || 0))); }); }
    var rel = ((m.relations && m.relations.edges) || []).filter(function (e) { return e.node && (e.node.type === 'ANIME' || e.node.type === 'MANGA'); }).slice(0, 18);
    if (rel.length) { show('sec-rel'); rel.forEach(function (e) { tuile(el('o-rel'), 'oeuvre.html#' + e.node.id, e.node.coverImage && e.node.coverImage.medium, nomDe(e.node.title), T(RELS[e.relationType] || 'Autre lien') + ' · ' + S.format(e.node.format) + (e.node.startDate && e.node.startDate.year ? ' · ' + e.node.startDate.year : '')); }); }
    var rec = ((m.recommendations && m.recommendations.nodes) || []).filter(function (n) { return n.mediaRecommendation && n.rating > 0; });
    if (rec.length) { show('sec-reco'); rec.forEach(function (n) { var x = n.mediaRecommendation; tuile(el('o-reco'), 'oeuvre.html#' + x.id, x.coverImage && x.coverImage.medium, nomDe(x.title), S.format(x.format) + ' · ' + T('note {0}', S.note(x.averageScore))); }); }

    // Où regarder ou lire
    var vus = {}, liens = (m.externalLinks || []).filter(function (l) { if (!/^https?:\/\//.test(l.url || '') || vus[l.site]) return false; vus[l.site] = 1; return l.type === 'STREAMING' || l.type === 'INFO'; });
    if (liens.length) { show('sec-ou'); if (!an) document.querySelector('#sec-ou h2').innerHTML = T('Où la<br>lire'); liens.slice(0, 14).forEach(function (l) { el('o-ou').appendChild(h('a', { href: l.url, rel: 'noopener' }, l.site)); el('o-ou').appendChild(document.createTextNode(' ')); }); }
  }
  function lienExt(nom, url) { show('o-links'); el('o-links').appendChild(h('a', { href: url, rel: 'noopener' }, nom)); el('o-links').appendChild(document.createTextNode(' ')); }

  // Version de secours : seulement le relevé quotidien, si AniList ne répond pas
  function secours() {
    var o = byId[id]; if (!o) { show('o-load', false); show('o-empty'); el('o-empty').firstChild.textContent = T('Fiche indisponible pour le moment : AniList ne répond pas.') + ' '; return; }
    rendre({ id: o[0], idMal: o[16], type: o[1] === 'A' ? 'ANIME' : 'MANGA', format: o[2], status: o[9], title: { romaji: o[3], english: o[4] }, startDate: { year: o[10] }, episodes: o[1] === 'A' ? o[11] : 0, chapters: o[1] === 'M' ? o[11] : 0,
      popularity: o[5], favourites: o[6], averageScore: o[7], genres: o[12].map(function (i) { return S.LIVE.genres[i]; }), studios: { edges: o[14] ? [{ isMain: true, node: { name: o[14] } }] : [] }, countryOfOrigin: o[17], coverImage: { large: o[13] && S.CDN + o[13].replace('/small/', '/large/') } }, true);
    el('o-key-note').textContent = T('AniList ne répond pas pour le moment : cette fiche affiche le relevé quotidien, sans le détail en direct.');
  }

  fetch('https://graphql.anilist.co', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ query: Q, variables: id ? { id: id } : { s: cherche } }) })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      var m = d && d.data && d.data.Media;
      if (!m) { if (id && byId[id]) return secours(); show('o-load', false); show('o-empty'); el('o-empty').firstChild.textContent = T('Aucune œuvre trouvée pour cette recherche.') + ' '; return; }
      if (!id) { id = m.id; try { history.replaceState(null, '', '#' + m.id); } catch (e) {} }
      rendre(m, false);
    }).catch(secours);
})();
