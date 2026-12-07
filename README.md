# Anime et manga en chiffres

**Visiter le site : https://krislkn.github.io/anime-manga-data/**

Un tableau de bord gratuit, bilingue et mis à jour chaque jour sur le marché de l'anime et du manga : revenus mondiaux, œuvres les plus suivies, classements du jour, studios, et cartes du monde de la présence des anime dans les Top 10 de Netflix.

Site statique, sans dépendance, sans compte ni clé d'accès, hébergé tel quel sur GitHub Pages. Les graphiques, les cartes et la galerie tournante de l'accueil sont écrits à la main en SVG, HTML et CSS.

Habillage : un seul fond blanc, une typographie minuscule en capitales, une interface fixée aux quatre coins de l'écran (horloges de Paris et de Tokyo, menu, bascule clair ou sombre), un flou progressif en haut et en bas, et une page Sources dans un monde rose à part.

## Ce que le site permet

- **Lire le marché** : taille du marché de l'animation japonaise depuis 2019, part réalisée hors du Japon, abonnés de Crunchyroll, ventes de mangas en France.
- **Chercher une œuvre** parmi les 1 500 anime et les 1 500 mangas les plus suivis, ou n'importe quelle œuvre du catalogue AniList.
- **Ouvrir une fiche** : résumé dans la langue du site, fiche d'identité (dates, épisodes ou chapitres, studio, auteur, œuvre d'origine), chiffres cumulés source par source, répartition des notes, classements, personnages, franchise, recommandations, plateformes, carte du monde.
- **Suivre les classements** : six classements relus chaque jour, avec le mouvement de chaque œuvre depuis la veille.
- **Comparer les studios** : audience cumulée, nombre de productions, note moyenne, œuvre phare.
- **Explorer les cartes** : part des anime dans le Top 10 Netflix de 94 pays, et parcours de chaque anime pays par pays depuis juillet 2021.
- **Basculer en anglais** d'un clic : toute l'interface est traduite.

## Pages

| Page | Contenu |
| --- | --- |
| `index.html` | Marché mondial, tendances du jour, œuvres les plus suivies, carte, genres, France |
| `catalogue.html` | Recherche et tableau des 3 000 œuvres |
| `oeuvre.html` | Fiche détaillée d'un anime ou d'un manga, lue en direct |
| `cartes.html` | Cartes du monde par anime et par pays |
| `classements.html` | Six classements du jour et les 50 de tous les temps |
| `studios.html` | Studios, années de sortie, formats, origine des mangas |
| `sources.html` | Sources, méthode et limites |

## Sources

| Source | Usage |
| --- | --- |
| [AniList](https://anilist.co/) | Catalogue, popularité, notes, classements, fiches détaillées |
| [Kitsu](https://kitsu.io/) | Nombre d'utilisateurs, second point de mesure |
| [MyAnimeList via Jikan](https://jikan.moe/) | Membres et note, lus en direct sur les fiches |
| [Netflix Top 10](https://www.netflix.com/tudum/top10) | Top 10 hebdomadaire par pays |
| [Association of Japanese Animations](https://aja.gr.jp/english/japan-anime-data) | Marché de l'animation japonaise |
| Sony, SNE, GfK | Abonnés de Crunchyroll, ventes en France |
| [Wikipédia](https://www.wikipedia.org/) | Résumé des œuvres |

Ce qui n'a pas pu être vérifié auprès d'une source publique n'est pas affiché : pas de ventes par titre, pas de parts de marché des éditeurs, pas de classement par pays hors Netflix.

## Mise à jour

Un script Node sans dépendance relit toutes les données :

```
node scripts/update.js          # relevé complet
node scripts/update.js --geo    # cartes Netflix seulement
node scripts/update.js --csv    # chiffres de marché seulement
```

GitHub Actions le lance chaque jour à 06 h 15 UTC (`.github/workflows/update-data.yml`) et enregistre le résultat. GitHub Pages republie le site à chaque enregistrement.

Les chiffres de marché se modifient à la main dans `data/*.csv`. Les titres Netflix homonymes d'un anime, comme les adaptations en prises de vues réelles, s'écartent dans `data/netflix_exclusions.csv`.

## Lancer en local

```
python -m http.server 5192
```

Puis ouvrir http://localhost:5192.

## Structure

```
assets/      style, script commun, habillage (ui.js), fiche œuvre, cartes, langue, dictionnaire anglais
data/        chiffres de marché en CSV et relevés quotidiens (data/live)
scripts/     collecte quotidienne
*.html       les sept pages du site
```

Site indépendant, sans lien avec les plateformes et les éditeurs cités.
