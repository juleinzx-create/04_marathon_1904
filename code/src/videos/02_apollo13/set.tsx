// Apollo 13 custom 3D toon-inked documentary set: Saturn V launch, CSM/LM explosion, Mission Control, reentry & parachutes, recovery ship.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import type {Tod} from '../../engine/look/look';
import {ModularScene, WorldObjectsLayer} from '../../engine/kits/universal/modular';
import {resolveLocation} from '../../engine/core/staging';
import {shotAt, cl, type V3} from '../../engine/core/clock';
import {INK} from '../../engine/chars_full/charparts';
import {STORY_STAGE, type Stage} from './stage';

const inkMat = new THREE.LineBasicMaterial({color: INK});

const ToonCyl: React.FC<{pos: V3; rTop: number; rBot: number; h: number; col: string; rot?: V3}> = ({pos, rTop, rBot, h, col, rot = [0, 0, 0]}) => {
  const geo = useMemo(() => new THREE.CylinderGeometry(rTop, rBot, h, 14), [rTop, rBot, h]);
  const edges = useMemo(() => new THREE.EdgesGeometry(geo, 22), [geo]);
  return (
    <group position={pos} rotation={rot}>
      <mesh geometry={geo} castShadow receiveShadow>
        <meshStandardMaterial color={col} roughness={0.75} metalness={0.1} />
      </mesh>
      <lineSegments geometry={edges} material={inkMat} />
    </group>
  );
};

const SaturnV: React.FC<{lf: number}> = ({lf}) => {
  const lift = Math.pow(cl(lf / 210), 1.9) * 26.0;
  const flameScale = 0.85 + 0.25 * Math.sin(lf * 0.9);
  return (
    <group position={[0, 0, -6.5]}>
      {/* Launch gantry tower */}
      <mesh position={[-1.8, 3.2, 0]} castShadow>
        <boxGeometry args={[0.7, 6.4, 0.7]} />
        <meshStandardMaterial color="#b4432c" roughness={0.8} />
      </mesh>
      {/* Rising Saturn V rocket */}
      <group position={[0, lift, 0]}>
        <ToonCyl pos={[0, 2.2, 0]} rTop={0.55} rBot={0.62} h={4.0} col="#f4f6f9" />
        <ToonCyl pos={[0, 4.7, 0]} rTop={0.38} rBot={0.55} h={1.1} col="#1e2430" />
        <ToonCyl pos={[0, 5.7, 0]} rTop={0.08} rBot={0.38} h={0.9} col="#f4f6f9" />
        {/* Exhaust plume */}
        <mesh position={[0, -0.8 * flameScale, 0]} scale={[1, flameScale, 1]}>
          <coneGeometry args={[0.75, 2.4, 12]} />
          <meshStandardMaterial color="#ff7b1c" emissive="#ff5500" emissiveIntensity={1.6} roughness={0.4} />
        </mesh>
      </group>
    </group>
  );
};

const ApolloSpacecraft: React.FC<{lf: number}> = ({lf}) => {
  const boom = lf >= 65;
  const flash = boom && lf < 95 ? Math.sin(((lf - 65) / 30) * Math.PI) : 0;
  const warnOn = boom && Math.floor(lf / 8) % 2 === 0;
  const drift = boom ? (lf - 65) * 0.008 : 0;
  return (
    <group position={[0, 2.6, -5.0]} rotation={[0.12, 0.25 + lf * 0.003, drift * 0.15]}>
      {/* Service Module + Command Module cone */}
      <ToonCyl pos={[-0.7, 0, 0]} rTop={0.65} rBot={0.65} h={1.8} col="#c7ced9" rot={[0, 0, Math.PI / 2]} />
      <ToonCyl pos={[0.55, 0, 0]} rTop={0.22} rBot={0.65} h={0.75} col="#dce2eb" rot={[0, 0, -Math.PI / 2]} />
      {/* Lunar Module Aquarius */}
      <ToonCyl pos={[1.45, 0, 0]} rTop={0.48} rBot={0.55} h={0.9} col="#d9a432" rot={[0, 0, Math.PI / 2]} />
      {/* Oxygen tank explosion burst & warning beacon */}
      {flash > 0.02 && (
        <mesh position={[-0.8, 0.2, 0.5]} scale={1 + flash * 1.8}>
          <icosahedronGeometry args={[0.55, 1]} />
          <meshStandardMaterial color="#ffaa22" emissive="#ff4400" emissiveIntensity={2.2} transparent opacity={0.85} />
        </mesh>
      )}
      {warnOn && (
        <mesh position={[0.4, 0.8, 0.2]}>
          <sphereGeometry args={[0.22, 10, 10]} />
          <meshStandardMaterial color="#ff2b2b" emissive="#ff0000" emissiveIntensity={2.4} />
        </mesh>
      )}
    </group>
  );
};

const ReentryParachutes: React.FC<{lf: number}> = ({lf}) => {
  const t = cl(lf / 330);
  const y = 6.8 - t * 5.2;
  const chuteOpen = lf >= 165;
  return (
    <group>
      {/* Pacific Ocean water plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -4]} receiveShadow>
        <planeGeometry args={[80, 50]} />
        <meshStandardMaterial color="#1f6ca8" roughness={0.55} />
      </mesh>
      {/* Descending Command Module + 3 parachutes */}
      <group position={[0, y, -5.5]}>
        <ToonCyl pos={[0, 0, 0]} rTop={0.25} rBot={0.72} h={0.8} col="#dce2eb" />
        {!chuteOpen ? (
          <mesh position={[0, -0.35, 0]}>
            <coneGeometry args={[0.95, 0.7, 14]} />
            <meshStandardMaterial color="#ff6a1a" emissive="#ff3300" emissiveIntensity={1.8} transparent opacity={0.8} />
          </mesh>
        ) : (
          [-0.95, 0, 0.95].map((ox, idx) => (
            <group key={idx} position={[ox, 1.9, 0]}>
              <mesh>
                <sphereGeometry args={[0.62, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshStandardMaterial color={idx === 1 ? '#f4f6f9' : '#e65c28'} roughness={0.7} side={THREE.DoubleSide} />
              </mesh>
            </group>
          ))
        )}
      </group>
    </group>
  );
};

export const LAMPS: V3[] = resolveLocation(0, STORY_STAGE).lamps;
export const lampsAt = (f: number): V3[] => resolveLocation(f, STORY_STAGE).lamps;
export const lightingAt = (f: number) => resolveLocation(f, STORY_STAGE).lighting;

// Audio ready for Voice Studio / ElevenLabs narration (Background music: None per production spec)
export const AUDIO: {voice: string | null; voiceAt?: number; bed: string | null; ambience?: string | null; ambienceVol?: number; sfx?: {src: string; at: number; volume?: number}[]} = {
  voice: '02_apollo13/voice.wav',
  voiceAt: 0.0,
  bed: null,
  ambience: null,
  sfx: [],
};

export const useSetData = () => null;
type P = {d: null; f: number; st: Stage; cam: THREE.Vector3; vel: (THREE.Vector3 | null)[]; tod: Tod};

export const SetBefore: React.FC<P> = ({f, st}) => {
  const loc = resolveLocation(f, STORY_STAGE);
  const sh = shotAt(f);
  return (
    <group>
      <ModularScene preset={loc.preset} {...(loc.dims ?? {})} customProps={loc.customProps} />
      <WorldObjectsLayer objects={st.objects} />
      {sh.name === 'launch' && <SaturnV lf={sh.lf} />}
      {sh.name === 'explosion' && <ApolloSpacecraft lf={sh.lf} />}
      {sh.name === 'reentry' && <ReentryParachutes lf={sh.lf} />}
      {sh.name === 'recovery' && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -4]} receiveShadow>
          <planeGeometry args={[80, 50]} />
          <meshStandardMaterial color="#1f6ca8" roughness={0.55} />
        </mesh>
      )}
    </group>
  );
};
export const SetAfter: React.FC<P> = () => null;
