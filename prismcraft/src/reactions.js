import * as THREE from 'three';
import { BLOCKS } from './blocks.js';

// The core twist of Prismcraft: adjacent elemental crystals of different
// kinds fire a "Flux Reaction" - a burst effect plus a temporary gameplay
// perturbation in the world. Reactions are symmetric (order doesn't matter).

const pairKey = (a, b) => [a, b].sort().join('+');

export class ReactionSystem {
  constructor(scene, world, audio) {
    this.scene = scene;
    this.world = world;
    this.audio = audio;
    this.zones = []; // {pos: Vector3, radius, type, expires}
    this.particleGroups = [];
  }

  // Called whenever a block is placed; checks its 6 neighbors for a
  // reactive pairing and triggers the matching effect.
  checkPlacement(x, y, z, placedElement) {
    if (!placedElement) return;
    const neighborCoords = [
      [x + 1, y, z], [x - 1, y, z], [x, y + 1, z],
      [x, y - 1, z], [x, y, z + 1], [x, y, z - 1],
    ];
    const seenPairs = new Set();
    for (const [nx, ny, nz] of neighborCoords) {
      const nid = this.world.get(nx, ny, nz);
      if (!nid) continue;
      const nDef = Object.values(BLOCKS).find((b) => b.id === nid);
      if (!nDef || !nDef.element || nDef.element === placedElement) continue;
      const pk = pairKey(placedElement, nDef.element);
      if (seenPairs.has(pk)) continue;
      seenPairs.add(pk);
      this.#fire(pk, new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5));
    }
  }

  #fire(pk, pos) {
    this.audio?.playChime();
    this.#burst(pos, this.#colorFor(pk));

    switch (pk) {
      case 'ember+frost':
        this.zones.push({ pos, radius: 4, type: 'steamvent', expires: performance.now() + 12000 });
        break;
      case 'verdant+volt':
        this.#bloomsurge(pos);
        break;
      case 'frost+volt':
        this.zones.push({ pos, radius: 4, type: 'rime', expires: performance.now() + 12000 });
        break;
      default:
        if (pk.includes('aether')) {
          this.zones.push({ pos, radius: 3, type: 'phase', expires: performance.now() + 6000 });
        }
        break;
    }
  }

  #colorFor(pk) {
    if (pk === 'ember+frost') return 0xffffff;
    if (pk === 'verdant+volt') return 0xccff66;
    if (pk === 'frost+volt') return 0x99ffee;
    if (pk.includes('aether')) return 0xd9a6ff;
    return 0xffffff;
  }

  #burst(pos, color) {
    const count = 40;
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const velocities = [];
    for (let i = 0; i < count; i++) {
      positions[i * 3] = pos.x;
      positions[i * 3 + 1] = pos.y;
      positions[i * 3 + 2] = pos.z;
      const v = new THREE.Vector3(
        (Math.random() - 0.5), Math.random() * 1.2, (Math.random() - 0.5)
      ).normalize().multiplyScalar(1.5 + Math.random() * 2);
      velocities.push(v);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({ color, size: 0.18, transparent: true, opacity: 1 });
    const points = new THREE.Points(geo, mat);
    this.scene.add(points);
    this.particleGroups.push({ points, velocities, born: performance.now() });
  }

  #bloomsurge(pos) {
    const bx = Math.floor(pos.x), by = Math.floor(pos.y), bz = Math.floor(pos.z);
    const spots = [[1, 1, 0], [-1, 1, 0], [0, 1, 1], [0, 1, -1], [0, 2, 0]];
    for (const [dx, dy, dz] of spots) {
      const x = bx + dx, y = by + dy, z = bz + dz;
      if (this.world.isSolid(x, y, z)) continue;
      const below = this.world.get(x, y - 1, z);
      if (!below) continue;
      this.world.addTransient(x, y, z, BLOCKS.MOSS.id, 15000, 0);
    }
  }

  // Applies active zone effects to the player and expires old ones/particles.
  update(playerBody) {
    const now = performance.now();
    this.zones = this.zones.filter((z) => now < z.expires);

    for (const zone of this.zones) {
      const d = playerBody.position.distanceTo(zone.pos);
      if (d > zone.radius) continue;
      if (zone.type === 'steamvent') {
        playerBody.applyUpdraft(0.9);
      } else if (zone.type === 'rime') {
        playerBody.setSlippery(true);
      } else if (zone.type === 'phase') {
        playerBody.setPhasing(true);
      }
    }

    for (let i = this.particleGroups.length - 1; i >= 0; i--) {
      const g = this.particleGroups[i];
      const age = now - g.born;
      if (age > 900) {
        this.scene.remove(g.points);
        g.points.geometry.dispose();
        g.points.material.dispose();
        this.particleGroups.splice(i, 1);
        continue;
      }
      const pos = g.points.geometry.attributes.position;
      for (let p = 0; p < g.velocities.length; p++) {
        pos.array[p * 3] += g.velocities[p].x * 0.02;
        pos.array[p * 3 + 1] += (g.velocities[p].y - 0.05) * 0.02;
        pos.array[p * 3 + 2] += g.velocities[p].z * 0.02;
      }
      pos.needsUpdate = true;
      g.points.material.opacity = 1 - age / 900;
    }
  }

  activeZoneCount() {
    return this.zones.length;
  }
}
