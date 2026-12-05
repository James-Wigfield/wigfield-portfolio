# Ideas Lab plan · rev E design brief (the future site's three looks)

Rev D (Sketchbook, Drafting sheet, Paper console) was cluttered. Rev E: white paper, one typewriter face, lots of air, real pictures of the idea, hand-drawn lines only in diagrams.

## Shared rules (all three looks)

- **Face:** Courier Prime 400 + 700, self-hosted (`site/fonts/cp-400.woff2`, `cp-700.woff2`, copied from the Specta Selecta redesign). No second face. No italics. No handwriting fonts anywhere.
- **Type scale (desktop screen = 1080 px canvas):** 11 label (caps, +0.14em) · 13 meta · 15 body (1.6) · 18 lead · 24 section · 36 page · 56 idea title. **Phone:** 10 · 12 · 14 · 17 · 26.
- **Spacing scale:** 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 · 96. Every screen keeps margins ≥ 64 px (desktop) and ≥ 20 px (phone).
- **Colour:**
  - `--ink #1b1b1a`, `--ink-2 #555553`, `--ink-3 #8e8e8a`, rules `rgba(27,27,26,.16)`;
  - accent 1, **ribbon red `#b3322a`**: the red half of a typewriter ribbon, used once or twice per screen (the selected value, "now");
  - accent 2, **pencil blue `#2f62c9`**: only inside diagrams (construction lines, balloons, dimension lines).
- **Paper (white, photographed):**
  1. base `#f7f7f5`, no hue;
  2. a 1024 px tileable **tooth** tile (`site/paper-tooth.webp`), made by `tools/idea-lab-plan/paper/make_paper.py`: a periodic height map (fine tooth + ~2,400 fibres drawn with wrap-around) lit from the top left through its normals, plus faint formation mottle and a few specks; multiplied over the base;
  3. a non-tiled **sheet** map (`site/paper-sheet.webp`): the slow light and cockle of one real sheet, stretched over the whole screen, multiplied ±2 %;
  4. no grid, dots, lines or tint.
- **Headings:** plain labels only ("New idea", "Inbox", "At a glance", "Stages", "Design options"). No questions, no "Let's…", no marketing.
- **Buttons:** square corners, no pills. One primary action per screen.

## Diagrams (the only hand-drawn things)

The drafting-sheet line from rev D: blue construction pencil (`#ilx-pencil`, lines run a little past their corners), ink on top (`#ilx-rough` wobble), numbered balloons, dimension lines with arrowheads and a typed value. Labels are typed in Courier Prime. The instruments in look C (faders, a needle meter, the stages waveform) use the same ink + graphite + one red mark. Built with `sketch.js` + `PaperDefs`; nothing else from rev D.

## Images of the idea (real files, beside the specimen)

- `proof-hero.webp`: the existing Cycles render.
- `shot-list.webp`, `shot-tray.webp`, `shot-sheet.webp`: the specimen's screens shot by headless Edge at 3×.
- `device-list.webp`, `device-tray.webp`: new Cycles renders of the phone lying flat on a shadow catcher (transparent PNG → WebP), so the phone sits on our paper with a real shadow.

They keep their own colours; only how they sit on the paper changes per look.

## The three looks

| | A · Typescript | B · Wide margin | C · Instrument |
|---|---|---|---|
| Composition | one centred typed column (600 px), like a typed report | text column 540 px + a 300 px right margin for notes, captions and small diagrams | open panel: a few instruments with white space round them |
| Navigation | one typed line at the top | stacked in the margin | top line + three small meters |
| Images | **prints tipped onto the page**: white border, real soft shadow, "Plate 1" caption | **full-bleed plates** edge to edge with a fine caption line; option screens as **framed figures** numbered in the margin | **devices on the paper**: rendered phones with cast shadows |
| Diagram | "How it works" flowchart in the column, balloons + a dimension line for the order window | the stages as a small balloon diagram in the margin | the instruments themselves: fader per idea, verdict meter, stages waveform |
| Idea page order | title → lead → Plate 1 → At a glance → Fig. 1 → Design options | title + margin facts → full-bleed render → At a glance + margin notes → Design options | title → Stages waveform → At a glance + Verdict meter → devices |

## Layouts (figure 2.2, drawn in the drafting line)

- **Capture first:** the New idea field leads, inbox and plans under it.
- **List first** (replaces "board first"; columns of cards fought the white space): every idea as one typed list, newest first, with where each is up to; New idea is a line at the top.
- **Console:** New idea on the left, a fader per idea on the right.

## Review loop

Three fresh-context reviewers per round (brief checker, first-time reader, copy reviewer), given only James's brief + screenshots / extracted text. Fix, re-shoot, repeat (2 rounds planned, max 4).
