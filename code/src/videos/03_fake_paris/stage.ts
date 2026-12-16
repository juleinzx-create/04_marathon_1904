// Stage: Diverse 1918 Paris cast (goldman, scientist, cop, woman, youngwoman, grandma, kid, mechanic, man, youngman) with active walking, eureka/present/bounce/slump acting & props.
import {TOTAL, shotAt} from '../../engine/core/clock';
import {buildStage, type StageShotSpec, type WorldObjectRule} from '../../engine/core/staging';
import {LANE_E, LANE_W} from '../../engine/kits/downtown/townData';
import type {CarP, Things} from '../../engine/kits/downtown/street';
import {SHOT_REAL as R} from './timeline';
export {TOTAL, shotAt};

const ramp01 = (t: number, t0: number, t1: number, a: number, b: number) => {
  const u = Math.max(0, Math.min(1, (t - t0) / Math.max(0.001, t1 - t0)));
  return a + (b - a) * (u * u * (3 - 2 * u));
};

export const STORY_STAGE: Record<string, StageShotSpec> = {
  hook: {
    location: 'modern',
    dims: {width: 24, depth: 24, height: 4.5, roof: false},
    customProps: [],
    actors: [
      {who: 'scientist', pos: [-1.1, 0, 6.2], seq: [[0, 'eureka', 'surprised'], [50, 'present', 'happy']], prop: {kind: 'scroll', hand: 'R'}, gaze: 'cam'},
      {who: 'goldman', pos: [1.5, 0, 6.5], seq: [[0, 'think', 'smirk'], [55, 'proud', 'smug']], gaze: [-1.1, 0, 6.2]},
      {who: 'youngwoman', pos: [-3.8, 0, 5.2], act: 'walk', expr: 'happy', dir: 1, gaze: [3.2, 1, 5.2]},
    ],
  },
  problem: {
    location: 'modern',
    dims: {width: 24, depth: 24, height: 4.5, roof: false},
    customProps: [],
    actors: [
      {who: 'scientist', pos: [-1.5, 0, 6.2], seq: [[0, 'lookSide', 'worried'], [80, 'slump', 'sad']], gaze: [0, 8, -2]},
      {who: 'cop', pos: [1.5, 0, 6.4], seq: [[0, 'think', 'worried'], [70, 'point', 'surprised']], gaze: [0, 8, -2]},
      {who: 'woman', pos: [-1.0, 0, 5.0], seq: [[0, 'lookSide', 'surprised'], [90, 'slump', 'worried']], gaze: [0, 8, 2]},
      {who: 'grandma', pos: [1.0, 0, 5.0], seq: [[0, 'idle', 'worried'], [75, 'lookSide', 'surprised']], gaze: [0, 8, 2]},
    ],
  },
  pitch: {
    location: 'modern',
    dims: {width: 24, depth: 24, height: 4.5, roof: false},
    customProps: [],
    actors: [
      {who: 'scientist', pos: [0.9, 0, 6.1], seq: [[0, 'eureka', 'surprised'], [55, 'present', 'happy']], prop: {kind: 'scroll', hand: 'R'}, gaze: [-1.0, 0, 6.2]},
      {who: 'goldman', pos: [-1.0, 0, 6.2], seq: [[0, 'think', 'smirk'], [60, 'idle', 'surprised'], [110, 'proud', 'happy']], gaze: [0.9, 0, 6.1]},
    ],
  },
  build: {
    location: 'modern',
    dims: {width: 24, depth: 24, height: 4.5, roof: false},
    customProps: [],
    actors: [
      {who: 'mechanic', pos: [-0.9, 0, 4.4], seq: [[0, 'useTool', 'happy'], [140, 'flex', 'proud']], prop: {kind: 'wrench', hand: 'R'}, gaze: [0, 1.5, -1.5]},
      {who: 'man', pos: [1.1, 0, 4.5], seq: [[0, 'present', 'happy'], [95, 'flex', 'proud']], prop: {kind: 'box', hand: 'L'}, gaze: [0, 1.5, 2.8]},
      {who: 'youngman', pos: [-3.4, 0, 3.5], act: 'walk', expr: 'happy', prop: {kind: 'box', hand: 'R'}, dir: 1, gaze: [2.8, 1, 6.2]},
    ],
  },
  trap: {
    location: 'modern',
    dims: {width: 24, depth: 24, height: 4.5, roof: false},
    customProps: [],
    actors: [
      {who: 'scientist', pos: [1.3, 0, 6.2], seq: [[0, 'present', 'smug'], [65, 'bounce', 'happy']], prop: {kind: 'lantern', hand: 'L'}, gaze: [0, 5, -2]},
      {who: 'cop', pos: [-1.2, 0, 6.4], seq: [[0, 'lookSide', 'surprised'], [80, 'proud', 'happy']], gaze: [0, 5, -2]},
      {who: 'kid', pos: [-3.2, 0, 5.5], seq: [[0, 'point', 'surprised'], [70, 'bounce', 'happy']], gaze: [0, 8, -2]},
      {who: 'woman', pos: [3.1, 0, 5.6], seq: [[0, 'lookSide', 'surprised'], [85, 'bounce', 'happy']], gaze: [0, 8, -2]},
    ],
  },
  payoff: {
    location: 'modern',
    dims: {width: 24, depth: 24, height: 4.5, roof: false},
    customProps: [],
    actors: [
      {who: 'scientist', pos: [-0.5, 0, 6.1], seq: [[0, 'present', 'proud'], [80, 'bounce', 'happy']], gaze: 'cam'},
      {who: 'goldman', pos: [1.1, 0, 6.3], seq: [[0, 'proud', 'smug'], [60, 'bounce', 'happy']], gaze: 'cam'},
      {who: 'woman', pos: [-1.8, 0, 6.2], seq: [[0, 'wave', 'happy'], [75, 'bounce', 'happy']], gaze: 'cam'},
      {who: 'youngwoman', pos: [2.2, 0, 6.4], seq: [[0, 'bounce', 'happy'], [90, 'wave', 'happy']], gaze: 'cam'},
    ],
  },
};

export const WORLD_OBJECTS: WorldObjectRule[] = [];

export type Stage = ReturnType<typeof buildStage> & {
  cars: CarP[];
  things: Things;
  decoyGlow: number;
  trainX: number;
  bomberZ: number;
  flashA: number;
  hours: number;
};

export function stage(f: number): Stage {
  const base = buildStage(f, STORY_STAGE, 9, WORLD_OBJECTS);
  const t = f / 30;
  const sh = shotAt(f);
  const s = sh.name;
  const lf = sh.lf;
  if (s === 'hook' && base.people[2]) base.people[2].p = [-3.6 + 0.055 * lf, 0, 5.2];
  if (s === 'build' && base.people[2]) base.people[2].p = [-3.4 + 0.024 * lf, 0, 3.5];
  const car1X = -18 - ((t * 3.8) % 20);
  const car2X = s === 'build' ? 14 - (t - R.build) * 4.5 : 18 + ((t * 3.6) % 20);
  const cars: CarP[] = [
    {p: [car1X, 0, LANE_E], ry: 0, col: '#2f4f6a', spin: t * 4.5, driver: '#241726'},
    {p: [car2X, 0, LANE_W], ry: Math.PI, col: '#7a2f2a', spin: -t * 4.0, driver: '#241726'},
  ];

  const decoyGlow =
    s === 'hook' ? 0.65 :
    s === 'build' ? ramp01(t, R.build, R.trap, 0.25, 1.0) :
    s === 'trap' ? 1.0 :
    s === 'payoff' ? 0.45 : 0.05;

  const trainX = ((t * 2.6) % 7.2) - 3.6;
  const bomberZ = s === 'problem' || s === 'trap' ? 35 - ((t * 9) % 55) : -99;
  const flashA =
    (s === 'trap' && ((t > R.trap + 1.8 && t < R.trap + 2.3) || (t > R.trap + 3.8 && t < R.trap + 4.3))) ||
    (s === 'payoff' && t < R.payoff + 0.6)
      ? 1.0
      : 0;

  const things: Things = {
    bulb: s === 'hook' || s === 'pitch' ? {p: [-1.0, 2.2, 6.2], k: 1} : undefined,
    table: s === 'pitch' ? {p: [0.0, 0, 5.8], k: 1} : undefined,
    paper: s === 'pitch' ? {p: [0.0, 0.82, 5.8], t: 1, ry: 0.2} : undefined,
  };

  const hours = s === 'trap' ? 12.0 : s === 'payoff' ? 6.2 : s === 'problem' ? 23.0 : 17.5;
  return {...base, cars, things, decoyGlow, trainX, bomberZ, flashA, hours};
}
