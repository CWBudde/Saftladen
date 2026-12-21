import * as THREE from 'three'
import backgroundUrl from '../../assets/background.png'
import type { FruitType } from '../types'

type CanvasSurface = {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
}

type FruitPalette = {
  base: string
  dark: string
  light: string
  seed: number
}

const FRUIT_PALETTES: Record<FruitType, FruitPalette> = {
  apple: { base: '#d92b2b', dark: '#7f1414', light: '#ff7a66', seed: 11 },
  orange: { base: '#f97316', dark: '#b8430b', light: '#fdba74', seed: 23 },
  watermelon: { base: '#1f9d4d', dark: '#0b5c2b', light: '#6ee7a0', seed: 37 },
  pineapple: { base: '#e0a90e', dark: '#9a6707', light: '#fde047', seed: 41 },
  banana: { base: '#f2c81b', dark: '#a97a06', light: '#fef08a', seed: 53 },
  starfruit: { base: '#f2a51b', dark: '#a86406', light: '#fde68a', seed: 67 },
}

function createSurface(width: number, height: number): CanvasSurface | null {
  if (typeof document === 'undefined') {
    return null
  }

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return null
  }

  return { canvas, ctx }
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ---- fruit skin textures -------------------------------------------------------

const TEXTURE_SIZE = 512

type Painter = (ctx: CanvasRenderingContext2D, palette: FruitPalette, random: () => number) => void

function paintBase(ctx: CanvasRenderingContext2D, stops: readonly (readonly [number, string])[]): void {
  const gradient = ctx.createLinearGradient(0, 0, 0, TEXTURE_SIZE)
  for (const [at, color] of stops) {
    gradient.addColorStop(at, color)
  }
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE)
}

function paintSpeckles(
  ctx: CanvasRenderingContext2D,
  random: () => number,
  count: number,
  color: (alpha: number) => string,
  maxRadius: number,
): void {
  for (let index = 0; index < count; index += 1) {
    ctx.fillStyle = color(0.08 + random() * 0.22)
    ctx.beginPath()
    ctx.arc(random() * TEXTURE_SIZE, random() * TEXTURE_SIZE, 0.6 + random() * maxRadius, 0, Math.PI * 2)
    ctx.fill()
  }
}

const paintApple: Painter = (ctx, palette, random) => {
  paintBase(ctx, [
    [0, '#e2452f'],
    [0.3, palette.base],
    [0.72, '#a51d1d'],
    [1, '#701010'],
  ])

  // Lengthwise streaks of blush and shadow, running pole to pole.
  for (let index = 0; index < 46; index += 1) {
    const x = random() * TEXTURE_SIZE
    ctx.strokeStyle = `rgba(112, 16, 16, ${0.05 + random() * 0.1})`
    ctx.lineWidth = 2 + random() * 7
    ctx.beginPath()
    ctx.moveTo(x, -10)
    ctx.bezierCurveTo(x + 16, 170, x - 16, 350, x + 5, TEXTURE_SIZE + 10)
    ctx.stroke()
  }

  // A warm blush around the stem end.
  const blush = ctx.createRadialGradient(TEXTURE_SIZE / 2, 20, 8, TEXTURE_SIZE / 2, 20, 240)
  blush.addColorStop(0, 'rgba(255, 196, 96, 0.35)')
  blush.addColorStop(1, 'rgba(255, 196, 96, 0)')
  ctx.fillStyle = blush
  ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE)

  paintSpeckles(ctx, random, 260, (alpha) => `rgba(255, 228, 200, ${alpha})`, 1.4)
  paintSpeckles(ctx, random, 120, (alpha) => `rgba(90, 10, 10, ${alpha * 0.8})`, 1.8)
}

const paintOrange: Painter = (ctx, palette, random) => {
  paintBase(ctx, [
    [0, palette.light],
    [0.35, palette.base],
    [1, palette.dark],
  ])

  // Soft mottling plus the fine pitted pores of the zest.
  for (let index = 0; index < 420; index += 1) {
    const x = random() * TEXTURE_SIZE
    const y = random() * TEXTURE_SIZE
    const radius = 2 + random() * 7
    const dark = random() > 0.45
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)
    gradient.addColorStop(0, dark ? 'rgba(146, 64, 14, 0.22)' : 'rgba(255, 237, 213, 0.25)')
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = gradient
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  }
  paintSpeckles(ctx, random, 900, (alpha) => `rgba(124, 45, 18, ${alpha})`, 1.2)
}

const paintWatermelon: Painter = (ctx, _palette, random) => {
  paintBase(ctx, [
    [0, '#3da35d'],
    [0.5, '#2f8f52'],
    [1, '#1d6b3f'],
  ])

  // Broad dark meridional stripes with jagged edges, on the lighter rind.
  const stripes = 6
  for (let stripe = 0; stripe < stripes; stripe += 1) {
    const center = ((stripe + 0.5) / stripes) * TEXTURE_SIZE
    ctx.beginPath()
    for (let y = -12; y <= TEXTURE_SIZE + 12; y += 10) {
      const wobble = Math.sin(y * 0.02 + stripe * 2.1) * 18 + Math.sin(y * 0.07 + stripe * 1.3) * 8
      if (y === -12) {
        ctx.moveTo(center + wobble - 16, y)
      } else {
        ctx.lineTo(center + wobble - 16, y)
      }
    }
    for (let y = TEXTURE_SIZE + 12; y >= -12; y -= 10) {
      const wobble = Math.sin(y * 0.02 + stripe * 2.1) * 18 + Math.sin(y * 0.07 + stripe * 1.3) * 8
      ctx.lineTo(center + wobble + 16, y)
    }
    ctx.closePath()
    ctx.fillStyle = 'rgba(10, 61, 30, 0.92)'
    ctx.fill()
  }

  paintSpeckles(ctx, random, 260, (alpha) => `rgba(190, 245, 200, ${alpha * 0.5})`, 1.6)
}

const paintPineapple: Painter = (ctx, palette, random) => {
  paintBase(ctx, [
    [0, '#f5c542'],
    [0.45, palette.base],
    [1, '#a87908'],
  ])

  // Diamond lattice of the rind with a raised eye at every intersection.
  const cell = 56
  ctx.lineWidth = 5
  ctx.strokeStyle = 'rgba(122, 82, 8, 0.6)'
  for (let offset = -TEXTURE_SIZE; offset < TEXTURE_SIZE * 2; offset += cell) {
    ctx.beginPath()
    ctx.moveTo(offset, 0)
    ctx.lineTo(offset + TEXTURE_SIZE, TEXTURE_SIZE)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(offset, TEXTURE_SIZE)
    ctx.lineTo(offset + TEXTURE_SIZE, 0)
    ctx.stroke()
  }

  for (let gx = 0; gx <= TEXTURE_SIZE / cell; gx += 1) {
    for (let gy = 0; gy <= TEXTURE_SIZE / cell; gy += 1) {
      const x = gx * cell + cell / 2
      const y = gy * cell + cell / 2
      const gradient = ctx.createRadialGradient(x, y, 1, x, y, cell * 0.34)
      gradient.addColorStop(0, 'rgba(255, 235, 150, 0.5)')
      gradient.addColorStop(1, 'rgba(255, 235, 150, 0)')
      ctx.fillStyle = gradient
      ctx.fillRect(x - cell * 0.34, y - cell * 0.34, cell * 0.68, cell * 0.68)
      ctx.fillStyle = 'rgba(120, 78, 6, 0.65)'
      ctx.beginPath()
      ctx.arc(x, y, 2.2, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  paintSpeckles(ctx, random, 200, (alpha) => `rgba(255, 230, 140, ${alpha * 0.6})`, 1.4)
}

const paintBanana: Painter = (ctx, palette, random) => {
  paintBase(ctx, [
    [0, '#cdbb35'],
    [0.1, palette.base],
    [0.5, '#f8dc5a'],
    [0.9, palette.base],
    [1, '#cdbb35'],
  ])

  // Five lengthwise ridges, each a shadowed flank and a lit crest.
  for (let ridge = 0; ridge < 5; ridge += 1) {
    const x = ((ridge + 0.5) / 5) * TEXTURE_SIZE
    ctx.fillStyle = 'rgba(169, 122, 6, 0.22)'
    ctx.fillRect(x - 4, 0, 8, TEXTURE_SIZE)
    ctx.fillStyle = 'rgba(255, 244, 160, 0.28)'
    ctx.fillRect(x + 6, 0, 10, TEXTURE_SIZE)
  }

  paintSpeckles(ctx, random, 90, (alpha) => `rgba(120, 72, 12, ${alpha})`, 2.2)
}

const paintStarfruit: Painter = (ctx, palette, random) => {
  paintBase(ctx, [
    [0, '#e8a01a'],
    [0.5, palette.base],
    [1, '#b87406'],
  ])

  for (let ridge = 0; ridge < 5; ridge += 1) {
    const x = ((ridge + 0.5) / 5) * TEXTURE_SIZE
    ctx.fillStyle = 'rgba(255, 235, 160, 0.18)'
    ctx.fillRect(x - 8, 0, 16, TEXTURE_SIZE)
  }

  paintSpeckles(ctx, random, 140, (alpha) => `rgba(255, 244, 200, ${alpha})`, 1.5)
  paintSpeckles(ctx, random, 70, (alpha) => `rgba(146, 64, 14, ${alpha * 0.7})`, 1.8)
}

const COLOR_PAINTERS: Record<FruitType, Painter> = {
  apple: paintApple,
  orange: paintOrange,
  watermelon: paintWatermelon,
  pineapple: paintPineapple,
  banana: paintBanana,
  starfruit: paintStarfruit,
}

function makeTexture(canvas: HTMLCanvasElement, colorSpace: THREE.ColorSpace): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = colorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 4
  return texture
}

export function createFruitTexture(type: FruitType): THREE.CanvasTexture | null {
  const surface = createSurface(TEXTURE_SIZE, TEXTURE_SIZE)
  if (!surface) {
    return null
  }

  const palette = FRUIT_PALETTES[type]
  COLOR_PAINTERS[type](surface.ctx, palette, mulberry32(palette.seed))
  return makeTexture(surface.canvas, THREE.SRGBColorSpace)
}

// ---- fruit bump maps -----------------------------------------------------------

function paintBumpBase(ctx: CanvasRenderingContext2D, value = 128): void {
  ctx.fillStyle = `rgb(${value}, ${value}, ${value})`
  ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE)
}

const BUMP_PAINTERS: Record<FruitType, Painter> = {
  apple: (ctx, _palette, random) => {
    paintBumpBase(ctx)
    for (let index = 0; index < 40; index += 1) {
      const x = random() * TEXTURE_SIZE
      ctx.strokeStyle = `rgba(${random() > 0.5 ? 80 : 176}, ${random() > 0.5 ? 80 : 176}, ${random() > 0.5 ? 80 : 176}, 0.35)`
      ctx.lineWidth = 2 + random() * 6
      ctx.beginPath()
      ctx.moveTo(x, -10)
      ctx.bezierCurveTo(x + 14, 170, x - 14, 350, x + 4, TEXTURE_SIZE + 10)
      ctx.stroke()
    }
  },
  orange: (ctx, _palette, random) => {
    paintBumpBase(ctx)
    for (let index = 0; index < 900; index += 1) {
      const x = random() * TEXTURE_SIZE
      const y = random() * TEXTURE_SIZE
      const radius = 2 + random() * 5
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)
      gradient.addColorStop(0, 'rgba(40, 40, 40, 0.8)')
      gradient.addColorStop(1, 'rgba(40, 40, 40, 0)')
      ctx.fillStyle = gradient
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
    }
  },
  watermelon: (ctx, _palette, random) => {
    paintBumpBase(ctx, 132)
    for (let index = 0; index < 500; index += 1) {
      const x = random() * TEXTURE_SIZE
      const y = random() * TEXTURE_SIZE
      const radius = 2 + random() * 6
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)
      gradient.addColorStop(0, 'rgba(90, 90, 90, 0.5)')
      gradient.addColorStop(1, 'rgba(90, 90, 90, 0)')
      ctx.fillStyle = gradient
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
    }
  },
  pineapple: (ctx) => {
    paintBumpBase(ctx, 140)
    const cell = 56
    ctx.strokeStyle = 'rgba(50, 50, 50, 0.9)'
    ctx.lineWidth = 7
    for (let offset = -TEXTURE_SIZE; offset < TEXTURE_SIZE * 2; offset += cell) {
      ctx.beginPath()
      ctx.moveTo(offset, 0)
      ctx.lineTo(offset + TEXTURE_SIZE, TEXTURE_SIZE)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(offset, TEXTURE_SIZE)
      ctx.lineTo(offset + TEXTURE_SIZE, 0)
      ctx.stroke()
    }
    for (let gx = 0; gx <= TEXTURE_SIZE / cell; gx += 1) {
      for (let gy = 0; gy <= TEXTURE_SIZE / cell; gy += 1) {
        const x = gx * cell + cell / 2
        const y = gy * cell + cell / 2
        const gradient = ctx.createRadialGradient(x, y, 1, x, y, cell * 0.3)
        gradient.addColorStop(0, 'rgba(225, 225, 225, 0.95)')
        gradient.addColorStop(1, 'rgba(225, 225, 225, 0)')
        ctx.fillStyle = gradient
        ctx.fillRect(x - cell * 0.3, y - cell * 0.3, cell * 0.6, cell * 0.6)
      }
    }
  },
  banana: (ctx) => {
    paintBumpBase(ctx, 118)
    for (let ridge = 0; ridge < 5; ridge += 1) {
      const x = ((ridge + 0.5) / 5) * TEXTURE_SIZE
      const gradient = ctx.createLinearGradient(x - 26, 0, x + 26, 0)
      gradient.addColorStop(0, 'rgba(70, 70, 70, 0)')
      gradient.addColorStop(0.5, 'rgba(215, 215, 215, 0.9)')
      gradient.addColorStop(1, 'rgba(70, 70, 70, 0)')
      ctx.fillStyle = gradient
      ctx.fillRect(x - 26, 0, 52, TEXTURE_SIZE)
    }
  },
  starfruit: (ctx) => {
    paintBumpBase(ctx, 120)
    for (let ridge = 0; ridge < 5; ridge += 1) {
      const x = ((ridge + 0.5) / 5) * TEXTURE_SIZE
      const gradient = ctx.createLinearGradient(x - 20, 0, x + 20, 0)
      gradient.addColorStop(0, 'rgba(80, 80, 80, 0)')
      gradient.addColorStop(0.5, 'rgba(210, 210, 210, 0.85)')
      gradient.addColorStop(1, 'rgba(80, 80, 80, 0)')
      ctx.fillStyle = gradient
      ctx.fillRect(x - 20, 0, 40, TEXTURE_SIZE)
    }
  },
}

export function createFruitBumpTexture(type: FruitType): THREE.CanvasTexture | null {
  const surface = createSurface(TEXTURE_SIZE, TEXTURE_SIZE)
  if (!surface) {
    return null
  }

  const palette = FRUIT_PALETTES[type]
  BUMP_PAINTERS[type](surface.ctx, palette, mulberry32(palette.seed + 5))
  return makeTexture(surface.canvas, THREE.NoColorSpace)
}

// ---- cut faces -----------------------------------------------------------------

const FLESH_SEEDS: Record<FruitType, number> = {
  apple: 3,
  orange: 5,
  watermelon: 13,
  pineapple: 19,
  banana: 29,
  starfruit: 31,
}

const fleshTextureCache = new Map<FruitType, THREE.CanvasTexture | null>()

export function createFleshTexture(type: FruitType): THREE.CanvasTexture | null {
  if (fleshTextureCache.has(type)) {
    return fleshTextureCache.get(type) ?? null
  }

  const surface = createSurface(256, 256)
  if (!surface) {
    return null
  }

  const { canvas, ctx } = surface
  const random = mulberry32(FLESH_SEEDS[type])
  const center = 128
  ctx.save()
  ctx.beginPath()
  ctx.arc(center, center, 126, 0, Math.PI * 2)
  ctx.clip()

  switch (type) {
    case 'watermelon': {
      const flesh = ctx.createRadialGradient(center, center, 8, center, center, 126)
      flesh.addColorStop(0, '#fecdd3')
      flesh.addColorStop(0.72, '#fb7185')
      flesh.addColorStop(1, '#f43f5e')
      ctx.fillStyle = flesh
      ctx.fillRect(0, 0, 256, 256)
      ctx.strokeStyle = '#166534'
      ctx.lineWidth = 14
      ctx.beginPath()
      ctx.arc(center, center, 121, 0, Math.PI * 2)
      ctx.stroke()
      ctx.strokeStyle = '#dcfce7'
      ctx.lineWidth = 9
      ctx.beginPath()
      ctx.arc(center, center, 110, 0, Math.PI * 2)
      ctx.stroke()
      for (let index = 0; index < 22; index += 1) {
        const angle = random() * Math.PI * 2
        const distance = 26 + random() * 70
        ctx.save()
        ctx.translate(center + Math.cos(angle) * distance, center + Math.sin(angle) * distance)
        ctx.rotate(angle)
        ctx.fillStyle = '#1c1917'
        ctx.beginPath()
        ctx.ellipse(0, 0, 4.5, 2.4, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
      break
    }
    case 'orange': {
      ctx.fillStyle = '#fb923c'
      ctx.fillRect(0, 0, 256, 256)
      ctx.fillStyle = '#ffedd5'
      ctx.beginPath()
      ctx.arc(center, center, 122, 0, Math.PI * 2)
      ctx.fill()
      const segments = 9
      for (let index = 0; index < segments; index += 1) {
        const start = (index / segments) * Math.PI * 2 + 0.035
        const end = ((index + 1) / segments) * Math.PI * 2 - 0.035
        ctx.beginPath()
        ctx.moveTo(center, center)
        ctx.arc(center, center, 112, start, end)
        ctx.closePath()
        ctx.fillStyle = index % 2 === 0 ? '#fdba74' : '#fcd34d'
        ctx.fill()
        ctx.strokeStyle = 'rgba(255, 247, 237, 0.85)'
        ctx.lineWidth = 2
        ctx.stroke()
        for (let sac = 0; sac < 26; sac += 1) {
          const angle = start + random() * (end - start)
          const distance = 20 + random() * 86
          ctx.fillStyle = `rgba(249, 115, 22, ${0.15 + random() * 0.25})`
          ctx.beginPath()
          ctx.arc(center + Math.cos(angle) * distance, center + Math.sin(angle) * distance, 1.2 + random() * 2, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      ctx.fillStyle = '#ffedd5'
      ctx.beginPath()
      ctx.arc(center, center, 13, 0, Math.PI * 2)
      ctx.fill()
      break
    }
    case 'apple': {
      const flesh = ctx.createRadialGradient(center, center, 10, center, center, 124)
      flesh.addColorStop(0, '#fff7e8')
      flesh.addColorStop(0.7, '#fff3e0')
      flesh.addColorStop(1, '#fde8c8')
      ctx.fillStyle = flesh
      ctx.fillRect(0, 0, 256, 256)
      ctx.strokeStyle = 'rgba(185, 28, 28, 0.85)'
      ctx.lineWidth = 5
      ctx.beginPath()
      ctx.arc(center, center, 123, 0, Math.PI * 2)
      ctx.stroke()
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.9)'
      ctx.lineWidth = 2
      for (let petal = 0; petal < 5; petal += 1) {
        const angle = (petal / 5) * Math.PI * 2
        ctx.beginPath()
        ctx.moveTo(center + Math.cos(angle) * 12, center + Math.sin(angle) * 12)
        ctx.quadraticCurveTo(
          center + Math.cos(angle + 0.3) * 30,
          center + Math.sin(angle + 0.3) * 30,
          center + Math.cos(angle) * 44,
          center + Math.sin(angle) * 44,
        )
        ctx.stroke()
      }
      for (let seed = 0; seed < 3; seed += 1) {
        const angle = (seed / 3) * Math.PI * 2 + 0.5
        ctx.save()
        ctx.translate(center + Math.cos(angle) * 20, center + Math.sin(angle) * 20)
        ctx.rotate(angle + Math.PI / 2)
        ctx.fillStyle = '#5b3a1e'
        ctx.beginPath()
        ctx.ellipse(0, 0, 3.6, 6.2, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
      break
    }
    case 'pineapple': {
      const flesh = ctx.createRadialGradient(center, center, 8, center, center, 126)
      flesh.addColorStop(0, '#fef3c7')
      flesh.addColorStop(0.8, '#fde68a')
      flesh.addColorStop(1, '#fbbf24')
      ctx.fillStyle = flesh
      ctx.fillRect(0, 0, 256, 256)
      ctx.strokeStyle = '#ca8a04'
      ctx.lineWidth = 6
      ctx.beginPath()
      ctx.arc(center, center, 122, 0, Math.PI * 2)
      ctx.stroke()
      ctx.strokeStyle = 'rgba(202, 138, 4, 0.35)'
      ctx.lineWidth = 1.4
      for (let fiber = 0; fiber < 90; fiber += 1) {
        const angle = random() * Math.PI * 2
        ctx.beginPath()
        ctx.moveTo(center + Math.cos(angle) * 24, center + Math.sin(angle) * 24)
        ctx.lineTo(center + Math.cos(angle) * (90 + random() * 30), center + Math.sin(angle) * (90 + random() * 30))
        ctx.stroke()
      }
      ctx.fillStyle = '#fef3c7'
      ctx.beginPath()
      ctx.arc(center, center, 22, 0, Math.PI * 2)
      ctx.fill()
      break
    }
    case 'banana': {
      const flesh = ctx.createRadialGradient(center, center, 6, center, center, 126)
      flesh.addColorStop(0, '#fffbe6')
      flesh.addColorStop(0.8, '#fef9c3')
      flesh.addColorStop(1, '#fde047')
      ctx.fillStyle = flesh
      ctx.fillRect(0, 0, 256, 256)
      ctx.fillStyle = 'rgba(253, 230, 138, 0.9)'
      ctx.beginPath()
      ctx.ellipse(center, center, 9, 14, 0.4, 0, Math.PI * 2)
      ctx.fill()
      for (let seed = 0; seed < 5; seed += 1) {
        ctx.fillStyle = 'rgba(120, 72, 12, 0.6)'
        ctx.beginPath()
        ctx.arc(center + (random() - 0.5) * 12, center + (random() - 0.5) * 16, 0.9, 0, Math.PI * 2)
        ctx.fill()
      }
      break
    }
    case 'starfruit': {
      const flesh = ctx.createRadialGradient(center, center, 6, center, center, 126)
      flesh.addColorStop(0, '#fffbeb')
      flesh.addColorStop(0.75, '#fef08a')
      flesh.addColorStop(1, '#facc15')
      ctx.fillStyle = flesh
      ctx.fillRect(0, 0, 256, 256)
      ctx.strokeStyle = 'rgba(234, 179, 8, 0.5)'
      ctx.lineWidth = 1.6
      for (let line = 0; line < 30; line += 1) {
        const angle = random() * Math.PI * 2
        ctx.beginPath()
        ctx.moveTo(center + Math.cos(angle) * 30, center + Math.sin(angle) * 30)
        ctx.lineTo(center + Math.cos(angle) * 118, center + Math.sin(angle) * 118)
        ctx.stroke()
      }
      ctx.beginPath()
      for (let point = 0; point < 10; point += 1) {
        const angle = (point / 10) * Math.PI * 2 - Math.PI / 2
        const radius = point % 2 === 0 ? 26 : 11
        const x = center + Math.cos(angle) * radius
        const y = center + Math.sin(angle) * radius
        if (point === 0) {
          ctx.moveTo(x, y)
        } else {
          ctx.lineTo(x, y)
        }
      }
      ctx.closePath()
      ctx.fillStyle = '#fde68a'
      ctx.fill()
      ctx.strokeStyle = '#ca8a04'
      ctx.lineWidth = 2
      ctx.stroke()
      break
    }
  }

  ctx.restore()
  const texture = makeTexture(canvas, THREE.SRGBColorSpace)
  fleshTextureCache.set(type, texture)
  return texture
}

// ---- environment textures ------------------------------------------------------

export function createWoodWallTexture(): THREE.Texture {
  const texture = new THREE.TextureLoader().load(backgroundUrl)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(2.2, 1.8)
  return texture
}

export function createGlowTexture(): THREE.CanvasTexture | null {
  const surface = createSurface(128, 128)
  if (!surface) {
    return null
  }

  const { canvas, ctx } = surface
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1)')
  gradient.addColorStop(0.25, 'rgba(255, 255, 255, 0.65)')
  gradient.addColorStop(0.55, 'rgba(255, 255, 255, 0.18)')
  gradient.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 128, 128)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

export function createTextTexture(mainText: string, subText: string, accent: string): THREE.CanvasTexture | null {
  const surface = createSurface(512, 256)
  if (!surface) {
    return null
  }

  const { canvas, ctx } = surface
  ctx.clearRect(0, 0, 512, 256)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'

  ctx.font = "900 118px 'Segoe UI', 'Trebuchet MS', sans-serif"
  ctx.strokeStyle = 'rgba(20, 10, 6, 0.85)'
  ctx.lineWidth = 18
  ctx.strokeText(mainText, 256, 108)
  ctx.fillStyle = accent
  ctx.fillText(mainText, 256, 108)

  if (subText) {
    ctx.font = "700 44px 'Segoe UI', 'Trebuchet MS', sans-serif"
    ctx.strokeStyle = 'rgba(20, 10, 6, 0.85)'
    ctx.lineWidth = 10
    ctx.strokeText(subText, 256, 208)
    ctx.fillStyle = '#d1fae5'
    ctx.fillText(subText, 256, 208)
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export function createShojiTexture(): THREE.CanvasTexture | null {
  const surface = createSurface(512, 512)
  if (!surface) {
    return null
  }

  const { canvas, ctx } = surface
  const random = mulberry32(97)

  const paper = ctx.createLinearGradient(0, 0, 0, 512)
  paper.addColorStop(0, '#f7e7c6')
  paper.addColorStop(0.5, '#f2dcb2')
  paper.addColorStop(1, '#e2c592')
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, 512, 512)

  // Paper fibers.
  for (let index = 0; index < 900; index += 1) {
    ctx.fillStyle = `rgba(120, 90, 50, ${0.02 + random() * 0.03})`
    ctx.fillRect(random() * 512, random() * 512, 1 + random() * 2, 4 + random() * 10)
  }

  // Wooden lattice.
  ctx.strokeStyle = 'rgba(58, 36, 20, 0.92)'
  ctx.lineWidth = 11
  for (let index = 0; index <= 4; index += 1) {
    const position = (index / 4) * 512
    ctx.beginPath()
    ctx.moveTo(position, 0)
    ctx.lineTo(position, 512)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(0, position)
    ctx.lineTo(512, position)
    ctx.stroke()
  }

  ctx.strokeStyle = 'rgba(255, 226, 170, 0.28)'
  ctx.lineWidth = 2
  for (let index = 0; index <= 4; index += 1) {
    const position = (index / 4) * 512 + 5
    ctx.beginPath()
    ctx.moveTo(position, 0)
    ctx.lineTo(position, 512)
    ctx.stroke()
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export function createScrollTexture(): THREE.CanvasTexture | null {
  const surface = createSurface(256, 512)
  if (!surface) {
    return null
  }

  const { canvas, ctx } = surface
  const paper = ctx.createLinearGradient(0, 0, 0, 512)
  paper.addColorStop(0, '#efe0bd')
  paper.addColorStop(0.5, '#e9d6ac')
  paper.addColorStop(1, '#dfc795')
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, 256, 512)

  // Rollers.
  ctx.fillStyle = '#2e1a0e'
  ctx.fillRect(0, 0, 256, 26)
  ctx.fillRect(0, 486, 256, 26)
  ctx.fillStyle = 'rgba(255, 220, 160, 0.18)'
  ctx.fillRect(0, 8, 256, 3)
  ctx.fillRect(0, 494, 256, 3)

  // Ensō brush circle.
  ctx.strokeStyle = 'rgba(150, 28, 18, 0.88)'
  ctx.lineCap = 'round'
  for (let pass = 0; pass < 5; pass += 1) {
    ctx.lineWidth = 14 - pass * 2
    ctx.beginPath()
    ctx.arc(128, 205, 78 - pass * 1.5, Math.PI * 0.35 + pass * 0.03, Math.PI * 1.85 - pass * 0.02)
    ctx.stroke()
  }

  // Vertical brush strokes (calligraphy-ish marks).
  ctx.strokeStyle = 'rgba(30, 20, 12, 0.78)'
  ctx.lineCap = 'round'
  for (let stroke = 0; stroke < 4; stroke += 1) {
    const x = 128 + (stroke - 1.5) * 16
    const y = 340 + stroke * 26
    ctx.lineWidth = 7 - stroke
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + 10, y + 20, x - 4, y + 44)
    ctx.stroke()
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export function createSplatTexture(): THREE.CanvasTexture | null {
  const surface = createSurface(256, 256)
  if (!surface) {
    return null
  }

  const { canvas, ctx } = surface
  const random = mulberry32(1234)
  ctx.clearRect(0, 0, 256, 256)

  // Central splat made of overlapping blobs.
  for (let index = 0; index < 10; index += 1) {
    const angle = random() * Math.PI * 2
    const distance = random() * 34
    const radius = 26 + random() * 34
    ctx.fillStyle = `rgba(255, 255, 255, ${0.5 + random() * 0.45})`
    ctx.beginPath()
    ctx.arc(128 + Math.cos(angle) * distance, 128 + Math.sin(angle) * distance, radius, 0, Math.PI * 2)
    ctx.fill()
  }

  // Satellite droplets.
  for (let index = 0; index < 30; index += 1) {
    const angle = random() * Math.PI * 2
    const distance = 55 + random() * 60
    const radius = 2 + random() * 8
    ctx.fillStyle = `rgba(255, 255, 255, ${0.25 + random() * 0.5})`
    ctx.beginPath()
    ctx.arc(128 + Math.cos(angle) * distance, 128 + Math.sin(angle) * distance, radius, 0, Math.PI * 2)
    ctx.fill()
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}
