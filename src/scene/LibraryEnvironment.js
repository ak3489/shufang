import * as THREE from 'three'

// A warm indoor light field for reflections on lacquer, stone and brass.
export function createLibraryEnvironment(renderer) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  const room = ctx.createLinearGradient(0, 0, 0, 512)
  room.addColorStop(0, '#35251b')
  room.addColorStop(0.32, '#55402e')
  room.addColorStop(0.52, '#433125')
  room.addColorStop(0.75, '#514135')
  room.addColorStop(1, '#302820')
  ctx.fillStyle = room
  ctx.fillRect(0, 0, 1024, 512)
  // High paper windows, separated by dark timber mullions.
  for (const origin of [95, 575]) {
    for (let bay = 0; bay < 4; bay++) {
      const x = origin + bay * 87
      const light = ctx.createLinearGradient(0, 110, 0, 205)
      light.addColorStop(0, '#f8e8c7')
      light.addColorStop(1, '#bfa47c')
      ctx.fillStyle = light
      ctx.fillRect(x, 112, 78, 89)
      ctx.fillStyle = '#493325'
      for (let col = 1; col < 6; col++) ctx.fillRect(x + col * 13, 112, 2, 89)
      for (let row = 1; row < 6; row++) ctx.fillRect(x, 112 + row * 15, 78, 2)
    }
  }
  for (const x of [32, 275, 521, 788, 984]) {
    const glow = ctx.createRadialGradient(x, 180, 0, x, 180, 27)
    glow.addColorStop(0, '#ffe0a2')
    glow.addColorStop(0.25, '#d99a4c')
    glow.addColorStop(1, 'rgba(150,85,35,0)')
    ctx.fillStyle = glow
    ctx.fillRect(x - 27, 153, 54, 54)
  }
  const source = new THREE.CanvasTexture(canvas)
  source.colorSpace = THREE.SRGBColorSpace
  source.mapping = THREE.EquirectangularReflectionMapping
  const generator = new THREE.PMREMGenerator(renderer)
  const target = generator.fromEquirectangular(source)
  source.dispose()
  generator.dispose()
  return target
}
