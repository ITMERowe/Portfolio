# Component library

Everything a project page shares lives here. **Edit a file in `site/lib/` and every page changes.** A project only supplies its own colours and content. Live catalog: run the site and open `/lib/` (`site/lib/index.html`).

Use it from a page:

```css
@import '../lib/index.css';            /* or import one component: '../lib/indicator.css' */
```
```js
import { createIndicator, createStepper, initSwitches } from '../lib/index.js';
```

## Components

| Component | Files | What it is |
|---|---|---|
| Tokens | `tokens.css` | Gutter, durations, easings, the liquid spring (`--ease-liquid`, `--dur-liquid`). The only place these numbers live. |
| Base | `base.css` | Link and focus ring, scroll hygiene (`overscroll-behavior`, `overflow-anchor`), `.sr` hidden live region. |
| Button | `button.css` | `.btn`: one pill, lifts on hover, presses on click. |
| Bar and pill | `bar.css` | `.bar`: the project-type pill on the left, the page's one action on the right. |
| Page indicator | `indicator.css`, `indicator.js` | The liquid pill and dots. `createIndicator(nav, { count, onSelect })`, then `ind.set(index)`. |
| Liquid pill (lists, segmented controls) | `liquid.css`, `liquid.js` | A pill behind list rows or options that stretches to the selected one, same spring as the indicator. `createLiquidPill(host, { axis: 'x' | 'y', items })`, then `pill.set(i)`. |
| Liquid switch | `switch.css`, `switch.js` | `.lq-switch`: spring knob, fill growing behind it, knob drop. `initSwitches()` wires every switch. |
| Stepper | `stepper.js` | One gesture, one part. `createStepper({ stops, duration, ease, onStart })`. |
| Motion | `motion.css`, `motion.js` | `m-rise`, `m-fade`, `m-link`, `m-lift`, squash; `arc`, `lerp`, easings, `playDrop`, `introOnce`. |
| Cursor | `cursor.css`, `cursor.js` | A collaborator's arrow for scripted scenes. `createCursor()`, then `cursor.show(x, y)` / `cursor.hide()`. |
| Highlight cycle | `cycle.js` | Lights items in turn; hover takes over, a tap pins. `createHighlightCycle({ count, isActive, onChange })`; `count` may be a function when the list changes. |

## What a page supplies

CSS variables, per page (on `:root`, or per ground with `[data-part="2"] { ... }`):

| Variable | Used by | Meaning |
|---|---|---|
| `--ink`, `--light` | button, bar | Dark and light text and fills of the page |
| `--bar-btn-bg`, `--bar-btn-fg` | bar | The bar's action button |
| `--pill-line` | bar | Outline of the type pill (usually transparent) |
| `--dots-color` | indicator | Colour of the dots and the pill; change it per ground |
| `--lq-on`, `--lq-off`, `--lq-edge`, `--lq-knob`, `--lq-knob-on`, `--lq-knob-ring` | switch | The switch's colours |
| `--lq-pill`, `--lq-radius` | liquid pill | Fill and corner radius of the pill |
| `--cursor` | cursor | The cursor's fill |

## Markup

```html
<header class="bar"><span class="disp" data-type="programming">Programming</span><a class="btn" href="…">Download</a></header>
<nav class="dots" id="dots" aria-label="Parts"></nav>
<button class="lq-switch" role="switch" aria-checked="false"><i></i></button>
```
The pill's `data-type` is one of `programming`, `graphic-design`, `professional`. Add a type here, not per page.

## Rules for changing it

1. **Edit the library file, never a copy.** A page may override a variable, never a rule. If a page needs something the library cannot do, add an option here.
2. **Keep motion in the tokens.** New transitions use `--dur-*` and `--ease-*`; the spring is for pills and knobs only.
3. **Every animation respects `prefers-reduced-motion`** (it is built into each component; keep it when you edit).
4. **Verify in the catalog and on both pages** (`/lib/`, `/`, `/typr/`) after any change, then run `npm test`.

## Where each technique comes from

The liquid pill and switch follow the CNTR app (`ITMERowe/CNTR`, `dev` branch, `src/style.css` and `src/ui/switches.ts`): a spring as a CSS `linear()` curve, a pill placed by two edges that spring 70 ms apart, a squash on landing, and a knob drop (`scale 1.55,.8` then `.82,1.14` then `1.04,.98`).
