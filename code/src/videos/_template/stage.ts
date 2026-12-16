// TEMPLATE staging: single source of truth for location, actors, and world-state object interactions.
import {TOTAL, shotAt, W} from '../../engine/core/clock';
import {buildStage, type StageShotSpec, type WorldObjectRule} from '../../engine/core/staging';
export {TOTAL, shotAt};

export const STORY_STAGE: Record<string, StageShotSpec> = {
  intro: {
    location: 'modern',
    dims: {width: 10, depth: 12, height: 3.4, roof: true},
    customProps: [{kind: 'counter', pos: [-2.6, 0, -1.8], name: 'lab-counter'}],
    actors: [
      {who: 'scientist', pos: [-0.7, 0, 1.5], seq: [[0, 'idle', 'happy'], [20, 'operate', 'proud']], gaze: 'cam'},
      {who: 'student', pos: [0.8, 0, 1.7], act: 'idle', expr: 'smug', gaze: [-0.7, 0, 1.5]},
    ],
  },
  wave: {
    location: 'nature',
    actors: [
      {who: 'scientist', pos: [-0.7, 0, 1.5], seq: [[0, 'wave', 'happy'], [W('wave', 'wave') + 10, 'cheer', 'grin']], gaze: 'cam'},
      {who: 'student', pos: [0.8, 0, 1.7], act: 'useTool', expr: 'happy', prop: {kind: 'wrench', hand: 'R'}, gaze: 'cam'},
    ],
  },
};

export const WORLD_OBJECTS: WorldObjectRule[] = [
  {id: 'field-crate', kind: 'crate', handKind: 'box', pos: [-2.2, 0, -2.0], pickupAt: {frame: 25, by: 'scientist', hand: 'L'}, putdownAt: {frame: 95, pos: [2.2, 0, -2.0]}},
  {id: 'side-door', kind: 'door', pos: [3.2, 0, -4.5], doorOpenAt: [30, 50]},
  {id: 'lab-unit', kind: 'machine', pos: [-2.6, 0, -3.8], activeAt: [20, 74]},
];

export type Stage = ReturnType<typeof buildStage>;
export const stage = (f: number) => buildStage(f, STORY_STAGE, 9, WORLD_OBJECTS);
