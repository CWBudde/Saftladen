import * as THREE from 'three'
import type { ScoreFeedbackEvent } from '../types'
import { worldTo3D } from './mapping'
import { createTextTexture } from './textures'

export type FeedbackSystem = {
  update: (events: ScoreFeedbackEvent[], elapsedMs: number) => void
  dispose: () => void
}

type FeedbackEntry = {
  sprite: THREE.Sprite
  material: THREE.SpriteMaterial
  anchor: THREE.Vector3
}

export function createFeedback(scene: THREE.Scene): FeedbackSystem {
  const entries = new Map<number, FeedbackEntry>()
  const textureCache = new Map<string, THREE.Texture>()

  const getTexture = (event: ScoreFeedbackEvent): THREE.Texture | null => {
    const label = event.amount >= 0 ? `+${event.amount}` : `${event.amount}`
    const subLabel = event.combo > 1 ? `COMBO x${event.combo}` : ''
    const key = `${label}|${subLabel}`
    const cached = textureCache.get(key)
    if (cached) {
      return cached
    }

    const accent = event.amount < 0 ? '#fecaca' : '#ecfdf5'
    const texture = createTextTexture(label, subLabel, accent)
    if (texture) {
      textureCache.set(key, texture)
    }
    return texture
  }

  const update = (events: ScoreFeedbackEvent[], elapsedMs: number) => {
    const alive = new Set<number>()

    events.forEach((event) => {
      const progress = Math.max(0, Math.min(1, (elapsedMs - event.createdAtMs) / Math.max(1, event.lifetimeMs)))
      if (progress >= 1) {
        return
      }

      alive.add(event.id)
      let entry = entries.get(event.id)
      if (!entry) {
        const texture = getTexture(event)
        if (!texture) {
          return
        }

        const material = new THREE.SpriteMaterial({
          map: texture,
          transparent: true,
          depthTest: false,
          depthWrite: false,
          toneMapped: false,
        })
        const sprite = new THREE.Sprite(material)
        sprite.renderOrder = 40
        const anchor = worldTo3D(event.position, 0.75)
        sprite.position.copy(anchor)
        scene.add(sprite)
        entry = { sprite, material, anchor }
        entries.set(event.id, entry)
      }

      const pop = 1 + Math.sin(Math.min(1, progress * 3) * Math.PI) * 0.18
      entry.material.opacity = 1 - progress
      entry.sprite.position.set(entry.anchor.x, entry.anchor.y + progress * 0.75, entry.anchor.z)
      entry.sprite.scale.set(1.5 * pop, 0.75 * pop, 1)
    })

    entries.forEach((entry, id) => {
      if (alive.has(id)) {
        return
      }

      scene.remove(entry.sprite)
      entry.material.dispose()
      entries.delete(id)
    })
  }

  const dispose = () => {
    entries.forEach((entry) => {
      scene.remove(entry.sprite)
      entry.material.dispose()
    })
    entries.clear()
    textureCache.forEach((texture) => texture.dispose())
    textureCache.clear()
  }

  return { update, dispose }
}
