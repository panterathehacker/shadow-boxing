import { Howl, Howler } from "howler";

export class AudioManager {
  sounds: Record<string, Howl> = {};
  loaded: boolean = false;

  async loadAll() {
    const manifest: Record<string, any> = {
      punch_hit:      { src: ["https://cdn.freesound.org/previews/411/411166_5121236-lq.mp3"], volume: 0.7 },
      punch_miss:     { src: ["https://cdn.freesound.org/previews/608/608638_1015240-lq.mp3"], volume: 0.4 },
      block_impact:   { src: ["https://cdn.freesound.org/previews/411/411167_5121236-lq.mp3"], volume: 0.6 },
      crowd_cheer:    { src: ["https://cdn.freesound.org/previews/337/337000_5865646-lq.mp3"], volume: 0.3 },
      crowd_ambient:  { src: ["https://cdn.freesound.org/previews/209/209991_2558531-lq.mp3"], volume: 0.2, loop: true },
      ko_bell:        { src: ["https://cdn.freesound.org/previews/339/339343_5121236-lq.mp3"], volume: 0.8 },
      round_bell:     { src: ["https://cdn.freesound.org/previews/339/339343_5121236-lq.mp3"], volume: 0.8 },
    };

    for (const [name, config] of Object.entries(manifest)) {
      this.sounds[name] = new Howl(config);
    }
    this.loaded = true;
  }

  play(name: string, rate = 1.0) {
    const sound = this.sounds[name];
    if (!sound) return;
    sound.rate(rate);
    sound.play();
  }

  startAmbient() {
    this.play("crowd_ambient");
  }

  stopAll() {
    Howler.stop();
  }
}
