import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";

export class OpponentRenderer {
  scene: THREE.Scene;
  model: THREE.Group | null = null;
  character: THREE.Group | null = null;
  mixer: THREE.AnimationMixer | null = null;
  actions: Record<string, THREE.AnimationAction> = {};
  currentAction: THREE.AnimationAction | null = null;
  flashTimer: number = 0;
  
  // Body parts for hit zones
  headBone: THREE.Object3D | null = null;
  spineBone: THREE.Object3D | null = null;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  async load(modelPath: string) {
    this.model = new THREE.Group();
    // Move opponent closer to the camera (camera is at Z=2.5, so Z=1.0 means 1.5m away)
    this.model.position.set(0, 0, 1.0);
    this.scene.add(this.model);

    const manager = new THREE.LoadingManager();
    manager.setURLModifier((url) => {
      // If the GLB tries to load external textures that don't exist in our project,
      // replace them with a tiny 1x1 WHITE image to prevent loading errors.
      if (url.includes('.png') || url.includes('.jpg') || url.includes('.jpeg')) {
        return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';
      }
      return url;
    });

    const isFBX = modelPath.toLowerCase().endsWith('.fbx');
    const loader = isFBX ? new FBXLoader(manager) : new GLTFLoader(manager);
    
    try {
      // Load the base character model
      const loadedData = await loader.loadAsync(modelPath);
      
      // Extract character and animations depending on format
      let gltf: any = {};
      if (isFBX) {
        this.character = loadedData as THREE.Group;
        gltf.animations = (loadedData as any).animations || [];
      } else {
        gltf = loadedData;
        this.character = gltf.scene;
      }

      // Auto-scale to ~1.8 meters tall
      const box = new THREE.Box3().setFromObject(this.character!);
      const size = box.getSize(new THREE.Vector3());
      let scale = 1;
      // Prevent Infinity/NaN if bounding box is empty (common with some SkinnedMeshes in bind pose)
      if (size.y > 0.1 && size.y < 1000) {
        scale = 1.8 / size.y;
      } else {
        scale = 0.01; // Fallback for standard Mixamo FBX conversions
      }
      if (isFBX) scale = 0.01; // FBX is usually 100x larger
      this.character!.scale.setScalar(scale);

      // Ensure it faces the player (0 instead of Math.PI if he was facing away)
      this.character.rotation.y = 0;

      // Enable shadows and save original materials
      this.character.traverse((child: any) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          child.frustumCulled = false; // Prevent T-pose if bounding box is wrong
          if (child.material) {
            const materials = Array.isArray(child.material) ? child.material : [child.material];
            materials.forEach(mat => {
              // If the geometry has vertex colors, use them
              if (child.geometry && child.geometry.attributes.color) {
                mat.vertexColors = true;
              } else {
                // The textures are missing from the upload, so we remove the maps
                // and set fallback colors so the character isn't glowing white.
                mat.map = null;
                mat.normalMap = null;
                
                const name = (child.name + " " + mat.name).toLowerCase();
                if (name.includes('shirt') || name.includes('top') || name.includes('tank')) {
                  mat.color.setHex(0xcc0000); // Red
                } else if (name.includes('pant') || name.includes('bottom') || name.includes('short')) {
                  mat.color.setHex(0x111111); // Dark grey
                } else if (name.includes('shoe') || name.includes('foot')) {
                  mat.color.setHex(0x222222); // Black
                } else {
                  mat.color.setHex(0x8d5524); // Skin tone (Ch43)
                }
              }
              mat.needsUpdate = true;
            });
            // Save original emissive for hit flashes
            child.userData.originalEmissive = materials[0].emissive ? materials[0].emissive.clone() : new THREE.Color(0x000000);
          }
        }
      });

      this.model.add(this.character);

      const rootChildren = this.character.children.map((c: any) => c.name);

      // Find bones for hit zones (Mixamo standard names)
      let headBone: THREE.Object3D | null = null;
      let spineBone: THREE.Object3D | null = null;
      
      const boneNames: string[] = [];
      this.character.traverse((child: any) => {
        if (child.isBone || child.type === "Bone") {
          boneNames.push(child.name);
          const name = child.name.toLowerCase();
          if (name.includes("head")) headBone = child;
          if (name.includes("spine2") || name.includes("spine1") || name === "spine") spineBone = child;
        }
      });
      this.headBone = headBone;
      this.spineBone = spineBone;

      this.mixer = new THREE.AnimationMixer(this.character);

      // Listen for animation finish to return to idle
      this.mixer.addEventListener('finished', (e) => {
        if (e.action === this.actions["punch"]) {
          console.log("Punch finished, returning to idle");
          this.playAnimation("idle_boxing", 0.2);
        }
      });

      // Load external animations
      const loadAnim = async (path: string, name: string) => {
        try {
          const isAnimFBX = path.toLowerCase().endsWith('.fbx');
          const animLoader = isAnimFBX ? new FBXLoader(manager) : new GLTFLoader(manager);
          const loadedAnimData = await animLoader.loadAsync(path);
          
          let animations: THREE.AnimationClip[] = [];
          if (isAnimFBX) {
            animations = (loadedAnimData as any).animations || [];
          } else {
            animations = (loadedAnimData as any).animations || [];
          }

          if (animations && animations.length > 0) {
            let clip: THREE.AnimationClip;
            
            if (animations.length > 1) {
              const allTracks: THREE.KeyframeTrack[] = [];
              let maxDuration = 0;
              animations.forEach(c => {
                allTracks.push(...c.tracks);
                if (c.duration > maxDuration) maxDuration = c.duration;
              });
              clip = new THREE.AnimationClip(name, maxDuration, allTracks);
            } else {
              clip = animations[0];
            }
            
            // Robust track name mapping
            clip.tracks.forEach(track => {
              const trackParts = track.name.split('.');
              const trackBoneName = trackParts[0];
              const trackProperty = trackParts[1];
              
              // If the track has mixamorig prefix, but our bones don't, try to match them
              let matchedBone = null;
              
              // First try exact match
              if (boneNames.includes(trackBoneName)) {
                matchedBone = trackBoneName;
              } else {
                // Try stripping mixamorig
                const strippedName = trackBoneName.replace('mixamorig', '');
                if (boneNames.includes(strippedName)) {
                  matchedBone = strippedName;
                } else {
                  // Try case-insensitive substring match
                  const tName = trackBoneName.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
                  for (const bName of boneNames) {
                    const cName = bName.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
                    if (cName === tName || cName.endsWith(tName) || tName.endsWith(cName)) {
                      matchedBone = bName;
                      break;
                    }
                  }
                }
              }

              if (matchedBone) {
                track.name = `${matchedBone}.${trackProperty}`;
              }
            });

            this.actions[name] = this.mixer!.clipAction(clip);
            // Make death animation play once and hold the last frame
            if (name === "knockout_fall") {
              this.actions[name].setLoop(THREE.LoopOnce, 1);
              this.actions[name].clampWhenFinished = true;
            } else if (name === "punch") {
              this.actions[name].setLoop(THREE.LoopOnce, 1);
              this.actions[name].clampWhenFinished = true;
            }
          } else {
            console.warn(`No animations found in ${path}`);
          }
        } catch (e) {
          console.error(`Failed to load animation ${name} from ${path}`, e);
        }
      };

      await Promise.all([
        loadAnim("/punch.glb", "punch"),
        loadAnim("/death.glb", "knockout_fall")
      ]);

      // Also load any embedded animations just in case
      if (gltf.animations && gltf.animations.length > 0) {
        console.log("Embedded anims count: " + gltf.animations.length);
        
        // If there are many animations, they might be split by bone (common Blender export issue)
        if (gltf.animations.length > 1) {
          const allTracks: THREE.KeyframeTrack[] = [];
          let maxDuration = 0;
          gltf.animations.forEach(clip => {
            allTracks.push(...clip.tracks);
            if (clip.duration > maxDuration) maxDuration = clip.duration;
          });
          const mergedClip = new THREE.AnimationClip("idle_boxing", maxDuration, allTracks);
          this.actions["idle_boxing"] = this.mixer!.clipAction(mergedClip);
        } else {
          const clip = gltf.animations[0];
          this.actions["idle_boxing"] = this.mixer!.clipAction(clip);
        }
      } else {
        console.log("No embedded animations found in main model!");
      }

      // Play idle by default
      if (this.actions["idle_boxing"]) {
        this.currentAction = this.actions["idle_boxing"];
        this.currentAction.play();
      } else if (this.actions["animation_0"]) {
        this.currentAction = this.actions["animation_0"];
        this.currentAction.play();
      } else if (Object.values(this.actions).length > 0) {
        this.currentAction = Object.values(this.actions)[0];
        this.currentAction.play();
      }
    } catch (e) {
      console.error("Failed to load opponent GLB:", e);
      // Fallback to a simple red box if loading fails
      const fallbackGeo = new THREE.BoxGeometry(0.6, 1.8, 0.6);
      const fallbackMat = new THREE.MeshStandardMaterial({ color: 0xff0000 });
      const fallbackMesh = new THREE.Mesh(fallbackGeo, fallbackMat);
      fallbackMesh.position.y = 0.9;
      this.model.add(fallbackMesh);
    }
  }

  playAnimation(name: string, crossfadeDuration = 0.2) {
    if (!this.model) return;
    
    // If we have real animations loaded
    if (this.actions[name]) {
      const nextAction = this.actions[name];
      if (this.currentAction === nextAction) return; // Don't restart if already playing

      // Ensure the next action has full weight and normal time scale
      nextAction.enabled = true;
      nextAction.setEffectiveTimeScale(1);
      nextAction.setEffectiveWeight(1);

      if (this.currentAction) {
        // If transitioning to a looping animation like idle, don't reset it so it continues from where it was
        if (name !== "idle_boxing") {
            nextAction.reset();
        }
        nextAction.play();
        this.currentAction.crossFadeTo(nextAction, crossfadeDuration, true);
      } else {
        nextAction.reset().play();
      }
      this.currentAction = nextAction;
      return;
    }

    // Procedural fallback
    if (name === 'knockout_fall') {
        this.model.rotation.x = -Math.PI / 2;
        this.model.position.y = 0.5;
    } else {
        this.model.rotation.x = 0;
        this.model.position.y = 0;
    }
  }

  flashRed() {
    this.flashTimer = 0.15;
    if (this.model) {
      this.model.traverse((child: any) => {
        if (child.isMesh && child.material) {
          if (!child.userData.originalEmissive) {
            child.userData.originalEmissive = child.material.emissive ? child.material.emissive.clone() : new THREE.Color(0x000000);
          }
          child.material.emissive = new THREE.Color(0xff0000);
        }
      });
    }
  }

  update(deltaTime: number) {
    if (this.mixer) this.mixer.update(deltaTime);
    
    // Procedural idle sway (applied to the root model so it works even with a static GLB)
    if (this.model && this.model.rotation.x === 0) {
        // Only apply procedural sway if we don't have a real animation mixer running
        if (!this.mixer || Object.keys(this.actions).length === 0) {
            const time = performance.now() / 500;
            this.model.position.x = Math.sin(time) * 0.2;
            this.model.position.y = Math.abs(Math.sin(time * 2)) * 0.05;
        } else {
            // Ensure position is reset if we have animations
            this.model.position.x = 0;
            this.model.position.y = 0;
        }
    }

    if (this.flashTimer > 0) {
      this.flashTimer -= deltaTime;
      if (this.flashTimer <= 0 && this.model) {
        this.model.traverse((child: any) => {
          if (child.isMesh && child.material && child.userData.originalEmissive) {
            child.material.emissive.copy(child.userData.originalEmissive);
          }
        });
      }
    }
  }

  getHitZones() {
    if (!this.model) return null;

    const headPos = new THREE.Vector3();
    const bodyPos = new THREE.Vector3();

    if (this.headBone) {
      this.headBone.getWorldPosition(headPos);
    } else {
      // Fallback relative to model
      headPos.copy(this.model.position).add(new THREE.Vector3(0, 1.6, 0));
    }

    if (this.spineBone) {
      this.spineBone.getWorldPosition(bodyPos);
    } else {
      // Fallback relative to model
      bodyPos.copy(this.model.position).add(new THREE.Vector3(0, 1.0, 0));
    }

    return {
      head: new THREE.Box3(
        headPos.clone().sub(new THREE.Vector3(0.2, 0.2, 0.2)),
        headPos.clone().add(new THREE.Vector3(0.2, 0.2, 0.2))
      ),
      body: new THREE.Box3(
        bodyPos.clone().sub(new THREE.Vector3(0.3, 0.4, 0.2)),
        bodyPos.clone().add(new THREE.Vector3(0.3, 0.4, 0.2))
      ),
    };
  }
}
