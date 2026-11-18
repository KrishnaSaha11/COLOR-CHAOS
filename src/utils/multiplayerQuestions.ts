import { ColorDef, Question } from '../types/game';
import { MASTER_COLORS, BASE_COLORS } from './colors';
import { mulberry32 } from './daily';

// Get subset of colors based on host settings — curated for maximum visual distinction
export function getColorsForMultiplayer(colorCount: 6 | 10 | 16): ColorDef[] {
  // 6 Colors: Pure distinct primaries & secondaries (Zero ambiguity)
  const colors6: ColorDef[] = [
    MASTER_COLORS.RED,
    MASTER_COLORS.BLUE,
    MASTER_COLORS.GREEN,
    MASTER_COLORS.YELLOW,
    MASTER_COLORS.PURPLE,
    MASTER_COLORS.ORANGE
  ];

  if (colorCount === 6) {
    return colors6;
  }

  // 10 Colors: 10 distinct hues across all main groups
  const colors10: ColorDef[] = [
    ...colors6,
    MASTER_COLORS.CYAN,
    MASTER_COLORS.MAGENTA,
    MASTER_COLORS.LIME,
    MASTER_COLORS.PINK
  ];

  if (colorCount === 10) {
    return colors10;
  }

  // 16 Colors: 16 diverse high-contrast shades
  const colors16: ColorDef[] = [
    ...colors10,
    MASTER_COLORS.TEAL,
    MASTER_COLORS.BROWN,
    MASTER_COLORS.PEACH,
    MASTER_COLORS.SKY_BLUE,
    MASTER_COLORS.MINT,
    MASTER_COLORS.ROSE
  ];

  return colors16;
}

// Generate an identical deterministic sequence of questions using seed
// Follows round logic: font color is target, word is picked from other colors (never word's own color)
export function generateMultiplayerQuestionSequence(
  colors: ColorDef[],
  seed: number = Date.now(),
  count: number = 120
): Question[] {
  const rng = mulberry32(seed);
  const questions: Question[] = [];
  const list = colors.length >= 2 ? colors : BASE_COLORS;

  for (let i = 0; i < count; i++) {
    // Pick the font color (the target answer)
    const fontIndex = Math.floor(rng() * list.length);
    const targetColor = list[fontIndex];

    // Pick a DIFFERENT color for the word text (never the word's own color)
    const otherColors = list.filter((c) => c.id !== targetColor.id);
    const wordColor = otherColors[Math.floor(rng() * otherColors.length)];

    questions.push({
      id: i + 1,
      word: wordColor.name.toUpperCase(),
      textColor: targetColor.id
    });
  }

  return questions;
}
