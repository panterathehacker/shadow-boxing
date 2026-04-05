import { HandLandmarker, FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";

export class HandTracker {
  handLandmarker: HandLandmarker | null = null;
  faceLandmarker: FaceLandmarker | null = null;
  lastHandResults: any = null;
  lastFaceResults: any = null;
  isRunning: boolean = false;
  videoElement: HTMLVideoElement | null = null;

  async initialize(videoElement: HTMLVideoElement) {
    const vision = await FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
    );

    this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath:
          "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task",
        delegate: "GPU",
      },
      runningMode: "VIDEO",
      numHands: 2,
      minHandDetectionConfidence: 0.6,
      minHandPresenceConfidence: 0.6,
      minTrackingConfidence: 0.6,
    });

    this.faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath:
          "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task",
        delegate: "GPU",
      },
      runningMode: "VIDEO",
      numFaces: 1,
    });

    this.videoElement = videoElement;
    this.isRunning = true;
  }

  detect(timestampMs: number) {
    if (!this.isRunning || !this.videoElement || this.videoElement.readyState < 2) return null;
    if (this.handLandmarker) {
        this.lastHandResults = this.handLandmarker.detectForVideo(
            this.videoElement,
            timestampMs
        );
    }
    if (this.faceLandmarker) {
        this.lastFaceResults = this.faceLandmarker.detectForVideo(
            this.videoElement,
            timestampMs
        );
    }
    return { hands: this.lastHandResults, face: this.lastFaceResults };
  }
}
