import * as THREE from 'three'
import type { Vec2 } from '../types'

/** Simulation world size in "world pixels" (matches the engine bounds). */
export const WORLD_WIDTH = 1280
export const WORLD_HEIGHT = 720

/** 3D scene scale: 100 world pixels == 1 three.js unit. */
export const WORLD_SCALE = 0.01

/**
 * Maps a simulation point (x right, y down, origin top-left) onto the
 * gameplay plane in 3D (x right, y up, origin center).
 */
export function worldTo3D(point: Vec2, z = 0): THREE.Vector3 {
  return new THREE.Vector3(
    (point.x - WORLD_WIDTH * 0.5) * WORLD_SCALE,
    (WORLD_HEIGHT * 0.5 - point.y) * WORLD_SCALE,
    z,
  )
}

/** Converts a simulation-space radius (world pixels) into 3D units. */
export function worldRadiusTo3D(radiusPx: number): number {
  return radiusPx * WORLD_SCALE
}

/** Deterministic pseudo-random value in [0, 1) for a numeric seed. */
export function hashUnit(seed: number): number {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453123
  return value - Math.floor(value)
}
