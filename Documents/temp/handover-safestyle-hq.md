# Handover · SafeStyle HQ (Memory Rooms) · 2026-12-03

## State: LIVE
- Place **SafeStyle HQ** `ab34452e-ea5f-42f2-9adb-0fce235c9cdb`, plan v1: https://jameswigfield.com/memories/b/ab34452e-ea5f-42f2-9adb-0fce235c9cdb
- **Main Floor** `09494d63-a61b-4edb-8094-59531583b469`: rendered from 6 pro photos (photo 7 is a copy of 2) + James's sketch.
- **Lunch Room** `b1f26f03-0316-4f9d-b180-0740a0f7df82`: joined to the place (scene v1 → v2). The old live version is in its `backup-v1/`.
- **Board Room**: in the place's sketch, not captured yet. James wants it rendered with its door open into the office.

## Where things are (`memory-rooms-work/`, gitignored)
- `b-ab34452e-…/trace.py` → `building.json` (run it, never hand-edit). Plan frame = the Lunch Room's frame. Footprint from OSM way 1296989751.
- `09494d63-…/gen_scene.py` → `scene.json`. Its `layout.md` has the sources and layout.
- Main Floor's bespoke pieces live in its `bespoke/` folder: bench_desk, planter_box, office_row, cloud, tray, roof_frame (+ decals, sock_duct).
- Photo fit: `fit/cam.py`, `fit/vps.py`, `fit/fit_lunch.py`, `fit/cams_f.py`. `fit/mfcams.py` renders the photo cameras with the photos' shifted lens. Compare rounds are in `cmp1–3/`.
- `b1f26f03-…/to_v2.py` turns the Lunch Room's v1 backup into its v2 scene.
- `b-ab34452e-…/herocut.py <spot> <w> <d> [ids to hide]` makes a room's map card. The Main Floor uses `10.85 15.76 block_n,block_e`.

## Rebuild / republish
```
python memory-rooms-work/b-ab34452e-…/trace.py
python memory-rooms-work/09494d63-…/gen_scene.py
node tools/memory-rooms/build-building.mjs ab34452e-ea5f-42f2-9adb-0fce235c9cdb --samples 128 --atlas 2048   # ~16 min bake
blender -b --factory-startup --python memory-rooms-work/b-ab34452e-…/herocut.py -- <spot dir> <w> <d>
MEMORIES_API=https://jameswigfield.com MEMORIES_PASSWORD=memories node tools/memory-rooms/push-building.mjs ab34452e-ea5f-42f2-9adb-0fce235c9cdb --rooms --live
```

## Uncommitted
- `tools/memory-rooms/blender/build_building.py`: a level's auto-exposure now gets the place's `style.exposure`.
- `tools/memory-rooms/DECISIONS.md`: entries 242–245.

## Known gaps
- Photo 1 shows no sofa where photos 3 and 4 have one; I went with 3 and 4.
- The offices may be deeper than the 2.45 m in the sketch.
- About 60 % of the building is empty floor until more rooms are captured.
- The building is lit with mood overcast + exposure −0.7. Sunny lighting bakes the outside walls navy.

Vault: `03-Dev-Logs/2026-12-03-memory-rooms-safestyle-hq.md`.
