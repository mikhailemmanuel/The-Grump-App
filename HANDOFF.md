# FoodGrump — Handoff / Resume Notes

Last updated: 2026-07-27. Read this file first to resume with minimal context.

## Where things stand

**The app is live and working** — a backend-free web build published to GitHub Pages:
- Live URL: **https://mikhailemmanuel.github.io/The-Grump-App/**
- Deploys automatically on every push to `main` via `.github/workflows/deploy-web.yml`.
- Runs offline against a curated dataset (`mobile/lib/seed.json`, 182 venues across 11
  cities), scored by the real weighting model. Flag: `USE_LOCAL_DATA` in `mobile/lib/config.ts`.

**A design prototype exists** (separate from the live app) — a self-contained HTML design
study, published as a Claude Artifact:
- Artifact URL: **https://claude.ai/code/artifact/374c900c-459c-4fc8-9e02-f2725f21921b**
- Source: `mobile/design/foodgrump-prototype.template.html` (+ data injected)
- Rebuild: `node mobile/design/build-prototype.mjs` → `mobile/design/foodgrump-prototype.html`
- To update the SAME artifact URL: publish that file via the Artifact tool, passing
  `url: https://claude.ai/code/artifact/374c900c-459c-4fc8-9e02-f2725f21921b`.

## Prototype design direction (agreed)
Editorial "guidebook" identity: pine-green accent, brass "seal" for the composite score,
serif venue names, cool green-biased paper neutral, full light/dark. Screens:
- **Explore** = a map with pins. Each pin shows the score inside, colored by category
  (pine = restaurants, brass = hotels), plus a small white badge with a **fork icon**
  (eat) or **bed icon** (stay) so type reads without relying on color. All/Eat/Stay filter.
- **Rankings** = sticky city + type header; cuisine filter, **multi-select cost** ($–$$$$,
  union of selected levels), single-floor rating (70/80/90+).
- **Plan** (was "Search") = a **conversational planner** (chat). Replaces the old search field.
  In the prototype the "AI" is a **local, deterministic heuristic** over `seed.json` — no LLM,
  no network (the Artifact sandbox blocks both). It can: build a walkable itinerary from a
  free-text request (asks 2 clarifying questions — city + walkable/wider — then picks well-
  rated venues per meal type and orders them nearest-neighbour), find dataset venues, and
  **save "custom" places not in the dataset** (unrated, `custom:true`, id `custom-*`).
  Confirming an itinerary offers **"Show the route on Explore"**, which draws a numbered,
  dotted walking route over the map with an **estimated** (haversine × 1.3, 4.8 km/h) time.
  Chats **auto-save to localStorage**, support **new chats, rename, delete, folders, and
  resume**. Keys: `PSTORE='fg_plan_v1'`; planner lives in the `/* PLAN */` JS section.
- **My List** (was "Profile") = Want to Go + Visited; Visited filters by city, type, and the
  verdict you left (Go back / Iffy / Skip). Verdict is set on the venue detail screen.

## Resolved design decisions (2026-07-27)
1. Map pins → **keep score-inside-pin**, add fork/bed type icon badge (done).
2. Rankings cost filter → **multi-select**; rating stays a single floor (done).
3. Real interactive map → **deferred to the live app**. A Google map can't run in the
   Claude Artifact (strict CSP blocks external scripts/tiles/iframes; Google forbids
   caching tiles) and this environment's egress policy also denies map-tile hosts, so
   real map imagery can't even be baked in here. In the live Expo web app the map runs
   in the end-user's browser, so a real Google Map (with an API key) belongs there.
   The artifact keeps the stylized map with real relative pin geography.
   **Done in the live app (2026-12-30):** Explore is a map. Web = MapLibre with OpenFreeMap
   streets (no API key, commercial use allowed, attribution must stay visible) in
   `components/VenueMap.web.tsx`. Native = `react-native-maps` in `components/VenueMap.tsx`,
   not yet run on a device; Android builds will need a Google Maps key.
   `npm install` copies the map's worker file into `mobile/public/`.
4. Plan tab → **prototype uses a simulated (heuristic) planner**; the real, LLM-powered
   version is an **app-build** task (see below). Only `downloads` + `mcp` capabilities are
   available to artifacts — there is **no LLM capability** and no network, so a genuine
   conversational AI, open-world venue search, and real directions cannot run in the artifact.

## Plan tab — what the live app has (2026-12-30)
Plan replaced the Search tab (`/search` redirects to `/plan`). It is the prototype's rule-based
planner: no model, no backend, no keys. Mikhail chose this over the Claude version for now.
- `lib/planner/types.ts` has the `Planner` interface: one async turn, request in, reply out. A
  server-backed planner replaces `rulePlanner` in one line of `lib/planStore.ts`.
- `lib/planner/`: `parse.ts` reads messages, `itinerary.ts` picks stops, `geo.ts` estimates walks.
- `lib/planStore.ts` keeps chats, folders and routes in device storage (`foodgrump-plan`).
- `/explore?plan=<chat id>` draws a confirmed route. Lines and times are straight-line estimates.
- Places the user adds are `custom: true` venues in `localStore` (`custom_places`), with no coordinates.
- Coffee, sweets and drinks are open stops: the guide doesn't rate them, so their position is a guess.

## Plan tab — Claude-powered version (later)
When porting Plan into the live Expo app, make it genuinely Claude-powered:
- **Conversation** = real Claude API (server-side; never ship the key in the client). The
  dataset (`seed.json` / API) is exposed to the model as a **tool**, not stuffed in the prompt.
- **Open-world search** (places NOT in our dataset) = Google Places API; save results as
  custom venues, same `custom:true` shape the prototype already uses.
- **Real routing** = Google Directions API for true turn-by-turn + live walking/transit time,
  replacing the prototype's haversine estimate.
- **Security (explicit user requirement):** harden the Claude integration against prompt
  injection and abuse — treat all venue/place text and user input as untrusted, constrain the
  model with a tight system prompt + allow-listed tools (no free-form code/URL execution),
  validate tool args, rate-limit, and keep API keys server-side only. "Very specific
  parameters to prevent prompt injection and other security risks."

## Next task (partly done)
**Port the prototype design into the real Expo app** so it deploys live:
- Explore → **done** (2026-12-30): a real map, see decision 3 above.
- Rankings → **done** (2026-12-30): sticky header + cuisine/cost/rating filters.
- Plan → **done** (2026-12-30) with the rule-based planner. The Claude-powered one is still open.
- My List → **done** (2026-12-30): Visited = verdicts + places marked visited. The old "saved"
  storage key is kept so earlier saves carry over, and the route is still `/profile`.
  Shared pieces for the next screens: `lib/theme.ts`, `PlaceCard`, `FilterRow`, `SegmentedControl`.
- Real-app files: `mobile/app/(tabs)/*.tsx`, `mobile/app/venue/[id].tsx`,
  `mobile/components/*`, data via `mobile/lib/dataSource.ts` + `localData.ts` + `localStore.ts`.

## How to resume cheaply (token/context tips)
- **Start a NEW session** (empty context is far cheaper than continuing a long one).
- First message: *"Read HANDOFF.md and continue — let's [port to the app / refine the prototype]."*
- Point me at specific files; avoid asking me to re-scan the whole repo.
- The big reference facts are already captured here and in the code — I don't need to re-derive them.

## Branch / deploy notes
- Current work branch: `claude/prototype-refinement-porting-3f569v` (prototype refinement).
- Earlier branch was `claude/fervent-davinci-2Ldwr`. Open a PR to `main`; deploy runs from `main`.
- GitHub Pages base path is set in `mobile/app.json` (`experiments.baseUrl: "/The-Grump-App"`) —
  must match the repo name's casing or the published page goes blank.
