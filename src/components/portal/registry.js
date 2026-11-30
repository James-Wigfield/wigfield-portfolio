/* ============================================================================
   PORTAL — MODULE REGISTRY
   ----------------------------------------------------------------------------
   The portal renders one tab per entry in MODULES. The sidebar is organised
   into the fixed life-area SECTIONS below; a module joins a section by setting
   its `group` to that section's name. Adding a NEW tool is two steps — nothing
   in the layout changes:

     1. Create a component file, e.g. ./modules/MyTool.jsx
            export default function MyTool() { return <div className="pt-module">…</div>; }
     2. Add one entry below:
            { id: 'mytool', label: 'My Tool', icon: 'business',
              group: 'Business', component: MyTool }

   Module fields:
     id        unique slug (used for the active-tab key)
     label     tab text
     icon      name of an icon in ./icons.jsx (single-colour SVG — never emoji)
     group     section heading (must match a SECTIONS name). Omit for an
               ungrouped top item (e.g. the Overview).
     system    OPTIONAL — true pins the tool to the "System" utility cluster at
               the bottom of the sidebar, outside the life-area sections.
     component the React component to render in the content area

   SECTIONS is the source of truth for sidebar order + section icons. A section
   with no modules still renders (collapsed-friendly, "no tools yet") so the
   structure is visible and future-proof.
   ========================================================================== */

import Overview from './modules/Overview';
import HonoursTracker from './modules/HonoursTracker';
import BuildFlow from './modules/BuildFlow';
import TrainingReadiness from './modules/TrainingReadiness';
import ModelTraining from './modules/ModelTraining';
import TrainingRuns from './modules/TrainingRuns';
import MetricsTotalSeg from './modules/MetricsTotalSeg';
import Run5Handoff from './modules/Run5Handoff';
import DeepLearningLecture1 from './modules/deep-learning/lecture1/Lecture1';
import DeepLearningLecture2 from './modules/deep-learning/lecture2/Lecture2';
import DeepLearningLecture3 from './modules/deep-learning/lecture3/Lecture3';
import DeepLearningLectures12Refresher from './modules/deep-learning/lectures1-2-refresher/Lectures12Refresher';
import DeepLearningLecture3Study from './modules/deep-learning/lecture3-study/Lecture3Study';
import DeepLearningLecture4Study from './modules/deep-learning/lecture4-study/Lecture4Study';
import DeepLearningLecture5Study from './modules/deep-learning/lecture5-study/Lecture5Study';
import DeepLearningLecture67Study from './modules/deep-learning/lecture6-7-study/Lecture67Study';
import DeepLearningLecture8Study from './modules/deep-learning/lecture8-study/Lecture8Study';
import DeepLearningLecture9Study from './modules/deep-learning/lecture9-study/Lecture9Study';
import DeepLearningExamPractice from './modules/deep-learning/exam-practice/ExamPractice';
import DeepLearningTrickyTopics from './modules/deep-learning/tricky-topics/TrickyTopics';
import DeepLearningGame from './modules/deep-learning/game/Game';
import DeepLearningArcade from './modules/deep-learning/arcade/Arcade';
import DeepLearningCodeLab from './modules/deep-learning/codelab/CodeLab';
import DeepLearningProject2 from './modules/deep-learning/project2/Project2';
import MambaUpdates from './modules/MambaUpdates';
import HpcSetup from './modules/HpcSetup';
import LossCheck from './modules/LossCheck';
import SelectiveScan from './modules/SelectiveScan';
import ShapeTracer from './modules/ShapeTracer';
import CodeVisualiser from './modules/CodeVisualiser';
import Presentations from './modules/Presentations';
import PsmaMotion from './modules/psma-motion/PsmaMotion';
import PsmaAppGuide from './modules/psma-app-guide/PsmaAppGuide';
import Syllabite from './modules/Syllabite';
import SyllabitePhase3 from './modules/SyllabitePhase3';
import SyllabiteGTM from './modules/SyllabiteGTM';
import SyllabiteFeedback from './modules/SyllabiteFeedback';
import CodebaseTracker from './modules/CodebaseTracker';
import CodebaseWorkspace from './modules/CodebaseWorkspace';
import VisualiserMcpPlan from './modules/VisualiserMcpPlan';
import WallArt from './modules/WallArt';
import PixelGifStudio from './modules/PixelGifStudio';
import PdReader from './modules/PdReader';
import DeckStudio from './modules/DeckStudio';
import PaperReader from './modules/paper-reader/PaperReader';
import ArtificialLife from './modules/ArtificialLife';
import ProjectorLife from './modules/projector-life/ProjectorLife';
import PortaraBusinessPlan from './modules/PortaraBusinessPlan';
import PortaraPricing from './modules/PortaraPricing';
import PortaraPlatform from './modules/PortaraPlatform';
import PortaraMotion from './modules/PortaraMotion';
import AmericaFirstPlan from './modules/america/AmericaFirstPlan';
import BaristaGuide from './modules/barista/BaristaGuide';
import SpectaSelecta from './modules/specta-selecta/SpectaSelecta';
import SpectaSelectaNext from './modules/specta-selecta-next/SpectaSelectaNext';
import MemoryRoomsPlan from './modules/memory-rooms-plan/MemoryRoomsPlan';
import DreamRoomsPlan from './modules/dream-rooms-plan/DreamRoomsPlan';
import HouseHorrorPlan from './modules/house-horror-plan/HouseHorrorPlan';
import IdeaLabPlan from './modules/idea-lab-plan/IdeaLabPlan';
import DevSetup from './modules/dev-setup/DevSetup';
import Resume from './modules/resume/Resume';
import SkippersForms from './modules/skippers/SkippersForms';
import BackendSetup from './modules/BackendSetup';
import GifBackend from './modules/GifBackend';
import WorkersDeployPlaybook from './modules/WorkersDeployPlaybook';
import Fig34Architecture from './modules/fig34-architecture/Fig34Architecture';
import DissertationDiff from './modules/dissertation-diff/DissertationDiff';
import SeminarDecks from './modules/seminar-decks/SeminarDecks';

// Ordered life-area sections — each may hold zero or more modules.
export const SECTIONS = [
  { name: 'University',  icon: 'university',  blurb: 'Degree, honours & coursework' },
  { name: 'Deep Learning', icon: 'network',   blurb: 'CITS5017 · interactive lectures' },
  { name: 'Syllabite',   icon: 'syllabite',   blurb: 'EdTech venture' },
  { name: 'Portara',     icon: 'portara',     blurb: 'Custom portals · MCP · agents' },
  { name: 'Business',    icon: 'business',    blurb: 'Ventures & R&D' },
  { name: 'Personal',    icon: 'personal',    blurb: 'Life, goals & admin' },
  { name: 'America',     icon: 'compass',     blurb: 'Dec–Jan snow & road trip' },
  { name: 'Investments', icon: 'investments', blurb: 'Portfolio & assets' },
];

export const MODULES = [
  {
    id: 'overview',
    label: 'Overview',
    icon: 'overview',
    component: Overview,
  },
  {
    id: 'honours-tracker',
    label: 'Honours Tracker',
    icon: 'honours',
    group: 'University',
    component: HonoursTracker,
  },
  {
    id: 'build-flow',
    label: 'Build Flow',
    icon: 'workspace',
    group: 'University',
    component: BuildFlow,
  },
  {
    id: 'training-readiness',
    label: 'Training Readiness',
    icon: 'flask',
    group: 'University',
    component: TrainingReadiness,
  },
  {
    id: 'model-training',
    label: 'Model & Training',
    icon: 'cube',
    group: 'University',
    component: ModelTraining,
  },
  {
    id: 'training-runs',
    label: 'Training Runs',
    icon: 'chart',
    group: 'University',
    component: TrainingRuns,
  },
  {
    id: 'metrics-totalseg',
    label: 'Metrics & TotalSeg',
    icon: 'shield',
    group: 'University',
    component: MetricsTotalSeg,
  },
  {
    id: 'run5-handoff',
    label: 'Run 5 Handoff',
    icon: 'compass',
    group: 'University',
    component: Run5Handoff,
  },
  {
    id: 'dl-lecture-1',
    label: 'Lecture 1 · Intro to ANNs',
    icon: 'network',
    group: 'Deep Learning',
    component: DeepLearningLecture1,
  },
  {
    id: 'dl-lecture-2',
    label: 'Lecture 2 · Training DNNs',
    icon: 'network',
    group: 'Deep Learning',
    component: DeepLearningLecture2,
  },
  {
    id: 'dl-lecture-3',
    label: 'Lecture 3 · CNNs',
    icon: 'network',
    group: 'Deep Learning',
    component: DeepLearningLecture3,
  },
  { id: 'dl-lectures-1-2-refresher', label: 'Lectures 1–2 · Refresher (Study)', icon: 'network', group: 'Deep Learning', component: DeepLearningLectures12Refresher },
  {
    id: 'dl-lecture-3-study',
    label: 'Lecture 3 · CNNs (Study)',
    icon: 'network',
    group: 'Deep Learning',
    component: DeepLearningLecture3Study,
  },
  { id: 'dl-lecture-4-study', label: 'Lecture 4 · RNNs (Study)', icon: 'network', group: 'Deep Learning', component: DeepLearningLecture4Study },
  { id: 'dl-lecture-5-study', label: 'Lecture 5 · Autoencoders (Study)', icon: 'network', group: 'Deep Learning', component: DeepLearningLecture5Study },
  { id: 'dl-lecture-6-7-study', label: 'Lectures 6–7 · AEs & GANs (Study)', icon: 'network', group: 'Deep Learning', component: DeepLearningLecture67Study },
  { id: 'dl-lecture-8-study', label: 'Lecture 8 · Transformers (Study)', icon: 'network', group: 'Deep Learning', component: DeepLearningLecture8Study },
  { id: 'dl-lecture-9-study', label: 'Lecture 9 · Reinforcement Learning (Study)', icon: 'network', group: 'Deep Learning', component: DeepLearningLecture9Study },
  { id: 'dl-exam-practice', label: 'Exam Practice', icon: 'notebook', group: 'Deep Learning', component: DeepLearningExamPractice },
  { id: 'dl-tricky-topics', label: 'Tricky Topics', icon: 'notebook', group: 'Deep Learning', component: DeepLearningTrickyTopics },
  {
    id: 'dl-game',
    label: 'Scrolls · 3D',
    icon: 'network',
    group: 'Deep Learning',
    component: DeepLearningGame,
  },
  { id: 'dl-arcade', label: 'Gradient Arcade', icon: 'network', group: 'Deep Learning', component: DeepLearningArcade },
  {
    id: 'dl-code-lab',
    label: 'Code Lab',
    icon: 'codebase',
    group: 'Deep Learning',
    component: DeepLearningCodeLab,
  },
  { id: 'dl-project-2', label: 'Project 2', icon: 'notebook', group: 'Deep Learning', component: DeepLearningProject2 },
  {
    id: 'hpc-setup',
    label: 'HPC Setup',
    icon: 'compass',
    group: 'University',
    component: HpcSetup,
  },
  {
    id: 'mamba-updates',
    label: 'Mamba Updates',
    icon: 'mamba',
    group: 'University',
    component: MambaUpdates,
  },
  {
    id: 'loss-check',
    label: 'Loss Check',
    icon: 'check',
    group: 'University',
    component: LossCheck,
  },
  {
    id: 'selective-scan',
    label: 'Selective Scan',
    icon: 'flask',
    group: 'University',
    component: SelectiveScan,
  },
  {
    id: 'shape-tracer',
    label: 'Shape Tracer',
    icon: 'cube',
    group: 'University',
    component: ShapeTracer,
  },
  {
    id: 'code-visualiser',
    label: 'Code Visualiser',
    icon: 'codebase',
    group: 'University',
    component: CodeVisualiser,
  },
  {
    id: 'presentations',
    label: 'Presentations',
    icon: 'presentation',
    group: 'University',
    component: Presentations,
  },
  {
    id: 'psma-motion',
    label: 'PSMA Motion',
    icon: 'play',
    group: 'University',
    component: PsmaMotion,
  },
  {
    id: 'psma-app-guide',
    label: 'PSMA App Guide',
    icon: 'compass',
    group: 'University',
    component: PsmaAppGuide,
  },
  {
    id: 'syllabite',
    label: 'Overview',
    icon: 'syllabite',
    group: 'Syllabite',
    component: Syllabite,
  },
  {
    id: 'syllabite-phase3',
    label: 'Phase 3 · Accounts & AI',
    icon: 'flask',
    group: 'Syllabite',
    component: SyllabitePhase3,
  },
  {
    id: 'syllabite-gtm',
    label: 'Go-to-Market',
    icon: 'investments',
    group: 'Syllabite',
    component: SyllabiteGTM,
  },
  {
    id: 'syllabite-feedback',
    label: 'Feedback',
    icon: 'feedback',
    group: 'Syllabite',
    component: SyllabiteFeedback,
  },
  {
    id: 'portara-business-plan',
    label: 'Business Plan',
    icon: 'investments',
    group: 'Portara',
    component: PortaraBusinessPlan,
  },
  {
    id: 'portara-pricing',
    label: 'Pricing Strategy',
    icon: 'business',
    group: 'Portara',
    component: PortaraPricing,
  },
  {
    id: 'portara-platform',
    label: 'Platform Architecture',
    icon: 'cloud',
    group: 'Portara',
    component: PortaraPlatform,
  },
  {
    id: 'portara-motion',
    label: 'Motion Design',
    icon: 'art',
    group: 'Portara',
    component: PortaraMotion,
  },
  {
    id: 'codebase-tracker',
    label: 'Codebase Visualizer',
    icon: 'codebase',
    group: 'Business',
    component: CodebaseTracker,
  },
  {
    id: 'codebase-workspace',
    label: 'Visualizer · Live',
    icon: 'workspace',
    group: 'Business',
    component: CodebaseWorkspace,
  },
  {
    id: 'visualiser-mcp-plan',
    label: 'Visualiser · MCP Plan',
    icon: 'link',
    group: 'Business',
    component: VisualiserMcpPlan,
  },
  {
    id: 'wall-art',
    label: 'Wall Art',
    icon: 'art',
    group: 'Personal',
    component: WallArt,
  },
  {
    id: 'pixel-gif',
    label: 'Pixel-Art GIF Studio',
    icon: 'pixel',
    group: 'Personal',
    component: PixelGifStudio,
  },
  {
    id: 'pd-reader',
    label: 'PD Reader Plan',
    icon: 'eye',
    group: 'Personal',
    component: PdReader,
  },
  {
    id: 'deck-studio',
    label: 'Deck Studio',
    icon: 'deck',
    group: 'Personal',
    component: DeckStudio,
  },
  {
    // Deep-linked by the MCP: /portal/paper-rsvp/<paperId> (id must not change).
    id: 'paper-rsvp',
    label: 'RSVP Papers',
    icon: 'rsvp',
    group: 'Personal',
    component: PaperReader,
  },
  {
    // Deep-linked: /portal/barista-guide/<tab>, /portal/barista-guide/deep-clean/<step> (id must not change).
    id: 'barista-guide',
    label: 'Barista · Machine Care',
    icon: 'cup',
    group: 'Personal',
    component: BaristaGuide,
  },
  {
    // Desktop app releases + install steps. Deep-linked: /portal/specta-selecta/<tab> (id must not change).
    id: 'specta-selecta',
    label: 'Specta Selecta',
    icon: 'record',
    group: 'Personal',
    component: SpectaSelecta,
  },
  {
    // The desktop app's next-update plan: a private page, loaded after sign-in (see the module). Deep-linked: /portal/specta-selecta-next/<tab>.
    id: 'specta-selecta-next',
    label: 'Specta Selecta · Next update',
    icon: 'compass',
    group: 'Personal',
    component: SpectaSelectaNext,
  },
  {
    // Plan + build prompt for the /memories tool. Deep-linked: /portal/memory-rooms-plan/<tab>.
    id: 'memory-rooms-plan',
    label: 'Memory Rooms · Plan',
    icon: 'cube',
    group: 'Personal',
    component: MemoryRoomsPlan,
  },
  {
    // Plan + build prompt for the /dreams tool. Deep-linked: /portal/dream-rooms-plan/<tab>.
    id: 'dream-rooms-plan',
    label: 'Dream Rooms · Plan',
    icon: 'moon',
    group: 'Personal',
    component: DreamRoomsPlan,
  },
  {
    // Plan + build prompt for a first-person horror game set in the house (Unreal 5.8). Deep-linked: /portal/house-horror-plan/<tab>.
    id: 'house-horror-plan',
    label: 'Second Breath · Plan',
    icon: 'nighthouse',
    group: 'Personal',
    component: HouseHorrorPlan,
  },
  {
    // Plan for Idea Lab: a standard plan format + visual kit + a planning skill with a sub-agent team.
    // One styled scroll; deep-linked: /portal/idea-lab-plan/<chapter id>.
    id: 'idea-lab-plan',
    label: 'Idea Lab · Plan',
    icon: 'drafting',
    group: 'Personal',
    component: IdeaLabPlan,
  },
  {
    // Home-PC dev workflow plan (layout, start-dev launch, mouse, terminal). Deep-linked: /portal/dev-setup/<tab>.
    id: 'dev-setup',
    label: 'Dev Setup · Home PC',
    icon: 'monitors',
    group: 'Personal',
    component: DevSetup,
  },
  {
    // CV as an A4 document with Export PDF; v2 (default) and v1. Deep-linked: /portal/resume/v1 (id must not change).
    id: 'resume',
    label: 'Resume',
    icon: 'resume',
    group: 'Personal',
    component: Resume,
  },
  {
    // WA DoT skipper's ticket forms (eyesight/medical + under-18 consent) filled as a worked example.
    // Deep-linked: /portal/skippers/eyesight (default) · /portal/skippers/consent (id must not change).
    id: 'skippers',
    label: 'Skippers · Forms',
    icon: 'anchor',
    group: 'Personal',
    component: SkippersForms,
  },
  {
    id: 'artificial-life',
    label: 'Artificial Life',
    icon: 'specimen',
    group: 'Personal',
    component: ArtificialLife,
  },
  {
    // 3-D visualiser: artificial life projection-mapped onto the She'd. Module in ./modules/projector-life/.
    id: 'projector-life',
    label: 'Projector Life',
    icon: 'projector',
    group: 'Personal',
    component: ProjectorLife,
  },
  {
    id: 'america-first-plan',
    label: 'First Plan',
    icon: 'map',
    group: 'America',
    component: AmericaFirstPlan,
  },
  {
    id: 'backend-setup',
    label: 'Backend Setup',
    icon: 'backend',
    system: true,
    component: BackendSetup,
  },
  {
    id: 'gif-backend',
    label: 'GIF → Supabase & MCP',
    icon: 'link',
    system: true,
    component: GifBackend,
  },
  {
    id: 'workers-deploy-playbook',
    label: 'Workers Deploy Playbook',
    icon: 'cloud',
    system: true,
    component: WorkersDeployPlaybook,
  },
  { id: 'fig34-architecture', label: 'Fig 3.4 · Architecture', icon: 'network', group: 'University', component: Fig34Architecture },
  {
    // Local only: the page renders come from tools/dissertation-diff/build.py.
    id: 'dissertation-red-pen',
    label: 'Dissertation · Red Pen',
    icon: 'edit',
    group: 'University',
    component: DissertationDiff,
  },
  // Drop new tools here — set `group` to a SECTIONS name (no other file changes).
  { id: 'seminar-decks', label: 'Seminar · Three Decks', icon: 'presentation', group: 'University', component: SeminarDecks },
];
