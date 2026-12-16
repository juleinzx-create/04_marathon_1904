// TEMPLATE solids: driven directly by STORY_STAGE location, customProps, and WORLD_OBJECTS.
import {sceneSolids} from '../../engine/kits/universal/modular';
import {resolveLocation, resolveWorldObjects} from '../../engine/core/staging';
import {STORY_STAGE, WORLD_OBJECTS} from './stage';
type Box = [number, number, number, number, number, number, string];
export const solidsAt = (f: number): Box[] => {
  const loc = resolveLocation(f, STORY_STAGE);
  const worldObjs = resolveWorldObjects(f, WORLD_OBJECTS);
  return sceneSolids(loc.preset, loc.dims, [...loc.customProps, ...worldObjs]);
};
export const logicSolidsAt = (f: number): Box[] => solidsAt(f);
export const SOLIDS: Box[] = solidsAt(0);
export const LOGIC_SOLIDS: Box[] = logicSolidsAt(0);
export const GATE_WAIVERS: {key: string; kind: string; why: string}[] = [];
