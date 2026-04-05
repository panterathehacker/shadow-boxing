import { ProgressionSystem } from "./ProgressionSystem";
import { FightState } from "./FightState";

export class GameManager {
  state: string;
  koCount: number;
  fightState: FightState | null;
  progression: ProgressionSystem;
  hud: any;
  opponentRenderer: any;
  audioManager: any;
  effects: any;

  constructor() {
    this.state = "LOADING";
    this.koCount = 0;
    this.fightState = null;
    this.progression = new ProgressionSystem();
  }

  transition(newState: string) {
    console.log(`State: ${this.state} -> ${newState}`);
    this.state = newState;
    this.onStateEnter(newState);
  }

  onStateEnter(state: string) {
    switch (state) {
      case "COUNTDOWN":
        // simple countdown logic
        setTimeout(() => this.transition("FIGHTING"), 3000);
        break;
      case "FIGHTING":
        const stats = this.progression.getOpponentStats(this.koCount);
        this.fightState = new FightState(stats);
        if (this.opponentRenderer) this.opponentRenderer.playAnimation("idle_boxing");
        break;
      case "KO":
        this.koCount++;
        if (this.hud) this.hud.updateKOCount(this.koCount);
        if (this.opponentRenderer) this.opponentRenderer.playAnimation("knockout_fall");
        if (this.audioManager) this.audioManager.play("ko_bell");
        setTimeout(() => this.transition("FIGHTING"), 3000);
        break;
      case "GAME_OVER":
        if (this.hud) this.hud.showGameOver(this.koCount);
        break;
    }
  }

  update(deltaTime: number, gestures: any) {
    if (this.state !== "FIGHTING" || !this.fightState) return;

    const result = this.fightState.update(deltaTime, gestures);

    // Handle punches
    for (const punch of result.punches) {
      if (this.effects) this.effects.onPlayerPunchLanded({x: 0, y: 1.5, z: -0.5}, punch.type);
      if (this.audioManager) this.audioManager.play("punch_hit");
      if (this.opponentRenderer) this.opponentRenderer.flashRed();
    }

    // Handle opponent attacks
    if (result.aiAction) {
      if (result.aiAction.type === "telegraph") {
        if (this.opponentRenderer) this.opponentRenderer.playAnimation("punch");
      }
    }

    if (result.attackResult) {
      if (result.attackResult.blocked) {
        if (this.audioManager) this.audioManager.play("block_impact");
      } else {
        if (this.effects) this.effects.onPlayerHit();
        if (this.audioManager) this.audioManager.play("punch_hit");
      }
    }

    if (result.opponentDefeated) {
      this.transition("KO");
    } else if (result.playerDefeated) {
      this.transition("GAME_OVER");
    }
  }
}
