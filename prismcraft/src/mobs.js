import * as THREE from 'three';

// Simple wandering cattle - built from primitives (no external model), kept
// deliberately cheap: shared materials, no textures, small box counts, and
// a plain "scan down for ground" placement instead of real physics.

const HIDE_COLORS = [0xe8dcb8, 0xcaa876, 0x8a6b4a, 0x554537];
const NUB_COLORS = [0xff5a30, 0x79d6ff, 0x4bdb69, 0xf5e83f, 0xa95bff];

function surfaceY(world, x, z, fromY, toY) {
  const ix = Math.floor(x), iz = Math.floor(z);
  for (let y = fromY; y >= toY; y--) {
    if (world.isSolid(ix, y, iz)) return y + 1;
  }
  return null;
}

class Cow {
  constructor(scene, x, y, z) {
    this.group = new THREE.Group();
    this.group.position.set(x, y, z);
    scene.add(this.group);

    const bodyColor = HIDE_COLORS[Math.floor(Math.random() * HIDE_COLORS.length)];
    const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.9 });
    const patchMat = new THREE.MeshStandardMaterial({ color: 0x3a2e22, roughness: 0.9 });
    const legMat = new THREE.MeshStandardMaterial({ color: 0x2e2620, roughness: 0.9 });
    const nubColor = NUB_COLORS[Math.floor(Math.random() * NUB_COLORS.length)];
    const nubMat = new THREE.MeshStandardMaterial({
      color: nubColor, emissive: nubColor, emissiveIntensity: 0.4, roughness: 0.3,
    });

    // Front = local -Z, matching the same yaw convention used for the camera
    // and player movement (rotation.y = yaw needs no extra offset this way).
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.85), bodyMat);
    body.position.set(0, 0.5, 0);
    this.group.add(body);

    for (let i = 0; i < 3; i++) {
      const w = 0.12 + Math.random() * 0.14, h = 0.12 + Math.random() * 0.14;
      const patch = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), patchMat);
      const side = Math.random() < 0.5 ? 1 : -1;
      patch.position.set(side * 0.26, 0.5 + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.6);
      patch.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      this.group.add(patch);
    }

    this.head = new THREE.Group();
    this.head.position.set(0, 0.55, -0.42);
    this.group.add(this.head);
    const headBox = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.28, 0.3), bodyMat);
    headBox.position.set(0, 0, -0.13);
    this.head.add(headBox);
    const nub = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), nubMat);
    nub.position.set(0, 0.1, -0.28);
    this.head.add(nub);

    const legGeo = new THREE.BoxGeometry(0.13, 0.5, 0.13);
    this.legs = [];
    for (const [lx, lz] of [[-0.16, -0.28], [0.16, -0.28], [-0.16, 0.28], [0.16, 0.28]]) {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(lx, 0.25, lz);
      this.group.add(leg);
      this.legs.push(leg);
    }

    this.state = 'idle';
    this.timer = 1 + Math.random() * 2;
    this.yaw = Math.random() * Math.PI * 2;
    this.speed = 1.1;
    this.walkT = 0;
    this.group.rotation.y = this.yaw;
  }

  update(dt, world, onIdleStart) {
    this.timer -= dt;

    if (this.state === 'idle') {
      this.head.rotation.x = 0.12 + Math.sin(this.walkT * 1.6) * 0.08;
      this.walkT += dt;
      if (this.timer <= 0) {
        this.state = 'walk';
        this.timer = 2 + Math.random() * 3;
        this.yaw += (Math.random() - 0.5) * 2.2;
        this.walkT = 0;
      }
      return;
    }

    this.walkT += dt;
    this.head.rotation.x = 0;
    const dx = -Math.sin(this.yaw) * this.speed * dt;
    const dz = -Math.cos(this.yaw) * this.speed * dt;
    const nx = this.group.position.x + dx;
    const nz = this.group.position.z + dz;
    const curY = this.group.position.y;
    const groundY = surfaceY(world, nx, nz, Math.floor(curY) + 3, Math.floor(curY) - 6);

    if (groundY === null) {
      // No solid ground ahead (island edge) - turn back inward instead of walking off.
      this.yaw += Math.PI + (Math.random() - 0.5);
      this.state = 'idle';
      this.timer = 0.6;
      this.walkT = 0;
    } else {
      this.group.position.set(nx, groundY, nz);
      const swing = Math.sin(this.walkT * 8) * 0.4;
      this.legs[0].rotation.x = swing;
      this.legs[3].rotation.x = swing;
      this.legs[1].rotation.x = -swing;
      this.legs[2].rotation.x = -swing;
    }

    this.group.rotation.y = this.yaw;

    if (this.timer <= 0) {
      this.state = 'idle';
      this.timer = 1.5 + Math.random() * 2.5;
      this.walkT = 0;
      for (const leg of this.legs) leg.rotation.x = 0;
      onIdleStart?.();
    }
  }
}

export class MobManager {
  constructor(scene, world, audio) {
    this.scene = scene;
    this.world = world;
    this.audio = audio;
    this.cows = [];
    this.lastMoo = 0;
  }

  spawn(count, bounds = 45) {
    let placed = 0;
    let attempts = 0;
    while (placed < count && attempts < count * 30) {
      attempts++;
      const x = (Math.random() - 0.5) * bounds * 2;
      const z = (Math.random() - 0.5) * bounds * 2;
      const y = surfaceY(this.world, x, z, 35, 5);
      if (y === null) continue;
      this.cows.push(new Cow(this.scene, x + 0.5, y, z + 0.5));
      placed++;
    }
  }

  update(dt) {
    for (const cow of this.cows) {
      cow.update(dt, this.world, () => this.#tryMoo());
    }
  }

  #tryMoo() {
    const now = performance.now();
    if (now - this.lastMoo > 4000 && Math.random() < 0.25) {
      this.lastMoo = now;
      this.audio?.playMoo();
    }
  }
}
