// ENGINE camera/takes_api: the types a story uses to write its camera TAKES (see camera.ts for how they run).
import type {V3} from '../core/clock';
export type Size = 'ECU' | 'CU' | 'MCU' | 'MS' | 'FS' | 'WS' | 'EWS';
export type Setup = {
  at: number;            // real seconds (absolute) of the cut into this setup; 0 / first = shot start
  sub: string[]; size: Size;
  az: number; el: number; fov: number;   // camera direction from the subject (deg; az 0 = camera on +z looking -z), vertical fov
  push?: number;         // subject scale at the end of the setup (1.1 = 10 % bigger)
  arc?: number; crane?: number; fov1?: number; roll?: number; roll1?: number;
  ease?: 'io' | 'lin' | 'out' | 'in';
  settle?: [number, number];   // quick ease-out push at the cut: [start scale deficit, seconds] (reference: shots open on a short push)
  sx?: number; sy?: number;    // screen placement shift of the framing rect (NDC)
  pan?: boolean;         // keep the position of the setup start, only re-aim at the subject
  ecu?: boolean;         // intentional crop (checker exempt for the head box)
  occOK?: boolean;       // intentional overlap (a row of cars shot down its length)
  dof?: number;          // override blur at infinity (px @1080)
  track?: number;        // subject smoothing half-window in frames (default 10 = +-0.33 s)
  smooth?: number;       // operator smoothing half-window in frames (default 5; 0 for snap moves)
  why?: string;
  // ---- continuous takes (v4): how the camera travels INTO this key from the previous key of the take ----
  move?: Move; lead?: number; dur?: number; bump?: number; blur?: number;
};
export type Move = 'arc' | 'pullpush' | 'pan' | 'dolly' | 'whip';
const U = (at: number, sub: string | string[], size: Size, az: number, el: number, fov: number, o: Partial<Setup> = {}): Setup =>
  ({at, sub: Array.isArray(sub) ? sub : [sub], size, az, el, fov, ...o});
export const K = U;   // a key of a take (same signature as a setup)
export {U};
export type Take = {name: string; keys: Setup[]; why?: string};
export type Kick = {t: number; a: number; z: number};
export type Whip = {t: number; s: number};
export type Flash = {t: number; a: number};
/** named set props the camera can frame: centre, radius or [half-width, half-height, half-depth] */
export type Props = Record<string, [V3, number | V3]>;

/** Adaptive genre & emotion camera presets (compose with U/K overrides). */
export type CameraPreset = 'hook_punch' | 'mystery_creep' | 'epic_reveal' | 'comedy_snap' | 'intimate_dialogue' | 'chaos_chase';
export const CAMERA_PRESETS: Record<CameraPreset, Partial<Setup>> = {
  hook_punch:        {fov: 54, push: 1.12, settle: [0.14, 0.25], ease: 'out', dof: 14},
  mystery_creep:     {fov: 44, push: 1.08, ease: 'lin', smooth: 8, dof: 22},
  epic_reveal:       {fov: 58, arc: 22, crane: 1.1, ease: 'io', dof: 8},
  comedy_snap:       {fov: 52, settle: [0.16, 0.18], smooth: 1, ease: 'out', dof: 12},
  intimate_dialogue: {fov: 46, push: 1.05, ease: 'io', track: 12, dof: 24},
  chaos_chase:       {fov: 56, move: 'whip', smooth: 2, ease: 'out', dof: 10},
};
export const preset = (name: CameraPreset, overrides: Partial<Setup> = {}): Partial<Setup> => ({...CAMERA_PRESETS[name], ...overrides});
