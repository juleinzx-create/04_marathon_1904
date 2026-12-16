// Camera: 22 dynamic 9:16 Ricks Clips-style camera moves (MCU/MS/FS/arc/pullpush + whip pans & kicks)
import {K, type Take, type Kick, type Whip, type Flash, type Props} from '../../engine/camera/takes_api';
import {T} from '../../engine/core/clock';
import {SHOT_REAL as R} from './timeline';

export const PROPS: Props = {};

export const TAKES: Take[] = [
  {
    name: 'hook',
    why: 'Open close on exhausted Thomas Hicks held up by trainers, pull out to reveal finish line',
    keys: [
      K(R.hook, 'man', 'MCU', 18, 4, 48, {push: 1.07}),
      K(T('hook', 'real'), ['man', 'doctor', 'scientist'], 'MS', -24, 5, 50, {move: 'pullpush', lead: 0.25, dur: 0.7, push: 1.05}),
      K(T('hook', 'finish'), ['man', 'doctor', 'scientist', 'cop'], 'FS', 26, 6, 52, {move: 'arc', lead: 0.2, dur: 0.75, push: 1.04}),
    ],
  },
  {
    name: 'heat',
    why: 'Show 32 runners starting in brutal 90-degree heat with one water stop',
    keys: [
      K(R.heat, ['man', 'youngman', 'student'], 'FS', -28, 6, 52, {push: 1.05}),
      K(T('heat', 'brutal'), 'man', 'MCU', 20, 4, 48, {move: 'arc', lead: 0.2, dur: 0.65, push: 1.06}),
      K(T('heat', 'water'), ['youngman', 'woman', 'grandma'], 'FS', 24, 6, 52, {move: 'pullpush', lead: 0.25, dur: 0.75, push: 1.05}),
    ],
  },
  {
    name: 'dog',
    why: 'Wild dog chases runner off course while Carvajal eats rotten apples and naps',
    keys: [
      K(R.dog, ['rancher', 'kid'], 'FS', -22, 6, 52, {push: 1.05}),
      K(T('dog', 'wild'), 'rancher', 'MS', 24, 5, 50, {move: 'arc', lead: 0.2, dur: 0.65, push: 1.06}),
      K(T('dog', 'rotten'), 'student', 'MCU', -26, 4, 48, {move: 'pullpush', lead: 0.2, dur: 0.7, push: 1.05}),
      K(T('dog', 'nap.'), ['student', 'rancher'], 'FS', 18, 7, 52, {move: 'arc', lead: 0.2, dur: 0.7}),
    ],
  },
  {
    name: 'car',
    why: 'Fred Lorz quits, rides in passing car, then jogs across finish line pretending he won',
    keys: [
      K(R.car, 'youngman', 'MCU', 22, 4, 48, {push: 1.06}),
      K(T('car', 'passing'), ['youngman', 'banker'], 'FS', -26, 6, 52, {move: 'pullpush', lead: 0.25, dur: 0.75, push: 1.05}),
      K(T('car', 'jogged'), ['youngman', 'woman', 'kid'], 'MS', 24, 5, 50, {move: 'arc', lead: 0.2, dur: 0.7, push: 1.05}),
      K(T('car', 'won.'), 'youngman', 'MCU', -18, 4, 48, {move: 'arc', lead: 0.15, dur: 0.6, push: 1.08}),
    ],
  },
  {
    name: 'poison',
    why: 'Officials catch Lorz; cut back to Hicks fed eggs, brandy, and rat poison',
    keys: [
      K(R.poison, ['cop', 'youngman'], 'MS', 22, 5, 50, {push: 1.05}),
      K(T('poison', 'cheat.'), 'youngman', 'MCU', -24, 4, 48, {move: 'arc', lead: 0.2, dur: 0.65, push: 1.06}),
      K(T('poison', 'Thomas'), ['man', 'doctor'], 'MS', 20, 5, 50, {move: 'pullpush', lead: 0.25, dur: 0.75, push: 1.05}),
      K(T('poison', 'rat'), 'man', 'MCU', -20, 4, 48, {move: 'arc', lead: 0.2, dur: 0.65, push: 1.07}),
    ],
  },
  {
    name: 'finish',
    why: 'Trainers carry Hicks across finish tape as 14 finishers complete slowest Olympic marathon',
    keys: [
      K(R.finish, ['man', 'doctor', 'scientist', 'cop', 'woman'], 'FS', 18, 7, 54, {push: 1.04}),
      K(T('finish', 'across'), ['man', 'doctor', 'scientist', 'cop', 'woman'], 'FS', -20, 7, 54, {move: 'pullpush', lead: 0.25, dur: 0.75, push: 1.05}),
      K(T('finish', 'slowest'), 'man', 'MCU', 18, 4, 48, {move: 'arc', lead: 0.2, dur: 0.7, push: 1.06}),
      K(T('finish', 'fourteen'), ['man', 'doctor', 'scientist', 'cop', 'woman'], 'FS', 0, 7, 54, {move: 'pullpush', lead: 0.25, dur: 0.85}),
    ],
  },
];

export const KICKS: Kick[] = [
  {t: T('car', 'car'), a: 0.09, z: 0.06},
  {t: T('poison', 'caught'), a: 0.11, z: 0.08},
  {t: T('poison', 'poison.'), a: 0.09, z: 0.06},
];

export const WHIPS: Whip[] = [
  {t: R.heat, s: 0.22},
  {t: R.dog, s: 0.22},
  {t: R.car, s: 0.22},
  {t: R.poison, s: 0.22},
  {t: R.finish, s: 0.22},
];

export const FLASHES: Flash[] = [];
