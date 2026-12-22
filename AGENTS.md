# resilience-lighthouse

The public website of the Urban Resilience Lighthouse, a U.S. Department of Energy funded research project on extreme
heat in New York City, led by City College of New York. Static site on GitHub Pages. It carries over the content of
https://resiliencelighthouse.cargo.site and replaces it as the project's address.

## Purpose
The site shows what the project has found and hands over tools people can use. Two readers come first:
- **DOE and academic peers** see the research question, the method, the results and who did the work, clearly enough to
  cite it and to judge what the funding produced.
- **City agencies and community organizations** find a tool, a map or a guide that fits their neighborhood, learn how to
  use it, and know whom to contact to work together.

New York residents are welcome everywhere: plain language, and the field guide one click from the home page.

A visitor should leave with one idea: heat differs from block to block, and this team turns climate science into
something a neighborhood can act on.

## Ambition
Ten times better than the Cargo site, shown on the screen a visitor uses (phone, laptop, projector):
- The products are the site. Each one can be seen and tried on its own page here, with its data source and method.
- The first screen makes an argument with the project's own data or drawings.
- Copy says what exists and what was learned, with the date of the latest update. A headline states a finding the reader
  could not have guessed and can act on.
- Pages load fast, read well on a phone, meet WCAG 2.2 AA, and work with reduced motion.

## Design
The standard is a leading research organization: a city partner opens the site and wants to work with the team.
- Each section has its own ground, so a visitor knows where one ends: pale teal for data stories, sand for tools and people,
  rose for the field guide, ink for Work with us, white for the opening and research. Text is ink. Strong color belongs to
  data: teal is cooler, red is hotter, yellow is a new tree.
- A piece opens with its type in bold (Data story, Tool, Field guide) and its name, above the finding.
- The header stays in view and marks the current section. Wide screens add dots in the right margin; every page has a way
  back to the top. `assets/site.js` builds both from `data-dot` and `data-nav` on each section.
- The tree tool opens in a new tab. Arrows say what a button does: up-right for a new tab, right for a page of this site,
  down for further down the page or a download.
- One 12-column grid, five sizes of type, one button (`assets/css/site.css`). Libre Franklin for headlines, labels and
  controls; Source Serif 4 for reading.
- One large picture for each piece, made from the team's own model or data. A picture stays inside its box; controls and
  captions sit on solid ground beside it.
- Check every page at 375, 768, 1024, 1280 x 680, 1440, 1920 and 2560 wide with `_prep/studio/check.js`, then by eye.
- `../zihao-site/` is the reference for process and tooling.

## Facts
- Name in all copy: **Urban Resilience Lighthouse**.
- Content, links, ArcGIS items, team list and image sources: `_prep/content.md`.
- **Co-Map** (working definition): every climate map contains a human judgment; Co-Map lets people make their own. It is
  the name for the site's public tools. They run in the browser on open data, work fully without AI, and offer AI as an
  optional helper through the visitor's own key. A person's map is shared as a link that carries its settings.
  Lead tool: a block-scale heat simulator that shows where on a street the next tree would do most, and how many years it takes. It draws the block as an
  axonometric in the visitor's browser (three.js, live NYC Open Data); Rhino and Blender serve only to make parts such
  as trees and awnings, exported as glTF. The page list is open (`_prep/tasks/01-comap-definition.md`).

## Way of working
General rules are in `~/.claude/CLAUDE.md`. Here:
- Zihao approves the site for launch.
- Hand-authored static HTML, served from `main` at the root. Fonts and colors live in one tokens file.
- Shared tools stay in `../zihao-site/_local/`: `tools/encode_images.py` (AVIF encoder), `dev-server.py` (preview).
  The image standard is in `../zihao-site/AGENTS.md`.
- Every chart and map states its source, date range and unit.
- Two layers: a first-time visitor sees one comparison, one control and plain words, and can use a page without reading.
  Terms, assumptions and validation live one click down. A number on the main layer stays still while a slider moves.
- This file is public with the repo. Internal matters (tickets, reports, budget, team notes) go in `_prep/`, which is
  gitignored.

## Layout
- `index.html`, `assets/`: the home page, shared styles and `site.js` (header, dots, back to top). The header is copied in
  `index.html`, `winter/index.html` and `field-guide/index.html`; change all three. `assets/css/tokens.css` holds fonts and colors. Preview: launch entry `site`.
- `block/`: the Co-Map street tool. It covers the 80 neighborhoods ranked 4 or 5 on the city's Heat Vulnerability Index
  (`areas.json`, made by `_prep/studies/areas.py`); `map.js` holds that rule and the map. `site.js` finds the block and its names, `ground.js` reads the city records.
  `block/?embed` is the drawing alone, used to render stills.
  A spot's score is the heat a tree there removes over 30 years, with the best open spot on the block at 100.
  `block/method.html` explains it in six steps, each with data, assumptions and checks; full detail follows below them.
- The home page carries results from the model; update them when the model changes:
  - "11 degrees": median felt temperature of sunny (110°F) and shaded (99°F) sidewalk in Central Harlem at 3 pm, June 24, 2025.
  - `assets/img/harlem-day.mp4`: the same streets from 8 am to 7 pm, one picture every 5 minutes, 20 a second.
    `harlem-3pm.avif` is its still and `harlem-6pm.avif` the dark view.
  - "three times as much" and the growing bars (`removed` in `assets/home.js`) for two fixed trees (sun -78.5, 0.5; shade
    8.5, -9.5), true in our model and in SOLWEIG, with `pair-00.avif` to `pair-30.avif`.
  - `_prep/studio/` makes them all: `harlem.mjs` and `pair.mjs` (heat), `harlem.html` (drawing), `stats.mjs`, `images.py`.
- `_prep/content.md`: content inventory from the Cargo site and the project's other sources.
- `_prep/tasks/`: one ticket per piece of open work, in suggested order; a finished ticket is deleted.
- `winter/`: Thresholds of Winter, a story page: four views of the Central Park record, each with a finding and two numbers.
- `field-guide/`: the booklet as a page of spreads (`pages/`), and its PDF.

## Structure
The site is a growing collection in two families, and each piece has its own page and one large button on the home page:
- **Data stories** (`#stories`): science communication. A record, model or paper from the team, drawn so a visitor finds the story.
- **Tools** (`#tools`): practical products to take to a block, a class or a meeting. The tree tool and the field guide.
The home page opens with one finding over the whole neighborhood. A section for city agencies and community groups (`#work`)
says what works today, what it helps decide and whom to write to.
All pieces live on this site.

## Publishing
Home: GitHub org `resilience-lighthouse`, repo `resilience-lighthouse.github.io`, served at
https://resilience-lighthouse.github.io from `main`. A push to `main` goes live, so each push waits for his yes.
