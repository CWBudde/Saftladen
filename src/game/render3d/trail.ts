import * as THREE from 'three'
import type { Vec2 } from '../types'
import { WORLD_HEIGHT, WORLD_SCALE, WORLD_WIDTH } from './mapping'
import { createGlowTexture } from './textures'

export type TrailSnapshot = {
  pointerId: number
  worldPoints: Vec2[]
  isSliceActive: boolean
}

export type TrailRenderer = {
  update: (trails: TrailSnapshot[], elapsedMs: number) => void
  dispose: () => void
}

const MAX_POINTS = 40
const TRAIL_Z = 0.42
const FADE_MS = 180

type Ribbon = {
  mesh: THREE.Mesh
  geometry: THREE.BufferGeometry
  positions: Float32Array
  colors: Float32Array
  widthScale: number
  colorScale: number
  baseColor: THREE.Color
}

type TrailEntry = {
  pointerId: number
  core: Ribbon
  glow: Ribbon
  spark: THREE.Sprite | null
  points: Vec2[]
  lastSeenMs: number
  intensity: number
}

function createRibbon(widthScale: number, colorScale: number, baseColor: THREE.Color): Ribbon {
  const positions = new Float32Array(MAX_POINTS * 2 * 3)
  const colors = new Float32Array(MAX_POINTS * 2 * 3)
  const indices: number[] = []
  for (let index = 0; index < MAX_POINTS - 1; index += 1) {
    const a = index * 2
    const b = a + 1
    const c = a + 2
    const d = a + 3
    indices.push(a, b, c, b, d, c)
  }

  const geometry = new THREE.BufferGeometry()
  const positionAttribute = new THREE.BufferAttribute(positions, 3)
  positionAttribute.setUsage(THREE.DynamicDrawUsage)
  const colorAttribute = new THREE.BufferAttribute(colors, 3)
  colorAttribute.setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('position', positionAttribute)
  geometry.setAttribute('color', colorAttribute)
  geometry.setIndex(indices)
  geometry.setDrawRange(0, 0)

  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  })

  const mesh = new THREE.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 30

  return { mesh, geometry, positions, colors, widthScale, colorScale, baseColor }
}

function updateRibbon(ribbon: Ribbon, points: Vec2[], alpha: number): void {
  const count = Math.min(points.length, MAX_POINTS)
  if (count < 2) {
    ribbon.geometry.setDrawRange(0, 0)
    return
  }

  const { positions, colors, widthScale, colorScale, baseColor } = ribbon
  const lastSourceIndex = points.length - 1

  for (let index = 0; index < count; index += 1) {
    const t = index / (count - 1)
    const sourceIndex = t * lastSourceIndex
    const lowIndex = Math.floor(sourceIndex)
    const highIndex = Math.min(lastSourceIndex, lowIndex + 1)
    const fraction = sourceIndex - lowIndex
    const low = points[lowIndex]
    const high = points[highIndex]

    const worldX = low.x + (high.x - low.x) * fraction
    const worldY = low.y + (high.y - low.y) * fraction
    const x = (worldX - WORLD_WIDTH * 0.5) * WORLD_SCALE
    const y = (WORLD_HEIGHT * 0.5 - worldY) * WORLD_SCALE

    const before = points[Math.max(0, lowIndex - 1)]
    const after = points[Math.min(lastSourceIndex, highIndex + 1)]
    const directionX = (after.x - before.x) * WORLD_SCALE
    const directionY = -(after.y - before.y) * WORLD_SCALE
    const directionLength = Math.hypot(directionX, directionY) || 1
    const perpendicularX = -directionY / directionLength
    const perpendicularY = directionX / directionLength

    // Taper: thin tail, wide head. The head is the most recent point.
    const halfWidth = (0.018 + 0.078 * t) * widthScale
    const offset = index * 6
    positions[offset] = x + perpendicularX * halfWidth
    positions[offset + 1] = y + perpendicularY * halfWidth
    positions[offset + 2] = TRAIL_Z
    positions[offset + 3] = x - perpendicularX * halfWidth
    positions[offset + 4] = y - perpendicularY * halfWidth
    positions[offset + 5] = TRAIL_Z

    const brightness = Math.pow(t, 1.7) * alpha * colorScale
    colors[offset] = baseColor.r * brightness
    colors[offset + 1] = baseColor.g * brightness
    colors[offset + 2] = baseColor.b * brightness
    colors[offset + 3] = baseColor.r * brightness
    colors[offset + 4] = baseColor.g * brightness
    colors[offset + 5] = baseColor.b * brightness
  }

  ribbon.geometry.setDrawRange(0, (count - 1) * 6)
  const positionAttribute = ribbon.geometry.getAttribute('position') as THREE.BufferAttribute
  const colorAttribute = ribbon.geometry.getAttribute('color') as THREE.BufferAttribute
  positionAttribute.needsUpdate = true
  colorAttribute.needsUpdate = true
}

function disposeRibbon(ribbon: Ribbon): void {
  ribbon.geometry.dispose()
  const material = ribbon.mesh.material
  if (Array.isArray(material)) {
    material.forEach((entry) => entry.dispose())
  } else {
    material.dispose()
  }
}

export function createTrailRenderer(scene: THREE.Scene): TrailRenderer {
  const entries = new Map<number, TrailEntry>()
  const coreColor = new THREE.Color(0xfff4d6)
  const glowColor = new THREE.Color(0xffb35c)

  const createEntry = (pointerId: number): TrailEntry => {
    const core = createRibbon(1, 1, coreColor)
    const glow = createRibbon(2.6, 0.42, glowColor)
    scene.add(core.mesh)
    scene.add(glow.mesh)

    let spark: THREE.Sprite | null = null
    const glowTexture = createGlowTexture()
    if (glowTexture) {
      const material = new THREE.SpriteMaterial({
        map: glowTexture,
        color: 0xffe6b0,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
      })
      spark = new THREE.Sprite(material)
      spark.scale.setScalar(0.5)
      spark.renderOrder = 31
      scene.add(spark)
    }

    return { pointerId, core, glow, spark, points: [], lastSeenMs: 0, intensity: 1 }
  }

  const removeEntry = (pointerId: number, entry: TrailEntry) => {
    scene.remove(entry.core.mesh)
    scene.remove(entry.glow.mesh)
    if (entry.spark) {
      scene.remove(entry.spark)
      entry.spark.material.dispose()
    }
    disposeRibbon(entry.core)
    disposeRibbon(entry.glow)
    entries.delete(pointerId)
  }

  const update = (trails: TrailSnapshot[], elapsedMs: number) => {
    trails.forEach((trail) => {
      let entry = entries.get(trail.pointerId)
      if (!entry) {
        entry = createEntry(trail.pointerId)
        entries.set(trail.pointerId, entry)
      }

      entry.points = trail.worldPoints
      entry.lastSeenMs = elapsedMs
      entry.intensity = trail.isSliceActive ? 1 : 0.55
    })

    entries.forEach((entry, pointerId) => {
      const ageMs = elapsedMs - entry.lastSeenMs
      const alpha = Math.max(0, Math.min(1, 1 - ageMs / FADE_MS)) * entry.intensity
      if (alpha <= 0.001) {
        removeEntry(pointerId, entry)
        return
      }

      updateRibbon(entry.core, entry.points, alpha)
      updateRibbon(entry.glow, entry.points, alpha * 0.7)

      if (entry.spark) {
        const head = entry.points[entry.points.length - 1]
        if (head) {
          entry.spark.position.set(
            (head.x - WORLD_WIDTH * 0.5) * WORLD_SCALE,
            (WORLD_HEIGHT * 0.5 - head.y) * WORLD_SCALE,
            TRAIL_Z + 0.05,
          )
        }
        const pulse = 0.9 + Math.sin(elapsedMs * 0.02) * 0.15
        entry.spark.material.opacity = alpha * pulse
        entry.spark.scale.setScalar((0.32 + entry.intensity * 0.24) * pulse)
      }
    })
  }

  const dispose = () => {
    entries.forEach((entry, pointerId) => removeEntry(pointerId, entry))
  }

  return { update, dispose }
}
