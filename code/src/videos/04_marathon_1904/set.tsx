// 1904 St. Louis Olympic Marathon 3D Set: textured dirt track, grandstands, finish arch, water pump, apple tree, wild dog, vintage car, podium.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {shotAt} from '../../engine/core/clock';
import type {Tod} from '../../engine/look/look';

export const AUDIO: {voice: string | null; bed: string | null} = {voice: null, bed: null};
export const useSetData = () => null;
export const SetAfter: React.FC<any> = () => null;

const mkCanvas = (w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

const InkBox: React.FC<{
  size: [number, number, number];
  pos?: [number, number, number];
  rot?: [number, number, number];
  color: string;
  map?: THREE.Texture;
  ink?: number;
}> = ({size, pos = [0, 0, 0], rot = [0, 0, 0], color, map, ink = 0.03}) => {
  const geo = useMemo(() => new THREE.BoxGeometry(size[0], size[1], size[2]), [size[0], size[1], size[2]]);
  const edges = useMemo(() => new THREE.EdgesGeometry(geo, 22), [geo]);
  return (
    <group position={pos} rotation={rot}>
      <mesh geometry={geo} castShadow receiveShadow>
        <meshToonMaterial color={color} map={map} />
      </mesh>
      {ink > 0 && (
        <lineSegments geometry={edges}>
          <lineBasicMaterial color="#1d1816" />
        </lineSegments>
      )}
    </group>
  );
};

export const SetBefore: React.FC<{d?: any; f: number; st?: any; cam?: any; vel?: any; tod?: Tod}> = ({f}) => {
  const s = shotAt(f);
  const shot = s.name;
  const t = f / 30;

  const dirtTex = useMemo(() => mkCanvas(256, 256, (ctx) => {
    ctx.fillStyle = '#c8a678';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = i % 3 === 0 ? '#b28c5c' : i % 3 === 1 ? '#d8ba8c' : '#9c784c';
      ctx.fillRect((i * 73) % 256, (i * 137) % 256, 4 + (i % 6), 2 + (i % 4));
    }
    ctx.fillStyle = 'rgba(130, 95, 58, 0.28)';
    ctx.fillRect(58, 0, 14, 256);
    ctx.fillRect(184, 0, 14, 256);
  }), []);

  const grassTex = useMemo(() => mkCanvas(256, 256, (ctx) => {
    ctx.fillStyle = '#7ea154';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 400; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#6b8e45' : '#93b666';
      ctx.fillRect((i * 59) % 256, (i * 97) % 256, 6, 3);
    }
  }), []);

  const woodTex = useMemo(() => mkCanvas(256, 256, (ctx) => {
    ctx.fillStyle = '#8b5e3c';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#654026';
    ctx.lineWidth = 3;
    for (let y = 16; y < 256; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
  }), []);

  const bannerTex = useMemo(() => mkCanvas(512, 128, (ctx) => {
    ctx.fillStyle = '#f7efe0';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = '#b9312a';
    ctx.fillRect(0, 0, 512, 18);
    ctx.fillStyle = '#24457a';
    ctx.fillRect(0, 110, 512, 18);
    ctx.fillStyle = '#1f1c1a';
    ctx.font = 'bold 46px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ST. LOUIS 1904 • FINISH', 256, 64);
  }), []);

  const mileTex = useMemo(() => mkCanvas(256, 128, (ctx) => {
    ctx.fillStyle = '#f2e6cf';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#3b2b20';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 248, 120);
    ctx.fillStyle = '#2b211b';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(shot === 'heat' ? 'WATER 12 MI' : shot === 'car' ? 'MILE 9' : 'OLYMPIC WAY', 128, 74);
  }), [shot]);

  const showStadium = shot === 'hook' || shot === 'car' || shot === 'poison' || shot === 'finish';
  const showPump = shot === 'heat';
  const showOrchard = shot === 'dog';
  const showCar = shot === 'car';
  const showPodium = shot === 'finish';

  const carX = showCar ? Math.min(3.5, -5.5 + (t - 23.2) * 1.45) : -12;
  const dogHop = showOrchard ? Math.abs(Math.sin(t * 9)) * 0.25 : 0;
  const dogX = showOrchard ? -2.2 + Math.sin(t * 2.2) * 0.8 : -15;

  return (
    <group>
      <color attach="background" args={[shot === 'heat' ? '#f4c98c' : '#8ec4e6']} />
      <fog attach="fog" args={[shot === 'heat' ? '#f4c98c' : '#b7d9ec', 22, 62]} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[90, 90]} />
        <meshToonMaterial color="#7ea154" map={grassTex} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 3.5]} receiveShadow>
        <planeGeometry args={[28, 7.6]} />
        <meshToonMaterial color="#c8a678" map={dirtTex} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -0.25]}>
        <planeGeometry args={[28, 0.14]} />
        <meshBasicMaterial color="#efe8d8" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 7.25]}>
        <planeGeometry args={[28, 0.14]} />
        <meshBasicMaterial color="#efe8d8" />
      </mesh>

      {[-10, -6, -2, 2, 6, 10].map((x) => (
        <group key={x} position={[x, 0, -1.2]}>
          <InkBox size={[0.18, 1.0, 0.18]} pos={[0, 0.5, 0]} color="#8b5e3c" map={woodTex} />
          <InkBox size={[4.0, 0.12, 0.08]} pos={[2.0, 0.78, 0]} color="#9d6d48" map={woodTex} />
          <InkBox size={[4.0, 0.12, 0.08]} pos={[2.0, 0.42, 0]} color="#9d6d48" map={woodTex} />
        </group>
      ))}

      <group position={[4.4, 0, 0.4]} rotation={[0, -0.25, 0]}>
        <InkBox size={[0.14, 2.1, 0.14]} pos={[0, 1.05, 0]} color="#6f482c" />
        <InkBox size={[1.5, 0.75, 0.1]} pos={[0, 1.85, 0.06]} color="#f2e6cf" map={mileTex} />
      </group>

      {showStadium && (
        <group position={[0, 0, -5.2]}>
          <InkBox size={[18, 0.9, 2.2]} pos={[0, 0.45, 0]} color="#8b5e3c" map={woodTex} />
          <InkBox size={[18, 0.9, 2.0]} pos={[0, 1.35, -1.1]} color="#7a5032" map={woodTex} />
          <InkBox size={[18, 0.9, 1.8]} pos={[0, 2.25, -2.1]} color="#6a4329" map={woodTex} />
          {[-6.5, -3.2, 0, 3.2, 6.5].map((bx, i) => (
            <InkBox key={i} size={[2.8, 0.45, 0.1]} pos={[bx, 0.95, 1.12]} color={i % 2 === 0 ? '#b9312a' : '#24457a'} />
          ))}
          <group position={[0, 0, 6.8]}>
            <InkBox size={[0.32, 3.8, 0.32]} pos={[-2.9, 1.9, 0]} color="#efe8d8" />
            <InkBox size={[0.32, 3.8, 0.32]} pos={[2.9, 1.9, 0]} color="#efe8d8" />
            <InkBox size={[6.4, 1.15, 0.24]} pos={[0, 3.55, 0]} color="#f7efe0" map={bannerTex} />
            <InkBox size={[5.5, 0.08, 0.04]} pos={[0, 1.05, 0]} color="#d8382c" />
          </group>
        </group>
      )}

      {showPump && (
        <group position={[-3.6, 0, 1.4]}>
          <InkBox size={[1.1, 0.7, 1.1]} pos={[0, 0.35, 0]} color="#8d8a82" />
          <InkBox size={[0.16, 1.5, 0.16]} pos={[0, 1.0, 0]} color="#3a4046" />
          <InkBox size={[0.55, 0.1, 0.1]} pos={[0.25, 1.45, 0]} rot={[0, 0, -0.35]} color="#4e565e" />
          <InkBox size={[0.38, 0.42, 0.38]} pos={[0.55, 0.21, 0.25]} color="#8b5e3c" map={woodTex} />
        </group>
      )}

      {showOrchard && (
        <group>
          <group position={[3.2, 0, 1.6]}>
            <InkBox size={[0.52, 2.3, 0.52]} pos={[0, 1.15, 0]} color="#6f482c" map={woodTex} />
            <mesh position={[0, 2.9, 0]} castShadow>
              <dodecahedronGeometry args={[1.65, 1]} />
              <meshToonMaterial color="#4c843c" />
            </mesh>
            <mesh position={[-0.9, 2.45, 0.5]} castShadow>
              <dodecahedronGeometry args={[1.05, 1]} />
              <meshToonMaterial color="#5c9846" />
            </mesh>
            {[[-0.6, 0.12, 0.8], [0.5, 0.12, 1.0], [-0.2, 2.3, 1.2], [0.7, 2.6, 0.9]].map((ap, i) => (
              <mesh key={i} position={ap as [number, number, number]}>
                <sphereGeometry args={[0.12, 10, 10]} />
                <meshToonMaterial color={i % 2 === 0 ? '#c9332b' : '#96b834'} />
              </mesh>
            ))}
          </group>
          <group position={[dogX, dogHop, 4.3]}>
            <InkBox size={[0.9, 0.42, 0.36]} pos={[0, 0.48, 0]} color="#8c5832" />
            <InkBox size={[0.34, 0.34, 0.32]} pos={[0.52, 0.72, 0]} color="#8c5832" />
            <InkBox size={[0.24, 0.16, 0.22]} pos={[0.74, 0.68, 0]} color="#5a361c" />
            <InkBox size={[0.12, 0.34, 0.12]} pos={[-0.32, 0.18, 0.12]} color="#6e4222" />
            <InkBox size={[0.12, 0.34, 0.12]} pos={[0.32, 0.18, -0.12]} color="#6e4222" />
            <InkBox size={[0.35, 0.09, 0.09]} pos={[-0.56, 0.65, 0]} rot={[0, 0, 0.6]} color="#8c5832" />
          </group>
        </group>
      )}

      {showCar && (
        <group position={[carX, 0, 2.2]}>
          <InkBox size={[2.7, 0.72, 1.35]} pos={[0, 0.68, 0]} color="#284664" />
          <InkBox size={[1.3, 0.62, 1.22]} pos={[-0.25, 1.22, 0]} color="#1e2228" />
          <InkBox size={[0.22, 0.55, 1.22]} pos={[0.72, 1.2, 0]} color="#d4b04c" />
          {[[-0.85, 0.36, 0.74], [0.85, 0.36, 0.74], [-0.85, 0.36, -0.74], [0.85, 0.36, -0.74]].map((wp, i) => (
            <mesh key={i} position={wp as [number, number, number]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.36, 0.36, 0.14, 16]} />
              <meshToonMaterial color="#2a2420" />
            </mesh>
          ))}
        </group>
      )}

      {showPodium && (
        <group position={[0, 0, 1.4]}>
          <InkBox size={[1.1, 0.55, 0.9]} pos={[0, 0.275, 0]} color="#f2ede2" />
          <InkBox size={[1.0, 0.35, 0.9]} pos={[-1.05, 0.175, 0]} color="#e2ddd2" />
          <InkBox size={[1.0, 0.25, 0.9]} pos={[1.05, 0.125, 0]} color="#d6d0c4" />
          <mesh position={[0, 0.85, 0]} castShadow>
            <cylinderGeometry args={[0.18, 0.08, 0.36, 14]} />
            <meshToonMaterial color="#ebb834" />
          </mesh>
        </group>
      )}
    </group>
  );
};
