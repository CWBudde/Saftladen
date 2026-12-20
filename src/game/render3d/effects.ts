import * as THREE from 'three'
import type { DecalEntity, ParticleEntity } from '../types'
import { hashUnit, worldRadiusTo3D, worldTo3D } from './mapping'

export type EffectsSystem = {
  updateParticles: (particles: ParticleEntity[]) => void
  updateDecals: (decals: DecalEntity[]) => void
  dispose: () => void
}

const MAX_PARTICLES = 512
const MAX_DECALS = 64
const ENTITY_ID_PREFIX = 'entity_'

function entitySeed(id: string): number {
  const parsed = Number.parseInt(id.slice(ENTITY_ID_PREFIX.length), 10)
  return Number.isFinite(parsed) ? parsed : 1
}

export function createEffects(scene: THREE.Scene): EffectsSystem {
  const dummy = new THREE.Object3D()
  const color = new THREE.Color()

  // Juice particles: instanced low-poly blobs, additive so they glow.
  const particleGeometry = new THREE.IcosahedronGeometry(1, 0)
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
  const decalGeometry = new THREE.CircleGeometry(1, 24)
  const decalMaterial = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0.42,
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
      dummy.scale.set(radius, radius * 0.74, 1)
      dummy.updateMatrix()

      decalMesh.setMatrixAt(count, dummy.matrix)
      color.set(decal.color).multiplyScalar((1 - life) * 0.55)
      decalMesh.setColorAt(count, color)
      count += 1
    }

    decalMesh.count = count
    decalMesh.instanceMatrix.needsUpdate = true
    if (decalMesh.instanceColor) {
      decalMesh.instanceColor.needsUpdate = true
    }
  }

  const dispose = () => {
    scene.remove(particleMesh)
    scene.remove(decalMesh)
    particleGeometry.dispose()
    particleMaterial.dispose()
    decalGeometry.dispose()
    decalMaterial.dispose()
  }

  return { updateParticles, updateDecals, dispose }
}
