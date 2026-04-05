import { OpponentAI } from "./OpponentAI";

export class FightState {
  playerHP: number;
  opponentHP: number;
  opponentMaxHP: number;
  opponentDamage: number;
  opponentWindup: number;
  opponentRecovery: number;
  opponentAI: OpponentAI;
  comboCount: number;
  lastHitTime: number;
  isBlocking: boolean;
  opponentStaggerTimer: number;

  constructor(opponentStats: any) {
    this.playerHP = 100;
    this.opponentHP = opponentStats.hp;
    this.opponentMaxHP = opponentStats.hp;
    this.opponentDamage = opponentStats.damage;
    this.opponentWindup = opponentStats.windupTime;
    this.opponentRecovery = opponentStats.recoveryTime;

    this.opponentAI = new OpponentAI(opponentStats);
    this.comboCount = 0;
    this.lastHitTime = 0;
    this.isBlocking = false;
    this.opponentStaggerTimer = 0;
  }

  update(deltaTime: number, gestures: any) {
    this.isBlocking = gestures.left === "block" || gestures.right === "block";

    const punches = [];
    for (const side of ["left", "right"]) {
      const g = gestures[side as 'left' | 'right'];
      if (["jab", "cross", "hook", "uppercut"].includes(g)) {
        punches.push(this.onPlayerPunch(g, side));
      }
    }

    let aiAction = null;
    let attackResult = null;
    if (this.opponentStaggerTimer > 0) {
      this.opponentStaggerTimer -= deltaTime;
    } else {
      aiAction = this.opponentAI.update(deltaTime);
      if (aiAction?.type === "attack") {
        attackResult = this.onOpponentAttack(aiAction);
      }
    }

    if (performance.now() - this.lastHitTime > 2000) {
      this.comboCount = 0;
    }

    return {
      opponentDefeated: this.opponentHP <= 0,
      playerDefeated: this.playerHP <= 0,
      punches,
      aiAction,
      attackResult
    };
  }

  onPlayerPunch(type: string, side: string) {
    // All punches do exactly 25 damage so it takes exactly 4 punches to KO opponent (100 HP)
    let damage = 25;

    this.comboCount++;
    this.lastHitTime = performance.now();

    this.opponentHP = Math.max(0, this.opponentHP - damage);
    this.opponentStaggerTimer = 0.3;

    return { damage, type, side, hitZone: type === "uppercut" ? "head" : "body" };
  }

  onOpponentAttack(attack: any) {
    let damage = this.opponentDamage;
    if (this.isBlocking) {
      damage = 0;
    }
    this.playerHP = Math.max(0, this.playerHP - damage);
    this.comboCount = 0;

    return { damage, blocked: this.isBlocking };
  }
}
