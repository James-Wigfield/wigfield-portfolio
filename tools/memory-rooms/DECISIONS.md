# Memory Rooms: decisions made during the unattended build (2026-11-08)

Each entry: the decision, why, and how to change it. The build prompt
(`src/components/portal/modules/memory-rooms-plan/build-prompt.md`) is the spec;
these are the calls it left open.

## Repo and setup

1. **Branch `feat/memory-rooms` was cut from `feat/memory-rooms-plan` with its uncommitted work** (the plan module, `registry.js`, the prompt dump). `git checkout -b` carries the working tree, so the plan page is still there, uncommitted. *Change:* commit the plan on `feat/memory-rooms-plan` first, or `git stash` it, before committing this branch.
2. **`.dev.vars` got two lines appended**: `MEMORIES_PASSWORD=trip-local` and `MEMORIES_ROW_STORE=local`. Nothing else in it was touched. A new `.dev.vars.example` documents every variable. *Change:* edit `.dev.vars`.
3. **`vite.config.js` gained an opt-in dev proxy**: `API_PROXY=http://127.0.0.1:8788 npx vite` forwards `/api/*` to `wrangler dev`, so the UI can be developed with HMR. Unset = no change to existing behaviour. *Change:* delete the `server:` line.
4. **New packages.** dependencies: `d3-geo`, `topojson-client`, `@sparkjsdev/spark` 2.4.0. devDependencies: `us-atlas`, `world-atlas`, `topojson-server`, `topojson-simplify` (only `build-atlas.mjs` uses them) and `sharp` (already installed through wrangler/miniflare; now explicit because the Node scripts use it).
5. **Routes**: `src/App.jsx` has the four routes the spec lists, all rendering one lazy chunk (`MemoryRoomsApp`) with a `page` prop, so the feature is one import to move. Every in-app URL comes from `src/memory-rooms/routes.js` (`BASE = '/memories'`).

## scene.json v1

6. **`rotY` convention: at 0 an object's front faces south (+z)**; 90 east, 180 north, 270 west (the three.js / Blender sense of rotation about up). The prompt's example had a desk on the north wall at `rotY: 180`, which under this rule faces the wall; the shipped example uses `rotY: 0`. *Why:* one fixed rule makes check-scene, the kit and the scorer agree. *Change:* only by rewriting every kit piece; don't.
7. **Camera `fov` is across the photo's long edge**, plus an optional `aspect` (width / height, default 0.75 portrait) and `roll`. *Why:* phones are held both ways, and "long edge" stays the same number (≈ 69–72° for a main camera) either way. three.js gets the vertical fov from `geometry.verticalFov()`.
8. **Schema additions beyond the prompt** (all optional): `notes`, `hero` view, object `label` / `mount` / `overlaps` / `params` / `accentMaterial` / `photos`, opening `color` / `open`, wall `thickness` / `skirting`, `style.exposure`, light `look` / `size` / `azimuth` / `object` and types `ceiling`, `spot`, `area`, `window`, `frame.y` (upper floors). Materials add stone, marble, velvet, chrome, brass, ceramic, plastic, paper, emissive; ground finishes add concrete, gravel, dirt. *Why:* each one removes a reason to write a bespoke script or to fail the 2 cm checks on purpose (`overlaps` for a chair under a desk, `mount` for wall-hung things).
9. **One validator, hand-written**: `validate.js` interprets exactly the JSON Schema keywords the schema uses and throws on any other keyword, and `scene_io.py` mirrors it line for line. *Why:* Ajv compiles validators with `new Function`, which Cloudflare Workers forbid, and Python needed the same rules without pip installs inside Blender.
10. **Walls are built outside the interior box** (`walls.thickness`, default 0.12 m), so `width`/`depth` are always the inside measurements you'd take with a tape.

## Storage and API

11. **Media row ids are derived from (spot, type, name)** (a v5-style uuid), and `memory_media` has two extra columns, `name` and `content_type`; `memory_spots` has `loc_source` ('gps' | 'pin' | 'typed'). *Why:* re-uploading photo 3 or a new render overwrites the same row instead of piling up duplicates, which makes every upload safely retryable from the outbox.
12. **`POST /spots` is an upsert that only refreshes the capture fields** and never resets `status`, `scene` or `sceneVersion`, so a late retry from a phone can't undo modelling work.
13. **Signed file links**: HMAC-SHA256 over `<r2Key>.<exp>`, `exp` rounded to 6-hour windows (12–18 h validity). *Why:* the URL stays identical within a window, so browsers cache photos and GLBs. The key is `MEMORIES_SIGNING_KEY`, or derived from the passwords when unset (changing a password then expires every link, which is fine).
14. **`MEMORIES_ROW_STORE` is `"supabase"` in `wrangler.jsonc` vars and `"local"` in `.dev.vars`** (which overrides vars in `wrangler dev`). Production therefore fails closed with a clear 503 until the SQL has been run, rather than silently writing JSON rows into R2.
15. **The R2 binding is in `wrangler.jsonc` now**, which means the next `npm run deploy` (of anything) fails until the bucket exists: `npx wrangler r2 bucket create memory-rooms`. It's on the deploy checklist.
16. **Uploads stream straight into R2** when the request has a content length (a 100 MB scan never sits in Worker memory). Limits: photo 15 MB, thumb 2 MB, scan 100 MB, model 40 MB, render/compare 25 MB.
17. **The Supabase row store has not run against the real database** (the SQL wasn't run, per the rules). Both stores pass `tools/memory-rooms/api-check.mjs` (31/31): the local store directly, and the Supabase store against `tools/memory-rooms/pgrest-stub.mjs`, an in-memory PostgREST stand-in that enforces the SQL's checks, foreign key and unique keys; the rows it stored have exactly the SQL's columns. *Do:* after running the SQL, set `MEMORIES_ROW_STORE=supabase` in `.dev.vars` and run `api-check.mjs` once against the real project.

## Map

18. **The atlas also draws Mexico, faintly, north of 24°N**, so the border near San Diego and the Gulf doesn't end in the void. Canada is clipped south of 60.5°N (BC and Alberta's northern border is 60°N). 196 KB, 40% of the source points kept. *Change:* `tools/memory-rooms/build-atlas.mjs`, then re-run it.
19. **Typed places come from an offline gazetteer** of trip places (plus raw `lat, lng`), not a geocoding service. *Why:* works with no signal, no API key, no third-party calls from the phone.

## Render workflow

20. **Wrappers**: `build.mjs` = check-scene → build_room.py → compare (one compare round), `bake.mjs` = bake_export.py. The individual scripts still exist and are what the wrappers call.
21. **`compare.png` has four columns per photo: photo | render | 50/50 overlay | edges** (photo edges red, render edges blue, matching edges dark), and three scores per camera (structure = edge-map correlation, tone, colour). *Why:* misaligned cameras are obvious in the overlay, the self-test's modeller found 2–5 cm offsets only by comparing edges (so that column was added after the run), and the scores show whether a round helped. They're guides, not grades.
22. **check-scene's float rule**: a thing is held up if its base is on the floor, on another object's top under its centre, against a wall/object side (wall-mountable kits or `mount: "wall"`), or its top touches the ceiling. `mount: "free"` opts out. Door swings are a warning, not an error.
23. **Baked textures are display-referred**: the bake goes through AgX (the same view transform as the Cycles stills) before it is saved, so the viewer draws them with no tone mapping and matches the renders.

## Blender pipeline and kit

24. **Every interior piece is real geometry, built in local space inside its size box** (checked to 1 cm by `kit/preview.py`); duvets and curtains run a short cloth simulation and fall back to a procedural drape if it misbehaves. Piece options are in `kit/README.md` (e.g. bunk `ladder`, sofa `seats`/`arms`, shelf `books`). The bed's `accent` is its frame and headboard (a fabric accent gives an upholstered bed).
25. **Walls are mitred at the corners and their cut tops are a flat dark colour**, like an architectural section, so the dollhouse cut reads clearly.
26. **Look: Cycles + AgX "Medium High Contrast", auto exposure per `style.mood`.** One look for every spot. *Change:* `lighting.py` / `common.py`.
27. **The bake captures all lighting (not diffuse only)** so metals keep their colour, and furniture faces within 6 cm of a wall are baked a second time with the walls hidden, so the back of a bookcase against a cut-away wall isn't black.
28. **Up to 4 atlases per room** (2048 px each) when one would fall below ~110 texels/m; materials are `baked_atlas0..3` with `KHR_materials_unlit`; each object is one joined mesh `obj__<id>__mesh`; each wall one `wall_<side>` mesh including its glass and door. Bedroom: 2.1 MB, 1 atlas; diner: 2.1 MB, 4 atlases.
29. **The three-quarter/hero camera picks the corner whose cut-away walls have the fewest tall or wall-hung pieces against them.**
30. **Exterior photo-camera renders get a ground that runs to the horizon** (only in the stills, never baked), so they compare fairly against real photos.
31. **Baking is the slow step** (~2–2.5 min per room at 256 samples; build + 64-sample renders ~10–15 s). Blender bakes can't sample adaptively. *Change:* `bake.mjs --samples 128` halves it at some noise cost.

## Front end

32. **The 3D pages (spot, group) load on demand behind an error boundary**, so the map and capture flow (often on a weak signal) never download three.js and can't be broken by a viewer error. Spark (2.8 MB) loads only when Scan is chosen.
33. **The capture draft is saved to IndexedDB as you go** (stores `draft`, `draftPhotos`), so iOS dropping the tab loses nothing; Save moves it to the outbox (`outbox` + `outboxFiles`) in one transaction. Retries back off 5 s → 5 min; a 401 pauses the queue and shows the gate; files rejected for good (400/413/415) wait for a manual Retry; sent entries are pruned after 24 h, unsent ones never.
34. **A service worker (`public/memories-sw.js`, scope `/memories`, production builds only)** caches the app shell so `/memories/new` opens with no signal once the site has been visited. It never caches `/api/`.
35. **Save is allowed without a location** (the spot shows under "No location"); typed places store the place's rough radius as `locAccuracyM`.
36. **The who-picker appears only on the map and capture pages**; spot and group pages don't need it.
37. **The viewer stays mounted between spots** (one WebGL context per visit); panning is off (orbit + zoom only); arriving at a photo viewpoint shows the photo fully, and you slide towards the model.
38. **Pins and viewpoints are off in Scan mode**, because a Scaniverse scan has its own coordinates. Scans are flipped 180° about x by one constant (`SCAN_CORRECTION`); only Spark's public sample `.spz` has been tested, not a real room scan.
39. **Status reads by shape, not colour** (captured = ring, modelling = half, rendered = filled) on the map and in every status dot, so the palette keeps one accent (terracotta) for selection and emphasis, plus red for errors only. (From the screenshot review.)

## From the self-test

40. **"North" = the wall you face standing in the main doorway.** The capture shot guide's back-left / back-right / front-right / front-left corners are then NW / NE / SE / SW, the order photos 1–4 arrive in. *Why:* the self-test's modeller found "the wall the first photo looks at" ambiguous (a corner photo sees two walls).
41. **check-scene allows a camera standing in a doorway** (up to 0.6 m outside the wall line, within a door or opening's span), as a warning: "wide from the door" photos are taken there.
42. **Skirting takes the first WINDOW's colour (else off-white)**, never a door's. Before, whichever opening was listed first with a colour won, so a painted door made teal skirting.
43. **The self-test truth closes its door** and photo 6 stands just inside it: with the door half open, the camera in the doorway saw only the door leaf.
44. **The self-test is honest about its advantage**: the photos come from the same kit and renderer the modeller uses, so expect larger errors on real phone photos (see the README's worked example).
45. **In dollhouse view only wall-HUNG things hide with their wall** (`mount: "wall"`, or a frame/curtain/tv/sign/shelf flush with the wall and off the floor; curtains even when floor-length). A bookcase or TV unit standing on the floor against a hidden wall stays, because hiding it only reveals the dark floor it shaded in the bake.
46. **Bake fixes after the self-test**: each door gets a `wall_<side>__threshold` that hides with its wall, the band under walls is always the flat section colour, and the furniture-only second bake pass now has 6 px island gaps and no margin bleed, so it no longer paints a tan band along the wall/ceiling line.

## The Mapbox world map (2026-11-18)

47. **Both maps (the `/memories` map and the capture pick map) are Mapbox GL JS globes**, with the SVG atlas kept as the fallback. `map/SpotsMap.jsx` and `map/PickMap.jsx` choose: Mapbox when `VITE_MAPBOX_TOKEN` is set, WebGL 2 works and the browser is online, else the atlas (`AtlasSpotsMap.jsx`, `AtlasPickMap.jsx`). A Mapbox map that fails at runtime (style or token error, no load within 12 s, or 8 s for the pick map, lost GPU, or losing signal mid-capture) swaps to the atlas in place. Overrides: `?map=atlas|mapbox` or localStorage `mr:map`.
48. **One map load per page.** Every `new mapboxgl.Map()` is billed (5,000 a month on the no-card trial). `mapbox/useMapbox.js` makes the map once per mount and nothing else creates one. Spots, clusters, cards, labels and the pin are an SVG overlay redrawn from `map.project()` on every camera move (via `useSyncExternalStore`, so it paints in the same frame). StrictMode's double mount is safe because the module import is async and the first cleanup cancels it. page-check asserts `window.__mrMapLoads === 1` after filters, clusters, cards and zooms.
49. **Clustering stays screen-space (`clusters.js`), not Mapbox's own.** Mapbox clusters are WebGL symbols: they can't use the CSS status glyphs, they have no focus or aria, their members come back from an async query, and they regroup only per integer zoom. `clusters.js` on projected points keeps the markers as real buttons, the "rooms of one building never split" list, the card anchoring and the label avoidance identical on both engines, and it's plenty fast for a trip's few hundred spots. Points on the far side of the globe are dropped by a project → unproject round trip.
50. **The globe opens on the trip.** The home view fits the spots inside the trip area (the old `ON_MAP` box), capped at zoom 6, or the whole trip area (`FIT_EXTENT`) when there are none. Spots elsewhere (Perth) are on the globe too; "n elsewhere" turns the globe to them as well as scrolling the list. The reset button reads "Back to the trip".
51. **Style = the Mapbox tokens in `memory-rooms.css`.** `mapbox/style.js` repaints Mapbox Light layer by layer from `--mr-map-*` (new: `park`, `building`, `road`, `road-major`, `label-strong`, `space`, `glow`), light and dark, with mono uppercase country and state names, no POIs, and quiet subways. Colours go through the browser first because the built CSS minifies `rgba()` to `#rrggbbaa`, which Mapbox can't parse. Candidate B, Mapbox Standard tinted through its config, is behind `?mapstyle=standard`; `tools/memory-rooms/dev/map-style-shots.mjs` renders both side by side.
52. **The trip's place labels (`PlaceLabels.jsx`, shared by both engines) show between "about 28° of longitude in view" and zoom 7.5**; below 7.5 the base map's town labels stay hidden, so the two never double up. The pick map shows the base map's labels at every zoom, since that's where you find your street.
53. **On the pick map a tap also zooms in four levels around the pin, up to zoom 15.** The atlas stopped at town level, so one zoom-in on the first pin was enough; a street-level map needs tap, tap, tap. Dragging the pin never moves the map. A GPS fix flies to zoom 16, and a typed place to its radius.
54. **`mapbox-gl` is pinned to 3.34.2** (15 days old at install; 3.35.0 was 5 days old) and is imported dynamically together with its CSS, so it's a separate 524 KB gzipped chunk that only the `/memories` maps fetch.

## Rendered spots on the map: markers, then live 3D (2026-11-18)

Brief: `Documents/memory-rooms/prompt-dumping/map-3d-renders.md`. Phase 1 (markers) was shown before phase 2 (3D) started; James said go on the three calls flagged then (55 engine, 59 map.glb, 61 tilt).

55. **A rendered spot stands on the map as its hero cut-out**, not a status dot: `render/marker` (`renders/marker.png`, the hero trimmed to its content and shrunk to fit 240 px, a 12–24 KB palette PNG instead of a 4.5 MB hero). The image's bottom centre sits on the location over a soft contact shadow (an SVG radial gradient, `--mr-marker-shadow`); a ring on the ground marks the selected or focused one. Long edge 44 → 124 px between zoom 3 and 13 (36 → 100 on a phone): a diorama with a screen size, since true scale is invisible. *Why PNG, not WebP:* `push.mjs` already uploads every `renders/*.png` as a render row, so it needed no API change. *Why feathered edges:* the Mazda hero is full-bleed (the camera cropped its ground plate), which made a hard rectangle. A spot without a marker shrinks its hero in the browser, once per page session, one hero at a time (`map/markerImages.js`); the atlas draws the same markers.
56. **Clusters keep the numbered disc and fan up to 3 of their rendered spots' markers behind it** (70 % of the marker size, ±15°). *Why:* it says "there's a finished room in here" before you zoom, without changing what the disc does; it's decoration, so the number stays the button.
57. **Painter's order, and dots on top.** Markers (and 3D models) are drawn top of screen first, so the lower one is in front; plain status dots and clusters are a layer above them, so a captured spot is never hidden behind a marker. The overlay is above the map canvas, so a marker that a 3D model stands in front of would cover the model: that marker shows as its dot instead.
58. **Phase 2 engine: one three.js custom layer in Mapbox's own WebGL context** (`map/mapbox/models3d.js`, a lazy 12 KB chunk + the shared three chunk), not Mapbox's native `model` layer. The native layer can't hide the walls facing the camera as the map turns (no per-node visibility), so no dollhouse; it lights models (the bake is the light); it's true scale in metres; it keeps the full 2048 px atlases; and its GLB url would be a signed link that expires in the style. The custom layer reuses `viewer/bakedMaterials.js`, `dollhouse.js` and `dispose.js` as they are.
59. **Fixed screen size by giving each diorama its own camera and square**: a perspective camera (the hero's 34° fov) fitted to the model's bounding sphere, drawn into a viewport + scissor square positioned so the footprint centre lands exactly on `map.project(location)`; depth is cleared inside that square only. *Why:* placement through `map.project()` means the globe → mercator transition needs no special case (custom layers get globe matrices below zoom ~6; at 15+ it's mercator anyway), and models never meet the map's depth. Squares are drawn top of screen first.
60. **North up shows the hero's side.** The room is turned so that, with the map facing north, its diorama is seen from the hero render's corner (`scene/heroView.js`, a port of `build_room.py` `choose_interior_corner` / `choose_exterior_azimuth` + `lighting.py`'s sun; it matches Blender on all 7 local spots, azimuth and elevation, including 3 with `scene.hero`), and at the map's rest tilt (52°) it shows the hero's elevation. So marker → model keeps the same view. It turns with the bearing and tilts with the pitch (view elevation = hero + 52° − pitch, kept within 22–72°). This turn is a display choice: a room's north is the wall you face from its doorway (40), no bearing is stored, and nothing presents it as the real orientation.
61. **`model/map` = `map.glb` (a contract change, CONTRACTS.md §2 + §4)**: room.glb with textures shrunk to 512 px WebP and the geometry quantised + meshopt-compressed (glTF-Transform `meshopt()`), node and material names checked unchanged. *Why not just shrink textures in the browser:* the GLBs here are mostly GEOMETRY (0.7–2.9 MB vs 0.3–1.1 MB of WebP), so a phone would still download 1–4 MB per room; map.glb is 300 KB–1 MB (≈ 3.5×; gzip would halve it again, not done). The Worker's model `:n` is now `room` (any other name, as before) or `map`; the viewer asks for `room` by name (`lib/spots.js roomModelOf`), since `map` sorts first. A spot without map.glb loads room.glb and its atlases are shrunk to 512 px on a canvas before they reach the GPU. New devDependencies (pinned, > 2 weeks old): `@gltf-transform/core|extensions|functions` 4.5.1, `meshoptimizer` 1.3.0; an npm `overrides` entry makes glTF-Transform's `ndarray-pixels` use the project's sharp 0.34.5 (its own 0.35.5 loaded a second libvips into the same process and every sharp call failed with "colourspace: parameter space not set").
62. **When and how many**: models appear at zoom 15 and go below 14.6 (no flicker at 15); only spots standing alone (not in a cluster), on screen with a half-diorama margin, nearest the centre first, at most 3 on a phone and 6 wide; loaded one at a time, nearest first; anything that leaves the list is disposed at once (geometries, materials, textures, ImageBitmaps). The layer outlives an empty list (nothing is drawn) and goes with the map. A load or draw failure puts that spot (or, for a draw error, every spot) back to its marker for the page's life.
63. **Tilt and rotation**: the map stays flat and north up below the threshold. Past it, rotation and tilt unlock (up to 60°; right-drag does both, two fingers on a phone) and a flat map eases to 52°; zooming back out eases it flat and north up and locks both again. Nothing is changed mid-gesture (it waits for `moveend`). A compass button ("Turn north up") shows while the map is turned. "Back to the trip" flies flat and north up. The overlay maths was already `map.project()` / `unproject()`, which handle pitch and bearing.
64. **The spots map's Mapbox canvas has MSAA on** (`antialias: true`, a constructor option, not another load); the pick map stays off. The dioramas share that canvas and were visibly jagged without it.
65. **Markers, 3D models and fanned clusters let the pointer through** (`data-pass`, `pointer-events: none`): a 100–270 px button swallowed every drag that started on it, which on a phone is most of the map. A click or tap on them is found from Mapbox's own `click` event (it only fires when the pointer didn't drag) by hit-testing the same boxes, top layer and lowest on screen first; hover sets the pointer cursor and the marker lift. The keyboard and screen readers still use the overlay buttons (role, focus, aria, `data-mr` hooks unchanged); a 3D model's selection/focus ring is drawn on the ground in 3D. Small dots and cluster discs keep their own hit circles, as before.
66. **Live spots haven't been backfilled, and the order matters: deploy first.** `backfill-map-assets.mjs` makes `render/marker` and `model/map` from the stored hero / room.glb and refuses any non-local Worker without `--live`. A Worker from before this change stores every model name as room.glb, so `map.glb` sent to it would overwrite the real room (which the viewer can't decode: no meshopt decoder there): the Worker's ping now lists `models: ["room", "map"]`, and `push.mjs` and the backfill skip / refuse `map.glb` without it. Once deployed and backfilled, the 4 live rendered spots get small markers and map.glb; until then they fall back to the hero shrunk in the browser and room.glb (heavier, same look).

## Editing a spot after capture (2026-11-18)

67. **Editing is its own page, `/memories/:id/edit`** (`pages/EditPage.jsx` + `pages/edit/`), reached from an "Edit" link on the spot page's panel, not a sheet over it: the phone's back button works, and the spot page's 3D viewer never runs alongside a map. Editable: name, note, the place (pin / GPS / typed place / coordinates, and the place name), the captured day (the time of day stays, in the phone's time zone, as the spot page shows it) and who saved it; kind and size only while the spot has no scene (after that they show as fixed, with one line saying the 3D room was built from them). Photos, status, scene and frameGroup belong to the render pipeline and aren't editable. No delete UI (the API's soft delete stays script-only).
68. **One location picker for capture and edit** (`capture/LocationPicker.jsx`). StepLocation is now its title plus the picker, with the same DOM, so capture's page-check walk passes untouched. The picker takes `{ loc, onChange(prev => next) }`: an updater, because a GPS fix lands seconds later and must label itself from the location as it is then. The edit page also passes `anchor` (where the spot was saved). The spot's saved place name then stays while the pin moves a little, and switches to the nearest gazetteer place once the pin is more than 25 km from the anchor, unless it was retyped in this edit. A line says so ("More than 25 km from San Diego, CA, so the place now reads Perth, WA"). With no gazetteer place within 60 km, the name is cleared rather than left wrong, and the line says that too. Capture never sets those fields, so it labels exactly as before.
69. **The picker's map mounts only on "Change location"**, never with the page: a title fix costs 0 Mapbox loads, a location fix 1. Once open it stays open (reopening would be a second load). It opens on the saved location at street zoom (16).
70. **A POST for an existing spot id now changes nothing** (CONTRACTS §3, was "refresh the capture fields"). *Why:* the outbox re-POSTs a capture whenever its first POST's answer was lost (or a media PUT 404s). Before, a late retry — e.g. phone A's capture landing hours later, after Justin fixed the place on phone B — would have put the capture-time values back over the edit. The outbox entry is frozen, so a legitimate retry always carried identical values anyway. `seed-dev.mjs` now PATCHes the demo values after its POST, so re-seeding still resets them.
71. **PATCH learned `locSource`, `capturedAt` (ISO 8601 with a zone and a real calendar day; `Date.parse` alone accepts "1") and `createdBy`.** lat/lng go through the same `latLng()` check as the POST (both numbers in range, or both null; a PATCH must send both), it refuses a kind change while the spot has a scene, and every `details` entry starts with its field name so the form puts it next to that field. Still no new columns: `loc_source`, `captured_at` and `created_by` already existed.
72. **Two phones: `ifUpdatedAt`.** The edit form sends the spot's `updatedAt` from when it opened; if the spot changed since, the Worker answers 409 and saves nothing. The PATCH response re-reads the row, so its `updatedAt` is the Supabase trigger's value and works as the next `ifUpdatedAt`. On a 409 the page fetches the spot. If only the render side moved (status, scene, photos), it rebases and saves once more by itself. If the details moved, it says "Justin changed this spot while you were editing" and offers Reload, which brings their changes in under the fields you changed. The name is inferred as the other person from this phone's who-picker: no column records who edited, so a script's change would be attributed to the other person (but scripts only touch the render side, which never shows the line). Scripts send no `ifUpdatedAt`, so they're unaffected. The check is read-then-write, not atomic: two saves in the same ~100 ms could both pass (accepted for two people).
73. **Edits never go through the outbox.** Offline, Save is disabled with one line saying why. What's typed is kept per spot in sessionStorage (`mr:edit:<id>`, with the spot as the form opened, so the page reopens offline from it) until it's saved or discarded. Queueing edits would mean replaying them against a spot that may have changed since: the conflicts aren't worth it for a fix that can wait for signal.
74. **Leaving with unsaved changes asks first on the page's Back (an inline "Leave without saving?", no dialog) and on reload/close (beforeunload).** The phone's back gesture and the header links can't be intercepted with a non-data router (no `useBlocker` with `<BrowserRouter>`), but the draft survives them: coming back says "Picked up where you left off". After a save the page goes back through history when it came from the spot page (so back from the spot page still reaches the map), and the spot page shows "Saved. The changes are live." once (`lib/flash.js`, in memory).
75. **No edit history.** The old location is gone once a new one is saved. Keeping the original capture location (a `capture_loc` column) would protect a GPS fix from a careless drag, but the edit page shows the saved location until Save, and "Put the saved location back" undoes a move before saving. *Change:* a nullable jsonb column + a CONTRACTS change, written once on the first location edit.
76. **The Mapbox pick map's overlay `<svg>` is `touch-action: none`** (`.mr-pickmap .mr-mapoverlay`). Chrome ignores `touch-action` on an SVG `<g>`, so on a phone a finger dragging the pin scrolled the page instead (pointercancel after two moves) whenever the step scrolled. That was true in capture as well (it only showed now: page-check had only tapped). The overlay is `pointer-events: none` apart from the pin, so the map's own gestures are untouched. The atlas pick map was already fine (its `<svg>` root had it).

## The overnight build: AR, the trip flyover, walking in together (2026-11-18 → 19)

Made without James (overnight brief `Documents/memory-rooms/prompt-dumping/overnight-ar-flyover-walk.md`), so every call below is also in that night's report.

### "See it in your space" (AR)

77. **One entry, three paths, by what the device can do** (`ar/ArEntry.jsx`, its own lazy chunk; `ar/support.js`). iPhone / iPad → AR Quick Look (detected as Apple documents it, an `<a>` whose `relList` supports `ar`, with the UA as the fallback for in-app browsers and the headless check); Android Chrome → WebXR `immersive-ar` (`navigator.xr.isSessionSupported`); a desktop → a QR code; a phone with neither → one line. It shows on every spot whose stage is a baked GLB, under "Walk in".
78. **The iPhone file is made in the browser, not by the pipeline** (`ar/usdz.js`): three's `USDZExporter` over a clone of the room the viewer already loaded (shared geometry and images, nothing re-downloaded). Each surface goes out as a `MeshStandardMaterial` with a **black base colour, roughness 1, metallic 0 and the bake as its emissive texture**: Quick Look lights every material, but adds emission after its lighting, so the baked look shows instead of being relit. Atlases go out as JPEG (bakes have no alpha), capped at 1024 px (tabletop) / 2048 px (life). Tabletop = 1:20 without the `ceiling` nodes (a static dollhouse: Quick Look can't hide walls as you walk round); life = 1:1 with everything. Geometry below y = 0 (a floor slab's underside, the diner's 0.4 m ground skirt) is clamped to 0 in a copy, because Quick Look rests the model's lowest point on the surface. Cached per spot + GLB (`r2Key|bytes|createdAt`) + `sceneVersion`, in memory and in Cache Storage (`mr-usdz-v1`). *Why not the bake-time `model/usdz` fallback:* the browser files pass `usdchecker --arkit` on all 8 local rooms, need no backfill of the live spots and no Worker change. *Size:* 4.5–11.5 MB; the exporter writes geometry as text (the warehouse's tabletop is the biggest), but the file is made on the phone from what it already holds, so nothing extra is downloaded.
79. **WebXR runs inside the existing viewer** (`ar/xr.js`, `RoomViewer.enterXR/exitXR`): the same renderer, room and baked materials; the viewer stops its own frames while the session's loop draws. A reticle follows a hit test from the screen centre; a tap places the room (floor on the surface, turned so you face the side the spot page opens on); then one finger drags (a transient-input hit test), two fingers pinch (1:100–1:1) and twist (DOM overlay touches). Tabletop runs `dollhouse.js` every frame from the phone's position; life size shows everything while you stand inside the footprint and opens the walls facing you from outside it. The loop is set before `setSession` and only runs on XR frames, after setup (set after, three also ran it from the window's rAF). `xr.js` is fetched as soon as the panel opens, so `requestSession` still runs inside the tap's user activation on a slow line; a setup that fails part-way ends the session and puts the viewer back.
80. **The desktop QR code** (`ar/qr.js`, `qrcode-generator` 2.0.4 pinned, lazy) opens `/memories/<id>?ar=1`, which opens the panel on the phone. Always dark on light (`--mr-qr-ink` / `--mr-qr-paper`, both themes) with the 4-module quiet zone the QR spec asks for, since the page around it can be dark.
81. **`usdchecker --arkit` = `tools/memory-rooms/usdchecker.py`**: the `usd-core` wheel ships no command-line tools and 26.x dropped the compliance checker, so it runs `UsdUtils.ComplianceChecker(arkit=True)` on usd-core **25.8**, and fetches the usdShaders resources (`shaderDefs.usda` + 4 glslfx, public) the wheel leaves out, without which the shader rule crashes.

### "Play the trip" (the flyover)

82. **A state machine plus one camera driver per map** (`map/flyover/useFlyover.js`; `mapbox/useFlyoverMapbox.js`; `flyover/useFlyoverAtlas.js`). The route is a GeoJSON line source + layer (`mr-route`) on the page's ONE map, under the 3D layer: `__mrMapLoads` stays 1. Great-circle arcs (`flyover/plan.js`), drawn as the camera flies.
83. **Stops = spots with a location, oldest capture first** (ties: created, then id), through the page's filters. The brief said "who / kind"; the page's filters are who and **status** (there's no kind filter), so those apply and none was added.
84. **The camera**: rendered stops dive to zoom 16.2 at 55° (past MODEL_ZOOM, so the existing 3D layer stands the diorama up, within its cap, and disposes it on the way out) and orbit 36° over the 4 s linger; captured-only stops stop flat at zoom 12.5 with their first photo in the caption. Hops over 1,500 km pull out to zoom 1.6 on the way (`flyTo` `minZoom`): WA → the USA crosses the globe. 3.2 s a flight (6.5 s long), halved at 2×. It ends on the whole route, flat, the short way round in longitude (so it can cross the antimeridian). *When it can't:* stops more than ~150° of longitude apart can't share one view of a globe (Perth and New York are nearly antipodal: one is always past the horizon; a flat Natural Earth end view was tried and only drew half the world on this map), so the end view fits the main region, the largest group of stops split at 60° gaps, and the route runs over the horizon to the rest.
85. **While it runs, the flyover owns the camera**: the tilt rule (`useTilt`) and the follow-the-trip view are held, a drag or pinch pauses it, and exit puts back centre, zoom, bearing, pitch, padding, the tilt limit and the selected card, and removes the route. On a phone the map takes the whole screen for it (the list comes back on exit) so the bar sits under the thumb; the caption and bar keep 26 px clear of the Mapbox logo and attribution (their terms).
86. **Reduced motion: cuts, not flights** (a 220 ms fade to the page colour, a jump, a fade back; no orbit). **The atlas** gets the simpler version: pan/zoom to each stop (k = 6), the route as an SVG path clipped to what the atlas draws; a stop off the atlas (Perth) shows its caption over the trip. `?play=1` starts it at load (it waits for the spots) and drops itself from the URL on exit.

### Walk in together

87. **`/memories/:id/walk`, its own lazy chunk** (`pages/WalkPage.jsx`, `walk/`), from a "Walk in" button on every spot with a GLB, which also shows who's in the room now (the DO's presence, asked every 15 s while visible). You're the person picked at the gate. One WebGL context (the page has no viewer), the full room.glb, everything disposed on leave.
88. **Characters: PixelLab, two generic travellers** (blue and orange jackets; no likenesses), standard mode, 8 directions at 64 px. Walk in 5 directions (the other 3 mirrored), idle = the 8 rotations, wave / sit / jump facing the camera only (emotes face the viewer). A's jump frame 1 was drawn from the back and is dropped. 17 of the 19 daily generations, nothing bought. `tools/memory-rooms/build-characters.mjs` packs an export into one sheet + layout (feet on one row per animation); `walk/characters.js` is the one file to change to swap a character.
89. **Where you can walk comes from the GLB** (`walk/grid.js`): every triangle with any part 0.15–1.7 m above the floor blocks the 5 cm cells under it (the band is clipped out, its outline traced so a thin wall blocks, its inside filled so a table top does); cells within 0.2 m of a blocked one are out; only the region reachable from the start (the first photo camera, else the centre) counts, so an octagon's corners stay walled off. Interiors are cut to the shell's box, exteriors to the `ground` plate. 20–65 ms on all 8 local rooms. Moving slides (axis-separated substeps); tap-to-walk is A* (8 neighbours, no corner cutting) straightened by line of sight.
90. **The view never gets blocked**: third person behind and above (3.6 m; wheel / pinch 1.3–9 m), the walls between camera and you fade (`dollhouse.js` with you as the centre) and the ceiling hides; furniture between camera and you hides too (a segment against each object's box: the shed's loft). The camera swings in behind you as you walk unless you looked round in the last 1.6 s. *Keys:* WASD (A/D step sideways), ↑/↓ walk, **←/→ turn** (so the keyboard alone can look round), Shift runs, E sits / stands / looks, 1–3 emotes, V first person, a click locks the pointer.
91. **Photo marks**: a ring where each scene camera stood (or the nearest walkable spot, for a camera held over furniture). Stand still on one for 0.35 s and the view flies to that exact camera and the real photo fades in over a letterboxed view, as in the spot viewer (re-implemented, not imported: the viewer is a different class); moving brings you back. The mark you start on waits until you've stepped off it.
92. **Seats**: chair, stool, armchair, sofa, bed and bunk objects within 1 m. You sit just in front of the seat (the sprite's seated pose over its edge; PixelLab drew no chair). Moving or E stands you up; the Sit emote takes the nearest seat or the floor.
93. **Multiplayer = a new Durable Object, `MemoryWalkRoom`** (migration v3; `workers/memory-walk.js`), one per spot, hibernating WebSockets. Not ArcadeRoom (public vs the password). A bearer-checked `POST /spots/:id/walk` mints an HMAC ticket (120 s, the file-signing key) for `GET /walk/ws?t=…` (401 without, 403 bad, 426 not an upgrade). It relays state / emote / chat and stores nothing: the sockets and their attachments are the presence (the last position goes into the attachment at most once a second, for hibernation). **You're announced with your first position, never before** (a join with the DO's placeholder drew newcomers in the room's corner for ~200 ms, then they glided through the wall); until then you count for the spot page's presence but nobody draws you, and a socket that never placed anyone leaves no "left" line. Pings get a WebSocket auto-response (the room isn't woken) and an alarm every 60 s closes sockets quiet for 75 s, so a phone that vanished mid-walk doesn't stay "in this room". Limits: 24 states/s per socket, 6 chats per 10 s, 80 characters, control characters stripped; a move faster than 7 m/s (over at most 1 s since the last state, so standing still earns no long jump) + 1.2 m slack is clamped and the sender gets `correct`. A ticket can be reused within its 120 s, and the first position after a (re)connect is taken as given (anywhere within 500 m): both accepted for two people behind one password. *Found on the way:* the page sent its position before the room had loaded (0, 0, 0), so the server clamped the real spawn as a teleport and put the walker inside furniture; the game now sends nothing until it's ready, and a correction snaps to the nearest walkable cell.
94. **The client** (`walk/net.js`) takes a new ticket for every connection, retries 1 → 15 s, and offline keeps you walking alone with one line. Others are drawn 100 ms behind, interpolated, snapping on a jump over 2 m; ~12 Hz while moving, nothing while still.
95. **New tokens** (light + dark): `--mr-map-route`, `--mr-qr-ink` / `--mr-qr-paper`, `--mr-ar-ink` / `--mr-ar-shade` (over a camera feed, same in both themes), `--mr-person-james` / `--mr-person-justin` (name tags, matching the jackets).
96. **`tools/memory-rooms/dev/seed-real-rooms.mjs`** copies the real rendered rooms in `memory-rooms-work/` into a LOCAL Worker as "(local copy)" spots (refuses anything else), so the walk, AR and map checks run on the octagon, the gable roof and the car.

## Next level: whole buildings + the "Recall" look (2026-11-21, unattended)

Brief: `Documents/temp/prompt-dumping/memory-rooms-next-level.md`; spec: the vault's `2026-11-21-memory-rooms-next-level-plan`. Built unattended; each phase committed on `main` when green.

### Phase 0 · contracts

97. **scene.json v2 lives in the same schema file** (`version: 1 | 2`). A v1 scene may not use any v2 key (`shellV1Rules`: no `outline`, `building`, `room`, ceiling `shape`, opening `edge`), so v1 means exactly what it meant. Every existing scene (2 examples + 6 work folders) still validates in JS and Python, and check-scene prints byte-identical output for all of them (a flat box goes down the original code path). *Change:* `src/memory-rooms/scene/scene.schema.json`.
98. **A polygon outline is the walls' inner faces and its bounding box must start at [0, 0]** (an error that says what to subtract), so every consumer that thinks in `[0..width] × [0..depth]` can work on the bounding box once it reads the normalised shell (`sceneBounds` does from Phase 0; the viewer, hero view, walk and AR move over in Phase 3: until then don't push a v2 scene to a deployed Worker). Either winding is accepted; `resolveShell` normalises it. Edges are named by index (`edge: i`, GLB `wall__e<i>`). *Change:* `shellChecks` in `scene/validate.js` + `scene_io._shell_checks`.
99. **One ceiling function, `ceilingAt(shell, x, z)`, over the outline's bounding box**: gable (ridge `axis` + `ridgeAt`, per-side `eaves` because the Lunch Room's are 3.46 / 3.40 m), pyramid (ray scale from `apex`, so a star-shaped room works, not just convex), skillion (`low` side). Wall tops follow it, so a gable's end walls rise to the ridge with no bespoke trimming. *Change:* `scene/shell.js` (+ Python `scene_io.ceiling_at`, kept equal by check-contracts).
100. **The room frame of a building's room = `room.origin` when set, else its wall-CENTRELINE bounding box**, not its inner faces. Thickening or thinning a wall doesn't move the furniture (the floor starts at half a thickness), and the fixed `origin` (which `sketchToBuilding` sets to every sketched room's corner) means re-tracing the walls can't move it either. *Change:* `roomFrame` in `building/geometry.js` + `building_io.room_frame`.
101. **building.json ids are `[a-z0-9-]`, no underscores**, so `__` splits GLB names (`wall__g-n1__window0`) unambiguously. Wall ids are unique across the building (openings name a wall without its level); node ids per level.
102. **Wall-graph rules are errors, not warnings**: two walls on one node pair, collinear overlaps, crossings without a node, a node on another wall's middle, exterior walls that don't close into loops. "Shared walls exist once" only holds on a clean graph; the sketch converter and the tracing step both produce one, and a hand edit that breaks it says exactly which wall to split.
103. **Stairs are straight flights in v1** (`start` = the middle of the bottom step's front edge, `dir`, `width`, `length`, `steps`), and the upper floor's hole over a flight is automatic: no "void" room to keep in sync. L and U stairs can be two flights and a landing room later. *Change:* `stair` in `building.schema.json`.
104. **The roof follows the exterior outline split into rectangles, or explicit `parts`** (each with its own type and, for a single-storey wing, its own `level`). The parts merge where they meet (Phase 4), which gives valleys on an L-shaped house without a straight-skeleton solver. The example house uses a hip main roof + a skillion garage.
105. **GLB walls: v1 keeps `wall_<side>`; v2 scenes and buildings use `wall__<id>`** with the outward normal in glTF extras (`mrWall.normal`; buildings: the left normal looking a → b plus the rooms on each side). The viewer hides walls by normal; the legacy names map to normals. `export_extras` goes on in the bake (Phase 3).
106. **Building media**: level models are `level-<levelId>` (stable when a level is added, unlike an index); `exterior.glb` = roof + site only, because the facades are the outer faces of the level GLBs' walls, lit in the same per-level solve (sky + sun included). Each room spot also gets its own `room.glb`, a slice of its level's bake moved into its room frame, so the spot page, walk and AR need no building code. *Change:* CONTRACTS.md 6.4.
107. **The phone's sketch is its own small JSON on the building row (`sketch`), separate from building.json (`plan`)**: levels + rooms, each optionally drawn (`rect`) and/or marked on a floor-plan photo (`mark`). It is the room checklist. `sketchToBuilding` turns the drawn rooms into a first, valid building.json (split walls, exterior = a room on one side only) and room ids carry over, so spots captured on the trip land in the right rooms after tracing. No Python mirror: only the phone and the Worker write it.
108. **Spots gain `buildingId` + `roomId` without a foreign key.** A spot must never fail to save because its building's row isn't there yet (the outbox sends the building first, but a stuck building must not strand its rooms). `frameGroup` stays as the legacy way to assemble a house.
109. **`tools/memory-rooms/check-contracts.mjs`** runs the JS and Python sides over every example and work scene, 33 broken mutations (both must fail at the same paths, including the expected one) and the geometry (normalised shells, ceilings on a grid, room frames, exterior loops, stairs, lng/lat) to 1e-6, plus the sketch converter. 178 checks.
110. **Two independent reviews of the contracts (2026-11-21), and what they changed.** Nothing broke v1 (both diffed the old and new validators over every scene, 18,000 fuzzed copies and 4,000 mutated v1 scenes). Fixed: a strip overlap between two rooms (every corner on the other's sides) passed; near-parallel walls of two thicknesses threw an inset corner 20 m away (now treated as parallel past 10× the offset); a room side that skipped a junction node silently became an open side (now an error); an object straddling an L's inside corner passed check-scene; a broken building crashed check-scene; push couldn't find a room's building.json; sketches with corner-only contact or 1 cm slivers made invalid buildings (now refused). Python mirrored `round()` (banker's) where JS uses `Math.round`, `re.search`'s `$` accepted a trailing newline, and `true == 1` let `version: true` through: all fixed. Every case is now a check-contracts test (226 checks).
111. **Openings must clear the walls they meet** (offset ≥ half the thickest other wall at node a, and the same at b), so no door starts inside the wall it tees into. *Why:* the room's inner face starts there; a door at offset 0 cut 12.5 cm into the exterior wall.
112. **Levels must stack**: a floor's structure (`elevation − slab`) may not cut into the level below. Exterior walls run up to the next floor, so a gap between the lower ceiling and the upper slab is just the floor void, never a hole in the facade.
113. **`rooms[].origin` pins a room frame**; `sketchToBuilding` sets it to each sketched room's corner. *Why:* the room frame used to follow the wall-centreline bounding box, so re-tracing a wall on a room's north or west side would have shifted every object, camera and pin in its scene.json.

### Phase 1 · the "Recall" design pass

114. **Recall = the small map model (model/map) sampled into 16–42k points** (by screen size), coloured from its baked atlas, culled to the surfaces the opening view sees (no far-wall backs, no near walls or ceiling), condensing on the GPU from one uniform while room.glb loads. The room never fades up before 1.75 s and fades over 0.7 s under the dissolving points; `data-state="ready"` waits for the end, so every check sees a settled room. A spot with no map model recalls itself from its own room.glb (the effect still plays; it just doesn't hide any loading); a cached room waits up to 1.2 s for its cloud. Reduced motion: no cloud, the poster crossfades. *Change:* `viewer/recall.js` (CONDENSE_MS, MIN_RECALL_MS, sizes), `startRecall` in `RoomViewer.js`.
115. **The title block is page chrome fed by a `'view'` event** (metres per pixel at the orbit target, north's screen angle), written straight into the DOM, so a frame never re-renders React. It shows name (desktop), sheet `MR-###`, place, date, a scale bar choosing a round length near 56 px (40 px and "1 m" on a phone) and a drafting north arrow. On a phone it sits in the framing's bottom band, so the room is framed above it.
116. **Sheet numbers are capture order, oldest first, over every spot** (`lib/trip.js`), the same on the map's index (`No. 004`) and the spot's title block (`MR-004`). A new capture never renumbers older ones; deleting a spot or moving its capture date does. A spot page opened directly fetches the list once to number itself.
117. **A spot's trip day is the date where it was captured**: its UTC time shifted by a zone estimated from its longitude (15° an hour; no daylight saving in Dec–Jan), so every phone puts it on the same day (the review caught Perth and Chicago disagreeing). It can be an hour off near some zone borders (Alberta reads as Pacific). *Change:* store the phone's UTC offset at capture if that ever matters (`spotDate` in `lib/trip.js`).
118. **The drafting ground is a shader grid** (25 cm lines and 1 m lines under a room, 1 m / 5 m under big sites) fading with distance, plus a contact shadow that is always dark (ink on paper, black in the darkroom: one colour for both looked like a glow). Pendants and anything ceiling-mounted leave with the ceiling in dollhouse view (they floated).
119. **Pins are numbered callouts at the stage margins** with a diagonal hairline leader; the words show (up to three lines) on a wide stage and the open note only carries what the callout can't (the photo link; on a phone, the words). Layout runs every frame with side hysteresis and keeps clear of the title block.
120. **Photo frustums are thin ink (no orange)**; a hovered one grows 2.6× and shows its photo, turned to read the right way from where it was taken.
121. **Instrument Serif only for titles and the note** (wordmark, page titles, card and index titles, the pull-quote). Small mono labels moved to `--mr-ink-3` #67635c (light) / #938b80 (dark) for 4.5:1.
122. **Darkroom dark mode** (deep warm ink, safelight accent #e8653f, the active tab underlined in it) and **night spots open on the darkroom stage even in light mode** (`scene.style.mood === "night"`; evening stays light).
123. **The map's list is an index**: `No. 004`, the room's cut-out standing on the paper (render/marker, else the hero trimmed in the browser like the map's markers, else a small photo print), serif title on up to two lines, place · day. A row under the mouse marks its spot on the map (its marker lifts, a dot gets an accent ring, its cluster an accent rim). Clusters became ringed counts on the paper, not filled discs (the no-filled-pills rule).
124. **The day strip** sits under the filters (31 columns, a taller ink stroke per spot captured that day): tap a day to filter the map and list, drag to scrub, arrows step, Escape or "All days" clears. Spots from outside the trip never appear on it.
125. **View transitions are started by hand** (`lib/transition.js`): the app's `<BrowserRouter>` ignores React Router's `viewTransition` option (it needs a data router). Map → spot morphs the card's cut-out into the stage; Walk in dives the camera into the room (cancel-proof, with a timer backstop), then crossfades. Reduced motion keeps only the crossfade.
126. **Phone: the spot panel is a bottom sheet** that peeks (kind · status · Edit, the title, Walk in) under a full-width stage that ends where the peek starts (measured), and opens to 64% over it. The header loses its rule, keeps the wordmark, a 44 px "+" (named) and who's holding the phone as a dot and initial. ar-check opens the sheet to reach "See it in your space" and folds it before its drags.
127. **capture-check now runs on `?map=atlas`**, the pick map it was written for (2026-11-08): three of its checks (pick-map zoom, Mapbox's own attribution controls as tap targets) had been failing since the Mapbox pick map arrived on 11-18, before this session. page-check covers the Mapbox pick map.
128. **New check: `recall-check.mjs`** (no Mapbox loads): the recall's phases and the ready state, reduced motion, the title block's live scale and north, callouts and leaders, the panel's serif and pull-quote, the phone sheet, the index numbers, the day strip, the row hover, view transitions on Open and Walk in, no sideways scroll; 1440 and 390, light and dark. `dev/recall-shots.mjs` shoots every page for design review.

### Phase 2: capturing a whole place (2026-11-21)

129. **A whole place is a third kind on the capture's first step** ("A whole place"), which hands over to its own short capture at `/memories/new/place`: Place (name, optional note) → Location → Floor plan (optional photo of a listing / fire-escape plan) → Outside (optional, a 6-shot walk round) → Save. Its rooms are captured afterwards, one normal capture each, so a room's shot guide, photo count and note are exactly a spot's.
130. **The building row exists before anything is traced**: `POST /buildings` (create once by client uuid) carries the phone's `sketch` (rooms on a checklist, optionally drawn); the traced building.json goes in `plan` later. Spots gain `buildingId` + `roomId` with no foreign key, so a room can upload before its place.
131. **`supabase/memory_buildings.sql` is written, not run.** Until James runs it, the Worker must keep working on the live database: spot rows only send `building_id` / `room_id` when a spot has them, and the building routes fail cleanly there. api-check proves both on a PostgREST stub (`--no-buildings` = no tables, no columns: plain spots still save).
132. **Offline first, the same outbox**: two new kinds, `building` (the row + its photos, uploaded oldest first like a spot) and `building-patch` (one waiting PATCH per place, `patch:<id>`, a newer sketch merging into it and keeping its place in the queue after the create). A 404 on a patch is transient (its place is not up yet), so it waits.
133. **Places live on the phone too** (IndexedDB store `places`, database version 2: adding a store keeps every existing one, so phones with drafts and outbox entries upgrade untouched). The place page and the sketch work from the phone alone (see 140 for which sketch wins).
134. **The room checklist**: each sketch room is "captured" (a spot has its `roomId`), "waiting to upload" (a room capture still in the outbox) or "to capture". A room's ids are made from its name once (`roomIdFor`) and never change, so the render side keeps them when it traces the plan and captures land in the right rooms.
135. **A room capture is the normal capture, prefilled** (`/memories/new?building=&room=&name=&of=`): kind interior, the room's name, a line saying whose room it is. It fills a fresh draft only, never a draft in progress. The saved screen leads back to the place.
136. **The sketch plan** (`/memories/b/:id/plan`): rooms as rectangles on a half-metre grid (drag to move, corner handle to size, numbers editable), levels, an optional "up is north" bearing, or rooms marked on the floor-plan photo instead. A sketch with overlapping rooms is flagged and kept on the phone, never sent, until it is fixed (the server would refuse it).
137. **Places in the map's index** ("Whole places", under the spots: name, place, rooms captured) and **"Part of <place>"** on a room's spot page; the place pages are in the main chunk with the capture, so they open offline.
138. **New check: `place-check.mjs`** (no Mapbox loads, a local Worker): the whole flow at 390 touch offline → online → a room captured from the checklist, and 1440; light and dark. api-check grew the building routes (107 checks; 78 with `--no-buildings`, including the held `needs-sql` replies).
139. **Before the SQL runs, the outbox HOLDS, it never stalls** (from the independent review: a place or a room saved before `memory_buildings.sql` stopped every later upload, plain spots included). The Worker turns a missing table / column (Postgres 42P01 / 42703, PostgREST PGRST204 / 205) into `503 { code: 'needs-sql' }`, and `ping.features` lists `buildings` only once the table answers (probed at most once a minute). The outbox keeps such an entry on the phone with a line saying why, carries on with the rest, and tries it again every few minutes; a place's sketch PATCH waits the same way while its place is not up yet (404) or someone wrote in between (409).
140. **Two phones, one sketch: merge, don't overwrite.** Each sketch PATCH is merged into the server's sketch just before it goes (rooms by id: this phone's version of a room wins, the other phone's rooms stay unless this phone removed them, which travels with the edit), sent with the server's `updatedAt`. The place page shows the server's sketch unless this phone has an edit waiting (shown merged on top) or an invalid one kept on purpose. An edit merged into the outbox entry while its PATCH is in flight is never marked done with it.
141. **Offline, the checklist remembers**: each place's captured rooms (room id → spot) are kept with it in IndexedDB whenever the server answers, so a room already uploaded never shows "to capture" again with no signal.
142. **A room capture prefills once per visit** (so "Capture another" after a room is a plain capture), the banner keeps the room's own checklist name even if the title is changed, and "A whole place → Next" leaves no `place` draft behind. A place capture started with a new name replaces an old draft nobody had done anything in; one with progress says "Picked up … where you left off" with Start over.
143. **IndexedDB v2 upgrade**: an old tab that never lets go blocks the upgrade; after 5 s the page carries on in memory (it says so) instead of hanging on "Loading", and a later version change closes and reopens cleanly.
144. **The sketch by thumb and keyboard**: the corner handle's target is at least 44 px whatever the zoom, labels at least 13 px, long names cut with an ellipsis, a second "Kitchen" becomes "Kitchen 2", Tab reaches each room (arrows move it, Shift + arrows size it), name / width / depth fields can be emptied and retyped, and the place page shows one level at a time (with the floor-plan photo still a tap away once rooms are drawn).

### Phase 3: polygon shells (2026-11-21)

145. **Every v2 interior is built by `blender/shell_v2.py`** (boxes too, so a v2 box's walls are `wall__north` etc.); v1 scenes still go through `shell.py` byte for byte. Walls are mitred at whatever angle the corner has (outer corners from the outline offset by the thickness), built to their highest point and cut by the ceiling's planes (gable sides, pyramid faces, skillion) with a section-coloured cap; windows, doors, skirting and thresholds reuse `shell.py`'s joinery through a `PolyWallFrame`.
146. **Wall normals reach the viewer as glTF extras** (`mrWall = {id, normal}` on each wall node; `export_extras` is on for v2 bakes only, so v1 GLBs keep exactly the nodes they had). `bake_export.py` reads the v2 walls' planes and normals from `mr_meta` for the wall-backed split and the bake's inward weights.
147. **Proof on copies, never the originals**: `memory-rooms-work/_v2-shed` and `_v2-lunch` are copies of the She'd and the Lunch Room with the shell rewritten as v2 parameters (the Phase 0 examples' shells) and the v1 hack pieces (`octagon.py`, `gable_roof.py`) dropped. Their extra detail (window grille, fascia, corner battens; trusses, purlins, the clerestory's framing) is not re-made: the She'd's structure score went up (0.268 → 0.285), the Lunch Room's down (0.259 → 0.167) for exactly that missing steel. Re-adding trusses as their own bespoke piece is a follow-up, not a shell job.
148. **In the Lunch Room copy** the sock duct sits 33 cm lower (its box poked through the east slope) and the sticker sheet is gone: a decal sheet on a gable end has a rectangular box that can never fit under the slope. Neither touches the original spot.
149. **New optional object field `footprint`** (scene.json, any version): an object's real plan outline for a piece fitted to an angled wall (the She'd's loft). check-scene tests walls and ceiling at its corners (and the door swing when it is convex), and errors if it leaves the box's footprint. Blender ignores it. Chosen over special-casing bespoke `params.poly`, which would tie check-scene to one script's parameters.
150. **The dollhouse keys walls by id** (v1 keeps north/south/east/west) and hides by outward normal: the normalised shell's when the scene is at hand, else the node's extras, else the v1 side table. `attachedWall` has an any-shape path (nearest closed wall the footprint runs alongside); on a v1 box it gives the same wall as before (checked on every object of every v1 scene).
151. **Plan cut**: a Room / Plan toggle on interior spots. Everything above 1.2 m (from each room's own floor) is clipped, every solid wall mesh gets a back-face twin in the ink colour (the cut shows as solid section), furniture stays hollow (a plan draws it in outline), the camera swings to 82° north-up and back. Flying to a photo or switching to the scan turns it off. Glass is never inked.
152. **The layout preview draws v2 shells** (mitred wall prisms whose tops follow the ceiling, sloped ceilings subdivided to 30 cm triangles so the ridge bends), so a v2 spot without a bake never shows NaN geometry.
153. **Walk grid and AR read the normalised shell**: the grid's bounds are the shell's box (its angled walls already block cells from the geometry itself); AR life-size opens the walls when the phone is outside the outline polygon, not outside the box.
154. **The stills' dollhouse fill light knows v2 walls** (`lighting.dollhouse_fill(…, walls=)`): an area light outside each hidden `wall__<id>`, on its own plane and segment, lighting only the furniture pressed against it, as v1 sides always had.
155. **New check: `shell-view-check.mjs`** (Node, no browser): previews, dollhouse hiding over 8 bearings, v1 parity, attachedWall parity, plan cut clip/ink/restore, and `--glb/--scene` pairs prove a bake's extras match the scene's shell.
156. **From the independent review** (all fixed, each now checked): an OUTWARD offset was never mitred (`insetEdges`' near-parallel guard used the signed distance, so for a wall's outer face it went negative and every outside corner got a t × t notch; now by size, JS and Python, the parity check unchanged at 234); a pyramid ceiling cut every wall by every face's plane, slicing the walls of an L away (pyramid walls are no longer cut: they stay at the eaves); the plan view snapped back on a resize and every pin went faint (the ceiling stayed up for the occlusion ray; now it fades with the cut and rays ignore what's above it); AR inherits no plan cut; the preview's corner joins and door jambs (reversed walls, a degenerate inside point); the bake's wall-backed split and the stills' fill light now know v2 walls by their segment; default lights sit under the ceiling inside the outline (an L's box centre is outside it).
157. **`footprint` only on bespoke or glb pieces** (a kit always draws its box, so a kit with a footprint would pass a check its render fails), and the plan cut inks only the shell's walls, not what hangs on them.
158. **The plan cut turns double-sided wall materials front-sided while it's on** (a baked wall's own back faces painted over the section ink: the cut showed cream instead of ink).
159. **A synthetic L-shaped room under a pyramid** (`memory-rooms-work/_v2-lshape`, no photos) proves the non-convex case in Blender: all six walls stay whole at the eaves.

### Phase 4: the building pipeline (2026-11-21)

160. **A level is built once, in the plan frame with absolute height** (`blender/build_building.py`): its wall graph becomes one `wall__<id>` per wall (a wall between two rooms is one object, skirting on each face that has a room), every room's `floor__<room>` / `ceiling__<room>`, `floor__band` (the section under the walls), `floor__slab`, straight stairs, and every room's furnishing from that room's own scene.json. Each level is then an ordinary `room.blend` that `bake_export.py` bakes unchanged (only taught that `floor__x` / `ceiling__x` are shell), so a level GLB gets the same atlas, look and export as any room.
161. **Junctions** (`blender/building_mesh.py`, pure Python): walls meeting at a node are sorted by angle and each pair of neighbouring faces meets at one corner, so an L is a clean mitre and a T or a cross gets a "hub" polygon (part of its thickest wall). A corner further than 3 thicknesses out (a very sharp angle) falls back to a square end. Chosen over per-wall overlaps, which z-fight on the tops in the dollhouse view.
162. **Each furnishing piece is its own top-level node `room__<room>__obj__<id>`**, not children of one `room__<room>` (the contract's first draft): the bake joins meshes per top-level node, so a shared parent would have merged a whole room into one mesh and lost the per-object nodes the viewer hangs pins, wall attachment and pendants on. CONTRACTS.md 6.4 updated.
163. **A room's spot gets its slice** (`blender/slice_rooms.py`): from the baked level, its walls (with hubs, windows, doors), floor, ceiling and pieces (renamed back to `obj__<id>`), moved into its room frame, each wall's `mrWall.normal` rewritten to point out of THIS room (in the level it is the wall's left normal). The spot page, walk and AR load it like any room.glb, with no building code.
164. **Roofs from rectangles**: `roof.parts` (gable / hip / skillion / flat over each part's bounding box, with overhang and pitch), else the roof level's exterior outline's bounding box. No straight-skeleton solver (as ADR-009 said); an L-shaped house is two parts.
165. **`plan-check.mjs`** draws a traced building.json over the floor-plan photo it came from, fitted by a least-squares similarity from two or more node ↔ pixel anchors, with each anchor's residual (over 1.5 % of the plan flags a misplaced node or a skewed photo). Validates first. Proven on a synthetic plan photo: 60 px/m and 2° recovered exactly.
166. **`build-building.mjs` / `push-building.mjs`** wrap it for a real place (`memory-rooms-work/b-<id>/`, the id from the folder because building.json has none); push refuses a Worker without the building routes or tables, and sends the plan with `ifUpdatedAt`. Neither was run against the live site.
167. **New check: `building-selftest.mjs`** builds, bakes and slices the synthetic two-level house and checks every GLB against building.json (each wall exactly once per level with its extras, floors / ceilings / stairs / pieces, levels at their elevation, the roof above the top level, the slice's walls, frame and outward normals): 22 checks. The memory-render skill has a "render building X" section.

### Phase 5: the building page (2026-11-21)

168. **The building page is the place page**, `/memories/b/:id`: once the place has been built (its `plan` + level models on the row) a 3D stage sits above the plan and checklist, in its own lazy chunk (the checklist still opens offline without three.js). `/memories/group/:group` is untouched.
169. **A building is a RoomViewer group** (the level GLBs + the exterior) driven by `viewer/buildingStage.js` through a small API on the viewer (room visibility, vertical offset, cutaway mode, a level cut with a given section cap, lifting the roof, framing per stage, a `tap` event, a dive): four stages, Outside (all closed, roof on), Inside (roof lifted, the top level opened), Plan (one level, cut at its 1.2 m, north up, a level picker) and Levels (pulled 3.2 m apart, the roof floating above).
170. **The dollhouse on a level**: an exterior wall hides when its OUTSIDE (the side with no room) faces the camera; a partition never hides (`mrWall.exterior` / `rooms`). A level's plan cap is drawn from building.json (each wall's band, gaps where an opening crosses the cut, a square at every node; overlaps are the same ink, so no mitring is needed).
171. **Tapping a room on the building** goes from the tap's plan point to the building.json room under it, then to its spot (a swoop in, then the page's view transition); a room nobody has captured says so and points at the checklist.
172. **Not built in this pass** (honest scope cut): the whole-house walk (a walk room keyed by the building), the building in true orientation on the map past zoom 17, and the building in AR. Each captured room still walks and goes into AR on its own through its slice.
173. **New check: `building-view-check.mjs`** (no Mapbox loads, a local Worker seeded by `dev/seed-building.mjs`): the four stages' effect on the viewer, distinct pictures, the level picker, tap → spot (and the slice opening there), tap on an uncaptured room, no errors, no sideways scroll; 1440 + 390, light + dark: 23/23 each. The viewer now hangs itself on its container (`container.__viewer`) for checks, as the walk does.

### After the reviews of phases 3–5 (2026-11-21)

174. **Building pipeline fixes** (independent review of phase 4): the bake now treats a building's `room__<room>__obj__<id>` pieces as furniture (their backs against a hidden wall no longer bake black, and the stills' fill light finds them); a wall whose only room is on its LEFT is built from its other end, so window boards, skirting and the room-side joinery face the room whichever way the wall was traced (its extras still describe it as traced); a door's `hinge` is honoured; a storey's slab fills the gap down to the walls below (its `slab`, else the gap); skirting on a wall's second face runs to that face's own mitred ends; junction hubs are their own nodes `wall__<owner>__hub__<node>` so every room's slice keeps the corners it touches; every spot of a room gets its slice; a piece that fails leaves nothing half-built. Two found issues stay as known gaps: walls meeting at under ~19° overlap at the joint (no hub for two walls), and an exterior wall with no room on either side picks its outside from its direction.
175. **`push-building.mjs` writes the plan first** (with `ifUpdatedAt`, so a change made meanwhile stops it before any upload), prints where it is writing and needs `--live` for anything but a local Worker; `--rooms` passes the same Worker to push.mjs. `plan-check.mjs` reads the photo upright (its EXIF rotation applied) so the anchor pixels are in the frame a person sees.
176. **Building page fixes** (independent review of phase 5): the roof gets its own copy of the exterior's shared atlas material before it fades (fading it had turned the ground, fences and trees transparent too), with the shader rebuilt when transparency changes; the 3D building no longer reloads whenever any upload finishes (its models and plan version are the key) and keeps its stage when it does; a tap during a swoop, or after leaving the page, never navigates; the swoop goes to the tapped point's true height when the levels are pulled apart; Plan keeps every wall up (the cut opens it); levels without a model are not offered.
177. **Plan view fixes** (hands-on test of phase 3): every clipped material is front-sided while cut, so cut furniture is hollow instead of showing dark insides (the baked shadows of what was above stay on the floor: they are part of the bake); a plan tilts at most 28° (further, the walls' painted outsides fill the view); Reset view in a plan returns to the plan's own top-down view; fast Room / Plan toggles remember where a swing was going, not where it was mid-flight; Room / Plan are 44 px targets on touch. Left as known gaps: a walk hides the She'd's loft because the walk's see-through test uses a piece's box, not its footprint; the phone orbit's pivot sits off the room's centre (the framing slides the target to clear the panels); phone landscape leaves the stage a sliver.

### First real building: 12B Fletcher St (2026-11-22)

178. **A wall's `outside` finish is built** (it was in the contract but ignored: every wall was one off-white). `build_building.py` puts it on each face that looks outside (no room on that side, or an `outdoor` room such as an alfresco or balcony); `shell_v2.wall_slab` takes optional per-face materials (`imat` / `omat`), so v2 rooms are unchanged. render / paint → the painted plaster, timber / weatherboard → the wall planks. A level's slab edge takes the level's render colour when its exterior walls have one, so the band between storeys reads as facade, not concrete.
179. **Walls rise to a skillion roof.** A wall on the building's skin (exterior, or facing an outdoor room) at full height, under a skillion part on its level, gets a `wall__<id>__rake` child from its top up to the roof plane (each end grown by half a thickness to close corners), so a low-pitch skillion no longer floats over a wedge of sky. Inside walls still stop at the flat ceilings. Roof parts and rakes share one definition of the planes (`roof_parts` + `skillion_height`); a part's `low` now falls back to the roof's `low` (the contract's default).
180. **Roofs get a fascia** (a FASCIA = 0.24 m charcoal band hanging under every part's edge, with its soffit), and **a `garage` opening gets a closed sectional panel** (ribbed, in the opening's colour). It used to be a frame round a hole.
181. **Fences and trees are built** (`site__<id>` in exterior.glb): metal / timber / picket fences are slats on a pitch with a top rail, the other kinds one panel; a tree is a trunk + a lumpy canopy (palm, pine, shrub variants).
182. **Known gap: level bakes are exposed for the interiors**, so with a sun mood an outer wall in shade bakes dark blue-grey (sky light only). 12B Fletcher uses `style.mood: "overcast"` until the level bake gets an exterior fill or its own exposure for the outer faces.

### 12B Fletcher St, pass 2: exterior details (2026-11-22)

183. **An upper level's outdoor rooms get their own slab.** A room outside its level's exterior loop (a balcony, a deck) is drawn as `floor__slab_outdoor`: its outline grown under its own walls (half their thickness; open sides stay on the line), but stopping at the faces of the level's exterior walls, which the main slab already covers (no coplanar overlap). Same thickness and render-coloured edge as the main slab. It closed the see-through gap between the ground floor's wall tops and the balcony upstand.
184. **Stairs: optional `finish` and `walls`.** timber (default) keeps the stepped blocks; tile / concrete build the schema's flight (steps − 1 treads of length / (steps − 1)) as a solid with a sloping soffit (0.15 m waist under the inner corners), treads and risers in `color`, sides and soffit rendered; steel = plates on stringers. `walls` adds raking side walls (0.19 thick, 1 m above the nosings, left / right looking up the flight): from the ground where they stand outside the `from` level's exterior loop, from the flight's underside where they pass over its rooms (the bulkhead a room sees). Walls and ceilings of the `from` level whose box meets a non-timber flight's footprint are cut down to its underside with an exact boolean against a prism over the footprint only (`made.stairCuts` lists them; on 12B: the MP's west and back walls, their skirting and its ceiling).
185. **`wall.outside.panels[]` and `wall.outside.rake` (contract, optional).** The 990 timber panel on the master box only runs between the window's sill and head bands (39c..63c on A.06), and the window touches it, so neither a whole-wall `outside: timber` nor splitting the wall at a node works (an opening must clear half the other wall's thickness at a node, even a straight joint: an 11.5 cm white strip). A panel is a face-only band placed like an opening (offset / width / sill / height) with no hole and no clearance rule; `wall_slab` takes `bands` and cuts its face grid at their edges. `rake` gives the raking band above a wall its own finish (the timber band under the front roof). Validated in both validators (a panel must fit its wall); check-contracts has a valid case plus broken ones for each field.
186. **Garage doors**: the sectional panel sits near-flush (3.5 cm behind the outside face) in a plain rendered reveal (no dark frame) with fine ribs every ~0.17 m on the street side, a lighter tint of the door colour so they read after the bake.
187. **Site features (contract, optional)**: `site.features[]` = box | cylinder | ring | disc | shrub | letterbox with `at`, `y`, `size`, `rotY`, `color`, `finish`, `label`, built in `site_feature` as `site__<id>` (a letterbox's label is a font mesh child `site__<id>__label`). Fences may be `sheet` (ribbed sheet-metal panels). A `garden` area is mulch (it was drawn as pavers), and areas now stack 2 mm apart in order (they all sat at one height and z-fought).
188. **12B Fletcher data choices**: the two back piers are free-standing non-exterior walls with an `outside` finish on both levels (so they rise to the roof as rakes and the balcony slab runs under them); the balcony's back line was unified onto the pier centreline (5.5 cm); the porch canopy is a white `box` feature with the black pergola under it (roof parts share one material, so a flat roof part read charcoal); the master box's front walls rise to its flat top at 70c (BOX_H = 3.02) with the timber rake above; its west face is timber 28.794..33.894 plus the 1900 corner window, from the A.05 west chain and A.06 Elevation 2 (the first trace had it the other way round).

### 12B Fletcher St, pass 3: The Batcave merged into the house (2026-11-22)

189. **A spot rendered before its building becomes the building's room by re-anchoring, not scaling.** "The Batcave" (v1 box 7.97 × 5.26 from photos alone) took the plan's room (7.33 × 5.01): a uniform scale left the doorway, glazing and stair 0.7–0.9 m off, because the v1 error sat in one zone (a 1.78 m-deep kitchen the plan draws at 0.7). The work-folder `merge.py` anchors per group: pieces against a wall keep their distance to the plan's inner face, the kitchen is rebuilt to the plan's zones (pantry, sink, fridge column) and the real stair underside, and free-standing groups move rigidly. Every id is kept (one piece added: `uppers-rake`); `room.origin` is pinned and the room's `spotIds` / finishes written in `trace.py`; the v1 row, scene, model and renders are backed up in the spot folder first (rollback).
190. **Cameras are re-solved with the room fixed, and free-standing furniture follows the photos by back-projection.** The v1 fit's observations are reused with the plan's walls held (`fit/fit_plan.py`); the plan-vs-photo disagreement is measured by freeing one constraint at a time (`fit/diag_plan.py`: the photos would have the room 7.03 wide at the plan's ceiling) and reported, not applied. A piece no wall pins is placed by projecting its v1 position into each photo with the OLD camera and re-casting it with the NEW one onto the same height (median over the photos that see it). For the sofa group that beat "keep the spacing to the TV" by 0.33 m in the compare (photos 2–4).
191. **Compare a building room inside its level**: `roomcams.py` (work folder) renders the room scene's photo cameras in `levels/<id>/room.blend` (the house's real walls, stair and openings) into a folder `compare.mjs` reads as is; the spot's hero is rendered from its baked slice `room.glb` unlit with the viewer's dollhouse cut (`herocut.py`), so the map marker shows exactly the baked room. 12B Fletcher's `mp-pass` (970 cavity slider) is a cased `opening`: it is retracted in every photo, and a shut leaf blinded the doorway camera.

### Viewer upgrades: theme, spin, empty / furnished, side-by-side plan, Inside slider, place walk (2026-11-22)

192. **Light / dark is a Memory Rooms switch, not the site's**: `lib/theme.js` writes the RESOLVED theme to `<html data-mr-theme>` (the pick from localStorage `mr:theme`, else `prefers-color-scheme`, followed live) when the chunk is evaluated, before React renders, so the first paint is right. The CSS has ONE dark token block keyed on it (the `@media (prefers-color-scheme: dark)` blocks are gone, no duplicated colours). It starts `html:where([data-mr-theme='dark'])`, not `:root[…]`: the build scopes every selector under `:where(html:not(.portara-test))`, which turns a selector starting with `:root` into one that can never match. Everything painted outside CSS (viewer drafting ink, walk clear colour, Mapbox look, map 3D models, flyover route) listens to the `mr-theme` window event. The control is a labelled dot in the status-glyph language (half = Auto, ring = Light, filled = Dark) that steps Auto → Light → Dark; on a phone the dot alone, 48 px.
193. **Spin is a step in the existing frame loop** (`RoomViewer.setSpin`): one turn per 75 s, eased up to speed and down over 1.8 s, the camera turned about +y through the orbit target (constant elevation and distance). It waits while a swing or flight owns the camera, skips the resize re-frame while turning, refreshes pin occlusion every 0.4 s, and stops at once on a drag / pinch / wheel, a photo viewpoint, the scan, a dive, or a hidden tab. Nothing turns it on by itself (reduced motion therefore needs no special case); off = no extra frames.
194. **The empty bake ships as a texture-only GLB, not a new media type**: `memory_media.type` has a CHECK constraint (photo … compare), so a `texture` type needs a live SQL migration; a GLB with one tiny triangle per atlas whose material is named exactly as the room's (`baked_atlas<i>`) carries the empty atlases under the existing `model` type. Building: `model/level-<id>-empty` (the key pattern already allowed it); spot: `model/empty`, which needed a Worker change because an older Worker stores EVERY spot model name as room.glb. The ping lists `models: [..., 'empty']` and `features: ['empty']`; scripts upload only then.
195. **Furniture hides through three.js layers, never `visible`** (`viewer/furnishing.js`): the dollhouse fades set `visible` on wall-attached pieces each time their wall fades back, which would bring hidden furniture back. Off layer 0 also takes it out of every raycast (taps, pin occlusion). Going empty swaps `map` on every live material named `baked_atlas<i>` (the dollhouse clones share the original's texture, so the furnished maps are remembered at first swap); a room without an empty bake keeps its furniture (a ghost shadow is worse than furniture). The empty set loads once per room on first use; switching back is a map swap.
196. **One plan for every level** (`building/planLayout.js`, CONTRACTS.md 6.5): cells are the union footprint at a fixed pitch so floors stay registered on the shared plan origin (the stair and the walls above line up across cells), a row when wide and a column when portrait (the stage re-lays out when a resize flips it). In 3D each floor drops to y = 0 (holder at −elevation), so ONE world cut plane at 1.2 m clips them all and every cap sits at one height; the drafting table moves under the layout with no contact shadow. The Plan sub-tabs (Ground / First) are gone.
197. **The Inside slider lifts and fades whole levels** (`BuildingStage.setOpen`): each level above the open one rises up to 7 m and fades (`smoothstep` of its distance above), through `setRoomFade` = the Recall's `setRoomAlpha` on top of the dollhouse fades; the roof rides above them. Dragging is fractional (the camera and its target glide with the floor); letting go settles on the nearest level, eases, and re-frames on that level only. Stage changes now ease every level from its pose to the next (750 ms), framing from where the levels are GOING. A custom `role="slider"` (vertical, top = top level, arrows / Page / Home / End, names as buttons) rather than a rotated `<input type=range>` (vertical ranges are still uneven across browsers).
198. **A place walk is the room walk with floors and flights** (CONTRACTS.md 6.6): the Durable Object is the same class keyed `b:<id>` (a building uuid can never collide with a spot's room), states carry the level. Door leaves are baked shut, so the walk grid clears every door / opening of the plan through its wall (without that, 12B Fletcher's ground floor was 44 m² of the Batcave; with it 264 m²); a flight's hole blocks the upper grid. Stairs are 1-D flights, not a 3-D nav mesh: the plan already says where each flight is, how long and how high. The levels above you hide; you see only people on your level, plus a line ("Justin is upstairs"); a flight's raking walls count as something to see through.
199. **Labels and the second bake live in `bake_export.py`** (CONTRACTS.md 4, 6.7): every object gets `mrKind` from its top node's name (`obj__` / `__obj__` = furniture) and extras export for every bake (v1 too); `slice_rooms.py` fills the label on older level bakes. `--empty` re-bakes only the atlases with structure and skips a level with no furniture (12B Fletcher's first floor: an identical picture for 252 s more). Ground floor: 592 s furnished + 226 s empty at 128 samples, 4.10 MB + 0.60 MB.
200. **The Batcave's sheers are open**: `wave_curtain.py` takes `open`, bunching the sheer into deep-folded stacks at each end of its track (~11 % a side, clear of the glass); `merge.py` sets it on `curtain-n` (the 5810 stacker) and `curtain-s` (the 2410 slider). From the back lawn the furnished room reads through the stacker at the bake's 0.18 glass alpha (`b-001c25b7…/proof/backclose-furnished.png`); the viewer already draws `glass…` see-through. Pass-3 GLBs and renders are backed up in `backup-pass3/`.
201. **Deploy from a clean worktree of committed `main`**: another session had uncommitted work in the tree, and `npm run build` in the main tree bundles whatever is there. `.claude/worktrees/mr-deploy` (detached at `main`, `node_modules` junctioned, `.env.local` + `.dev.vars` copied) builds and deploys only what is committed; its `wrangler dev --persist-to <main>/.wrangler/state` also serves the local checks without a rebuild in the main tree pulling the assets out from under them.
202. **A raking band follows every roof part over its wall, and butts at straight joints** (`build_building.py`, 34 Jollytail St, 2026-11-23): the band is cut wherever a skillion part's outline edge crosses the wall and each stretch rises to the part over its middle, so a wall running under a 10° roof and then a higher 15° one steps up where they meet (the clerestory end walls) instead of following the first part and leaving a wedge of sky. Its ends grow by half a thickness only at a corner: where another wall carries straight on (an exterior wall split at a T), two grown bands overlapped and their coplanar faces rendered as black slits up the gable.
203. **A window wholly above a building room's ceiling is a clerestory, not an error** (`check-scene.mjs`): an outdoor room under a low roof against a wall that rises past it (the alfresco under the 10° roof, the clerestory band under the 15° one) sees no part of it; a warning names it. Any window that straddles the ceiling is still an error.
204. **Site areas are slabs at a height per kind, and the viewer's near plane follows the orbit distance** (2026-11-24, 34 Jollytail St's grass z-fought through its drive): areas used to be flat sheets 2 mm apart and 1 cm above the lot, below what a 24-bit depth buffer with a 0.05 m near plane separates at 40–80 m (2–8 mm). `build_building.py` `area_tops`: top = lot + `AREA_RISE[kind]` (lawn 1.5 cm … drive 4 cm), an area overlapping an earlier one ≥ `AREA_STEP` 1.2 cm above it, edges 2 cm into the lot, and the build raises when two overlapping areas end < 8 mm apart. `RoomViewer.nearFor()`: 1 % of the camera-to-target distance in orbit (5 cm–1 m), 5 cm in a viewpoint / dive. Measured with `dev/zfight-shots.mjs`: max flicker per 0.3° turn 0.87 % → 0.22 %. Both live houses had their exterior rebuilt + re-baked (levels untouched); `backup-pre-slabs/` in each work folder.
205. **Landscapes are exteriors with `site.terrain`, not a new kind** (2026-11-24, Point Peron): a new `kind` touches
   the Worker's KINDS, the schema enum and every `kind === 'interior'` branch; an optional `site.terrain` block only
   needs the bounds, the viewer's planes / zoom floor and the walk / AR entries. The ground is NOT baked by
   `bake_export.py` (its 6 m island chunking and 110 texel/m density are room-scale): it is four top-down ortho
   renders of the lit scene (shrubs, shadows and roofs included) on a decimated, tile-cut, planar-UV mesh.
206. **Open data only, nothing ordered or scraped** (Point Peron): heights from the AWS Terrarium tiles (Mapbox
   Terrain-RGB answered 429 on this token; Geoscience Australia's 1 m LiDAR needs an emailed order, which James
   declined), coastline / roads / paths / buildings from the OSM API (`map.json` bbox call: the Overpass mirrors
   were down), colour from Sentinel-2 L2A (Element 84 Earth Search, no key). Google Maps / Images were looked at
   for reference only (cliffs vs beaches, the battery, the lookout); nothing from them is in the model.
207. **True vertical scale, cliffs from photos** (Point Peron): the 30 m-masked DEM steps along the coast, so land
   within ~70 m of the sea blends to a smoothed copy; where the aerial photos show limestone (north tip, NW shore,
   Cape Peron to the lookout, the islets) the height found 20–40 m inland is carried to a 0.8 m rock platform
   instead of easing down like a beach. The sea floor is modelled (distance offshore + satellite brightness),
   not surveyed, and the scene notes say so.
208. **Skillion room ceilings are built raking** (`build_building.py`, Upstairs Living at 12B Fletcher St,
   2026-11-25): a room `ceiling` with `shape: "skillion"` and a `peak` is triangulated with each vertex at
   `height + (peak - height) * f`, f measured across the room's inner bbox from its `low` side (the formula of
   shell.js `ceilingAt`, so the viewer, check-scene and the bake agree). Until now every building ceiling was flat at
   `height`: the Upstairs Living's 2.657 -> 3.66 ceiling read flat and hid its hi-lites. 34 Jollytail's skillion
   rooms (kitchen, dining, living, master, WIR) will rake on their next rebuild.
209. **A wall taller than its level is cut to the roof plane** (`clip_to_skillion`, same pass): when a wall's
   `height` exceeds the level's and a skillion part is over it, the wall mesh is bisected by the part's plane
   (the part above removed, the cut capped with the section material). This lets a skin wall carry clerestory
   windows above the level height (the raking hi-lites over the stacker: one rectangular window per pane, each as
   tall as the ceiling allows at its low end) and lets an inside wall (`h`) close the wedge under a raking ceiling
   without poking through the roof at the low end. Builder only: `wall.height` already existed, no contract change,
   no Worker deploy.

### Collections, the map for any place, the phone list (2026-11-25)

Brief: `Documents/memory-rooms/prompt-dumping/freeform-capture-prompt.md` (Part 1).

210. **The map opens on Perth, one constant for both engines** (`map/start.js` `START = { name, bounds }`). The
   Mapbox globe fits `START.bounds` on load and on "Back to Perth" (it no longer fits the spots or the USA trip
   area); the SVG atlas makes the same box its k = 1 view (`geo.js` `WORLD`). "n elsewhere" is gone: there is no
   "trip area" any more, and a collection's header does what it did (fly to some spots).
211. **The SVG atlas is a world map now** (`build-atlas.mjs` rewritten): Web Mercator with the world 1000 units wide,
   the same projection as the globe at a zoom, so `atlasZoom(s) = log2(1000 s / 512)` is exact (markers keep their
   sizes) and START works unchanged. `atlas.json` = two topologies: `world` (Natural Earth 50m land without
   Antarctica's interior, the country borders and the lower 48's state borders as meshes: lines only, no polygons)
   and `detail` (the 10m coast of south-west WA, quantized over its own box so it keeps ~7 m steps: the home view is
   ~1/400 of the world). 388 KB (was 200 KB for North America). polygon-clipping writes counter-clockwise rings,
   which d3-geo reads as "everything except": `geo.js` flips them (as the old atlas did). The coast is still
   1:10M at metro zoom: fine for a fallback with no tiles anyway.
212. **Trip-only wording and features went** (the map is for any place now): the day-of-the-trip slider
   (`map/DayStrip.jsx`) is deleted; "Day n of the trip" on the spot page is gone (its date row was already there,
   now `data-mr="spot-date"`); `lib/trip.js` → `lib/sheets.js` (spot dates + sheet numbers; the trip calendar
   `TRIP` / `tripDays` / `tripDayOf` deleted); the index's dates gained the year; "after the trip" → "later";
   "Somewhere on the trip" → "No place given"; the tagline is "Places worth remembering, rebuilt room by room."
   **Play** now plays the picked collection ("Play Joe's House"), in capture order, and is hidden while none is
   picked; `?play=1` needs `?c=<collectionId>`. The PixelLab walk and the offline gazetteer (`map/places.js`, mostly
   US towns + Perth) were left as they are.
213. **Collections, not groups** (CONTRACTS.md 7, `supabase/memory_collections.sql`): `group` was taken (`frameGroup`,
   `/memories/group/:group`). The UI says "Collection" (the group page says "Building" / "Whole building", so no
   clash). A collection = `{ id, name, createdAt, updatedAt, sort?, bounds? }`; a spot and a place each have at most
   one (`collectionId`); a room of a place shows under its place's collection unless it sets its own. No foreign
   keys (a capture must never fail because its collection's row is late, as with buildings, DECISIONS 108); a
   DELETE ungroups the members first, then removes the row. The SQL is additive (one table, two nullable columns)
   and NOT run: until it is, the Supabase store answers `needs-sql` for the collection routes and for a write that
   carries a `collectionId`, and never sends `collection_id` for a row that has none (spots save as ever).
214. **A new collection made during capture goes through the outbox** (kind `collection`, queued ahead of the
   capture that names it): capture must work with no signal. The edit page and the list's Edit / New collection
   talk to the server directly (they need signal anyway). The pickers read the server's list + the outbox's +
   a localStorage copy (`mr:collections`). Capture starts in the collection used last on this phone
   (`mr:lastCollection`); a deleted one falls back to none once the list loads. A room captured from a place's
   checklist has no picker (it goes with its place); the edit page offers "Same as its place" instead of "None".
   The place page moves a place through the outbox too (`savePlaceCollection` → a building PATCH).
215. **The list is grouped by collection** (`map/SpotList.jsx`): one ruled section per collection (sorted by
   `sort`, then oldest first), its name in the serif and "n places · n spots" in mono, places first then spots;
   "Ungrouped" last; empty collections still show (so a new one is visible). The chevron collapses a section
   (remembered per viewer in localStorage `mr:collapsed`, try/catch); the name picks the collection (the map flies
   to its `bounds`, else its spots + places, and Play appears); "Edit" renames / deletes it inline (the delete asks
   once, inline, and says its members stay); "+ New collection" at the bottom. The selected collection is a
   labelled dot ("On the map"), not a pill. The section holding the selected spot opens while it is selected.
   Section headers are sticky inside the list.
216. **The phone bug: places below the first could not be reached** (reproduced at 390 × 844 with touch on the old
   code, `memory-rooms-work/_dev/repro-list-tap.mjs`): `PlaceIndex` was a SIBLING after `.mr-list`, the side
   column's only scroll container, in a fixed-height flex column with no overflow, under `.mr[data-layout=fixed]
   { overflow: hidden }`. The places block kept its full height and was pushed past the bottom of the screen,
   clipped, with nothing to scroll it back (the 4th place sat at y 856 of 844; `elementFromPoint` found nothing
   there and a finger swipe scrolled nothing); only the top of the first place showed above the fold. Fix: places
   live INSIDE the one scroll container (in their collection's section); `.mr-list` has `touch-action: pan-y`;
   every row ≥ 44 px (48 with `--mr-tap`) on a phone. `page-check-list.mjs` swipes the list with a finger (short
   slow swipes: a fling overshoots under the sticky section header) until the LAST place is fully in view and
   hit-tests, taps it, and checks it opened (3 injected places; nothing written), plus that the map still pans.

217. **Walking in is first person only, behind ONE flag** (`walk/flags.js` `THIRD_PERSON_ENABLED = false`; James
   doesn't like the pixel character and may bring third person back). With it off: the spot walk and the place walk
   start in first person (`view = 'first'`, yaw = your heading, so you look into the room as you arrive), V and the
   First / Third button are gone (`toggleView()` returns at once), leaving a photo always comes back to first person,
   and the keys line drops "1 2 3 wave, jump, sit · V first person" (`COPY.walk.keysThird` keeps it for later).
   Emotes: you can't see your own wave / jump / floor-sit, but the others can, so their buttons show only while
   someone else is in the room (the 1 2 3 keys still work, harmlessly); sitting on a seat stays (it drops your eye
   to seat height, which you do see). Every line of the third-person code stays: flip the flag and it all comes back.
   walk-check reads the flag: off, it checks the first-person start, that V / the button / `toggleView()` / a photo
   never lead to third person, and runs the third-person sweeps only when the flag is on.
218. **Walkers are 1.55 m, the first-person eye 1.45 m** (`walk/scale.js`, one place for the sprites, the camera
   and the checks). The PixelLab travellers are chibi (a head a third of the body, 0.55 m wide at 1.75 m), so at
   1.75 m feet-to-crown they read as giants beside the example bedroom's 2.04 m door; 1.35 reads as a child; at
   1.55 the body is an adult's width and the crown is three quarters up the door (screenshots:
   `memory-rooms-work/_dev/sprite-size.mjs`, first person, Justin beside the door). The eye sits 10 cm under the
   sprite's crown (it was 1.58, above a 1.55 m head), seated 1.0 m (was 1.1).

### Freeform "old photos" spots + the viewpoint editor (2026-11-25)

Brief: `Documents/memory-rooms/prompt-dumping/freeform-capture-prompt.md` (Part 2). CONTRACTS.md 8.

219. **Old photos are a `capture` on the spot, not a new kind** (`capture/capture.schema.json`, `capture/freeform.js`,
   `supabase/memory_freeform.sql` written NOT run): `{ mode: guided | freeform, era?, captions?, layout?, views? }`,
   validated by the same module on the phone and in the Worker (POST + PATCH, ifUpdatedAt / 409 as ever). A spot
   without it is guided and unchanged. "Viewpoints" everywhere ("pins" are scene.json's memory notes). `yaw` is
   rotY's convention (0 = looking south, 90 = east). **Captions are per photo** (`captions: { "<n>": text }`), not
   in `views`: they are typed on the photo step, before (and without) any viewpoint. The phone keeps captions and
   viewpoints by photo id until it saves (removing a photo then never shifts them) and numbers them by order then.
220. **1 to 40 photos.** The minimum is ONE (a guessed room from the one photo of a childhood bedroom beats refusing
   it; the render marks what it guessed); guided keeps 4–12. The Worker's photo / thumb `:n` is 1–40 only when the
   spot's `capture.mode` is freeform (`maxPhotosOf`), so a guided spot still stops at 12. The outbox needed no
   change for 40 (80 files, each uploaded, retried and counted on its own; "uploading i of n" already counts
   files); IndexedDB holds the ~40 × 0.5 MB without trouble.
221. **EXIF, hand-rolled** (`lib/exif.js`, ~200 lines, no dependency): JPEG APP1 and HEIC's `meta` → `iinf` (the
   item typed `Exif`) → `iloc` (its bytes), then the TIFF IFD0 + Exif IFD for make, model, orientation, FocalLength,
   FocalLengthIn35mmFilm, DateTimeOriginal (+ OffsetTimeOriginal). Read from the ORIGINAL file in
   `processPhoto` before the canvas resize (which drops it), with the decoded image's upright size. Verified on
   James's iPhone 15 Pro Max HEICs (24 mm main, 14 mm for the 0.5× ultrawide) and on JPEG. It travels as
   `x-exif` (URI-encoded JSON) beside the photo, so the media row is written once by the same PUT; the Worker
   checks and trims it and never fails an upload over it. Before the SQL the Supabase store saves the photo without
   it (and says so in the response) rather than holding guided captures.
222. **The capture flow**: "These are old photos (I can't retake them)" under the name on step 1 (any kind but a whole
   place; rooms of a place too) turns the 4 steps into 5: Place → Photos (no shot guide, "Add from library" first,
   a caption under each, "n of 40") → **Layout** (optional: "Skip, let Claude work it out" is the default, or
   "Sketch it": the editor) → Memory (+ "When was this?", the era) → Location. A room of a place whose sketch has a
   `rect` is offered that rectangle as the starting outline. Guided capture is untouched (same steps, same checks).
223. **The layout + viewpoint editor** (`capture/layout/LayoutEditor.jsx` + `geometry.js` + `layout.css`, a lazy
   chunk): one SVG plan on a drafting grid. Outline: tap corners (0.25 m snap, live edge lengths), tap the first to
   close, drag corners, drag an edge's "+" to add one, tap an edge for a door / window, or type "about 4 × 3".
   Viewpoints: drag a thumbnail onto the plan (or tap it, then the plan), drag the body to move, the tip (or a
   two-finger twist) to aim, the spread = the photo's horizontal fov (EXIF, else a 26 mm phone), exact / rough,
   remove, undo / redo (80 steps). Feel: pointer events with capture on the stage (`touch-action: none`), the dragged
   piece's SVG attributes written straight to the DOM per move and committed on release (no React render per
   frame; freeform-check sees no long task while dragging), pan / pinch / wheel as a CSS transform on the plan
   layer during the gesture. Keyboard: arrows nudge 5 cm (Shift 25 cm), R / Shift+R turn 5°, Delete, Ctrl+Z /
   Ctrl+Shift+Z, Esc, Enter closes an outline. Touch handles are 44 px circles. **The photo strip sits BESIDE the plan
   on a desktop** (under it on a phone): the first build put it under the plan, and at 1440 × 900 it was below the
   fold, so the plan and the strip were never in view together and a drag between them was impossible.
224. **The edit page** gets "Photos and layout" (`pages/edit/EditLayout.jsx`): the old-photos switch, the era, and the
   same editor (photos from the spot's media, EXIF from their rows). It is part of the edit FORM: the capture goes
   in the one PATCH with `ifUpdatedAt` (409 on a stale form) and in the sessionStorage draft. While the spot has a
   rendered room, `resolveShell(scene).outline` is drawn dashed under the editor (a room of a building has none
   here: its shell needs the building). So viewpoints can be added after a first render, and an existing spot can be
   turned freeform.
225. **The render side**: `pull.mjs` writes `capture.json` + `contact.jpg` (> 12 photos); `build.mjs` / `compare.mjs`
   take `--cams` (6–8 compare cameras + top + three-quarter per round; a warning past 8 cameras without it); the
   skill's "Freeform spots" section (sort, frame, group, fit, coverage, era, compare cameras). The helper
   `tools/memory-rooms/freeform/fit.py` (numpy only, no scipy): pixel marks on named points and LINE marks, named
   params + parametric points (a bulkhead at `W - bE`), anchors (known lengths), shared lenses; Levenberg–Marquardt
   on a numerical Jacobian with Huber weights, in stages: cameras that see ≥ 6 structure rows found by a grid search
   (positions × yaws) against the structure alone (free points are still guesses then: fitting cameras to them sent
   the first runs metres off), cameras + room + params on the structure, free points triangulated, the weak cameras
   (a close-up of a lamp sees 3 corners) by a finer grid search that also looks down, everything together; a camera
   still 4× worse than the rest is searched again, else reported `placed: false` and left out so it can't bend the
   room. **Viewpoints never set the room's scale**: on a sketch whose size he didn't type their metres are
   proportions, so they carry their own scale (or the outline's), fitted in closed form between solves and held
   inside them (free inside a solve it traded off against the room's scale: the Batcave came out 16 % too wide);
   rough is loose (1.5 m / 60°: a starting place more than a constraint), exact tight (0.15 m / 8°).
226. **The viewer** (`viewer/helpers.js`, `ViewerControls.jsx`): a camera with `fit: "rough"` draws fainter and
   dashed, and its viewpoint button reads "Photo n · roughly here" (it still flies there); past 12 cameras every
   frustum rests faint and only the hovered / picked one draws in full. Hover-to-reveal beat clustering: the
   viewpoint buttons already list every photo, and a cluster would hide where each photo was taken, which is the
   point of them. Discarded photos have no camera, so they never show. scene.schema.json: camera `photo` 1–40 and
   the optional `fit` (both validators read the same JSON: check-contracts 344/344).
227. **The known answer, and rough viewpoints never steer the search alone** (`freeform/known_answer.py`, README
   "Freeform known-answer test"). Shuffled, EXIF stripped, no viewpoints: the synthetic room within 0.1 / 0.6 / 0.3 %,
   cameras 2.3 cm / 0.25°; The Batcave's real marks within 1.2 / 4.1 / 2.5 % of the plan (the guided fit of the same
   marks: 8.7 % wide), cameras ~0.7 m / 4° (the two references disagree by about that much). With 3 ROUGH
   viewpoints the first version made the Batcave 9.7 × 6.0 × 3.1 m (32 % wide) at a WORSE pixel rms. Its scale hangs
   on one assumed 0.88 m benchtop, and a camera started only from its viewpoint let the first joint solve slide down
   that valley. Two changes: a rough viewpoint is one more start beside the grid search, not the only one (that alone
   did not fix it), and when any rough viewpoint exists fit.py runs the whole search again WITHOUT them, polishes that
   answer with them back in, and keeps whichever ends with the lower objective (output `chose`). The cost is double
   the fit time, only for rough viewpoints. Exact viewpoints are still trusted as the start. Both rooms now come out
   the same with or without viewpoints. A room where the photos alone leave a mirror ambiguity, which is what
   viewpoints are for, isn't in the test yet. **Where VGGT / MASt3R would plug in** (out of scope): fit.py's stage 1.
   A feed-forward multi-view model gives every photo a pose and a point map in one pass, so its poses (aligned to the
   outline by a similarity, its scale replaced by the anchors) would go in as each camera's `init` in place of the
   grid search, and its matched points as extra `marks`. The rest (room model, anchors, Huber LM, the viewer's
   `fit` flag) stays. It needs a GPU and a Python env (the WSL `tf-2.20-gpu` pattern), so it would be a separate
   `freeform/pose_init.py` writing fit-input.json, never a Worker or phone dependency.

### Library Hallway (12B Fletcher St, 2026-11-25)

Spot `3922493f-…`, room `library-hallway`; work notes in its `layout.md`.

228. **A camera may stand past a building room's open side** (`check-scene.mjs`): a hallway open to its landing has
   no wall on that edge (the shell's `open` wall), so its "wide from the door" photos are taken from the next room
   (photo 6 from the top step of the stair, 2.1 m out; photo 4 from the landing). Within the open edge's span (±0.3 m)
   and up to 3 m beyond it, that is now a warning, like a camera in a doorway (DECISIONS 41); anywhere else outside is
   still an error.
229. **A building wall's free end and a low wall's top are finished faces** (`building_mesh.junctions` marks an end
   where no other wall meets it `free`; `shell_v2.wall_slab` takes `end_mats` / `top_mat`; `build_building.py`
   passes the wall paint): every wall end used to get the dark section cap, which is right at a mitred corner or the
   dollhouse cut but rendered the hall niche's return wall as a black strip in the photo views, and the 1.1 m wall
   beside the stair with a black top. A wall lower than its level (balustrade walls, the balcony upstand) now has a
   painted top; walls that reach the ceiling keep the section colour.
230. **The wall-backed split separates exactly the marked faces** (`bake_export.split_wall_backed`): it set the
   polygon flags and entered edit mode in vertex-select mode, which re-selects any face whose vertices are all
   selected. A bulkhead box against the wall, the ceiling and both end walls (plus its 45 deg bevels) lost every face
   to `__backed`, and the empty original crashed the UV pass (`KeyError` in `ISLAND_STATS`). It now separates in
   face-select mode with the vertex / edge flags cleared, and drops an original that ends up empty. Earlier bakes may
   have sent a few extra faces through the dollhouse pass this way; they bake normally from now on.
231. **Built-in joinery to the ceiling is one bespoke piece per run, bulkhead included, `mount: "wall"`**
   (`bespoke/hall_joinery.py`): the runs are the walls' inner skin (A.25: 600 / 770 deep, square bulkheads 650 / 820
   at 28c), so the dollhouse hides each with its wall (DECISIONS 45 keeps floor-standing furniture, which would leave
   a 2.65 m block between the camera and the passage). Sections (doors / open shelves / a seat with overheads) are
   params, so another built-in wall can reuse it. Soft things on a built-in (the window seat's cushions) are part of
   the piece too (`cushions` on a seat section): as free objects they float once the piece hides. The bulkhead's
   top is a 3 mm cap in the builder's section colour (`shell.section_mat`): it sits 7 mm under the ceiling, so it
   bakes black, and once the dollhouse removes the ceiling it should read like the wall tops beside it. (The
   wall-backed split's ceiling test compares a level-local height with world z, so on a building level it never fires;
   left alone here, noted for whoever next needs lit furniture tops against a building ceiling.)
232. **On a building room's spot page, wall-mounted pieces hide with their walls again** (`viewer/dollhouse.js`):
   the spot page (and its map diorama, walk and AR) loads the room's slice without building.json, so `shellOf`
   returned null and `attachedWall` attached nothing: in every building room the TV, prints, curtains and uppers
   stayed standing when their wall faded (the Upstairs Living's "sheer in front of the sofa"), and the hall's
   full-height joinery blocked the passage. `groupRoom` now rebuilds the walls from the slice's own `wall__<id>`
   nodes (inner face = the plane nearest the room along `mrWall.normal` over the node's vertices, span along the
   wall; walls starting > 0.5 m above the floor, the level above in a double-height slice, left out). A
   wall-mounted piece touching two walls (a corner) now goes with the one it runs along further (`MOUNT_TIE_M`
   0.1 m), not whichever came first. Check: `node tools/memory-rooms/dev/attach-check.mjs <spotId>...` (reads the
   real slice, no browser). Needs a site deploy to go live.

### Point Peron v2: a live, walkable landscape (2026-11-26)

233. **A landscape can be live: `site.terrain.live { spawn, home, pois }`** (CONTRACTS §6.8). v1 baked the ground
   into four top-down ortho textures, which read as a draped satellite photo from the ground. v2 ships the
   ground's DATA (heights, ground mix, plant densities, water depth / shore distance, baked shade) and the browser
   builds and lights it: quadtree LOD terrain from the heights grid, a splat of tileable layers made here (no
   downloaded packs), instanced plants that stand up and sway, a live water surface, the same sun on everything,
   its own tone curve (the renderer keeps NoToneMapping for the baked rooms). Runtime `src/memory-rooms/landscape/`.
234. **Still one `room.glb`** (`landscape/v2/pack.mjs`): the props (plant prototypes, boulders, sites, cliffs) as
   meshes, quantised + meshopt; every data file a byte accessor named `mrLand:<file>` (WebP lossless for data,
   JPEG / lossy WebP for texture layers), listed with its MIME type in the root extras `mrLandscape`. No new media
   type, no new upload path; both GLTFLoaders now have the MeshoptDecoder. Every data PNG is opaque: a 2D-canvas
   decode premultiplies alpha and would wipe the colour where alpha is 0.
235. **Heights: Geoscience Australia's 5 m LiDAR DEM through its open WCS** (`DEM_LiDAR_5m_2025` GetCoverage, a
   plain GET; the CloudFront in front of services.ga.gov.au refuses curl's user agent, a generic browser one
   works). 1 m needs an ELVIS order (not done, James's rule). Cliffs the 5 m grid smears into slopes are cut back
   in by `coast.py` (seaward of each rocky lip down to platform level, the land behind squared up), and a modelled
   face (notch, foot, strata) stands on the line.
236. **The sea floor is WA Transport's LiDAR bathymetry survey, read off its colour image** (SLIP `WA_Bathymetry`
   layer 21): only the hill-shaded colour ramp is served openly, so depth = the hue, red at the waterline, green
   10 m and cyan 20 m where DoT's own depth-band polygons split best over the whole Cockburn Sound survey, linear
   between (Sentinel-2's Stumpf ratio rises with the hue: a cross-check, not the source). "Modelled from survey,
   ±1–2 m" in the scene notes.
237. **Sites are one spec for both the ground and the geometry** (`landscape/v2/peron-sites.json`): positions from
   OSM, sizes from the Commons photos with known objects for scale; `prep2.py` flattens pads, carves the gun pits
   and blocks pedestals / footprints from it, `build_v2.py` builds on the same heights, so the walker's ground
   matches the model.
238. **The walk on a landscape is a 0.5 m height-field grid shaped like `walk/grid.js`'s** (`walk/heightfield.js`),
   so slide / nearestWalkable / findPath work unchanged: blocked by slopes over 32°, the data's flags (fence,
   footprints, water over 0.6 m: a soft stop), site meshes between knee and head height, shrubs over 0.8 m and
   boulders over 0.45 m; paths always walkable. First person only (walk/flags.js). A walker stands on the ground
   under them; a peer's height is looked up locally (the protocol stays x / z), and a teleport or a server
   `correct` re-reads the floor after moving x / z.
239. **POIs are data with their sources** (`live.pois`, `<work>/pois.json`): a labelled dot over each, a card that
   opens as you walk up (or on a tap) with the facts and where they come from; a minimap in the walk (M). Facts
   only from named sources (Wikipedia "Peron Battery" / "Cape Peron", the battery's interpretive board, OSM, the
   LiDAR).
240. **Phones get a lighter tier** (`(pointer: coarse)`): plants drawn to 60 % of the distance and a coarser
   terrain LOD (~0.87 M triangles at ground level vs ~1.5 M). Headless Edge (this PC's GPU, CPU ÷4 at 390 px)
   holds the frame cap; a real phone GPU is not measured.
241. **A new version of a spot hides the old one when it goes live** (James, 2026-11-26): v1 Point Peron is hidden,
   not deleted, once v2 is live.

## SafeStyle HQ: the Main Floor + the Lunch Room joined (2026-12-03, LIVE)

242. **A place traced from photos + OpenStreetMap, no plan** (`memory-rooms-work/b-ab34452e-…/trace.py`): the plan
   frame IS the already-rendered Lunch Room's v1 frame (room origin pinned [0, 0]) so its 67 pieces keep their
   numbers; the outline / length / geo come from OSM way 1296989751 (15.6 × 36.1 m at the capture GPS). Only the two
   captured rooms are walled; the rest of the footprint is open slab (nothing invented).
243. **Joining a rendered box spot whose bespoke trims `wall_*` meshes**: `gable_roof` would cut the building's
   `wall__*` walls (same prefix), so the merge swaps it for `roof_frame` (trusses + gable glazing as free pieces,
   walls untouched) and the gable becomes the room ceiling in building.json. check-scene tests a box's corners and
   `at` against a raking ceiling: a roof-hugging piece gets a ridge-strip `footprint` and a box top at the ceiling
   over its `at`.
244. **Pro photos with straightened verticals** = pinhole, pitch 0, principal point shifted to row cy. Fitted per
   photo (VPs + a joint fit on the partition); scene cameras pitch to the centre ray (no shift in the schema), the
   compare renders use Blender `shift_y` (`09494d63-…/fit/mfcams.py`) so the overlay is exact.
245. **build_building honours `style.exposure`** (it passed only the mood to `auto_exposure`): a level whose
   three-quarter view is mostly unlit slab metered +1.69 EV and baked the interiors washed out; SafeStyle HQ uses
   mood overcast (no navy outer walls, DECISIONS 182) and −0.7. Builder change, uncommitted.

## Our Burger Feast: the first still life (2026-12-03, LIVE)

Spot `ba3114b5-…` (KFC Rockingham Beach): James + his mate's usual KFC order as a life-size table-top spot for AR.
Work notes in its `layout.md`; every item is a bespoke script on `bespoke/foodkit.py`.

246. **A still life is an exterior with `site.ground.finish: "none"`** (CONTRACTS.md 6.9), not a new kind: the scene,
   check-scene, push and viewer paths all stay the exterior ones. The plate becomes a shadow catcher in a `bake_only`
   collection (contact shadows + bounce in the bake, transparent hero), the GLB carries no ground, and `size` may drop
   to 0.2 m. Reason: in AR at life size a 2 m plate would cover the real table; the food has to stand on it.
247. **Spot page for a still life**: no walk-in (a 1.55 m walker in a 30 cm scene), AR life size only (1:20 of a meal
   is 3 cm). `isStillLife(scene)` in `lib/spots.js`; ArEntry takes `scales`.
248. **`bake.mjs --density`** (texels per metre for weight-1 faces, default 110). Food at 3000 on a 4096 atlas:
   12.9 k islands, 2934 tx/m, room.glb 6.7 MB, map.glb 1.5 MB, ~210 k triangles.
249. **Food under AgX**: lit food goes pastel (AgX desaturates bright saturated colour), so sampled photo colours are
   pushed one or two notches deeper and more saturated, with `style.exposure` −0.35 and no clear coat on wide
   surfaces (a coat mirrors the bright overcast world and pinks / greys the colour).
250. **Crumb that bakes**: a fried coating is a slab (flattened icosphere, wavy outline, craggy displacement) with a
   noise-warped Voronoi distance-to-edge pattern in colour + bump (unwarped, it reads as reptile scale), plus a few
   hundred flat-shaded flakes for the silhouette. Detail in the texture is cheap; geometry crags at 6 fillets are not.
251. **Glass over a baked liquid**: the PET shell gets `visible_shadow / visible_diffuse / visible_transmission`
   False, otherwise the drink bakes olive seen through Cycles glass; the viewer draws the shell see-through anyway.
252. **Packaging stays generic** (James's brief): red / white bands where the wordmarks run, an unlettered label and lid.

