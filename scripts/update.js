// Met à jour les données « vivantes » du site :  node scripts/update.js
// - les 1 500 anime et les 1 500 mangas les plus suivis, et les classements du jour (API AniList)
// - le nombre d'utilisateurs sur Kitsu, seconde base communautaire (API Kitsu)
// - la présence des anime dans le Top 10 hebdomadaire de Netflix, pays par pays (fichier public Netflix)
// - data.js à partir des CSV du dossier data/
// Aucune dépendance : Node 18 ou plus. Lancé chaque jour par .github/workflows/update-data.yml.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const UA = 'anime-manga-data (tableau de bord statique, mise a jour quotidienne)';
const NL = String.fromCharCode(10);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const NB_PAGES = 30; // 30 pages de 50 : 1 500 œuvres par type

// ---------- AniList ----------
const CHAMPS = 'id idMal type format countryOfOrigin title{romaji english} popularity favourites averageScore trending status startDate{year} episodes chapters genres coverImage{medium} studios(isMain:true){nodes{name}}';
async function anilist(query) {
  for (let essai = 0; essai < 6; essai++) {
    const r = await fetch('https://graphql.anilist.co', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': UA }, body: JSON.stringify({ query }) });
    if (r.status === 429) { await pause((+(r.headers.get('retry-after') || 30) + 2) * 1000); continue; }
    if (!r.ok) { await pause(4000); continue; }
    const d = await r.json();
    await pause(2200); // 30 requêtes par minute au plus
    if (d && d.data) return d.data;
  }
  throw new Error('AniList ne répond pas');
}
const GENRES = [];
const genre = (g) => { let i = GENRES.indexOf(g); if (i < 0) { GENRES.push(g); i = GENRES.length - 1; } return i; };
const couv = (m) => ((m.coverImage && m.coverImage.medium) || '').replace('https://s4.anilist.co/file/anilistcdn/media/', '');
// identifiant, type, format, titre, titre anglais, utilisateurs AniList, favoris, note, tendance, statut, année,
// épisodes ou chapitres, genres, affiche, studio, utilisateurs Kitsu, identifiant MyAnimeList, pays d'origine
const ligne = (m) => [m.id, m.type === 'MANGA' ? 'M' : 'A', m.format || '', (m.title && m.title.romaji) || '', (m.title && m.title.english) || '', m.popularity || 0, m.favourites || 0,
  m.averageScore || 0, m.trending || 0, m.status || '', (m.startDate && m.startDate.year) || 0, m.episodes || m.chapters || 0, (m.genres || []).map(genre), couv(m),
  (m.studios && m.studios.nodes && m.studios.nodes[0] && m.studios.nodes[0].name) || '', 0, m.idMal || 0, m.countryOfOrigin || ''];
async function catalogue(type) {
  const out = [];
  for (let p = 1; p <= NB_PAGES; p++) {
    const d = await anilist('{Page(page:' + p + ',perPage:50){media(type:' + type + ',sort:POPULARITY_DESC,isAdult:false){' + CHAMPS + '}}}');
    const l = d.Page.media || []; out.push(...l.map(ligne)); if (l.length < 50) break;
  }
  if (out.length < 500) throw new Error(type + ' : seulement ' + out.length + ' œuvres');
  return out;
}
function saison() {
  const d = new Date(), m = d.getUTCMonth();
  return { s: m < 3 ? 'WINTER' : m < 6 ? 'SPRING' : m < 9 ? 'SUMMER' : 'FALL', y: d.getUTCFullYear() };
}
async function classements(ancien) {
  const s = saison(), jour = new Date().toISOString().slice(0, 10);
  const DEF = {
    tendances_anime: 'type:ANIME,sort:TRENDING_DESC',
    tendances_manga: 'type:MANGA,sort:TRENDING_DESC',
    saison: 'type:ANIME,season:' + s.s + ',seasonYear:' + s.y + ',sort:POPULARITY_DESC',
    films: 'type:ANIME,format:MOVIE,sort:POPULARITY_DESC',
    mangas_en_cours: 'type:MANGA,status:RELEASING,sort:POPULARITY_DESC',
    notes: 'type:ANIME,sort:SCORE_DESC,popularity_greater:50000'
  };
  const out = {};
  for (const k of Object.keys(DEF)) {
    const d = await anilist('{Page(page:1,perPage:50){media(' + DEF[k] + ',isAdult:false){' + CHAMPS + '}}}');
    const avant = {}; ((ancien && ancien[k] && ancien[k].liste) || []).forEach((r, i) => { avant[r[0]] = i + 1; });
    out[k] = { date: jour, liste: (d.Page.media || []).map((m, i) => { const l = ligne(m), a = avant[l[0]]; l.push(ancien && ancien[k] ? (a ? (a === i + 1 ? '=' : a > i + 1 ? '+' + (a - i - 1) : '-' + (i + 1 - a)) : 'NEW') : ''); return l; }) };
    if (out[k].liste.length < 10) throw new Error('classement ' + k + ' : trop court');
  }
  out.saison.nom = s.s + ' ' + s.y;
  return out;
}

// ---------- Kitsu : nombre d'utilisateurs, rapproché par titre ----------
async function kitsu(type, oeuvres) {
  const index = {}; for (const o of oeuvres) { for (const t of [o[3], o[4]]) { const k = norm(t); if (k && !index[k]) index[k] = o; } }
  let trouves = 0;
  for (let p = 0; p < 50; p++) {
    try {
      const r = await fetch('https://kitsu.io/api/edge/' + type + '?sort=-userCount&page%5Blimit%5D=20&page%5Boffset%5D=' + (p * 20) + '&fields%5B' + type + '%5D=canonicalTitle,titles,userCount', { headers: { Accept: 'application/vnd.api+json', 'User-Agent': UA } });
      const d = await r.json();
      for (const x of d.data || []) {
        const a = x.attributes || {}, noms = [a.canonicalTitle].concat(Object.values(a.titles || {}));
        for (const n of noms) { const o = index[norm(n)]; if (o) { if (!o[15]) trouves++; o[15] = Math.max(o[15], a.userCount || 0); break; } }
      }
    } catch (e) {}
    await pause(350);
  }
  return trouves;
}

// ---------- Netflix : Top 10 hebdomadaire par pays ----------
// Le fichier officiel liste, pour chaque pays et chaque semaine depuis 2021, les dix premiers films et les dix
// premières séries. On y repère les anime japonais par leur titre, en écartant les titres ambigus.
async function geo(anime) {
  // Fichier de plus de 30 Mo : le téléchargement est retenté en cas de coupure.
  let texte = '', erreur = null;
  for (let essai = 0; essai < 4 && !texte; essai++) {
    try {
      if (essai) await new Promise((ok) => setTimeout(ok, 15000 * essai));
      const r = await fetch('https://www.netflix.com/tudum/top10/data/all-weeks-countries.tsv', { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; anime-manga-data)' } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      texte = await r.text();
    } catch (e) { erreur = e; }
  }
  if (!texte) throw new Error('Netflix : ' + (erreur && erreur.message));
  const lignes = texte.split(/\r?\n/); lignes.shift();
  const exclus = new Set(fs.readFileSync(path.join(root, 'data', 'netflix_exclusions.csv'), 'utf8').split(/\r?\n/).slice(1).map((t) => t.trim()).filter(Boolean));
  const tv = {}, films = {};
  for (const o of anime) {
    if (o[17] !== 'JP') continue;
    const cible = o[2] === 'MOVIE' ? films : tv;
    // à titre égal (reprises), la version la plus récente l'emporte : c'est celle que Netflix diffuse
    for (const t of [o[4], o[3]]) { const k = norm(String(t || '').replace(/\s*\(\d{4}\)\s*$/, '')); if (k.length >= 4 && (!cible[k] || (cible[k][10] || 0) < (o[10] || 0))) cible[k] = o; }
  }
  const pays = {}, oeuvres = {}, vus = {}; let derniere = '';
  for (const l of lignes) { const c = l.split('\t'); if (c[2] > derniere) derniere = c[2]; }
  for (const l of lignes) {
    const c = l.split('\t'); if (c.length < 8) continue;
    const code = c[1].toLowerCase(), sem = c[2], film = c[3] === 'Films', rang = +c[4], titre = c[5];
    const p = pays[code] || (pays[code] = { tot: 0, an: 0, top: [] }); p.tot++;
    if (exclus.has(titre)) continue;
    const o = (film ? films : tv)[norm(titre.replace(/\s*\(\d{4}\)\s*$/, ''))]; if (!o) continue;
    const cle = code + '|' + o[0] + '|' + sem; if (vus[cle]) { if (sem === derniere) continue; else continue; } vus[cle] = 1;
    p.an++;
    const f = oeuvres[o[0]] || (oeuvres[o[0]] = {}), e = f[code] || (f[code] = [0, rang, 0]);
    e[0]++; if (rang < e[1]) e[1] = rang; if (sem === derniere) { e[2] = rang; p.top.push([o[0], rang, film ? 'F' : 'S']); }
  }
  const sortie = {};
  for (const code of Object.keys(pays)) {
    const p = pays[code]; if (p.tot < 100) continue;
    // semaines-places occupées par des anime depuis 2021, part dans le Top 10, anime classés cette semaine
    sortie[code] = { c: p.an, part: +(p.an / p.tot * 100).toFixed(2), top: p.top.sort((a, b) => a[1] - b[1]) };
  }
  if (Object.keys(sortie).length < 30) throw new Error('Netflix : seulement ' + Object.keys(sortie).length + ' pays');
  return { maj: new Date().toISOString(), semaine: derniere, pays: sortie, oeuvres };
}

function csv() {
  const dir = path.join(root, 'data'), out = {};
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.csv')).sort()) out[f.replace(/\.csv$/, '')] = fs.readFileSync(path.join(dir, f), 'utf8').trim();
  fs.writeFileSync(path.join(root, 'data.js'), '// Fichier généré par scripts/update.js : ne pas modifier à la main.' + NL + 'window.AM_CSV = ' + JSON.stringify(out, null, 1) + ';' + NL);
  return Object.keys(out).length;
}
function ancien() {
  try { const t = fs.readFileSync(path.join(root, 'data', 'live', 'live.js'), 'utf8'); return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch (e) { return null; }
}
const ecrire = (nom, variable, objet) => fs.writeFileSync(path.join(root, 'data', 'live', nom), '// Fichier généré par scripts/update.js : ne pas modifier à la main.' + NL + 'window.' + variable + ' = ' + JSON.stringify(objet) + ';' + NL);

(async () => {
  console.log('data.js : ' + csv() + ' jeux de données CSV');
  if (process.argv.includes('--csv')) return;
  fs.mkdirSync(path.join(root, 'data', 'live'), { recursive: true });
  // Tout est récupéré avant d'écrire : en cas d'échec, les fichiers précédents restent en place.
  const vieux = ancien();
  if (process.argv.includes('--geo')) {
    if (!vieux) throw new Error('aucun relevé précédent');
    const g = await geo(vieux.oeuvres.filter((o) => o[1] === 'A')); ecrire('geo.js', 'AM_GEO', g);
    console.log('geo.js : ' + Object.keys(g.pays).length + ' pays, ' + Object.keys(g.oeuvres).length + ' anime repérés, semaine du ' + g.semaine); return;
  }
  const anime = await catalogue('ANIME'), manga = await catalogue('MANGA');
  const cl = await classements(vieux && vieux.classements);
  let k = 0; try { k = (await kitsu('anime', anime)) + (await kitsu('manga', manga)); } catch (e) { console.error('Kitsu non lu : ' + e.message); }
  const live = { maj: new Date().toISOString(), source: 'anilist.co, kitsu.io, netflix.com', genres: GENRES, oeuvres: anime.concat(manga), classements: cl };
  ecrire('live.js', 'AM_LIVE', live);
  console.log('live.js : ' + anime.length + ' anime, ' + manga.length + ' mangas, ' + k + ' rapprochés avec Kitsu, ' + Object.keys(cl).length + ' classements');
  try {
    const g = await geo(anime); ecrire('geo.js', 'AM_GEO', g);
    console.log('geo.js : ' + Object.keys(g.pays).length + ' pays, ' + Object.keys(g.oeuvres).length + ' anime repérés, semaine du ' + g.semaine);
  } catch (e) { console.error('Carte non mise à jour : ' + e.message); }
})().catch((e) => { console.error('Mise à jour échouée : ' + e.message); process.exit(1); });
