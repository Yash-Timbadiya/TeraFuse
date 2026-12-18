---
name: TeraFuse
description: Every TeraBox account in one drive, with downloads split over many connections.
colors:
  french-blue: "#072ac8"
  fuse-orange-hover: "#ff812e"
  fuse-orange-pressed: "#ec6000"
  fuse-orange-soft: "#fff0e3"
  fuse-orange-ink: "#231307"
  fuse-orange-link: "#aa4000"
  fuse-orange-link-night: "#ffab72"
  bright-fern: "#38b000"
  fuse-orange: "#fa6900"
  signal-red: "#dc2626"
  signal-red-night: "#f87171"
  white: "#ffffff"
  canvas-grey: "#f7f7f6"
  frame-hover: "#e7e7ea"
  hairline: "#e4e4e7"
  chart-free: "#d4d4d8"
  muted-ink: "#71717a"
  graphite: "#18181b"
  ink: "#0a0a0a"
  black: "#000000"
  night-card: "#0c0c0d"
  night-raised: "#1a1a1c"
  night-hairline: "#232326"
  night-free: "#3f3f46"
  night-muted-ink: "#a1a1aa"
  paper-white: "#fafafa"
  kind-video: "#0077b6"
  kind-image: "#00b4d8"
  kind-audio: "#48cae4"
  kind-document: "#9ef01a"
typography:
  display:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "3.5rem"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.11
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.33
    letterSpacing: "-0.025em"
  figure:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.025em"
    fontFeature: "\"tnum\" 1"
  body-lead:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.56
    fontFeature: "\"tnum\" 1"
  body:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "\"tnum\" 1"
  label:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.43
    fontFeature: "\"tnum\" 1"
  caption:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.33
    fontFeature: "\"tnum\" 1"
rounded:
  sm: "8px"
  md: "10px"
  lg: "12px"
  xl: "16px"
  full: "9999px"
spacing:
  2xs: "8px"
  xs: "12px"
  sm: "16px"
  md: "24px"
  lg: "32px"
  xl: "48px"
  section: "80px"
  section-lg: "112px"
components:
  button-primary:
    backgroundColor: "{colors.fuse-orange}"
    textColor: "{colors.fuse-orange-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-primary-hover:
    backgroundColor: "{colors.fuse-orange-hover}"
  button-primary-lg:
    backgroundColor: "{colors.fuse-orange}"
    textColor: "{colors.fuse-orange-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0 24px"
    height: "40px"
  button-outline:
    backgroundColor: "{colors.white}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-outline-hover:
    backgroundColor: "{colors.canvas-grey}"
  button-ghost-icon:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    size: "36px"
  button-ghost-icon-hover:
    backgroundColor: "{colors.canvas-grey}"
  badge-outline:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.caption}"
    rounded: "{rounded.full}"
    padding: "2px 8px"
  card:
    backgroundColor: "{colors.white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xl}"
    padding: "24px"
  input:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "4px 12px"
    height: "36px"
  sidebar-item:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "8px"
    height: "36px"
  sidebar-item-active:
    backgroundColor: "{colors.fuse-orange-soft}"
  lane-track:
    backgroundColor: "{colors.canvas-grey}"
    rounded: "{rounded.full}"
    height: "8px"
  lane-fill:
    backgroundColor: "{colors.bright-fern}"
    rounded: "{rounded.full}"
    height: "8px"
  copy-command:
    backgroundColor: "{colors.white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "6px 6px 6px 16px"
---

# Design System: TeraFuse

## Overview

**Creative North Star: "The Quiet Instrument Panel"**

TeraFuse uses the orange logo colour for primary controls. Neutral cards and fine borders keep the focus on files and account data.

The dashboard uses a sidebar, a 60px sticky toolbar and a grey canvas for summary cards, the file table and two charts. The home page includes a working preview with sample data.

Motion is functional and small. Things that enter or respond to a press use one strong ease-out. Progress moves linearly. Buttons press to 0.97 scale. Hover adds no extra animation.

**Key Characteristics:**
- Neutral surfaces in both themes; orange for actions, green for progress and red for destructive operations.
- One typeface, Plus Jakarta Sans, with tabular numerals on by default.
- Big figures in semibold with tight tracking.
- Progress drawn as full pills with diagonal hatch stripes while in progress.
- Whisper-level shadows on cards; real elevation only on overlays.
- Light and dark themes are equal citizens, switched by a `.dark` class on `<html>`.

## Colors

The logo and actions share a palette. File types and accounts keep separate data colours.

### Primary
- **Fuse Orange** (#fa6900) fills primary buttons and the logo. Use dark ink (#231307) for labels. Links use #aa4000 on light surfaces and #ffab72 in dark mode. Large headings use #cc4f00 or #ff9348. Selected controls use #fff0e3 or #3d2517.

### Secondary
- **Bright Fern** (bright-fern): data only. Download lanes, the striped speed meter, the used portion of space charts, the "active" dot in badges, and the finished check. It stays the same value in both themes.

### Neutral
- **White** (white) and **Canvas Grey** (canvas-grey): light-mode cards on a grey canvas. Canvas Grey is also the muted fill behind lane tracks, icon tiles and secondary buttons.
- **Hairline** (hairline): every border and input stroke in light mode.
- **Chart Free** (chart-free) / **Night Free** (night-free): the unused portion of space bars.
- **Muted Ink** (muted-ink) / **Night Muted Ink** (night-muted-ink): secondary text, captions, lane numbers, icons in fact lists.
- **Graphite** (graphite): text on secondary and accent fills in light mode.
- **Ink** (ink): body text in light mode, page background in dark mode.
- **Black** (black), **Night Card** (night-card), **Night Raised** (night-raised), **Night Hairline** (night-hairline), **Paper White** (paper-white): the dark theme's frame, cards, raised fills, borders and text.

### Categorical
File types and accounts get small identity colours drawn from the same blue and green scales, never from new hues. File types: folder uses French Blue, video, image, audio and document use the kind-* tokens, archive uses Bright Fern, other files use a mid zinc. Each has a lighter dark-mode partner. The CSS `[data-kind]` rules in `app/globals.css` and `KIND_COLORS` in `app/client/format.ts` must stay identical. Accounts cycle through eight colours alternating blue and green (`tint()` in `app/client/format.ts`) so neighbouring accounts never match. These colours appear only as 6–10px dots, small square swatches, thin meters and chart segments.

### Named Rules
**The Bare Surface Rule.** No background carries a blue or green tint: not the canvas, not cards, not section bands. Depth and grouping come from white-on-grey (or near-black-on-black) and hairlines.

**The Red Means Loss Rule.** Signal Red (signal-red, signal-red-night in dark) appears only for errors, expired sessions and destructive confirmations.

## Typography

**Display Font:** Plus Jakarta Sans (with system-ui, sans-serif)
**Body Font:** Plus Jakarta Sans (with system-ui, sans-serif)
**Label/Mono Font:** the platform monospace stack, only for shell commands and paths

**Character:** One geometric-humanist sans does every job, from the 56px hero line to 11px lane numbers. Tabular numerals are switched on for the whole body, so sizes, speeds and counts never jitter as they update.

### Hierarchy
- **Display** (600, 4.5rem from 768px, 3.75rem from 640px, 2.25rem on phones; 1.1 line height; tight tracking): the home page's single, centred H1, fading from foreground to muted in dark mode. Balanced wrapping.
- **Headline** (600, 3rem from 640px, 1.875rem on phones; tight tracking): home page section headings, centred, and the closing call.
- **Title** (600, 1.5rem, tight tracking): the dashboard page heading (folder name, Downloads, Connect account). Card titles use 600 at 1rem.
- **Figure** (600, 1.875rem in summary cards; 2.25rem for the Downloads speed; 1.25rem in the home demo card; tight tracking, tabular): any big number.
- **Body Lead** (400, 1.125rem, muted): the paragraph under a heading, max about 36rem wide.
- **Body** (400, 1rem): running text and fact descriptions.
- **Label** (500, 0.875rem): buttons, nav links, sidebar items, table cells, card descriptions (at 400, muted).
- **Caption** (400, 0.75rem, muted): stat labels, chart notes, figcaptions; badges use it at 500.

### Named Rules
**The One Family Rule.** Plus Jakarta Sans everywhere. Contrast comes from weight (400, 500, 600, 700) and size, never from a second display face.

**The Still Numbers Rule.** Every figure is tabular. A live number that changes width on each tick is a bug.

## Layout

The home page centres a 1280px content column between responsive gutters. A floating navigation bar sits above the dotted hero and interactive dashboard. Alternating neutral sections lead to a footer with a dashboard shortcut, resources and policy links.

The dashboard uses a 256px sidebar and a 60px sticky toolbar. Main content has 16px side padding, increasing to 32px on large screens. Summary cards and charts reflow with container queries on the main area rather than viewport breakpoints. The file details drawer opens from the right on desktop and from the bottom on mobile.

The spacing rhythm is Tailwind's 4px grid, used mostly at 8, 12, 16, 24, 32 and 48px.

## Elevation & Depth

Mostly flat with tonal layering. Light mode reads as white panels lifted off a grey frame; dark mode as near-black panels on black. Shadows on resting surfaces are kept to a whisper. Real shadows belong only to things that float above the page.

### Shadow Vocabulary
- **Whisper** (`box-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05)`): outline buttons and inputs. Dashboard cards use a border.
- **Float** (`box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)`): popovers and menus.
- **Overlay** (`box-shadow: 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)`): sub-menus and alert dialogs.

### Named Rules
**The Whisper Rule.** A card on the page never gets more than the whisper shadow. If something needs to look higher, it is an overlay, and it is a menu, popover, drawer or confirmation.

## Shapes

Gently rounded rectangles throughout, from one 12px base radius: buttons and inputs at 10px, icon tiles and command fields at 12px, cards and screenshot frames at 16px (the base radius plus 4px, which is how `rounded-xl` resolves in this theme). Badges, dots, lane tracks and every meter are full pills. Account swatches in the sidebar are 10px squares with a 3px radius. Borders are 1px hairlines; screenshots get a 1px inner outline at 10% black (10% white in dark) instead of a border.

### Named Rules
**The Pill Meter Rule.** Progress is a pill-shaped track in the muted fill with a pill-shaped green fill. While in progress the fill carries the hatch: `repeating-linear-gradient(135deg, rgb(255 255 255 / 0.32) 0 2px, transparent 2px 7px)`. When complete the stripes drop and the fill goes solid. Reveal the fill with a clip, not a scale, so the stripes keep their angle and the rounded ends keep their shape.

## Components

### Buttons
Compact, confident and quiet; colour on primary controls.
- **Shape:** gently curved (10px radius), 36px tall by default, 32px small, 40px large.
- **Primary:** Fuse Orange fill with dark text. Hover uses #ff812e and pressed uses #ec6000.
- **Outline:** white fill, hairline border, whisper shadow; hover fills Canvas Grey. In dark mode the fill is the input colour at 30%.
- **Ghost:** no fill until hover; used for icon buttons in headers and the copy button.
- **Press / Focus:** every button scales to 0.97 on press over 150ms with the system ease-out. Focus shows a 3px ring of the orange focus colour at 50%.
- Icons inside buttons are 16px Lucide strokes.

### Chips
- **Style:** outline badges: transparent fill, hairline border, pill shape, 12px text at 500. A 6px dot in a data or identity colour may lead the label (active downloads, file type, account).
- **State:** muted text for status; the green check appears only when something has finished.

### Cards / Containers
- **Corner Style:** 16px.
- **Background:** white (Night Card in dark).
- **Shadow Strategy:** the whisper shadow (see Elevation & Depth).
- **Border:** 1px hairline.
- **Internal Padding:** 24px sides and vertical, 24px between header, content and footer (16px in summary cards).
- **Summary card:** caption-style description, one figure, an outline badge top right, then a bold lead line and a muted note.

### Inputs / Fields
- **Style:** transparent fill, 1px hairline stroke, 10px radius, 36px tall, whisper shadow. Dark mode fills at 30% of the input colour.
- **Focus:** border turns the orange focus colour with a 3px ring at 50%.
- **Error / Disabled:** red border with a faint red ring; disabled drops to 50% opacity.

### Navigation
- **Dashboard sidebar:** card surface with soft orange active rows, account swatches and quota meters.
- **Dashboard header:** breadcrumb (only the current page on small screens), a search button showing Ctrl K or ⌘ K, refresh and theme as one button group, a downloads button that shows live speed when active, and Connect.
- **Home header:** centred floating bar with section links, theme toggle, GitHub and dashboard shortcut. On small screens, the links open inside the bar.

### Download Lanes (signature component)
The download card in the home page's downloads band: a card at app scale with a file-type icon tile, the file name and size, and an outline "Demo" badge; sixteen lanes in two columns, each a numbered 8px pill track whose hatched green fill advances at its own uneven rate while all sixteen add up to the measured total; then a row of three figures (speed, received, time left) above a hairline, and a caption that says it is a 5× replay of a measured test. Fills move linearly; when all lanes finish they go solid, the badge shows a green check and "done", the card holds for 1.8 seconds and restarts. It starts mid-run so the first paint is never empty, runs only while on screen, and with reduced motion shows that still mid-download frame.

### Copy Command
A shell command in a 12px-radius field with a hairline border: a muted, unselectable `$`, the command in monospace with horizontal scroll, and a ghost icon button that swaps to a check and says "Copied" to screen readers for 1.6 seconds. No toast.

## Do's and Don'ts

### Do:
- **Do** sort colour by job: Fuse Orange for actions, Bright Fern for data and progress, neutral grey for everything else.
- **Do** put the hatch stripes on any progress fill that is still moving, and remove them when it finishes.
- **Do** keep every number tabular and every big figure at 600 weight with tight tracking.
- **Do** use the whisper shadow on cards and the 16px card radius for cards and screenshot frames.
- **Do** build an inverse band by scoping the `dark` class onto it, so it uses the dark tokens.
- **Do** show the product with real screenshots taken with demo data, in both themes.
- **Do** keep motion to transform and opacity with `cubic-bezier(0.23, 1, 0.32, 1)`, linear for progress, and honour reduced motion with a still frame.
- **Do** confirm only destructive actions in a dialog, and report results as bottom-right toasts.

### Don't:
- **Don't** use white labels on the bright orange fill.
- **Don't** tint a background, card or section band blue or green, including gradients.
- **Don't** add a second typeface or turn off tabular numerals.
- **Don't** add new hues for categories; draw identity colours from the blue and green scales.
- **Don't** use red for anything but errors, expired sessions and destructive confirmation.
- **Don't** reveal a striped or rounded fill by scaling it; clip it.
- **Don't** add hover animations beyond a colour change, or an open animation on the command menu.
