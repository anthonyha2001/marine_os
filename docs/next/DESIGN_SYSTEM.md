# Design system: Marine OS, next version

> Applies to every page of the redesign (D-011). Window-specific motion below is kept only for dialogs, drawers and the command bar.

## Three directions considered

References read from the installed `design-md-library` skill: `linear.app` (surface ladder, hairlines, no shadows on dark), `raycast` (command-palette chrome, keycaps, monochrome with a white primary), `apple` (hairline borders, restrained radius scale, photography-free chrome).

| | A. Chart Room | B. Night Watch | C. Hull Glass |
|---|---|---|---|
| Idea | A navigator's chart table by day: warm paper, chart ink, brass fittings | A bridge at night: graphite ladder, instrument amber, red kept for alarms | macOS-style translucent windows over a photographic sea |
| Canvas | `#efece4` paper with bathymetric contour lines | `#0b0f14` with the same contours at 6% | Full-bleed sea photo, blurred panels |
| Surfaces | White windows, 1px ink hairlines, one soft shadow | Four-step ladder `#11161d → #161c25 → #1c2330 → #232b39`, hairlines, no shadow | Frosted panels `rgba(255,255,255,.55)` + blur 30px |
| Accent | The company's own: XM signal blue, ER bronze | Same company accents, lifted for dark | Same |
| Strength | Calm, legible for 8-hour days, distinctive (no other ERP looks like a chart table) | Dense, premium, great at night and in the workshop | Instantly impressive |
| Weakness | Light-only on its own | Dark-only on its own | Blur costs GPU on shop PCs; text over photos fails contrast; reads as a template |

**Decision:** A and B together, as the light and dark appearances of one identity, **"Chart Room / Night Watch"**. C is rejected: the blur is decoration that hurts legibility and performance on the workshop's older PCs, and the brief rules out meaningless glass.

The recognisable elements are **sounding figures** (numbers, amounts, shortcuts and counters set in a mono face like the depth soundings on a chart) and a quiet **contour motif** (depth lines, seeded per company) used only on the login page, empty states and the dashboard header, never behind data.

## Tokens (to be implemented in `src/app/globals.css` in phase 1)

### Colour, light (Chart Room)

| Token | Value | Use |
|---|---|---|
| `--d-canvas` | `#ebe7dd` | Desktop behind windows |
| `--d-contour` | `#cfc8b8` | Contour lines on the canvas |
| `--d-surface` | `#fbfaf7` | Window body, menus, palette |
| `--d-surface-2` | `#f3f1eb` | Title bars, inactive rows, dock |
| `--d-surface-3` | `#e9e5dc` | Pressed, selected-quiet |
| `--d-ink` | `#14202e` | Primary text |
| `--d-ink-2` | `#4a5565` | Secondary text |
| `--d-ink-3` | `#7a8391` | Tertiary, placeholders (≥ 4.5:1 on surface for text ≥ 14px bold only; use ink-2 for body) |
| `--d-line` | `#d9d4c8` | Hairlines |
| `--d-line-strong` | `#bdb6a6` | Focused window frame, input borders |
| `--d-accent` | company | XM `#1565c0`, ER `#9a5f22` |
| `--d-accent-soft` | company | XM `#e3ecf8`, ER `#f3e8db` |
| `--d-red` `--d-amber` `--d-green` | `#b42318` `#a15c07` `#1f7a3a` | State only |

### Colour, dark (Night Watch)

| Token | Value |
|---|---|
| `--d-canvas` | `#0b0f14` |
| `--d-contour` | `#18202b` |
| `--d-surface` | `#121821` |
| `--d-surface-2` | `#171e29` |
| `--d-surface-3` | `#1e2633` |
| `--d-ink` / `-2` / `-3` | `#e8ecf1` / `#a9b3c1` / `#7b8696` |
| `--d-line` / `-strong` | `#232c3a` / `#334055` |
| `--d-accent` | XM `#5ea2ef`, ER `#d29a5c` |
| `--d-red` `--d-amber` `--d-green` | `#f87171` `#f0b44c` `#4fbf7f` |

No violet or lavender anywhere (taste-skill house rule; Linear's accent was deliberately not borrowed).

### Type

- **Inter** (already loaded) for all UI, 13px base in the desk chrome, 14px inside apps (unchanged). Features `cv11`, `ss01`.
- **Geist Mono** for sounding figures: shortcuts, counters, times, amounts in the command bar.
- Scale: 11 / 12 / 13 / 14 / 16 / 20. Nothing larger in the chrome: the brief rules out oversized type, and window titles are 12.5px semibold.
- Tracking: 0 for body, −0.01em at 16 and 20.

### Space, radius, elevation

- 4px base: 4, 6, 8, 12, 16, 20, 24, 32.
- Radius: 6 (controls, keycaps), 8 (menus, dock items), 10 (windows), 14 (palette, sheets). Never pill on chrome except the status-bar clock group.
- Elevation, light: windows `0 1px 0 rgba(20,32,46,.04), 0 8px 24px -8px rgba(20,32,46,.18)`; the focused window adds a `--d-line-strong` frame. Dark: no shadow, ladder plus hairline only, with a 1px top highlight `rgba(255,255,255,.04)`.

### Icons

Lucide (already a dependency), 1.75 stroke, 16px in chrome, 18px in the dock. App icons are **tiles**: a lucide glyph on a tinted 8px-radius square, tinted by app family (Sales, Stock, Workshop, Money, People, Web), not by random colour. No emoji.

### Motion (`--d-ease: cubic-bezier(.2,.8,.2,1)`)

| Event | Motion | Time |
|---|---|---|
| Window open | Scale .96 → 1, opacity, from the dock or launcher origin | 180ms |
| Window close | Scale → .97, opacity → 0 | 120ms |
| Minimise | Translate + scale toward its dock item | 200ms |
| Snap preview | Accent-tinted ghost rectangle fades in | 100ms |
| Snap / maximise | Geometry eases | 160ms |
| Workspace switch | Windows layer slides 24px and fades | 200ms |
| Palette | Drops 8px + fades; results never animate per row | 140ms |
| Menus | Fade + 4px | 100ms |
| Notifications | Slide in from the right edge | 200ms |

Under `prefers-reduced-motion` and the "Reduce motion" control, everything becomes an instant opacity change.

### Interaction states

Every control has hover (surface-3), pressed (translateY 0.5px + surface-3), focus-visible (2px accent ring, 2px offset), disabled (ink-3, no pointer events) and, where it applies, selected (accent-soft fill + accent text).

### Accessibility rules (from the installed web-design-guidelines skill)

- Icon-only buttons carry `aria-label`; tooltips repeat it.
- Windows are `role="dialog"`-free regions: `section[aria-label=<title>]`. The focused window is announced through a polite live region.
- All shortcuts are listed in the palette and the shortcut sheet; none relies on a single unmodified letter while a text field is focused.
- Contrast: text ≥ 4.5:1, UI boundaries ≥ 3:1, in both appearances.
- `touch-action: none` only on drag handles; tap targets ≥ 40px on touch.
