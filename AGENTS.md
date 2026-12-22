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
Layout, type and color come from this project's subject: heat, street, body, block. `../zihao-site/` is the reference
for process and tooling; this site has its own identity, navigation and tokens.
- Leading candidate: the coral and teal print language of *A Field Guide to Microclimates of Harlem*.
- Before a direction is chosen, build two or three first screens, show them side by side, and recommend one.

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
- `index.html`, `assets/`: the home page. `assets/css/tokens.css` holds fonts and colors. Preview: launch entry `site`.
- `block/`: the Co-Map street tool. `block/?embed` is the drawing alone, used to render stills.
  A spot's score is the heat a tree there removes over 30 years, with the best open spot on the block at 100.
  `block/method.html` explains it in six steps, each with data, assumptions and checks; full detail follows below them.
  The home page carries results from the model: "three times as much" and the growing bars (`removed` in the page script) for two fixed trees (sun -78.5, 0.5; shade
  8.5, -9.5), true in our model and in SOLWEIG, and `assets/img/street-00.webp` to `street-30.webp`, the same view at 3 pm
  with both trees and the whole street grown (`block.set` view x -31, y 7, zoom 1.45). Update them when the model changes.
- `_prep/content.md`: content inventory from the Cargo site and the project's other sources.
- `_prep/tasks/`: one ticket per piece of open work, in suggested order; a finished ticket is deleted.
- Page folders are added once the structure is settled.

## Publishing
Home: GitHub org `resilience-lighthouse`, repo `resilience-lighthouse.github.io`, served at
https://resilience-lighthouse.github.io from `main`. A push to `main` goes live, so each push waits for his yes.
