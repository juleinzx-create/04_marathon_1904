// TEMPLATE camera: one continuous take per beat; keys name a subject + size + angle, the engine solves the framing.
import {K, type Take, type Kick, type Whip, type Flash, type Props} from '../../engine/camera/takes_api';
import {T} from '../../engine/core/clock';
import {SHOT_REAL as R} from './timeline';
export const PROPS: Props = {};
export const TAKES: Take[] = [
  {name: 'intro', why: 'two characters in the first setting, push in on the lead', keys: [
    K(R.intro, ['scientist', 'student'], 'FS', 18, 6, 52, {push: 1.05}),
    K(T('intro', 'test'), 'scientist', 'MS', 15, 4, 52, {move: 'arc', lead: 0.3, dur: 0.8, push: 1.05})]},
  {name: 'wave', why: 'cut to second location: close on the wave', keys: [K(R.wave, 'arms:scientist', 'MCU', -18, 2, 52, {push: 1.06})]},
];
export const KICKS: Kick[] = [];
export const WHIPS: Whip[] = [];
export const FLASHES: Flash[] = [];
