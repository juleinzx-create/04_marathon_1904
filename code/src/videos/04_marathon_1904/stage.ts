// Stage: Diverse 1904 St. Louis Marathon cast (man as Thomas Hicks, youngman as Fred Lorz, student as Carvajal, doctor/scientist as handlers, cop as official, spectators).
import {TOTAL, shotAt} from '../../engine/core/clock';
import {buildStage, type StageShotSpec} from '../../engine/core/staging';
import {SHOT_REAL as R} from './timeline';
export {TOTAL, shotAt};

export const STORY_STAGE: Record<string, StageShotSpec> = {
  hook: {
    location: 'modern',
    dims: {width: 24, depth: 24, height: 4.5, roof: false},
    customProps: [],
    actors: [
      {who: 'man', pos: [0.0, 0, 3.8], seq: [[0, 'slump', 'worried'], [100, 'tiredWalk', 'sad']], gaze: 'cam'},
      {who: 'doctor', pos: [-1.25, 0, 3.9], seq: [[0, 'present', 'worried'], [80, 'point', 'surprised']], gaze: [0, 0, 3.8]},
      {who: 'scientist', pos: [1.25, 0, 3.9], seq: [[0, 'think', 'worried'], [90, 'present', 'surprised']], gaze: [0, 0, 3.8]},
      {who: 'cop', pos: [2.5, 0, 4.6], act: 'point', expr: 'surprised', gaze: [0, 0, 3.8]},
    ],
  },
  heat: {
    location: 'modern',
    dims: {width: 24, depth: 24, height: 4.5, roof: false},
    customProps: [],
    actors: [
      {who: 'man', pos: [-2.2, 0, 3.6], act: 'tiredWalk', expr: 'worried', dir: 1, gaze: [4, 1, 3.6]},
      {who: 'youngman', pos: [1.3, 0, 3.6], act: 'walk', expr: 'happy', dir: 1, gaze: [4, 1, 4.2]},
      {who: 'student', pos: [-0.9, 0, 4.5], act: 'walk', expr: 'neutral', dir: 1, gaze: [4, 1, 5.2]},
      {who: 'woman', pos: [1.3, 0, 2.3], seq: [[0, 'lookSide', 'worried'], [90, 'slump', 'sad']], gaze: [0, 1, 4.0]},
      {who: 'grandma', pos: [2.0, 0, 2.3], act: 'idle', expr: 'worried', gaze: [0, 1, 4.0]},
    ],
  },
  dog: {
    location: 'modern',
    dims: {width: 24, depth: 24, height: 4.5, roof: false},
    customProps: [],
    actors: [
      {who: 'rancher', pos: [-0.8, 0, 4.4], seq: [[0, 'walk', 'surprised'], [90, 'bounce', 'worried']], dir: 1, gaze: [3, 1, 4.4]},
      {who: 'student', pos: [2.6, 0, 2.8], seq: [[0, 'idle', 'happy'], [80, 'slump', 'sad']], prop: {kind: 'box', hand: 'R'}, gaze: 'cam'},
      {who: 'kid', pos: [-2.2, 0, 1.5], act: 'point', expr: 'surprised', gaze: [-0.8, 1, 4.4]},
    ],
  },
  car: {
    location: 'modern',
    dims: {width: 24, depth: 24, height: 4.5, roof: false},
    customProps: [],
    actors: [
      {who: 'youngman', pos: [-0.4, 0, 3.8], seq: [[0, 'slump', 'sad'], [90, 'walk', 'smug'], [170, 'cheer', 'happy']], gaze: 'cam'},
      {who: 'banker', pos: [-1.8, 0, 2.8], act: 'present', expr: 'smirk', gaze: [-0.4, 1, 3.8]},
      {who: 'woman', pos: [2.2, 0, 2.4], act: 'cheer', expr: 'happy', gaze: [-0.4, 1, 3.8]},
      {who: 'kid', pos: [3.1, 0, 2.6], act: 'bounce', expr: 'happy', gaze: [-0.4, 1, 3.8]},
    ],
  },
  poison: {
    location: 'modern',
    dims: {width: 24, depth: 24, height: 4.5, roof: false},
    customProps: [],
    actors: [
      {who: 'cop', pos: [-1.8, 0, 4.2], seq: [[0, 'point', 'angry'], [110, 'cross', 'angry']], gaze: [-0.3, 1, 4.2]},
      {who: 'youngman', pos: [-0.3, 0, 4.2], seq: [[0, 'shrug', 'worried'], [100, 'slump', 'sad']], gaze: [-1.8, 1, 4.2]},
      {who: 'man', pos: [1.8, 0, 3.8], seq: [[0, 'tiredWalk', 'worried'], [130, 'slump', 'sad']], gaze: [3.0, 1, 3.8]},
      {who: 'doctor', pos: [3.0, 0, 3.9], seq: [[0, 'present', 'smirk'], [110, 'useTool', 'happy']], prop: {kind: 'lantern', hand: 'L'}, gaze: [1.8, 1, 3.8]},
    ],
  },
  finish: {
    location: 'modern',
    dims: {width: 24, depth: 24, height: 4.5, roof: false},
    customProps: [],
    actors: [
      {who: 'man', pos: [0.0, 0, 3.2], seq: [[0, 'tiredWalk', 'worried'], [140, 'cheer', 'happy']], gaze: 'cam'},
      {who: 'doctor', pos: [-1.1, 0, 3.3], act: 'walk', expr: 'happy', gaze: [0, 1, 3.2]},
      {who: 'scientist', pos: [1.1, 0, 3.3], act: 'walk', expr: 'happy', gaze: [0, 1, 3.2]},
      {who: 'cop', pos: [2.1, 0, 3.4], act: 'present', expr: 'proud', prop: {kind: 'scroll', hand: 'R'}, gaze: [0, 1, 3.2]},
      {who: 'woman', pos: [-2.1, 0, 3.4], act: 'cheer', expr: 'happy', gaze: [0, 1, 3.2]},
    ],
  },
};

export function stage(f: number) {
  const s = shotAt(f).name;
  const base = buildStage(f, STORY_STAGE, 15.0, []);
  const hours = s === 'heat' || s === 'dog' || s === 'car' ? 15.0 : 17.2;
  return {...base, hours};
}

export const STAGE = STORY_STAGE;
export {R};
