import * as THREE from 'three'
import type { FruitType, PowerUpType } from '../types'
import { createFruitTexture, createGlowTexture } from './textures'

/** Radius (in 3D units) the fruit templates are modeled around. */
export const FRUIT_MODEL_RADIUS = 0.35

const FRUIT_FALLBACK_COLORS: Record<FruitType, number> = {
  apple: 0xd92b2b,
  orange: 0xf97316,
  watermelon: 0x1f9d4d,
  pineapple: 0xe0a90e,
  banana: 0xf2c81b,
  starfruit: 0xf2a51b,
}

const FLESH_COLORS: Record<FruitType, number> = {
  apple: 0xfff3e0,
  orange: 0xffb066,
  watermelon: 0xfb7185,
  pineapple: 0xfde68a,
  banana: 0xfef9c3,
  starfruit: 0xfef08a,
}

const materialCache = new Map<string, THREE.Material>()

function getCachedMaterial<T extends THREE.Material>(key: string, factory: () => T): T {
  const existing = materialCache.get(key)
  if (existing) {
    return existing as T
  }

  const created = factory()
  materialCache.set(key, created)
  return created
}

function getFruitMaterial(type: FruitType): THREE.MeshPhysicalMaterial {
  return getCachedMaterial(`fruit-${type}`, () => {
    const map = createFruitTexture(type)
    return new THREE.MeshPhysicalMaterial({
      map,
      color: map ? 0xffffff : FRUIT_FALLBACK_COLORS[type],
      roughness: 0.38,
      metalness: 0.02,
      clearcoat: 0.6,
      clearcoatRoughness: 0.28,
      sheen: 0.25,
      sheenColor: new THREE.Color(0xffd9c0),
      sheenRoughness: 0.7,
    })
  })
}

function getStemMaterial(): THREE.MeshStandardMaterial {
  return getCachedMaterial('stem', () => new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.85 }))
}

function getLeafMaterial(): THREE.MeshStandardMaterial {
  return getCachedMaterial('leaf', () => new THREE.MeshStandardMaterial({ color: 0x3f9b3f, roughness: 0.7 }))
}

function getBombMaterial(): THREE.MeshStandardMaterial {
  return getCachedMaterial('bomb-body', () => new THREE.MeshStandardMaterial({ color: 0x1b1b22, roughness: 0.22, metalness: 0.7 }))
}

function getBombCapMaterial(): THREE.MeshStandardMaterial {
  return getCachedMaterial('bomb-cap', () => new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.35, metalness: 0.85 }))
}

function getFuseMaterial(): THREE.MeshStandardMaterial {
  return getCachedMaterial('bomb-fuse', () => new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.9 }))
}

function getSparkMaterial(): THREE.MeshStandardMaterial {
  return getCachedMaterial(
    'bomb-spark',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xffb347,
        emissive: 0xff6b1a,
        emissiveIntensity: 2.4,
        roughness: 0.4,
      }),
  )
}

export function createFleshMaterial(type: FruitType): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: FLESH_COLORS[type], roughness: 0.62, metalness: 0 })
}

function markShadows(root: THREE.Object3D): void {
  root.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true
    }
  })
}

function buildApple(): THREE.Group {
  const group = new THREE.Group()

  // Lathe profile gives the apple its characteristic top and bottom dimples.
  const profile = [
    [0, -0.33],
    [0.1, -0.32],
    [0.21, -0.27],
    [0.29, -0.18],
    [0.34, -0.05],
    [0.335, 0.08],
    [0.29, 0.2],
    [0.2, 0.27],
    [0.1, 0.31],
    [0.035, 0.295],
    [0, 0.26],
  ].map(([radius, height]) => new THREE.Vector2(radius, height))
  const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 32), getFruitMaterial('apple'))
  group.add(body)

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.16, 8), getStemMaterial())
  stem.position.set(0.01, 0.33, 0)
  stem.rotation.z = 0.22
  group.add(stem)

  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), getLeafMaterial())
  leaf.scale.set(1.6, 0.18, 0.8)
  leaf.position.set(0.08, 0.39, 0.02)
  leaf.rotation.set(0.2, 0.3, -0.5)
  group.add(leaf)
  return group
}

function buildOrange(): THREE.Group {
  const group = new THREE.Group()
  const body = new THREE.Mesh(new THREE.SphereGeometry(FRUIT_MODEL_RADIUS, 30, 24), getFruitMaterial('orange'))
  body.scale.set(1, 0.96, 1)
  group.add(body)

  // Navel dimple opposite the stem.
  const navel = new THREE.Mesh(
    new THREE.SphereGeometry(0.035, 10, 8),
    getCachedMaterial('orange-navel', () => new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.9 })),
  )
  navel.position.set(0, -0.33, 0)
  navel.scale.set(1, 0.5, 1)
  group.add(navel)

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.06, 8), getStemMaterial())
  stem.position.set(0, 0.35, 0)
  group.add(stem)

  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), getLeafMaterial())
  leaf.scale.set(1.5, 0.2, 0.7)
  leaf.position.set(0.09, 0.38, 0)
  leaf.rotation.z = -0.45
  group.add(leaf)
  return group
}

function buildWatermelon(): THREE.Group {
  const group = new THREE.Group()
  const body = new THREE.Mesh(new THREE.SphereGeometry(FRUIT_MODEL_RADIUS, 32, 24), getFruitMaterial('watermelon'))
  body.scale.set(1.05, 0.9, 0.98)
  group.add(body)

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.08, 8), getStemMaterial())
  stem.position.set(0, 0.35, 0)
  stem.rotation.z = 0.1
  group.add(stem)
  return group
}

function buildPineapple(): THREE.Group {
  const group = new THREE.Group()
  const profile = [
    [0, -0.36],
    [0.08, -0.34],
    [0.17, -0.28],
    [0.24, -0.16],
    [0.26, -0.02],
    [0.24, 0.12],
    [0.18, 0.24],
    [0.1, 0.31],
    [0.03, 0.34],
    [0, 0.35],
  ].map(([radius, height]) => new THREE.Vector2(radius, height))
  const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 28), getFruitMaterial('pineapple'))
  group.add(body)

  const up = new THREE.Vector3(0, 1, 0)
  for (let index = 0; index < 7; index += 1) {
    const angle = (index / 7) * Math.PI * 2
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.26, 6), getLeafMaterial())
    const direction = new THREE.Vector3(Math.cos(angle) * 0.55, 1, Math.sin(angle) * 0.55).normalize()
    leaf.quaternion.setFromUnitVectors(up, direction)
    leaf.position.set(Math.cos(angle) * 0.07, 0.36, Math.sin(angle) * 0.07)
    group.add(leaf)
  }
  return group
}

function buildBanana(): THREE.Group {
  const group = new THREE.Group()
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.36, -0.04, 0),
    new THREE.Vector3(-0.2, 0.14, 0.02),
    new THREE.Vector3(0, 0.19, 0),
    new THREE.Vector3(0.2, 0.14, -0.02),
    new THREE.Vector3(0.36, -0.04, 0),
  ])
  const body = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.088, 12, false), getFruitMaterial('banana'))
  group.add(body)

  const tipMaterial = getStemMaterial()
  const startTip = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), tipMaterial)
  startTip.position.copy(curve.getPointAt(0))
  group.add(startTip)
  const endTip = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), tipMaterial)
  endTip.position.copy(curve.getPointAt(1))
  group.add(endTip)
  return group
}

function buildStarfruit(): THREE.Group {
  const group = new THREE.Group()
  const shape = new THREE.Shape()
  const spikes = 5
  for (let index = 0; index < spikes * 2; index += 1) {
    const angle = (index / (spikes * 2)) * Math.PI * 2
    const radius = index % 2 === 0 ? 0.32 : 0.14
    const x = Math.cos(angle) * radius
    const y = Math.sin(angle) * radius
    if (index === 0) {
      shape.moveTo(x, y)
    } else {
      shape.lineTo(x, y)
    }
  }
  shape.closePath()

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelSize: 0.03,
    bevelThickness: 0.03,
    bevelSegments: 2,
    steps: 1,
  })
  geometry.center()

  const body = new THREE.Mesh(geometry, getFruitMaterial('starfruit'))
  group.add(body)
  return group
}

const fruitTemplateCache = new Map<FruitType, THREE.Group>()

function buildFruitTemplate(type: FruitType): THREE.Group {
  switch (type) {
    case 'apple':
      return buildApple()
    case 'orange':
      return buildOrange()
    case 'watermelon':
      return buildWatermelon()
    case 'pineapple':
      return buildPineapple()
    case 'banana':
      return buildBanana()
    case 'starfruit':
      return buildStarfruit()
  }
}

export function createFruitModel(type: FruitType): THREE.Group {
  let template = fruitTemplateCache.get(type)
  if (!template) {
    template = buildFruitTemplate(type)
    markShadows(template)
    fruitTemplateCache.set(type, template)
  }

  return template.clone(true)
}

let bombTemplate: THREE.Group | null = null

function buildBombTemplate(): THREE.Group {
  const group = new THREE.Group()
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.33, 28, 22), getBombMaterial())
  group.add(body)

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.07, 12), getBombCapMaterial())
  cap.position.y = 0.32
  group.add(cap)

  const fuseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.34, 0),
    new THREE.Vector3(0.05, 0.44, 0.03),
    new THREE.Vector3(0.13, 0.5, 0.01),
  ])
  const fuse = new THREE.Mesh(new THREE.TubeGeometry(fuseCurve, 12, 0.016, 6, false), getFuseMaterial())
  group.add(fuse)

  const spark = new THREE.Mesh(new THREE.IcosahedronGeometry(0.055, 0), getSparkMaterial())
  spark.position.copy(fuseCurve.getPointAt(1))
  group.add(spark)

  const glowTexture = createGlowTexture()
  if (glowTexture) {
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture,
        color: 0xff8a3d,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    glow.position.copy(spark.position)
    glow.scale.setScalar(0.62)
    group.add(glow)
  }

  return group
}

export function createBombModel(): THREE.Group {
  if (!bombTemplate) {
    bombTemplate = buildBombTemplate()
    markShadows(bombTemplate)
  }

  return bombTemplate.clone(true)
}

const powerUpTemplateCache = new Map<PowerUpType, THREE.Group>()

function addHalo(group: THREE.Group, color: number, scale: number): void {
  const glowTexture = createGlowTexture()
  if (!glowTexture) {
    return
  }

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture,
      color,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.85,
    }),
  )
  halo.scale.setScalar(scale)
  group.add(halo)
}

function buildPowerUpTemplate(type: PowerUpType): THREE.Group {
  const group = new THREE.Group()

  if (type === 'freeze') {
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.3, 0),
      new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.1,
        roughness: 0.15,
        metalness: 0.35,
        transparent: true,
        opacity: 0.92,
      }),
    )
    group.add(crystal)
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe }),
    )
    group.add(core)
    addHalo(group, 0x38bdf8, 1.2)
  } else if (type === 'frenzy') {
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.5, 5),
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xff4d00,
        emissiveIntensity: 1.5,
        roughness: 0.35,
      }),
    )
    group.add(flame)
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    )
    core.position.y = -0.06
    group.add(core)
    addHalo(group, 0xfb923c, 1.25)
  } else {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.07, 12, 28),
      new THREE.MeshStandardMaterial({
        color: 0xa78bfa,
        emissive: 0x7c3aed,
        emissiveIntensity: 1.2,
        roughness: 0.25,
        metalness: 0.3,
      }),
    )
    group.add(ring)
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.13, 0),
      new THREE.MeshBasicMaterial({ color: 0xede9fe }),
    )
    group.add(core)
    addHalo(group, 0xa78bfa, 1.2)
  }

  return group
}

export function createPowerUpModel(type: PowerUpType): THREE.Group {
  let template = powerUpTemplateCache.get(type)
  if (!template) {
    template = buildPowerUpTemplate(type)
    markShadows(template)
    powerUpTemplateCache.set(type, template)
  }

  return template.clone(true)
}
