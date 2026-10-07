// The v3 kit, the whole vocabulary (docs/systems/shell-and-kit.md). Importing
// it brings its styles, so a screen imports one thing.

import '../tokens.css';
import './kit.css';

export { button, type ButtonStyle, type ButtonOpts } from './button.ts';
export { chip, type Tone } from './chip.ts';
export { row, rowGap, group, footnote, face, initialOf, type Face, type RowKind, type RowOpts } from './row.ts';
export { field, type FieldOpts } from './field.ts';
export { sectionHeader } from './section.ts';
export { segmented } from './segmented.ts';
export { stepper, type StepperOpts } from './stepper.ts';
export { slots, type SlotOpts } from './slots.ts';
export { tabBar, type TabId } from './tabbar.ts';
export { navBar, type NavOpts } from './navbar.ts';
export { sheetHead, sheetBody, type SheetHead } from './sheet.ts';
export { tile, type TileState, type TileOpts } from './tile.ts';
export { shelf } from './shelf.ts';
export { deck, type Deck, type DeckOpts } from './deck.ts';
export { poster, type Poster, type PosterFoot, type PosterOpts, type PosterRank, type PosterTone } from './poster.ts';
export { mapNode, nodeSize, type NodeType, type NodeState } from './node.ts';
export { toggle } from './toggle.ts';
export { statusBar, homeIndicator } from './phone.ts';
export { logotype, type LogoOpts } from './logotype.ts';
export { priced, scrap, shortOf, type ScrapOpts } from './scrap.ts';
