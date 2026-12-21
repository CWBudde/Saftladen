import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { CanvasMetrics } from '../core/canvasStage'
import type { FrameInfo } from '../core/gameLoop'
import type { RenderContext } from '../render/renderer'
import type { DecalEntity, FruitHalfEntity, GameEntity, GameState, ParticleEntity, Vec2 } from '../types'
import { createEffects } from './effects'
import { createEnvironment } from './environment'
import { createFeedback } from './feedback'
import {
  createBombModel,
  createFleshMaterial,
  createFruitModel,
  createPowerUpModel,
  FRUIT_MODEL_RADIUS,
} from './fruitModels'
import { hashUnit, worldRadiusTo3D, worldTo3D, WORLD_HEIGHT, WORLD_SCALE, WORLD_WIDTH } from './mapping'
import { createPostProcessing } from './postProcessing'
import { createTrailRenderer } from './trail'

export type Renderer3D = {
  render: (state: Readonly<GameState>, frameInfo: FrameInfo, context: RenderContext) => void
  resize: (metrics: CanvasMetrics) => void
  screenToWorld: (point: Vec2) => Vec2
  dispose: () => void
}

type HalfState = {
  plane: THREE.Plane
  isLeft: boolean
  materials: THREE.Material[]
}

type EntityView = {
  kind: GameEntity['kind']
  group: THREE.Group
  half: HalfState | null
  phase: number
  spinX: number
  spinY: number
}

const ENTITY_ID_PREFIX = 'entity_'
const CAMERA_TILT_HEIGHT = 1.15
const VIEW_MARGIN = 0.9

function entitySeed(id: string): number {
  const parsed = Number.parseInt(id.slice(ENTITY_ID_PREFIX.length), 10)
  return Number.isFinite(parsed) ? parsed : 1
}

export function createRenderer3D(canvas: HTMLCanvasElement): Renderer3D {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.localClippingEnabled = true

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200)
  scene.add(camera)

  // Image-based lighting so the fruit clearcoat picks up soft room reflections.
  const pmremGenerator = new THREE.PMREMGenerator(renderer)
  const roomEnvironment = new RoomEnvironment()
  const environmentMap = pmremGenerator.fromScene(roomEnvironment, 0.04).texture
  scene.environment = environmentMap
  scene.environmentIntensity = 0.22
  roomEnvironment.dispose()
  pmremGenerator.dispose()

  const environment = createEnvironment(scene)
  const effects = createEffects(scene)
  const feedback = createFeedback(scene)
  const trailRenderer = createTrailRenderer(scene)
  const postProcessing = createPostProcessing(renderer, scene, camera)

  // Bomb-hit flash, parented to the camera so it always covers the view.
  const flashMaterial = new THREE.MeshBasicMaterial({
    color: 0xff2a2a,
    transparent: true,
    opacity: 0,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), flashMaterial)
  flash.position.z = -1.2
  flash.renderOrder = 50
  camera.add(flash)

  const metrics: CanvasMetrics = {
    widthCssPx: 1,
    heightCssPx: 1,
    widthDevicePx: 1,
    heightDevicePx: 1,
    dpr: 1,
  }

  const cameraTarget = new THREE.Vector3(0, -0.25, 0)
  const planeCorners = [
    new THREE.Vector3(-WORLD_WIDTH * 0.5 * WORLD_SCALE, WORLD_HEIGHT * 0.5 * WORLD_SCALE, 0),
    new THREE.Vector3(WORLD_WIDTH * 0.5 * WORLD_SCALE, WORLD_HEIGHT * 0.5 * WORLD_SCALE, 0),
    new THREE.Vector3(-WORLD_WIDTH * 0.5 * WORLD_SCALE, -WORLD_HEIGHT * 0.5 * WORLD_SCALE, 0),
    new THREE.Vector3(WORLD_WIDTH * 0.5 * WORLD_SCALE, -WORLD_HEIGHT * 0.5 * WORLD_SCALE, 0),
  ]
  const projected = new THREE.Vector3()
  let cameraDistance = 10

  const fitCamera = (width: number, height: number) => {
    camera.aspect = width / Math.max(1, height)
    camera.updateProjectionMatrix()

    for (let iteration = 0; iteration < 6; iteration += 1) {
      camera.position.set(0, CAMERA_TILT_HEIGHT, cameraDistance)
      camera.lookAt(cameraTarget)
      camera.updateMatrixWorld(true)

      let maxAbsX = 0
      let maxAbsY = 0
      for (const corner of planeCorners) {
        projected.copy(corner).project(camera)
        maxAbsX = Math.max(maxAbsX, Math.abs(projected.x))
        maxAbsY = Math.max(maxAbsY, Math.abs(projected.y))
      }

      const factor = Math.max(maxAbsX, maxAbsY) / VIEW_MARGIN
      if (Math.abs(factor - 1) < 0.005) {
        break
      }
      cameraDistance = Math.min(80, Math.max(5, cameraDistance * factor))
    }

    camera.position.set(0, CAMERA_TILT_HEIGHT, cameraDistance)
    camera.lookAt(cameraTarget)
    camera.updateMatrixWorld(true)
  }

  const resize = (next: CanvasMetrics) => {
    if (
      next.widthCssPx === metrics.widthCssPx &&
      next.heightCssPx === metrics.heightCssPx &&
      next.dpr === metrics.dpr
    ) {
      return
    }

    metrics.widthCssPx = next.widthCssPx
    metrics.heightCssPx = next.heightCssPx
    metrics.widthDevicePx = next.widthDevicePx
    metrics.heightDevicePx = next.heightDevicePx
    metrics.dpr = next.dpr

    renderer.setPixelRatio(Math.min(next.dpr, 2))
    renderer.setSize(next.widthCssPx, next.heightCssPx, false)
    postProcessing.setSize(next.widthCssPx, next.heightCssPx, next.dpr)
    fitCamera(next.widthCssPx, next.heightCssPx)
  }

  const raycaster = new THREE.Raycaster()
  const gameplayPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)
  const pointerNdc = new THREE.Vector2()
  const planeIntersection = new THREE.Vector3()

  const screenToWorld = (point: Vec2): Vec2 => {
    pointerNdc.set(
      (point.x / Math.max(1, metrics.widthCssPx)) * 2 - 1,
      -(point.y / Math.max(1, metrics.heightCssPx)) * 2 + 1,
    )
    raycaster.setFromCamera(pointerNdc, camera)
    if (!raycaster.ray.intersectPlane(gameplayPlane, planeIntersection)) {
      return { x: 0, y: 0 }
    }

    return {
      x: planeIntersection.x / WORLD_SCALE + WORLD_WIDTH * 0.5,
      y: WORLD_HEIGHT * 0.5 - planeIntersection.y / WORLD_SCALE,
    }
  }

  const cutFaceGeometry = new THREE.CircleGeometry(0.34, 24)
  const views = new Map<string, EntityView>()

  const createEntityView = (entity: GameEntity): EntityView | null => {
    const seed = entitySeed(entity.id)
    const phase = hashUnit(seed) * Math.PI * 2
    const spinX = 0.35 + hashUnit(seed + 1) * 1.1
    const spinY = 0.35 + hashUnit(seed + 2) * 1.1

    if (entity.kind === 'fruit') {
      const group = createFruitModel(entity.fruitType)
      scene.add(group)
      return { kind: entity.kind, group, half: null, phase, spinX, spinY }
    }

    if (entity.kind === 'bomb') {
      const group = createBombModel()
      scene.add(group)
      return { kind: entity.kind, group, half: null, phase, spinX: spinX * 0.6, spinY: spinY * 0.6 }
    }

    if (entity.kind === 'power-up') {
      const group = createPowerUpModel(entity.powerUpType)
      scene.add(group)
      return { kind: entity.kind, group, half: null, phase, spinX: 0.2, spinY: 2.4 }
    }

    if (entity.kind === 'fruit-half') {
      const group = createFruitModel(entity.fruitType)
      const plane = new THREE.Plane()
      const isLeft = entity.half === 'left'
      const materials: THREE.Material[] = []

      group.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) {
          return
        }

        const source = child.material
        const cloned = Array.isArray(source) ? source.map((material) => material.clone()) : source.clone()
        const list = Array.isArray(cloned) ? cloned : [cloned]
        list.forEach((material) => {
          material.clippingPlanes = [plane]
          material.clipShadows = true
        })
        materials.push(...list)
        child.material = cloned
      })

      const faceMaterial = createFleshMaterial(entity.fruitType)
      faceMaterial.clippingPlanes = [plane]
      faceMaterial.clipShadows = true
      materials.push(faceMaterial)

      const face = new THREE.Mesh(cutFaceGeometry, faceMaterial)
      face.rotation.y = isLeft ? Math.PI / 2 : -Math.PI / 2
      face.position.x = isLeft ? -0.002 : 0.002
      group.add(face)

      scene.add(group)
      return { kind: entity.kind, group, half: { plane, isLeft, materials }, phase, spinX, spinY }
    }

    return null
  }

  const updateEntityView = (view: EntityView, entity: GameEntity, elapsedMs: number): void => {
    const elapsedSeconds = elapsedMs / 1000
    const position = worldTo3D(entity.position)
    const bob = Math.sin(elapsedSeconds * 2.2 + view.phase) * 0.055

    view.group.position.set(position.x, position.y, position.z + bob)
    view.group.rotation.set(
      view.phase + elapsedSeconds * view.spinX,
      elapsedSeconds * view.spinY,
      -entity.rotationRad,
    )

    const sourceRadius = entity.kind === 'fruit-half' ? (entity as FruitHalfEntity).sourceRadius : entity.radius
    const scale = worldRadiusTo3D(sourceRadius) / FRUIT_MODEL_RADIUS
    view.group.scale.setScalar(scale)

    if (view.half) {
      view.group.updateMatrixWorld(true)
      const normal = new THREE.Vector3(1, 0, 0).applyQuaternion(view.group.quaternion)
      if (view.half.isLeft) {
        normal.negate()
      }
      view.half.plane.setFromNormalAndCoplanarPoint(normal, view.group.position)
    }
  }

  const destroyView = (view: EntityView) => {
    scene.remove(view.group)
    if (view.half) {
      view.half.materials.forEach((material) => material.dispose())
    }
  }

  // Debug helpers: a bounding ring and the last pointer position in world space.
  const debugGroup = new THREE.Group()
  debugGroup.visible = false
  const debugRingGeometry = new THREE.BufferGeometry().setFromPoints(
    Array.from({ length: 64 }, (_, index) => {
      const angle = (index / 64) * Math.PI * 2
      return new THREE.Vector3(Math.cos(angle) * 1.58, Math.sin(angle) * 1.58, 0.05)
    }),
  )
  const debugRing = new THREE.LineLoop(
    debugRingGeometry,
    new THREE.LineBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.45 }),
  )
  debugGroup.add(debugRing)
  const debugProbeGeometry = new THREE.SphereGeometry(0.05, 8, 6)
  const debugProbeMaterial = new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
  const debugProbe = new THREE.Mesh(debugProbeGeometry, debugProbeMaterial)
  debugGroup.add(debugProbe)
  scene.add(debugGroup)

  let shakeStrength = 0
  let shakeStartedMs = 0
  let lastFeedbackId = 0
  const SHAKE_DURATION_MS = 220

  const render = (
    state: Readonly<GameState>,
    frameInfo: FrameInfo,
    context: RenderContext,
  ): void => {
    const elapsedMs = state.world.elapsedMs
    environment.update(elapsedMs)

    const particles: ParticleEntity[] = []
    const decals: DecalEntity[] = []
    const alive = new Set<string>()

    for (const entity of Object.values(state.world.entities)) {
      if (entity.kind === 'particle') {
        particles.push(entity)
        continue
      }

      if (entity.kind === 'decal') {
        decals.push(entity)
        continue
      }

      alive.add(entity.id)
      let view = views.get(entity.id)
      if (!view) {
        const created = createEntityView(entity)
        if (created) {
          view = created
          views.set(entity.id, view)
        }
      }
      if (view) {
        updateEntityView(view, entity, elapsedMs)
      }
    }

    views.forEach((view, id) => {
      if (!alive.has(id)) {
        destroyView(view)
        views.delete(id)
      }
    })

    // New score events drive shockwave rings and camera shake.
    let maxFeedbackId = 0
    for (const event of state.world.scoreFeedbackEvents) {
      maxFeedbackId = Math.max(maxFeedbackId, event.id)
      if (event.id > lastFeedbackId) {
        effects.spawnBurst(
          event.position,
          event.amount < 0 ? '#fca5a5' : event.combo > 1 ? '#fde68a' : '#fff7d6',
          elapsedMs,
        )
        shakeStrength = Math.max(
          shakeStrength,
          event.amount < 0 ? 1 : Math.min(0.75, 0.25 + event.combo * 0.09),
        )
        shakeStartedMs = elapsedMs
      }
    }
    if (maxFeedbackId < lastFeedbackId) {
      lastFeedbackId = 0
    }
    lastFeedbackId = maxFeedbackId

    effects.updateParticles(particles)
    effects.updateDecals(decals)
    effects.updateBursts(elapsedMs)
    feedback.update(state.world.scoreFeedbackEvents, elapsedMs)
    trailRenderer.update(
      context.debug.trails.map((trail) => ({
        pointerId: trail.pointerId,
        worldPoints: trail.worldPoints,
        isSliceActive: trail.isSliceActive,
      })),
      elapsedMs,
    )

    const bombAgeMs =
      state.world.lastBombHitAtMs === null
        ? Number.POSITIVE_INFINITY
        : elapsedMs - state.world.lastBombHitAtMs
    flashMaterial.opacity = bombAgeMs < 220 ? Math.max(0, 1 - bombAgeMs / 220) * 0.3 : 0

    // Cinematic camera: idle drift plus decaying shake/punch on hits.
    const shakeProgress = Math.max(0, 1 - (elapsedMs - shakeStartedMs) / SHAKE_DURATION_MS)
    const shakeAmount = shakeStrength * shakeProgress * shakeProgress
    camera.position.set(
      Math.sin(elapsedMs * 0.00035) * 0.06 + Math.sin(elapsedMs * 0.085) * shakeAmount * 0.14,
      CAMERA_TILT_HEIGHT + Math.cos(elapsedMs * 0.00027) * 0.04 + Math.cos(elapsedMs * 0.11) * shakeAmount * 0.14,
      cameraDistance - shakeAmount * 0.3,
    )
    camera.lookAt(cameraTarget)

    debugGroup.visible = context.debug.enabled
    if (context.debug.enabled && context.debug.lastPointerWorld) {
      debugProbe.position.copy(worldTo3D(context.debug.lastPointerWorld, 0.5))
    }

    postProcessing.render(Math.min(frameInfo.deltaMs, 100) / 1000)
  }

  const dispose = () => {
    views.forEach(destroyView)
    views.clear()
    trailRenderer.dispose()
    effects.dispose()
    feedback.dispose()
    postProcessing.dispose()
    environmentMap.dispose()
    debugRingGeometry.dispose()
    ;(debugRing.material as THREE.Material).dispose()
    debugProbeGeometry.dispose()
    debugProbeMaterial.dispose()
    flashMaterial.dispose()
    flash.geometry.dispose()
    cutFaceGeometry.dispose()
    renderer.dispose()
  }

  return { render, resize, screenToWorld, dispose }
}
