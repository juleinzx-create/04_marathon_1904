// ENGINE core/staging: generic staging helpers (paths, cars on paths, seats, auto gaze, velocities).
// The story's stage(f) lives in '@story/stage' and uses these.
import * as THREE from 'three';
import {shotAt, TOTAL, sm01, type V3} from './clock';
import {seq, type ActName, type PersonP} from '../chars/rig';
import type {Expr, PropKind} from '../chars/charparts';
import {LEG_DROP} from '../chars/charparts';
import type {CarP, MeterP} from '../kits/downtown/street';
import {stage} from '@story/stage';

/** car path: list of [frame, x, z] keys, smooth-stepped between keys; yaw follows the path tangent (front = (cos ry, -sin ry)) */
export type Key = [number, number, number];
export function pathAt(keys: Key[], lf: number): [number, number] {
  if (lf <= keys[0][0]) return [keys[0][1], keys[0][2]];
  for (let i = 1; i < keys.length; i++) if (lf <= keys[i][0]) { const [a, x0, z0] = keys[i - 1], [b, x1, z1] = keys[i], u = (lf - a) / (b - a);
    // x: constant speed inside a segment (eased only at the path ends), z: smooth lane change
    const ux = i === keys.length - 1 ? 1 - (1 - u) * (1 - u) : i === 1 && keys.length > 2 ? u * u : u;
    return [x0 + (x1 - x0) * ux, z0 + (z1 - z0) * sm01(u)]; }
  const k = keys[keys.length - 1]; return [k[1], k[2]];
}
export function carOn(keys: Key[], lf: number, col: string, base = Math.PI, driver?: string): CarP {
  const [x, z] = pathAt(keys, lf), [x2, z2] = pathAt(keys, lf + 1), [xb, zb] = pathAt(keys, lf - 1), dx = x2 - xb, dz = z2 - zb, mv = Math.hypot(dx, dz) > 1e-4;
  let ry = mv ? Math.atan2(-dz, dx) : base; if (mv && Math.cos(ry - base) < 0) ry += Math.PI;   // reversing keeps the nose
  let d = 0, px = keys[0][1], pz = keys[0][2]; for (let f = keys[0][0] + 1; f <= Math.min(lf, keys[keys.length - 1][0]); f++) { const q = pathAt(keys, f); d += Math.hypot(q[0] - px, q[1] - pz); px = q[0]; pz = q[1]; }
  return {p: [x, 0, z], ry, col, spin: d / 0.36, driver};
}
/** driver seat in world coordinates for a car pose (driver on the left = street side for a -x heading car) */
export const SEAT_Y = -0.07 + LEG_DROP;
export const seatOf = (c: CarP, side = 1): V3 => { const r = c.ry ?? 0, lx = -0.25, lz = -0.3 * side; return [c.p[0] + lx * Math.cos(r) + lz * Math.sin(r), SEAT_Y, c.p[2] - lx * Math.sin(r) + lz * Math.cos(r)]; };

/** story people without an explicit gaze look at the nearest scene partner (<= 4 m), else a meter close by (<= 2.5 m);
 *  people in cars and background walkers keep the rig default (off-centre resting turn). */
export function autoGaze(P: PersonP[], Mt: MeterP[]) {
  P.forEach((a) => {
    if (a.gaze || a.bg || a.inCar || a.look !== undefined) return;
    let best: V3 | undefined, bd = 4;
    for (const b of P) { if (b === a || b.bg) continue; const d = Math.hypot(b.p[0] - a.p[0], b.p[2] - a.p[2]); if (d < bd) { bd = d; best = [b.p[0], 1, b.p[2]]; } }
    if (!best) for (const m of Mt) { const d = Math.hypot(m.p[0] - a.p[0], m.p[2] - a.p[2]); if (d < Math.min(bd, 2.5)) { bd = d; best = [m.p[0], 1, m.p[2]]; } }
    if (best) a.gaze = best;
  });
}
export type Stage = ReturnType<typeof stage>;
/** per-person velocity (m/frame) from the neighbouring frame of the same shot -> walk direction / view choice */
export function velocities(f: number, st: Stage) {
  const name = shotAt(f).name, nf = shotAt(f + 1).name === name && f + 1 < TOTAL ? f + 1 : f - 1, o = stage(nf), sgn = nf > f ? 1 : -1;
  return st.people.map((p, i) => { const q = o.people[i]; if (!q || q.who !== p.who) return null;
    const v = new THREE.Vector3((q.p[0] - p.p[0]) * sgn, 0, (q.p[2] - p.p[2]) * sgn); return v.length() > 1 ? new THREE.Vector3() : v; });
}
export {stage};

/** Data-driven staging + world-state object interactions + single-source location resolver. */
import {ENV_PRESETS, envLighting, type CustomPropSpec, type EnvDims, type EnvPresetName, type Prop3DKind} from '../kits/universal/modular';

export type StageActorSpec = {
  who: PersonP['who'];
  pos: V3;
  act?: ActName;
  expr?: Expr;
  seq?: [number, ActName, Expr?][];
  prop?: {kind: PropKind; color?: string; hand?: 'L' | 'R'};
  gaze?: V3 | 'cam';
  sit?: boolean;
  talk?: boolean;
  dir?: 1 | -1;
};

export type WorldObjectRule = {
  id: string;
  kind: Prop3DKind;
  handKind?: PropKind;
  pos: V3;
  rot?: V3;
  col?: string;
  doorOpenAt?: [number, number];
  activeAt?: [number, number];
  pickupAt?: {frame: number; by: string; hand?: 'L' | 'R'};
  putdownAt?: {frame: number; pos: V3};
};

export type StageShotSpec = {
  location?: EnvPresetName;
  dims?: EnvDims;
  customProps?: CustomPropSpec[];
  actors: StageActorSpec[];
  extra?: string[];
};

export function resolveLocation(f: number, spec: Record<string, StageShotSpec>, fallback: EnvPresetName = 'modern') {
  const entry = spec[shotAt(f).name];
  const preset: EnvPresetName = entry?.location ?? fallback;
  return {
    preset,
    dims: entry?.dims,
    customProps: entry?.customProps ?? [],
    lamps: ENV_PRESETS[preset].lamps,
    lighting: envLighting(preset),
  };
}

export function resolveWorldObjects(f: number, rules: WorldObjectRule[] = [], P: PersonP[] = []): CustomPropSpec[] {
  return rules.map((r) => {
    const picked = r.pickupAt && f >= r.pickupAt.frame && (!r.putdownAt || f < r.putdownAt.frame);
    const putDown = r.putdownAt && f >= r.putdownAt.frame;
    if (picked && r.pickupAt) {
      const actor = P.find((a) => a.who === r.pickupAt!.by);
      if (actor && !actor.held3D) {
        actor.held3D = {kind: r.kind, col: r.col, hand: r.pickupAt.hand ?? 'R', scale: 0.42};
      }
    }
    let doorOpen = 0;
    if (r.doorOpenAt) {
      const [a, b] = r.doorOpenAt;
      doorOpen = f <= a ? 0 : f >= b ? 1 : sm01((f - a) / Math.max(1, b - a));
    }
    const active = r.activeAt ? (f >= r.activeAt[0] && f <= r.activeAt[1]) : false;
    return {
      name: r.id,
      kind: r.kind,
      pos: putDown ? r.putdownAt!.pos : r.pos,
      rot: r.rot,
      col: r.col,
      doorOpen,
      active,
      hidden: !!picked,
    };
  });
}

export function buildStage(f: number, spec: Record<string, StageShotSpec>, clockStart = 9, worldObjects: WorldObjectRule[] = []) {
  const s = shotAt(f), lf = s.lf, entry = spec[s.name], P: PersonP[] = [];
  if (entry) {
    for (const a of entry.actors) {
      const anim = a.seq ? seq(lf, a.seq) : {act: a.act ?? 'idle', expr: a.expr};
      P.push({who: a.who, p: a.pos, ...anim, prop: a.prop, gaze: a.gaze, sit: a.sit, talk: a.talk, dir: a.dir});
    }
  }
  const objects = resolveWorldObjects(f, worldObjects, P);
  autoGaze(P, []);
  return {
    people: P, carts: [], extra: entry?.extra ?? [], cars: [], meters: [],
    things: {} as Record<string, any>, objects, clock: clockStart + f / 30 / 120, nStoryCars: 0,
  };
}
