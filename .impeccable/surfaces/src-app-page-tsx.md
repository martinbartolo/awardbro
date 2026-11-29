---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: ["src/app/create/page.tsx"]
---

# Landing and create: start a show

Mode: Persuade (the homepage) with an Operate step (the create page). Visitors are mostly would-be hosts who heard about AwardBro; some are guests at a show who need the room-code box. Hosts lead (user decision): Create a show is the main action, the room-code box is in the first viewport for guests.

## Direction contract

THESIS: Show the night, then hand over the keys. The first viewport demonstrates the product doing its job (a phone vote landing and a big-screen podium crowning a winner) beside the offer and the action. Refuses the startup template: no "250+ hosted" style claims, no row of icon feature cards, no gradient hero.

OWN-WORLD: Podium at Night by default (light on a light device): navy stage, Fredoka display, one coral pill per screen, runner-up column colours, and the winner colour (gold at Night, coral on Paper) and its crown only on the demo's winner, shape-set marks sparingly. The demo uses the real big screen's language: 16:9 frame, "Award 3 of 6", room code, podium columns.

STORY: A host reads one line (what it is), watches a vote land and a winner get crowned, believes it will work in their room (free, no accounts, nothing to install, a whole room voting at once), and presses Create a show. A guest types the room code. Further down, what a show is made of (your own categories: pick one, pictures, rankings, awards that add up others), how a night runs, and a real usage figure counted live from the database, rounded down.

FIRST VIEWPORT: Desktop 1440 × 900: header with the AwardBro wordmark left, quiet "Manage your show" and "Support" right. Left 40%: headline at display size, one plain line, the coral Create a show pill (pillLg), a short Free / No accounts / Nothing to install row, then the room-code box. Right 60%: the live mini reveal: a big-screen frame with a phone overlapping its lower left. Phone: tap The Worm, Vote, "Your vote is in". Screen: the count climbs, voting closes, the podium rises, the winner is crowned; it loops, and holds the result under reduced motion. Phone 390: headline, line, Create pill, room code; the demo follows below.

FORM: "Copy beside the show": third of the three dealt structures, position 6 on my ordered list; seed:8ea136895df13ce9. Chosen by the user over the podium-headline lead.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Decided

- No invented numbers. The hard-coded "250+ award shows hosted" goes. A live count of votes cast, rounded down and shown only once it's meaningful, may stand in as proof (computed by the app from its own database, cached daily).
- Real evidence available: the 300-voter load test (BAR-20).
- The Support link to ko-fi stays in the header.
- The create page is a short form (name, password, the one-line password note); it follows the device theme like the host views.
- The OpenGraph images (home, vote, present) are redrawn in Podium.
