import * as THREE from 'three'
import woodColor from '../assets/pbr/wood-color.jpg'
import woodNormal from '../assets/pbr/wood-normal.jpg'
import woodRough from '../assets/pbr/wood-rough.jpg'

// The photographs and surface maps are CC0 Poly Haven assets.
export function architecturalMaterials(onReady, onProgress) {
  const manager = new THREE.LoadingManager(onReady)
  manager.onProgress = (_, loaded, total) => onProgress?.(loaded, total)
  const loader = new THREE.TextureLoader(manager)
  function texture(url, fallback, isColor = false) {
    const map = loader.load(url, undefined, undefined, () => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 4
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = fallback
      ctx.fillRect(0, 0, 4, 4)
      map.image = canvas
      map.needsUpdate = true
    })
    map.wrapS = map.wrapT = THREE.RepeatWrapping
    map.anisotropy = 8
    if (isColor) map.colorSpace = THREE.SRGBColorSpace
    return map
  }
  const timber = {
    map: texture(woodColor, '#795238', true),
    normalMap: texture(woodNormal, '#8080ff'),
    roughnessMap: texture(woodRough, '#b8b8b8')
  }
  const makeWood = (r, g, b, coat) => {
    const material = new THREE.MeshPhysicalMaterial({
      ...timber, color: new THREE.Color().setRGB(r, g, b),
      normalScale: new THREE.Vector2(0.38, 0.38), roughness: 0.86,
      clearcoat: coat, clearcoatRoughness: 0.48
    })
    material.userData.grained = true
    material.userData.photoWood = true
    return material
  }
  return {
    wood: {
      wood: makeWood(0.9, 0.63, 0.45, 0.34),
      woodLight: makeWood(1.24, 0.87, 0.56, 0.34),
      woodDark: makeWood(0.43, 0.34, 0.29, 0.28),
      redWood: makeWood(1.02, 0.5, 0.34, 0.4)
    },
    timber
  }
}
