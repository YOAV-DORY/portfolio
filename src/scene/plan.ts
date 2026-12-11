// Where the camera sits for each part of the page, and which stickers are on Yoav at that moment.
// Stop order matches the page: hero, the five CV entries, the projects gallery, contact.
import type { Stop } from './stage'
import type { StickerSpec } from './stickers'

export const STOPS: Stop[] = [
  // 0 hero: face big and centred, About text over the shirt
  { look: [0, -0.12, 0], yaw: -10, pitch: 4, dist: 2.25, shift: 0, bokeh: 1.5, fog: 0 },
  // 1-5 CV entries: figure on the left, a different angle per entry
  { look: [0.02, -0.06, 0], yaw: -21, pitch: 5, dist: 1.80, shift: 0.2, bokeh: 1.5, fog: 0 },
  { look: [0.0, -0.1, 0], yaw: 20, pitch: -4, dist: 2.10, shift: 0.21, bokeh: 1.5, fog: 0 },
  { look: [0.0, -0.04, 0], yaw: -18, pitch: 9, dist: 1.70, shift: 0.19, bokeh: 1.5, fog: 0 },
  { look: [0.0, -0.14, 0], yaw: 21, pitch: 2, dist: 2.25, shift: 0.22, bokeh: 1.5, fog: 0 },
  { look: [0.0, -0.08, 0], yaw: -17, pitch: -6, dist: 2.20, shift: 0.21, bokeh: 1.5, fog: 0 },
  // 6 projects: pulled back, washed out behind the cards
  { look: [0, -0.16, 0], yaw: 0, pitch: 0, dist: 2.50, shift: 0, bokeh: 9, fog: 0.86 },
  // 7 contact: back to the face
  { look: [0, -0.2, 0], yaw: 6, pitch: 2, dist: 2.45, shift: 0, bokeh: 1.5, fog: 0 },
]

type A = StickerSpec['art']
const s = (at: [number, number], size: number, rot: number, art: A): StickerSpec => ({ at, size, rot, art })

// Spots on the portrait (source pixels): cheeks, jaw, chest, shoulder.
const L_CHEEK: [number, number] = [336, 312]
const CHEST: [number, number] = [596, 616]
const POCKET: [number, number] = [540, 712] // on the shirt, under the collar
const COLLAR: [number, number] = [292, 636] // on the shirt, by the collar
const L_ARM: [number, number] = [150, 740]
const CHEST_2: [number, number] = [262, 680]
const SHOULDER: [number, number] = [668, 720]

export const STICKERS: Record<string, StickerSpec[]> = {
  hero: [
    s(CHEST_2, 0.06, -8, { text: 'Python', bg: '#3776ab', fg: '#ffd43b', shape: 'pill' }),
    s(POCKET, 0.054, 7, { text: 'TS', bg: '#3178c6', fg: '#ffffff', shape: 'circle' }),
    s(CHEST, 0.055, -10, { text: 'React', bg: '#20232a', fg: '#61dafb', shape: 'pill' }),
    s([462, 218], 0.078, 8, { text: 'Hi!', bg: '#ffd23f', fg: '#1b1b1b', shape: 'burst', font: 'script' }),
  ],
  education: [
    s(COLLAR, 0.06, -10, { text: '92', sub: 'GPA', bg: '#ffd23f', fg: '#1b1b1b', shape: 'star' }),
    s(POCKET, 0.042, 6, { text: 'CS × E', bg: '#1b1b1b', fg: '#ffffff', shape: 'tag' }),
    s(CHEST, 0.06, -6, { text: 'Reichman', bg: '#e9e4d8', fg: '#1b1b1b', shape: 'pill', font: 'script' }),
    s(CHEST_2, 0.07, 8, { text: '713', sub: 'psychometric', bg: '#ff8a3d', fg: '#1b1b1b', shape: 'circle' }),
  ],
  reserves: [
    s(POCKET, 0.05, 8, { text: 'Captain', sub: 'reserves', bg: '#55603f', fg: '#f2efe4', shape: 'tag' }),
    s(COLLAR, 0.056, -6, { text: '20', sub: 'team', bg: '#ffffff', fg: '#1b1b1b', shape: 'circle' }),
    s(CHEST, 0.06, -4, { text: 'Commando unit', bg: '#1b1b1b', fg: '#f2efe4', shape: 'pill' }),
  ],
  officer: [
    s(COLLAR, 0.05, -12, { text: '23', sub: 'led a team of', bg: '#ffd23f', fg: '#1b1b1b', shape: 'circle' }),
    s(POCKET, 0.042, 9, { text: '24/7', bg: '#d94f30', fg: '#ffffff', shape: 'pill' }),
    s(CHEST, 0.085, -8, { text: '10+', sub: 'projects', bg: '#2f6fd6', fg: '#ffffff', shape: 'burst' }),
    s(SHOULDER, 0.05, 10, { text: 'Paratroopers', bg: '#7a2f3b', fg: '#ffffff', shape: 'tag' }),
  ],
  volunteering: [
    s([330, 330], 0.06, -7, { text: 'Givat Shmuel', bg: '#ffffff', fg: '#1b1b1b', shape: 'pill', font: 'script' }),
    s(CHEST, 0.06, 6, { text: '2016–18', bg: '#7ec8a3', fg: '#10231a', shape: 'tag' }),
  ],
  toolkit: [
    s(COLLAR, 0.05, -9, { text: 'Java', bg: '#e76f00', fg: '#ffffff', shape: 'pill' }),
    s(POCKET, 0.05, 8, { text: 'C++', bg: '#00599c', fg: '#ffffff', shape: 'circle' }),
    s(L_ARM, 0.042, 10, { text: 'SQL', bg: '#ffffff', fg: '#1b1b1b', shape: 'tag', font: 'mono' }),
    s(CHEST, 0.055, -7, { text: 'Docker', bg: '#2496ed', fg: '#ffffff', shape: 'pill' }),
    s(CHEST_2, 0.05, 6, { text: 'pytest', bg: '#0a9edc', fg: '#ffffff', shape: 'tag', font: 'mono' }),
    s(SHOULDER, 0.06, 12, { text: 'Linux', bg: '#1b1b1b', fg: '#ffd23f', shape: 'star' }),
  ],
  'project-1': [
    s(COLLAR, 0.045, -8, { text: '537', sub: 'tests', bg: '#7ee2a8', fg: '#0f2a1c', shape: 'circle' }),
    s(POCKET, 0.04, 7, { text: 'MCP', bg: '#1b1b1b', fg: '#7ee2a8', shape: 'tag', font: 'mono' }),
    s(CHEST, 0.06, -6, { text: 'allow · ask · deny', bg: '#ffffff', fg: '#1b1b1b', shape: 'pill', font: 'mono' }),
  ],
  'project-2': [
    s(COLLAR, 0.042, -6, { text: 'SHAP', bg: '#8fa2ff', fg: '#10142e', shape: 'pill' }),
    s(POCKET, 0.05, 9, { text: '.763', sub: 'roc-auc', bg: '#ffffff', fg: '#1b1b1b', shape: 'circle' }),
    s(CHEST, 0.06, -8, { text: 'LightGBM', bg: '#1b1b1b', fg: '#8fa2ff', shape: 'tag' }),
  ],
  'project-3': [
    s(COLLAR, 0.05, -9, { text: '170', sub: 'cities', bg: '#ff5f7e', fg: '#ffffff', shape: 'circle' }),
    s(POCKET, 0.04, 8, { text: 'Java 21', bg: '#1b1b1b', fg: '#ff5f7e', shape: 'pill' }),
    s(CHEST, 0.08, -10, { text: '4', sub: 'countries', bg: '#ffd23f', fg: '#1b1b1b', shape: 'burst' }),
  ],
  contact: [
    s(POCKET, 0.056, 8, { text: '@', bg: '#1b1b1b', fg: '#ffffff', shape: 'circle' }),
    s(L_CHEEK, 0.088, -8, { text: 'Say hi', bg: '#ffd23f', fg: '#1b1b1b', shape: 'burst', font: 'script' }),
  ],
}

/** Sticker set for a stop (the projects stop picks per card). */
export const STOP_STICKERS = ['hero', 'education', 'reserves', 'officer', 'volunteering', 'toolkit', 'projects', 'contact']
