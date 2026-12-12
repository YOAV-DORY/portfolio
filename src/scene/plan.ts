// The die-cut stickers on the hero portrait, all on the shirt (a sticker on a real face reads as a
// filter) and above the hero text. Positions are in source-photo pixels (800 x 800).
import type { StickerSpec } from './stickers'

export const HERO_STICKERS: StickerSpec[] = [
  { at: [628, 474], size: 0.07, rot: 10, art: { text: 'Hi!', bg: '#ffd23f', fg: '#1b1b1b', shape: 'burst', font: 'script' } },
  { at: [690, 566], size: 0.074, rot: 7, art: { text: '92', sub: 'GPA', bg: '#ffffff', fg: '#1b1b1b', shape: 'star' } },
]
