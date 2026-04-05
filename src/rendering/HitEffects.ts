import * as THREE from "three";

export class HitEffects {
  scene: THREE.Scene;
  camera: THREE.Camera;
  renderer: THREE.WebGLRenderer;
  screenShake = { intensity: 0, decay: 0.92 };
  originalCameraPos: THREE.Vector3;
  particles: any[] = [];
  flashOverlay: HTMLElement | null;

  constructor(scene: THREE.Scene, camera: THREE.Camera, renderer: THREE.WebGLRenderer) {
    this.scene = scene;
    this.camera = camera;
    this.renderer = renderer;
    this.originalCameraPos = camera.position.clone();
    this.flashOverlay = document.getElementById("hit-flash");
  }

  onPlayerPunchLanded(position: THREE.Vector3, type: string) {
    this.flashScreen("inset 0 0 100px 50px rgba(255, 200, 0, 0.5)", 150);
    this.spawnParticles(position, 15, 0xffcc00);
    this.screenShake.intensity = type === "uppercut" ? 0.04 : 0.02;
  }

  onPlayerHit(direction?: string) {
    this.flashScreen("inset 0 0 150px 100px rgba(255, 0, 0, 0.6)", 200);
    this.screenShake.intensity = 0.06;
  }

  flashScreen(boxShadow: string, durationMs: number) {
    if (!this.flashOverlay) return;
    this.flashOverlay.style.boxShadow = boxShadow;
    this.flashOverlay.style.backgroundColor = "transparent";
    this.flashOverlay.style.opacity = "1";
    setTimeout(() => {
        if (this.flashOverlay) this.flashOverlay.style.opacity = "0";
    }, durationMs);
  }

  spawnParticles(position: THREE.Vector3, count: number, color: number) {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const velocities = [];
    for (let i = 0; i < count; i++) {
      positions[i * 3] = position.x;
      positions[i * 3 + 1] = position.y;
      positions[i * 3 + 2] = position.z;
      velocities.push(new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        Math.random() * 2,
        (Math.random() - 0.5) * 2
      ));
    }
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      color,
      size: 0.05,
      transparent: true,
      opacity: 1.0,
    });
    const points = new THREE.Points(geometry, material);
    this.scene.add(points);
    this.particles.push({ points, velocities, life: 1.0 });
  }

  update(deltaTime: number) {
    if (this.screenShake.intensity > 0.001) {
      this.camera.position.x = this.originalCameraPos.x +
        (Math.random() - 0.5) * this.screenShake.intensity;
      this.camera.position.y = this.originalCameraPos.y +
        (Math.random() - 0.5) * this.screenShake.intensity;
      this.screenShake.intensity *= this.screenShake.decay;
    } else {
      this.camera.position.copy(this.originalCameraPos);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= deltaTime * 2;
      p.points.material.opacity = p.life;
      const posAttr = p.points.geometry.getAttribute("position");
      for (let j = 0; j < p.velocities.length; j++) {
        posAttr.array[j * 3] += p.velocities[j].x * deltaTime;
        posAttr.array[j * 3 + 1] += p.velocities[j].y * deltaTime;
        posAttr.array[j * 3 + 2] += p.velocities[j].z * deltaTime;
        p.velocities[j].y -= 9.8 * deltaTime;
      }
      posAttr.needsUpdate = true;
      if (p.life <= 0) {
        this.scene.remove(p.points);
        p.points.geometry.dispose();
        p.points.material.dispose();
        this.particles.splice(i, 1);
      }
    }
  }
}
