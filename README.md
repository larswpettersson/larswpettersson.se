# larswpettersson.se

Företagssajten för Lars W. Pettersson: UX och Human Factors Engineering för säkerhetskritiska system.

- **Generator:** [Eleventy](https://www.11ty.dev/) – ger ren, statisk HTML utan JavaScript-ramverk.
- **Design:** typsnitt, storlekar och radier hämtas från [HFA DS](https://github.com/larswpettersson/hfa-ds) (`tokens.json`). Färgerna är sajtens egen palett i `brand-tokens.json` (Periwinkle `#9391D3`, Iris `#5958A8` och Skymning `#4F4E8E`, med en mässingsaccent), som läggs ovanpå. Båda blir CSS-variabler i `src/css/hfa-tokens.css`. Ljust och mörkt tema följer besökarens system, och kan väljas med knappen i sidhuvudet.
- **Drift:** GitHub Pages via GitHub Actions, egen domän `larswpettersson.se`.

## Ändra innehåll

| Vad | Fil |
|---|---|
| Rubrik, underrubrik, sajtnamn, kontaktuppgifter, länk till Google Scholar | `src/_data/site.json` |
| Kompetenser och löptext | `src/_data/competencies.json` |
| Publikationer | `src/_data/publications.json` |
| Applikationer (urval med `show`, texter och länkar) | `src/_data/applications.json` |
| Bilder till publikationer | `src/images/` (sökvägen i `image`, t.ex. `/images/agile-safety.jpg`) |
| Länk till bilder eller video (t.ex. Google Foto) | `media.url` och `media.label` i `publications.json` |
| Video vid en publikation | filerna i `src/media/`, `media.video` i `publications.json`. Konvertera med `ffmpeg -i in.avi -c:v libx264 -crf 26 -pix_fmt yuv420p -c:a aac -movflags +faststart ut.mp4` (och en WebM) |
| Sidornas struktur | `src/index.njk`, `src/applikationer.njk`, `src/_includes/base.njk` |
| Färger (ljust och mörkt tema) | `brand-tokens.json` – testerna kontrollerar WCAG AA-kontrast |
| Layout och avstånd | `src/css/site.css` |

En publikation vars `link` är tom eller en platshållare (`https://doi.org/...`) visas med märkningen **DOI-länk saknas**. En bild visas bara om filen finns.

Pusha till `main`, så testar, bygger och publicerar GitHub Actions sajten. Sajten byggs också om varje måndag så att ändringar i HFA DS kommer med.

## Lokalt

```bash
npm ci
npx playwright install --with-deps chromium   # första gången
npm start        # utvecklingsserver på http://localhost:8080
npm test         # bygger och kör alla tester
```

`npm run tokens` hämtar `tokens.json` från `../hfa-ds` om repot finns bredvid, annars från GitHub (`HFA_DS_REF` väljer gren eller tagg, standard `main`).

## Tester

- `tests/unit/` (node:test): tokens → CSS, att varje färgtoken i HFA DS finns med, DOI-platshållare, sortering och fälten i `publications.json`.
- `tests/e2e/` (Playwright, desktop och mobil): innehåll enligt specen, publikationer nyast först, saknade DOI-länkar, trasiga bilder, horisontell scroll, temaväxling (även utan JavaScript) och tillgänglighet med axe (WCAG 2.2 AA) i båda temana.

## Domän och DNS

Domänen ställs in under **Settings → Pages → Custom domain** (`www.larswpettersson.se`). `src/CNAME` finns med för tydlighetens skull men GitHub använder inställningen när sajten publiceras med Actions.

DNS hos domänregistratorn:

| Typ | Namn | Värde |
|---|---|---|
| A | `@` | `185.199.108.153` |
| A | `@` | `185.199.109.153` |
| A | `@` | `185.199.110.153` |
| A | `@` | `185.199.111.153` |
| AAAA | `@` | `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153` |
| CNAME | `www` | `larswpettersson.github.io` |

Källa: [Managing a custom domain for your GitHub Pages site](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site).
