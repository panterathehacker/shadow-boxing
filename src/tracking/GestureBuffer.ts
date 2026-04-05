export class GestureBuffer {
  size: number;
  buffers: { left: any[]; right: any[] };

  constructor(size = 5) {
    this.size = size;
    this.buffers = { left: [], right: [] };
  }

  push(side: 'left' | 'right', wrist: any) {
    this.buffers[side].push({ x: wrist.x, y: wrist.y, z: wrist.z, t: performance.now() });
    if (this.buffers[side].length > this.size) {
      this.buffers[side].shift();
    }
  }

  getVelocity(side: 'left' | 'right') {
    const buf = this.buffers[side];
    if (buf.length < 2) return { x: 0, y: 0, z: 0 };
    const newest = buf[buf.length - 1];
    const oldest = buf[0];
    const dt = (newest.t - oldest.t) / 1000; // seconds
    if (dt === 0) return { x: 0, y: 0, z: 0 };
    return {
      x: (newest.x - oldest.x) / dt,
      y: (newest.y - oldest.y) / dt,
      z: (newest.z - oldest.z) / dt,
    };
  }
}
