// Frame-accurate sound effects for 04_marathon_1904 using merged v3 SFX library (0.20-0.30 volume)
import {type Sfx, cue, cameraSfx, WHOOSH_LEAD} from '../../engine/audio/sfx_api';
import {T} from '../../engine/core/clock';
import {SHOT_REAL as R} from './timeline';

export const SFX: Sfx[] = [
  ...cameraSfx(),
  cue(R.hook + 0.3, 'pop_soft', 'Hicks slumped between handlers at start', 0.22),
  cue(R.heat - WHOOSH_LEAD, 'whoosh_soft', 'whip cut to 1904 St. Louis dusty track', 0.24),
  cue(R.dog - WHOOSH_LEAD, 'whoosh_soft', 'whip cut to orchard and wild dog chase', 0.24),
  cue(T('dog', 'dogs,'), 'boing', 'runner leaps away from wild dog', 0.25),
  cue(T('dog', 'nap.'), 'chime_down', 'Carvajal slumps down for a nap', 0.22),
  cue(R.car - WHOOSH_LEAD, 'whoosh_soft', 'whip cut to Fred Lorz quitting', 0.24),
  cue(T('car', 'car'), 'car_horn', '1904 touring car pulls up beside Lorz', 0.26),
  cue(T('car', 'won.'), 'pop_soft', 'Lorz cheers pretending he won', 0.24),
  cue(R.poison - WHOOSH_LEAD, 'whoosh_soft', 'whip cut to race official catching cheat', 0.24),
  cue(T('poison', 'cheat.'), 'buzz_wrong', 'official disqualifies Fred Lorz', 0.26),
  cue(T('poison', 'poison.'), 'chime_down', 'handlers feed Hicks strychnine concoction', 0.24),
  cue(R.finish - WHOOSH_LEAD, 'whoosh_soft', 'whip cut to final finish line', 0.24),
  cue(T('finish', 'tape,'), 'ding', 'Hicks carried across the finish tape', 0.26),
  cue(T('finish', 'finishers.'), 'chime_up', 'final Olympic marathon triumph beat', 0.24),
];
