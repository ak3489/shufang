import * as THREE from 'three'

// Shallow, gilt wood carving used on the recessed wall panels.
export function makeCarvedPanelMaterial() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 768
  const ctx = canvas.getContext('2d')
  // The carving is applied over the photographed timber surface.
  const relief = (draw, width = 3) => {
    ctx.save()
    ctx.translate(1.5, 2.5)
    ctx.strokeStyle = '#2d1b11'
    ctx.lineWidth = width + 2
    ctx.stroke(draw)
    ctx.translate(-1.5, -2.5)
    ctx.strokeStyle = '#ae7846'
    ctx.lineWidth = width
    ctx.stroke(draw)
    ctx.translate(-0.7, -0.8)
    ctx.strokeStyle = 'rgba(224,178,111,.68)'
    ctx.lineWidth = Math.max(0.8, width * 0.28)
    ctx.stroke(draw)
    ctx.restore()
  }
  const frame = new Path2D()
  for (const inset of [15, 27, 55, 64]) frame.rect(inset, inset, 1024 - 2 * inset, 768 - 2 * inset)
  relief(frame, 3)
  const key = new Path2D()
  const fret = (x, y, angle) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    const p = new Path2D()
    p.moveTo(0, 0)
    p.lineTo(27, 0)
    p.lineTo(27, 19)
    p.lineTo(7, 19)
    p.lineTo(7, 6)
    p.lineTo(20, 6)
    p.lineTo(20, 13)
    p.lineTo(13, 13)
    relief(p, 2.4)
    ctx.restore()
  }
  for (let x = 75; x < 930; x += 34) {
    fret(x, 33, 0)
    fret(1024 - x, 735, Math.PI)
  }
  for (let y = 77; y < 670; y += 34) {
    fret(33, y + 27, -Math.PI / 2)
    fret(991, 768 - y - 27, Math.PI / 2)
  }
  // Symmetric cloud scrolls and a carved central blossom.
  ctx.save()
  ctx.translate(512, 384)
  ctx.save()
  ctx.scale(0.48, 0.48)
  const flower = new Path2D()
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6
    const point = (r, t) => [Math.cos(t) * r, Math.sin(t) * r]
    flower.moveTo(...point(24, a))
    flower.bezierCurveTo(...point(53, a - 0.27), ...point(91, a - 0.18), ...point(102, a))
    flower.bezierCurveTo(...point(91, a + 0.18), ...point(53, a + 0.27), ...point(24, a))
  }
  flower.moveTo(20, 0)
  flower.arc(0, 0, 20, 0, Math.PI * 2)
  relief(flower, 4)
  ctx.restore()
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    ctx.save()
    ctx.translate(0, sy * 210)
    ctx.scale(sx, sy * 0.48)
    const scroll = new Path2D()
    scroll.moveTo(83, 46)
    scroll.bezierCurveTo(160, 115, 192, 132, 280, 96)
    scroll.bezierCurveTo(359, 63, 367, 136, 324, 149)
    scroll.bezierCurveTo(287, 159, 275, 128, 297, 119)
    scroll.bezierCurveTo(315, 113, 322, 126, 310, 133)
    scroll.moveTo(139, 77)
    scroll.bezierCurveTo(163, 48, 178, 45, 211, 46)
    scroll.bezierCurveTo(199, 72, 179, 85, 151, 85)
    scroll.moveTo(218, 108)
    scroll.bezierCurveTo(230, 146, 247, 162, 276, 168)
    scroll.bezierCurveTo(274, 142, 256, 117, 238, 105)
    relief(scroll, 3.4)
    ctx.restore()
  }
  ctx.restore()
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const height = new THREE.CanvasTexture(canvas)
  height.anisotropy = 8
  return new THREE.MeshStandardMaterial({
    map, bumpMap: height, bumpScale: 0.018, roughness: 0.72, metalness: 0.12,
    transparent: true, opacity: 0.46, depthWrite: false
  })
}

export function addRearFrame(scene) {
  const { wood, woodDark, woodLight, redWood, brass, carving } = scene.mats
  const z = -13.97
  // A recessed rectangular doorway in the back wall.
  for (const side of [-1, 1]) {
    scene.box(0.98, 5.25, 0.30, woodDark, side * 2.01, 2.625, z)
    scene.box(0.18, 4.59, 0.39, redWood, side * 1.56, 2.29, z + 0.03)
    scene.box(0.045, 4.45, 0.04, brass, side * 1.65, 2.3, z + 0.24)
    scene.box(0.38, 0.22, 0.43, woodLight, side * 1.63, 0.13, z + 0.02)
  }
  scene.box(3.16, 0.75, 0.32, woodDark, 0, 4.88, z)
  scene.box(3.42, 0.15, 0.42, woodLight, 0, 4.53, z + 0.02)
  const frieze = new THREE.Mesh(new THREE.PlaneGeometry(3.18, 0.32), carving)
  frieze.position.set(0, 4.91, z + 0.165)
  scene.world.add(frieze)
  // A closed backing remains visible when this doorway has no folder assigned.
  scene.box(3.1, 4.47, 0.14, woodDark, 0, 2.23, z - 0.14)
  for (const side of [-1, 1]) {
    scene.box(1.39, 4.29, 0.06, redWood, side * 0.73, 2.18, z - 0.045)
    for (const y of [0.38, 1.15, 3.94]) {
      scene.box(1.25, 0.055, 0.08, woodLight, side * 0.73, y, z - 0.025)
    }
  }
}

export function makeWindowMaterial() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  const light = ctx.createLinearGradient(0, 0, 0, 128)
  light.addColorStop(0, '#e8ddc3')
  light.addColorStop(0.55, '#d5c6a6')
  light.addColorStop(1, '#a28e70')
  ctx.fillStyle = light
  ctx.fillRect(0, 0, 256, 128)
  let seed = 41
  for (let i = 0; i < 12000; i++) {
    seed = seed * 16807 % 2147483647
    const x = seed % 256
    seed = seed * 16807 % 2147483647
    ctx.fillStyle = i % 2 ? 'rgba(255,248,215,.09)' : 'rgba(70,49,28,.06)'
    ctx.fillRect(x, seed % 128, 2, 1)
  }
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  return new THREE.MeshStandardMaterial({
    map, emissiveMap: map, emissive: '#fff0cf', emissiveIntensity: 0.78, roughness: 0.98
  })
}

export function addClerestory(scene, parent, width, height, x, y, z) {
  const { wood, woodDark, woodLight, windowPaper } = scene.mats
  scene.box(width, height, 0.055, windowPaper, x, y, z, parent, false)
  for (const edge of [-1, 1]) {
    scene.box(0.11, height + 0.18, 0.15, woodDark, x + edge * width / 2, y, z + 0.06, parent)
    scene.box(width + 0.16, 0.12, 0.16, wood, x, y + edge * height / 2, z + 0.06, parent)
  }
  const columns = Math.round(width / 0.32), rows = Math.max(3, Math.round(height / 0.32))
  for (let col = 1; col < columns; col++) {
    scene.box(col % 4 === 0 ? 0.072 : 0.032, height, 0.075, woodDark,
      x - width / 2 + width * col / columns, y, z + 0.055, parent, false)
  }
  for (let row = 1; row < rows; row++) {
    scene.box(width, 0.033, 0.08, wood, x, y - height / 2 + height * row / rows, z + 0.06, parent, false)
  }
  scene.box(width + 0.12, 0.035, 0.18, woodLight, x, y - height / 2 - 0.07, z + 0.04, parent)
}

export function addTimberBay(scene, wall, x, hasDoor, variant) {
  const { wood, woodDark, woodLight, redWood, carving, carvedPanel } = scene.mats
  // The panel sits behind the doors, so empty door bays remain finished.
  scene.box(4.88, 4.7, 0.07, woodDark, x, 2.58, 0.01, wall, false)
  for (const dx of [-1.55, 0, 1.55]) {
    scene.box(1.52, 3.9, 0.06, wood, x + dx, 2.61, 0.055, wall, false)
  }
  const relief = new THREE.Mesh(new THREE.PlaneGeometry(4.65, 3.9), carvedPanel)
  relief.position.set(x, 2.61, 0.093)
  wall.add(relief)
  for (const dx of [-0.775, 0.775]) {
    scene.box(0.045, 3.9, 0.065, redWood, x + dx, 2.61, 0.10, wall)
  }
  for (const dx of [-2.36, 2.36]) scene.box(0.10, 4.12, 0.14, redWood, x + dx, 2.61, 0.09, wall)
  for (const y of [0.57, 4.65]) scene.box(4.82, 0.12, 0.15, woodLight, x, y, 0.09, wall)
  scene.box(4.7, 0.27, 0.06, carving, x, 4.96, 0.07, wall, false)
  if (hasDoor) {
    for (const dx of [-2.02, 2.02]) {
      scene.box(0.06, 3.8, 0.10, wood, x + dx, 2.61, 0.12, wall)
    }
  }
  scene.box(5.32, 0.24, 0.20, woodDark, x, 5.24, 0.08, wall)
  scene.box(5.25, 0.14, 0.05, carving, x, 5.27, 0.19, wall, false)
  addClerestory(scene, wall, 4.85, 1.48, x, 7.05, 0.04)
  scene.box(5.3, 0.18, 0.2, wood, x, 8.02, 0.06, wall)
  if (variant % 2 === 0) {
    scene.box(4.88, 0.15, 0.12, woodLight, x, 0.56, 0.07, wall)
  }
}

export function addGallery(scene, wall, length, centers) {
  const { wood, woodDark, woodLight, redWood, carving } = scene.mats
  // Local z points into the room from the wall.
  scene.box(length, 0.22, 0.94, woodDark, 0, 5.51, 0.40, wall)
  scene.box(length, 0.20, 0.14, wood, 0, 5.48, 0.88, wall)
  scene.box(length - 0.08, 0.14, 0.035, carving, 0, 5.48, 0.97, wall, false)
  scene.box(length, 0.10, 0.17, woodLight, 0, 5.62, 0.88, wall)
  scene.box(length, 0.09, 0.13, woodLight, 0, 6.33, 0.86, wall)
  scene.box(length, 0.055, 0.10, wood, 0, 5.86, 0.86, wall)
  const count = Math.floor(length / 0.47)
  for (let i = 0; i <= count; i++) {
    const x = -length / 2 + i * length / count
    scene.box(i % 4 === 0 ? 0.10 : 0.045, 0.69, 0.09, wood, x, 5.97, 0.86, wall)
    if (i % 4 === 0) scene.box(0.15, 0.08, 0.15, woodLight, x, 6.37, 0.86, wall)
  }
  // Square fretwork and shaped wooden brackets under the gallery.
  for (let x = -length / 2 + 0.65; x < length / 2 - 0.5; x += 1.4) {
    const pts = [[x - 0.39, 5.89], [x - 0.39, 6.19], [x + 0.05, 6.19],
      [x + 0.05, 6.01], [x + 0.38, 6.01], [x + 0.38, 6.27]]
    for (let j = 1; j < pts.length; j++) {
      scene.line(...pts[j - 1], ...pts[j], 0.88, 0.038, woodLight, wall)
    }
  }
  const outline = new THREE.Shape()
  outline.moveTo(-0.53, 0)
  outline.lineTo(0.53, 0)
  outline.quadraticCurveTo(0.42, -0.12, 0.27, -0.14)
  outline.quadraticCurveTo(0.24, -0.37, 0, -0.49)
  outline.quadraticCurveTo(-0.24, -0.37, -0.27, -0.14)
  outline.quadraticCurveTo(-0.42, -0.12, -0.53, 0)
  const bracket = new THREE.ExtrudeGeometry(outline, {
    depth: 0.10, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018, bevelSegments: 2, curveSegments: 8
  })
  for (const x of centers) {
    const ornament = new THREE.Mesh(bracket.clone(), wood)
    ornament.position.set(x, 5.40, 0.55)
    wall.add(ornament)
    for (const dx of [-0.30, 0.30]) {
      scene.line(x + dx, 5.35, x, 5.01, 0.67, 0.025, woodLight, wall)
    }
    scene.box(0.29, 0.21, 0.74, wood, x, 5.27, 0.33, wall)
    scene.box(0.43, 0.15, 0.85, woodLight, x, 5.39, 0.39, wall)
    const brace = scene.box(0.18, 0.18, 0.78, redWood, x, 5.03, 0.27, wall)
    brace.rotation.x = -0.48
    scene.box(0.40, 0.16, 0.24, woodLight, x, 4.82, 0.08, wall)
  }
  bracket.dispose()
}
