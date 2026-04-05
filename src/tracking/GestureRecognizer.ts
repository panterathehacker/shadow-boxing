import { GestureBuffer } from './GestureBuffer';

export class GestureRecognizer {
  buffer: GestureBuffer;
  punchCooldown: { left: number; right: number };
  PUNCH_VELOCITY_THRESHOLD = 0.3; // Increased from 0.1
  HOOK_X_VELOCITY_THRESHOLD = 0.8; // Increased from 0.6
  UPPERCUT_Y_VELOCITY_THRESHOLD = 0.8; // Increased from 0.6
  BLOCK_FACE_PROXIMITY = 0.25;

  constructor() {
    this.buffer = new GestureBuffer(5);
    this.punchCooldown = { left: 0, right: 0 };
  }

  isFist(landmarks: any) {
    // Check if fingertips are curled inward (closer to wrist than their respective MCP joints)
    const isCurled = (tipIdx: number, mcpIdx: number) => {
      const tip = landmarks[tipIdx];
      const mcp = landmarks[mcpIdx];
      const wrist = landmarks[0];
      const distTip = Math.hypot(tip.x - wrist.x, tip.y - wrist.y);
      const distMcp = Math.hypot(mcp.x - wrist.x, mcp.y - wrist.y);
      return distTip < distMcp + 0.03; // Small buffer
    };

    // Check index, middle, ring, and pinky fingers
    return isCurled(8, 5) && isCurled(12, 9) && isCurled(16, 13) && isCurled(20, 17);
  }

  recognize(trackingResults: any, deltaTime: number) {
    const gestures = { left: "idle", right: "idle" };
    const results = trackingResults?.hands;
    const faceResults = trackingResults?.face;

    if (!results?.landmarks?.length) return gestures;

    let faceCenterX = 0.5;
    let faceCenterY = 0.3;
    if (faceResults?.faceLandmarks?.length > 0) {
      const nose = faceResults.faceLandmarks[0][1];
      faceCenterX = nose.x;
      faceCenterY = nose.y;
    }

    for (let i = 0; i < results.landmarks.length; i++) {
      const landmarks = results.landmarks[i];
      const handednessArray = results.handednesses || results.handedness;
      const handedness = handednessArray?.[i]?.[0]?.categoryName || "Left";
      const side = handedness === "Left" ? "right" : "left";

      const wrist = landmarks[0];
      this.buffer.push(side as 'left' | 'right', wrist);

      const velocity = this.buffer.getVelocity(side as 'left' | 'right');
      const isNearFace = this.isNearFaceRegion(wrist, faceCenterX, faceCenterY);
      const isHandFist = this.isFist(landmarks);

      this.punchCooldown[side as 'left' | 'right'] = Math.max(0, this.punchCooldown[side as 'left' | 'right'] - deltaTime);

      if (this.punchCooldown[side as 'left' | 'right'] > 0) {
        gestures[side as 'left' | 'right'] = "recovery";
        continue;
      }

      // Only register punches if the hand is formed into a fist
      if (isHandFist) {
        if (velocity.y < -this.UPPERCUT_Y_VELOCITY_THRESHOLD) {
          gestures[side as 'left' | 'right'] = "uppercut";
          this.punchCooldown[side as 'left' | 'right'] = 0.4;
        } else if (Math.abs(velocity.x) > this.HOOK_X_VELOCITY_THRESHOLD) {
          gestures[side as 'left' | 'right'] = "hook";
          this.punchCooldown[side as 'left' | 'right'] = 0.4;
        } else if (velocity.z < -this.PUNCH_VELOCITY_THRESHOLD && Math.abs(velocity.y) < 0.5) {
          // Added Math.abs(velocity.y) < 0.5 to prevent dropping hands from counting as a punch
          gestures[side as 'left' | 'right'] = side === "left" ? "jab" : "cross";
          this.punchCooldown[side as 'left' | 'right'] = 0.4;
        } else if (isNearFace) {
          gestures[side as 'left' | 'right'] = "block";
        } else {
          gestures[side as 'left' | 'right'] = "idle";
        }
      } else {
        // If not a fist, it can only be block or idle
        if (isNearFace) {
          gestures[side as 'left' | 'right'] = "block";
        } else {
          gestures[side as 'left' | 'right'] = "idle";
        }
      }
    }

    return gestures;
  }

  isNearFaceRegion(wrist: any, faceCenterX: number, faceCenterY: number) {
    const dx = wrist.x - faceCenterX;
    const dy = wrist.y - faceCenterY;
    return Math.sqrt(dx * dx + dy * dy) < this.BLOCK_FACE_PROXIMITY;
  }
}
