// TEMPLATE set: driven directly by StageShotSpec.location & world-state objects in stage.ts.
import React from 'react';
import * as THREE from 'three';
import type {Tod} from '../../engine/look/look';
import {ModularScene, WorldObjectsLayer} from '../../engine/kits/universal/modular';
import {resolveLocation} from '../../engine/core/staging';
import type {V3} from '../../engine/core/clock';
import {STORY_STAGE, type Stage} from './stage';

export const LAMPS: V3[] = resolveLocation(0, STORY_STAGE).lamps;
export const lampsAt = (f: number): V3[] => resolveLocation(f, STORY_STAGE).lamps;
export const lightingAt = (f: number) => resolveLocation(f, STORY_STAGE).lighting;
export const AUDIO: {voice: string | null; voiceAt?: number; bed: string | null; ambience?: string | null; ambienceVol?: number; sfx?: {src: string; at: number; volume?: number}[]} = {
  voice: null, bed: null, ambience: null, sfx: [],
};
export const useSetData = () => null;
type P = {d: null; f: number; st: Stage; cam: THREE.Vector3; vel: (THREE.Vector3 | null)[]; tod: Tod};
export const SetBefore: React.FC<P> = ({f, st}) => {
  const loc = resolveLocation(f, STORY_STAGE);
  return (
    <group>
      <ModularScene preset={loc.preset} {...(loc.dims ?? {})} customProps={loc.customProps} />
      <WorldObjectsLayer objects={st.objects} />
    </group>
  );
};
export const SetAfter: React.FC<P> = () => null;
