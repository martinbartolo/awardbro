---
name: AwardBro
description: A homemade awards night: the phone is the remote, the big screen is the show.
colors:
  night-stage: "#16153a"
  night-surface: "#2e2c66"
  night-surface-low: "#1f1e4a"
  night-line: "#33316a"
  night-chip: "#45438a"
  night-hover: "#4a4892"
  night-field: "#5a58a0"
  night-ink: "#ffffff"
  night-muted: "#bab8e6"
  night-coral: "#ff7a5c"
  night-gold: "#ffc93c"
  night-rose: "#ff6b8a"
  night-track: "#23224f"
  paper-stage: "#fff8ee"
  paper-surface: "#ffffff"
  paper-surface-low: "#f6ecdd"
  paper-line: "#ebddc9"
  paper-field: "#d4c0a3"
  paper-ink: "#1c1b33"
  paper-muted: "#6b6052"
  paper-blue: "#3b5bdb"
  paper-coral: "#e8553a"
  paper-red: "#c62f3a"
  paper-track: "#f1e6d6"
  paper-fill: "#d6ddf8"
  shape-mint: "#2ec4a6"
  shape-periwinkle: "#7c8cff"
  night-pink: "#ff8fc6"
  night-lime: "#b4e05a"
  night-cyan: "#5fd0f0"
  night-lilac: "#c9a7ff"
  paper-mint: "#5fd6be"
  paper-sky: "#7fb8f5"
  paper-pink: "#f59cc4"
  paper-lilac: "#b9a4f5"
  paper-lime: "#bfe07a"
  paper-cornflower: "#9db0f2"
  paper-success: "#0f7d67"
typography:
  display:
    fontFamily: "Fredoka, ui-rounded, system-ui, sans-serif"
    fontSize: "5.25rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Fredoka, ui-rounded, system-ui, sans-serif"
    fontSize: "3.25rem"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Fredoka, ui-rounded, system-ui, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 700
    lineHeight: 1.1
  body:
    fontFamily: "Fredoka, ui-rounded, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Fredoka, ui-rounded, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.2
rounded:
  sm: "12px"
  md: "14px"
  lg: "16px"
  card: "24px"
  panel: "24px"
  tile: "20px"
  column: "40px"
  pill: "9999px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "40px"
  stage: "96px"
components:
  button-primary:
    backgroundColor: "{colors.night-coral}"
    textColor: "{colors.night-stage}"
    rounded: "{rounded.pill}"
    height: "56px"
    padding: "0 32px"
  button-primary-light:
    backgroundColor: "{colors.paper-blue}"
    textColor: "{colors.paper-surface}"
    rounded: "{rounded.pill}"
    height: "56px"
    padding: "0 32px"
  button-quiet:
    backgroundColor: "{colors.night-stage}"
    textColor: "{colors.night-muted}"
    rounded: "{rounded.pill}"
    height: "48px"
    padding: "0 24px"
  button-ghost:
    textColor: "{colors.night-muted}"
    rounded: "{rounded.pill}"
  button-ghost-hover:
    backgroundColor: "{colors.night-hover}"
    textColor: "{colors.night-ink}"
    rounded: "{rounded.pill}"
  card:
    backgroundColor: "{colors.night-surface}"
    textColor: "{colors.night-ink}"
    rounded: "{rounded.card}"
    padding: "24px"
  input:
    backgroundColor: "{colors.night-stage}"
    textColor: "{colors.night-ink}"
    rounded: "{rounded.md}"
    height: "44px"
  running-order:
    backgroundColor: "{colors.night-surface-low}"
    textColor: "{colors.night-ink}"
    rounded: "{rounded.card}"
    padding: "16px"
  nomination-tile:
    backgroundColor: "{colors.night-surface}"
    textColor: "{colors.night-ink}"
    rounded: "{rounded.tile}"
    padding: "12px 18px"
    height: "64px"
  podium-column:
    backgroundColor: "{colors.night-coral}"
    textColor: "{colors.night-stage}"
    rounded: "{rounded.column}"
  podium-column-winner:
    backgroundColor: "{colors.night-gold}"
    textColor: "{colors.night-stage}"
    rounded: "{rounded.column}"
---

# Design System: AwardBro

## Overview

**Creative North Star: "The Podium Night"**

An awards night run from a laptop, voted on from phones and revealed on whatever screen the room has. The fun lives in how the results arrive, in the timing and the words, and in a light touch everywhere else: rounded, friendly and clear from across the room, polished the way Nintendo, NYT Games or a Kahoot round is. It is built to be fun on the ninth award of the night, not just the first, so nothing is a gimmick that wears thin: no costume theme, no novelty textures, no mascot.

One system at three volumes. The big screen is loudest: display type, the podium race and confetti. The voter's phone is medium: big tap targets and one moment of delight when a vote is in. Host views are quiet: the same colours and type, with nothing playful in the controls. The show screens carry no AwardBro branding; they belong to the people in the room.

The homepage and the create page are the front door, at the host views' volume with the product as their picture: the homepage shows a show running (the big screen and a guest's phone, drawn in their own parts and colours, playing the real reveal) instead of describing it, and the create page is one short card. They are the only pages that carry the AwardBro wordmark.

There are two themes from one set of roles. **Night** (dark) is the default, because most shows happen in the evening in a dim room. **Paper** (light) is the same system on warm paper for daytime rooms and bright projectors. The big screen's theme is set by the host per show (Night by default, Paper with the manage page's switch, labelled Dark and Light), and the screen follows it live; phones and host views follow the device setting, with an override. On the vote page, the run view and the manage page (and their password form), the homepage and the create page, that override is the theme toggle in the header, remembered on the device (`localStorage`); until the person picks one, the page follows `prefers-color-scheme` live, and an inline script (`<DeviceTheme />`, rendered by the vote page, the manage layout for every host view, the homepage and the create page) sets the theme before the first paint so a light device never flashes dark. The homepage (at the end of its header) and the create page (top right) have the same toggle. It is the device's theme, separate from the big screen's per-show one. A page puts its theme on `<html>` (`data-theme="light"` for Paper, nothing for Night), so dialogs, tooltips and toasts, which render outside the page, follow it too.

**Key Characteristics:**

- Rounded everything: Fredoka type, pill buttons, rounded-top podium columns.
- Solid, saturated colour that survives a washed-out projector; no glows or gradients.
- Results as a podium race: columns rise, each nomination in its own colour, the leader stalls, the winner turns gold and lands.
- A small shape set (circle, triangle, squiggle) as markers, the quiet screens' mark and confetti, nothing more.
- Soft coloured shadows; never hard offset shadows.

## Colors

Deep navy night with warm sparks, or warm paper with a confident blue: either way one action colour, one winner colour and a small set of shape colours.

### Primary

- **Ember Coral** (night) / **Paper Blue** (paper): the action colour. Every main button, the vote button, focus rings and text selection. Exposed as `primary` in the Tailwind theme.

### Secondary

- **Trophy Gold** (night) / **Podium Red** (paper, #cf4127): the winner colour. Only the winner's column, the winner's card and the reveal's peak use it. Exposed as `winner`. On Paper it is a shade deeper than the Coral shape colour, so the winner's name and score, white on it, pass 4.5:1.

### Tertiary

- **The shape colours** (`shape-1` to `shape-4`): Coral (Ember Coral at Night, Podium Coral on Paper), Mint, Gold and Periwinkle (Paper Blue on Paper). Confetti and the big screen. They never carry text.
- **The mark colours** (`mark-1` to `mark-3`, as `text-mark-n`): the shape colours without the theme's winner colour (The Gold Is Earned Rule). `mark-1` is Coral at Night and a gold (#b97d00, 3:1 on the paper surfaces) on Paper, `mark-2` Periwinkle (Paper Blue on Paper), `mark-3` Mint at Night and Paper Success teal (#0f7d67) on Paper, deep enough to read on the paper surfaces. Everything that draws a shape outside a win uses them: the quiet screens' marks, the running-order markers and the category-type badges' icons.
- **The column palette** (`column-1` to `column-7`): each nomination's column at the reveal. Night: coral, mint, periwinkle, pink, lime, cyan and lilac. Paper: gold, mint, sky, pink, lilac, lime and cornflower, softer so dark text reads on them. All take dark text (`column-foreground`) and none is the winner colour.

### Neutral

- **Night Stage** / **Paper Stage**: the page background.
- **Night Surface** / **Paper Surface**: cards and nomination tiles.
- **Night Surface Low** / **Paper Surface Low** (`muted`): muted panels and wells. A disabled button; in the host views the running-order aside, the live-count well, the stepper's other steps, the reveal-option rows and the category-type badge.
- **Night Chip** and **Night Hover**: chips and quiet buttons that sit on a card, and the hover on rows and choices, a step lighter than Night Surface so they show on it. Paper uses Paper Surface Low and the track colour.
- **Night Line** / **Paper Line**: borders and dividers. **Night Field** / **Paper Field**: input borders, stronger so fields read on a card.
- **Night Muted** / **Paper Muted**: secondary text, hints, stage labels.
- **Track** and **Fill**: an unfilled result track, and quiet fills where results need no colour (such as a column before the reveal).
- **Rose** (night) / **Red** (paper): destructive actions only. At rest it is only the danger zone's border (at 40%); a delete icon or a danger-zone button turns it on hover, and only the confirm dialog's button is solid red.
- **Success** (`success`): Shape Mint at Night, Paper Success (a deeper green, so it holds on white) on Paper. Only the phone's "Voting is open" dot, which pulses inside a 25% ring of itself.

### Named Rules

**The Gold Is Earned Rule.** The winner colour belongs to the winner alone: never a button, never a runner-up's column. Nothing else on the reveal is gold (or Podium Coral on Paper), so the moment it appears, the room knows. Off the reveal it doesn't appear at all: no shape mark, badge or host control takes the theme's winner colour (confetti, which falls only at a win, is the one exception). A picture of a reveal follows the same rule: on the homepage and the link previews only the depicted winner (its column, its crown) and its confetti are the winner colour.

**The Seeded Colour Rule.** Column colours look random but aren't: they are shuffled with the award as the seed, so the big screen, the host's laptop and every reload show the same colours. Up to seven nominations never repeat a colour; beyond seven, colours repeat but never side by side.

**The One Pill Rule.** A host screen has one solid action-colour shape: its main pill (the run view's next step, the manage page's Run the Show). Everything else is muted until hovered; where a state needs the action colour, such as the stepper's current step, it is a dot or a ring, not a filled shape. The homepage has one live action-colour control, Create a show, offered twice: in the hero and again at the close, never twice in one view; Join and Manage beside it are `quiet`. The create page's one is Create the show. The homepage's pictures of the product (the demo phone's pick and vote button, the run view's main button) keep the colours the real screens use; they are pictures, not controls.

**The Projector Rule.** Colour is solid and saturated. No tints below 20% contrast, no gradients and no glow: a cheap projector washes out the subtle and keeps the bold.

## Typography

**Display Font:** Fredoka (with ui-rounded, system-ui)
**Body Font:** Fredoka

**Character:** One chunky rounded family at different weights. It reads as friendly and game-like without being childish, and its heavy weights stay legible from the back of the room.

### Hierarchy

- **Display** (700, 84px on the big screen, line-height 1): the winner's name at the reveal and the "And the winner is…" beat (92px).
- **Headline** (700, 52px on the big screen): the category name.
- **Title** (700, 36px on a laptop, 30px on a phone): the category name on the run view's card, the show's name on the manage page, and on the vote page (line-height 1.12), where the outcome headings ("Your vote is in", "Voting has closed") take the same size. Section headings in the host views ("Categories", "Danger zone") are 24px bold; the run view's show name 20px bold.
- **Body** (400, 18px, line-height 1.45, up to 52ch): hints and explanations. On a phone the help line is muted; the host's own description of a category is set in the body voice (foreground at 90%), not muted.
- **Label** (600, 16px): stage labels, nomination names on tiles (20px on a phone, 18px under a photo), button text. The phone's pinned action is 20px bold; its header (room code, status) 14px.

On the homepage and the create page the type steps with the width: the hero headline 48px on a phone, 60px from `sm`, 72px from `xl` (700, line-height 1.02, tracking -0.02em, balanced); section headings and the create page's "Name your show" 36px, 48px from `sm` (700, line-height 1.25); the hero's line under the headline 20px muted, line-height 1.375, up to 28rem; other lines 18px muted. The room-code box is set in Fredoka at 18px semibold, uppercase, tracking 0.08em once typed (the placeholder in plain sentence case).

Counts and scores are numbers people compare: set them large and bold (48px on a column, 80px on the winner's, 60px tabular for the run view's live count). The manage page's room code is 48px bold, tracking 0.06em, in Fredoka like everything else (never a monospace).

### Big-screen scale

The big screen sets its type in stage units (`u`, see Layout), so the same stage fills a laptop, a TV or a 4:3 projector. The pixel sizes above are these at the 1440 × 810 reference frame (u = 8.1px).

- **Beat** (11.4u, 700): "And the winner is…".
- **Display** (10.4u, 700, line-height 1): a single winner's name, "It's a tie!", "Voting has closed", "Nobody voted in this one."
- **Headline** (8u, 700): a longer winner's name (17 to 28 characters), a short tied winner's name.
- **Code** (18u, 700, tracking 0.06em): the room code beside the QR code.
- **Count** (17u, 700, tabular): the live count.
- **Title** (6.4u, 700, line-height 1.05): the category name, and the longest winners' names.
- **Score** (5.9u, 700, tabular): a column's count, the single winner's too: under its name, never bigger than it.
- **Lead** (4.2u, 500): the join copy, "votes in", "The winner is next.", a tied winner's count.
- **Body** (3.6u): the category's description, the site's address, pills.
- **Small** (2.9u): score labels ("votes", "points", at full opacity), "Award 4 of 9". Runners-up's names and "And the rest" are Body (3.6u), so they read from the back of the room.

A winner's name is as big as fits in two lines: display up to 16 characters (headline with pictures), headline up to 28, then title. Tied winners' names sit inside their columns and step down sooner (headline up to 10 characters, title up to 22, then lead), never cut short.

### Named Rules

**The Stage Unit Rule.** Everything on the big screen is sized in stage units: type from the `text-stage-*` scale, spacing from Tailwind's scale (which counts in half-units there), anything else as a multiple of `u`. Never a fixed pixel or rem size on the big screen, or it breaks on the next screen size.

**The No Kicker Rule.** No small uppercase label above a heading. Context such as "Award 4 of 9" sits beside the progress dots; "And the winner is…" is a timed beat of its own, not a label.

## Layout

The big screen is laid out on a 16:9 stage that scales with the screen. Its unit `u` is a hundredth of the largest 16:9 frame that fits (`min(1dvh, 0.5625dvw)`, the `big-screen` utility), so a 4:3 projector shows the same stage with room above and below. Inside it, Tailwind's spacing counts in half-units (`--spacing: u/2`), so the usual classes scale with it: the side margins are 12u (96px at 1440 × 810) and the top 8u.

The category name sits top left (up to 150u wide), with its description under it and the progress dots with "Award 4 of 9" under that. While waiting and during voting, the QR code and join copy fill the left and the live count circle the right. Once voting closes, at a reveal, and while an aggregate is on, joining shrinks to the room code chip top right, and the closed screen puts the count beside "Voting has closed". Each scene (a category and its stage) arrives with a quick fade (0.35s), no movement.

At the reveal the columns stand along the bottom in podium order (3rd, 2nd, 1st, 4th, 5th: the winner in the middle, 2nd and 3rd stepping down to its left, the rest to its right) and run off the bottom edge. The winner's is wider (1.7 times, up to 56u; each runner-up up to 34u) and taller, its name centred above it.

### Named Rules

**The Overscan Rule.** Some TVs crop the outer 5% of the picture, so nothing that has to be read sits there: the margins clear it, and a column can run off the bottom edge only because its count and name sit at its top, above the floor (24u).

**The Thumb Reach Rule.** A phone screen has one action, pinned full width at the bottom within thumb reach, and it names what it sends ("Vote for The Worm", "Submit my top 3"). Every other way out ("Change my vote", "Keep my vote", "Start again") is a quiet text button.

### Phone

The vote page is one column, at most 512px wide with 20px side gutters, on the stage colour. From the top:

- **Header** (14px, 600, muted): "Room K7QF" on the left; on the right the live status and the theme toggle (a 36px round ghost icon button, sun or moon). The status is a 10px dot and a word: the success dot pulsing for "Voting is open", otherwise a line-coloured dot for "Voting closed", "Waiting" or "Results next".
- **The category** (16px under the header): its name at the phone title size, the host's description under it in the body voice, and "Counts towards …" in small muted text when it feeds an aggregate.
- **One help line** (18px, muted): "Pick one. You can change it until voting closes.", or the ranking's "Tap your top 3 in order…". Dropped when the host's description is there, since that says enough.
- **The tiles**, from the first viewport down, 12px apart; picture categories two to a row.
- **The pinned action** at the bottom (see Components), clear of the home indicator (`env(safe-area-inset-bottom)`, at least 20px).

A new category slides in (16px up and a fade, 0.3s; a fade only with reduced motion); its stages change in place. The outcome and the quiet screens are anchored 8vh under the category's name, so they read as that award's answer; only the waiting and deleted-show screens centre in the page.

### Host views

Quiet: the same stage colour, cards and type, nothing that moves except state.

- **Header:** the show's name, a muted line under it ("Running the show · Room K7QF", "Set up your show"), and on the right quiet ghost links (Setup, Big screen) and the theme toggle. On a phone the links drop under the name, so it is never cut short.
- **Run view:** at most 1152px wide, 16px gutters (24px from `sm`). On a laptop (`lg`) two columns, the current award's card and the running-order aside (352px), 24px apart; on a phone one column, the running order under the card. The card has a minimum height on a laptop (512px) and its actions sit at its foot; it keeps its own height (`self-start`), never the running order's, so a long show's running order can't push the next step below the screen.
- **Manage page:** one centred working column, at most 768px, in running order: the room-code card, the categories (16px apart) with "Add category" at the end, then the danger zone, 32px apart.

### Homepage and create page

- **Homepage:** at most 1280px wide, 20px gutters (32px from `sm`), under a 72px header (the wordmark left; Manage your show and Support right, as small ghost buttons). Each part is a 5/7 split from `lg` (copy on the left, the picture on the right, 40px apart), stacked on a phone with the copy first. The hero fills the first viewport on a laptop (vertically centred); parts below are 80px apart top and bottom (112px from `lg`). Parts alternate between the stage and a full-bleed muted band (Surface Low): the hero on the stage, the category types on the band, the run view on the stage, then a centred close on the band (at most 768px: the shape marks, a heading, one proof paragraph, the Create a show pill), and a quiet footer (14px muted) on the stage.
- **Hero:** the headline, one muted line, the Create a show pill, a row of facts ("Free · No accounts · Nothing to install", each after a 12px shape marker), then the room-code box under its own line ("At a show? Enter the room code from the big screen"), at most 448px wide. On the right the show demo; on a phone it follows the copy, without the phone in front.
- **Create page:** one centred column at most 512px wide, 20px gutters, 32px from the top (56px from `sm`): a ghost "AwardBro" link back, the shape marks, the heading, one muted line, then the form card.

## Elevation & Depth

Depth is soft and coloured: a shadow tinted by the theme (black at 40% on Night, warm brown at 14% on Paper) lifts tiles, cards and the main button off the stage. Surfaces otherwise sit flat in tonal layers (stage, surface low, surface).

### Shadow Vocabulary

- **Soft** (`box-shadow: 0 6px 20px var(--shadow-color)`): tiles, cards, the room code chip; in the host views the room-code card, the category cards, the manage page's Run the Show pill and the running order's current row; the create page's form card.
- **Lift** (`box-shadow: 0 18px 44px var(--shadow-color)`): the QR code, the live count circle, the main button (the run view's next-step pill), the phone's vote-in badge; on the homepage and the create page the Create pill, the demo's screen and phone, the run view picture and the Manage your show card.
- **Bar lift** (`box-shadow: 0 -14px 28px -10px var(--shadow-color)`, with a 2px top edge in `secondary`, Night Chip or Paper Surface Low): the phone's pinned action, only while tiles run on under it; at the end of the list it sits flat on the stage. The edge is there because a shadow alone is lost on the Night stage. Both fade in and out (0.3s).

### Named Rules

**The No Hard Offset Rule.** Never a solid offset shadow (the sticker or Memphis look). Shadows blur.

## Shapes

Generous, friendly rounding: inputs 14px, tiles 20px, cards 24px, podium column tops 40px, buttons fully pill-shaped. The shape set is a circle, a triangle and a squiggle, used as list markers (one per award in the running order: 14px, circle, triangle, squiggle in turn, the colour shifting each round so a shape doesn't keep one colour), the quiet screens' mark (see Components), confetti and the site's icon (the three shapes on a Night Stage tile, drawn by `pnpm icons`; the 16px tab icon draws them a little larger, with a thicker squiggle). Host views use two radii: **panel** (24px, `rounded-panel`) for the cards, the running-order aside and the danger zone, and the host **tile** (14px, `rounded-inner`) for everything inside them: stepper steps, running-order rows, the live-count well, the reveal-option rows and the dashed "Add category". (The CSS `rounded-inner` is this 14px host tile; the frontmatter's `tile`, 20px, is the phone's nomination tile.) Confetti falls only at a win, on the big screen and on a phone after a vote. On a phone, the round forms repeat at small sizes: every tick and every empty ranking place is the same round ring, and the place badges are pills.

## Icons

Phosphor (`@phosphor-icons/react`), imported one by one. Its Bold weight matches Fredoka's heavy strokes, and it's the default for every icon (`IconProvider` in the root layout).

- **Size:** `Button` sizes its icons (16px), so an icon inside one has no size of its own. Elsewhere set it with `size-*`: 16px next to body text, 14px in badges, 20px next to a confirmation line; larger only as illustration.
- **Colour:** `currentColor`, so an icon follows its text. Tint it only with a text colour class (`text-primary`, `text-muted-foreground`), as you would text; never a fill or a colour of its own.
- **Delete:** a delete icon (a category's trash, a nomination's ✕) is a quiet ghost icon button that turns destructive only on hover.
- **Names:** an icon is never the only label, and screen readers skip it (`aria-hidden`, set by `IconProvider`). An icon-only button has an `aria-label` and a tooltip; elsewhere the text next to it says what it means.

### Named Rules

**The Duotone Moment Rule.** Bold for controls; Duotone (`weight="duotone"`) only for the category-type badges. A voter's vote confirmation is a Bold check on an action-colour badge, and the quiet screens (waiting, voting closed, an aggregate) carry the shape set as their mark, not an icon. Its second layer is the text colour at 20%, so it works in both themes without a token of its own. Never Duotone on a button. Fill (`weight="fill"`) only for the crown over a depicted winner, in the winner colour, on the homepage's pictures and the link previews; the real big screen crowns with colour and width, not an icon.

## Components

### Buttons

- **Shape:** pill (9999px).
- **Primary:** the action colour with dark text (Night) or white text (Paper), 56px tall, 32px side padding. The host views size their pills with two Button sizes: `pillLg` (56px, 32px side padding, 18px bold), the run view's next step, with the Lift shadow; and `pill` (48px, 24px side padding, 16px semibold), the manage page's Run the Show with the Soft shadow, and Open Big Screen. One solid pill per screen (The One Pill Rule).
- **Homepage and create page:** Create a show and Create the show are `pillLg` with the Lift shadow and a Bold arrow that nudges 4px right on hover; Create the show fills the form card's width.
- **Quiet** (variant `quiet`): a bordered ghost: a 2px line-coloured border, muted text, and on hover the accent fill with the foreground text; a pill at the size of the primary beside it. Secondary steps such as "Take off the big screen", Open Big Screen, the dashed "Add category", the danger zone's buttons, and the room-code box's Join and Manage (`pill`).
- **Ghost:** quiet everywhere, never the action colour: muted text, and on hover the accent fill (Night Hover / Paper Track) with the foreground text. Header links, icon actions, the way out beside a main button.
- **Quiet danger:** the `quiet` button whose border and text turn destructive on hover (Reset All Votes, Delete Award Show). Its confirm dialog keeps the solid destructive button.
- **Disabled:** surface-low background, muted text, no shadow. It says what's missing or why it can't send: "Pick a nomination", "Pick a different one", "That's your vote already", "Pick 2 more", "That's your ranking already".
- **Quiet text:** the action colour, 18px semibold, underlined (4px offset), no fill: the phone's way out beside its one action ("Change my vote", "Keep my vote", "Start again").
- **Focus:** a 2px ring in the action colour, full strength, with a 2px gap in the page colour, so it separates from a filled button. Every focusable thing has one; nothing uses a faded ring.

### Cards / Containers

- **Corner Style:** 24px.
- **Background:** surface on the stage.
- **Shadow Strategy:** Soft.
- **Internal Padding:** 24px.

### Inputs / Fields

- **Style:** the stage colour inside a card, a field-coloured border, 14px corners.
- **Pill field:** on the homepage and the create page, fields are pills: 48px tall, 20px side padding, 18px text, the same border and fill.
- **Focus:** the action-colour ring.

### Room-code box

A pill field and a quiet `pill` button side by side, 8px apart: Join on the homepage (to the vote page), Manage in the header's Manage your show card (to the manage page). The placeholder is "Room code, e.g. K7LQ": the example code looks like any code but has an L, which no real room code has, so nobody who types it lands in a stranger's show; the demo uses the same code. While it looks the show up, the button's icon turns to a spinner; "No show has that code" shows under it in the destructive colour, 14px. The Manage your show card is a panel (24px corners, 20px padding, Lift) dropping from the header's right, closed with Escape.

### Nomination tile

At least 64px tall, rounded (20px), in the card colour with the Soft shadow, the name at 20px semibold and any description under it in muted 16px (it tells apart nominations with the same name). It presses in a touch when tapped (0.98) and takes a 2px action-colour focus ring. The group is a radio group; the pinned action below names the pick ("Vote for The Worm").

- **Picked:** the tile turns the action colour with its foreground text (the description at 85%), never the winner colour. Nothing is picked until the voter taps.
- **Tick:** a 28px round ring with a 3px border at the end of the tile. Empty, it is the muted text colour at 70%, which keeps it at 3:1 or more against the tile in both themes; picked, it fills with the action colour's foreground and holds a 10px dot in the action colour.
- **Pictures:** two to a row. The photo shows whole, never cropped, in a 3:4 box the tile's width (a portrait fills it, other shapes sit in its middle), with 12px corners inside 8px of padding; the tick sits on a round card-coloured disc (action-coloured when picked, Soft shadow) on the photo's top-right corner, so the name below gets the whole width. The name, 18px semibold, fits in two lines at most (CSS line clamping, safe here because it's left-aligned), so the photos stay in step.
- **Ranking:** the voter taps in order and taps again to take one out. A placed tile shows its place ("1st", "2nd", "3rd") in a pill of one width (52 × 36px, the action colour's foreground with action-coloured 16px bold text), so the badges line up; a tile not placed yet shows the same empty ring as a single pick. Once every place is filled, the rest dim to 50% and can't be tapped.
- **Your vote:** while the voter changes a vote already in, a small pill chip ("Your vote", 14px semibold) marks that tile: muted fill and muted text, or the action colour's foreground with action-coloured text when that tile is picked again. On a picture it sits on the photo's top-left corner. Only a different pick can be sent.

### Pinned action

The phone's one action (The Thumb Reach Rule): a full-width pill, 60px tall, 20px bold, in the action colour with the Lift shadow, its label cut short with an ellipsis rather than wrapping. It sticks to the bottom of the screen on a stage-coloured bar (16px above, the safe area or 20px below) that lifts with the Bar lift only while tiles run on under it.

- **Ready:** it names what it sends: "Vote for The Worm", "Submit my top 3".
- **Not ready:** the Disabled button, which says what's missing ("Pick a nomination", "Pick 2 more") or why ("That's your vote already").
- **Below it:** while changing a vote, a quiet text button to keep the one already in ("Keep my vote", "Keep my ranking").

### Vote outcome

The answer to the voter's tap, anchored 8vh under the category's name and announced to screen readers (`role="status"`):

- **"Your vote is in" / "Your ranking is in":** a 128px circle in the action colour with a 64px Bold check in its foreground (Lift shadow), which springs in from half size (0.5s, `ease-spring`; no zoom with reduced motion); the heading at the phone title size; "You voted for **The Worm**. Watch the big screen for the results." in muted 18px with the name in the foreground colour; then "Change my vote" (or "Change my ranking") as a quiet text button. A ranking lists itself as small tiles under the heading: card-coloured, 16px corners, Soft shadow, each with its place in an action-colour pill (48 × 32px).
- **"Voting has closed":** the shape marks instead of the check, since there's nothing to celebrate, and what the vote was ("You voted for …", the ranking's tiles, or "You didn't vote in this one"), pointing at the big screen.

### Quiet screens

Waiting for the next award, voting closed, an aggregate on the screen ("Nothing to vote for here") and a deleted show carry the shape set as their mark over the title: a 28px circle (`mark-1`: Coral at Night, deep gold on Paper, so never the winner colour), a 32px triangle (`mark-2`, raised 8px) and a 48 × 20px squiggle (`mark-3`, a 5px round stroke), 12px apart and bottom-aligned. The run view's empty ("No awards yet") and end ("That's the show!") cards carry the same mark. They bob gently (`shape-bob`, 6px up and back over 2.6s, each a beat behind the last), only with motion allowed. Under them the heading at the phone title size and one or two muted lines that say what happens next.

### Category type badge

A pill (14px icon, 14px text) in the muted fill with the foreground text, so it reads the same on any card in both themes; only its Duotone icon takes a mark colour: Image `mark-2`, Ranking `mark-3`, Aggregate `mark-1`. "Ranking (Top 3)" says its places. A normal category has none.

### Run view: the award card

The stage manager's card (card colour, 24px corners, 20–36px padding by width), top to bottom:

- **The award:** its name at title size, the type badge beside it, and "Award 3 of 6" under the name in muted 16px medium (context under a heading, never a label over it: The No Kicker Rule).
- **Stage stepper:** the stages along a track, one row at every width (four for a voting award, two for an aggregate): a 24px dot for each, its label centred under it (12px, 14px from `sm`). Done stages are a filled action-colour dot with a tick and foreground text, the current one an action-colour ring with a dot inside and bold foreground text, the ones to come an empty ring in the field colour with muted text; the 2px track between them is the action colour up to the current stage. A picture of progress, not a row of buttons (The One Pill Rule); the action colour never carries its text, which keeps its contrast.
- **Live count:** while voting is open or closed, an inset well in the muted fill (14px host tile): the count at 60px bold tabular, "people have voted" in muted 18px beside it, announced politely.
- **Hint:** one muted 18px line (up to 65ch) saying what the stage means and what the next step does; any note from the flow follows in the foreground colour.
- **Reveal options:** at the reveal, "The reveal shows" and each option as a muted row (14px host tile): a checkbox, its name and a muted description.
- **Actions:** the main pill (Primary, Lift) and any other step as a Quiet button beside it, at the card's foot on a laptop, stacked full width on a phone.

The empty and end states are the same card, centred, with the shape marks over a heading and one muted line.

### Running order

A muted aside (Surface Low, 24px corners) headed "Running order" in muted 14px semibold. Each award is a row (14px corners): its shape marker, its name (16px medium), and its stage on the right in muted 12px, or "Waits for its awards" for an aggregate still waiting on its sources. The current row lifts onto the card colour with the Soft shadow, its name semibold and its stage in the action colour; others take the card colour at 60% on hover. Tapping a row puts that award on the card.

### Manage page

- **Room-code card:** the card colour, panel corners (24px), Soft shadow, 24–28px padding. "Room code" (muted 14px) and the code at 48px bold, a muted line on how voters join; on the right the big screen's theme switch (Dark and Light: Night and Paper), Open Big Screen (`quiet`, `pill`) and Run the Show (Primary, `pill`).
- **Category card:** one per award in running order: the card colour, panel corners (24px), Soft shadow, no border. A header (move arrows, the name, its type badge, its stage as an outline badge once it has started, or "Waits for its awards" for an aggregate waiting on its sources, the same label as the running order's, then quiet icon actions) over a hairline, then the nominations as rows divided by hairlines, each with its score and quiet edit and delete icons, and a quiet "Add nomination".
- **Add category:** the `quiet` button at the end of the list, dashed: full width, 48px tall, host tile corners (14px), its border strengthening to the field colour on hover.
- **Danger zone:** set apart at the foot: a 2px destructive border at 40%, panel corners (24px), its heading and "These can't be undone.", and Reset all votes and Delete the show as Quiet danger buttons. Labels are in sentence case everywhere.

### Podium column

A rounded-top column (5u corners) whose height follows the score, with the count and name at its top. Its height is its share of the room under the headline and the tallest label (its score over the best), so the heights compare as the scores do, down to a 5u stub. A runner-up's name and count stand on top of its column (name in three lines at most, hyphenated rather than broken mid-word, the count under it at score size; with descriptions the name takes two lines and the description three small muted lines under it) and ride up with it. In picture categories the photo and label stay inside the column, with a 34u floor, clear of overscan. When the show hides the counts, heights step down by place (17% a place) instead.

Each column takes a colour from the column palette, seeded by the award (The Seeded Colour Rule), so a nomination keeps its colour whatever its score, and no two columns share one. The winner's column rises in its own colour like the rest; at the crown a winner-colour layer fades in over it (0.5s) and the column grows to 1.7 times the others' width.

- **A single winner:** its name is a headline across the top of the podium, the biggest thing on the screen: display size in one line up to 24 letters, then headline, then title size, in one or two lines as its length needs (the room kept above the columns follows). Its count, at score size, is inside its column; with the counts hidden, a filled crown (10u) stands there instead.
- **Tied winners:** every winner is crowned together, each column growing to 1.3. The headline names them together in the columns' order ("A and B tie", title size, two lines at most), and each name sits inside its column too.
- **Descriptions:** what each was nominated for. A single winner's sits under its name at the top, lead size, semibold, muted, centred, two lines at most, up to 150u wide (the room above the columns is kept for it); a tied winner's in its column under the score, small; a runner-up's under its name, three small muted lines. "And the rest" keeps names only. None in picture categories or aggregates.
- **Picture categories:** every nomination's photo sits inside its column, at the top, whole and never cropped, standing on the label (1.5u corners): in a square box up to 13u on a runner-up and 16u on tied winners, and a 3:4 box up to 24u wide on a single winner, whose column has the room. The winner's photo arrives with the crown.
- **More than seven nominations:** the top five (or every tied winner, up to seven) get columns, and the rest share an "And the rest" block on the right, a track-coloured column listing the names and counts of those with votes, and how many have none ("+ 3 without a vote").
- **Nobody voted:** no columns. "Nobody voted in this one." centred at display size, with the nominations as flat pills under it.
- **Winner only:** only the winners stand.

### The reveal

The reveal plays only on a screen that saw the award before it was revealed; a reload, or a screen opened mid-reveal, shows the result at once. Its beats:

1. A half-second pause, then the runners-up rise one at a time from the shortest, every 0.9s (each rise takes 1.2s, soft ease-out), its label fading in after it. Second place doesn't: it is in the final race.
2. The final race: second place and the winner rise together, without names or counts, the winner to just under second place (97% of it), and both shake for 2s (`podium-tense`, a 0.8u side-to-side shiver). Named one by one, the runners-up would leave the winner the only one unnamed and give it away; now the room can't tell them apart.
3. "And the winner is…" fills the screen at beat size for 1.6s, on the stage colour.
4. The crown, as the beat fades: the winner's column turns the winner colour and widens. 0.3s later, once the beat has gone, both finalists' names and counts land, with the winner's name (or the tie's headline) and "And the rest". The confetti bursts from the top of the winner's column 0.6s after that, once the name has been read.

When the host changes what the results show while they're up, the columns move without replaying the reveal. With reduced motion the final frame shows at once, without confetti.

### Confetti

The shape set (circles, triangles and squiggles in the four shape colours, read from the theme) on a full-screen canvas: 220 pieces fanned upwards from the winner's column, falling under gravity with a flutter, sized and paced to the stage so every screen sees the same burst. Every piece flies on any capable machine; only if the first 500ms of frames run slow (under about 40 fps) are half of them dropped.

Confetti means a winner, so it's the reveal's alone: a vote going in on a phone gets the check badge, never confetti (decided 2026-11-28, so the crown keeps its punch on the ninth award).

### Live count

A circle in the action colour (never gold: The Gold Is Earned Rule), the same size as the QR tile (41u), with the count at count size and "votes in" under it, lifted with the Lift shadow. It hops (to 1.06 and back, spring ease, 0.5s, played on the element so its live status isn't replaced) with each new vote; not with reduced motion.

### Join panel and room code chip

- **QR tile:** always white, in both themes, with the code in Night Stage navy, since phones read a QR code best dark on white. 41u square, 3.4u corners, Lift shadow. Beside it the join copy in lead type: "Scan to vote, or go to", the site's address, "and enter", and the room code at code size.
- **Room code chip:** once the screen is busy with an award, the address (muted) and the room code (bold, tracking 0.08em) in a card-coloured chip top right, 2u corners, Soft shadow.

### Progress dots

One dot per award (up to twelve) beside "Award 4 of 9": past awards in the muted text colour, those to come in the line colour, and the current one a pill in the action colour, three times as wide. Past twelve, only the words show. A category that counts towards an aggregate adds "Counts towards …" after them.

### Big-screen controls

None in view. The fullscreen button (F) shows bottom right only while the pointer moves or it has focus, and the cursor hides with it after 2.5s. The screen asks to stay awake while the page is open.

### Show demo (homepage)

The homepage's proof: an example show on a big screen, with a guest's phone in front of it, drawn in the real screens' parts and colours at miniature scale (sized in container query units, so it keeps its proportions at any width).

- **The screen:** a card-coloured bezel (22px outer corners, 16px inner) around a 16:9 stage in the page's own theme: "Award 3 of 6" top left, the room code top right once voting closes, the category's name centred. While voting, the white QR tile and "Scan to vote, or enter K7LQ" beside the count and "people have voted".
- **The phone:** from `sm` up, a phone bezel (28px outer corners) overlapping the screen's lower left, a quarter of the width: the vote page's tiles with their ring ticks, the vote button naming the pick, then the action-colour check badge and "Your vote is in". Hidden on a phone, where it would be too small to read.
- **The night** (15s, once): voting with the count climbing, the guest picks The karaoke duet, the vote is in, voting closes, then the reveal on the big screen's own timeline (`revealTimeline`): the named runners-up rise from the shortest, second place and the winner rise unnamed and shake (`podium-tense`), "And the winner is…" fills the screen alone, then the crown: the column turns the winner colour, a filled crown over its name, and confetti bursts inside the frame. It plays once while on screen and stops on the winner, then offers **Play again** (a quiet small pill under the screen, there all along but hidden while it plays, so nothing shifts): moving content that never stops fails WCAG 2.2.2. With reduced motion it holds on the crowned result. No caption: it's plainly a picture, and is read out as one sentence for screen readers.

### Category types and run view pictures (homepage)

- **Category types:** four panels (24px corners, 20px padding) in the stage colour on the muted band, two to a row from `sm`: the award's name (20px bold), how it's voted (muted), then a picture in the vote page's parts: two pick-one tiles (one picked), a two-up grid of drawn team photos (round-headed people of mixed skin tones on a coloured backdrop) on the vote page's picture tiles, the picked one on the action colour with the Tick on its corner, three ranking rows with the vote page's place pills ("1st", "2nd", "3rd", 48 × 32px, the action colour), and an aggregate's three-column mini podium with the crowned winner.
- **Run view picture:** a panel card (24–32px padding, Lift) with the award's name at 30px bold, "Award 3 of 6", the stage stepper as the run view draws it, the stage's hint, and the main button as a solid `pillLg`-sized shape without a shadow (so it doesn't look pressable) whose label steps every 2.2s ("Open voting", "Close voting", "Reveal the winner", "Next: …") once, then offers Play again; held on the reveal step with reduced motion. A picture, not a control: hidden from screen readers behind one label.

### Create page

One panel card (24px corners, 24–32px padding, Soft) holding the form: Name (placeholder "e.g. The Office Awards 2026", so it reads as an example) and Password (with a 44px eye button to show what's typed) as labelled pill fields 20px apart, then a muted line with a 16px lock icon ("Only people with this password can change your show. There's no way to reset it…") and the full-width Create the show pill. While it sends, the pill reads "Creating..." and is disabled.

### Password page

The host views' gate, in their look: the shape marks, the show's name as the page heading (40px bold) and "Room K7QF" under it, then a panel card with one labelled pill field ("Enter the show's password to set it up", or "…to run it"), the eye button, a wrong password in destructive text right under the field (which keeps what was typed and turns invalid), the full-width Open the show pill, and a muted lock line. A back link to the homepage and the theme toggle above. It shows nothing of the show beyond its name.

### Not-found pages

A link to a show that isn't there (an old QR code, a deleted show, a typo) or any missing page: the shape marks, a plain heading ("This show isn't here"), one line on why, and the room-code box straight away, with its Join button. The room-code box's misses say what to try: a 4-character code with no show names it and where to check it ("Check the code on the big screen, or ask the host to spell it out."), anything else says what codes look like, and the field turns invalid.

### Run view

- **The main step** is pinned to the bottom of a phone (the Thumb Reach Rule, as on the vote page): a full-width `pillLg` on a stage-coloured bar with a 2px top edge, always in the same place. The steps back (Reopen voting, Hide the results, Take off the big screen) are quiet pills in the card, well above it. On a laptop the main step sits at the foot of the card.
- **Another award live:** picked from the running order while another is being voted on, the card's main step is "Back to <award>", and its own step becomes quiet, under a warning callout (2px warning border at 60%, warning tint, a warning-circle icon) saying it takes the live one off the screen.
- **The results:** once revealed, a muted well shows them as the big screen does: "The winner" (or "It's a tie") with a small crown in the winner colour, the winners at 30px bold with their counts, then the places below a rule. The host can read the winner out without turning to the screen.

### Finale (big screen)

After the last award, the big screen ends the show instead of waiting for the next one: the show's name, "That's the show! Here are tonight's winners.", and a grid of cards (3u corners, card colour), one per award: its name muted, then its winners with a small crown in the winner colour. Two columns up to four awards, three up to nine, four after; the type shrinks with the count so the show fits.

### Link previews

The OpenGraph images (the homepage, and the vote page and the big screen per show; 1200 × 630, drawn by `src/server/preview-card.tsx`) are always Night: the AwardBro wordmark top left, a headline (the show's name, or the homepage's line; 84px, 66px when long, 54px when longer still) and one muted line on the left, three shape marks, and a three-column podium standing on the bottom right (22px top corners) with the winner's column and its crown in Trophy Gold.

## Do's and Don'ts

### Do:

- **Do** keep the action colour for actions and the winner colour for the winner alone.
- **Do** write copy that says what happens next ("Watch the big screen for the results.").
- **Do** respect `prefers-reduced-motion`: show the end state at once.
- **Do** check every text pair against both themes; body text stays at 4.5:1 or more.
- **Do** size everything on the big screen in stage units, and keep what must be read clear of the outer 5%.
- **Do** give each host screen one solid action-colour pill; tint, don't fill, any other state that needs the action colour.
- **Do** show the product on the homepage in its own parts and colours, as it really runs, rather than describing it.

### Don't:

- **Don't** put AwardBro branding on the big screen or the vote page.
- **Don't** state figures as proof: no user counts or usage stats (none are invented, and the homepage shows none). The promise and the example show carry the page.
- **Don't** use hard offset shadows, gradients or glows.
- **Don't** add themed decoration (envelopes, stamps, tickets, textures): it gets old by the third award.
- **Don't** put a small uppercase label above a heading.
- **Don't** show a destructive action solid red at rest: it turns red on hover, and only its confirm dialog's button is solid.
