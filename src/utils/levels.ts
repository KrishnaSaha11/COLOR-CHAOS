import { LevelConfig, ColorDef } from '../types/game';
import { COLOR_GROUPS, MASTER_COLORS, deltaE } from './colors';

// Mulberry32 deterministic PRNG
export function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 1) NUMBER OF COLOR BUTTONS PER LEVEL (matches the 50-level campaign table)
export const LEVEL_COLOR_COUNT = [
  5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, // levels 1-20
  15, 15, 16, 16, 17,                                                    // levels 21-25
  17, 18, 18, 19, 19,                                                    // levels 26-30
  20, 20, 21, 21, 22,                                                    // levels 31-35
  22, 23, 23, 24, 24,                                                    // levels 36-40
  25, 25, 26, 26, 27,                                                    // levels 41-45
  27, 28, 29, 29, 30                                                     // levels 46-50
];

export function getColorCountForLevel(level: number): number {
  const clamped = Math.max(1, Math.min(50, level));
  return LEVEL_COLOR_COUNT[clamped - 1];
}

// 2) UNLOCKED COLOR POOL
// - Levels 1-16: only the MAIN color (index 0) of each group = 13 colors
// - Levels 17-34: the first 2 colors of each group = 23 colors
// - Levels 35-50: all 30 colors
export function getUnlockedPool(level: number): ColorDef[] {
  const pool: ColorDef[] = [];
  const maxColorsPerGroup = level <= 16 ? 1 : level <= 34 ? 2 : 4;

  for (const groupItems of Object.values(COLOR_GROUPS)) {
    const takeCount = Math.min(maxColorsPerGroup, groupItems.length);
    for (let i = 0; i < takeCount; i++) {
      const item = groupItems[i];
      const id = item.name.toUpperCase().replace(/\s+/g, '_');
      if (MASTER_COLORS[id]) {
        pool.push(MASTER_COLORS[id]);
      }
    }
  }

  return pool;
}

// 3) GROUP CAP (never mix look-alikes if it can be avoided)
// Use at most ONE color per group as long as possible. Only allow more when the
// level needs more buttons than the pool has groups.
export function maxPerGroup(n: number, pool: ColorDef[]): number {
  const groupCounts: Record<string, number> = {};
  for (const c of pool) {
    groupCounts[c.group] = (groupCounts[c.group] || 0) + 1;
  }
  const uniqueGroups = Object.keys(groupCounts);

  for (let k = 1; k <= 4; k++) {
    let sum = 0;
    for (const g of uniqueGroups) {
      sum += Math.min(k, groupCounts[g]);
    }
    if (sum >= n) {
      return k;
    }
  }
  return 4;
}

// 4) PICKING THE COLORS OF A LEVEL (farthest-point selection)
export function pickLevelColors(level: number): ColorDef[] {
  const n = getColorCountForLevel(level);
  const pool = getUnlockedPool(level);
  const k = maxPerGroup(n, pool);

  // Seeded random generator with seed = level number, so a level always
  // shows the same colors every time it is played.
  const rng = mulberry32(level);

  // Pick the first color randomly (seeded) from the pool
  const firstIdx = Math.floor(rng() * pool.length);
  const chosen: ColorDef[] = [pool[firstIdx]];
  const groupCounts: Record<string, number> = {
    [pool[firstIdx].group]: 1
  };

  // Repeat until n colors are chosen
  while (chosen.length < n) {
    // candidates = pool colors not chosen yet whose group has fewer than k chosen colors
    const candidates = pool.filter((c) => {
      const alreadyChosen = chosen.some((x) => x.id === c.id);
      if (alreadyChosen) return false;
      const countInGroup = groupCounts[c.group] || 0;
      return countInGroup < k;
    });

    if (candidates.length === 0) {
      break;
    }

    // For each candidate, compute its MINIMUM Delta E to all chosen colors
    const scoredCandidates = candidates.map((cand) => {
      let minDelta = Infinity;
      for (const ch of chosen) {
        const d = deltaE(cand.lab!, ch.lab!);
        if (d < minDelta) {
          minDelta = d;
        }
      }
      return { candidate: cand, minDelta };
    });

    // Pick candidate with the LARGEST minimum Delta E
    let maxMinDelta = -1;
    for (const sc of scoredCandidates) {
      if (sc.minDelta > maxMinDelta) {
        maxMinDelta = sc.minDelta;
      }
    }

    // If several are within 3 Delta E of the best, pick one of them with the seeded RNG
    const topCandidates = scoredCandidates.filter((sc) => sc.minDelta >= maxMinDelta - 3.0);
    const chosenCandidate = topCandidates[Math.floor(rng() * topCandidates.length)].candidate;

    chosen.push(chosenCandidate);
    groupCounts[chosenCandidate.group] = (groupCounts[chosenCandidate.group] || 0) + 1;
  }

  // Return the chosen colors in seeded shuffled order for the buttons
  const shuffled = [...chosen];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled;
}

// 9) SELF-TEST (dev only)
export interface LevelValidationRow {
  level: number;
  n: number;
  k: number;
  chosenCount: number;
  groupsUsed: number;
  minDeltaE: number;
}

export function validateLevels(): LevelValidationRow[] {
  const tableData: LevelValidationRow[] = [];

  for (let lvl = 1; lvl <= 50; lvl++) {
    const n = getColorCountForLevel(lvl);
    const pool = getUnlockedPool(lvl);
    const k = maxPerGroup(n, pool);
    const chosen = pickLevelColors(lvl);

    // Assertion 1: chosen count == n
    if (chosen.length !== n) {
      throw new Error(`Level ${lvl} failed validation: chosen count (${chosen.length}) !== n (${n})`);
    }

    // Assertion 2: no group has more than k chosen colors
    const groupCounts: Record<string, number> = {};
    for (const c of chosen) {
      groupCounts[c.group] = (groupCounts[c.group] || 0) + 1;
      if (groupCounts[c.group] > k) {
        throw new Error(
          `Level ${lvl} failed validation: group '${c.group}' count (${groupCounts[c.group]}) > k (${k})`
        );
      }
    }

    // Minimum Delta E between any pair of chosen colors
    let minDelta = Infinity;
    for (let i = 0; i < chosen.length; i++) {
      for (let j = i + 1; j < chosen.length; j++) {
        const d = deltaE(chosen[i].lab!, chosen[j].lab!);
        if (d < minDelta) {
          minDelta = d;
        }
      }
    }

    tableData.push({
      level: lvl,
      n,
      k,
      chosenCount: chosen.length,
      groupsUsed: Object.keys(groupCounts).length,
      minDeltaE: Number(minDelta.toFixed(2))
    });
  }

  console.table(tableData);
  return tableData;
}

// Target score calibrated to be demanding yet achievable in given time
export function getTargetScoreForLevel(level: number): number {
  if (level === 1) return 150;
  if (level === 2) return 170;
  if (level === 3) return 190;
  if (level === 4) return 210;
  if (level === 5) return 230;
  if (level <= 10) return 230 + (level - 5) * 18; // 248 to 320
  if (level <= 25) return 320 + (level - 10) * 10; // 330 to 470
  if (level <= 40) return 470 + (level - 25) * 8; // 478 to 590
  return 590 + (level - 40) * 6; // up to ~650 for level 50
}

// Speed multiplier: pairs share same color count, but 2nd level in each pair is slightly faster
export function getSpeedMultiplierForLevel(level: number): number {
  const base = 1.0 + Math.floor((level - 1) / 2) * 0.03;
  const isSecondInPair = level % 2 === 0;
  return Number((base + (isSecondInPair ? 0.03 : 0)).toFixed(2));
}

// Total round time in seconds
export function getTotalTimeForLevel(level: number): number {
  if (level <= 20) return 30;
  if (level <= 25) return 32;
  if (level <= 30) return 34;
  if (level <= 35) return 36;
  if (level <= 40) return 38;
  if (level <= 45) return 40;
  return 42; // 46-50
}

// Wrong answer time penalty
export function getWrongPenaltyForLevel(level: number): number {
  if (level <= 20) return 2.0;
  if (level <= 25) return 1.5;
  if (level <= 30) return 1.0;
  if (level <= 35) return 0.8;
  if (level <= 40) return 0.7;
  if (level <= 45) return 0.6;
  return 0.5; // 46-50 (minimum)
}

// Generate the 50 level configurations
export const LEVEL_CONFIGS: LevelConfig[] = Array.from({ length: 50 }, (_, i) => {
  const level = i + 1;
  const colorCount = getColorCountForLevel(level);
  const targetScore = getTargetScoreForLevel(level);
  const speedMultiplier = getSpeedMultiplierForLevel(level);
  const totalTime = getTotalTimeForLevel(level);
  const wrongPenalty = getWrongPenaltyForLevel(level);
  const similarityTier: 1 | 2 | 3 = level <= 16 ? 1 : level <= 34 ? 2 : 3;

  const chosenColors = pickLevelColors(level);
  const colorIds = chosenColors.map((c) => c.id);

  return {
    level,
    colorCount,
    targetScore,
    speedMultiplier,
    similarityTier,
    colorIds,
    totalTime,
    wrongPenalty
  };
});

export function getLevelConfig(level: number): LevelConfig {
  const clamped = Math.max(1, Math.min(50, level));
  return LEVEL_CONFIGS[clamped - 1];
}

export function getColorsForLevel(level: number): ColorDef[] {
  return pickLevelColors(level);
}
