export class ProgressionSystem {
  getOpponentStats(koCount: number) {
    const level = koCount + 1;
    return {
      level,
      hp: 100, // Fixed at 100 so it takes exactly 4 punches (25 dmg each)
      damage: 10, // Fixed at 10 so it takes exactly 10 punches to KO player (100 hp)
      windupTime: Math.max(0.3, 0.6 - koCount * 0.02),
      recoveryTime: Math.max(0.4, 1.0 - koCount * 0.03),
    };
  }
}
