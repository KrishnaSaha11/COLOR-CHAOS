// COLOR CHAOS — Complete Automated Verification Suite
import assert from 'node:assert';
import {
  COLOR_GROUPS,
  MASTER_COLORS,
  MASTER_COLOR_KEYS,
  MASTER_COLOR_LIST,
  MAIN_COLORS,
  deltaE,
  getContrastRatio,
  getBestCardBackground,
  generateQuestion
} from './src/utils/colors.ts';
import {
  LEVEL_COLOR_COUNT,
  LEVEL_CONFIGS,
  getColorCountForLevel,
  getTargetScoreForLevel,
  getSpeedMultiplierForLevel,
  getTotalTimeForLevel,
  getWrongPenaltyForLevel,
  getLevelConfig,
  getColorsForLevel,
  getUnlockedPool,
  maxPerGroup,
  pickLevelColors,
  validateLevels
} from './src/utils/levels.ts';
import {
  getSeedFromDateString,
  getDailyChallengeConfig,
  computeDailyStreak,
  getTodayDateString
} from './src/utils/daily.ts';
import {
  getColorsForMultiplayer,
  generateMultiplayerQuestionSequence
} from './src/utils/multiplayerQuestions.ts';
import { MultiplayerManager } from './src/utils/multiplayerPeer.ts';

console.log('=====================================================');
console.log('⚡ COLOR CHAOS 13-GROUP COLOR SYSTEM VERIFICATION ⚡');
console.log('=====================================================\n');

// --- 1. Master 30-Color & 13-Group Palette Test ---
console.log('▶ Test 1: 30 Colors across 13 Look-Alike Groups');
assert.strictEqual(MASTER_COLOR_KEYS.length, 30, 'Master palette must contain exactly 30 colors');
assert.strictEqual(Object.keys(COLOR_GROUPS).length, 13, 'Must contain exactly 13 look-alike groups');
assert.strictEqual(MAIN_COLORS.length, 13, 'Must have exactly 13 main colors (index 0 of each group)');

// Verify exact groups
const expectedGroups = [
  'red', 'orange', 'yellow', 'green', 'lime', 'cyan',
  'blue', 'purple', 'pink', 'brown', 'black', 'white', 'gray'
];
for (const g of expectedGroups) {
  assert(COLOR_GROUPS[g], `Group ${g} must exist in COLOR_GROUPS`);
  assert(COLOR_GROUPS[g].length >= 1, `Group ${g} must have at least 1 color`);
}

// Ensure no legacy colors exist
const bannedNames = ['CORAL', 'JADE', 'EMERALD', 'AMBER', 'CANARY'];
for (const b of bannedNames) {
  assert(!MASTER_COLORS[b], `Legacy color ${b} must not exist in MASTER_COLORS`);
}
console.log('✓ 30 colors strictly organized into 13 look-alike groups, legacy palette removed.\n');

// --- 2. 50-Level LEVEL_COLOR_COUNT Schedule & Unlocked Pools ---
console.log('▶ Test 2: Button Schedule and Unlocked Color Pools');
const expectedCounts = [
  5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13,14,14,  // levels 1-20
  15,15,16,16,17,                                      // levels 21-25
  17,18,18,19,19,                                      // levels 26-30
  20,20,21,21,22,                                      // levels 31-35
  22,23,23,24,24,                                      // levels 36-40
  25,25,26,26,27,                                      // levels 41-45
  27,28,29,29,30                                       // levels 46-50
];

assert.strictEqual(LEVEL_COLOR_COUNT.length, 50, 'LEVEL_COLOR_COUNT must have 50 elements');
for (let lvl = 1; lvl <= 50; lvl++) {
  const count = getColorCountForLevel(lvl);
  assert.strictEqual(count, expectedCounts[lvl - 1], `Level ${lvl} button count must match schedule`);

  const pool = getUnlockedPool(lvl);
  if (lvl <= 16) {
    assert.strictEqual(pool.length, 13, `Levels 1-16 pool must be 13 main colors`);
  } else if (lvl <= 34) {
    assert.strictEqual(pool.length, 23, `Levels 17-34 pool must be 23 colors (first 2 per group)`);
  } else {
    assert.strictEqual(pool.length, 30, `Levels 35-50 pool must be all 30 colors`);
  }
}
console.log('✓ LEVEL_COLOR_COUNT and unlocked color pool tiers verified across all 50 levels.\n');

// --- 3. Dynamic Group Cap maxPerGroup(n, pool) ---
console.log('▶ Test 3: Dynamic Group Cap maxPerGroup');
const pool13 = getUnlockedPool(1);
assert.strictEqual(maxPerGroup(5, pool13), 1, 'n=5 from 13 groups must have k=1');
assert.strictEqual(maxPerGroup(12, pool13), 1, 'n=12 from 13 groups must have k=1');

const pool23 = getUnlockedPool(20);
assert.strictEqual(maxPerGroup(13, pool23), 1, 'n=13 from 23 pool must have k=1');
assert.strictEqual(maxPerGroup(14, pool23), 2, 'n=14 from 23 pool must have k=2');

const pool30 = getUnlockedPool(50);
assert.strictEqual(maxPerGroup(22, pool30), 2, 'n=22 from 30 pool must have k=2');
assert.strictEqual(maxPerGroup(24, pool30), 3, 'n=24 from 30 pool must have k=3');
assert.strictEqual(maxPerGroup(30, pool30), 4, 'n=30 from 30 pool must have k=4 (brown has 4 colors)');
console.log('✓ maxPerGroup dynamically computes k without hardcoding.\n');

// --- 4. Round Logic: Word != Font Color, Correct Answer Matches Font Color ---
console.log('▶ Test 4: Round Logic (Word != Font Color)');
for (let i = 0; i < 200; i++) {
  const chosenColors = pickLevelColors(1 + (i % 50));
  const q = generateQuestion(chosenColors);
  const fontColorDef = chosenColors.find(c => c.id === q.textColor);
  assert(fontColorDef, 'Question textColor must exist in chosenColors');
  // The word string must never equal the font color's own name
  assert.notStrictEqual(
    q.word.toUpperCase(),
    fontColorDef.name.toUpperCase(),
    `Round logic violation: word (${q.word}) cannot equal font color (${fontColorDef.name})`
  );
}
console.log('✓ 200 rounds tested: font color is target, word is never the target color.\n');

// --- 5. WCAG Contrast and Card Background Readability ---
console.log('▶ Test 5: WCAG Contrast and Dynamic Card Selection');
const darkColors = ['BLACK', 'NAVY', 'BLUE', 'INDIGO', 'MAROON', 'FOREST_GREEN'];
for (const cid of darkColors) {
  const def = MASTER_COLORS[cid];
  if (def) {
    const card = getBestCardBackground(def.hex);
    assert.strictEqual(card.bg, '#F2F2F2', `${def.name} (${def.hex}) must pick light card #F2F2F2 for contrast`);
    assert(card.contrastRatio >= 4.5, `${def.name} on light card must meet WCAG contrast (>= 4.5)`);
  }
}
const lightColors = ['WHITE', 'YELLOW', 'MINT', 'PEACH', 'CYAN'];
for (const cid of lightColors) {
  const def = MASTER_COLORS[cid];
  if (def) {
    const card = getBestCardBackground(def.hex);
    assert.strictEqual(card.bg, '#141424', `${def.name} (${def.hex}) must pick dark card #141424 for contrast`);
    assert(card.contrastRatio >= 4.5, `${def.name} on dark card must meet WCAG contrast (>= 4.5)`);
  }
}
console.log('✓ WCAG dynamic contrast correctly selects light card for dark colors and dark card for light colors.\n');

// --- 6. Deterministic Seeded Generation ---
console.log('▶ Test 6: Deterministic Seeded Level Colors');
for (let lvl = 1; lvl <= 50; lvl++) {
  const run1 = pickLevelColors(lvl);
  const run2 = pickLevelColors(lvl);
  assert.deepStrictEqual(
    run1.map(c => c.id),
    run2.map(c => c.id),
    `Level ${lvl} must be 100% deterministic on replay`
  );
}
console.log('✓ All 50 levels produce identical color sets across replays.\n');

// --- 7. validateLevels() Self-Test Execution ---
console.log('▶ Test 7: validateLevels() Self-Test for Levels 1 to 50:');
const validationTable = validateLevels();
assert.strictEqual(validationTable.length, 50, 'Validation must cover all 50 levels');
for (const row of validationTable) {
  assert.strictEqual(row.chosenCount, row.n, `Level ${row.level}: chosenCount must equal n`);
  assert(row.minDeltaE > 0, `Level ${row.level}: minDeltaE must be positive`);
}
console.log('✓ validateLevels() asserted all 50 levels successfully!\n');

// --- 8. Daily Challenge & Multiplayer Sequence ---
console.log('▶ Test 8: Daily & Multiplayer with New Palette');
const dailyCfg = getDailyChallengeConfig('2026-11-18');
assert(dailyCfg.colors.length >= 8, 'Daily colors must be >= 8');
for (const c of dailyCfg.colors) {
  assert(MASTER_COLORS[c.id], `Daily color ${c.id} must be in MASTER_COLORS`);
}

const mpColors = getColorsForMultiplayer(16);
assert.strictEqual(mpColors.length, 16, 'Multiplayer 16 colors');
const mpSeq = generateMultiplayerQuestionSequence(mpColors, 12345, 50);
assert.strictEqual(mpSeq.length, 50, 'Multiplayer question sequence');
for (const q of mpSeq) {
  const fontColor = mpColors.find(c => c.id === q.textColor);
  assert.notStrictEqual(q.word.toUpperCase(), fontColor?.name.toUpperCase());
}
console.log('✓ Daily challenge and multiplayer sequences validated.\n');

console.log('=====================================================');
console.log('🎉 ALL TESTS PASSED! VALIDATION TABLE READY FOR USER.');
console.log('=====================================================');
