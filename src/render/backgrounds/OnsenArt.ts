import { SvgParts } from '@/scenes/SvgParts';
import hotelSource from '@/render/backgrounds/onsen/hotel.svg?raw';
import macaqueSource from '@/render/backgrounds/onsen/macaque.svg?raw';
import signSource from '@/render/backgrounds/onsen/sign.svg?raw';

/** Both orientation plans share the same paths. Only the layer pixels depend on resolution. */
export function loadOnsenArt() {
  const hotel = new SvgParts(hotelSource);
  const sign = new SvgParts(signSource);
  const macaque = new SvgParts(macaqueSource);
  return {
    gable: hotel.part('gable'),
    roof: hotel.part('roof'),
    trim: hotel.part('trim'),
    marquee: hotel.part('marquee'),
    shopfront: hotel.part('shopfront'),
    curtain: hotel.part('curtain'),
    emblem: sign.part('emblem'),
    hand: sign.part('hand'),
    ball: sign.part('ball'),
    eye: sign.part('eye'),
    wink: sign.part('wink'),
    ears: macaque.part('ears'),
    face: macaque.part('face'),
    muzzle: macaque.part('muzzle'),
    towel: macaque.part('towel'),
  };
}

export type OnsenArt = ReturnType<typeof loadOnsenArt>;
