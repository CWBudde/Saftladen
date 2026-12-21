import * as THREE from 'three'
import type { DecalEntity, ParticleEntity, Vec2 } from '../types'
import { hashUnit, worldRadiusTo3D, worldTo3D } from './mapping'
import { createSplatTexture } from './textures'

export type EffectsSystem = {
  updateParticles: (particles: ParticleEntity[]) => void
  updateDecals: (decals: DecalEntity[]) => void
  spawnBurst: (position: Vec2, color: string, elapsedMs: number) => void
  updateBursts: (elapsedMs: number) => void
  dispose: () => void
}

const MAX_PARTICLES = 512
const MAX_DECALS = 64
const BURST_COUNT = 12
const BURST_DURATION_MS = 380
const ENTITY_ID_PREFIX = 'entity_'

type Burst = {
  mesh: THREE.Mesh
  material: THREE.MeshBasicMaterial
  startMs: number
  active: boolean
  maxScale: number
}

function entitySeed(id: string): number {
  const parsed = Number.parseInt(id.slice(ENTITY_ID_PREFIX.length), 10)
  return Number.isFinite(parsed) ? parsed : 1
}

export function createEffects(scene: THREE.Scene): EffectsSystem {
  const dummy = new THREE.Object3D()
  const color = new THREE.Color()

  // Juice particles: instanced droplets, additive so they glow with bloom.
  const particleGeometry = new THREE.SphereGeometry(1, 8, 6)
  const particleMaterial = new THREE.MeshBasicMaterial({
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  })
  const particleMesh = new THREE.InstancedMesh(particleGeometry, particleMaterial, MAX_PARTICLES)
  particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  particleMesh.frustumCulled = false
  for (let index = 0; index < MAX_PARTICLES; index += 1) {
    particleMesh.setColorAt(index, color.setRGB(0, 0, 0))
    dummy.scale.setScalar(0)
    dummy.updateMatrix()
    particleMesh.setMatrixAt(index, dummy.matrix)
  }
  scene.add(particleMesh)

  // Juice splats on the wall behind the fruit.
  const splatTexture = createSplatTexture()
  const decalGeometry = new THREE.PlaneGeometry(1, 1)
  const decalMaterial = new THREE.MeshBasicMaterial({
    map: splatTexture ?? undefined,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  })
  const decalMesh = new THREE.InstancedMesh(decalGeometry, decalMaterial, MAX_DECALS)
  decalMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  decalMesh.frustumCulled = false
  for (let index = 0; index < MAX_DECALS; index += 1) {
    decalMesh.setColorAt(index, color.setRGB(0, 0, 0))
    dummy.scale.setScalar(0)
    dummy.updateMatrix()
    decalMesh.setMatrixAt(index, dummy.matrix)
  }
  scene.add(decalMesh)

  // Expanding shockwave rings for slice feedback.
  const burstGeometry = new THREE.RingGeometry(0.86, 1, 48)
  const bursts: Burst[] = []
  for (let index = 0; index < BURST_COUNT; index += 1) {
    const material = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    })
    const mesh = new THREE.Mesh(burstGeometry, material)
    mesh.visible = false
    mesh.renderOrder = 25
    scene.add(mesh)
    bursts.push({ mesh, material, startMs: 0, active: false, maxScale: 1.2 })
  }
  let burstCursor = 0

  const updateParticles = (particles: ParticleEntity[]) => {
    let count = 0
    for (const particle of particles) {
      if (count >= MAX_PARTICLES) {
        break
      }

      const seed = entitySeed(particle.id)
      const life = Math.max(0, Math.min(1, particle.ageMs / Math.max(1, particle.lifetimeMs)))
      const position = worldTo3D(particle.position, 0.12 + hashUnit(seed) * 0.42)

      dummy.position.copy(position)
      dummy.rotation.set(hashUnit(seed + 1) * 6.28, hashUnit(seed + 2) * 6.28, -particle.rotationRad)
      dummy.scale.setScalar(Math.max(0.004, worldRadiusTo3D(particle.radius) * (1 - life * 0.45)))
      dummy.updateMatrix()

      particleMesh.setMatrixAt(count, dummy.matrix)
      color.set(particle.color).multiplyScalar(0.35 + (1 - life) * 0.85)
      particleMesh.setColorAt(count, color)
      count += 1
    }

    particleMesh.count = count
    particleMesh.instanceMatrix.needsUpdate = true
    if (particleMesh.instanceColor) {
      particleMesh.instanceColor.needsUpdate = true
    }
  }

  const updateDecals = (decals: DecalEntity[]) => {
    let count = 0
    for (const decal of decals) {
      if (count >= MAX_DECALS) {
        break
      }

      const life = Math.max(0, Math.min(1, decal.ageMs / Math.max(1, decal.lifetimeMs)))
      const radius = worldRadiusTo3D(decal.radius + (decal.maxRadius - decal.radius) * life)
      const position = worldTo3D(decal.position, -0.08)

      dummy.position.copy(position)
      dummy.rotation.set(0, 0, -decal.rotationRad)
      dummy.scale.set(radius * 2.2, radius * 2.2, 1)
      dummy.updateMatrix()

      decalMesh.setMatrixAt(count, dummy.matrix)
      color.set(decal.color).multiplyScalar((1 - life) * 1.05)
      decalMesh.setColorAt(count, color)
      count += 1
    }

    decalMesh.count = count
    decalMesh.instanceMatrix.needsUpdate = true
    if (decalMesh.instanceColor) {
      decalMesh.instanceColor.needsUpdate = true
    }
  }

  const spawnBurst = (position: Vec2, burstColor: string, elapsedMs: number) => {
    const burst = bursts[burstCursor]
    burstCursor = (burstCursor + 1) % BURST_COUNT
    const point = worldTo3D(position, 0.34)
    burst.mesh.position.set(point.x, point.y, 0.34)
    burst.material.color.set(burstColor)
    burst.startMs = elapsedMs
    burst.active = true
    burst.mesh.visible = true
    burst.maxScale = 1.25
  }

  const updateBursts = (elapsedMs: number) => {
    for (const burst of bursts) {
      if (!burst.active) {
        continue
      }

      const progress = (elapsedMs - burst.startMs) / BURST_DURATION_MS
      if (progress >= 1) {
        burst.active = false
        burst.mesh.visible = false
        burst.material.opacity = 0
        continue
      }

      burst.mesh.scale.setScalar(0.15 + progress * burst.maxScale)
      burst.material.opacity = (1 - progress) * 0.75
    }
  }

  const dispose = () => {
    scene.remove(particleMesh)
    scene.remove(decalMesh)
    particleGeometry.dispose()
    particleMaterial.dispose()
    decalGeometry.dispose()
    decalMaterial.dispose()
    splatTexture?.dispose()
    bursts.forEach((burst) => {
      scene.remove(burst.mesh)
      burst.material.dispose()
    })
    burstGeometry.dispose()
  }

  return { updateParticles, updateDecals, spawnBurst, updateBursts, dispose }
}
