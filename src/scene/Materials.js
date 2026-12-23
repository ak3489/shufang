import * as THREE from 'three'

function canvasMap(width, height, paint, repeat = false, color = true) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d'), width, height)
  const map = new THREE.CanvasTexture(canvas)
  if (color) map.colorSpace = THREE.SRGBColorSpace
  if (repeat) map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.anisotropy = 8
  return map
}

function randomSource(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
}

function noiseGrid(width, height, seed) {
  const random = randomSource(seed)
  const values = Float32Array.from({ length: width * height }, random)
  const at = (x, y) => values[((y % height + height) % height) * width + (x % width + width) % width]
  return (u, v) => {
    const x = u * width, y = v * height
    const ix = Math.floor(x), iy = Math.floor(y)
    let fx = x - ix, fy = y - iy
    fx = fx * fx * (3 - 2 * fx)
    fy = fy * fy * (3 - 2 * fy)
    const a = at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx
    const b = at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx
    return a * (1 - fy) + b * fy
  }
}

function dataMap(width, height, data, color = false) {
  return canvasMap(width, height, (ctx) => {
    const image = ctx.createImageData(width, height)
    image.data.set(data)
    ctx.putImageData(image, 0, 0)
  }, true, color)
}

function normalFromHeight(width, height, values, strength) {
  const pixels = new Uint8ClampedArray(width * height * 4)
  const at = (x, y) => values[((y + height) % height) * width + (x + width) % width]
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength
      const dy = (at(x, y - 1) - at(x, y + 1)) * strength
      const length = Math.hypot(dx, dy, 1)
      const i = (y * width + x) * 4
      pixels[i] = (dx / length * 0.5 + 0.5) * 255
      pixels[i + 1] = (dy / length * 0.5 + 0.5) * 255
      pixels[i + 2] = (1 / length * 0.5 + 0.5) * 255
      pixels[i + 3] = 255
    }
  }
  return dataMap(width, height, pixels)
}

export function rosewoodMaterials() {
  const w = 768, h = 384
  const broad = noiseGrid(5, 17, 41), warp = noiseGrid(9, 13, 91)
  const fiber = noiseGrid(19, 173, 73), random = randomSource(139)
  const height = new Float32Array(w * h)
  const shade = new Float32Array(w * h)
  const rough = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / w, v = y / h
      const bend = (warp(u, v) - 0.5) * 0.035 + Math.sin(u * Math.PI * 2 + v * Math.PI * 4) * 0.012
      const vv = v + bend
      const ring = Math.sin(vv * Math.PI * 2 * 43 + 1.8 * Math.sin(vv * Math.PI * 2 * 7))
      const pore = Math.pow(Math.max(0, fiber(u, vv) - 0.62) / 0.38, 2)
      const grain = broad(u, vv) - 0.5
      const speck = random() - 0.5
      const value = grain * 29 + ring * 4 - pore * 19 + speck * 6
      const i = y * w + x
      shade[i] = value
      height[i] = ring * 0.13 - pore * 0.42 + grain * 0.12 + speck * 0.04
      const r = 150 + pore * 64 - grain * 24
      rough.set([r, r, r, 255], i * 4)
    }
  }
  const normalMap = normalFromHeight(w, h, height, 1.5)
  const roughnessMap = dataMap(w, h, rough)
  const make = (base) => {
    const pixels = new Uint8ClampedArray(w * h * 4)
    for (let i = 0; i < shade.length; i++) {
      pixels[i * 4] = base[0] + shade[i]
      pixels[i * 4 + 1] = base[1] + shade[i] * 0.77
      pixels[i * 4 + 2] = base[2] + shade[i] * 0.53
      pixels[i * 4 + 3] = 255
    }
    const material = new THREE.MeshStandardMaterial({
      map: dataMap(w, h, pixels, true), normalMap, roughnessMap,
      normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.83
    })
    material.userData.grained = true
    return material
  }
  return {
    wood: make([88, 53, 36]), woodLight: make([124, 78, 49]),
    woodDark: make([49, 32, 24]), redWood: make([103, 52, 35])
  }
}

export function polishedStone() {
  const w = 768, h = 768, random = randomSource(91)
  const cloud = noiseGrid(8, 8, 19), vein = noiseGrid(23, 23, 32), fine = noiseGrid(113, 113, 56)
  const pixels = new Uint8ClampedArray(w * h * 4)
  const height = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / w, v = y / h
      const row = Math.floor(v * 4)
      const col = Math.floor(u * 4 + (row % 2) * 0.5)
      const tx = (u * 4 + (row % 2) * 0.5) % 1, ty = (v * 4) % 1
      const edge = Math.min(tx, 1 - tx, ty, 1 - ty)
      const n = cloud(u, v), n2 = vein(u, v), n3 = fine(u, v)
      const marble = Math.pow(Math.max(0, 1 - Math.abs(n * 0.72 + n2 * 0.28 - 0.53) * 30), 3)
      const tile = Math.sin(row * 17.1 + col * 41.7) * 4
      const grout = Math.min(1, edge / 0.012)
      const value = (n - 0.5) * 15 + (n3 - 0.5) * 5 + marble * 11 + tile + (random() - 0.5) * 3
      const i = y * w + x, p = i * 4
      pixels[p] = (75 + value) * grout + 36 * (1 - grout)
      pixels[p + 1] = (73 + value) * grout + 35 * (1 - grout)
      pixels[p + 2] = (69 + value) * grout + 32 * (1 - grout)
      pixels[p + 3] = 255
      height[i] = grout * 0.75 + n3 * 0.035
    }
  }
  return { map: dataMap(w, h, pixels, true), normalMap: normalFromHeight(w, h, height, 1.8) }
}

export function vistaMap(seed) {
  return canvasMap(640, 448, (ctx, w, h) => {
    const random = randomSource(seed)
    const sky = ctx.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, '#b9c8c0')
    sky.addColorStop(0.43, '#e8d9ad')
    sky.addColorStop(0.72, '#b6bf9c')
    sky.addColorStop(1, '#697c64')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = 'rgba(255,231,167,.7)'
    ctx.beginPath()
    ctx.arc(w * (0.67 + random() * 0.16), h * 0.22, 32, 0, Math.PI * 2)
    ctx.fill()
    const colors = ['#b3b9a4', '#9ca88f', '#7e9176', '#647c61', '#485d49']
    colors.forEach((color, layer) => {
      const base = h * (0.41 + layer * 0.12)
      const phase = random() * 6
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(0, h)
      for (let x = 0; x <= w; x += 3) {
        const y = base + Math.sin(x / (38 + layer * 6) + phase) * (30 - layer * 3) +
          Math.sin(x / 18 + phase) * 10 + (random() - 0.5) * 5
        ctx.lineTo(x, y)
      }
      ctx.lineTo(w, h)
      ctx.closePath()
      ctx.fill()
      ctx.save()
      ctx.clip()
      for (let i = 0; i < 550; i++) {
        const x = random() * w, y = base - 40 + random() * (h - base + 40)
        ctx.strokeStyle = i % 2 ? 'rgba(41,64,46,.14)' : 'rgba(228,217,173,.21)'
        ctx.lineWidth = 0.5 + random() * 1.7
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.quadraticCurveTo(x - 4, y + 3, x - 9, y + 7 + random() * 8)
        ctx.stroke()
      }
      ctx.restore()
    })
    function branch(x, y, length, angle, depth) {
      if (!depth) return
      const ex = x + Math.cos(angle) * length, ey = y + Math.sin(angle) * length
      ctx.strokeStyle = '#43543d'
      ctx.lineWidth = depth * depth * 0.53
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo((x + ex) / 2 + 5, (y + ey) / 2, ex, ey)
      ctx.stroke()
      if (depth < 3) {
        for (let i = 0; i < 34; i++) {
          ctx.fillStyle = i % 3 ? 'rgba(59,84,49,.75)' : 'rgba(134,150,82,.78)'
          ctx.beginPath()
          ctx.ellipse(ex + (random() - 0.5) * 34, ey + (random() - 0.5) * 15, 3 + random() * 4, 1.7, -0.2, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      branch(ex, ey, length * 0.72, angle - 0.36 - random() * 0.25, depth - 1)
      branch(ex, ey, length * 0.68, angle + 0.35 + random() * 0.2, depth - 1)
    }
    branch(w * 0.08, h * 1.04, h * 0.19, -1.48, 5)
  })
}

export function bannerMap() {
  return canvasMap(256, 768, (ctx, w, h) => {
    ctx.beginPath()
    ctx.moveTo(7, 0)
    ctx.lineTo(w - 7, 0)
    ctx.lineTo(w - 7, h - 72)
    ctx.lineTo(w / 2, h - 7)
    ctx.lineTo(7, h - 72)
    ctx.closePath()
    ctx.clip()
    const fabric = ctx.createLinearGradient(0, 0, w, 0)
    fabric.addColorStop(0, '#283640')
    fabric.addColorStop(0.28, '#465867')
    fabric.addColorStop(0.53, '#364756')
    fabric.addColorStop(0.8, '#435664')
    fabric.addColorStop(1, '#273641')
    ctx.fillStyle = fabric
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = '#ad915b'
    ctx.lineWidth = 3
    for (const inset of [16, 24]) {
      ctx.beginPath()
      ctx.moveTo(inset, 8)
      ctx.lineTo(inset, h - 84)
      ctx.lineTo(w / 2, h - 25 - inset / 2)
      ctx.lineTo(w - inset, h - 84)
      ctx.lineTo(w - inset, 8)
      ctx.stroke()
    }
    ctx.save()
    ctx.translate(w / 2, h * 0.38)
    for (const r of [48, 55, 67, 76]) {
      ctx.lineWidth = r === 55 ? 4 : 2
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, Math.PI * 2)
      ctx.stroke()
    }
    for (let i = 0; i < 12; i++) {
      ctx.save()
      ctx.rotate(i * Math.PI / 6)
      ctx.beginPath()
      ctx.moveTo(0, -58)
      ctx.lineTo(5, -65)
      ctx.lineTo(0, -71)
      ctx.lineTo(-5, -65)
      ctx.closePath()
      ctx.stroke()
      ctx.restore()
    }
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(0, 0, 38, -Math.PI / 2, Math.PI / 2)
    ctx.arc(0, 19, 19, Math.PI / 2, -Math.PI / 2, true)
    ctx.arc(0, -19, 19, Math.PI / 2, -Math.PI / 2)
    ctx.stroke()
    for (const y of [-19, 19]) {
      ctx.beginPath()
      ctx.arc(0, y, 4, 0, Math.PI * 2)
      ctx.fillStyle = '#ad915b'
      ctx.fill()
    }
    ctx.restore()
    for (const y of [120, 510, 575, 640]) {
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(46, y)
      ctx.bezierCurveTo(76, y - 27, 91, y + 22, 118, y)
      ctx.bezierCurveTo(145, y - 22, 166, y + 27, 207, y)
      ctx.stroke()
    }
    ctx.fillStyle = 'rgba(226,205,157,.045)'
    for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1)
  })
}

export function carvedWoodMap() {
  return canvasMap(1024, 192, (ctx, w, h) => {
    const random = randomSource(92)
    const base = ctx.createLinearGradient(0, 0, 0, h)
    base.addColorStop(0, '#795038')
    base.addColorStop(0.15, '#5f3826')
    base.addColorStop(0.8, '#563323')
    base.addColorStop(1, '#382217')
    ctx.fillStyle = base
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 12500; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(217,163,95,.075)' : 'rgba(29,17,10,.12)'
      ctx.fillRect(random() * w, random() * h, 2 + random() * 13, 1)
    }
    const motif = () => {
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.bezierCurveTo(18, -28, 41, -40, 69, -27)
      ctx.bezierCurveTo(97, -13, 75, 13, 58, 2)
      ctx.bezierCurveTo(45, -8, 58, -19, 69, -12)
      ctx.moveTo(0, 0)
      ctx.bezierCurveTo(24, 31, 53, 39, 85, 24)
      ctx.bezierCurveTo(110, 12, 112, -7, 128, 0)
      ctx.moveTo(25, 6)
      ctx.bezierCurveTo(25, 21, 43, 25, 55, 23)
      ctx.moveTo(90, -12)
      ctx.bezierCurveTo(97, -29, 110, -33, 122, -26)
    }
    for (let x = 0; x < w; x += 128) {
      ctx.save()
      ctx.translate(x, h / 2)
      ctx.scale(1, 1.2)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      motif()
      ctx.strokeStyle = '#2c1b13'
      ctx.lineWidth = 9
      ctx.stroke()
      ctx.translate(-1, -2)
      motif()
      ctx.strokeStyle = '#a77d4c'
      ctx.lineWidth = 4
      ctx.stroke()
      ctx.translate(-1, -1)
      motif()
      ctx.strokeStyle = 'rgba(224,175,102,.68)'
      ctx.lineWidth = 1.5
      ctx.stroke()
      ctx.restore()
    }
    for (const y of [8, 15, h - 15, h - 8]) {
      ctx.strokeStyle = y === 8 || y === h - 15 ? '#ac8251' : '#382219'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(w, y)
      ctx.stroke()
    }
  })
}

export function windowLightMap() {
  return canvasMap(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#ffd49a'
    ctx.fillRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'destination-out'
    for (let x = 0; x <= w; x += 85) ctx.fillRect(x - 3, 0, 6, h)
    for (let y = 0; y <= h; y += 64) ctx.fillRect(0, y - 3, w, 6)
    ctx.globalCompositeOperation = 'destination-in'
    const fade = ctx.createRadialGradient(w / 2, h / 2, h * 0.12, w / 2, h / 2, w * 0.54)
    fade.addColorStop(0, 'rgba(255,255,255,.8)')
    fade.addColorStop(0.65, 'rgba(255,255,255,.45)')
    fade.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = fade
    ctx.fillRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'source-over'
  })
}

export function pageEdgeMap() {
  return canvasMap(128, 256, (ctx, w, h) => {
    const random = randomSource(312)
    ctx.fillStyle = '#c7ad7e'
    ctx.fillRect(0, 0, w, h)
    for (let y = 0; y < h; y += 2) {
      ctx.fillStyle = 'rgba(91,65,36,' + (0.07 + random() * 0.17) + ')'
      ctx.fillRect(0, y, w, 1)
    }
  })
}

export function clothWeaveMap() {
  return canvasMap(256, 256, (ctx, w, h) => {
    const random = randomSource(57)
    ctx.fillStyle = '#e4d9c3'
    ctx.fillRect(0, 0, w, h)
    for (let y = 0; y < h; y += 3) {
      ctx.fillStyle = 'rgba(64,43,29,' + (0.045 + random() * 0.05) + ')'
      ctx.fillRect(0, y, w, 1)
    }
    for (let x = 0; x < w; x += 4) {
      ctx.fillStyle = 'rgba(255,249,228,.12)'
      ctx.fillRect(x, 0, 1, h)
    }
  }, true)
}

export function clothSpine(title, color, variant) {
  return canvasMap(192, 448, (ctx, w, h) => {
    const random = randomSource(31 + variant * 13)
    ctx.fillStyle = color
    ctx.fillRect(0, 0, w, h)
    const shade = ctx.createLinearGradient(0, 0, w, 0)
    shade.addColorStop(0, 'rgba(12,9,7,.55)')
    shade.addColorStop(0.15, 'rgba(235,204,152,.12)')
    shade.addColorStop(0.72, 'rgba(20,13,9,.02)')
    shade.addColorStop(1, 'rgba(12,9,7,.43)')
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, w, h)
    for (let y = 0; y < h; y += 3) {
      ctx.fillStyle = 'rgba(241,221,184,' + (0.035 + random() * 0.035) + ')'
      ctx.fillRect(0, y, w, 1)
    }
    for (let x = 1; x < w; x += 4) {
      ctx.fillStyle = 'rgba(19,13,9,.08)'
      ctx.fillRect(x, 0, 1, h)
    }
    ctx.strokeStyle = 'rgba(224,188,116,.9)'
    ctx.lineWidth = 4
    for (const y of [14, 24, h - 25, h - 15]) {
      ctx.beginPath()
      ctx.moveTo(5, y)
      ctx.lineTo(w - 5, y)
      ctx.stroke()
    }
    const label = variant % 4 !== 1
    if (label) {
      ctx.fillStyle = variant % 3 ? '#d6b47e' : '#e4ca98'
      ctx.fillRect(54, 52, 84, 302)
      ctx.strokeStyle = '#9a743f'
      ctx.lineWidth = 2
      ctx.strokeRect(59, 57, 74, 292)
    }
    const full = String(title || '书卷')
    const volume = full.match(/[·\s]*(卷[一二三四五六七八九十百千万0-9]+|[上中下]卷|[上中下]册)$/u)
    const chars = Array.from(volume ? full.slice(0, volume.index) : full)
    const shown = chars.length > 12 ? [...chars.slice(0, 9), '…', chars.at(-1)] : chars
    const columns = shown.length > 6 ? [shown.slice(0, Math.ceil(shown.length / 2)), shown.slice(Math.ceil(shown.length / 2))] : [shown]
    ctx.fillStyle = label ? '#37271a' : '#e1c18a'
    ctx.font = '600 ' + (columns.length > 1 ? 27 : 34) + 'px "SimSun", "Microsoft YaHei", serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    columns.forEach((column, col) => {
      const x = columns.length === 1 ? w / 2 : col === 0 ? 115 : 78
      const gap = Math.min(43, 244 / Math.max(1, column.length))
      column.forEach((char, row) => ctx.fillText(char, x, 200 + (row - (column.length - 1) / 2) * gap))
    })
    ctx.fillStyle = '#a65e3a'
    ctx.fillRect(83, 369, 26, 25)
    ctx.fillStyle = '#e0bd83'
    ctx.font = '16px serif'
    ctx.fillText('藏', 96, 382)
    if (volume) {
      ctx.fillStyle = '#e0bd83'
      ctx.font = '600 20px "SimSun", serif'
      ctx.fillText(volume[1], 96, 407)
    }
  })
}

export function createSpineAtlas(books, colors) {
  const size = 2048, cellW = 128, cellH = 320, cols = 16, perAtlas = 96, pad = 4
  const atlases = []
  const slots = []
  for (let start = 0; start < books.length; start += perAtlas) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d')
    const map = new THREE.CanvasTexture(canvas)
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 8
    const material = new THREE.MeshStandardMaterial({ map, roughness: 0.87 })
    atlases.push(material)
    for (let local = 0; local < perAtlas && start + local < books.length; local++) {
      const index = start + local
      const x = (local % cols) * cellW + pad, y = Math.floor(local / cols) * cellH + pad
      const width = cellW - pad * 2, height = cellH - pad * 2
      const spine = clothSpine(books[index].title, colors[index % colors.length], index)
      ctx.drawImage(spine.image, x, y, width, height)
      spine.dispose()
      slots.push({ material, u: x / size, v: 1 - (y + height) / size, w: width / size, h: height / size })
    }
    map.needsUpdate = true
  }
  return { atlases, slots }
}
