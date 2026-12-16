# Checks — run with code, every frame, before every render
Reference implementation: `code/src/engine/check/` (check_logic.ts, check_framing.ts, gates.ts).

## Logic (hard gates)
- Person walking into / through another person, a car, a wall, a shelf, a table.
- Hand inside a shelf; hand not on the cart handle it is pushing; cart through cart.
- People, carts, cars not standing on the floor; baskets sinking into the floor.

## Framing (hard gates)
- Subject's face/head cut by the frame edge.
- Camera inside geometry (walls, cars, carts, under the floor) or < 0.5 m from a head in view.
- Subject hidden for ≥ 5 frames, or a foreground person covering the subject.
## Framing (warnings)
- Subject off-centre, too small/too big, feet cut, no headroom, face under the caption, signs unreadable.

## Rule
No final render while any hard gate or unwaived warning fails (`hard=0, warnings=0`; use `STRICT_GATES=0` only for rough v1 drafts). A waiver only with a written reason you (the human) accepted.
Measured example: version 2 of our first video had 7,906 framing errors on 1,511 frames; version 3 had 0.
- **Complete set solids (any location):** Every physical obstacle in `set.tsx` (walls, roofs/awnings, counters, shelves, pillars, furniture, vehicles, trees, props) MUST have a matching bounding box in `solids.ts`. Leaving interior obstacles or front walls out of `solids.ts` causes `gates.ts` to report false `hard=0` while cameras render inside objects.
- **Era, Character & Prop Continuity:** Verify outfits/hats (`LOOKS`), handheld props (`PersonP.prop`), and set props match the story's historical era/genre across every shot (`stage.ts` & `set.tsx`). Check `AUDIO.sfx` timestamps match visual impacts/events within ±2 frames.

## Multi-Location & Roof Collision Checks (VIP Universal v2.4)
- For multi-location videos, export `solidsAt(f)` and `logicSolidsAt(f)` from `solids.ts` so `check_logic.ts` and `check_framing.ts` validate the active set per frame.
- Always pass matching `{width, depth, height, roof}` and `rotY` to `envSolids()` / `propSolidOf()`.
