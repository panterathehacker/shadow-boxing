export class CameraPreview {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  video: HTMLVideoElement;
  container: HTMLElement;
  visible: boolean = true;
  gestureFlashTimers = { left: 0, right: 0 };

  STATE_COLORS: Record<string, any> = {
    idle: { joint: "#3399ff", bone: "rgba(51, 153, 255, 0.8)", label: "#3399ff" },
    block: { joint: "#ffd700", bone: "rgba(255, 215, 0, 0.8)", label: "#ffd700" },
    punch: { joint: "#ff4444", bone: "rgba(255, 68, 68, 0.8)", label: "#ff4444" },
    recovery: { joint: "#aaaaaa", bone: "rgba(170, 170, 170, 0.8)", label: "#aaaaaa" }
  };

  JOINT_RADIUS = 3;
  BONE_WIDTH = 2;

  constructor() {
    this.canvas = document.getElementById("landmark-overlay") as HTMLCanvasElement;
    this.ctx = this.canvas.getContext("2d")!;
    this.video = document.getElementById("camera-feed") as HTMLVideoElement;
    this.container = document.getElementById("camera-pip") as HTMLElement;

    const toggleBtn = document.getElementById("pip-toggle");
    if (toggleBtn) {
      toggleBtn.addEventListener("click", () => this.toggle());
    }
  }

  toggle() {
    this.visible = !this.visible;
    this.container.style.display = this.visible ? "block" : "none";
  }

  draw(trackingResults: any, gestures: any, deltaTime: number) {
    if (!this.visible || !trackingResults) return;

    const results = trackingResults.hands;
    const faceResults = trackingResults.face;

    const rect = this.canvas.getBoundingClientRect();
    this.canvas.width = rect.width * window.devicePixelRatio;
    this.canvas.height = rect.height * window.devicePixelRatio;
    this.ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

    this.ctx.clearRect(0, 0, rect.width, rect.height);
    this.ctx.fillStyle = "rgba(0, 0, 0, 0.15)";
    this.ctx.fillRect(0, 0, rect.width, rect.height);

    if (faceResults?.faceLandmarks?.length > 0) {
      const nose = faceResults.faceLandmarks[0][1];
      this.ctx.beginPath();
      this.ctx.arc(nose.x * rect.width, nose.y * rect.height, this.JOINT_RADIUS * 2, 0, Math.PI * 2);
      this.ctx.fillStyle = "rgba(0, 255, 0, 0.8)";
      this.ctx.fill();
      this.ctx.strokeStyle = "white";
      this.ctx.stroke();
    }

    if (!results?.landmarks?.length) {
      this.ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
      this.ctx.font = "11px sans-serif";
      this.ctx.textAlign = "center";
      this.ctx.fillText("No hands detected", rect.width / 2, rect.height / 2);
      return;
    }

    for (const side of ["left", "right"]) {
      if (this.gestureFlashTimers[side as 'left' | 'right'] > 0) {
        this.gestureFlashTimers[side as 'left' | 'right'] -= deltaTime;
      }
    }

    for (let i = 0; i < results.landmarks.length; i++) {
      const landmarks = results.landmarks[i];
      const handednessArray = results.handednesses || results.handedness;
      const handedness = handednessArray?.[i]?.[0]?.categoryName || "Left";
      const side = handedness === "Left" ? "right" : "left";
      const gesture = gestures[side] || "idle";

      if (["jab", "cross", "hook", "uppercut"].includes(gesture)) {
        this.gestureFlashTimers[side as 'left' | 'right'] = 0.25;
      }

      let currentState = gesture;
      if (this.gestureFlashTimers[side as 'left' | 'right'] > 0) {
        currentState = "punch";
      } else if (gesture === "block") {
        currentState = "block";
      } else if (gesture === "recovery") {
        currentState = "recovery";
      } else {
        currentState = "idle";
      }

      const colors = this.STATE_COLORS[currentState] || this.STATE_COLORS.idle;
      const isFlashing = currentState === "punch";

      const points = landmarks.map((lm: any) => ({
        x: lm.x * rect.width,
        y: lm.y * rect.height,
      }));

      this.drawBones(points, colors.bone);
      this.drawJoints(points, colors.joint, isFlashing);
      this.drawGestureLabel(points[0], currentState === "punch" ? "PUNCH" : gesture, colors.label, isFlashing);
    }
  }

  drawBones(points: any[], color: string) {
    const connections = [
      [0, 1], [1, 2], [2, 3], [3, 4],
      [0, 5], [5, 6], [6, 7], [7, 8],
      [0, 9], [9, 10], [10, 11], [11, 12],
      [0, 13], [13, 14], [14, 15], [15, 16],
      [0, 17], [17, 18], [18, 19], [19, 20],
      [5, 9], [9, 13], [13, 17],
    ];

    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = this.BONE_WIDTH;
    this.ctx.lineCap = "round";

    for (const [a, b] of connections) {
      this.ctx.beginPath();
      this.ctx.moveTo(points[a].x, points[a].y);
      this.ctx.lineTo(points[b].x, points[b].y);
      this.ctx.stroke();
    }
  }

  drawJoints(points: any[], color: string, isFlashing: boolean) {
    const radius = isFlashing ? this.JOINT_RADIUS * 1.5 : this.JOINT_RADIUS;

    for (const point of points) {
      this.ctx.beginPath();
      this.ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
      this.ctx.fillStyle = color;
      this.ctx.fill();

      this.ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
      this.ctx.lineWidth = 1;
      this.ctx.stroke();
    }
  }

  drawGestureLabel(wristPoint: any, gesture: string, color: string, isFlashing: boolean) {
    const label = gesture.toUpperCase();
    const x = wristPoint.x;
    const y = wristPoint.y - 16;

    this.ctx.font = "bold 10px sans-serif";
    const metrics = this.ctx.measureText(label);
    const padding = 4;
    const pillWidth = metrics.width + padding * 2;
    const pillHeight = 14;

    this.ctx.fillStyle = isFlashing ? "rgba(255, 215, 0, 0.85)" : "rgba(0, 0, 0, 0.7)";
    this.ctx.beginPath();
    this.ctx.roundRect(
      x - pillWidth / 2, y - pillHeight / 2,
      pillWidth, pillHeight, 3
    );
    this.ctx.fill();

    this.ctx.fillStyle = isFlashing ? "#000" : color;
    this.ctx.textAlign = "center";
    this.ctx.textBaseline = "middle";
    this.ctx.fillText(label, x, y);
  }
}
