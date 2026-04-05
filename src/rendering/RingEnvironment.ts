import * as THREE from "three";

export class RingEnvironment {
  async load(scene: THREE.Scene) {
    this.buildProceduralRing(scene);
    this.addCrowd(scene);
  }

  buildProceduralRing(scene: THREE.Scene) {
    const group = new THREE.Group();

    // Invisible Shadow Catcher Floor
    const floorGeo = new THREE.PlaneGeometry(100, 100);
    const floorMaterial = new THREE.ShadowMaterial({ 
      opacity: 0.5 
    });
    const floor = new THREE.Mesh(floorGeo, floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0; // Adjust to match the visual floor in the image
    floor.receiveShadow = true;
    group.add(floor);

    scene.add(group);
  }

  addCrowd(scene: THREE.Scene) {
    // No longer needed, background image handles this
  }
}
