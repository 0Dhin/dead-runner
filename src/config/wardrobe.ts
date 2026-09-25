/**
 * The wardrobe: looks only. A paint recolours a shield's body; the rim and
 * every number the sim copies stay the row's. A survivor has no outfits: each
 * person wears their own (`meta/look.ts`). The sink scrap needs once the
 * shelf is bought.
 */
import type { PaddleKind } from './paddles.ts';

export interface PaintLook {
  name: string;
  paddle: PaddleKind;
  /** the body's colour; the rim stays the row's */
  body: number;
  price: number;
}

export interface WardrobeDef {
  paints: Record<string, PaintLook>;
  /** what a survivor outfit bought before people wore their own was worth,
   *  handed back as scrap by the save that drops it */
  outfitRefund: number;
}

export const WARDROBE: WardrobeDef = {
  outfitRefund: 400,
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
