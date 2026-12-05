# Unscrewer design system v1.0

Derived from `landing/index.html`. Files: `unscrewer.css` (tokens + components, drop-in), `preview.html` (every component, light/dark toggle).

**Note:** the brief mentioned a yellow highlighter, but the landing page actually uses a **pale-green highlighter on a deep-green brand** with red reserved for risk. This system follows the page as built. If yellow is wanted, change only `--mark`/`--mark-ink` (e.g. `#fff2a8` / `#2b2400` light; dark needs its own contrast check).

## 1. Principles
1. **Paper contract, read with a highlighter.** Cool ink on cool paper; the highlight is the one signature gesture.
2. **Plain words.** Short sentences, no jargon, say what it costs in HUF.
3. **Never say "safe".** UI copy flags and asks questions ("Here is what to look at"); the decision stays with the user.
4. **Color never carries meaning alone.** Every flag has text, underline or icon.
5. **Calm under stress.** Users are anxious: generous spacing, 48px tap targets, red only for real risk.

## 2. Color tokens (light / dark)
| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | #fafaf8 | #0e1311 | page |
| `--surface` | #ffffff | #161d1b | paper, cards |
| `--soft` | #f0f3f1 | #1c2522 | chips, calc, subtle fills |
| `--ink` | #111716 | #ecf1ef | text, inverse panels |
| `--mute` | #46524f | #b3c0bb | secondary text |
| `--line` | #e4e7e5 | #27312e | decorative dividers/borders |
| `--line-strong` | #7d8a86 | #6a7b75 | control borders (new, ≥3:1) |
| `--brand` | #14532d | #86efac | primary action, accents |
| `--brand-ink` | #ffffff | #0e1311 | text on brand |
| `--mark` / `--mark-ink` | #dcf3e3 / #0b2415 | #1d4f33 / #f1fbf4 | highlighter |
| `--onink` | #86efac | #14532d | accent on inverse panels |
| `--risk` / `--risk-bg` | #b4231c / #fdecea | #ff8f86 / #3a1b1c | risk, errors |
| `--warn` / `--warn-bg` | #8a5a00 / #fdf3dc | #f5c96b / #3a2d10 | deadlines, unverified (new) |
| `--ok` / `--ok-bg` | #14532d / #dcf3e3 | #86efac / #1d4f33 | verified, done (new) |
| `--info` / `--info-bg` | #1f4f7a / #e6f0f9 | #8fc3f0 / #14283a | neutral notices (new) |

Rules: brand green means "action" and "verified"; red means "risk or error" only; the inverse panel (`--ink` bg) is used for the single promise/summary block per screen.

## 3. Typography
- **Display** Bricolage Grotesque 500/700/800: headings, big numbers, logo. Letter-spacing −0.02em, line-height 1.08.
- **Body/UI** Hanken Grotesk 400/500/600: base 18px/1.65.
- **Document** Newsreader 400/500 (+italic): only for contract text and statute quotes, so users can tell "their words" from "our words".
- Scale: h1 clamp(2.5–4.6rem) · h2 clamp(1.9–2.9rem) · h3 1.25rem · lead 1.25rem · body 1rem · small .875 · label .72rem caps +.1em.
- Money and rates: `font-variant-numeric: tabular-nums` (`.num`, `.big`). Always show currency (HUF) and format with thousands separators.
- Load fonts via Google Fonts (see `preview.html`) or self-host for the app (recommended, privacy).

## 4. Spacing, radii, shadow, motion, layout
- Spacing 4px base: 4, 8, 12, 16, 20, 24, 32, 44, 56, 88 (`--s-*`). Card padding 22–30, section padding 88 (64 on mobile).
- Radii: 3 (highlight), 6 (badge), 12 (button, input), 16–18 (card, paper), 28 (final CTA), pill 99.
- Shadow: one level only, `--shadow`, for paper/panels. Buttons lift on hover with `--shadow-btn`.
- Motion: 150–200ms; highlighter "sweep" 1.1s on first reveal only. All motion disabled under `prefers-reduced-motion`.
- Layout: content max 1120px, 20px gutters. Breakpoints 900px (two columns collapse, nav links hide) and 520px (single column).

## 5. Components (class names in `unscrewer.css`)
| Component | Classes | Notes |
|---|---|---|
| Button | `.btn` `.ghost` `.inverse` `.danger` `.sm` | min-height 48 (40 small); states hover, active, focus, disabled, `aria-busy` |
| Paper / Card | `.paper` `.card` `.card.interactive` `.inverse-panel` | paper = document-like surface with shadow |
| Document view | `.doc` + `.top` + `.dim` | Newsreader text |
| Flagged text | `.hl` (+`.high`, `.sweep`) | fill + 2px underline; red underline for high severity |
| Selectable clause | `.clause` (`role=tab`, `aria-selected`) + `.t`, `<b>` label | unselected = underline only, hover = fill |
| Analysis panel | `.panel` `.flag` `.why` `.calc` `.src` `.ask` | order: flag → plain title → why → calculation → law quote → question to ask |
| Law quote | `.src` (+`.unverified`) | only show "Law" label when the quote is verified word for word |
| Badges | `.flag` (+`.warn` `.ok` `.info`), `.pill`, `.chip` | |
| Alerts | `.alert` (+`.risk` `.warn` `.ok`) | `role="alert"` for errors, `role="status"` otherwise; include icon/title |
| Forms | `.field` `.input` `.select` `.textarea` `.hint` `.error` `.check-row` | label always visible; error uses `aria-invalid` + `aria-describedby` |
| Upload | `label.upload` (+`.drag` `.error`), `.file-row`, `progress.bar-progress` | real `<input type=file>` inside; keyboard works via focus-within |
| Timeline | `.tl` `li` (+`.dl` deadline, `.done`) | dated case history, deadlines in red |
| Flow steps | `.flow` `li` (+`.current`) | dispute stages: complaint → reply → PBT/MNB → next step |
| Cost bars | `.bars` `.bar` `.track` `.fill` (+`.cap`) | red = real cost, green = legal cap; always print the numbers |
| Nav | `.nav-bar` `.nav` `.nav-links` `.logo` `.tabs` | sticky, blurred |
| Accordion | `details.acc` | FAQ, collapsible explanations |
| Overlay / feedback | `dialog.modal`, `.toast`, `.skeleton`, `.empty` | |

## 6. States
Default → hover (lift 2px / border to ink) → focus-visible (3px brand outline, 3px offset) → active (no lift) → disabled (50% opacity, `not-allowed`) → loading (`aria-busy`, spinner / skeleton) → error (red border + message below) → success (`ok` badge/alert). Selected (clause, tab, flow step) uses brand fill/underline plus `aria-selected`/`aria-current`.

## 7. Accessibility
Measured contrast (WCAG 2.1):
- Light: ink/bg 17.4, mute/bg 7.8, brand/bg 8.7, button text 9.1, highlight text 14.1, risk badge 5.7, warn 5.4, info 7.4.
- Dark: ink/bg 16.4, mute/bg 10.0, brand/bg 13.4, button text 13.4, highlight text 9.0, risk badge 7.0, warn 8.6, info 8.1.
- All text ≥ 4.5:1 (AA, most AAA). `--line` is decorative only (1.2:1); form controls use `--line-strong` (≥3:1, WCAG 1.4.11).
- Focus ring on every interactive element; tap targets ≥ 40px (48 default).
- Don't convey risk by color alone: badges carry text, highlights carry underline, bars carry numbers.
- Clause list follows the tabs pattern: arrow keys move selection, panel is `aria-live="polite"` and labelled by the active tab.
- Skip link, `lang` attribute (Hungarian planned: set `lang="hu"` on switch), `prefers-reduced-motion`, `color-scheme` set so native controls match the theme.
- Body text 18px; allow user zoom to 200% (no fixed heights on text containers).

## 8. Theming and React usage
- Auto theme via `prefers-color-scheme`; manual override with `document.documentElement.dataset.theme = "light" | "dark"` (persist in localStorage; remove attribute for "system").
- Import `unscrewer.css` once at the app root. Classes are prefix-free; in React wrap them in thin components (`<Button variant="ghost" size="sm">` → `className="btn ghost sm"`). Keep tokens as CSS variables so Tailwind or CSS-in-JS can reference `var(--brand)` if adopted later.
- Suggested component set for the app: `Button, Card, Paper, DocView, Clause, Highlight, AnalysisPanel, LawQuote, Badge, Alert, Field, Upload, Timeline, FlowSteps, CostBars, Tabs, Accordion, Modal, Toast, EmptyState`.
- The old `silo-prototype/index.html` can adopt it by linking the CSS and swapping its classes to the table above.

## 9. Content voice (UI copy)
Plain English, active voice, concrete numbers ("726,592 HUF over the legal maximum"). Say "flag", "look at", "ask"; avoid "safe", "illegal" (say "above the legal cap"), "you should sign/not sign". Every analysis ends with a question the user can ask. Label illustrative data clearly ("Example", "Demo loan"); mark unverified legal items as `.src.unverified`.

## 10. Open items
- Real iconography (landing uses simple 1.8px stroke line icons, 22–28px, `stroke: var(--brand)`); pick an icon set (e.g. Lucide) matching that stroke.
- Hungarian text runs ~20% longer: check buttons and badges wrap gracefully.
- Charts beyond the cost bars (e.g. payment schedule) are not yet specified.
