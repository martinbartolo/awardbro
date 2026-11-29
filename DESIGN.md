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

<!-- impeccable:design-map -->

Name: AwardBro
Colors: primary: night-coral #ff7a5c; secondary: night-gold #ffc93c; tertiary: shape-mint #2ec4a6; neutral: night-stage #16153a; primary: paper-blue #3b5bdb; secondary: paper-coral #e8553a (+30 more in the sidecar)
Fonts: Fredoka (display, headline, title, body, label)
Spacing: xs 8px, sm 12px, md 16px, lg 24px, xl 40px, stage 96px
Radius: sm 12px, md 14px, lg 16px, card 24px, panel 24px, tile 20px, column 40px, pill 9999px (host views: `rounded-panel` 24px, `rounded-inner` 14px)
North Star: "The Podium Night"
Surfaces: big screen (loud), vote page (medium), host views (quiet), homepage and create page (the front door: host volume, the product as the picture, the only wordmark)
Rules:

- The Gold Is Earned Rule. The winner colour belongs to the winner alone: never a button, never a runner-up's column. Shapes outside a win use the mark tokens (`mark-1` to `mark-3`), the shape colours without it. Pictures of a reveal (the homepage, link previews) give it only to the depicted winner.
- The Seeded Colour Rule. Column colours look random but aren't: they are shuffled with the award as the seed, so the big screen, the host's laptop and every reload show the same colours.
- The One Pill Rule. A host screen has one solid action-colour shape: its main pill (the run view's next step, the manage page's Run the show). The homepage's is Create a show (in the hero, again at the close, never twice in one view), the create page's Create the show; Join and Manage are `quiet`, and pictures of the product keep its real colours.
- The Projector Rule. Colour is solid and saturated.
- The Stage Unit Rule. Everything on the big screen is sized in stage units: type from the `text-stage-*` scale, spacing from Tailwind's scale (which counts in half-units there), anything else as a multiple of `u`.
- The No Kicker Rule. No small uppercase label above a heading.
- The Overscan Rule. Some TVs crop the outer 5% of the picture, so nothing that has to be read sits there: the margins clear it, and a column can run off the bottom edge only because its count and name sit at its top, above the floor (24u).
- The Thumb Reach Rule. A phone screen has one action, pinned full width at the bottom within thumb reach, and it names what it sends ("Vote for The Worm", "Submit my top 3").
- The Duotone Moment Rule. Bold for controls; Duotone (`weight="duotone"`) only for the category-type badges. A voter's vote confirmation is a Bold check on an action-colour badge, and the quiet screens (waiting, voting closed, an aggregate) carry the shape set as their mark, not an icon. Fill only for the crown over a depicted winner on the homepage and link previews.
- The Final Race Rule. A reveal never leaves the winner the only one unnamed: second place rises unnamed beside it, both shake, and both names land with the crown. After the last award the big screen ends the show with every winner.
- The No Hard Offset Rule. Never a solid offset shadow (the sticker or Memphis look).

Elevation:

- Soft: 0 6px 20px var(--shadow-color)
- Lift: 0 18px 44px var(--shadow-color)

Don't:

- Don't put AwardBro branding on the big screen or the vote page.
- Don't state figures as proof: no user counts or usage stats (none are invented, and the homepage shows none). The promise and the example show carry the page.
- Don't use hard offset shadows, gradients or glows.
- Don't add themed decoration (envelopes, stamps, tickets, textures): it gets old by the third award.
- Don't put a small uppercase label above a heading.
- Don't show a destructive action solid red at rest: it turns red on hover, and only its confirm dialog's button is solid.

Do:

- Do keep the action colour for actions and the winner colour for the winner alone.
- Do write copy that says what happens next ("Watch the big screen for the results.").
- Do respect `prefers-reduced-motion`: show the end state at once.
- Do check every text pair against both themes; body text stays at 4.5:1 or more.
- Do size everything on the big screen in stage units, and keep what must be read clear of the outer 5%.
- Do give each host screen one solid action-colour pill; mark any other state that needs the action colour with a dot or a ring, don't fill it.
- Do keep the keyboard focus where the person is: when a step replaces the button they pressed, focus the next step or the new screen's heading. Focus rings are full strength, with a gap.
- Do let moving pictures stop: a demo plays once, then offers Play again.
- Do show the product on the homepage in its own parts and colours, as it really runs, rather than describing it.

Full: .impeccable/design-full.md (read a section when you need its detail)
