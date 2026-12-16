// Story light: 1904 St. Louis Marathon — golden afternoon -> brutal 3 PM sun -> golden finish.
import type {Tod} from '../../engine/look/look';
import {SHOT_REAL as R} from './timeline';

export const TOD: [number, Tod][] = [
  [0, 'golden'],
  [R.heat, 'day'],
  [R.dog, 'day'],
  [R.car, 'day'],
  [R.poison, 'golden'],
  [R.finish, 'golden'],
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

export const MOOD = (_f: number) => 0;
