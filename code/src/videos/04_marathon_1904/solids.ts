// Solids for 04_marathon_1904: St. Louis grandstands, finish arch posts, water pump, apple tree, podium.
import type {Box} from '../../engine/kits/downtown/townData';

export const SOLIDS: Box[] = [
  [-9.0, 9.0, 0, 3.2, -7.2, -4.0, 'bldg grandstand'],
  [-3.1, -2.7, 0, 3.8, 1.4, 1.8, 'bldg finish_post_L'],
  [2.7, 3.1, 0, 3.8, 1.4, 1.8, 'bldg finish_post_R'],
  [-4.2, -3.0, 0, 1.6, 0.8, 2.0, 'prop water_pump'],
  [2.6, 3.8, 0, 3.5, 1.0, 2.2, 'prop apple_tree'],
];

export const LOGIC_SOLIDS: Box[] = SOLIDS.filter((b) => b[2] < 1.0);
export const GATE_WAIVERS: {key: string; kind: string; why: string}[] = [];
