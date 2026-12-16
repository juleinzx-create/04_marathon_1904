// Set: Maxed-out 1918 Paris street + Wooden Decoy Paris (curved-arch Eiffel lattice + French flag, painted facades, sleeper tracks + steam train, Parisian cafe awning & bistro, stylized trees, vintage posters, barrels, streetlamp pools, sweeping searchlights, biplanes, moon & stars, explosion/smoke).
import React, {useMemo} from 'react';
import * as THREE from 'three';
import type {Tod} from '../../engine/look/look';
import {lookToon} from '../../engine/look/look';
import {Town, StreetClock} from '../../engine/kits/downtown/town';
import {Car, ThingsView} from '../../engine/kits/downtown/street';
import {shotAt} from '../../engine/core/clock';
import type {Stage} from './stage';

export const AUDIO: {voice: string | null; bed: string | null} = {voice: '03_fake_paris/voice.wav', bed: null};
export const useSetData = () => null;
type P = {d: null; f: number; st: Stage; cam: THREE.Vector3; vel: (THREE.Vector3 | null)[]; tod: Tod};

const BANNERS: Record<string, [string, string, string]> = {
  hook: ['PARIS — 1918', '#f4ead6', '#b2391f'],
  pitch: ['DECOY CITY: 15 MILES OUT', '#f4ead6', '#27493f'],
  trap: ['BLACKOUT! FAKE CITY LIT', '#241726', '#f2b234'],
  payoff: ['100% SAVED BY ILLUSION', '#f2b234', '#241726'],
};

const bannerTex = (txt: string, bg: string, fg: string) => {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 192; const g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, 1024, 192); g.strokeStyle = '#241726'; g.lineWidth = 14; g.strokeRect(7, 7, 1010, 178);
  let px = 86; g.textAlign = 'center'; g.textBaseline = 'middle';
  do { g.font = `${px}px "Archivo Black", "Arial Black", Arial, sans-serif`; px -= 4; } while (g.measureText(txt).width > 900 && px > 20);
  g.fillStyle = fg; g.fillText(txt, 512, 100);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};

const makeWoodTex = (base: string, grain: string, planks = 6) => {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d')!;
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  const step = 256 / planks;
  g.strokeStyle = grain; g.lineWidth = 3;
  for (let i = 0; i <= planks; i++) {
    const y = i * step;
    g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke();
    g.fillStyle = grain;
    g.fillRect(14, y + 6, 5, 5); g.fillRect(236, y + 6, 5, 5);
    g.fillRect(126, y + step * 0.5, 5, 5);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

const makeFacadeTex = (lit: boolean) => {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d')!;
  g.fillStyle = '#bd8548'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#754b20'; g.lineWidth = 3;
  for (let y = 0; y < 256; y += 28) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const wx = 24 + col * 76, wy = 32 + row * 104;
      g.fillStyle = '#241726'; g.fillRect(wx - 5, wy - 5, 54, 70);
      g.fillStyle = lit ? '#ffe07d' : '#4a607a'; g.fillRect(wx, wy, 44, 60);
      g.strokeStyle = '#241726'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(wx + 22, wy); g.lineTo(wx + 22, wy + 60); g.stroke();
      g.beginPath(); g.moveTo(wx, wy + 30); g.lineTo(wx + 44, wy + 30); g.stroke();
      // Window sill
      g.fillStyle = '#5c3818'; g.fillRect(wx - 7, wy + 60, 58, 7);
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};

const makeAwningTex = () => {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d')!;
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 === 0 ? '#b2391f' : '#f4ead6';
    g.fillRect(i * 32, 0, 32, 128);
  }
  g.strokeStyle = '#241726'; g.lineWidth = 6; g.strokeRect(0, 0, 256, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};

const makePosterTex = (title: string, bg: string, accent: string) => {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 128; c.height = 192; const g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, 128, 192);
  g.strokeStyle = '#241726'; g.lineWidth = 6; g.strokeRect(3, 3, 122, 186);
  g.fillStyle = accent; g.fillRect(14, 18, 100, 44);
  g.fillStyle = '#241726'; g.font = 'bold 16px Arial, sans-serif'; g.textAlign = 'center';
  g.fillText(title, 64, 46);
  g.fillStyle = accent; g.beginPath(); g.arc(64, 120, 34, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};

const Banner: React.FC<{shot: string}> = ({shot}) => {
  const b = BANNERS[shot];
  const tex = useMemo(() => (b ? bannerTex(...b) : null), [shot]);
  if (!b || !tex) return null;
  return (
    <group position={[0, 4.6, 3.9]}>
      <mesh position={[-1.6, 0.6, -0.02]}><boxGeometry args={[0.04, 0.7, 0.04]} /><meshBasicMaterial color="#241726" /></mesh>
      <mesh position={[1.6, 0.6, -0.02]}><boxGeometry args={[0.04, 0.7, 0.04]} /><meshBasicMaterial color="#241726" /></mesh>
      <mesh scale={[3.8, 0.72, 1]}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
    </group>
  );
};

const DecoyYard: React.FC<{f: number; shot: string; glow: number; trainX: number; bomberZ: number; flashA: number}> = ({
  f, shot, glow, trainX, bomberZ, flashA,
}) => {
  const t = f / 30;
  const woodTex = useMemo(() => makeWoodTex('#b57c3e', '#6f471e', 6), []);
  const darkWoodTex = useMemo(() => makeWoodTex('#6e4620', '#3d2410', 4), []);
  const facadeLitTex = useMemo(() => makeFacadeTex(true), []);
  const facadeDimTex = useMemo(() => makeFacadeTex(false), []);
  const awningTex = useMemo(() => makeAwningTex(), []);
  const posterL = useMemo(() => makePosterTex('ALERT', '#f4ead6', '#b2391f'), []);
  const posterR = useMemo(() => makePosterTex('PARIS', '#f4ead6', '#27493f'), []);

  const wood = useMemo(() => lookToon({map: woodTex ?? undefined, color: '#d8a66a'}), [woodTex]);
  const darkWood = useMemo(() => lookToon({map: darkWoodTex ?? undefined, color: '#8f6033'}), [darkWoodTex]);
  const facadeMat = useMemo(
    () => lookToon({map: (glow > 0.35 ? facadeLitTex : facadeDimTex) ?? undefined, color: '#ffffff'}),
    [glow, facadeLitTex, facadeDimTex],
  );
  const awningMat = useMemo(() => lookToon({map: awningTex ?? undefined, color: '#ffffff'}), [awningTex]);
  const ironMat = useMemo(() => lookToon({color: '#2d323b'}), []);
  const sandMat = useMemo(() => lookToon({color: '#c7b084'}), []);
  const leafMat = useMemo(() => lookToon({color: '#3c6e47'}), []);
  const leafHiMat = useMemo(() => lookToon({color: '#528c58'}), []);
  const goldBulb = useMemo(() => new THREE.MeshBasicMaterial({color: new THREE.Color(2.2, 1.7, 0.65)}), []);
  const redBulb = useMemo(() => new THREE.MeshBasicMaterial({color: new THREE.Color(2.0, 0.55, 0.45)}), []);
  const cyanBulb = useMemo(() => new THREE.MeshBasicMaterial({color: new THREE.Color(0.75, 1.7, 2.0)}), []);
  const dimBulb = useMemo(() => new THREE.MeshBasicMaterial({color: '#4e4430'}), []);
  const bGold = glow > 0.35 ? goldBulb : dimBulb;
  const bRed = glow > 0.35 ? redBulb : dimBulb;
  const bCyan = glow > 0.35 ? cyanBulb : dimBulb;
  const planeMat = useMemo(() => lookToon({color: '#38414e'}), []);
  const wingMat = useMemo(() => lookToon({color: '#5c6673'}), []);
  const searchMat = useMemo(
    () => new THREE.MeshBasicMaterial({color: '#fff4c2', transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide}),
    [],
  );
  const poolMat = useMemo(
    () => new THREE.MeshBasicMaterial({color: '#ffd978', transparent: true, opacity: 0.22, depthWrite: false}),
    [],
  );

  const sweepL = Math.sin(t * 1.4) * 0.36;
  const sweepR = -Math.sin(t * 1.1 + 1.2) * 0.36;
  const isNight = shot === 'problem' || shot === 'trap';

  return (
    <group>
      {/* Night Sky Moon & Stars during night raids */}
      {isNight && (
        <group>
          <mesh position={[3.4, 12.2, -14]}>
            <sphereGeometry args={[0.95, 16, 12]} />
            <meshBasicMaterial color="#fff6d6" />
          </mesh>
          {[[-5, 11, -15], [-2.5, 13.5, -16], [0.5, 12.8, -15], [5.8, 10.6, -15], [-6.5, 9.5, -14], [1.8, 10.4, -14]].map(
            ([sx, sy, sz], i) => (
              <mesh key={i} position={[sx, sy, sz]}>
                <sphereGeometry args={[0.09 + (i % 2) * 0.04, 6, 6]} />
                <meshBasicMaterial color="#fff9e2" />
              </mesh>
            ),
          )}
        </group>
      )}

      {/* Grander Wooden Eiffel Lattice Tower with Curved Arch & French Tricolor */}
      <group position={[0, 0, -1.8]}>
        {[[-1.15, -0.8, 0.24], [1.15, -0.8, -0.24], [-1.15, 0.8, 0.24], [1.15, 0.8, -0.24]].map(([x, z, tilt], i) => (
          <mesh key={i} material={wood} position={[x * 0.65, 3.0, z * 0.65]} rotation={[0, 0, -tilt]}>
            <boxGeometry args={[0.17, 6.2, 0.17]} />
          </mesh>
        ))}
        {/* Curved lower arch */}
        <mesh material={darkWood} position={[0, 0.25, 0.65]} rotation={[0, 0, 0]}>
          <torusGeometry args={[0.72, 0.07, 8, 16, Math.PI]} />
        </mesh>
        {/* Cross-bracing X struts */}
        {[1.1, 2.4, 3.8].map((y, i) => (
          <group key={i} position={[0, y, 0.68 - i * 0.18]}>
            <mesh material={darkWood} rotation={[0, 0, 0.65]}><boxGeometry args={[0.07, 1.45 - i * 0.25, 0.07]} /></mesh>
            <mesh material={darkWood} rotation={[0, 0, -0.65]}><boxGeometry args={[0.07, 1.45 - i * 0.25, 0.07]} /></mesh>
          </group>
        ))}
        {/* Observation decks + railings */}
        {[1.5, 3.1, 4.7].map((y, i) => (
          <group key={i} position={[0, y, 0]}>
            <mesh material={darkWood}><boxGeometry args={[2.4 - i * 0.55, 0.15, 1.78 - i * 0.4]} /></mesh>
            <mesh material={ironMat} position={[0, 0.16, (1.78 - i * 0.4) * 0.48]}>
              <boxGeometry args={[2.4 - i * 0.55, 0.06, 0.05]} />
            </mesh>
          </group>
        ))}
        {/* Spire & French Tricolor Flag */}
        <mesh material={wood} position={[0, 5.5, 0]}><coneGeometry args={[0.26, 1.35, 4]} /></mesh>
        <group position={[0.28, 6.1, 0]}>
          <mesh material={ironMat} position={[-0.28, 0, 0]}><cylinderGeometry args={[0.025, 0.025, 0.7, 6]} /></mesh>
          <mesh position={[-0.12, 0.18, 0]}><boxGeometry args={[0.16, 0.24, 0.03]} /><meshBasicMaterial color="#1f4fa3" /></mesh>
          <mesh position={[0.04, 0.18, 0]}><boxGeometry args={[0.16, 0.24, 0.03]} /><meshBasicMaterial color="#f4ead6" /></mesh>
          <mesh position={[0.20, 0.18, 0]}><boxGeometry args={[0.16, 0.24, 0.03]} /><meshBasicMaterial color="#c9362b" /></mesh>
        </group>
        {/* Colored string bulbs */}
        {[-0.88, -0.44, 0, 0.44, 0.88].map((x, i) => (
          <mesh key={i} material={i % 3 === 0 ? bGold : i % 3 === 1 ? bRed : bCyan} position={[x, 1.66, 0.9]}>
            <sphereGeometry args={[0.10, 10, 8]} />
          </mesh>
        ))}
        {[-0.5, 0, 0.5].map((x, i) => (
          <mesh key={i} material={bGold} position={[x, 3.26, 0.7]}>
            <sphereGeometry args={[0.095, 10, 8]} />
          </mesh>
        ))}
        <mesh material={bGold} position={[0, 6.25, 0]}><sphereGeometry args={[0.16, 12, 10]} /></mesh>
      </group>

      {/* Painted Fake Parisian Sheds + Striped Cafe Awnings + Vintage Posters */}
      {[-2.8, 2.8].map((x, i) => (
        <group key={i} position={[x, 0, 1.0]}>
          <mesh material={facadeMat} position={[0, 1.15, 0]}><boxGeometry args={[1.65, 2.3, 1.1]} /></mesh>
          <mesh material={darkWood} position={[0, 2.45, 0]}><boxGeometry args={[1.82, 0.24, 1.26]} /></mesh>
          <mesh material={ironMat} position={[0.45, 2.75, -0.2]}><boxGeometry args={[0.24, 0.45, 0.24]} /></mesh>
          {/* Striped Parisian Cafe Awning */}
          <mesh material={awningMat} position={[0, 1.12, 0.74]} rotation={[0.45, 0, 0]}>
            <boxGeometry args={[1.55, 0.06, 0.55]} />
          </mesh>
          {/* Vintage Poster */}
          {(i === 0 ? posterL : posterR) && (
            <mesh position={[i === 0 ? -0.52 : 0.52, 0.68, 0.56]}>
              <planeGeometry args={[0.36, 0.54]} />
              <meshBasicMaterial map={(i === 0 ? posterL : posterR)!} />
            </mesh>
          )}
          {[-0.5, 0, 0.5].map((bx, j) => (
            <mesh key={j} material={j === 1 ? bRed : bGold} position={[bx, 2.32, 0.6]}>
              <sphereGeometry args={[0.085, 8, 8]} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Stylized Toon Street Trees flanking the lot */}
      {[-4.35, 4.35].map((x, i) => (
        <group key={i} position={[x, 0, 2.2]}>
          <mesh material={darkWood} position={[0, 1.1, 0]}><cylinderGeometry args={[0.14, 0.2, 2.2, 8]} /></mesh>
          <mesh material={leafMat} position={[0, 2.55, 0]}><sphereGeometry args={[0.92, 12, 10]} /></mesh>
          <mesh material={leafHiMat} position={[0.25, 3.05, 0.15]}><sphereGeometry args={[0.62, 10, 8]} /></mesh>
          <mesh material={leafMat} position={[-0.35, 2.85, -0.1]}><sphereGeometry args={[0.58, 10, 8]} /></mesh>
        </group>
      ))}

      {/* Sandbag barricades, wooden crates & oak barrels */}
      {[-3.6, 3.6].map((x, i) => (
        <group key={i} position={[x, 0, 3.2]}>
          <mesh material={sandMat} position={[0, 0.16, 0]}><boxGeometry args={[0.7, 0.32, 0.35]} /></mesh>
          <mesh material={sandMat} position={[0.08, 0.42, 0]}><boxGeometry args={[0.52, 0.24, 0.3]} /></mesh>
          <mesh material={wood} position={[i === 0 ? -0.45 : 0.45, 0.24, -0.35]}><boxGeometry args={[0.45, 0.48, 0.45]} /></mesh>
          <mesh material={darkWood} position={[i === 0 ? 0.55 : -0.55, 0.32, -0.25]}>
            <cylinderGeometry args={[0.22, 0.22, 0.64, 10]} />
          </mesh>
        </group>
      ))}

      {/* Vintage Paris Cast-Iron Streetlamps + Warm Ground Light Pools */}
      {[-4.0, 4.0].map((x, i) => (
        <group key={i} position={[x, 0, 4.35]}>
          <mesh material={ironMat} position={[0, 1.4, 0]}><cylinderGeometry args={[0.05, 0.09, 2.8, 8]} /></mesh>
          <mesh material={ironMat} position={[0, 2.85, 0]}><cylinderGeometry args={[0.16, 0.1, 0.14, 8]} /></mesh>
          <mesh material={bGold} position={[0, 2.7, 0]}><sphereGeometry args={[0.14, 10, 8]} /></mesh>
          {glow > 0.35 && (
            <mesh material={poolMat} position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[1.15, 16]} />
            </mesh>
          )}
        </group>
      ))}

      {/* Overhead Festoon String-Light Garland across the Yard */}
      {[-3.2, -2.4, -1.6, -0.8, 0, 0.8, 1.6, 2.4, 3.2].map((gx, i) => {
        const sag = 3.55 - (1 - (gx / 3.4) ** 2) * 0.45;
        return (
          <mesh key={i} material={i % 2 === 0 ? bGold : bRed} position={[gx, sag, 2.6]}>
            <sphereGeometry args={[0.075, 8, 8]} />
          </mesh>
        );
      })}

      {/* Wooden Railroad Sleepers + Steel Rails + Moving Fake Steam Train */}
      <group position={[0, 0, 2.8]}>
        {[-3.4, -2.8, -2.2, -1.6, -1.0, -0.4, 0.2, 0.8, 1.4, 2.0, 2.6, 3.2].map((sx, i) => (
          <mesh key={i} material={darkWood} position={[sx, 0.04, 0]}><boxGeometry args={[0.18, 0.08, 0.72]} /></mesh>
        ))}
        <mesh material={ironMat} position={[0, 0.10, -0.22]}><boxGeometry args={[7.4, 0.05, 0.05]} /></mesh>
        <mesh material={ironMat} position={[0, 0.10, 0.22]}><boxGeometry args={[7.4, 0.05, 0.05]} /></mesh>
      </group>
      <group position={[trainX, 0.48, 2.8]}>
        <mesh material={wood}><boxGeometry args={[1.45, 0.62, 0.52]} /></mesh>
        <mesh material={darkWood} position={[-0.45, 0.42, 0]}><boxGeometry args={[0.55, 0.35, 0.48]} /></mesh>
        <mesh material={ironMat} position={[0.45, 0.48, 0]}><cylinderGeometry args={[0.11, 0.13, 0.36, 10]} /></mesh>
        <mesh material={bGold} position={[0.76, 0.06, 0]}><sphereGeometry args={[0.12, 10, 8]} /></mesh>
        {[-0.48, 0, 0.48].map((wx, i) => (
          <mesh key={i} material={ironMat} position={[wx, -0.30, 0.27]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.13, 0.13, 0.05, 10]} />
          </mesh>
        ))}
        {[0, 1, 2].map((k) => {
          const lift = ((t * 1.6 + k * 0.4) % 1.2);
          return (
            <mesh key={k} position={[0.45 - lift * 0.6, 0.78 + lift * 0.65, 0]}>
              <sphereGeometry args={[0.12 + lift * 0.1, 8, 6]} />
              <meshBasicMaterial color="#ebe6dc" transparent opacity={Math.max(0, 0.55 - lift * 0.4)} />
            </mesh>
          );
        })}
      </group>

      {/* Sweeping Night Searchlight Cones */}
      {glow > 0.5 && (
        <>
          <group position={[-3.2, 0.2, -1.5]} rotation={[0.15, 0, sweepL]}>
            <mesh material={searchMat} position={[0, 5.5, 0]}><coneGeometry args={[1.4, 11.5, 14, 1, true]} /></mesh>
          </group>
          <group position={[3.2, 0.2, -1.5]} rotation={[0.15, 0, sweepR]}>
            <mesh material={searchMat} position={[0, 5.5, 0]}><coneGeometry args={[1.4, 11.5, 14, 1, true]} /></mesh>
          </group>
        </>
      )}

      {/* Detailed Gotha-Style Biplane Bomber with Spinning Propellers */}
      {bomberZ > -50 && (
        <group position={[0, 10.4, bomberZ]}>
          <mesh material={planeMat}><boxGeometry args={[0.45, 0.35, 2.5]} /></mesh>
          <mesh material={wingMat} position={[0, 0.24, 0.2]}><boxGeometry args={[4.6, 0.07, 0.72]} /></mesh>
          <mesh material={wingMat} position={[0, -0.14, 0.2]}><boxGeometry args={[4.2, 0.07, 0.65]} /></mesh>
          {[-1.4, -0.5, 0.5, 1.4].map((sx, i) => (
            <mesh key={i} material={ironMat} position={[sx, 0.05, 0.2]}><boxGeometry args={[0.05, 0.38, 0.05]} /></mesh>
          ))}
          <mesh material={planeMat} position={[0, 0.26, -1.05]}><boxGeometry args={[1.5, 0.45, 0.4]} /></mesh>
          {[-0.95, 0.95].map((px, i) => (
            <mesh key={i} material={ironMat} position={[px, 0.05, 0.62]} rotation={[0, 0, t * 28]}>
              <boxGeometry args={[0.55, 0.06, 0.04]} />
            </mesh>
          ))}
        </group>
      )}

      {/* Bomb Explosion & Smoke Plume */}
      {flashA > 0 && (
        <group position={[0.4, 1.6, -1.4]}>
          <mesh><sphereGeometry args={[1.5, 14, 12]} /><meshBasicMaterial color="#ff9933" transparent opacity={0.62} /></mesh>
          <mesh position={[0, 0.6, 0]}><sphereGeometry args={[0.92, 12, 10]} /><meshBasicMaterial color="#ffe680" transparent opacity={0.78} /></mesh>
          <mesh position={[-0.7, 1.5, 0.3]}><sphereGeometry args={[0.78, 10, 8]} /><meshBasicMaterial color="#4a4440" transparent opacity={0.5} /></mesh>
        </group>
      )}
    </group>
  );
};

export const SetBefore: React.FC<P> = ({f, st, cam, tod}) => (
  <>
    <Town tod={tod} />
    <StreetClock hours={st.hours} />
    <Banner shot={shotAt(f).name} />
    <DecoyYard f={f} shot={shotAt(f).name} glow={st.decoyGlow} trainX={st.trainX} bomberZ={st.bomberZ} flashA={st.flashA} />
    {st.cars.map((c, i) => <Car key={i} c={c} />)}
    <ThingsView t={st.things} f={f} cam={cam} />
  </>
);

export const SetAfter: React.FC<P> = () => null;
