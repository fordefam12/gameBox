
# GamewBox

<p align='center'>
<a href='https://github.com/fordefam12'><img src='./images/GameboxLogo.png'height='20%' width="20%"></a>
</p>
## Description

 Our goal for this application was to make a user experience that allows navigation through the rawg.io API in a manner that is suited for an easy and intuitive layout in order to provide the information on the video games they wish to gain more knowledge on. We learned how to work together as a group to achieve a MVP within a weeks worth of work. Specific skills acquired include the ability to fully implement a chart.js graph with API data inserted in the graph, also picking up lots of knowledge on fetching API's and creating dynamic elements to the website, other abilities obtained: Bulma, FontAwesome, googleFonts. (GameBox 2.0 has since been rebuilt with Vite, TypeScript and serverless functions; see Installation.) these different frameworks, libraries and resources allowed us to accomplish our goal of having a minimum viable product.

## Table of Contents
*[Title](#title)

*[Description](#description)
    
*[Installation](#installation)
    
*[Usage](#usage)
    
*[License](#license)
    
*[Contributors](#contributor)
    
*[Tests](#test)
    
*[Questions](#questions)

*[URL](#URL)
    

## Installation

GameBox 2.0 is a [Vite](https://vite.dev) + TypeScript app with two small serverless functions:

| Path | What it does |
| --- | --- |
| `src/` | The frontend (vanilla TypeScript, Chart.js) |
| `api/rawg.ts` | Proxy that adds the RAWG API key on the server, so it never reaches the browser |
| `api/recommend.py` | Python recommender: TF-IDF + cosine similarity over RAWG genres and tags |

Requirements: Node 20+ and Python 3.10+ (the recommender uses only the standard library).

```bash
npm install
cp .env.example .env        # then put your RAWG key in .env (free at https://rawg.io/apidocs)
npm run dev:recommender     # terminal 1: recommender on http://127.0.0.1:5001
npm run dev                 # terminal 2: app on http://localhost:5173
```

Other scripts: `npm test` (Vitest + Python unittest), `npm run build`, `npm run typecheck`.

### Deploying

The site is live at **https://fordefam12.github.io/gameBox**. GitHub Pages only serves static
files, so the two API functions run on Vercel and the site calls them from there:

1. **API on Vercel:** import this repo at [vercel.com](https://vercel.com) and add the environment
   variable `RAWG_API_KEY`. Note the deployment URL (for example `https://gamebox.vercel.app`).
2. **Point the site at the API:** in GitHub, go to Settings → Secrets and variables → Actions →
   Variables and add `API_BASE` with that URL.
3. **Site on GitHub Pages:** in Settings → Pages, set Source to **GitHub Actions**. Every push to
   `main` then runs [`.github/workflows/pages.yml`](.github/workflows/pages.yml), which tests,
   builds and publishes the site.

The API only answers browsers on `https://fordefam12.github.io` (change this with the
`ALLOWED_ORIGINS` variable on Vercel).

The original 2023 version is kept in [`legacy/`](legacy/) for reference.

## Usage

- Search any game: suggestions appear as you type (use the arrow keys and Enter, or press `/` to jump to search).
- Each game shows its rating, release date, ESRB rating, Metacritic score, platforms and description.
- Charts compare the game's rating and popularity with the most popular games in its genre (hover for exact values).
- **Recommended for you** comes from the GameBox recommender, with the shared genres and tags that matched.
- Browse other games in the same series and popular games in the same genre.
- Save games to your wishlist (kept in your browser, including lists saved by GameBox v1).
- Light and dark mode follow your system setting until you choose one.
- Every game has its own link (`#/game/<slug>`), so the back button and sharing work.

## Contributors




 
- Ryan.business.bowen@gmail.com / https://github.com/RyanTheSCholar
- shawnbunch@gmail.com / https://github.com/shbunch
- fordefam12@gmail.com / https://github.com/fordefam12
- gioggonzalez214@gmail.com / https://github.com/Giovanny214

## License
[![License: The_Unlicense](https://img.shields.io/badge/License-The_Unlicense-brightgreen.svg)](https://opensource.org/licenses/The_Unlicense)


## badges

![JavaScript:](https://img.shields.io/badge/JavaScript-65.6%25-blue)
             ![HTML:](https://img.shields.io/badge/HTML-24.7%25-red)
             ![CSS:](https://img.shields.io/badge/CSS-9.7%25-purple)

<p align='center'>
<a><img src="https://github-readme-stats.vercel.app/api?username=fordefam12&show_icons=true&theme=transparent" alt="fordefam12's github stats"></a>
<a><img src="https://github-readme-stats.vercel.app/api/top-langs/?username=fordefam12&layout=compact" height ="20%" width= "27%"></a>
</p>


## Questions
Any questions about this project please send me a message on *https://github.com/fordefam12 or email me at [fordefam12@gmail.com]

## URL
  https://github.com/fordefam12/gameBox!
<p align='center'>
<a href='https://fordefam12.github.io/gameBox/'>
CLICK QR CODE for deploy link
// <img src='./images/gameBoxQR.png' width="25%"></a>
</p>

## Screenshots

![screenshot](<images/GameBox (2).png>)