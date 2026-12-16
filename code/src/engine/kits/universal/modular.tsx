// ENGINE kits/universal/modular: reusable toon-inked 3D environment blocks for any era or genre
// (ancient, medieval, modern, rural, nature, science, hospital, ship, futuristic) matching Ricks Clips style.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {INK} from '../../chars_full/charparts';
import type {V3} from '../../core/clock';

const inkMat = new THREE.LineBasicMaterial({color: INK});
const toon = (color: string, roughness = 0.85) => new THREE.MeshStandardMaterial({color, roughness, metalness: 0.05});

const Box: React.FC<{pos: V3; size: V3; col: string; rot?: V3; edge?: boolean}> = ({pos, size, col, rot = [0, 0, 0], edge = true}) => {
  const geo = useMemo(() => new THREE.BoxGeometry(...size), [size[0], size[1], size[2]]);
  const edges = useMemo(() => (edge ? new THREE.EdgesGeometry(geo) : null), [geo, edge]);
  return (
    <group position={pos} rotation={rot}>
      <mesh geometry={geo} castShadow receiveShadow>
        <meshStandardMaterial color={col} roughness={0.85} metalness={0.05} />
      </mesh>
      {edges && <lineSegments geometry={edges} material={inkMat} />}
    </group>
  );
};

export type GroundKind = 'grass' | 'sand' | 'stone' | 'wood' | 'metal' | 'snow' | 'asphalt';
const GROUND_COLS: Record<GroundKind, string> = {
  grass: '#6b9c4e', sand: '#e3c58b', stone: '#9a968e', wood: '#8a5a32', metal: '#4a5568', snow: '#eef4fa', asphalt: '#484a54',
};

export const GroundPlane: React.FC<{kind?: GroundKind; color?: string; size?: [number, number]}> = ({kind = 'stone', color, size = [120, 120]}) => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
    <planeGeometry args={size} />
    <meshStandardMaterial color={color ?? GROUND_COLS[kind]} roughness={0.92} />
  </mesh>
);

export const RoomShell: React.FC<{width?: number; depth?: number; height?: number; wallCol?: string; floorCol?: string; roof?: boolean}> = ({
  width = 10, depth = 12, height = 3.4, wallCol = '#f4ead6', floorCol = '#8a5a32', roof = true,
}) => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} receiveShadow>
      <planeGeometry args={[width, depth]} />
      <meshStandardMaterial color={floorCol} roughness={0.85} />
    </mesh>
    <Box pos={[0, height / 2, -depth / 2]} size={[width, height, 0.25]} col={wallCol} />
    <Box pos={[-width / 2, height / 2, 0]} size={[0.25, height, depth]} col={wallCol} />
    <Box pos={[width / 2, height / 2, 0]} size={[0.25, height, depth]} col={wallCol} />
    {roof && <Box pos={[0, height + 0.1, 0]} size={[width + 0.3, 0.2, depth + 0.3]} col={'#5b4636'} />}
  </group>
);

export const PillarRow: React.FC<{positions: V3[]; height?: number; radius?: number; col?: string}> = ({
  positions, height = 3.2, radius = 0.28, col = '#e8dcc4',
}) => (
  <group>
    {positions.map((p, i) => (
      <group key={i} position={p}>
        <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[radius, radius * 1.08, height, 10]} />
          <meshStandardMaterial color={col} roughness={0.85} />
        </mesh>
        <Box pos={[0, 0.12, 0]} size={[radius * 2.4, 0.24, radius * 2.4]} col={col} />
        <Box pos={[0, height - 0.12, 0]} size={[radius * 2.4, 0.24, radius * 2.4]} col={col} />
      </group>
    ))}
  </group>
);

export const TreeCluster: React.FC<{positions: V3[]; leafCol?: string; trunkCol?: string; scale?: number}> = ({
  positions, leafCol = '#4f8f48', trunkCol = '#6b4428', scale = 1,
}) => (
  <group>
    {positions.map((p, i) => (
      <group key={i} position={p} scale={scale}>
        <mesh position={[0, 0.9, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.14, 0.2, 1.8, 7]} />
          <meshStandardMaterial color={trunkCol} roughness={0.9} />
        </mesh>
        <mesh position={[0, 2.2, 0]} castShadow receiveShadow>
          <dodecahedronGeometry args={[0.95, 0]} />
          <meshStandardMaterial color={leafCol} roughness={0.85} />
        </mesh>
      </group>
    ))}
  </group>
);

export const LabConsole: React.FC<{pos: V3; rot?: V3; bodyCol?: string; screenCol?: string; active?: boolean}> = ({
  pos, rot = [0, 0, 0], bodyCol = '#4a5568', screenCol = '#4fd1c5', active = false,
}) => (
  <group position={pos} rotation={rot}>
    <Box pos={[0, 0.45, 0]} size={[1.8, 0.9, 0.7]} col={bodyCol} />
    <Box pos={[0, 1.15, -0.15]} size={[1.4, 0.65, 0.12]} col={'#2d3748'} />
    <mesh position={[0, 1.15, -0.08]}>
      <planeGeometry args={[1.25, 0.5]} />
      <meshBasicMaterial color={active ? '#a7fff4' : screenCol} />
    </mesh>
  </group>
);

export const TableSet: React.FC<{pos: V3; rot?: V3; col?: string}> = ({pos, rot = [0, 0, 0], col = '#8a5a32'}) => (
  <group position={pos} rotation={rot}>
    <Box pos={[0, 0.75, 0]} size={[1.4, 0.08, 0.85]} col={col} />
    {[[-0.58, -0.32], [0.58, -0.32], [-0.58, 0.32], [0.58, 0.32]].map(([x, z], i) => (
      <Box key={i} pos={[x, 0.36, z]} size={[0.08, 0.72, 0.08]} col={col} edge={false} />
    ))}
  </group>
);

export type SolidBox = [number, number, number, number, number, number, string];
/** Convert a modular Box/prop centre+size into a 7-tuple compatible with SOLIDS and LOGIC_SOLIDS. */
export const solidOf = (pos: V3, size: V3, name = 'prop', rotY = 0): SolidBox => {
  const c = Math.abs(Math.cos(rotY)), s = Math.abs(Math.sin(rotY));
  const hx = (size[0] / 2) * c + (size[2] / 2) * s;
  const hz = (size[0] / 2) * s + (size[2] / 2) * c;
  return [pos[0] - hx, pos[0] + hx, pos[1] - size[1] / 2, pos[1] + size[1] / 2, pos[2] - hz, pos[2] + hz, name];
};

export type EnvPresetName = 'ancient' | 'medieval' | 'modern' | 'rural' | 'nature' | 'science' | 'hospital' | 'ship' | 'futuristic';
export type EnvLightCfg = {sunMult: number; ambMult: number; rimMult: number; lampColor: string; lampIntensity: number; indoor: boolean};

export const ENV_PRESETS: Record<EnvPresetName, {ground: GroundKind; groundCol: string; wallCol: string; accent: string; indoor: boolean; lamps: V3[]; light: EnvLightCfg}> = {
  ancient:    {ground: 'sand',    groundCol: '#dfc084', wallCol: '#d9c39e', accent: '#b87638', indoor: false, lamps: [],
               light: {sunMult: 1.12, ambMult: 1.0, rimMult: 0.95, lampColor: '#ffcf8a', lampIntensity: 0, indoor: false}},
  medieval:   {ground: 'stone',   groundCol: '#8a867e', wallCol: '#7b756d', accent: '#8a4a24', indoor: false, lamps: [[-2.6, 2.2, -3.5], [2.6, 2.2, -3.5]],
               light: {sunMult: 0.95, ambMult: 0.95, rimMult: 1.05, lampColor: '#ffb35e', lampIntensity: 6, indoor: false}},
  modern:     {ground: 'wood',    groundCol: '#8a5a32', wallCol: '#f4ead6', accent: '#3d4a66', indoor: true,  lamps: [[0, 2.95, -4], [0, 2.95, 1]],
               light: {sunMult: 0.72, ambMult: 1.15, rimMult: 1.0, lampColor: '#ffd9a0', lampIntensity: 8.5, indoor: true}},
  rural:      {ground: 'grass',   groundCol: '#6b9c4e', wallCol: '#c89b62', accent: '#7a3b22', indoor: false, lamps: [],
               light: {sunMult: 1.08, ambMult: 1.05, rimMult: 1.0, lampColor: '#ffcf8a', lampIntensity: 0, indoor: false}},
  nature:     {ground: 'grass',   groundCol: '#568c42', wallCol: '#6b4428', accent: '#3f9a8c', indoor: false, lamps: [],
               light: {sunMult: 1.05, ambMult: 1.05, rimMult: 1.0, lampColor: '#ffcf8a', lampIntensity: 0, indoor: false}},
  science:    {ground: 'metal',   groundCol: '#d8e0e8', wallCol: '#eef4fa', accent: '#3f9a8c', indoor: true,  lamps: [[0, 2.95, -5], [0, 2.95, 0]],
               light: {sunMult: 0.68, ambMult: 1.25, rimMult: 1.15, lampColor: '#e2f4ff', lampIntensity: 9.0, indoor: true}},
  hospital:   {ground: 'metal',   groundCol: '#e4eef2', wallCol: '#f5fafc', accent: '#3f9a8c', indoor: true,  lamps: [[0, 2.95, -5], [0, 2.95, 0]],
               light: {sunMult: 0.70, ambMult: 1.28, rimMult: 1.1, lampColor: '#f0faff', lampIntensity: 9.2, indoor: true}},
  ship:       {ground: 'wood',    groundCol: '#7a4b28', wallCol: '#5c381c', accent: '#d8b040', indoor: false, lamps: [[0, 2.4, -3.2]],
               light: {sunMult: 1.05, ambMult: 1.0, rimMult: 1.08, lampColor: '#ffd490', lampIntensity: 5.0, indoor: false}},
  futuristic: {ground: 'metal',   groundCol: '#2d3748', wallCol: '#3a465c', accent: '#4fd1c5', indoor: true,  lamps: [[0, 2.95, -5], [0, 2.95, 0]],
               light: {sunMult: 0.62, ambMult: 1.18, rimMult: 1.25, lampColor: '#8ef5eb', lampIntensity: 8.8, indoor: true}},
};

export const envLighting = (preset: EnvPresetName): EnvLightCfg => ENV_PRESETS[preset].light;

export type Prop3DKind =
  | 'desk' | 'altar' | 'bed' | 'wheel' | 'crate' | 'console' | 'pillar' | 'tree' | 'bench' | 'chest'
  | 'door' | 'machine' | 'banner' | 'lamp' | 'monitor' | 'arch' | 'bookshelf' | 'counter' | 'rock' | 'fountain';

const PROP_BOUNDS: Record<Prop3DKind, {cy: number; size: V3}> = {
  desk:      {cy: 0.4,  size: [1.4, 0.8, 0.85]},
  altar:     {cy: 0.55, size: [1.6, 1.1, 0.9]},
  bed:       {cy: 0.35, size: [1.1, 0.7, 2.0]},
  wheel:     {cy: 0.55, size: [0.8, 1.1, 0.5]},
  crate:     {cy: 0.35, size: [0.7, 0.7, 0.7]},
  console:   {cy: 0.75, size: [1.8, 1.5, 0.7]},
  pillar:    {cy: 1.6,  size: [0.68, 3.2, 0.68]},
  tree:      {cy: 1.5,  size: [1.5, 3.0, 1.5]},
  bench:     {cy: 0.25, size: [1.5, 0.5, 0.55]},
  chest:     {cy: 0.3,  size: [0.9, 0.6, 0.55]},
  door:      {cy: 1.1,  size: [1.05, 2.2, 0.2]},
  machine:   {cy: 0.85, size: [1.2, 1.7, 0.9]},
  banner:    {cy: 1.3,  size: [0.5, 2.6, 0.16]},
  lamp:      {cy: 1.2,  size: [0.35, 2.4, 0.35]},
  monitor:   {cy: 0.8,  size: [0.9, 1.6, 0.4]},
  arch:      {cy: 1.6,  size: [2.4, 3.2, 0.55]},
  bookshelf: {cy: 1.1,  size: [1.5, 2.2, 0.45]},
  counter:   {cy: 0.5,  size: [2.0, 1.0, 0.75]},
  rock:      {cy: 0.45, size: [1.2, 0.9, 1.1]},
  fountain:  {cy: 0.5,  size: [1.8, 1.0, 1.8]},
};

/** Build a matching collision box for any Prop3D or custom modular obstacle (supports Y rotation & open door). */
export const propSolidOf = (kind: Prop3DKind, pos: V3, name?: string, rotY = 0, doorOpen = 0): SolidBox => {
  const b = PROP_BOUNDS[kind];
  if (kind === 'door') {
    const theta = doorOpen * (Math.PI / 2);
    const halfW = b.size[0] / 2; // hinge at local x = -halfW (0.525)
    const dxLocal = -halfW + halfW * Math.cos(theta);
    const dzLocal = -halfW * Math.sin(theta);
    const wx = pos[0] + dxLocal * Math.cos(rotY) + dzLocal * Math.sin(rotY);
    const wz = pos[2] - dxLocal * Math.sin(rotY) + dzLocal * Math.cos(rotY);
    return solidOf([wx, pos[1] + b.cy, wz], b.size, name ?? kind, rotY + theta);
  }
  return solidOf([pos[0], pos[1] + b.cy, pos[2]], b.size, name ?? kind, rotY);
};

export const Prop3D: React.FC<{kind: Prop3DKind; pos: V3; rot?: V3; col?: string; doorOpen?: number; active?: boolean}> = ({
  kind, pos, rot = [0, 0, 0], col, doorOpen = 0, active = false,
}) => {
  if (kind === 'bed') return (
    <group position={pos} rotation={rot}>
      <Box pos={[0, 0.35, 0]} size={[1.1, 0.25, 2.0]} col={col ?? '#d8e4ea'} />
      <Box pos={[0, 0.55, -0.75]} size={[0.95, 0.16, 0.4]} col={'#ffffff'} />
    </group>
  );
  if (kind === 'altar') return <Box pos={[pos[0], pos[1] + 0.55, pos[2]]} rot={rot} size={[1.6, 1.1, 0.9]} col={col ?? '#d8cbb4'} />;
  if (kind === 'wheel') return (
    <group position={pos} rotation={rot}>
      <Box pos={[0, 0.55, 0]} size={[0.28, 1.1, 0.28]} col={col ?? '#6b4428'} />
      <mesh position={[0, 1.05, 0.16]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.38, 0.38, 0.08, 12]} /><meshStandardMaterial color={col ?? '#8a5a32'} /></mesh>
    </group>
  );
  if (kind === 'crate') return <Box pos={[pos[0], pos[1] + 0.35, pos[2]]} rot={rot} size={[0.7, 0.7, 0.7]} col={col ?? '#b57b45'} />;
  if (kind === 'console') return <LabConsole pos={pos} rot={rot} screenCol={col ?? '#4fd1c5'} active={active} />;
  if (kind === 'pillar') return <PillarRow positions={[pos]} col={col ?? '#e8dcc4'} />;
  if (kind === 'tree') return <TreeCluster positions={[pos]} leafCol={col ?? '#4f8f48'} />;
  if (kind === 'bench') return (
    <group position={pos} rotation={rot}>
      <Box pos={[0, 0.42, 0]} size={[1.5, 0.08, 0.55]} col={col ?? '#8a5a32'} />
      <Box pos={[-0.62, 0.2, 0]} size={[0.1, 0.4, 0.48]} col={'#4a5568'} edge={false} />
      <Box pos={[0.62, 0.2, 0]} size={[0.1, 0.4, 0.48]} col={'#4a5568'} edge={false} />
    </group>
  );
  if (kind === 'chest') return (
    <group position={pos} rotation={rot}>
      <Box pos={[0, 0.26, 0]} size={[0.9, 0.52, 0.55]} col={col ?? '#7a4b28'} />
      <Box pos={[0, 0.54, 0]} size={[0.92, 0.1, 0.57]} col={'#d8b040'} />
    </group>
  );
  if (kind === 'door') return (
    <group position={pos} rotation={rot}>
      <group position={[-0.525, 0, 0]} rotation={[0, doorOpen * (Math.PI / 2), 0]}>
        <Box pos={[0.525, 1.1, 0]} size={[1.05, 2.2, 0.14]} col={col ?? '#7a4b28'} />
        <Box pos={[0.88, 1.05, 0.09]} size={[0.08, 0.12, 0.06]} col={'#d8b040'} edge={false} />
      </group>
    </group>
  );
  if (kind === 'machine') return (
    <group position={pos} rotation={rot}>
      <Box pos={[0, 0.85, 0]} size={[1.2, 1.7, 0.9]} col={col ?? '#4a5568'} />
      <Box pos={[0, 1.35, 0.47]} size={[0.7, 0.4, 0.06]} col={active ? '#a7fff4' : '#4fd1c5'} edge={false} />
      <Box pos={[0.35, 0.95, 0.47]} size={[0.14, 0.14, 0.06]} col={active ? '#f2b234' : '#d0532f'} edge={false} />
    </group>
  );
  if (kind === 'banner') return (
    <group position={pos} rotation={rot}>
      <Box pos={[0, 1.3, 0]} size={[0.1, 2.6, 0.1]} col={'#5b4636'} />
      <Box pos={[0, 1.85, 0.08]} size={[0.5, 1.1, 0.05]} col={col ?? '#d0532f'} />
    </group>
  );
  if (kind === 'lamp') return (
    <group position={pos} rotation={rot}>
      <Box pos={[0, 1.15, 0]} size={[0.12, 2.3, 0.12]} col={'#2d3748'} />
      <Box pos={[0, 2.35, 0]} size={[0.34, 0.28, 0.34]} col={col ?? '#ffd9a0'} />
    </group>
  );
  if (kind === 'monitor') return (
    <group position={pos} rotation={rot}>
      <Box pos={[0, 0.55, 0]} size={[0.45, 1.1, 0.35]} col={'#4a5568'} />
      <Box pos={[0, 1.3, 0]} size={[0.85, 0.55, 0.12]} col={active ? '#a7fff4' : (col ?? '#3f9a8c')} />
    </group>
  );
  if (kind === 'arch') return (
    <group position={pos} rotation={rot}>
      <Box pos={[-0.95, 1.4, 0]} size={[0.45, 2.8, 0.55]} col={col ?? '#d9c39e'} />
      <Box pos={[0.95, 1.4, 0]} size={[0.45, 2.8, 0.55]} col={col ?? '#d9c39e'} />
      <Box pos={[0, 2.95, 0]} size={[2.4, 0.45, 0.55]} col={col ?? '#d9c39e'} />
    </group>
  );
  if (kind === 'bookshelf') return (
    <group position={pos} rotation={rot}>
      <Box pos={[0, 1.1, 0]} size={[1.5, 2.2, 0.45]} col={col ?? '#6b4428'} />
      <Box pos={[0, 0.7, 0.24]} size={[1.25, 0.22, 0.04]} col={'#d0532f'} edge={false} />
      <Box pos={[0, 1.4, 0.24]} size={[1.25, 0.22, 0.04]} col={'#3f9a8c'} edge={false} />
    </group>
  );
  if (kind === 'counter') return <Box pos={[pos[0], pos[1] + 0.5, pos[2]]} rot={rot} size={[2.0, 1.0, 0.75]} col={col ?? '#8a5a32'} />;
  if (kind === 'rock') return (
    <group position={pos} rotation={rot}>
      <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.62, 0]} />
        <meshStandardMaterial color={col ?? '#7b756d'} roughness={0.9} />
      </mesh>
    </group>
  );
  if (kind === 'fountain') return (
    <group position={pos} rotation={rot}>
      <Box pos={[0, 0.25, 0]} size={[1.8, 0.5, 1.8]} col={col ?? '#b8b4b0'} />
      <Box pos={[0, 0.65, 0]} size={[0.5, 0.7, 0.5]} col={'#7fd8ff'} />
    </group>
  );
  return <TableSet pos={pos} rot={rot} col={col} />;
};

export type CustomPropSpec = {
  kind: Prop3DKind;
  pos: V3;
  rot?: V3;
  col?: string;
  name?: string;
  doorOpen?: number;
  active?: boolean;
  hidden?: boolean;
};

/** Generate automatic collision data for custom scene props and interactive world objects. */
export const customPropsSolids = (props: CustomPropSpec[] = []): SolidBox[] =>
  props.filter((p) => !p.hidden).map((p, i) => propSolidOf(p.kind, p.pos, p.name ?? `custom-${p.kind}-${i}`, p.rot?.[1] ?? 0, p.doorOpen ?? 0));

const PRESET_PROPS: Record<EnvPresetName, CustomPropSpec[]> = {
  ancient: [
    {kind: 'pillar', pos: [-3, 0, -4]}, {kind: 'pillar', pos: [3, 0, -4]},
    {kind: 'pillar', pos: [-3, 0, 0]},  {kind: 'pillar', pos: [3, 0, 0]},
    {kind: 'altar', pos: [0, 0, -3.6]}, {kind: 'arch', pos: [0, 0, -5.6]},
    {kind: 'banner', pos: [-2.2, 0, -4.4], col: '#b87638'}, {kind: 'banner', pos: [2.2, 0, -4.4], col: '#b87638'},
  ],
  medieval: [
    {kind: 'crate', pos: [-2.4, 0, -2]}, {kind: 'chest', pos: [2.4, 0, -2.5], rot: [0, -0.35, 0]},
    {kind: 'pillar', pos: [-3.2, 0, -4.5], col: '#7b756d'}, {kind: 'pillar', pos: [3.2, 0, -4.5], col: '#7b756d'},
    {kind: 'banner', pos: [0, 0, -4.5], col: '#8a4a24'}, {kind: 'door', pos: [0, 0, -5.2], col: '#5c381c'},
  ],
  modern: [
    {kind: 'desk', pos: [0, 0, -3.2]}, {kind: 'bookshelf', pos: [3.5, 0, -4.8]},
    {kind: 'door', pos: [-3.4, 0, -5.8]}, {kind: 'lamp', pos: [2.8, 0, -4.2]},
  ],
  rural: [
    {kind: 'tree', pos: [-3.8, 0, -5]}, {kind: 'tree', pos: [3.6, 0, -4]}, {kind: 'tree', pos: [-4.2, 0, 1]},
    {kind: 'bench', pos: [2.0, 0, -2.2], rot: [0, -0.25, 0]}, {kind: 'crate', pos: [-2.2, 0, -2.6]},
    {kind: 'rock', pos: [3.2, 0, -1.8]},
  ],
  nature: [
    {kind: 'tree', pos: [-3.8, 0, -5]}, {kind: 'tree', pos: [3.6, 0, -4]}, {kind: 'tree', pos: [-4.2, 0, 1]},
    {kind: 'bench', pos: [1.8, 0, -2.5], col: '#6b4428'}, {kind: 'rock', pos: [-2.5, 0, -3.2]},
  ],
  science: [
    {kind: 'console', pos: [0, 0, -3.5], col: '#3f9a8c'},
    {kind: 'desk', pos: [2.6, 0, -2.2], col: '#d8e0e8'},
    {kind: 'machine', pos: [-2.8, 0, -3.8], col: '#4a5568'},
  ],
  hospital: [
    {kind: 'bed', pos: [2.2, 0, -2.5]}, {kind: 'counter', pos: [-2.6, 0, -1.6], col: '#e4eef2'},
    {kind: 'console', pos: [-2.2, 0, -3.5], col: '#3f9a8c'},
    {kind: 'monitor', pos: [1.2, 0, -3.6], col: '#4fd1c5'},
  ],
  ship: [
    {kind: 'wheel', pos: [0, 0, -3]},
    {kind: 'crate', pos: [-2.5, 0, -2.2]}, {kind: 'crate', pos: [2.5, 0, -2.2]},
    {kind: 'lamp', pos: [-1.8, 0, -3.6], col: '#d8b040'},
  ],
  futuristic: [
    {kind: 'console', pos: [0, 0, -3.5], col: '#4fd1c5'},
    {kind: 'chest', pos: [-2.6, 0, -2.4], col: '#4a5568'},
    {kind: 'machine', pos: [2.8, 0, -3.6], col: '#2d3748'},
  ],
};

export type EnvDims = {width?: number; depth?: number; height?: number; roof?: boolean};
export const envSolids = (preset: EnvPresetName, widthOrOpts: number | EnvDims = 10, depth = 12, height = 3.4, roof = true): SolidBox[] => {
  const opts = typeof widthOrOpts === 'object' ? widthOrOpts : {width: widthOrOpts, depth, height, roof};
  const w = opts.width ?? 10, d = opts.depth ?? 12, h = opts.height ?? 3.4, rf = opts.roof ?? true;
  const cfg = ENV_PRESETS[preset];
  const out: SolidBox[] = [];
  if (cfg.indoor) {
    out.push(
      solidOf([0, h / 2, -d / 2], [w, h, 0.25], `${preset}-back-wall`),
      solidOf([-w / 2, h / 2, 0], [0.25, h, d], `${preset}-left-wall`),
      solidOf([w / 2, h / 2, 0], [0.25, h, d], `${preset}-right-wall`),
    );
    if (rf) out.push(solidOf([0, h + 0.1, 0], [w + 0.3, 0.2, d + 0.3], `${preset}-roof`));
  }
  for (const [i, item] of PRESET_PROPS[preset].entries()) {
    out.push(propSolidOf(item.kind, item.pos, `${preset}-${item.kind}-${i}`, item.rot?.[1] ?? 0, item.doorOpen ?? 0));
  }
  return out;
};

export const sceneSolids = (preset: EnvPresetName, dims?: EnvDims, customProps: CustomPropSpec[] = []): SolidBox[] => [
  ...envSolids(preset, dims),
  ...customPropsSolids(customProps),
];

/** Resolve active environment preset for a frame `f` in multi-location videos. */
export type SceneSegment<T extends EnvPresetName = EnvPresetName> = {until: number; preset: T; dims?: EnvDims};
export const sceneSegAt = <T extends EnvPresetName = EnvPresetName>(f: number, segments: SceneSegment<T>[]): SceneSegment<T> => {
  for (const seg of segments) if (f < seg.until) return seg;
  return segments[segments.length - 1];
};
export const scenePresetAt = <T extends EnvPresetName = EnvPresetName>(f: number, segments: SceneSegment<T>[]): T => sceneSegAt(f, segments).preset;
export const lampsAt = (f: number, segments: SceneSegment[]): V3[] => ENV_PRESETS[scenePresetAt(f, segments)].lamps;
export const lightingAt = (f: number, segments: SceneSegment[]): EnvLightCfg => envLighting(scenePresetAt(f, segments));

export const WorldObjectsLayer: React.FC<{objects?: CustomPropSpec[]}> = ({objects = []}) => (
  <group>
    {objects.filter((o) => !o.hidden).map((o, i) => (
      <Prop3D key={o.name ?? `wo-${i}`} kind={o.kind} pos={o.pos} rot={o.rot} col={o.col} doorOpen={o.doorOpen} active={o.active} />
    ))}
  </group>
);

export const ModularScene: React.FC<{preset: EnvPresetName; width?: number; depth?: number; height?: number; roof?: boolean; customProps?: CustomPropSpec[]}> = ({
  preset, width = 10, depth = 12, height = 3.4, roof = true, customProps = [],
}) => {
  const cfg = ENV_PRESETS[preset];
  return (
    <group>
      <GroundPlane kind={cfg.ground} color={cfg.groundCol} />
      {cfg.indoor && <RoomShell width={width} depth={depth} height={height} wallCol={cfg.wallCol} floorCol={cfg.groundCol} roof={roof} />}
      {PRESET_PROPS[preset].map((item, i) => (
        <Prop3D key={`${preset}-${i}`} kind={item.kind} pos={item.pos} rot={item.rot} col={item.col ?? (item.kind === 'pillar' ? cfg.wallCol : undefined)} doorOpen={item.doorOpen} active={item.active} />
      ))}
      <WorldObjectsLayer objects={customProps} />
    </group>
  );
};

export {Box, toon};
