export class HUD {
  playerHpFill: HTMLElement | null;
  playerHpText: HTMLElement | null;
  opponentHpFill: HTMLElement | null;
  koNumber: HTMLElement | null;
  koCounter: HTMLElement | null;
  comboCounter: HTMLElement | null;
  comboNumber: HTMLElement | null;
  gameOverScreen: HTMLElement | null;
  finalKos: HTMLElement | null;

  constructor() {
    this.playerHpFill = document.getElementById("player-hp-fill");
    this.playerHpText = document.getElementById("player-hp-text");
    this.opponentHpFill = document.getElementById("opponent-hp-fill");
    this.koNumber = document.getElementById("ko-number");
    this.koCounter = document.getElementById("ko-counter");
    this.comboCounter = document.getElementById("combo-counter");
    this.comboNumber = document.getElementById("combo-number");
    this.gameOverScreen = document.getElementById("game-over");
    this.finalKos = document.getElementById("final-kos");

    const restartBtn = document.getElementById("restart-btn");
    if (restartBtn) {
      restartBtn.addEventListener("click", () => window.location.reload());
    }
  }

  private getHpColor(percentage: number): string {
    if (percentage > 0.5) return "#33ff33"; // Green
    if (percentage > 0.2) return "#ffcc00"; // Yellow
    return "#ff3333"; // Red
  }

  updatePlayerHP(hp: number, maxHp: number) {
    if (this.playerHpFill) {
      const percentage = hp / maxHp;
      this.playerHpFill.style.width = `${percentage * 100}%`;
      this.playerHpFill.style.backgroundColor = this.getHpColor(percentage);
    }
    if (this.playerHpText) this.playerHpText.innerText = Math.round(hp).toString();
  }

  updateOpponentHP(hp: number, maxHp: number) {
    if (this.opponentHpFill) {
      const percentage = hp / maxHp;
      this.opponentHpFill.style.width = `${percentage * 100}%`;
      this.opponentHpFill.style.backgroundColor = this.getHpColor(percentage);
    }
  }

  updateKOCount(count: number) {
    if (this.koNumber) this.koNumber.innerText = count.toString();
    if (this.koCounter) {
      this.koCounter.classList.add("flash");
      setTimeout(() => this.koCounter?.classList.remove("flash"), 500);
    }
  }

  updateCombo(count: number) {
    if (!this.comboCounter || !this.comboNumber) return;
    if (count > 1) {
      this.comboCounter.classList.remove("hidden");
      this.comboNumber.innerText = count.toString();
    } else {
      this.comboCounter.classList.add("hidden");
    }
  }

  showGameOver(koCount: number) {
    if (this.gameOverScreen) this.gameOverScreen.classList.remove("hidden");
    if (this.finalKos) this.finalKos.innerText = koCount.toString();
  }
}
