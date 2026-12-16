// Apollo 13 camera takes: continuous documentary framing across all 6 scenes.
import {K, type Take, type Kick, type Whip, type Flash, type Props} from '../../engine/camera/takes_api';
import {SHOT_REAL as R} from './timeline';

export const PROPS: Props = {};

export const TAKES: Take[] = [
  {
    name: 'launch',
    why: 'astronauts in foreground as Saturn V blasts off behind them',
    keys: [
      K(R.launch, ['mechanic', 'man', 'youngman'], 'FS', 12, 4, 54, {push: 1.06}),
    ],
  },
  {
    name: 'explosion',
    why: 'Apollo 13 oxygen tank malfunction & Houston we have had a problem',
    keys: [
      K(R.explosion, ['mechanic', 'man'], 'FS', -14, 5, 52, {push: 1.08}),
    ],
  },
  {
    name: 'crisis',
    why: 'three astronauts conserving power inside the damaged spacecraft',
    keys: [
      K(R.crisis, ['mechanic', 'man', 'youngman'], 'FS', 10, 4, 52, {push: 1.04}),
    ],
  },
  {
    name: 'lifeboat',
    why: 'Mission Control engineers and Lunar Module lifeboat teamwork',
    keys: [
      K(R.lifeboat, ['scientist', 'detective', 'student'], 'FS', -12, 4, 52, {push: 1.05}),
    ],
  },
  {
    name: 'reentry',
    why: 'recovery crew watching Apollo 13 capsule descend on parachutes over the Pacific',
    keys: [
      K(R.reentry, ['cop', 'nurse'], 'FS', 14, 4, 54, {push: 1.06}),
    ],
  },
  {
    name: 'recovery',
    why: 'crew reunited on the recovery ship for the final message',
    keys: [
      K(R.recovery, ['mechanic', 'man', 'youngman', 'cop'], 'FS', 0, 5, 56, {push: 1.04}),
    ],
  },
];

export const KICKS: Kick[] = [];
export const WHIPS: Whip[] = [];
export const FLASHES: Flash[] = [];
