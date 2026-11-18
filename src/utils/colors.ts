import { ColorDef, Question } from '../types/game';

// 13 "Look-Alike Groups" defining the 30 colors of Color Chaos
export const COLOR_GROUPS: Record<string, { name: string; hex: string }[]> = {
  red:    [{ name: "Red", hex: "#FF0000" }, { name: "Crimson", hex: "#DC143C" }],
  orange: [{ name: "Orange", hex: "#FF8C00" }, { name: "Peach", hex: "#FFCBA4" }],
  yellow: [{ name: "Yellow", hex: "#FFEB00" }, { name: "Mustard", hex: "#C9A400" }],
  green:  [{ name: "Green", hex: "#00A524" }, { name: "Forest Green", hex: "#0B5D1E" }, { name: "Mint", hex: "#98FF98" }],
  lime:   [{ name: "Lime", hex: "#B6FF00" }, { name: "Olive", hex: "#808000" }],
  cyan:   [{ name: "Cyan", hex: "#00E5FF" }, { name: "Teal", hex: "#00796B" }, { name: "Turquoise", hex: "#1DE9B6" }],
  blue:   [{ name: "Blue", hex: "#0000FF" }, { name: "Navy", hex: "#0A1F6B" }, { name: "Sky Blue", hex: "#4FC3F7" }],
  purple: [{ name: "Purple", hex: "#8E24AA" }, { name: "Indigo", hex: "#4B0082" }, { name: "Lavender", hex: "#D1B3FF" }],
  pink:   [{ name: "Pink", hex: "#FF69B4" }, { name: "Magenta", hex: "#FF00FF" }, { name: "Rose", hex: "#E91E63" }],
  brown:  [{ name: "Brown", hex: "#7B4A1E" }, { name: "Tan", hex: "#D2B48C" }, { name: "Rust", hex: "#B7410E" }, { name: "Maroon", hex: "#7A0019" }],
  black:  [{ name: "Black", hex: "#000000" }],
  white:  [{ name: "White", hex: "#FFFFFF" }],
  gray:   [{ name: "Gray", hex: "#808080" }]
};

// ============================================================================
// CIE L*a*b* & Delta E Color Science (D65 Illuminant)
// ============================================================================

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  return [r, g, b];
}

function srgbToLinear(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

export function rgbToXyz(r: number, g: number, b: number): [number, number, number] {
  const rLin = srgbToLinear(r);
  const gLin = srgbToLinear(g);
  const bLin = srgbToLinear(b);

  const x = (rLin * 0.4124564 + gLin * 0.3575761 + bLin * 0.1804375) * 100;
  const y = (rLin * 0.2126729 + gLin * 0.7151522 + bLin * 0.0721750) * 100;
  const z = (rLin * 0.0193339 + gLin * 0.1191920 + bLin * 0.9503041) * 100;

  return [x, y, z];
}

function fLab(t: number): number {
  const delta = 6 / 29;
  return t > Math.pow(delta, 3) ? Math.cbrt(t) : t / (3 * delta * delta) + 4 / 29;
}

export function xyzToLab(x: number, y: number, z: number): [number, number, number] {
  const Xn = 95.047;
  const Yn = 100.0;
  const Zn = 108.883;

  const fx = fLab(x / Xn);
  const fy = fLab(y / Yn);
  const fz = fLab(z / Zn);

  const L = 116 * fy - 16;
  const a = 500 * (fx - fy);
  const b = 200 * (fy - fz);

  return [L, a, b];
}

export function hexToLab(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb(hex);
  const [x, y, z] = rgbToXyz(r, g, b);
  return xyzToLab(x, y, z);
}

// Euclidean distance in CIE L*a*b* (Delta E)
export function deltaE(lab1: [number, number, number], lab2: [number, number, number]): number {
  const dL = lab1[0] - lab2[0];
  const da = lab1[1] - lab2[1];
  const db = lab1[2] - lab2[2];
  return Math.sqrt(dL * dL + da * da + db * db);
}

// ============================================================================
// WCAG 2.1 Contrast Ratio Calculator
// ============================================================================

export function getRelativeLuminance(r: number, g: number, b: number): number {
  const rLin = srgbToLinear(r);
  const gLin = srgbToLinear(g);
  const bLin = srgbToLinear(b);
  return 0.2126 * rLin + 0.7152 * gLin + 0.0722 * bLin;
}

export function getContrastRatio(hex1: string, hex2: string): number {
  const [r1, g1, b1] = hexToRgb(hex1);
  const [r2, g2, b2] = hexToRgb(hex2);
  const l1 = getRelativeLuminance(r1, g1, b1);
  const l2 = getRelativeLuminance(r2, g2, b2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

// Dynamically picks the card background that maximizes WCAG contrast
export function getBestCardBackground(fontHex: string): {
  bg: string;
  isLightCard: boolean;
  contrastRatio: number;
} {
  const DARK_BG = '#141424';
  const LIGHT_BG = '#F2F2F2';

  const contrastWithDark = getContrastRatio(fontHex, DARK_BG);
  const contrastWithLight = getContrastRatio(fontHex, LIGHT_BG);

  if (contrastWithLight >= contrastWithDark) {
    return { bg: LIGHT_BG, isLightCard: true, contrastRatio: contrastWithLight };
  }
  return { bg: DARK_BG, isLightCard: false, contrastRatio: contrastWithDark };
}

// ============================================================================
// Master 30-Color Definitions
// ============================================================================

function createColorDef(name: string, hex: string, group: string, isMain: boolean): ColorDef {
  const [r, g, b] = hexToRgb(hex);
  const id = name.toUpperCase().replace(/\s+/g, '_');
  const lab = hexToLab(hex);
  const glow = hex === '#000000'
    ? 'rgba(255, 255, 255, 0.2)'
    : `rgba(${r}, ${g}, ${b}, 0.75)`;

  return {
    id,
    name,
    hex,
    glow,
    darkHex: '#141424',
    rgb: `${r}, ${g}, ${b}`,
    group,
    isMain,
    lab,
    family: group
  };
}

export const MASTER_COLORS: Record<string, ColorDef> = {};
export const MASTER_COLOR_LIST: ColorDef[] = [];

for (const [groupKey, items] of Object.entries(COLOR_GROUPS)) {
  items.forEach((item, idx) => {
    const isMain = idx === 0;
    const def = createColorDef(item.name, item.hex, groupKey, isMain);
    MASTER_COLORS[def.id] = def;
    MASTER_COLOR_LIST.push(def);
  });
}

export const MASTER_COLOR_KEYS = Object.keys(MASTER_COLORS);

// 13 Main Colors (index 0 of each group)
export const MAIN_COLORS = MASTER_COLOR_LIST.filter((c) => c.isMain);

// Base 6 fallback colors
export const BASE_COLORS = [
  MASTER_COLORS.RED,
  MASTER_COLORS.BLUE,
  MASTER_COLORS.GREEN,
  MASTER_COLORS.YELLOW,
  MASTER_COLORS.PURPLE,
  MASTER_COLORS.ORANGE
];

let questionCounter = 0;

// Requirement 5: Round Logic
// - The WORD shown = the name of a random color from this level's chosen colors.
// - The FONT COLOR of that word = a DIFFERENT random color from this level's chosen colors (never the word's own color).
// - The correct answer = the button whose color matches the FONT COLOR, not the word.
export function generateQuestion(availableColors: ColorDef[] = BASE_COLORS, prev?: Question): Question {
  questionCounter += 1;
  const list = availableColors.length >= 2 ? availableColors : BASE_COLORS;

  // Pick the target font color (the correct answer to tap)
  let fontIndex: number;
  do {
    fontIndex = Math.floor(Math.random() * list.length);
  } while (prev && list[fontIndex].id === prev.textColor && list.length > 2 && Math.random() < 0.6);

  const targetColor = list[fontIndex];

  // Pick a DIFFERENT color for the word string (never the word's own color!)
  const otherColors = list.filter((c) => c.id !== targetColor.id);
  const wordColor = otherColors[Math.floor(Math.random() * otherColors.length)];

  return {
    id: questionCounter,
    word: wordColor.name.toUpperCase(),
    textColor: targetColor.id
  };
}
