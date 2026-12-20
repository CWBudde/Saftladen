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

function drawFruitPattern(
  ctx: CanvasRenderingContext2D,
  type: FruitType,
  palette: FruitPalette,
  random: () => number,
): void {
  switch (type) {
    case 'watermelon': {
      ctx.globalAlpha = 0.5
      for (let stripe = -1; stripe < 11; stripe += 1) {
        const x = stripe * 26 + 6
        ctx.strokeStyle = palette.dark
        ctx.lineWidth = 9 + random() * 7
        ctx.beginPath()
        for (let y = -8; y <= 264; y += 12) {
          const wobble = Math.sin(y * 0.045 + stripe * 1.7) * 5
          if (y === -8) {
            ctx.moveTo(x + wobble, y)
          } else {
            ctx.lineTo(x + wobble, y)
          }
        }
        ctx.stroke()
      }
      ctx.globalAlpha = 1
      break
    }
    case 'pineapple': {
      ctx.globalAlpha = 0.42
      ctx.strokeStyle = palette.dark
      ctx.lineWidth = 2.4
      for (let offset = -256; offset < 512; offset += 38) {
        ctx.beginPath()
        ctx.moveTo(offset, 0)
        ctx.lineTo(offset + 256, 256)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(offset, 256)
        ctx.lineTo(offset + 256, 0)
        ctx.stroke()
      }
      ctx.globalAlpha = 0.5
      for (let x = 0; x < 256; x += 38) {
        for (let y = 0; y < 256; y += 38) {
          ctx.fillStyle = palette.light
          ctx.beginPath()
          ctx.arc(x + 19, y + 19, 2.4, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      ctx.globalAlpha = 1
      break
    }
    case 'orange': {
      for (let i = 0; i < 520; i += 1) {
        const x = random() * 256
        const y = random() * 256
        ctx.fillStyle = random() > 0.5 ? 'rgba(120, 53, 15, 0.16)' : 'rgba(255, 237, 213, 0.2)'
        ctx.beginPath()
        ctx.arc(x, y, 1 + random() * 1.8, 0, Math.PI * 2)
        ctx.fill()
      }
      break
    }
    case 'apple': {
      for (let i = 0; i < 26; i += 1) {
        const x = random() * 256
        ctx.strokeStyle = `rgba(127, 29, 29, ${0.05 + random() * 0.09})`
        ctx.lineWidth = 2 + random() * 5
        ctx.beginPath()
        ctx.moveTo(x, -4)
        ctx.bezierCurveTo(x + 10, 80, x - 12, 180, x, 260)
        ctx.stroke()
      }
      for (let i = 0; i < 140; i += 1) {
        ctx.fillStyle = `rgba(255, 228, 214, ${0.12 + random() * 0.2})`
        ctx.beginPath()
        ctx.arc(random() * 256, random() * 256, 0.6 + random() * 1.1, 0, Math.PI * 2)
        ctx.fill()
      }
      break
    }
    case 'banana': {
      for (let i = 0; i < 22; i += 1) {
        const y = random() * 256
        ctx.strokeStyle = `rgba(169, 122, 6, ${0.06 + random() * 0.1})`
        ctx.lineWidth = 2 + random() * 6
        ctx.beginPath()
        ctx.moveTo(-4, y)
        ctx.bezierCurveTo(80, y + 6, 180, y - 8, 260, y)
        ctx.stroke()
      }
      for (let i = 0; i < 18; i += 1) {
        ctx.fillStyle = 'rgba(120, 72, 12, 0.25)'
        ctx.beginPath()
        ctx.arc(random() * 256, random() * 256, 1 + random() * 2.2, 0, Math.PI * 2)
        ctx.fill()
      }
      break
    }
    case 'starfruit': {
      for (let i = 0; i < 18; i += 1) {
        const x = random() * 256
        ctx.strokeStyle = `rgba(168, 100, 6, ${0.08 + random() * 0.1})`
        ctx.lineWidth = 3 + random() * 4
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x + (random() - 0.5) * 24, 256)
        ctx.stroke()
      }
      for (let i = 0; i < 90; i += 1) {
        ctx.fillStyle = `rgba(255, 244, 200, ${0.15 + random() * 0.2})`
        ctx.beginPath()
        ctx.arc(random() * 256, random() * 256, 0.7 + random() * 1.2, 0, Math.PI * 2)
        ctx.fill()
      }
      break
    }
  }
}

export function createFruitTexture(type: FruitType): THREE.CanvasTexture | null {
  const surface = createSurface(256, 256)
  if (!surface) {
    return null
  }

  const { canvas, ctx } = surface
  const palette = FRUIT_PALETTES[type]
  const random = mulberry32(palette.seed)

  const gradient = ctx.createRadialGradient(104, 88, 12, 128, 128, 196)
  gradient.addColorStop(0, palette.light)
  gradient.addColorStop(0.52, palette.base)
  gradient.addColorStop(1, palette.dark)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 256, 256)

  drawFruitPattern(ctx, type, palette, random)

  // Soft specular sheen so the textures read as glossy produce.
  const sheen = ctx.createRadialGradient(88, 72, 4, 88, 72, 90)
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.35)')
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.08)')
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = sheen
  ctx.fillRect(0, 0, 256, 256)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 4
  return texture
}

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
