// Camera: 21 dynamic Ricks Clips-style camera moves (MCU/MS/FS/arc/pullpush + whip pans & bomb kicks), angled along street corridor.
import {K, type Take, type Kick, type Whip, type Flash, type Props} from '../../engine/camera/takes_api';
import {T} from '../../engine/core/clock';
import {SHOT_REAL as R} from './timeline';

export const PROPS: Props = {};

export const TAKES: Take[] = [
  {
    name: 'hook',
    why: 'Open on scientist with blueprint scroll, pull back to reveal goldman and walking Parisian',
    keys: [
      K(R.hook, 'scientist', 'MCU', 24, 4, 48, {push: 1.06}),
      K(T('hook', 'second'), ['scientist', 'goldman'], 'MS', 28, 6, 50, {move: 'pullpush', lead: 0.25, dur: 0.7, push: 1.05}),
      K(T('hook', 'lightbulbs'), ['scientist', 'goldman'], 'FS', -30, 7, 50, {move: 'arc', lead: 0.2, dur: 0.8, push: 1.05}),
    ],
  },
  {
    name: 'problem',
    why: 'Night bomber alert: street view, close-up on general & citizens looking up at bombers',
    keys: [
      K(R.problem, ['cop', 'scientist'], 'FS', -28, 6, 50, {push: 1.05}),
      K(T('problem', 'glowing'), ['cop', 'scientist', 'woman', 'grandma'], 'FS', 20, 7, 54, {move: 'pullpush', lead: 0.3, dur: 0.8}),
      K(T('problem', 'targets'), 'cop', 'MS', 22, 4, 48, {move: 'arc', lead: 0.2, dur: 0.7, push: 1.05}),
      K(T('problem', 'moon'), 'scientist', 'MS', -24, 7, 50, {move: 'pullpush', lead: 0.25, dur: 0.8, push: 1.05}),
    ],
  },
  {
    name: 'pitch',
    why: 'Engineer pitches the wild decoy city blueprint to goldman',
    keys: [
      K(R.pitch, ['scientist', 'goldman'], 'MS', 22, 4, 48, {push: 1.05}),
      K(T('pitch', 'wild'), 'goldman', 'MCU', -24, 3, 48, {move: 'arc', lead: 0.2, dur: 0.65, push: 1.06}),
      K(T('pitch', 'decoy'), 'scientist', 'MCU', 26, 4, 48, {move: 'pullpush', lead: 0.2, dur: 0.7, push: 1.06}),
    ],
  },
  {
    name: 'build',
    why: 'Workers build wooden avenues, glowing towers, and a fake moving train on wooden tracks',
    keys: [
      K(R.build, ['mechanic', 'man'], 'FS', 22, 6, 52, {push: 1.04}),
      K(T('build', 'factories'), ['mechanic', 'man'], 'FS', 14, 6, 54, {move: 'arc', lead: 0.25, dur: 0.75, push: 1.04}),
      K(T('build', 'bulbs'), ['mechanic', 'man'], 'FS', -16, 8, 54, {move: 'pullpush', lead: 0.3, dur: 0.85}),
      K(T('build', 'train'), ['mechanic', 'man'], 'MS', -24, 5, 52, {move: 'arc', lead: 0.2, dur: 0.7, push: 1.04}),
    ],
  },
  {
    name: 'trap',
    why: 'Midnight blackout in real Paris, then whip to the fake city lit up like a bullseye',
    keys: [
      K(R.trap, ['scientist', 'cop'], 'FS', 22, 6, 54, {push: 1.04}),
      K(T('trap', 'black'), 'cop', 'FS', -18, 5, 52, {move: 'pullpush', lead: 0.2, dur: 0.65, push: 1.04}),
      K(T('trap', 'bullseye'), ['scientist', 'cop'], 'FS', 30, 8, 52, {move: 'arc', lead: 0.25, dur: 0.8, push: 1.05}),
    ],
  },
  {
    name: 'payoff',
    why: 'Bombs miss on empty wood frames; golden dawn celebration on the intact Paris street',
    keys: [
      K(R.payoff, ['woman', 'youngwoman'], 'FS', -18, 7, 52, {push: 1.04}),
      K(T('payoff', 'empty'), ['scientist', 'goldman'], 'FS', 24, 5, 50, {move: 'pullpush', lead: 0.25, dur: 0.8}),
      K(T('payoff', 'tricked'), 'scientist', 'MCU', -18, 3, 48, {move: 'arc', lead: 0.2, dur: 0.7, push: 1.06}),
      K(T('payoff', 'illusion'), ['scientist', 'goldman', 'woman', 'youngwoman'], 'FS', -24, 7, 54, {move: 'pullpush', lead: 0.3, dur: 0.9, push: 1.04}),
    ],
  },
];

export const KICKS: Kick[] = [
  {t: R.trap + 2.0, a: 0.09, z: 0.06},
  {t: R.trap + 4.0, a: 0.12, z: 0.10},
  {t: R.payoff + 0.3, a: 0.10, z: 0.10},
];

export const WHIPS: Whip[] = [
  {t: T('trap', 'bullseye'), s: 0.25},
];

export const FLASHES: Flash[] = [
  {t: R.trap + 2.0, a: 0.8},
  {t: R.trap + 4.0, a: 1.0},
];
