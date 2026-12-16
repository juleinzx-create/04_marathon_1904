// Apollo 13 staging: 6 historical documentary scenes (0-50s, 1500 frames @ 30 FPS).
import {TOTAL, shotAt} from '../../engine/core/clock';
import {buildStage, type StageShotSpec, type WorldObjectRule} from '../../engine/core/staging';
export {TOTAL, shotAt};

export const STORY_STAGE: Record<string, StageShotSpec> = {
  launch: {
    location: 'modern',
    dims: {width: 16, depth: 16, height: 3.6, roof: false},
    customProps: [],
    actors: [
      {who: 'mechanic', pos: [-1.1, 0, 2.2], seq: [[0, 'idle', 'proud'], [80, 'point', 'happy']], gaze: 'cam'},
      {who: 'man', pos: [0.0, 0, 2.5], act: 'idle', expr: 'happy', gaze: 'cam'},
      {who: 'youngman', pos: [1.1, 0, 2.2], seq: [[0, 'idle', 'happy'], [100, 'cheer', 'grin']], gaze: 'cam'},
    ],
  },
  explosion: {
    location: 'futuristic',
    dims: {width: 14, depth: 14, height: 3.8, roof: false},
    customProps: [{kind: 'console', pos: [0, 0, -2.5], name: 'csm-console'}],
    actors: [
      {who: 'mechanic', pos: [-0.8, 0, 1.4], seq: [[0, 'operate', 'neutral'], [65, 'talk', 'shock'], [140, 'point', 'sad']], gaze: 'cam'},
      {who: 'man', pos: [0.8, 0, 1.5], seq: [[0, 'idle', 'neutral'], [65, 'talk', 'shock'], [150, 'talk', 'sad']], gaze: [-0.8, 0, 1.4]},
    ],
  },
  crisis: {
    location: 'science',
    dims: {width: 12, depth: 12, height: 3.4, roof: true},
    customProps: [{kind: 'console', pos: [-2.6, 0, -2.6], name: 'telemetry-rack'}],
    actors: [
      {who: 'mechanic', pos: [-1.1, 0, 1.5], seq: [[0, 'think', 'sad'], [140, 'talk', 'neutral']], gaze: 'cam'},
      {who: 'man', pos: [0.0, 0, 1.8], seq: [[0, 'operate', 'sad'], [160, 'think', 'sad']], gaze: [-1.1, 0, 1.5]},
      {who: 'youngman', pos: [1.1, 0, 1.5], act: 'idle', expr: 'sad', gaze: [-1.1, 0, 1.5]},
    ],
  },
  lifeboat: {
    location: 'science',
    dims: {width: 12, depth: 12, height: 3.4, roof: true},
    customProps: [{kind: 'counter', pos: [2.4, 0, -2.6], name: 'houston-desk'}],
    actors: [
      {who: 'scientist', pos: [-0.9, 0, 1.4], seq: [[0, 'operate', 'neutral'], [120, 'point', 'happy']], gaze: 'cam'},
      {who: 'detective', pos: [0.2, 0, 1.7], act: 'useTool', expr: 'neutral', prop: {kind: 'wrench', hand: 'R'}, gaze: [-0.9, 0, 1.4]},
      {who: 'student', pos: [1.3, 0, 1.5], seq: [[0, 'think', 'neutral'], [180, 'cheer', 'happy']], gaze: [-0.9, 0, 1.4]},
    ],
  },
  reentry: {
    location: 'ship',
    dims: {width: 16, depth: 16, height: 3.6, roof: false},
    customProps: [],
    actors: [
      {who: 'cop', pos: [-0.8, 0, 2.0], seq: [[0, 'point', 'neutral'], [180, 'cheer', 'happy']], gaze: 'cam'},
      {who: 'nurse', pos: [0.8, 0, 2.1], seq: [[0, 'idle', 'neutral'], [190, 'wave', 'happy']], gaze: 'cam'},
    ],
  },
  recovery: {
    location: 'ship',
    dims: {width: 16, depth: 16, height: 3.6, roof: false},
    customProps: [],
    actors: [
      {who: 'mechanic', pos: [-1.2, 0, 1.8], act: 'wave', expr: 'grin', gaze: 'cam'},
      {who: 'man', pos: [0.0, 0, 2.0], act: 'cheer', expr: 'happy', gaze: 'cam'},
      {who: 'youngman', pos: [1.2, 0, 1.8], act: 'wave', expr: 'grin', gaze: 'cam'},
      {who: 'cop', pos: [-2.2, 0, 2.2], act: 'cheer', expr: 'happy', gaze: [0, 0, 2.0]},
    ],
  },
};

export const WORLD_OBJECTS: WorldObjectRule[] = [
  {id: 'co2-kit', kind: 'crate', handKind: 'box', pos: [-2.4, 0, -2.2], pickupAt: {frame: 780, by: 'scientist', hand: 'L'}, putdownAt: {frame: 1020, pos: [2.2, 0, -2.2]}},
];

export type Stage = ReturnType<typeof buildStage>;
export const stage = (f: number) => buildStage(f, STORY_STAGE, 9, WORLD_OBJECTS);
