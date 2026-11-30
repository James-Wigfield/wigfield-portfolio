/* ============================================================================
   HOUSE HORROR · PLAN — every word on the page except the build prompt
   (build-prompt.md is the source of truth for the build; this is the visual
   check of it). Australian English, short sentences, picture first.
   A third of Night 2's beats are deliberately missing: the build session
   writes them into a sealed file James doesn't read.
   ========================================================================== */

export const TITLE = 'Second Breath';
export const PITCH =
  'Every other house on your street has gone dark. Yours is the last one with someone still in it, and something outside has been practising how to be you.';

export const TABS = [
  { id: 'pitch', label: 'Pitch' },
  { id: 'night', label: 'The night' },
  { id: 'look', label: 'Look & sound' },
  { id: 'house', label: 'The house' },
  { id: 'build', label: 'Build plan' },
  { id: 'more', label: 'Three more ideas' },
];

/* ── 01 · pitch ─────────────────────────────────────────────────────────── */
export const KEY_ART = {
  slate: ['Board 01', 'Key art'],
  tag: 'Look test · Blender Cycles · not Unreal',
  marks: [
    { n: 1, x: 66, y: 46, t: 'Your house', d: 'The real geometry, from the Memory Rooms trace, seen from across the road.' },
    { n: 2, x: 62, y: 30, t: 'In your window', d: 'It stands in your lit bedroom, where you would stand.' },
    { n: 3, x: 40.5, y: 9, t: 'The last streetlight', d: 'The lights went out where it walked. This one is still on.' },
    { n: 4, x: 12, y: 30, t: 'Every other house', d: 'Dark, all of them. Nobody answers.' },
    { n: 5, x: 88, y: 12, t: 'The bush', d: 'It stands where the street used to end, and it comes one house closer each night.' },
  ],
};

export const BIG_CALLS = [
  { title: 'Set on your own street at 3 a.m.', tone: 'changed', tag: 'changed', why: 'A forest makes it a cabin in the woods. Your street makes it your home gone wrong, and gives clocks you can watch: streetlights going out where it walks, dogs going quiet. The forest comes back as the ending, when the bush takes the street one house a night.' },
  { title: 'It looks like you.', tone: 'go', why: 'At a distance it wears your hoodie and stands the way you stand. Up close it is a head too tall, its arms are a little long and it does not blink. Near-human, so a solo build can animate it.' },
  { title: 'It always gets in.', tone: 'go', why: 'Locks only decide where. It comes in where it last saw or heard you, and a lock click counts. Within 2 m it finds you in the dark, so hiding matters and there is no safe room.' },
  { title: 'It starts where you sit.', tone: 'go', why: 'Night 2 opens at your real desk, facing the way you face. With the opt-in mic, a cough or a creaking chair in your real room is a noise in the game.' },
  { title: 'The game never reads itself out.', tone: 'go', why: 'The phone shows the time, not a countdown. Beats move and shuffle every run, calm gaps are random, some silences are innocent, and a third of the beats are sealed, even from you.' },
  { title: 'Unreal 5.8, Blueprint only, one milestone per session.', tone: 'no', tag: 'blocked', why: 'Start from Epic’s Survival Horror template and rebuild the house from the Memory Rooms plan. The build needs about 22 GB free and C: has 14, so step 0 stops until that is fixed.' },
];

export const WHY_SCARY = [
  'You play it in the room it starts in, and it can hear that room.',
  'There is no safe strategy. It gets in every night, and never the same way twice.',
  'What it copies is you: your knock, your lock clicks, your routine.',
];

/* ── 02 · the night ─────────────────────────────────────────────────────── */
export const NIGHT_VIEWS = [
  { id: 'loop', label: 'Night loop' },
  { id: 'creature', label: 'The Understudy' },
  { id: 'verbs', label: 'Verbs' },
];

export const PHASES = [
  { id: 'wake', label: 'Wake', from: 0, to: 1.5 },
  { id: 'lock', label: 'Lock-up', from: 1.5, to: 6 },
  { id: 'contact', label: 'Contact', from: 6, to: 8 },
  { id: 'test', label: 'Testing', from: 8, to: 13 },
  { id: 'breach', label: 'In', from: 13, to: 14.5 },
  { id: 'hunt', label: 'Hunt', from: 14.5, to: 19.5 },
  { id: 'calm', label: 'Calm', from: 19.5, to: 21 },
  { id: 'dawn', label: 'Dawn', from: 21, to: 22 },
];

// each night is authored on its own: different peak counts and timings; Night 5 is the quietest
export const NIGHTS = [
  {
    n: 1, name: 'The street', mins: 15,
    teaches: 'Locks turn it away from a door. Lights show you.',
    it: 'Walks the street, knocks, tries handles. It gets in once, late, where it heard you.',
    keeps: 'Nothing yet.',
    world: 'The whole street, every other house dark.',
    curve: [[0, 10], [1.2, 14], [3.5, 22], [5.4, 26], [6.1, 48], [6.9, 30], [9.0, 34], [10.6, 58], [11.4, 40], [12.6, 44], [13.4, 30], [14.2, 18], [15, 8]],
    events: [[0.6, 'A handle downstairs, tried once'], [6.1, 'Three knocks at the front door'], [10.6, 'It is in the laundry'], [14.4, 'Magpies']],
  },
  {
    n: 2, name: 'The glass', mins: 22, slice: true,
    teaches: 'It gets in where it last heard you. Hiding.',
    it: 'Breaks glass where it saw you, or comes in where it last heard you. One copy: a lock click from a door you never touched.',
    keeps: 'The room it got into: lit, arranged, and off limits.',
    world: 'Streetlights go out where it walks.',
    curve: [[0, 30], [0.5, 52], [1.5, 30], [3.5, 26], [5.6, 46], [6.4, 32], [7.9, 58], [8.8, 40], [10.3, 66], [11.4, 46], [12.8, 84], [13.6, 70], [15.9, 82], [16.8, 58], [18.4, 94], [19.0, 50], [20.2, 36], [20.9, 64], [21.4, 22], [22, 8]],
    events: [[0.5, 'The roller door motor wakes you'], [5.6, 'A streetlight dies on its way past'], [7.9, 'A handle you locked rattles'], [10.3, 'A lock clicks on a door you never touched'], [12.8, 'It gets in where it last heard you'], [15.9, 'It searches your room'], [18.4, 'It stops a metre from your hiding place'], [20.9, 'Steps on the outside stair']],
    sealed: 3,
  },
  {
    n: 3, name: 'The copy', mins: 22,
    teaches: 'A copy comes from the wrong place.',
    it: 'Replays sounds it heard tonight. Runs the roller door while the power is on. Checks your last hiding place first.',
    keeps: 'A second room.',
    world: 'Low fog: four houses each way.',
    curve: [[0, 12], [2.0, 20], [3.1, 52], [4.0, 30], [6.6, 40], [7.3, 70], [8.2, 46], [9.9, 60], [11.8, 88], [12.7, 60], [14.9, 76], [15.6, 92], [16.4, 54], [19.1, 70], [20.0, 34], [22, 8]],
    events: [[3.1, 'Your knock, from the garage'], [7.3, 'The roller door lifts a metre'], [9.9, 'The steel stair rings: nobody on it'], [11.8, 'It gets in by the garage'], [15.6, 'It goes straight to last night’s hiding place'], [19.1, 'Your phone alarm, from the kitchen']],
  },
  {
    n: 4, name: 'The rehearsal', mins: 22,
    teaches: 'Your habits are used against you.',
    it: 'Tries the door you locked last, first. Ignores a lure used twice. Takes the outside stair and the porch roof.',
    keeps: 'Your bedroom. You wake on the couch.',
    world: 'Fog to your fence. Pale trunks where the neighbours were.',
    curve: [[0, 34], [1.0, 40], [2.6, 30], [4.4, 44], [5.2, 76], [6.1, 48], [8.3, 58], [9.0, 86], [9.8, 56], [12.5, 64], [13.3, 90], [14.2, 66], [17.4, 72], [18.3, 96], [19.2, 44], [22, 8]],
    events: [[0.4, 'Your bedroom, made up'], [5.2, 'It tries your last-locked door first'], [9.0, 'A shape on the porch roof, at the landing window'], [13.3, 'The balcony stacker'], [18.3, 'Your reflection, a step behind you']],
  },
  {
    n: 5, name: 'The last house', mins: 25,
    teaches: 'The rule it breaks.',
    it: 'Locks turn inside, one by one, in your order. One full view: dim, distant, still. At dawn it locks you out.',
    keeps: 'Everything.',
    world: 'No street. Pale bush to the horizon, every trunk leaning in.',
    curve: [[0, 18], [3.0, 24], [6.0, 30], [8.5, 46], [9.5, 32], [12.0, 36], [14.0, 58], [15.0, 40], [18.5, 44], [20.5, 78], [21.5, 52], [23.5, 30], [25, 14]],
    events: [[8.5, 'A lock turns. You didn’t touch it.'], [14.0, 'Another, in your order'], [20.5, 'The front door locks behind you'], [24.0, 'Dawn, on the street, looking in']],
  },
];

export const DIRECTOR = [
  { k: 'Stress', v: 'A 0–100 meter from how close it is, what you can see, its sounds at your ears and near misses. It decays, except while it is close.' },
  { k: 'Build', v: 'Let it press, and move the next beat toward the phase target.' },
  { k: 'Peak', v: 'Hold a real peak for 3–5 seconds.' },
  { k: 'Fade', v: 'Send it backstage: the roof space, the garage or the far side of the house. It walks there.' },
  { k: 'Relax', v: 'A random 20–70 seconds. The house keeps ticking.' },
  { k: 'Shuffle', v: 'Each beat moves by up to 75 seconds and the order shuffles within its phase, every run. Dawn comes within three minutes of 5:40.' },
  { k: 'Honest', v: 'It never knows where you are. The director reads your position only to measure stress, and hints a group of rooms at most. No teleports.' },
];

export const UNDERSTUDY = {
  slate: ['Board 03', 'The Understudy'],
  tag: 'Silhouette render · stand-in figure',
  marks: [
    { n: 1, x: 28, y: 33, t: 'Listening', d: 'A head taller than you, far too still, head tilted toward the glass.' },
    { n: 2, x: 47.7, y: 33, t: 'Rehearsing', d: 'It copies how you stand: empty hands held where your phone would be.' },
    { n: 3, x: 68.2, y: 34, t: 'Ducking', d: 'It has to bow under every 2.04 m door head.' },
    { n: 4, x: 90, y: 38, t: 'At the glass', d: 'Forehead almost on the pane, one hand flat on it. A breath mark at 2.1 m.' },
  ],
  facts: [
    { k: 'What', v: 'Something that learns a household until it can be that household. Every dark house on the street is one it already has.' },
    { k: 'Wants', v: 'Your part: to live in your house as you, doing your routine.' },
    { k: 'Looks', v: 'Like you at a distance: your hoodie, trackpants, socks. Up close it is 2.15 m, its arms are a little long and it does not blink.' },
    { k: 'Moves', v: 'Mostly still. Short bursts that copy how you just moved. It runs only for a few seconds after it sees you.' },
    { k: 'Sounds', v: 'Almost nothing of its own. Sometimes, a second breath in time with yours, a beat late.' },
    { k: 'When lit', v: 'It turns its face to the wall and holds still, the way you were standing.' },
  ],
};

export const RULES = [
  { n: 1, t: 'Locks turn it away from a door, not from the house.', d: 'It tries every handle. A rattle means it is there.' },
  { n: 2, t: 'Light shows you.', d: 'It sees into lit rooms from the street. In the dark it finds you only within about 2 m.' },
  { n: 3, t: 'It always gets in.', d: 'Where it last saw or heard you. A lock click is a sound too.' },
  { n: 4, t: 'It can use what the house can do.', d: 'While the power is on, the roller door works for it.' },
  { n: 5, t: 'It copies only what it heard tonight.', d: 'A copy comes from the wrong place: your knock from the garage, the stair ringing with nobody on it.' },
  { n: 6, t: 'It remembers, and it keeps.', d: 'It checks where it found you last, first. Each night it keeps one room.' },
];

export const RULES_NOTE = 'None of this is ever written in the game. You work it out, and one rule stays uncertain.';
export const BREAKS = 'On the last night it locks you out. Dawn finds you on the street with your phone raised for light, forehead almost on the glass, looking in at your own lit house while someone inside does your routine.';

export const HUNTS = [
  { k: 'Sight', v: 'Lit rooms and your torch, through glass. Within 2 m, in any light. Three rays (head, chest, feet), five times a second.' },
  { k: 'Hearing', v: 'Sound travels the house’s real door graph: an open door carries, glass passes the highs, a closed door muffles. What you hear is what it hears.' },
  { k: 'Memory', v: 'Your last hiding place, your locking order, lures used twice. Each new trick shows itself once, so you can tell it learned.' },
];

export const VERBS = [
  { v: 'Lock', feel: 'Hold 0.6 s. A heavy click you can do in the dark.', cost: 'The click is a sound. It hears it.', tone: 'maybe' },
  { v: 'Check', feel: 'Tap a handle. The rattle says locked.', cost: 'No list anywhere. You will check twice.', tone: 'go' },
  { v: 'Ease or slam', feel: 'Grab and drag the door. Speed is loudness.', cost: 'Easing is slow. Slamming is loud.', tone: 'maybe' },
  { v: 'Hold a door', feel: 'It shudders. You keep it shut.', cost: 'Now it knows exactly where you are.', tone: 'no' },
  { v: 'Listen', feel: 'Stop. Your breath quietens and the house leans in.', cost: 'You are standing still.', tone: 'go' },
  { v: 'Peek', feel: 'Lean, crack a door, part the blinds.', cost: 'In a lit room your face is what it sees.', tone: 'maybe' },
  { v: 'Hide', feel: 'Robes, under beds, the store, the pantry.', cost: 'It checks your last spot first.', tone: 'maybe' },
  { v: 'Hold breath', feel: 'The mix drops to your heartbeat.', cost: 'About 8 s, then a gasp.', tone: 'no' },
  { v: 'Run', feel: 'Heavy, weighted steps.', cost: 'The steel stair rings through the house.', tone: 'no' },
  { v: 'Torch', feel: 'A cold, narrow phone LED. No battery to manage.', cost: 'A beacon through glass, and its glare on the pane hides what is behind it.', tone: 'no' },
  { v: 'Lights', feel: 'Real switches where they really are.', cost: 'A lit room can be seen into from the street.', tone: 'maybe' },
  { v: 'Mic (opt-in)', feel: 'Your real room is part of the game.', cost: 'A cough is a noise.', tone: 'no' },
];

export const VERB_CALL = 'Doors are kinematic, not physics: grab, drag, and the speed sets the sound. You tune the feel numbers yourself. Locks are a hold that always works, because a fiddly lock under panic feels unfair.';

/* ── 03 · look & sound ──────────────────────────────────────────────────── */
export const LOOK_VIEWS = [
  { id: 'frames', label: 'Frames' },
  { id: 'proof', label: 'Look test' },
  { id: 'sound', label: 'Sound' },
];

export const FRAMES = [
  {
    id: 'play', label: 'In play',
    slate: ['Board 04', 'In play', 'Library hall'],
    tag: 'Paintover · Blender plate of the real hall',
    marks: [
      { n: 1, x: 9, y: 76, t: 'The phone', d: 'The only screen. Raise it and it shows the time, nothing else, and lights your face.' },
      { n: 2, x: 40, y: 64, t: 'Torch', d: 'A cold LED cone. Behind glass it is a beacon.' },
      { n: 3, x: 29, y: 50, t: 'Moonlight', d: 'The window seat is the only light you get for free.' },
      { n: 4, x: 44.5, y: 37, t: 'The end of the hall', d: 'The darkest part of the frame. Something stands in the bedroom doorway. You may not see it.' },
    ],
  },
  {
    id: 'hide', label: 'Hiding',
    slate: ['Board 05', 'Hiding', 'Under your bed'],
    tag: 'Blender plate · stand-in figure',
    marks: [
      { n: 1, x: 22, y: 28, t: 'The gap', d: 'The bed’s underside is your whole ceiling. You see the floor, and what stands on it.' },
      { n: 2, x: 59, y: 44, t: 'It has stopped', d: 'Socks on the carpet, a metre away, in the moonlight.' },
      { n: 3, x: 88, y: 22, t: 'Hold your breath', d: 'The mix drops to your heartbeat. No meter, no vignette.' },
      { n: 4, x: 86, y: 86, t: 'It remembers', d: 'Tomorrow night it checks under this bed first.' },
    ],
  },
  {
    id: 'title', label: 'Title',
    slate: ['Board 06', 'Title screen'],
    tag: 'Blender plate · type overlay',
    marks: [
      { n: 1, x: 26.5, y: 33, t: 'The last lit window', d: 'Yours, at the end of a dead street.' },
      { n: 2, x: 50, y: 30, t: 'The last streetlight', d: 'Every other one has gone out.' },
      { n: 3, x: 50, y: 83, t: 'Continue shows a date', d: 'Not “Night 3”. The nights are never numbered on screen.' },
    ],
  },
];

export const CAMERA = [
  { k: 'Camera', v: '82° field of view, eye at 1.65 m, a slight lag and breathing sway. A body you never see, except in night glass and shadows.' },
  { k: 'Exposure', v: 'Manual, per area. Dark stays dark: auto exposure would give the corners away.' },
  { k: 'Grade', v: 'A cold moon against one warm light. Fine grain, no chromatic aberration, low bloom, motion blur off.' },
  { k: 'Prompts', v: 'A small dot only when something can be used, and no prompts after the first time.' },
  { k: 'Avoid', v: 'Pumping exposure, lens dirt, VHS filters and empty showroom rooms. Real homes are cluttered.' },
];

export const PROOF = {
  views: [
    { id: 'street', label: 'The street', night: 'Night 2', alt: 'Look test: the house from across a dark suburban street at night, one streetlight on, the other houses dark, a figure standing in the lit upstairs window.', cap: 'From the kerb across the road. The figure is in your bedroom window.' },
    { id: 'landing', label: 'The landing', night: 'Night 2', alt: 'Look test: looking down from the landing into the double-height foyer; moonlight through the front door glass and a figure standing outside it.', cap: 'From the landing over the void. Moonlight through the sidelight, and someone at the door.' },
    { id: 'inside', label: 'The den', night: 'Night 5', alt: 'Look test: first person in the dark den, torch on the sofa, a figure in a hoodie outside the big glass doors with its hands held up as if holding a phone.', cap: 'First person in the den. It stands at the stacker with its hands held where a phone would be.' },
    { id: 'key', label: 'The bush', night: 'Night 5', alt: 'Look test: the house at night in a clearing of pale, leaning gum trees, one upstairs room lit.', cap: 'Night 5, when the street is gone and the bush leans in.' },
  ],
  showed: [
    'The traced house holds up as a night set, both levels and the roof, without rework.',
    'One cold source and one warm source read at once, and blockout neighbours are enough in fog.',
    'The figure works best behind glass or in a lit window. The landing frame is the scariest.',
  ],
  limits: [
    'Blender Cycles path tracing, not Unreal Lumen. Unreal has to earn this look again.',
    'Kit materials, procedural gums and blockout houses. No Megascans, no real PBR.',
    'The figure is a stand-in built from a skeleton, not the creature.',
  ],
  numbers: '8 frames at 1600 × 669, 256 samples, 10–30 s each on the RTX 5070 Ti. Scripts in tools/house-horror-plan/blender/.',
};

export const SOUND_LANES = [
  { id: 'room', label: 'Room tone', sub: 'fridge, fan, hot water', tone: 'warm', pts: [[0, 0.65], [5.4, 0.65], [5.6, 0.1], [5.9, 0.62], [9.6, 0.62], [9.8, 0.08], [10.1, 0.6], [12.6, 0.6], [12.8, 0.05], [13.2, 0.55], [17.9, 0.55], [18.1, 0.04], [18.6, 0.04], [18.8, 0.55], [22, 0.65]] },
  { id: 'settle', label: 'The house settling', sub: 'roof ticks, timber, the stair', tone: 'pale', spikes: [1.2, 2.9, 4.4, 7.1, 9.0, 11.7, 14.3, 16.9, 19.6, 21.0] },
  { id: 'street', label: 'The street', sub: 'dogs, a streetlight’s hum, a far road', tone: 'moon', pts: [[0, 0.5], [3, 0.55], [5.4, 0.45], [5.6, 0.2], [7.9, 0.15], [9, 0.05], [21, 0.05], [21.3, 0.8], [22, 0.6]] },
  { id: 'tells', label: 'Its tells', sub: 'a rattle, skin on glass, sometimes a second breath', tone: 'red', spikes: [0.5, 7.9, 12.8, 15.9, 16.6, 18.4, 20.9], big: [12.8] },
  { id: 'copies', label: 'The copy', sub: 'a lock click from a door you never touched', tone: 'red', spikes: [10.3], dashed: true },
  { id: 'you', label: 'Your body', sub: 'breath, steps, heartbeat', tone: 'pale', pts: [[0, 0.3], [0.8, 0.55], [2, 0.2], [6, 0.25], [7.9, 0.45], [10.3, 0.55], [12.8, 0.75], [15.9, 0.8], [18.4, 0.95], [19, 0.35], [21, 0.15], [22, 0.1]] },
];

export const SILENCES = [
  { from: 5.6, to: 5.9, innocent: true },
  { from: 9.8, to: 10.1, innocent: false },
  { from: 12.8, to: 13.2, innocent: false },
  { from: 18.1, to: 18.6, innocent: false },
];

export const SOUND_RULES = [
  { t: 'Record the real house.', d: 'Every door at three speeds, the steel stair tread by tread, the roller door, room tone at night, and each room’s own reverb.' },
  { t: 'A copy comes from the wrong place.', d: 'Your knock from the garage. The steel stair ringing with nobody on it. Real sounds always vary; the copy is the take it heard.' },
  { t: 'Sound follows the doors.', d: 'Binaural on headphones, routed through the real room graph, so a sound behind an open door comes from the doorway, not through the wall.' },
  { t: 'Silences are short.', d: '5–20 seconds, and one in three is innocent: the fridge compressor really does cycle off on its own.' },
];

/* ── 04 · the house ─────────────────────────────────────────────────────── */
export const HOUSE_VIEWS = [
  { id: 'board', label: 'The board' },
  { id: 'pipeline', label: 'Pipeline' },
];

export const BOARD_LAYERS = [
  { id: 'openings', label: 'Openings' },
  { id: 'routes', label: 'Its routes' },
  { id: 'hide', label: 'Hiding' },
];

export const OPENING_KINDS = [
  { c: 'glass', label: 'Glass slider', d: 'locks, breaks, walk-through' },
  { c: 'door', label: 'Outside door', d: 'locks' },
  { c: 'garage', label: 'Roller door', d: 'works for it while the power is on' },
  { c: 'window', label: 'Window it can reach', d: 'latches, breaks' },
  { c: 'high', label: 'Out of reach', d: 'seen through, not used' },
  { c: 'inner', label: 'Inside door', d: 'closes, never locks' },
  { c: 'open', label: 'Can’t be shut', d: 'no door at all' },
];

// game markers on the board: tests and climbs by opening id, hide spots by room
export const BOARD_MARKS = {
  routes: {
    loop: [[-1.0, -1.3], [10.7, -1.3], [10.7, 36.5], [-1.0, 36.5]],
    stair: [[1.2, -1.6], [1.2, 2.9]],
    climbs: [
      { id: 'void-front', label: 'Porch roof → landing window' },
      { id: 'ens-obs2', label: 'Garage roof → ensuite glass' },
      { stair: 'external', label: 'Outside stair → balcony' },
    ],
    tests: [
      { id: 'mp-stacker', n: 1, t: 'The den stacker, dark under the balcony' },
      { id: 'pass-sd2', n: 2, t: 'The courtyard slider' },
      { id: 'mp-slider', n: 3, t: 'The den slider to the alfresco' },
      { id: 'b3-win', n: 4, t: 'Your bedroom window on the side path' },
      { id: 'fam-stacker', n: 5, t: 'Up the outside stair to the balcony stacker' },
      { id: 'entry-door', n: 6, out: 0.45, t: 'The front door, under the streetlight' },
    ],
  },
  hide: [
    { room: 'james-bedroom', spots: ['robe', 'bed'] },
    { room: 'spare-bedroom', spots: ['robe'] },
    { room: 'james-dungeon', spots: ['cupboard'] },
    { room: 'laundry', spots: ['cupboard'] },
    { room: 'store-gf', spots: ['cupboard'] },
    { room: 'scullery', spots: ['cupboard'] },
    { room: 'master-bedroom', spots: ['bed'] },
    { room: 'dresser', spots: ['robe'] },
    { room: 'store-ff', spots: ['cupboard'] },
  ],
  sight: { from: [2.0, 25.6], level: 'first', seen: [[0.4, 22.15], [3.85, 22.15]], hidden: [[3.95, 22.3], [3.95, 28.5]] },
};

export const HOUSE_FACTS = [
  { t: '53 openings', d: '5 glass sliders, 10 windows it can reach, 16 out of reach, 3 outside doors and the roller, 15 inside doors, 3 gaps that can’t be shut.', tone: 'go' },
  { t: 'No loops inside', d: '21 rooms joined by 20 links: a tree. Every loop runs through glass or outside, so you can’t circle it. You hide.', tone: 'go' },
  { t: 'No safe room', d: 'Inside doors close but never lock, so the WC is not a fortress.', tone: 'go' },
  { t: 'A second way up', d: 'The tiled outside stair climbs from the back paving to the balcony and its 6.6 m glass stacker.', tone: 'no' },
  { t: 'The void works', d: 'From the foyer it sees the whole open edge of the landing. Crouch behind the low wall on the east side and you vanish.', tone: 'go' },
  { t: 'The porch roof', d: 'Standing on it, it can see the landing through the window over the front door.', tone: 'no' },
  { t: 'The power board', d: 'Checked: the real one isn’t in the garage. The game puts one there anyway, so the trip goes to the biggest opening.', tone: 'maybe' },
  { t: 'Real scale bites', d: 'Doors are 82 cm and the WC 72 cm: capsules of 25 cm radius and a navmesh cell of 5–10 cm, or nothing gets through.', tone: 'maybe' },
];

export const PIPELINE = [
  { who: 'claude', t: 'Manifest', d: 'building.json → game-manifest.json: every opening’s class, hinge, swing, rooms either side and outside zone; hide spots; the room graph that drives sound and hearing.', eff: '1 day', have: true },
  { who: 'blender', t: 'Game build', d: 'A new --game mode beside the Memory Rooms kit: no bake, no lights, 12 cm walls thickened about their centrelines, joinery with pivots at the hinge, everything named by its plan id.', eff: '3–5 days', have: false },
  { who: 'blender', t: 'FBX', d: 'Metres, Z-up, UCX_ collision boxes from the same wall grid, box-projected metre UVs for tiling materials. No image textures from the kit.', eff: '½ day', have: false },
  { who: 'unreal', t: 'Spawn', d: 'Python import, then a spawner reads the manifest and places a door, slider, window or hide-spot Blueprint at every opening.', eff: '2–4 days', have: false },
  { who: 'you', t: 'Materials', d: 'Megascans (free again) and a few kits you claim on Fab. Claude maps each kit material name to a master material.', eff: '2–4 days', have: false },
  { who: 'unreal', t: 'Light', d: 'Six rooms dressed for the slice, the rest blocked out. Lumen with hardware ray tracing, MegaLights for lamps and the torch.', eff: '1–2 weeks', have: false },
  { who: 'claude', t: 'Shots', d: 'Fixed cameras, frame sequences and a scripted playthrough, then a checklist critic. Your night playtest is the only pass.', eff: 'every round', have: false },
];

export const KIT_HAS = [
  'Walls with clean holes for every opening, floors, ceilings, both stairs and the roof',
  'Doors and windows as separate objects, named by wall and opening',
  'Material names that carry the colour, a clean key for game materials',
  'Furniture in 4 of 25 rooms',
];
export const KIT_NEEDS = [
  'Pivots at hinges and tracks (they sit at the world origin today)',
  'Real joinery: 2–4 panel sliders, cavity pockets, bi-folds, the roller door',
  'PBR materials (the kit’s node trees don’t export)',
  'Collision, and furniture for 21 rooms',
];

/* ── 05 · build plan ────────────────────────────────────────────────────── */
export const BUILD_VIEWS = [
  { id: 'slice', label: 'First slice' },
  { id: 'milestones', label: 'Risks' },
  { id: 'calls', label: 'Your calls' },
];

export const SLICE = {
  what: 'Night 2, “The glass”. It starts at your desk at 3 a.m. and runs to dawn: the whole house, the end of the street with the bush behind it, the Understudy, locking, glass and hiding.',
  done: [
    { t: 'Step 0 passes', d: 'At least 22 GB free (17 GB of build plus a 5 GB margin), the project opens, the Blueprint channel survives a restart, and a packaged build runs.' },
    { t: 'The house, at real scale', d: 'Both levels with collision, every doorway walkable including the WC. Six rooms furnished (den, your room, foyer, landing, living, main bedroom), the rest blocked out.' },
    { t: 'Every outside opening works', d: 'Lock, check, ease or slam, and break the glass.' },
    { t: 'It always gets in', d: 'Lock everything, lights off, stay silent: it still gets in, where it last heard you. Within 2 m it finds you in the dark.' },
    { t: 'It copies once', d: 'A lock click it heard, replayed from a door you never touched.' },
    { t: 'The director shuffles', d: 'Stress meter, build, peak, fade and relax; beats jittered and shuffled each run; all of it in a log.' },
    { t: 'You can hide', d: 'Six hide spots you have checked in the real house, hold breath and listen.' },
    { t: 'The street dies where it walks', d: 'Six dark generic houses, streetlights that go out where it passes, fog, pale gums at the end of the street.' },
    { t: 'You approved it', d: 'A creature turntable and walk before the slice; then you play it at night with headphones and fill in PLAYTEST.md. That is the only pass.' },
  ],
  tools: [
    { k: 'Control', v: 'Python remote execution, refusing any editor that isn’t the QuietHours project. Epic’s MCP plugin for Blueprint edits if Python can’t reach them.' },
    { k: 'Logic', v: 'Blueprints written as text through Epic’s Blueprint DSL, with every graph’s source kept in Tools/bp/ so a crash is a replay. The creature is a Blueprint state machine.' },
    { k: 'Assets', v: 'Headless Blender for the house and fixtures. Fab for trees, props and the creature’s base body.' },
    { k: 'Evidence', v: 'A shot runner that walks tagged cameras in the game, frame sequences rather than single stills, and WAV recordings measured for level.' },
    { k: 'Pace', v: 'One milestone per session, a wall-clock stop, and HANDOFF.md so the next session picks up where this one stopped.' },
  ],
};

export const MILESTONES = [
  { id: 'M0', t: 'Gate', d: 'Disk, project, Blueprint channel, packaging smoke test.', who: 'you', wk: 'day 1', span: [0, 0.35] },
  { id: 'M1', t: 'House', d: 'The --game export, import, collision, walk it.', who: 'claude', wk: 'wk 1–2', span: [0.35, 2] },
  { id: 'M2', t: 'Doors', d: 'Every opening as an actor: lock, drag, break. You test the door feel.', who: 'claude', wk: 'wk 2–3', span: [1.6, 3] },
  { id: 'M3', t: 'It walks', d: 'Base body dressed as you, your phone-video clips retargeted, on the navmesh.', who: 'claude', wk: 'wk 3–4', span: [2.6, 4] },
  { id: 'M4', t: 'Slice', d: 'Director, hiding, the street, lighting. Playable. You play it at night.', who: 'claude', wk: 'wk 4–6', span: [3.6, 6] },
  { id: 'M5', t: 'Sound', d: 'Recording day, then MetaSounds and each room’s reverb.', who: 'you', wk: 'wk 6–7', span: [5.6, 7] },
  { id: 'M6', t: '5 nights', d: 'Copies, learning, kept rooms, the power trip, the last house.', who: 'claude', wk: 'wk 7–11', span: [6.6, 11] },
  { id: 'M7', t: 'Polish', d: 'Furnish every room, wear pass, night playtests.', who: 'you', wk: 'wk 11–14', span: [10.6, 14] },
];

export const RISKS = [
  { t: 'Disk', d: 'Likely 17 GB, as much as 43 GB. C: has 14 GB. Free about 20 GB first (old Portara copies), or the build stops at step 0.', tone: 'no' },
  { t: 'Driving the wrong editor', d: 'Portara’s ue.py takes the first editor that answers, and the Portara projects answer on the same address. The build must refuse any node that isn’t QuietHours, on its own port.', tone: 'no' },
  { t: 'The Blueprint channel', d: 'In Portara, Blueprint edits went through MCP, which drops on every editor restart. Prove a channel that survives at step 0, and keep every graph as text.', tone: 'no' },
  { t: 'The compiler', d: 'The installed MSVC is on Unreal 5.8’s banned list: no C++, no extra runtime plugins. Drop the template’s StateTree plugin and package again after every plugin change.', tone: 'maybe' },
  { t: 'Claude can’t hear or flinch', d: 'It can measure levels, not fear. The checklist critic catches cheapness; your night playtest is the only pass.', tone: 'no' },
  { t: 'Creature motion', d: 'A base body in your clothes, poses keyed by script, and short body clips you film on your phone. Bespoke creature animation is out of reach.', tone: 'maybe' },
  { t: 'Thin walls and dark noise', d: 'The kit’s 9 cm walls leak light in software Lumen, and dark Lumen shimmers. 12 cm game walls, hardware ray tracing, evidence from the game view.', tone: 'maybe' },
];

export const QUESTIONS = [
  { q: 'Free about 20 GB on C: before the build?', rec: 'Yes. Archive the older Portara copies and keep the latest and the pristine one. Nothing starts without it.' },
  { q: 'Where do you sit to play, and which way do you face?', rec: 'The den desk, if that’s where you play. Night 2 starts there.' },
  { q: 'Turn on the mic?', rec: 'Yes, opt-in, calibrated to your room’s silence on the first screen.' },
  { q: 'A private “home layer”?', rec: 'Yes: a git-ignored sublevel with your real things in it, never packaged. The shared build stays generic.' },
  { q: 'Your robe doors: mirrored?', rec: 'Check. If they are, the scare is the mirror, not the gap.' },
  { q: 'Will you create the Unreal project?', rec: 'Yes: New Project → Games → First Person → Blueprint → Survival Horror. Two minutes.' },
  { q: 'Which budget?', rec: 'About A$150: Nanite gum trees, a base body to dress, and a human foley library (socks on timber, cloth, breath) instead of creature growls.' },
  { q: 'A recording day, and six phone clips of you moving?', rec: 'Yes: one night and one quiet day, a 32-bit float recorder or a raw phone app, and you acting the bow, the tilt and the phone stance.' },
  { q: 'Keep the title?', rec: 'Second Breath, after its one honest tell. Considered: Quiet Hours, Off the Latch.' },
];

/* ── 06 · three more ideas ──────────────────────────────────────────────── */
export const IDEAS = [
  {
    id: 'penthouse',
    label: 'Level 88',
    whose: 'Your idea',
    hook: 'Your upstairs, 88 floors above a city that never sleeps.',
    cap: 'Your real upstairs from the Memory Rooms model at 1 a.m., above a procedural city of 9,800 towers. Blender Cycles look test, not Unreal.',
    experience: 'The living room, library hall and balcony at the top of a tower. Rain on the glass, the city far below, and the light following your real clock and weather. You load it at 1 a.m. and live there for a while.',
    hard: 'Restraint. Most cyberpunk renders are neon soup; this needs real architecture and one magenta sign, not fifty. Epic’s City Sample is over 100 GB, far past this disk.',
    more: 'Same --game house export, upper level only. A rain-on-glass material, sky and fog driven by your time zone, a skyline from City Sample or a baked backplate.',
  },
  {
    id: 'music',
    label: 'House music',
    whose: 'New',
    hook: 'Your house as an instrument: every room a reverb.',
    experience: 'A web toy and a reverb pack. Drag a sound through the 3D house and hear it change from room to room: tight in the WC, warm in the den, long up the foyer void. Then load the same rooms as reverbs for your DJ sets.',
    hard: 'Clean captures (a decent speaker, a quiet night, careful deconvolution) and blending between rooms without clicks.',
    more: 'A sine sweep in each room becomes an impulse response, the sound of that room. Web Audio convolution plus the Memory Rooms model, routed through the real door graph. The recordings come from the horror game’s recording day.',
  },
  {
    id: 'palace',
    label: 'Memory palace',
    whose: 'New',
    hook: 'Revise by walking your own house.',
    experience: 'The oldest memory trick: put each idea somewhere you know by heart. Backprop waits at the stair foot, attention by the fridge, the VAE loss in the robe. On exam morning you walk the route in your head.',
    hard: 'Making recall active, not a tour: the card stays hidden until you say the answer out loud.',
    more: 'The Memory Rooms walk mode, cards pinned to furniture, one route per unit, and spaced repetition that sends you to the places you keep forgetting. It plugs into the Gradient Arcade decks.',
  },
];

export const PALACE_ROUTE = [
  { room: 'foyer', n: 1, t: 'Backprop' },
  { room: 'passage-gf', n: 2, t: 'Attention' },
  { room: 'james-dungeon', n: 3, t: 'VAE loss' },
  { room: 'laundry', n: 4, t: 'Q-learning' },
  { room: 'james-bedroom', n: 5, t: 'Dropout' },
];
