import * as THREE from 'three';

const GRAVITY = -22;
const JUMP_SPEED = 8.2;
const WALK_SPEED = 5.2;
const SPRINT_SPEED = 8.2;
const HALF_WIDTH = 0.32;
const HEIGHT = 1.7;
const EYE_HEIGHT = 1.58;
const VOID_Y = -25;

export class Player {
  constructor(camera, world, spawn) {
    this.camera = camera;
    this.world = world;
    this.position = spawn.clone();
    this.velocity = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.onGround = false;
    this.phasing = false;
    this.slippery = false;
    this.updraftBoost = 0;
    this.sprint = false;
  }

  resetFrameFlags() {
    this.phasing = false;
    this.slippery = false;
    this.updraftBoost = 0;
  }

  applyUpdraft(strength) {
    this.updraftBoost = Math.max(this.updraftBoost, strength);
  }

  setSlippery(v) {
    this.slippery = v;
  }

  setPhasing(v) {
    this.phasing = v;
  }

  respawn() {
    this.position.copy(this.world.spawnPoint);
    this.velocity.set(0, 0, 0);
  }

  #collides(pos) {
    const minX = Math.floor(pos.x - HALF_WIDTH);
    const maxX = Math.floor(pos.x + HALF_WIDTH);
    const minZ = Math.floor(pos.z - HALF_WIDTH);
    const maxZ = Math.floor(pos.z + HALF_WIDTH);
    const minY = Math.floor(pos.y);
    const maxY = Math.floor(pos.y + HEIGHT);
    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        for (let z = minZ; z <= maxZ; z++) {
          if (this.world.isSolid(x, y, z)) return true;
        }
      }
    }
    return false;
  }

  update(dt, input) {
    // Must match camera.rotateY(yaw)'s actual rotation direction, or moving
    // and looking disagree the moment you turn off dead-ahead/dead-behind.
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const move = new THREE.Vector3();
    if (input.forward) move.add(forward);
    if (input.back) move.sub(forward);
    if (input.right) move.add(right);
    if (input.left) move.sub(right);
    if (move.lengthSq() > 0) move.normalize();

    const speed = this.sprint ? SPRINT_SPEED : WALK_SPEED;
    const targetVX = move.x * speed;
    const targetVZ = move.z * speed;
    if (this.slippery) {
      // Icy Rime Circuit zones keep some momentum instead of snapping.
      const accel = 5;
      this.velocity.x += (targetVX - this.velocity.x) * Math.min(1, accel * dt);
      this.velocity.z += (targetVZ - this.velocity.z) * Math.min(1, accel * dt);
    } else {
      // Direction locks to the camera instantly - no drifting/curving while turning.
      this.velocity.x = targetVX;
      this.velocity.z = targetVZ;
    }

    this.velocity.y += GRAVITY * dt;
    if (this.updraftBoost > 0) {
      this.velocity.y = Math.max(this.velocity.y, this.updraftBoost * (JUMP_SPEED * 0.55));
    }
    if (input.jump && this.onGround) {
      this.velocity.y = JUMP_SPEED;
      this.onGround = false;
    }

    const ignoreCollision = this.phasing;

    // Resolve per-axis so sliding along walls/floors works.
    const step = (axis) => {
      const delta = new THREE.Vector3();
      delta[axis] = this.velocity[axis] * dt;
      const next = this.position.clone().add(delta);
      if (!ignoreCollision && this.#collides(next)) {
        if (axis === 'y') {
          if (this.velocity.y < 0) this.onGround = true;
          this.velocity.y = 0;
        } else {
          this.velocity[axis] = 0;
        }
        return;
      }
      this.position.copy(next);
      if (axis === 'y') this.onGround = false;
    };

    this.onGround = false;
    step('x');
    step('z');
    step('y');

    if (this.position.y < VOID_Y) {
      this.respawn();
    }

    this.camera.position.set(this.position.x, this.position.y + EYE_HEIGHT, this.position.z);
    this.camera.rotation.set(0, 0, 0);
    this.camera.rotateY(this.yaw);
    this.camera.rotateX(this.pitch);
  }
}
