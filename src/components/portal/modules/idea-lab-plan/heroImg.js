/* The specimen's Cycles still (tools/idea-lab-plan/blender/render.sh writes it).
   Optional, so a fresh clone without the WebP still builds. */
const STILLS = import.meta.glob('./specimen/*.webp', { eager: true, import: 'default' });
export const HERO_IMG = STILLS['./specimen/proof-hero.webp'];
