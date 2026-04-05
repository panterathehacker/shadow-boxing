export class OpponentAI {
  windupTime: number;
  recoveryTime: number;
  attackTimer: number;
  currentState: string;
  stateTimer: number;
  attackPatterns: any[];
  selectedPattern: any;
  attackIndex: number = 0;

  constructor(stats: any) {
    this.windupTime = stats.windupTime;
    this.recoveryTime = stats.recoveryTime;
    this.attackTimer = 2.0;
    this.currentState = "idle";
    this.stateTimer = 0;
    this.attackPatterns = this.buildPatterns(stats.level);
  }

  buildPatterns(level: number) {
    const patterns = [
      { name: "jab", weight: 3, attacks: ["jab"] },
      { name: "cross", weight: 2, attacks: ["cross"] },
      { name: "hook", weight: 1, attacks: ["hook"] },
    ];

    if (level >= 3) {
      patterns.push({ name: "jab-cross", weight: 2, attacks: ["jab", "cross"] });
    }
    if (level >= 5) {
      patterns.push({ name: "jab-hook", weight: 2, attacks: ["jab", "hook"] });
    }
    if (level >= 8) {
      patterns.push({ name: "triple", weight: 1, attacks: ["jab", "cross", "hook"] });
    }

    return patterns;
  }

  update(deltaTime: number) {
    this.stateTimer -= deltaTime;

    switch (this.currentState) {
      case "idle":
        this.attackTimer -= deltaTime;
        if (this.attackTimer <= 0) {
          this.currentState = "windup";
          this.stateTimer = this.windupTime;
          this.selectedPattern = this.selectPattern();
          this.attackIndex = 0;
          return { type: "telegraph", attack: this.selectedPattern.attacks[0] };
        }
        break;

      case "windup":
        if (this.stateTimer <= 0) {
          this.currentState = "attacking";
          return { type: "attack", attack: this.selectedPattern.attacks[this.attackIndex] };
        }
        break;

      case "attacking":
        this.attackIndex++;
        if (this.attackIndex < this.selectedPattern.attacks.length) {
          this.currentState = "windup";
          this.stateTimer = this.windupTime * 0.5;
          return { type: "telegraph", attack: this.selectedPattern.attacks[this.attackIndex] };
        } else {
          this.currentState = "recovering";
          this.stateTimer = this.recoveryTime;
        }
        break;

      case "recovering":
        if (this.stateTimer <= 0) {
          this.currentState = "idle";
          this.attackTimer = 1.5 + Math.random() * 1.5;
        }
        break;
    }

    return null;
  }

  selectPattern() {
    const totalWeight = this.attackPatterns.reduce((sum, p) => sum + p.weight, 0);
    let roll = Math.random() * totalWeight;
    for (const pattern of this.attackPatterns) {
      roll -= pattern.weight;
      if (roll <= 0) return pattern;
    }
    return this.attackPatterns[0];
  }
}
