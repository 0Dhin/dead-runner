/**
 * THE WARDROBE (2026-09-24) — what scrap buys once the shelf is bought, and
 * the one thing it buys that is only ever a look.
 *
 * A survivor's OUTFIT is their three palette slots in other colours (the
 * jacket, the trousers, the gloves: `SurvivorDef.palette`); a shield's PAINT
 * is its body in another colour (`PaddleDef.body`). Nothing else moves: the
 * rim stays the row's own (no two rows share one — `test/paddles.test.ts`),
 * the build, the size, every number the sim copies. So a look never buys a
 * thing a player could play better with, and it is the sink scrap needs
 * past the shelf — `npm run economy` measured 8,630 idle by day 63 before
 * the stash, and still thousands with it.
 *
 * Muted, like everything worn on Halloway Street, so the kind of body still
 * reads first; a look is bought on its row's page and worn from there.
 */
import type { PaddleKind } from './paddles.ts';
import type { SurvivorKind } from './survivors.ts';

export interface OutfitLook {
  name: string;
  survivor: SurvivorKind;
  /** jacket, trousers, gloves */
  palette: [number, number, number];
  price: number;
}

export interface PaintLook {
  name: string;
  paddle: PaddleKind;
  /** the body's colour; the rim stays the row's */
  body: number;
  price: number;
}

export interface WardrobeDef {
  outfits: Record<string, OutfitLook>;
  paints: Record<string, PaintLook>;
}

export const WARDROBE: WardrobeDef = {
  outfits: {
    sentryOlive: { name: 'Field olive', survivor: 'sentry', palette: [0x4b5238, 0x2c2e24, 0x6b5a3e], price: 400 },
    sentryNight: { name: 'Night shift', survivor: 'sentry', palette: [0x23262e, 0x17181c, 0x3f4450], price: 400 },
    keeperAway: { name: 'Away kit', survivor: 'keeper', palette: [0xb8b0a0, 0x2a2d36, 0x5d3f8c], price: 400 },
    keeperClub: { name: 'Club green', survivor: 'keeper', palette: [0x2f6a4a, 0x1c1f24, 0xc9c1ae], price: 400 },
    reliefRust: { name: 'Rust', survivor: 'relief', palette: [0x7a4a33, 0x2e2622, 0x9a8a78], price: 400 },
    reliefWhite: { name: 'Hospital white', survivor: 'relief', palette: [0xb9bcc0, 0x55595f, 0x7f858c], price: 400 },
  },
  paints: {
    cordonSand: { name: 'Sand', paddle: 'cordon', body: 0x8a7d5e, price: 250 },
    cordonBlack: { name: 'Riot black', paddle: 'cordon', body: 0x2a2d35, price: 250 },
    barrierRed: { name: 'Road red', paddle: 'barrier', body: 0xb0442e, price: 250 },
    barrierWhite: { name: 'Chalk', paddle: 'barrier', body: 0xc9c4b6, price: 250 },
    bladeRust: { name: 'Rust', paddle: 'blade', body: 0x7a4c34, price: 250 },
    bladeGalv: { name: 'Galvanised', paddle: 'blade', body: 0x9aa3a8, price: 250 },
    netOrange: { name: 'Safety orange', paddle: 'net', body: 0xc9763a, price: 250 },
    netTar: { name: 'Tarred', paddle: 'net', body: 0x3b3a36, price: 250 },
    ramWhite: { name: 'Patrol white', paddle: 'ram', body: 0xc2c5c9, price: 250 },
    ramBlack: { name: 'Unmarked', paddle: 'ram', body: 0x1f2126, price: 250 },
    gateGreen: { name: 'Shopfront green', paddle: 'gate', body: 0x3e5a48, price: 250 },
    gateRed: { name: 'Shopfront red', paddle: 'gate', body: 0x7a3432, price: 250 },
    frameWhite: { name: 'Gloss white', paddle: 'frame', body: 0xbdb9ae, price: 250 },
    frameBlue: { name: 'Seaside blue', paddle: 'frame', body: 0x3f5f7a, price: 250 },
    beaconAmber: { name: 'Amber panel', paddle: 'beacon', body: 0xb99a62, price: 250 },
    beaconGreen: { name: 'Green line', paddle: 'beacon', body: 0x6f9a86, price: 250 },
    doorRed: { name: 'Red door', paddle: 'door', body: 0x8a2f2a, price: 250 },
    doorBlue: { name: 'Blue door', paddle: 'door', body: 0x2f4a6e, price: 250 },
    mattressStripe: { name: 'Ticking', paddle: 'mattress', body: 0xc8c0ac, price: 250 },
    mattressRose: { name: 'Rose', paddle: 'mattress', body: 0xb07a80, price: 250 },
  },
};
