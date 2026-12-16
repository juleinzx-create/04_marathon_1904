// Solids for the checkers: downtown block + decoy wooden Paris yard at x=-3.8..3.8, z=-3.2..1.5.
import {townSolids, type Box} from '../../engine/kits/downtown/townData';

export const SOLIDS: Box[] = [
  ...townSolids(),
  [-2.6, 2.6, 0, 6.2, -3.2, -0.4, 'bldg decoy_tower'],
  [-3.8, -1.8, 0, 2.6, 0.2, 1.8, 'bldg decoy_shed_L'],
  [1.8, 3.8, 0, 2.6, 0.2, 1.8, 'bldg decoy_shed_R'],
];

export const LOGIC_SOLIDS: Box[] = SOLIDS.filter((b) => b[2] < 1.0);
export const GATE_WAIVERS: {key: string; kind: string; why: string}[] = [];
