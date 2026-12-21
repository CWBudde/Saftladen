import * as THREE from 'three'
import type { FruitType, PowerUpType } from '../types'
import {
  createFleshTexture,
  createFruitBumpTexture,
  createFruitTexture,
  createGlowTexture,
} from './textures'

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

/** How strongly each fruit's bump map dents the surface. */
const BUMP_SCALES: Record<FruitType, number> = {
  apple: 0.035,
  orange: 0.06,
  watermelon: 0.045,
  pineapple: 0.08,
  banana: 0.05,
  starfruit: 0.045,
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
    const bumpMap = createFruitBumpTexture(type)
    return new THREE.MeshPhysicalMaterial({
      map,
      color: map ? 0xffffff : FRUIT_FALLBACK_COLORS[type],
      bumpMap,
      bumpScale: BUMP_SCALES[type],
      roughness: 0.38,
      metalness: 0.02,
      clearcoat: 0.7,
      clearcoatRoughness: 0.22,
      sheen: 0.3,
      sheenColor: new THREE.Color(0xffd9c0),
      sheenRoughness: 0.65,
    })
  })
}

function getStemMaterial(): THREE.MeshStandardMaterial {
  return getCachedMaterial('stem', () => new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.85 }))
}

function getLeafMaterial(): THREE.MeshStandardMaterial {
  return getCachedMaterial(
    'leaf',
    () => new THREE.MeshStandardMaterial({ color: 0x3f9b3f, roughness: 0.62, side: THREE.DoubleSide }),
  )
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

export function createFleshMaterial(type: FruitType): THREE.MeshPhysicalMaterial {
  const map = createFleshTexture(type)
  return new THREE.MeshPhysicalMaterial({
    map,
    color: map ? 0xffffff : FLESH_COLORS[type],
    roughness: 0.42,
    metalness: 0,
    clearcoat: 0.5,
    clearcoatRoughness: 0.35,
    sheen: 0.4,
    sheenColor: new THREE.Color(0xfff1e0),
    sheenRoughness: 0.6,
  })
}

function markShadows(root: THREE.Object3D): void {
  root.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true
    }
  })
}

// ---- shared building blocks ----------------------------------------------------

/**
 * A curved leaf blade: a ribbon with a raised midrib, growing along +Y and bending
 * towards +X. Cheap enough to clone for apple leaves and pineapple crowns alike.
 */
function createLeafGeometry(length: number, width: number, droop: number): THREE.BufferGeometry {
  const segments = 10
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  for (let index = 0; index <= segments; index += 1) {
    const t = index / segments
    const y = length * t
    const x = droop * t * t
    const half = width * Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 0.75 * (1 - 0.2 * t)
    const fold = half * 0.5
    positions.push(x, y, -half, x + fold, y, 0, x, y, half)
    uvs.push(0, t, 0.5, t, 1, t)
  }

  for (let index = 0; index < segments; index += 1) {
    const a = index * 3
    const b = (index + 1) * 3
    indices.push(a, b, a + 1, b, b + 1, a + 1, a + 1, b + 1, a + 2, b + 1, b + 2, a + 2)
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function createStemGeometry(height: number, radius: number, bend: number): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(bend * 0.25, height * 0.55, 0),
    new THREE.Vector3(bend, height, 0),
  ])
  return new THREE.TubeGeometry(curve, 8, radius, 6, false)
}

/** Nudges vertices in and out with a smooth wave so the fruit isn't a perfect primitive. */
function wobble(geometry: THREE.BufferGeometry, amplitude: number, seed = 0): void {
  const position = geometry.attributes.position
  const vertex = new THREE.Vector3()
  for (let index = 0; index < position.count; index += 1) {
    vertex.fromBufferAttribute(position, index)
    const wave =
      Math.sin(vertex.x * 9 + seed) * Math.sin(vertex.y * 7 + seed * 2) * Math.sin(vertex.z * 8 + seed * 3)
    const scale = 1 + amplitude * wave
    position.setXYZ(index, vertex.x * scale, vertex.y * scale, vertex.z * scale)
  }
  geometry.computeVertexNormals()
}

// ---- the fruits ----------------------------------------------------------------

function buildApple(): THREE.Group {
  const group = new THREE.Group()

  // Lathe profile with the characteristic dimple at each pole.
  const profile = [
    [0, -0.35],
    [0.08, -0.34],
    [0.17, -0.31],
    [0.25, -0.25],
    [0.3, -0.16],
    [0.335, -0.05],
    [0.345, 0.07],
    [0.325, 0.18],
    [0.27, 0.27],
    [0.17, 0.32],
    [0.07, 0.33],
    [0.02, 0.31],
    [0, 0.28],
  ].map(([radius, height]) => new THREE.Vector2(radius, height))
  const geometry = new THREE.LatheGeometry(profile, 48)

  // Five soft lobes around the waist, like a real apple.
  const position = geometry.attributes.position
  const vertex = new THREE.Vector3()
  for (let index = 0; index < position.count; index += 1) {
    vertex.fromBufferAttribute(position, index)
    const angle = Math.atan2(vertex.z, vertex.x)
    const waist = 1 - Math.min(1, Math.abs(vertex.y) / 0.36) * 0.35
    const lobe = 1 + 0.03 * Math.cos(angle * 5 + 0.6) * waist
    position.setX(index, vertex.x * lobe)
    position.setZ(index, vertex.z * lobe)
  }
  geometry.computeVertexNormals()
  group.add(new THREE.Mesh(geometry, getFruitMaterial('apple')))

  const stem = new THREE.Mesh(createStemGeometry(0.16, 0.014, 0.05), getStemMaterial())
  stem.position.set(0, 0.29, 0)
  group.add(stem)

  const leaf = new THREE.Mesh(createLeafGeometry(0.17, 0.07, -0.06), getLeafMaterial())
  leaf.position.set(0.015, 0.35, 0)
  leaf.rotation.set(0.2, 0.6, -0.45)
  group.add(leaf)
  return group
}

function buildOrange(): THREE.Group {
  const group = new THREE.Group()
  const geometry = new THREE.SphereGeometry(FRUIT_MODEL_RADIUS, 48, 36)
  wobble(geometry, 0.012, 1.7)
  const body = new THREE.Mesh(geometry, getFruitMaterial('orange'))
  body.scale.set(1, 0.95, 1)
  group.add(body)

  const navel = new THREE.Mesh(
    new THREE.SphereGeometry(0.04, 12, 8),
    getCachedMaterial('orange-navel', () => new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.9 })),
  )
  navel.position.set(0, -0.33, 0)
  navel.scale.set(1, 0.45, 1)
  group.add(navel)

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.019, 0.05, 8), getStemMaterial())
  stem.position.set(0, 0.35, 0)
  group.add(stem)

  const leaf = new THREE.Mesh(createLeafGeometry(0.16, 0.06, -0.05), getLeafMaterial())
  leaf.position.set(0.02, 0.38, 0)
  leaf.rotation.set(0, 0.4, -0.5)
  group.add(leaf)
  return group
}

function buildWatermelon(): THREE.Group {
  const group = new THREE.Group()
  const geometry = new THREE.SphereGeometry(FRUIT_MODEL_RADIUS, 48, 36)
  wobble(geometry, 0.014, 3.1)
  const body = new THREE.Mesh(geometry, getFruitMaterial('watermelon'))
  body.scale.set(1.12, 0.92, 1.04)
  group.add(body)

  const stem = new THREE.Mesh(createStemGeometry(0.09, 0.02, 0.02), getStemMaterial())
  stem.position.set(0, 0.31, 0)
  group.add(stem)
  return group
}

function buildPineapple(): THREE.Group {
  const group = new THREE.Group()
  const profile = [
    [0, -0.32],
    [0.1, -0.31],
    [0.19, -0.25],
    [0.25, -0.14],
    [0.27, 0],
    [0.25, 0.14],
    [0.2, 0.24],
    [0.12, 0.3],
    [0.05, 0.32],
    [0, 0.32],
  ].map(([radius, height]) => new THREE.Vector2(radius, height))
  group.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 40), getFruitMaterial('pineapple')))

  // Crown: an outer ring of drooping blades and an inner ring of upright ones.
  const crown = (count: number, radius: number, tilt: number, length: number, width: number, phase: number): void => {
    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2 + phase
      const leaf = new THREE.Mesh(
        createLeafGeometry(length * (0.85 + ((index * 7) % 5) * 0.06), width, 0.12),
        getLeafMaterial(),
      )
      leaf.position.set(Math.cos(angle) * radius, 0.3, Math.sin(angle) * radius)
      leaf.rotation.y = -angle + Math.PI / 2
      leaf.rotation.z = -tilt
      group.add(leaf)
    }
  }
  crown(11, 0.06, 0.62, 0.3, 0.05, 0)
  crown(8, 0.03, 0.22, 0.25, 0.045, 0.4)
  crown(5, 0.015, 0.05, 0.2, 0.04, 0.8)
  return group
}

function buildBananaGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, -0.03, 0),
    new THREE.Vector3(-0.2, 0.12, 0.02),
    new THREE.Vector3(0, 0.17, 0),
    new THREE.Vector3(0.2, 0.12, -0.02),
    new THREE.Vector3(0.34, -0.03, 0),
  ])
  const segments = 48
  const radial = 20
  const frames = curve.computeFrenetFrames(segments, false)
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const offset = new THREE.Vector3()

  for (let index = 0; index <= segments; index += 1) {
    const t = index / segments
    const point = curve.getPointAt(t)
    const normal = frames.normals[index]
    const binormal = frames.binormals[index]
    const taper = Math.sin(Math.PI * t) ** 0.5
    const radius = 0.018 + 0.082 * taper
    for (let around = 0; around <= radial; around += 1) {
      const angle = (around / radial) * Math.PI * 2
      const ridge = 1 + 0.09 * Math.cos(5 * angle + 0.4)
      offset
        .set(0, 0, 0)
        .addScaledVector(normal, Math.cos(angle) * radius * ridge)
        .addScaledVector(binormal, Math.sin(angle) * radius * ridge)
      positions.push(point.x + offset.x, point.y + offset.y, point.z + offset.z)
      uvs.push(around / radial, t)
    }
  }

  for (let index = 0; index < segments; index += 1) {
    for (let around = 0; around < radial; around += 1) {
      const a = index * (radial + 1) + around
      const b = a + radial + 1
      indices.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function buildBanana(): THREE.Group {
  const group = new THREE.Group()
  group.add(new THREE.Mesh(buildBananaGeometry(), getFruitMaterial('banana')))

  const tipMaterial = getCachedMaterial(
    'banana-tip',
    () => new THREE.MeshStandardMaterial({ color: 0x4a3218, roughness: 0.8 }),
  )
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, -0.03, 0),
    new THREE.Vector3(-0.2, 0.12, 0.02),
    new THREE.Vector3(0, 0.17, 0),
    new THREE.Vector3(0.2, 0.12, -0.02),
    new THREE.Vector3(0.34, -0.03, 0),
  ])
  const up = new THREE.Vector3(0, 1, 0)

  // A dark dry tip at the far end.
  const endTip = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.06, 10), tipMaterial)
  endTip.position.copy(curve.getPointAt(1)).addScaledVector(curve.getTangentAt(1), 0.02)
  endTip.quaternion.setFromUnitVectors(up, curve.getTangentAt(1))
  group.add(endTip)

  // The cut stalk at the near end.
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.07, 8), getStemMaterial())
  stem.position.copy(curve.getPointAt(0)).addScaledVector(curve.getTangentAt(0), -0.025)
  stem.quaternion.setFromUnitVectors(up, curve.getTangentAt(0))
  group.add(stem)
  return group
}

function buildStarfruitGeometry(): THREE.BufferGeometry {
  const segmentsV = 36
  const segmentsU = 72
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  for (let iv = 0; iv <= segmentsV; iv += 1) {
    const v = iv / segmentsV
    const y = (v - 0.5) * 0.75
    const taper = Math.max(0, Math.cos((v - 0.5) * Math.PI)) ** 0.38
    for (let iu = 0; iu <= segmentsU; iu += 1) {
      const u = iu / segmentsU
      const angle = u * Math.PI * 2
      const ridge = 1 + 0.3 * Math.cos(5 * angle)
      const radius = 0.265 * taper * ridge
      positions.push(Math.cos(angle) * radius, y, Math.sin(angle) * radius)
      uvs.push(u, v)
    }
  }

  for (let iv = 0; iv < segmentsV; iv += 1) {
    for (let iu = 0; iu < segmentsU; iu += 1) {
      const a = iv * (segmentsU + 1) + iu
      const b = a + segmentsU + 1
      indices.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function buildStarfruit(): THREE.Group {
  const group = new THREE.Group()
  group.add(new THREE.Mesh(buildStarfruitGeometry(), getFruitMaterial('starfruit')))

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.04, 6), getStemMaterial())
  stem.position.set(0, 0.43, 0)
  group.add(stem)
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

// ---- cut faces -----------------------------------------------------------------

const cutFaceCache = new Map<FruitType, THREE.BufferGeometry>()

/** The face revealed by a slice: round for the round fruit, matching the rest. */
export function createCutFaceGeometry(type: FruitType): THREE.BufferGeometry {
  const cached = cutFaceCache.get(type)
  if (cached) {
    return cached
  }

  let geometry: THREE.BufferGeometry
  switch (type) {
    case 'banana': {
      geometry = new THREE.CircleGeometry(0.1, 20)
      geometry.translate(0, 0.17, 0)
      break
    }
    case 'starfruit': {
      const shape = new THREE.Shape()
      for (let index = 0; index < 10; index += 1) {
        const angle = (index / 10) * Math.PI * 2
        const radius = index % 2 === 0 ? 0.31 : 0.2
        const x = Math.cos(angle) * radius
        const y = Math.sin(angle) * radius
        if (index === 0) {
          shape.moveTo(x, y)
        } else {
          shape.lineTo(x, y)
        }
      }
      shape.closePath()
      geometry = new THREE.ShapeGeometry(shape)
      // ShapeGeometry maps UVs straight from the shape's coordinates; remap them
      // to 0..1 so the face samples the whole flesh texture like the circles do.
      const uv = geometry.attributes.uv
      for (let index = 0; index < uv.count; index += 1) {
        uv.setXY(index, (uv.getX(index) + 0.31) / 0.62, (uv.getY(index) + 0.31) / 0.62)
      }
      break
    }
    case 'watermelon':
      geometry = new THREE.CircleGeometry(0.36, 36)
      break
    default:
      geometry = new THREE.CircleGeometry(0.33, 36)
  }

  cutFaceCache.set(type, geometry)
  return geometry
}

// ---- bombs and power-ups -------------------------------------------------------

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
