// Story light: 1918 Paris dusk -> night raid -> workshop pitch/build -> midnight decoy trap -> golden dawn payoff.
import type {Tod} from '../../engine/look/look';
import {SHOT_REAL as R} from './timeline';

export const TOD: [number, Tod][] = [
  [0, 'golden'],
  [R.problem, 'day'],
  [R.pitch, 'day'],
  [R.trap, 'day'],
  [R.payoff, 'golden'],
];

export const INTERIOR = {
  shots: [] as string[],
  centre: [0, 0] as [number, number],
  pool: [0, 0, 0] as [number, number, number],
  lamp: [0, 3, 0] as [number, number, number],
  lampPt: [0, 2.9, 0] as [number, number, number],
  cool: [0, 2, 2] as [number, number, number],
  warm: [0, 2, -2] as [number, number, number],
};

/** night mood 0..1: darkens real Paris during the bomber raids */
export const MOOD = (f: number) => {
  const t = f / 30;
  if (t >= R.problem && t < R.pitch) return 0.72;
  if (t >= R.trap && t < R.payoff) return 0.88;
  return 0;
};
