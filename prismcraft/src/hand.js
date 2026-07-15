import * as THREE from 'three';

// A small blocky first-person hand/gauntlet, built from primitives (no
// external model). Parented to the camera so it always sits in the same
// spot on screen; rendered with depthTest off + a high renderOrder so it
// never clips into nearby world geometry, like a classic FPS view-model.
export class Hand {
  constructor(camera) {
    this.group = new THREE.Group();
    camera.add(this.group);

    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x9c8b7a, roughness: 0.7, metalness: 0.05 });
    const fingerMat = new THREE.MeshStandardMaterial({ color: 0xb0a292, roughness: 0.65, metalness: 0.05 });
    const cuffMat = new THREE.MeshStandardMaterial({ color: 0x342c26, roughness: 0.85, metalness: 0.02 });
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xa95bff, roughness: 0.2, metalness: 0.2,
      emissive: 0xa95bff, emissiveIntensity: 0.4,
    });
    this.heldMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.3, metalness: 0.1,
      emissive: 0xffffff, emissiveIntensity: 0.18,
    });

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.19), gloveMat);
    this.group.add(palm);

    const fingerGeo = new THREE.BoxGeometry(0.028, 0.028, 0.1);
    for (const ox of [-0.036, -0.012, 0.012, 0.036]) {
      const finger = new THREE.Mesh(fingerGeo, fingerMat);
      finger.position.set(ox, 0.056, -0.13);
      this.group.add(finger);
    }

    const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 0.075), fingerMat);
    thumb.position.set(-0.065, 0.01, -0.05);
    thumb.rotation.z = Math.PI / 5;
    this.group.add(thumb);

    const band = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.02, 0.03), bandMat);
    band.position.set(0, 0, 0.1);
    this.group.add(band);
    this.band = band;

    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.125, 0.11), cuffMat);
    cuff.position.set(0, 0, 0.16);
    this.group.add(cuff);

    this.heldBlock = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), this.heldMat);
    this.heldBlock.position.set(0, 0.08, -0.22);
    this.heldBlock.rotation.set(0.3, 0.5, 0.1);
    this.group.add(this.heldBlock);

    let order = 0;
    this.group.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.material.depthTest = false;
      obj.material.depthWrite = false;
      obj.renderOrder = 999 + order++;
      obj.castShadow = false;
    });

    this.group.scale.setScalar(0.8);
    this.basePos = new THREE.Vector3(0.3, -0.27, -0.46);
    this.baseRot = new THREE.Euler(0.12, -0.35, 0.05);
    this.group.position.copy(this.basePos);
    this.group.rotation.copy(this.baseRot);

    this.swingT = 1; // 0 = start of swing, 1 = fully settled/idle
    this.time = 0;
  }

  setHeldColor(hex) {
    this.heldMat.color.set(hex);
  }

  swing() {
    this.swingT = 0;
  }

  update(dt, moving) {
    this.time += dt;
    this.swingT = Math.min(1, this.swingT + dt * 5.5);
    const punch = Math.sin(this.swingT * Math.PI);

    const bob = moving ? Math.sin(this.time * 8) * 0.012 : Math.sin(this.time * 1.6) * 0.003;
    const bobX = moving ? Math.cos(this.time * 4) * 0.008 : 0;

    this.group.position.set(
      this.basePos.x + bobX,
      this.basePos.y + bob - punch * 0.09,
      this.basePos.z + punch * 0.14
    );
    this.group.rotation.set(
      this.baseRot.x - punch * 0.55,
      this.baseRot.y,
      this.baseRot.z + punch * 0.2
    );
  }
}
