import * as THREE from 'three'
import { createGlowTexture, createWoodWallTexture } from './textures'

export type Environment = {
  update: (elapsedMs: number) => void
}

const DUST_COUNT = 160
const DUST_FIELD = { x: 26, y: 14, z: 9 }

export function createEnvironment(scene: THREE.Scene): Environment {
  scene.background = new THREE.Color(0x140a06)
  scene.fog = new THREE.FogExp2(0x140a06, 0.018)

  const woodTexture = createWoodWallTexture()

  // Back wall of the dojo, sitting behind the gameplay plane.
  const wallMaterial = new THREE.MeshStandardMaterial({
    map: woodTexture,
    color: 0x9a6a48,
    roughness: 0.92,
    metalness: 0.02,
  })
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(70, 42), wallMaterial)
  wall.position.set(0, 2, -3)
  wall.receiveShadow = true
  scene.add(wall)

  // Floor, angled away from the camera for perspective depth.
  const floorMaterial = new THREE.MeshStandardMaterial({
    map: woodTexture,
    color: 0x4a2c1a,
    roughness: 0.9,
    metalness: 0.02,
  })
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 60), floorMaterial)
  floor.rotation.x = -Math.PI / 2
  floor.position.set(0, -4.4, 12)
  floor.receiveShadow = true
  scene.add(floor)

  // Wooden pillars framing the stage.
  const pillarMaterial = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.85 })
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 16, 12), pillarMaterial)
    pillar.position.set(side * 8.9, 1.5, -2.4)
    pillar.castShadow = true
    pillar.receiveShadow = true
    scene.add(pillar)
  }

  // Hanging lanterns with additive glow sprites.
  const lanternGlows: THREE.Sprite[] = []
  const glowTexture = createGlowTexture()
  const lanternMaterial = new THREE.MeshStandardMaterial({
    color: 0xff7a33,
    emissive: 0xff6a1f,
    emissiveIntensity: 2.2,
    roughness: 0.4,
  })
  for (const side of [-1, 1]) {
    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 3.2, 6),
      new THREE.MeshStandardMaterial({ color: 0x24140c, roughness: 0.9 }),
    )
    cord.position.set(side * 6.4, 4.4, -2.1)
    scene.add(cord)

    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), lanternMaterial)
    lantern.position.set(side * 6.4, 2.8, -2.1)
    scene.add(lantern)

    if (glowTexture) {
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTexture,
          color: 0xff9a4d,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          opacity: 0.55,
        }),
      )
      glow.position.copy(lantern.position)
      glow.scale.setScalar(2.4)
      scene.add(glow)
      lanternGlows.push(glow)
    }
  }

  // Lighting: warm ambient wash, a key light that casts fruit shadows on the
  // wall, and an orange rim light from below for depth.
  scene.add(new THREE.AmbientLight(0x6b4a35, 1.8))
  scene.add(new THREE.HemisphereLight(0xffd7a8, 0x241209, 1.15))

  const keyLight = new THREE.DirectionalLight(0xffd9a0, 3.4)
  keyLight.position.set(-6, 7, 9)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.set(1024, 1024)
  keyLight.shadow.camera.left = -10
  keyLight.shadow.camera.right = 10
  keyLight.shadow.camera.top = 8
  keyLight.shadow.camera.bottom = -8
  keyLight.shadow.camera.near = 0.5
  keyLight.shadow.camera.far = 32
  keyLight.shadow.bias = -0.0006
  keyLight.shadow.normalBias = 0.02
  scene.add(keyLight)

  const rimLight = new THREE.DirectionalLight(0xff7a3d, 1.1)
  rimLight.position.set(7, -5, 6)
  scene.add(rimLight)

  const stageLight = new THREE.PointLight(0xffb070, 55, 30, 2)
  stageLight.position.set(0, 1.5, 5)
  scene.add(stageLight)

  // Floating dust motes for atmosphere.
  const dustPositions = new Float32Array(DUST_COUNT * 3)
  const dustSeeds = new Float32Array(DUST_COUNT * 3)
  for (let index = 0; index < DUST_COUNT; index += 1) {
    dustSeeds[index * 3] = (Math.random() - 0.5) * DUST_FIELD.x
    dustSeeds[index * 3 + 1] = (Math.random() - 0.5) * DUST_FIELD.y
    dustSeeds[index * 3 + 2] = (Math.random() - 0.5) * DUST_FIELD.z
  }

  const dustGeometry = new THREE.BufferGeometry()
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3))
  const dustMaterial = new THREE.PointsMaterial({
    size: 0.07,
    map: glowTexture ?? undefined,
    color: 0xffc890,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  })
  const dust = new THREE.Points(dustGeometry, dustMaterial)
  dust.frustumCulled = false
  scene.add(dust)

  const update = (elapsedMs: number) => {
    const t = elapsedMs / 1000

    const positionAttribute = dustGeometry.getAttribute('position') as THREE.BufferAttribute
    const array = positionAttribute.array as Float32Array
    for (let index = 0; index < DUST_COUNT; index += 1) {
      const baseX = dustSeeds[index * 3]
      const baseY = dustSeeds[index * 3 + 1]
      const baseZ = dustSeeds[index * 3 + 2]
      const speed = 0.12 + (index % 7) * 0.015
      array[index * 3] = baseX + Math.sin(t * 0.18 + index) * 0.35
      array[index * 3 + 1] = ((baseY + t * speed + DUST_FIELD.y * 0.5) % DUST_FIELD.y) - DUST_FIELD.y * 0.5
      array[index * 3 + 2] = baseZ
    }
    positionAttribute.needsUpdate = true

    lanternGlows.forEach((glow, index) => {
      const pulse = 0.5 + Math.sin(t * 1.7 + index * 2.1) * 0.06
      glow.material.opacity = pulse
    })
  }

  return { update }
}
