// Apollo 13 lighting: launch day -> deep space -> dim capsule -> Mission Control -> golden reentry -> Pacific recovery.
import type {Tod} from '../../engine/look/look';

export const TOD: [number, Tod][] = [
  [0, 'day'],
  [7, 'workshop'],
  [15, 'workshop'],
  [25, 'workshop'],
  [36, 'golden'],
  [47, 'day'],
];

export const INTERIOR = {
  shots: ['crisis', 'lifeboat'],
  centre: [0, 0] as [number, number],
  pool: [0, 0, 0] as [number, number, number],
  lamp: [0, 2.6, 0] as [number, number, number],
  lampPt: [0, 2.5, 0] as [number, number, number],
  cool: [0, 2.2, -1.5] as [number, number, number],
  warm: [0, 2.6, 0.5] as [number, number, number],
};

/** Deep-space & emergency-power mood 0..1 */
export const MOOD = (f: number) => {
  if (f >= 210 && f < 450) return 0.85; // space explosion
  if (f >= 450 && f < 750) return 0.6;  // dim capsule crisis
  if (f >= 750 && f < 1080) return 0.35; // lifeboat & Mission Control
  return 0;
};
