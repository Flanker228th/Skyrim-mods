import * as THREE from 'three';
import { BLOCKS, BLOCK_BY_ID } from './blocks.js';
import { makeNoise2D } from './noise.js';

const key = (x, y, z) => `${x},${y},${z}`;

// Cardinal face directions: [normal, corner offsets (CCW), uv-quad order]
const FACES = [
  { dir: [1, 0, 0], corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { dir: [-1, 0, 0], corners: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]] },
  { dir: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { dir: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { dir: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { dir: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
];

export class World {
  constructor(scene, atlas) {
    this.scene = scene;
    this.atlas = atlas;
    this.voxels = new Map(); // "x,y,z" -> blockId
    this.islands = [];
    this.groupMeshes = null;
    this.materials = null;
    this.transientTimers = new Map(); // key -> {expires, revertTo}
    this._dirty = true;
    this.spawnPoint = new THREE.Vector3(0, 20, 0);
  }

  get(x, y, z) {
    return this.voxels.get(key(x, y, z)) || 0;
  }

  isSolid(x, y, z) {
    return this.get(x, y, z) !== 0;
  }

  set(x, y, z, id) {
    const k = key(x, y, z);
    if (id === 0) this.voxels.delete(k);
    else this.voxels.set(k, id);
    this._dirty = true;
  }

  neighborsOf(x, y, z) {
    return [
      this.get(x + 1, y, z), this.get(x - 1, y, z),
      this.get(x, y + 1, z), this.get(x, y - 1, z),
      this.get(x, y, z + 1), this.get(x, y, z - 1),
    ];
  }

  // ---- World generation -------------------------------------------------
  generate(seed = 2024) {
    const noise = makeNoise2D(seed);
    const islandLayout = [
      { cx: 0, cz: 0, r: 15, base: 20 },
      { cx: 34, cz: 6, r: 10, base: 23 },
      { cx: -30, cz: 14, r: 11, base: 17 },
      { cx: 8, cz: -32, r: 9, base: 26 },
      { cx: -20, cz: -26, r: 8, base: 19 },
      { cx: 26, cz: -22, r: 7, base: 21 },
    ];

    islandLayout.forEach((isl, idx) => this.#generateIsland(isl, noise, idx));

    this.spawnPoint.set(0, islandLayout[0].base + 4, 0);
    this.rebuild();
  }

  #generateIsland(isl, noise, idx) {
    const { cx, cz, r, base } = isl;
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        const dist = Math.sqrt(dx * dx + dz * dz);
        const wobble = noise.fbm2D((cx + dx) * 0.12, (cz + dz) * 0.12, 3) * 3;
        const edge = r - wobble;
        if (dist > edge) continue;

        const x = cx + dx, z = cz + dz;
        const heightNoise = noise.fbm2D(x * 0.08, z * 0.08, 4);
        const top = base + Math.floor(heightNoise * 5);
        const depth = 5 + Math.floor(noise.fbm2D(x * 0.2 + 50, z * 0.2, 2) * 4);

        // Choose a surface element for this island by zone, so each
        // floating isle reads as its own biome instead of random speckle.
        const zoneNoise = noise.fbm2D(cx * 0.05 + idx, cz * 0.05 + idx, 2);
        const surfaceBlock = this.#zoneBlock(zoneNoise);

        for (let y = top - depth; y <= top; y++) {
          let id = BLOCKS.STONE.id;
          if (y === top) id = surfaceBlock.id;
          else if (y > top - 2 && Math.random() < 0.06) id = BLOCKS.LUMA.id;
          this.set(x, y, z, id);
        }
      }
    }
  }

  #zoneBlock(n) {
    if (n < 0.2) return BLOCKS.EMBER;
    if (n < 0.4) return BLOCKS.FROST;
    if (n < 0.6) return BLOCKS.VERDANT;
    if (n < 0.8) return BLOCKS.VOLT;
    return BLOCKS.AETHER;
  }

  // ---- Meshing ------------------------------------------------------------
  #buildMaterial(group) {
    const common = {
      map: this.atlas.colorTexture,
      bumpMap: this.atlas.bumpTexture,
      vertexColors: true,
    };
    if (group === 'crystal') {
      return new THREE.MeshPhysicalMaterial({
        ...common,
        bumpScale: 0.35,
        roughness: 0.22,
        metalness: 0.1,
        clearcoat: 0.65,
        clearcoatRoughness: 0.2,
        emissive: 0xffffff,
        emissiveMap: this.atlas.colorTexture,
        emissiveIntensity: 0.16,
      });
    }
    if (group === 'luma') {
      return new THREE.MeshStandardMaterial({
        ...common,
        bumpScale: 0.15,
        roughness: 0.4,
        metalness: 0.05,
        emissive: 0xffffff,
        emissiveMap: this.atlas.colorTexture,
        emissiveIntensity: 1.3,
      });
    }
    return new THREE.MeshStandardMaterial({
      ...common,
      bumpScale: 0.55,
      roughness: 0.92,
      metalness: 0.02,
    });
  }

  rebuild() {
    if (this.groupMeshes) {
      for (const mesh of Object.values(this.groupMeshes)) {
        this.scene.remove(mesh);
        mesh.geometry.dispose();
      }
    }
    if (!this.materials) {
      this.materials = {
        matte: this.#buildMaterial('matte'),
        crystal: this.#buildMaterial('crystal'),
        luma: this.#buildMaterial('luma'),
      };
    }

    const buffers = {
      matte: { positions: [], normals: [], uvs: [], colors: [], indices: [] },
      crystal: { positions: [], normals: [], uvs: [], colors: [], indices: [] },
      luma: { positions: [], normals: [], uvs: [], colors: [], indices: [] },
    };
    const glowPositions = [];

    for (const [k, id] of this.voxels) {
      const [x, y, z] = k.split(',').map(Number);
      const def = BLOCK_BY_ID[id];
      if (!def) continue;
      if (def.light) glowPositions.push(x, y, z);

      const buf = buffers[def.material] || buffers.matte;

      for (const face of FACES) {
        const [nx, ny, nz] = face.dir;
        if (this.isSolid(x + nx, y + ny, z + nz)) continue;

        const startIndex = buf.positions.length / 3;
        const { u0, v0, du, dv } = this.atlas.uvForCell(def.cell);
        const uvCoords = [[u0, v0], [u0 + du, v0], [u0 + du, v0 + dv], [u0, v0 + dv]];
        const tint = new THREE.Color(def.color);
        const shade = 0.75 + 0.25 * Math.abs(nx + ny * 1.3 + nz * 0.7);

        for (let i = 0; i < 4; i++) {
          const [cx, cy, cz] = face.corners[i];
          buf.positions.push(x + cx, y + cy, z + cz);
          buf.normals.push(nx, ny, nz);
          buf.uvs.push(uvCoords[i][0], uvCoords[i][1]);
          buf.colors.push(tint.r * shade, tint.g * shade, tint.b * shade);
        }
        buf.indices.push(startIndex, startIndex + 1, startIndex + 2, startIndex, startIndex + 2, startIndex + 3);
      }
    }

    this.groupMeshes = {};
    for (const [group, buf] of Object.entries(buffers)) {
      if (buf.positions.length === 0) continue;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(buf.positions, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(buf.normals, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uvs, 2));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(buf.colors, 3));
      geometry.setIndex(buf.indices);
      const mesh = new THREE.Mesh(geometry, this.materials[group]);
      mesh.receiveShadow = true;
      this.groupMeshes[group] = mesh;
      this.scene.add(mesh);
    }

    // Small point-light glow markers for Luma lanterns (kept sparse for perf).
    if (this.glowGroup) this.scene.remove(this.glowGroup);
    this.glowGroup = new THREE.Group();
    const maxLights = 24;
    for (let i = 0; i < Math.min(glowPositions.length / 3, maxLights); i++) {
      const light = new THREE.PointLight(0xfff2c0, 1.1, 9, 2);
      light.position.set(
        glowPositions[i * 3] + 0.5,
        glowPositions[i * 3 + 1] + 1.1,
        glowPositions[i * 3 + 2] + 0.5
      );
      this.glowGroup.add(light);
    }
    this.scene.add(this.glowGroup);

    this._dirty = false;
  }

  update() {
    if (this._dirty) this.rebuild();

    const now = performance.now();
    for (const [k, entry] of this.transientTimers) {
      if (now >= entry.expires) {
        const [x, y, z] = k.split(',').map(Number);
        this.set(x, y, z, entry.revertTo);
        this.transientTimers.delete(k);
      }
    }
  }

  addTransient(x, y, z, blockId, ttlMs, revertTo = 0) {
    this.set(x, y, z, blockId);
    this.transientTimers.set(key(x, y, z), { expires: performance.now() + ttlMs, revertTo });
  }

  // DDA voxel raycast for block picking (break/place), independent of the
  // merged render mesh so edits never require rebuilding a pick structure.
  raycast(origin, direction, maxDist = 7) {
    let x = Math.floor(origin.x), y = Math.floor(origin.y), z = Math.floor(origin.z);
    const stepX = Math.sign(direction.x) || 0;
    const stepY = Math.sign(direction.y) || 0;
    const stepZ = Math.sign(direction.z) || 0;

    const deltaX = direction.x !== 0 ? Math.abs(1 / direction.x) : Infinity;
    const deltaY = direction.y !== 0 ? Math.abs(1 / direction.y) : Infinity;
    const deltaZ = direction.z !== 0 ? Math.abs(1 / direction.z) : Infinity;

    let tMaxX = direction.x !== 0
      ? ((stepX > 0 ? x + 1 - origin.x : origin.x - x)) * deltaX : Infinity;
    let tMaxY = direction.y !== 0
      ? ((stepY > 0 ? y + 1 - origin.y : origin.y - y)) * deltaY : Infinity;
    let tMaxZ = direction.z !== 0
      ? ((stepZ > 0 ? z + 1 - origin.z : origin.z - z)) * deltaZ : Infinity;

    let lastNormal = [0, 0, 0];
    let dist = 0;

    while (dist < maxDist) {
      if (this.isSolid(x, y, z)) {
        return { hit: [x, y, z], normal: lastNormal, place: [x + lastNormal[0], y + lastNormal[1], z + lastNormal[2]] };
      }
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        x += stepX; dist = tMaxX; tMaxX += deltaX; lastNormal = [-stepX, 0, 0];
      } else if (tMaxY < tMaxZ) {
        y += stepY; dist = tMaxY; tMaxY += deltaY; lastNormal = [0, -stepY, 0];
      } else {
        z += stepZ; dist = tMaxZ; tMaxZ += deltaZ; lastNormal = [0, 0, -stepZ];
      }
    }
    return null;
  }
}
