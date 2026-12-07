import papaStand from '../assets/mascot/papa_stand.webp';
import papaCook from '../assets/mascot/papa_cook.webp';
import papaHandstand from '../assets/mascot/papa_handstand.webp';
import papaSlip from '../assets/mascot/papa_slip.webp';
import papaDance from '../assets/mascot/papa_dance.webp';
import papaJuggle from '../assets/mascot/papa_juggle.webp';
import papaSneak from '../assets/mascot/papa_sneak.webp';
import papaSneeze from '../assets/mascot/papa_sneeze.webp';
import papaSuperhero from '../assets/mascot/papa_superhero.webp';

import mamanStand from '../assets/mascot/maman_stand.webp';
import mamanCook from '../assets/mascot/maman_cook.webp';
import mamanHandstand from '../assets/mascot/maman_handstand.webp';
import mamanFacepalm from '../assets/mascot/maman_facepalm.webp';
import mamanDance from '../assets/mascot/maman_dance.webp';
import mamanJuggle from '../assets/mascot/maman_juggle.webp';
import mamanCatch from '../assets/mascot/maman_catch.webp';
import mamanPeek from '../assets/mascot/maman_peek.webp';
import mamanSuperhero from '../assets/mascot/maman_superhero.webp';

export const MASCOT_SPRITES = {
  papa: {
    stand: papaStand,
    cook: papaCook,
    handstand: papaHandstand,
    slip: papaSlip,
    dance: papaDance,
    juggle: papaJuggle,
    sneak: papaSneak,
    sneeze: papaSneeze,
    superhero: papaSuperhero,
  },
  maman: {
    stand: mamanStand,
    cook: mamanCook,
    handstand: mamanHandstand,
    facepalm: mamanFacepalm,
    dance: mamanDance,
    juggle: mamanJuggle,
    catch: mamanCatch,
    peek: mamanPeek,
    superhero: mamanSuperhero,
  },
};

export function getMascotSprite(character = 'papa', pose = 'stand') {
  const set = MASCOT_SPRITES[character] || MASCOT_SPRITES.papa;
  return set[pose] || set.stand;
}
