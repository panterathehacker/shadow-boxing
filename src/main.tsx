import './index.css';
import * as THREE from "three";
import { HandTracker } from "./tracking/HandTracker";
import { GestureRecognizer } from "./tracking/GestureRecognizer";
import { SceneSetup } from "./rendering/SceneSetup";
import { OpponentRenderer } from "./rendering/OpponentRenderer";
import { RingEnvironment } from "./rendering/RingEnvironment";
import { HitEffects } from "./rendering/HitEffects";
import { AudioManager } from "./audio/AudioManager";
import { GameManager } from "./game/GameManager";
import { HUD } from "./ui/HUD";
import { CameraPreview } from "./ui/CameraPreview";

// Suppress the expected TensorFlow Lite XNNPACK info message
const originalInfo = console.info;
console.info = (...args) => {
  if (typeof args[0] === 'string' && args[0].includes('Created TensorFlow Lite XNNPACK delegate for CPU')) {
    return;
  }
  originalInfo(...args);
};

class ShadowBoxingArena {
  handTracker!: HandTracker;
  gestureRecognizer!: GestureRecognizer;
  sceneSetup!: SceneSetup;
  opponent!: OpponentRenderer;
  ring!: RingEnvironment;
  audio!: AudioManager;
  effects!: HitEffects;
  hud!: HUD;
  cameraPreview!: CameraPreview;
  gameManager!: GameManager;
  clock!: THREE.Clock;

  async init() {
    // 1. Setup webcam
    const video = document.getElementById("camera-feed") as HTMLVideoElement;
    try {
        const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: 640, height: 480, frameRate: 30 },
        });
        video.srcObject = stream;
        await video.play();
    } catch (e) {
        console.error("Camera access denied or not available", e);
    }

    // 2. Initialize hand tracking
    this.handTracker = new HandTracker();
    await this.handTracker.initialize(video);
    this.gestureRecognizer = new GestureRecognizer();

    // 3. Setup 3D scene
    const canvas = document.getElementById("game-canvas") as HTMLCanvasElement;
    this.sceneSetup = new SceneSetup(canvas);

    // 4. Load assets (parallel)
    this.opponent = new OpponentRenderer(this.sceneSetup.scene);
    this.ring = new RingEnvironment();
    this.audio = new AudioManager();
    this.effects = new HitEffects(
      this.sceneSetup.scene,
      this.sceneSetup.camera,
      this.sceneSetup.renderer
    );

    await Promise.all([
      this.opponent.load("/fighting-idle.glb"),
      this.ring.load(this.sceneSetup.scene),
      this.audio.loadAll(),
    ]);

    // 5. Setup HUD, camera preview, and game manager
    this.hud = new HUD();
    this.cameraPreview = new CameraPreview();
    this.gameManager = new GameManager();
    this.gameManager.hud = this.hud;
    this.gameManager.opponentRenderer = this.opponent;
    this.gameManager.audioManager = this.audio;
    this.gameManager.effects = this.effects;

    // 6. Start
    this.audio.startAmbient();
    this.gameManager.transition("COUNTDOWN");

    this.clock = new THREE.Clock();
    this.animate();
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    const deltaTime = this.clock.getDelta();

    // Hand tracking (every frame)
    const trackingResults = this.handTracker.detect(performance.now());
    const gestures = this.gestureRecognizer.recognize(trackingResults, deltaTime);

    // Update game logic
    this.gameManager.update(deltaTime, gestures);

    // Update rendering
    this.opponent.update(deltaTime);
    this.effects.update(deltaTime);

    // Update camera landmark overlay
    this.cameraPreview.draw(trackingResults, gestures, deltaTime);

    // Update HUD
    if (this.gameManager.fightState) {
      const fs = this.gameManager.fightState;
      this.hud.updatePlayerHP(fs.playerHP, 100);
      this.hud.updateOpponentHP(fs.opponentHP, fs.opponentMaxHP);
      this.hud.updateCombo(fs.comboCount);
    }

    // Render
    this.sceneSetup.renderer.render(this.sceneSetup.scene, this.sceneSetup.camera);
  }
}

// Bootstrap
const app = new ShadowBoxingArena();
app.init().catch(console.error);
