import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createSpineAtlas, pageEdgeMap, clothWeaveMap, carvedWoodMap, windowLightMap } from './Materials'
import { createTimberFloor } from './TimberFloor'
import { architecturalMaterials } from './ArchitecturalMaterials'
import { createLibraryEnvironment } from './LibraryEnvironment'
import { createSpiritOrb } from './SpiritOrb'
import { addDoorPlaque, buildTimberDoor } from './TimberDoor'
import { addRearFrame, makeWindowMaterial, makeCarvedPanelMaterial, addClerestory, addTimberBay, addGallery } from './TimberArchitecture'
import { addHallDetails, addDeskDetails } from './HallDetails'
import { SHELF_BOOK_SLOTS, SHELF_CASE_FACES, SHELF_WINDOW_BOOKS, shelfDemand, shelfSlot } from '../shelfLayout'
import { DOOR_ANCHORS } from '../doorLayout'

// 所有建筑、表面和书卷都在场景中单独构建。
const ROOM = { x: 10.5, z: 14, height: 8.6, eye: 1.62 }
// 六座四面书柜，分三排摆在正厅两侧。
const CASES = [
  ...[4.2, -2.6, -9.4].flatMap((z) => [
    { x: -4.4, z },
    { x: 4.4, z }
  ])
]
const FACE_ANGLES = Array.from({ length: SHELF_CASE_FACES }, (_, i) => -i * Math.PI / 2)
const SHELVES = [0.53, 1.65, 2.77]
const BOOK_SPACING = 0.20
const BOOK_FRONT_Z = 0.90
// 书格贴在外圈，书组从柜体中心沿各自面朝外偏移同样距离。
const FACE_SHIFT = SHELF_BOOK_SLOTS * BOOK_SPACING / 2 + 0.72 - 0.93
const BOOK_COLORS = ['#37485e', '#4a362b', '#5e4832', '#35564f', '#6b3836', '#604c32', '#3d3a46']

function surface(width, height, paint, repeat) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d'), width, height)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  if (repeat) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping
    texture.repeat.set(repeat[0], repeat[1])
  }
  return texture
}

function tileSurface() {
  return surface(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#464c46'
    ctx.fillRect(0, 0, w, h)
    const tones = ['#697069', '#626b64', '#70766d', '#656d65', '#6b7168']
    for (let row = 0; row < 4; row++) {
      for (let col = -1; col < 4; col++) {
        const x = col * 128 + (row % 2) * 64
        const y = row * 128
        ctx.fillStyle = tones[(row * 3 + col + 5) % tones.length]
        ctx.fillRect(x + 2, y + 2, 124, 124)
        ctx.strokeStyle = 'rgba(215,220,197,.19)'
        ctx.lineWidth = 2
        ctx.strokeRect(x + 5, y + 5, 118, 118)
      }
    }
    let seed = 19
    for (let i = 0; i < 9000; i++) {
      seed = (seed * 16807) % 2147483647
      const x = seed % w
      seed = (seed * 16807) % 2147483647
      ctx.fillStyle = i % 2 ? 'rgba(24,34,29,.08)' : 'rgba(226,222,197,.10)'
      ctx.fillRect(x, seed % h, 2, 1)
    }
  }, [5, 7])
}

function grainSurface(base, isWood = false) {
  return surface(512, 512, (ctx, w, h) => {
    const image = ctx.createImageData(w, h)
    const rgb = base.match(/\w\w/g).map((part) => parseInt(part, 16))
    let seed = 147
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        seed = (seed * 16807) % 2147483647
        const noise = (seed / 2147483647 - 0.5) * (isWood ? 9 : 10)
        const grain = isWood
          ? Math.sin(x * 0.19 + Math.sin(y * 0.016) * 2.8) * 3 +
            Math.sin(x * 0.051 + Math.sin(y * 0.009) * 2) * 3
          : Math.sin(x * 0.035 + Math.sin(y * 0.028)) * 1.7
        const p = (y * w + x) * 4
        for (let c = 0; c < 3; c++) image.data[p + c] = rgb[c] + noise + grain
        image.data[p + 3] = 255
      }
    }
    ctx.putImageData(image, 0, 0)
  }, [1, 1])
}

function runnerSurface() {
  return surface(256, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#435d51'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = '#b9a779'
    ctx.lineWidth = 3
    ctx.strokeRect(10, 8, w - 20, h - 16)
    ctx.lineWidth = 1
    ctx.strokeRect(18, 16, w - 36, h - 32)
    for (let y = 100; y < h; y += 150) {
      ctx.save()
      ctx.translate(w / 2, y)
      ctx.rotate(Math.PI / 4)
      ctx.strokeRect(-23, -23, 46, 46)
      ctx.strokeRect(-13, -13, 26, 26)
      ctx.beginPath()
      ctx.moveTo(-32, 0)
      ctx.quadraticCurveTo(0, -36, 32, 0)
      ctx.quadraticCurveTo(0, 36, -32, 0)
      ctx.stroke()
      ctx.restore()
    }
    ctx.fillStyle = 'rgba(245,233,203,.035)'
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1)
  })
}

function contactMap() {
  return surface(128, 128, (ctx, w, h) => {
    const shade = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
    shade.addColorStop(0, 'rgba(0,0,0,.66)')
    shade.addColorStop(0.55, 'rgba(0,0,0,.42)')
    shade.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, w, h)
  })
}

function shaftMap() {
  return surface(128, 512, (ctx, w, h) => {
    const across = ctx.createLinearGradient(0, 0, w, 0)
    across.addColorStop(0, 'rgba(255,220,166,0)')
    across.addColorStop(0.3, 'rgba(255,220,166,.6)')
    across.addColorStop(0.5, 'rgba(255,220,166,.9)')
    across.addColorStop(0.7, 'rgba(255,220,166,.6)')
    across.addColorStop(1, 'rgba(255,220,166,0)')
    ctx.fillStyle = across
    ctx.fillRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'destination-in'
    const along = ctx.createLinearGradient(0, 0, 0, h)
    along.addColorStop(0, 'rgba(255,255,255,0)')
    along.addColorStop(0.15, 'rgba(255,255,255,.85)')
    along.addColorStop(0.65, 'rgba(255,255,255,.5)')
    along.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = along
    ctx.fillRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'source-over'
  })
}

function scrollPainting() {
  return surface(384, 640, (ctx, w, h) => {
    let seed = 481
    const random = () => {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
    const paper = ctx.createLinearGradient(0, 0, w, h)
    paper.addColorStop(0, '#d6c6a5')
    paper.addColorStop(0.55, '#e0d1b1')
    paper.addColorStop(1, '#bdaa86')
    ctx.fillStyle = paper
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 18000; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(73,61,41,.045)' : 'rgba(255,239,196,.09)'
      ctx.fillRect(random() * w, random() * h, 1, 2)
    }
    ctx.fillStyle = 'rgba(151,87,60,.6)'
    ctx.beginPath()
    ctx.arc(284, 101, 25, 0, Math.PI * 2)
    ctx.fill()
    const layers = [
      [236, 55, '#a3ad9b'], [310, 71, '#839486'], [384, 64, '#697f70'],
      [479, 53, '#526958'], [559, 37, '#394e42']
    ]
    layers.forEach(([base, amplitude, color], layer) => {
      const ridge = []
      for (let x = 0; x <= w; x += 4) {
        const y = base + Math.sin(x / (29 + layer * 4) + layer * 1.7) * amplitude * 0.55 +
          Math.sin(x / 13 + layer) * amplitude * 0.22 + (random() - 0.5) * 9
        ridge.push([x, y])
      }
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(0, h)
      ridge.forEach(([x, y]) => ctx.lineTo(x, y))
      ctx.lineTo(w, h)
      ctx.closePath()
      ctx.fillStyle = color
      ctx.fill()
      ctx.clip()
      for (let i = 0; i < 100; i++) {
        const x = random() * w
        const y = base - amplitude + random() * (h - base + amplitude)
        ctx.strokeStyle = i % 3 ? 'rgba(41,59,48,.12)' : 'rgba(216,209,169,.18)'
        ctx.lineWidth = 0.6 + random() * 2.3
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.quadraticCurveTo(x - 6, y + 10, x - 9 - random() * 15, y + 18 + random() * 22)
        ctx.stroke()
      }
      ctx.restore()
    })
    for (const y of [337, 425, 506]) {
      const mist = ctx.createLinearGradient(0, y - 8, 0, y + 12)
      mist.addColorStop(0, 'rgba(220,210,176,0)')
      mist.addColorStop(0.5, 'rgba(220,210,176,.37)')
      mist.addColorStop(1, 'rgba(220,210,176,0)')
      ctx.fillStyle = mist
      ctx.fillRect(0, y - 8, w, 20)
    }
    for (let tree = 0; tree < 9; tree++) {
      const x = 18 + tree * 11 + random() * 9
      const bottom = 588 + random() * 23
      const size = 25 + random() * 39
      ctx.strokeStyle = 'rgba(36,52,42,.8)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(x, bottom)
      ctx.lineTo(x + 2, bottom - size)
      ctx.stroke()
      for (let j = 1; j <= 4; j++) {
        const y = bottom - size + j * size * 0.17
        const spread = j * size * 0.095
        ctx.beginPath()
        ctx.moveTo(x - spread, y + 3)
        ctx.quadraticCurveTo(x, y - 7, x + spread, y + 2)
        ctx.stroke()
      }
    }
    ctx.fillStyle = 'rgba(68,65,47,.8)'
    ctx.font = '19px "KaiTi", "SimSun", serif'
    ctx.textAlign = 'center'
    Array.from('溪山清远').forEach((char, i) => ctx.fillText(char, 39, 57 + i * 21))
    ctx.fillStyle = '#934d3e'
    ctx.fillRect(28, 141, 22, 23)
    ctx.fillStyle = '#e1c7a3'
    ctx.font = '16px "KaiTi", serif'
    ctx.fillText('印', 39, 158)
  })
}

function glazeSurface() {
  return surface(256, 256, (ctx, w, h) => {
    const glaze = ctx.createLinearGradient(0, 0, 0, h)
    glaze.addColorStop(0, '#789c89')
    glaze.addColorStop(0.42, '#a1b39a')
    glaze.addColorStop(1, '#557661')
    ctx.fillStyle = glaze
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = 'rgba(49,82,63,.55)'
    ctx.lineWidth = 2
    for (const y of [26, 32, 181, 188, 214]) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(w, y)
      ctx.stroke()
    }
    for (let x = 0; x < w; x += 32) {
      ctx.beginPath()
      ctx.moveTo(x, 150)
      ctx.bezierCurveTo(x + 3, 119, x + 12, 104, x + 16, 88)
      ctx.bezierCurveTo(x + 20, 104, x + 29, 119, x + 32, 150)
      ctx.stroke()
    }
  })
}

function spineSurface(title, color) {
  return surface(192, 448, (ctx, w, h) => {
    const shade = ctx.createLinearGradient(0, 0, w, 0)
    shade.addColorStop(0, 'rgba(32,20,14,.35)')
    shade.addColorStop(0.16, color)
    shade.addColorStop(0.8, color)
    shade.addColorStop(1, 'rgba(30,18,12,.3)')
    ctx.fillStyle = color
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = 'rgba(238,217,171,.07)'
    ctx.lineWidth = 1
    for (let y = 3; y < h; y += 4) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(w, y + 1)
      ctx.stroke()
    }
    ctx.fillStyle = '#ead6aa'
    ctx.fillRect(32, 39, 128, 334)
    ctx.strokeStyle = '#9a7950'
    ctx.lineWidth = 3
    ctx.strokeRect(38, 45, 116, 322)
    ctx.strokeStyle = 'rgba(225,197,143,.8)'
    ctx.lineWidth = 3
    for (const y of [13, 24, 415, 428]) {
      ctx.beginPath()
      ctx.moveTo(5, y)
      ctx.lineTo(w - 5, y + 2)
      ctx.stroke()
    }
    const full = String(title || '书卷')
    const volume = full.match(/[·\s]*(卷[一二三四五六七八九十百千万0-9]+|[上中下]卷|[上中下]册|第[一二三四五六七八九十百千万0-9]+[卷册部])$/)
    const main = volume ? full.slice(0, volume.index).replace(/[·\s]+$/, '') : full
    const characters = Array.from(main || '书卷')
    ctx.fillStyle = '#30251b'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    if (characters.length <= 5) {
      ctx.font = '700 45px "Microsoft YaHei", "SimSun", sans-serif'
      const top = 205 - (characters.length - 1) * 26
      characters.forEach((char, i) => ctx.fillText(char, w / 2, top + i * 52))
    } else {
      const chars = characters.length > 10
        ? [...characters.slice(0, 8), '…', characters.at(-1)] : characters
      const columns = [chars.slice(0, 5), chars.slice(5)]
      ctx.font = '700 38px "Microsoft YaHei", "SimSun", sans-serif'
      columns.forEach((column, col) => {
        const top = 205 - (column.length - 1) * 24
        column.forEach((char, row) => ctx.fillText(char, col ? 72 : 120, top + row * 48))
      })
    }
    if (volume) {
      ctx.fillStyle = '#f0dcb5'
      ctx.font = '700 30px "Microsoft YaHei", "SimSun", sans-serif'
      ctx.fillText(volume[1], w / 2, 393, w - 24)
    }
  })
}

function plaqueSurface(title) {
  return surface(512, 160, (ctx, w, h) => {
    const lacquer = ctx.createLinearGradient(0, 0, w, h)
    lacquer.addColorStop(0, '#503525')
    lacquer.addColorStop(0.52, '#38271d')
    lacquer.addColorStop(1, '#473023')
    ctx.fillStyle = lacquer
    ctx.fillRect(0, 0, w, h)
    for (let y = 3; y < h; y += 3) {
      ctx.fillStyle = y % 2 ? 'rgba(227,180,118,.055)' : 'rgba(15,9,5,.06)'
      ctx.fillRect(0, y, w, 1)
    }
    ctx.strokeStyle = '#b79158'
    ctx.lineWidth = 3
    ctx.strokeRect(8, 8, w - 16, h - 16)
    ctx.lineWidth = 1
    ctx.strokeRect(18, 18, w - 36, h - 36)
    ctx.fillStyle = '#f0d6a1'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const chars = Array.from(String(title || '书阁'))
    const lines = chars.length <= 8 ? [chars] : [
      chars.slice(0, Math.ceil(Math.min(chars.length, 20) / 2)),
      chars.slice(Math.ceil(Math.min(chars.length, 20) / 2), 20)
    ]
    if (chars.length > 20) lines[1][lines[1].length - 1] = '…'
    const size = lines.length === 1 ? Math.min(66, 410 / Math.max(2, lines[0].length)) : 43
    ctx.font = '700 ' + size + 'px "SimSun", "Microsoft YaHei", serif'
    lines.forEach((line, i) => ctx.fillText(line.join(''), w / 2, h / 2 + (i - (lines.length - 1) / 2) * 53, w - 50))
  })
}

function carvingSurface() {
  return surface(512, 96, (ctx, w, h) => {
    ctx.fillStyle = '#563727'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = '#a98250'
    ctx.lineWidth = 2
    ctx.strokeRect(4, 6, w - 8, h - 12)
    ctx.beginPath()
    ctx.moveTo(5, 48)
    for (let x = 0; x < w; x += 64) {
      ctx.bezierCurveTo(x + 12, 15, x + 22, 15, x + 32, 48)
      ctx.bezierCurveTo(x + 42, 81, x + 52, 81, x + 64, 48)
    }
    ctx.stroke()
    ctx.strokeStyle = '#d0aa70'
    for (let x = 32; x < w; x += 64) {
      ctx.beginPath()
      ctx.moveTo(x, 36)
      ctx.lineTo(x + 8, 48)
      ctx.lineTo(x, 60)
      ctx.lineTo(x - 8, 48)
      ctx.closePath()
      ctx.stroke()
    }
  })
}

function ceilingSurface() {
  return surface(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#78634d'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#6a5744'
    ctx.fillRect(16, 16, w - 32, h - 32)
    ctx.strokeStyle = '#927351'
    ctx.lineWidth = 4
    ctx.strokeRect(12, 12, w - 24, h - 24)
    ctx.lineWidth = 2
    ctx.strokeRect(26, 26, w - 52, h - 52)
    ctx.save()
    ctx.translate(w / 2, h / 2)
    ctx.strokeStyle = '#997b55'
    for (let i = 0; i < 8; i++) {
      ctx.save()
      ctx.rotate(i * Math.PI / 4)
      ctx.beginPath()
      ctx.moveTo(0, -18)
      ctx.bezierCurveTo(-30, -50, -29, -92, 0, -119)
      ctx.bezierCurveTo(29, -92, 30, -50, 0, -18)
      ctx.stroke()
      ctx.restore()
    }
    ctx.beginPath()
    ctx.arc(0, 0, 19, 0, Math.PI * 2)
    ctx.stroke()
    for (const x of [-1, 1]) {
      for (const y of [-1, 1]) {
        ctx.save()
        ctx.scale(x, y)
        ctx.beginPath()
        ctx.moveTo(145, 207)
        ctx.quadraticCurveTo(190, 204, 207, 145)
        ctx.lineTo(207, 207)
        ctx.closePath()
        ctx.stroke()
        ctx.restore()
      }
    }
    ctx.restore()
  })
}

function medallionSurface() {
  return surface(512, 512, (ctx, w, h) => {
    ctx.save()
    ctx.translate(w / 2, h / 2)
    ctx.strokeStyle = '#ad986b'
    for (const r of [242, 231, 206, 197, 45, 37]) {
      ctx.lineWidth = r === 231 || r === 197 ? 2 : 4
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, Math.PI * 2)
      ctx.stroke()
    }
    for (let i = 0; i < 24; i++) {
      ctx.save()
      ctx.rotate(i * Math.PI / 12)
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(-10, -211)
      ctx.lineTo(0, -225)
      ctx.lineTo(10, -211)
      ctx.stroke()
      ctx.restore()
    }
    for (let i = 0; i < 12; i++) {
      ctx.save()
      ctx.rotate(i * Math.PI / 6)
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(0, -49)
      ctx.bezierCurveTo(-35, -90, -26, -146, 0, -181)
      ctx.bezierCurveTo(26, -146, 35, -90, 0, -49)
      ctx.stroke()
      ctx.restore()
    }
    ctx.restore()
  })
}

function mergeGroup(root) {
  root.updateWorldMatrix(true, true)
  const inverse = root.matrixWorld.clone().invert()
  const groups = new Map()
  const originals = new Set()
  root.traverse((object) => {
    if (!object.isMesh) return
    const key = object.material.uuid + ':' + object.castShadow + ':' + object.receiveShadow
    if (!groups.has(key)) groups.set(key, {
      material: object.material, cast: object.castShadow, receive: object.receiveShadow, parts: []
    })
    const geometry = object.geometry.clone()
    geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, object.matrixWorld))
    groups.get(key).parts.push(geometry)
    originals.add(object.geometry)
  })
  root.clear()
  for (const group of groups.values()) {
    const mixed = group.parts.some((part) => !!part.index !== !!group.parts[0].index)
    const parts = mixed ? group.parts.map((part) => part.index ? part.toNonIndexed() : part) : group.parts
    const geometry = mergeGeometries(parts, false)
    if (mixed) parts.forEach((part) => { if (!group.parts.includes(part)) part.dispose() })
    group.parts.forEach((part) => part.dispose())
    if (!geometry) throw new Error('无法合并建筑表面')
    const mesh = new THREE.Mesh(geometry, group.material)
    mesh.castShadow = group.cast
    mesh.receiveShadow = group.receive
    root.add(mesh)
  }
  originals.forEach((geometry) => geometry.dispose())
}

function disposeBranch(root, shared = new Set()) {
  const geometries = new Set()
  const materials = new Set()
  root.traverse((object) => {
    if (object.geometry) geometries.add(object.geometry)
    const list = Array.isArray(object.material) ? object.material : [object.material]
    list.filter(Boolean).forEach((material) => {
      if (!shared.has(material)) materials.add(material)
    })
  })
  geometries.forEach((geometry) => geometry.dispose())
  materials.forEach((material) => {
    material.map?.dispose()
    material.dispose()
  })
}

function emptyGroup(group, shared) {
  while (group.children.length) {
    const child = group.children[0]
    group.remove(child)
    disposeBranch(child, shared)
  }
}

export class LibraryScene {
  constructor(canvas, { onHover = () => {}, onPick = () => {}, onLoadProgress = () => {}, onShelfProgress = () => {} } = {}) {
    this.canvas = canvas
    this.onHover = onHover
    this.onPick = onPick
    this.onShelfProgress = onShelfProgress
    this.paused = false
    this.initializing = true
    this.keys = new Set()
    this.virtualMove = { x: 0, y: 0 }
    this.pointer = new THREE.Vector2(0, 0)
    this.pointerInside = false
    this.raycaster = new THREE.Raycaster()
    this.raycaster.far = 14
    this.targets = []
    this.hovered = null
    this.lift = null
    this.yaw = 0
    this.pitch = 0
    this.clock = new THREE.Clock()

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance'
    })
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6))

    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color('#b8ad96')
    this.scene.fog = new THREE.Fog('#b8ad96', 42, 85)
    this.environmentTarget = createLibraryEnvironment(this.renderer)
    this.scene.environment = this.environmentTarget.texture
    this.scene.environmentIntensity = 0.5
    this.camera = new THREE.PerspectiveCamera(68, 1, 0.08, 90)
    this.world = new THREE.Group()
    this.scene.add(this.world)

    const standard = (color, options = {}) => new THREE.MeshStandardMaterial({
      color, roughness: 0.82, ...options
    })
    let materialsLoaded
    this.materialsReady = new Promise((resolve) => { materialsLoaded = resolve })
    const architecture = architecturalMaterials(() => {
      this.needsRender = true
      if (this.floorReflection) this.floorReflection.userData.dirty = true
      materialsLoaded()
    }, onLoadProgress)
    this.floorMaps = architecture.timber
    this.mats = {
      plaster: standard('#ffffff', { map: grainSurface('#cfc3aa') }),
      plasterShade: standard('#bbae94'),
      ...architecture.wood,
      windowPaper: makeWindowMaterial(),
      roof: standard('#513528', { roughness: 0.68 }),
      lattice: standard('#4e382b'),
      brass: standard('#caa357', { metalness: 0.82, roughness: 0.3 }),
      celadon: standard('#82988a', { emissive: '#526659', emissiveIntensity: 0.13 }),
      paper: standard('#e6c18b', { map: grainSurface('#e6c18b'), emissive: '#ba7730', emissiveIntensity: 0.35 }),
      pages: standard('#d6c9a9'),
      glaze: standard('#ffffff', { map: glazeSurface(), roughness: 0.26, metalness: 0.08 }),
      carving: standard('#ffffff', { map: carvedWoodMap(), roughness: 0.72 }),
      carvedPanel: makeCarvedPanelMaterial(),
      ceiling: standard('#ffffff', { map: ceilingSurface(), roughness: 0.8, emissive: '#334038', emissiveIntensity: 0.12 }),
      runner: standard('#ffffff', { map: runnerSurface(), roughness: 0.96 }),
      contact: new THREE.MeshBasicMaterial({ map: contactMap(), transparent: true, depthWrite: false }),
      shaft: new THREE.MeshBasicMaterial({ map: shaftMap(), transparent: true, opacity: 0.045,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      sunlight: new THREE.MeshBasicMaterial({
        map: windowLightMap(), transparent: true, opacity: 0.16,
        blending: THREE.AdditiveBlending, depthWrite: false
      }),
      paperEdges: standard('#ffffff', { map: pageEdgeMap(), roughness: 0.88 })
    }
    this.clothMap = clothWeaveMap()
    this.sharedMaterials = new Set(Object.values(this.mats).flat())
    this.bookCovers = BOOK_COLORS.map((color) => new THREE.MeshStandardMaterial({
      color, map: this.clothMap, roughness: 0.88
    }))
    this.bookCovers.forEach((material) => this.sharedMaterials.add(material))
    this.bookGroup = new THREE.Group()
    this.doorGroup = new THREE.Group()
    this.recentGroup = new THREE.Group()
    this.world.add(this.bookGroup, this.doorGroup, this.recentGroup)

    this.buildRoom()
    addRearFrame(this)
    addHallDetails(this)
    this.buildShelves()
    this.buildFurniture()
    this.buildRecentCase()
    this.world.remove(this.bookGroup, this.doorGroup, this.recentGroup)
    mergeGroup(this.world)
    this.world.add(this.bookGroup, this.doorGroup, this.recentGroup)
    this.floorReflection = createTimberFloor(ROOM.x * 2 + 4, ROOM.z * 2 + 12, this.floorMaps)
    this.floorReflection.position.z = -2
    this.world.add(this.floorReflection)
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.x * 2 + 4, ROOM.z * 2 + 12),
      new THREE.ShadowMaterial({ opacity: 0.2, depthWrite: false }))
    shadow.rotation.x = -Math.PI / 2
    shadow.position.set(0, 0.008, -2)
    shadow.receiveShadow = true
    this.world.add(shadow)
    this.hoverMarker = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
      new THREE.LineBasicMaterial({ color: '#e5be75', transparent: true, opacity: 0.8 })
    )
    this.hoverMarker.visible = false
    this.world.add(this.hoverMarker)
    this.buildLights()
    this.renderer.shadowMap.autoUpdate = false
    this.renderer.shadowMap.needsUpdate = true
    this.lastRender = 0
    this.roomSignGroup = new THREE.Group()
    this.world.add(this.roomSignGroup)
    this.buildEntrance()
    this.spiritOrb = createSpiritOrb(this, mergeGroup)
    this.setRoomName('藏书正厅', true)
    this.resetPosition()
    this.bindEvents()
    this.resize()
    this.frame()
  }

  box(w, h, d, material, x, y, z, parent = this.world, cast = true) {
    const geometry = new THREE.BoxGeometry(w, h, d)
    if (material.userData?.grained) {
      const position = geometry.attributes.position, normal = geometry.attributes.normal, uv = geometry.attributes.uv
      const sizes = [w, h, d], offset = [x, y, z]
      for (let i = 0; i < position.count; i++) {
        const coords = [position.getX(i), position.getY(i), position.getZ(i)]
        const n = [normal.getX(i), normal.getY(i), normal.getZ(i)]
        const axes = [0, 1, 2].filter((axis) => Math.abs(n[axis]) < 0.5).sort((a, b) => sizes[b] - sizes[a])
          if (material.userData.photoWood) {
            uv.setXY(i, (coords[axes[1]] + offset[axes[1]]) / 0.9, (coords[axes[0]] + offset[axes[0]]) / 2.7)
          } else {
            uv.setXY(i, (coords[axes[0]] + offset[axes[0]]) / 2.7, (coords[axes[1]] + offset[axes[1]]) / 0.9)
          }
      }
    }
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    mesh.castShadow = cast
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }

  line(x1, y1, x2, y2, z, width, material, parent) {
    const dx = x2 - x1
    const dy = y2 - y1
    const line = this.box(Math.hypot(dx, dy), width, width, material,
      (x1 + x2) / 2, (y1 + y2) / 2, z, parent, false)
    line.rotation.z = Math.atan2(dy, dx)
    return line
  }

  windowPanel(parent, width, height, x, y, z) {
    const { wood, woodLight, celadon } = this.mats
    this.box(width, height, 0.06, celadon, x, y, z, parent, false)
    for (const edge of [-1, 1]) {
      this.box(0.1, height + 0.15, 0.12, wood, x + edge * width / 2, y, z + 0.04, parent)
      this.box(width + 0.12, 0.1, 0.12, wood, x, y + edge * height / 2, z + 0.04, parent)
    }
    const columns = Math.max(2, Math.round(width / 0.85))
    const rows = Math.max(2, Math.round(height / 0.7))
    for (let col = 1; col < columns; col++) {
      this.box(0.045, height, 0.07, woodLight, x - width / 2 + width * col / columns, y, z + 0.06, parent, false)
    }
    for (let row = 1; row < rows; row++) {
      this.box(width, 0.045, 0.07, woodLight, x, y - height / 2 + height * row / rows, z + 0.06, parent, false)
    }
    const cw = width / columns
    const ch = height / rows
    for (let col = 0; col < columns; col++) {
      for (let row = 0; row < rows; row++) {
        const cx = x - width / 2 + cw * (col + 0.5)
        const cy = y - height / 2 + ch * (row + 0.5)
        const points = [[cx, cy + ch * 0.31], [cx + cw * 0.31, cy],
          [cx, cy - ch * 0.31], [cx - cw * 0.31, cy]]
        for (let i = 0; i < 4; i++) {
          const a = points[i], b = points[(i + 1) % 4]
          this.line(a[0], a[1], b[0], b[1], z + 0.07, 0.024, woodLight, parent)
        }
      }
    }
  }

  buildRoom() {
    const { wood, woodLight, woodDark, redWood, brass, carving } = this.mats
    for (const z of [-9, -2, 5, 11]) {
      const start = new THREE.Vector3(-10.2, 7.4, z)
      const end = new THREE.Vector3(-2.0, 0.2, z - 1.8)
      const direction = end.clone().sub(start)
      const shaft = new THREE.Mesh(new THREE.PlaneGeometry(2.7, direction.length()), this.mats.shaft)
      shaft.position.copy(start).addScaledVector(direction, 0.5)
      shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
      this.world.add(shaft)
    }
    for (const side of [-1, 1]) {
      this.box(0.32, ROOM.height, ROOM.z * 2, woodDark, side * ROOM.x, ROOM.height / 2, 0, this.world, false)
      const wall = new THREE.Group()
      wall.position.x = side * (ROOM.x - 0.18)
      wall.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2
      this.world.add(wall)
      for (const [index, z] of [-11, -5.5, 0, 5.5, 11].entries()) {
        const x = side < 0 ? -z : z
        addTimberBay(this, wall, x, index === 1 || index === 3, index)
      }
      this.box(0.22, 0.32, ROOM.z * 2, wood, side * (ROOM.x - 0.2), 0.18, 0)
      for (const z of [-13.7, -8.3, -2.75, 2.75, 8.3, 13.7]) {
        const x = side < 0 ? -z : z
        this.box(0.26, 8.1, 0.23, redWood, x, 4.05, 0.06, wall)
        this.box(0.36, 0.19, 0.28, brass, x, 0.37, 0.07, wall)
        this.box(0.38, 0.14, 0.3, woodLight, x, 5.2, 0.07, wall)
      }
      addGallery(this, wall, ROOM.z * 2 - 0.3, [-13.7, -8.3, -2.75, 2.75, 8.3, 13.7])
    }

    this.box(ROOM.x * 2, ROOM.height, 0.32, woodDark, 0, ROOM.height / 2, -ROOM.z, this.world, false)
    const back = new THREE.Group()
    back.position.z = -ROOM.z + 0.19
    this.world.add(back)
    for (const x of [-7, 0, 7]) addClerestory(this, back, 6.25, 1.48, x, 7.05, 0.03)
    for (const x of [-7, 7]) {
      this.box(4.7, 0.22, 0.18, wood, x, 5.24, 0.08, back)
      this.box(4.6, 0.13, 0.05, carving, x, 5.25, 0.18, back, false)
    }
    for (const x of [-3.5, 3.5]) {
      this.box(1.35, 4.75, 0.13, wood, x, 2.52, 0.07, back)
      for (const dx of [-0.61, 0.61]) this.box(0.06, 4.55, 0.08, redWood, x + dx, 2.52, 0.15, back)
      for (const y of [0.4, 1.0, 4.55]) this.box(1.27, 0.07, 0.08, woodLight, x, y, 0.15, back)
      this.box(1.08, 0.23, 0.06, carving, x, 4.3, 0.15, back, false)
    }
    for (const x of [-10.25, -5.15, -2.55, 2.55, 5.15, 10.25]) {
      this.box(0.25, 8.1, 0.22, redWood, x, 4.05, 0.08, back)
      this.box(0.34, 0.19, 0.25, brass, x, 0.37, 0.09, back)
    }
    addGallery(this, back, ROOM.x * 2 - 0.3, [-10.1, -5.1, -2.6, 2.6, 5.1, 10.1])

    for (const side of [-1, 1]) {
      const width = ROOM.x - 2.7
      this.box(width, ROOM.height, 0.32, woodDark, side * (2.7 + width / 2), ROOM.height / 2, ROOM.z, this.world, false)
      this.box(0.36, 5.55, 0.5, redWood, side * 2.7, 2.78, ROOM.z)
    }
    this.box(5.4, ROOM.height - 5.35, 0.32, woodDark, 0, (ROOM.height + 5.35) / 2, ROOM.z)
    this.box(5.8, 0.38, 0.5, redWood, 0, 5.35, ROOM.z)

    this.box(ROOM.x * 2, 0.16, ROOM.z * 2, woodDark, 0, ROOM.height, 0, this.world, false)
    for (let z = -12.5; z < 14; z += 3.3) {
      this.box(ROOM.x * 2 - 0.3, 0.38, 0.4, wood, 0, 8.19, z)
      this.box(ROOM.x * 2 - 0.3, 0.07, 0.46, woodLight, 0, 7.99, z)
      this.box(ROOM.x * 2 - 0.6, 0.23, 0.045, carving, 0, 8.18, z + 0.21, this.world, false)
      for (const x of [-7, -3.5, 0, 3.5, 7]) {
        this.box(0.34, 0.13, 0.54, redWood, x, 7.96, z)
      }
    }
    for (const x of [-7, -3.5, 0, 3.5, 7]) {
      this.box(0.22, 0.26, ROOM.z * 2 - 0.3, wood, x, 8.30, 0)
    }
    for (let z = -12.5; z < 12; z += 3.3) {
      for (const x of [-8.75, -5.25, -1.75, 1.75, 5.25, 8.75]) {
        const panel = new THREE.Mesh(new THREE.PlaneGeometry(3.22, 2.88), this.mats.ceiling)
        panel.rotation.x = Math.PI / 2
        panel.position.set(x, 8.47, z + 1.65)
        this.world.add(panel)
      }
    }
    // Directional light enters through the upper windows.
    this.world.traverse((object) => { if (object.isMesh) object.castShadow = false })
  }

  cornice(parent, width, y, depth, roofed = false) {
    const { wood, woodLight, woodDark, brass, carving, roof } = this.mats
    this.box(width, 0.2, depth, wood, 0, y, 0, parent)
    this.box(width + 0.1, 0.055, depth + 0.09, brass, 0, y + 0.12, 0, parent)
    this.box(width + 0.18, 0.1, depth + 0.15, woodLight, 0, y + 0.2, 0, parent)
    const frieze = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.1, 0.25), carving)
    frieze.position.set(0, y - 0.04, depth / 2 + 0.006)
    parent.add(frieze)
    if (!roofed) return
    const half = width / 2 + 0.28
    const shape = new THREE.Shape()
    shape.moveTo(-half, 0.14)
    shape.quadraticCurveTo(-half + 0.32, -0.13, -half + 0.75, -0.03)
    shape.quadraticCurveTo(0, 0.19, half - 0.75, -0.03)
    shape.quadraticCurveTo(half - 0.32, -0.13, half, 0.14)
    shape.quadraticCurveTo(half - 0.38, 0.04, half - 0.92, 0.22)
    shape.quadraticCurveTo(0, 0.48, -half + 0.92, 0.22)
    shape.quadraticCurveTo(-half + 0.38, 0.04, -half, 0.14)
    const eave = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, {
      depth: depth + 0.32, bevelEnabled: true, bevelThickness: 0.02,
      bevelSize: 0.02, bevelSegments: 2, curveSegments: 14
    }), roof)
    eave.position.set(0, y + 0.23, -(depth + 0.32) / 2)
    eave.castShadow = true
    parent.add(eave)
    this.box(width + 0.05, 0.07, depth + 0.22, woodDark, 0, y + 0.25, 0, parent)
  }

  roundBeam(parent, from, to, radius, material, sides = 8) {
    const start = new THREE.Vector3(...from)
    const end = new THREE.Vector3(...to)
    const direction = end.clone().sub(start)
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), sides), material)
    mesh.position.copy(start).addScaledVector(direction, 0.5)
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
    mesh.castShadow = true
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }

  buildShelves() {
    const { wood, woodLight, woodDark, redWood, brass, carving } = this.mats
    const bedWidth = SHELF_BOOK_SLOTS * BOOK_SPACING
    // 四个面沿外圈摆放，书格贴在柜体外沿，四角留给角柜，相邻两面的书互不重叠。
    const bayWidth = bedWidth + 0.12
    const outer = bedWidth / 2 + 0.72
    const faceShift = outer - 0.93
    const pierSize = outer - bayWidth / 2
    const pierX = outer - pierSize / 2
    const postTop = 4.15
    const postHeight = postTop - 0.43
    const postY = postTop - postHeight / 2
    for (const placement of CASES) {
      const casework = new THREE.Group()
      casework.position.set(placement.x, 0, placement.z)
      this.world.add(casework)
      const contact = new THREE.Mesh(new THREE.PlaneGeometry(outer * 2 + 1.0, outer * 2 + 1.0), this.mats.contact)
      contact.rotation.x = -Math.PI / 2
      contact.position.y = 0.016
      casework.add(contact)
      // 台座和束腰
      this.box(outer * 2, 0.3, outer * 2, woodDark, 0, 0.15, 0, casework)
      this.box(outer * 2 + 0.06, 0.08, outer * 2 + 0.06, woodLight, 0, 0.34, 0, casework)
      this.box(outer * 2 - 0.06, 0.12, outer * 2 - 0.06, redWood, 0, 0.44, 0, casework)
      // 四角角柜、鎏金柱头柱脚
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          this.box(pierSize, postHeight, pierSize, woodDark, sx * pierX, postY, sz * pierX, casework)
          this.box(0.24, postHeight, 0.24, redWood, sx * (outer - 0.12), postY, sz * (outer - 0.12), casework)
          this.box(0.29, 0.13, 0.29, brass, sx * (outer - 0.12), 0.46, sz * (outer - 0.12), casework)
          this.box(0.29, 0.1, 0.29, brass, sx * (outer - 0.12), postTop - 0.03, sz * (outer - 0.12), casework)
        }
      }
      // 四个书面：背板、层板、金边和雕花
      for (const angle of FACE_ANGLES) {
        const face = new THREE.Group()
        face.rotation.y = angle
        face.position.set(Math.sin(angle) * faceShift, 0, Math.cos(angle) * faceShift)
        casework.add(face)
        this.box(bayWidth, 3.78, 0.07, woodDark, 0, 2.27, 0.25, face, false)
        for (const y of SHELVES) {
          this.box(bayWidth, 0.12, 0.68, woodLight, 0, y, 0.59, face)
          this.box(bayWidth, 0.035, 0.05, brass, 0, y + 0.005, 0.93, face, false)
          this.box(bedWidth, 0.07, 0.035, carving, 0, y - 0.098, 0.915, face, false)
        }
        this.box(bayWidth, 0.26, 0.12, wood, 0, 4.03, 0.58, face)
        this.box(bedWidth, 0.18, 0.05, carving, 0, 4.03, 0.645, face, false)
        this.box(bayWidth + 0.02, 0.045, 0.14, brass, 0, 4.17, 0.58, face, false)
        this.box(bedWidth, 0.05, 0.045, carving, 0, 0.15, 0.924, face, false)
        this.box(bayWidth - 0.04, 0.03, 0.05, brass, 0, 0.31, 0.93, face, false)
        for (const sx of [-1, 1]) {
          for (let tier = 0; tier < 3; tier++) {
            this.box(0.16 + tier * 0.12, 0.085, 0.2 + tier * 0.1,
              tier === 1 ? redWood : woodLight, sx * (bedWidth / 2 - 0.04), 3.74 + tier * 0.09, 0.5, face, false)
          }
        }
      }
      // 顶冠、鎏金顶珠和四角金色柱帽
      this.box(outer * 2 + 0.08, 0.2, outer * 2 + 0.08, wood, 0, 4.25, 0, casework)
      this.box(outer * 2 + 0.18, 0.1, outer * 2 + 0.18, woodDark, 0, 4.4, 0, casework)
      this.box(outer * 2 + 0.24, 0.055, outer * 2 + 0.24, brass, 0, 4.48, 0, casework, false)
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const cap = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), brass)
          cap.position.set(sx * (outer + 0.04), 4.56, sz * (outer + 0.04))
          cap.castShadow = true
          casework.add(cap)
        }
      }
      for (const angle of FACE_ANGLES) {
        const finial = new THREE.Group()
        finial.rotation.y = angle
        finial.position.set(Math.sin(angle) * faceShift, 0, Math.cos(angle) * faceShift)
        casework.add(finial)
        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 7), brass)
        bead.position.set(0, 4.56, 0.86)
        finial.add(bead)
      }
    }
  }

  buildRecentCase() {
    const { wood, woodLight, woodDark, redWood, brass, carving } = this.mats
    const cabinet = new THREE.Group()
    cabinet.position.set(3.9, 0, 9.3)
    this.world.add(cabinet)
    this.recentGroup.position.copy(cabinet.position)
    const contact = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 1.7), this.mats.contact)
    contact.rotation.x = -Math.PI / 2
    contact.position.y = 0.017
    cabinet.add(contact)
    this.box(2.65, 2.83, 0.10, woodDark, 0, 1.48, -0.33, cabinet)
    this.box(2.9, 0.22, 0.85, woodDark, 0, 0.13, 0, cabinet)
    this.box(2.94, 0.07, 0.88, woodLight, 0, 0.27, 0, cabinet)
    for (const x of [-1.31, 1.31]) {
      this.box(0.16, 2.57, 0.79, redWood, x, 1.55, 0, cabinet)
      this.box(0.035, 2.43, 0.035, woodLight, x, 1.56, 0.41, cabinet)
    }
    for (const y of [0.38, 1.18, 1.98]) {
      this.box(2.56, 0.11, 0.76, wood, 0, y, 0, cabinet)
      this.box(2.58, 0.025, 0.035, woodLight, 0, y, 0.39, cabinet)
    }
    this.cornice(cabinet, 2.86, 2.78, 0.79)
    this.box(2.1, 0.16, 0.05, carving, 0, 2.77, 0.42, cabinet)
    this.box(1.65, 0.43, 0.08, woodDark, 0, 2.94, 0.45, cabinet)
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.57, 0.39),
      new THREE.MeshStandardMaterial({ map: plaqueSurface('近读书柜'), roughness: 0.8 }))
    sign.position.set(0, 2.94, 0.495)
    cabinet.add(sign)
    for (const x of [-1.32, 1.32]) {
      const pin = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 7), brass)
      pin.position.set(x, 2.72, 0.42)
      cabinet.add(pin)
    }
  }

  buildEntrance() {
    const { wood, woodDark, woodLight, redWood, brass, paper } = this.mats
    const gate = new THREE.Group()
    gate.position.set(0, 0, 13.96)
    gate.rotation.y = Math.PI
    this.world.add(gate)
    this.box(5.3, 5.3, 0.16, woodDark, 0, 2.65, -0.14, gate)
    for (const x of [-2.17, 2.17]) {
      this.box(0.88, 4.75, 0.13, wood, x, 2.45, -0.015, gate)
      for (const dx of [-0.39, 0.39]) this.box(0.065, 4.7, 0.12, redWood, x + dx, 2.45, 0.05, gate)
      for (const y of [0.32, 1.1, 4.5, 4.78]) this.box(0.84, 0.065, 0.13, woodLight, x, y, 0.05, gate)
      this.box(0.32, 0.8, 0.12, woodDark, x, 3.35, 0.15, gate)
      this.box(0.12, 0.1, 0.38, brass, x, 3.04, 0.30, gate)
      for (const [top, bottom, height, y, material] of [
        [0.19, 0.22, 0.47, 3.36, paper], [0.24, 0.24, 0.055, 3.61, brass],
        [0.23, 0.23, 0.055, 3.11, brass], [0.12, 0.27, 0.13, 3.70, redWood]
      ]) {
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, 6), material)
        lamp.position.set(x, y, 0.43)
        gate.add(lamp)
      }
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3, lx = x + Math.sin(a) * 0.20, lz = 0.43 + Math.cos(a) * 0.20
        this.roundBeam(gate, [lx, 3.13, lz], [lx, 3.59, lz], 0.012, redWood)
      }
    }
    buildTimberDoor(this, gate)
    mergeGroup(gate)
    this.entrancePlaque = addDoorPlaque(gate, '藏书正厅', plaqueSurface)
    this.entranceTarget = new THREE.Mesh(new THREE.BoxGeometry(3.5, 5.2, 0.85),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }))
    this.entranceTarget.position.set(0, 2.6, 0.12)
    this.entranceTarget.visible = false
    gate.add(this.entranceTarget)
  }

  setRecentBooks(books = []) {
    this.clearLift()
    emptyGroup(this.recentGroup, this.sharedMaterials)
    this.recentTargets = []
    this.recentEntry = null
    const items = books.slice(0, 15)
    if (!items.length) {
      const label = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.39),
        new THREE.MeshStandardMaterial({ map: plaqueSurface('阅后归架'), roughness: 0.8 }))
      label.position.set(-0.17, 1.55, 0.13)
      this.recentGroup.add(label)
    } else {
      const { slots } = createSpineAtlas(items, BOOK_COLORS)
      const visual = new THREE.Group()
      this.recentGroup.add(visual)
      const entry = { group: this.recentGroup, visual, records: [] }
      this.recentEntry = entry
      const hitMaterial = new THREE.MeshBasicMaterial()
      for (const [i, book] of items.entries()) {
        const row = Math.floor(i / 5), col = i % 5
        const width = 0.23 + (i % 3) * 0.012, height = 0.56 + (i % 4) * 0.022
        const x = (col - 2) * 0.29 - 0.17, y = [0.44, 1.24, 2.04][row] + height / 2
        const slot = slots[i]
        const record = {
          width, height, depth: 0.5, x, y, z: 0.05, rotationZ: 0,
          cover: this.bookCovers[i % BOOK_COLORS.length], faceMaterial: slot.material, slot,
          faceZ: 0.252, pages: null, entry
        }
        entry.records.push(record)
        const hit = new THREE.Mesh(new THREE.BoxGeometry(width + 0.01, height + 0.01, 0.52), hitMaterial)
        hit.position.set(x, y, 0.05)
        hit.visible = false
        hit.userData = {
          kind: 'book', item: book, dimensions: [width + 0.01, height + 0.01, 0.52],
          lift: record
        }
        this.recentGroup.add(hit)
        this.recentTargets.push(hit)
      }
      this.rebuildBookGroup(entry)
    }
    const ornaments = new THREE.Group()
    this.recentGroup.add(ornaments)
    for (const [row, y] of [0.44, 1.24, 2.04].entries()) {
      this.shelfObjects(ornaments, 0.98, y, 0.49, row)
    }
    mergeGroup(ornaments)
    this.refreshTargets()
    this.needsRender = true
    if (this.floorReflection) this.floorReflection.userData.dirty = true
  }

  buildFurniture() {
    const { wood, woodLight, woodDark, redWood, brass, pages, glaze, carving } = this.mats
    const desk = new THREE.Group()
    desk.position.set(-3.9, 0, 10.0)
    this.world.add(desk)
    this.box(2.6, 0.13, 1.25, woodLight, 0, 0.85, 0, desk)
    this.box(2.68, 0.045, 1.31, wood, 0, 0.93, 0, desk)
    this.box(2.34, 0.2, 1.02, wood, 0, 0.69, 0, desk)
    this.box(2.15, 0.12, 0.045, carving, 0, 0.69, 0.53, desk)
    for (const x of [-1.08, 1.08]) {
      for (const z of [-0.42, 0.42]) {
        this.box(0.15, 0.65, 0.15, redWood, x, 0.34, z, desk)
        this.box(0.22, 0.11, 0.22, wood, x, 0.07, z, desk)
        this.box(0.17, 0.035, 0.17, brass, x, 0.16, z, desk)
      }
    }
    for (const x of [-0.88, 0.88]) {
      this.box(0.1, 0.11, 0.9, wood, x, 0.25, 0, desk)
    }
    const inkstone = this.box(0.37, 0.045, 0.24, woodDark, 0.88, 0.98, 0.17, desk)
    inkstone.rotation.y = 0.16
    const brushPot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.27, 16), glaze)
    brushPot.position.set(0.95, 1.1, -0.32)
    desk.add(brushPot)
    for (const dx of [-0.055, 0, 0.055]) {
      const brush = this.box(0.025, 0.48, 0.025, woodLight, 0.95 + dx, 1.36, -0.32, desk)
      brush.rotation.z = -dx * 1.7
    }
    const scroll = this.box(0.72, 0.025, 0.52, pages, -0.12, 0.975, 0, desk)
    scroll.rotation.y = -0.08
    for (const z of [-1.22, 1.22]) {
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.33, 0.1, 20), woodLight)
      seat.position.set(0, 0.48, z)
      seat.castShadow = true
      desk.add(seat)
      for (const x of [-0.19, 0.19]) {
        for (const dz of [-0.17, 0.17]) this.box(0.075, 0.43, 0.075, wood, x, 0.23, z + dz, desk)
      }
    }
    addDeskDetails(this, desk)
  }

  buildLights() {
    this.ambient = new THREE.HemisphereLight('#f6e6ca', '#655b4a', 1.15)
    this.scene.add(this.ambient)
    const daylight = new THREE.DirectionalLight('#ffe0ad', 2.25)
    this.daylight = daylight
    daylight.position.set(-15, 11, 4)
    daylight.castShadow = true
    daylight.shadow.mapSize.set(2048, 2048)
    Object.assign(daylight.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20 })
    daylight.shadow.camera.updateProjectionMatrix()
    daylight.shadow.normalBias = 0.045
    daylight.shadow.bias = -0.00015
    daylight.shadow.radius = 3
    this.scene.add(daylight)
    const fill = new THREE.DirectionalLight('#ffe5c5', 0.75)
    fill.position.set(3, 7, 14)
    this.scene.add(fill)
    this.roomLights = []
    for (const [x, z] of [[-5.8, 3.5], [5.8, -0.7], [-3.2, -8.2], [3.2, -8.2]]) {
      const light = new THREE.PointLight('#ffd194', 23, 10, 2)
      light.position.set(x, 4.65, z)
      this.scene.add(light)
      this.roomLights.push(light)
    }
    const entranceLight = new THREE.PointLight('#ffd194', 42, 9, 2)
    entranceLight.position.set(0, 5.1, 10.5)
    this.scene.add(entranceLight)
    this.roomLights.push(entranceLight)
    const glow = surface(64, 64, (ctx, w, h) => {
      const gradient = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
      gradient.addColorStop(0, 'rgba(255,255,235,1)')
      gradient.addColorStop(0.22, 'rgba(255,245,198,.8)')
      gradient.addColorStop(1, 'rgba(255,224,142,0)')
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, w, h)
    })
    let seed = 241
    const random = () => {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
    const points = []
    for (let i = 0; i < 110; i++) {
      points.push((random() - 0.5) * 17, 0.65 + random() * 5.8, -12 + random() * 23)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
    const material = new THREE.PointsMaterial({
      color: '#ffe0a1', map: glow, size: 0.065, transparent: true,
      opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false
    })
    this.motes = new THREE.Points(geometry, material)
    this.world.add(this.motes)
    this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  }

  setRoomName(name, isRoot = false) {
    if (!this.roomSignGroup) return
    if (this.roomName === name && this.isRoot === isRoot) return
    this.roomName = name
    this.isRoot = isRoot
    if (this.entrancePlaque) {
      this.entrancePlaque.map.dispose()
      this.entrancePlaque.map = plaqueSurface(isRoot ? '藏书正厅' : '返回正厅')
      this.entrancePlaque.emissiveMap = this.entrancePlaque.map
      this.entrancePlaque.needsUpdate = true
      this.entranceTarget.userData = isRoot
        ? { kind: 'entrance', item: { name: '藏书正厅' } }
        : { kind: 'return', item: { name: '返回正厅' } }
      this.refreshTargets()
    }
    const themes = [
      { roof: '#513528', jade: '#82988a', ceiling: '#ffffff', wall: '#ffffff', light: '#ffd194' },
      { roof: '#594537', jade: '#8398a5', ceiling: '#c6d7e9', wall: '#e8eef4', light: '#e5d5b2' },
      { roof: '#775347', jade: '#a18b77', ceiling: '#e8c7b5', wall: '#f7e7d7', light: '#ffbd83' },
      { roof: '#645371', jade: '#92859b', ceiling: '#d8c6e7', wall: '#e8dff2', light: '#e3b9e1' }
    ]
    let hash = 0
    for (const char of String(name)) hash = (hash * 31 + char.codePointAt(0)) >>> 0
    const index = name === '藏书正厅' || /山水/.test(name) ? 0
      : /诗词/.test(name) ? 1 : /随笔/.test(name) ? 2 : /志异/.test(name) ? 3 : 1 + hash % 3
    const theme = themes[index]
    this.mats.roof.color.set(theme.roof)
    this.mats.celadon.color.set(theme.jade)
    this.mats.ceiling.color.set(theme.ceiling)
    this.mats.plaster.color.set(theme.wall)
    this.roomLights.forEach((light) => light.color.set(theme.light))
    if (this.floorReflection) this.floorReflection.userData.dirty = true
    emptyGroup(this.roomSignGroup, this.sharedMaterials)
    const sign = new THREE.Group()
    sign.position.set(0, 5.98, -12.72)
    this.roomSignGroup.add(sign)
    const { wood, woodDark, woodLight, brass } = this.mats
    this.box(4.7, 1.17, 0.25, woodDark, 0, 0, 0, sign)
    this.box(4.84, 0.1, 0.31, woodLight, 0, 0.59, 0, sign)
    this.box(4.84, 0.1, 0.31, woodLight, 0, -0.59, 0, sign)
    const face = new THREE.MeshStandardMaterial({ map: plaqueSurface(name), roughness: 0.72 })
    for (const side of [-1, 1]) {
      const plaque = new THREE.Mesh(new THREE.PlaneGeometry(4.42, 0.96), face)
      plaque.position.z = side * 0.132
      if (side < 0) plaque.rotation.y = Math.PI
      sign.add(plaque)
    }
    for (const x of [-2.26, 2.26]) {
      this.box(0.065, 1.05, 0.28, brass, x, 0, 0, sign)
      this.roundBeam(sign, [x * 0.72, 0.64, 0], [x * 0.72, 2.95, 0], 0.035, wood)
    }
  }

  shelfObjects(parent, x, y, width, variant, z = 0.06) {
    const { glaze, pages, woodDark, brass } = this.mats
    const vase = (cx) => {
      const profile = [[0, 0], [0.12, 0], [0.13, 0.035], [0.18, 0.10], [0.21, 0.21],
        [0.20, 0.29], [0.15, 0.36], [0.085, 0.42], [0.08, 0.51], [0.12, 0.54], [0.12, 0.56],
        [0.085, 0.56], [0.07, 0.51]]
      const geometry = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 24)
      const vessel = new THREE.Mesh(geometry, glaze)
      vessel.position.set(cx, y, z)
      vessel.castShadow = true
      parent.add(vessel)
    }
    const rolls = (cx, length) => {
      for (let i = 0; i < 3; i++) {
        const cy = y + 0.085 + i * 0.145
        const cz = z - 0.02 + (i % 2) * 0.025
        const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.077, 0.077, length, 14), pages)
        roll.rotation.z = Math.PI / 2
        roll.position.set(cx, cy, cz)
        parent.add(roll)
        for (const dx of [-length / 2, length / 2]) {
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.032, 12), woodDark)
          cap.rotation.z = Math.PI / 2
          cap.position.set(cx + dx, cy, cz)
          parent.add(cap)
        }
        const tie = new THREE.Mesh(new THREE.CylinderGeometry(0.079, 0.079, 0.026, 14), brass)
        tie.rotation.z = Math.PI / 2
        tie.position.set(cx, cy, cz)
        parent.add(tie)
      }
    }
    if (width > 1.25) {
      const count = Math.min(2, Math.max(1, Math.floor(width / 1.5)))
      for (let i = 0; i < count; i++) {
        const cx = x - width / 2 + width * (i + 0.5) / count
        if ((i + variant) % 2) vase(cx)
        else rolls(cx, Math.min(0.66, width / count - 0.12))
      }
    } else if (width > 0.42) {
      if (variant % 2) vase(x)
      else rolls(x, Math.min(0.62, width - 0.08))
    } else {
      vase(x)
    }
  }

  setBooks(books = []) {
    this.clearLift()
    emptyGroup(this.bookGroup, this.sharedMaterials)
    this.bookTargets = []
    this.bookCases = new Map()
    this.shelfCount = 0
    this.caseShelfCounts = CASES.map(() => FACE_ANGLES.map(() => SHELVES.map(() => 0)))
    this.caseProps = CASES.map((placement) => FACE_ANGLES.map((angle) => {
      const group = new THREE.Group()
      group.position.set(placement.x + Math.sin(angle) * FACE_SHIFT, 0, placement.z + Math.cos(angle) * FACE_SHIFT)
      group.rotation.y = angle
      this.bookGroup.add(group)
      return group
    }))
    this.appendBooks(books)
    this.caseProps.forEach((faces, caseIndex) => faces.forEach((_, faceIndex) => this.rebuildShelfProps(caseIndex, faceIndex)))
    this.refreshTargets()
    this.needsRender = true
    this.renderer.shadowMap.needsUpdate = true
  }

  rebuildShelfProps(caseIndex, faceIndex) {
    const group = this.caseProps[caseIndex][faceIndex]
    emptyGroup(group, this.sharedMaterials)
    for (let shelfIndex = 0; shelfIndex < SHELVES.length; shelfIndex++) {
      const count = this.caseShelfCounts[caseIndex][faceIndex][shelfIndex]
      const width = (SHELF_BOOK_SLOTS - count) * BOOK_SPACING - 0.06
      if (width < 0.42) continue
      const reversed = (caseIndex + faceIndex + shelfIndex) % 2 === 0
      const center = (SHELF_BOOK_SLOTS * BOOK_SPACING / 2 - width / 2) * (reversed ? -1 : 1)
      this.shelfObjects(group, center, SHELVES[shelfIndex] + 0.065, width, shelfIndex + caseIndex * 3, 0.68)
    }
    if (group.children.length) mergeGroup(group)
  }

  appendBooks(books = []) {
    const items = books.slice(0, Math.max(0, SHELF_WINDOW_BOOKS - this.shelfCount))
    if (!items.length) return
    const start = this.shelfCount
    const palette = BOOK_COLORS.map((_, i) => BOOK_COLORS[(start + i) % BOOK_COLORS.length])
    const { slots } = createSpineAtlas(items, palette)
    const pickMaterial = new THREE.MeshBasicMaterial()
    if (!this.bookCases) this.bookCases = new Map()
    const touched = new Map()
    for (const [local, book] of items.entries()) {
      const index = start + local
      const { caseIndex, faceIndex, shelfIndex, column, reversed } = shelfSlot(index)
      const key = caseIndex * SHELF_CASE_FACES + faceIndex
      if (!this.bookCases.has(key)) {
        const placement = CASES[caseIndex]
        const angle = FACE_ANGLES[faceIndex]
        const group = new THREE.Group()
        group.position.set(placement.x + Math.sin(angle) * FACE_SHIFT, 0, placement.z + Math.cos(angle) * FACE_SHIFT)
        group.rotation.y = angle
        const visual = new THREE.Group()
        group.add(visual)
        this.bookGroup.add(group)
        this.bookCases.set(key, { group, visual, records: [], caseIndex, faceIndex })
      }
      const entry = this.bookCases.get(key)
      const width = 0.171 + (index * 7 % 5) * 0.005
      const height = 0.61 + (index * 3 % 6) * 0.035
      const depth = 0.54 + (index % 4) * 0.035
      const x = (column - (SHELF_BOOK_SLOTS - 1) / 2) * BOOK_SPACING * (reversed ? -1 : 1)
      const y = SHELVES[shelfIndex] + 0.065 + height / 2
      const slot = slots[local]
      const record = {
        width, height, depth, x, y, z: BOOK_FRONT_Z - depth / 2,
        rotationZ: index % 11 === 0 ? (index % 2 ? 0.016 : -0.016) : 0,
        cover: this.bookCovers[index % BOOK_COLORS.length], faceMaterial: slot.material, slot,
        faceZ: depth / 2 + 0.002, pages: this.mats.paperEdges, entry
      }
      entry.records.push(record)
      touched.set(key, entry)
      const hit = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), pickMaterial)
      hit.position.set(record.x, record.y, record.z)
      hit.rotation.z = record.rotationZ
      hit.visible = false
      hit.userData = {
        kind: 'book', item: book, dimensions: [width + 0.014, height + 0.014, depth + 0.014],
        lift: record
      }
      entry.group.add(hit)
      this.bookTargets.push(hit)
      this.caseShelfCounts[caseIndex][faceIndex][shelfIndex]++
      this.shelfCount++
    }
    for (const entry of touched.values()) {
      this.rebuildBookGroup(entry)
      this.rebuildShelfProps(entry.caseIndex, entry.faceIndex)
    }
    if (this.floorReflection) this.floorReflection.userData.dirty = true
    this.refreshTargets()
    this.needsRender = true
    this.renderer.shadowMap.needsUpdate = true
  }

  setFolders(folders = []) {
    emptyGroup(this.doorGroup, this.sharedMaterials)
    this.doorTargets = []
    folders.slice(0, DOOR_ANCHORS.length).forEach((folder, index) => {
      const anchor = DOOR_ANCHORS[index]
      const door = new THREE.Group()
      door.position.set(anchor.x, 0, anchor.z)
      door.rotation.y = anchor.angle
      this.doorGroup.add(door)
      buildTimberDoor(this, door)
      addDoorPlaque(door, folder.name, plaqueSurface)
      mergeGroup(door)
      const hit = new THREE.Mesh(new THREE.BoxGeometry(3.45, 5.18, 0.8),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }))
      hit.position.set(0, 2.59, 0.1)
      hit.userData = { kind: 'folder', item: folder }
      door.add(hit)
      this.doorTargets.push(hit)
    })
    this.refreshTargets()
    if (this.floorReflection) this.floorReflection.userData.dirty = true
    this.needsRender = true
    this.renderer.shadowMap.needsUpdate = true
  }

  refreshTargets() {
    this.clearLift()
    this.targets = [...(this.bookTargets || []), ...(this.recentTargets || []), ...(this.doorTargets || []),
      ...[this.entranceTarget, this.spiritOrb?.hit].filter(Boolean)]
    this.hovered = null
    this.setHover(null)
  }

  async prepareFirstFrame() {
    await this.materialsReady
    if (this.disposed) return
    if (this.renderer.compileAsync) {
      await this.renderer.compileAsync(this.scene, this.camera)
    } else {
      this.renderer.compile(this.scene, this.camera)
    }
    if (this.disposed) return
    this.camera.updateMatrixWorld(true)
    this.renderer.shadowMap.needsUpdate = true
    this.renderer.render(this.scene, this.camera)
    await new Promise((resolve) => requestAnimationFrame(resolve))
    this.initializing = false
    this.needsRender = true
  }

  createBookVisual(record, placeAtOrigin = false) {
    const body = new THREE.Mesh(new RoundedBoxGeometry(record.width, record.height, record.depth, 1, 0.012), record.cover)
    body.position.set(placeAtOrigin ? 0 : record.x, placeAtOrigin ? 0 : record.y, placeAtOrigin ? 0 : record.z)
    body.rotation.z = placeAtOrigin ? 0 : record.rotationZ || 0
    body.receiveShadow = true
    const faceGeometry = new THREE.PlaneGeometry(record.width - 0.012, record.height - 0.016)
    const uv = faceGeometry.attributes.uv
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, record.slot.u + uv.getX(i) * record.slot.w, record.slot.v + uv.getY(i) * record.slot.h)
    }
    const face = new THREE.Mesh(faceGeometry, record.faceMaterial)
    face.position.z = record.faceZ
    body.add(face)
    if (record.pages) {
      const pages = new THREE.Mesh(new THREE.PlaneGeometry(record.width - 0.038, record.depth - 0.11), record.pages)
      pages.rotation.x = -Math.PI / 2
      pages.position.set(0, record.height / 2 + 0.001, -0.035)
      body.add(pages)
    }
    return body
  }

  // 合并同柜书卷，悬停时把当前这本书从合并网格里取出，整本上移。
  rebuildBookGroup(entry) {
    if (!entry?.visual) return
    const visual = entry.visual
    while (visual.children.length) {
      const child = visual.children[0]
      visual.remove(child)
      child.traverse((object) => { object.geometry?.dispose() })
    }
    const exclude = this.lift?.record
    for (const record of entry.records) {
      if (record === exclude) continue
      visual.add(this.createBookVisual(record))
    }
    if (visual.children.length) mergeGroup(visual)
  }

  clearLift() {
    const lift = this.lift
    if (!lift) return
    this.lift = null
    lift.visual?.parent?.remove(lift.visual)
    lift.visual?.traverse((object) => { object.geometry?.dispose() })
    if (lift.record?.entry) this.rebuildBookGroup(lift.record.entry)
    this.needsRender = true
  }

  setLiftTarget(target) {
    const current = this.lift
    if (current?.target === target) {
      if (target) current.active = true
      return
    }
    if (current) {
      if (target) this.clearLift()
      else { current.active = false; return }
    }
    if (!target) return
    const record = target.userData.lift
    if (!record?.entry?.group) return
    this.lift = { target, record, visual: null, t: 0, active: true }
    this.rebuildBookGroup(record.entry)
    const visual = new THREE.Group()
    visual.position.set(record.x, record.y, record.z)
    visual.rotation.z = record.rotationZ || 0
    visual.add(this.createBookVisual(record, true))
    record.entry.group.add(visual)
    this.lift.visual = visual
  }

  updateLift(dt) {
    const lift = this.lift
    if (!lift) return
    const goal = lift.active ? 1 : 0
    const step = this.reduceMotion ? 1 : dt / 0.16
    lift.t = goal > lift.t ? Math.min(goal, lift.t + step) : Math.max(goal, lift.t - step)
    const eased = lift.t * lift.t * (3 - 2 * lift.t)
    const data = lift.record
    lift.visual.scale.setScalar(1 + 0.02 * eased)
    lift.visual.position.set(data.x, data.y + 0.12 * eased, data.z + 0.008 + 0.06 * eased)
    this.needsRender = true
    if (lift.t === 0 && goal === 0) this.clearLift()
  }

  setHover(target) {
    if (this.hovered === target) return
    this.hovered = target
    this.spiritOrb?.setHovered(target?.userData?.kind === 'orb')
    const liftable = !!target?.userData?.lift
    this.setLiftTarget(liftable ? target : null)
    this.hoverMarker.visible = !!target?.userData?.dimensions && !liftable
    if (this.hoverMarker.visible) {
      target.getWorldPosition(this.hoverMarker.position)
      target.getWorldQuaternion(this.hoverMarker.quaternion)
      this.hoverMarker.scale.fromArray(target.userData.dimensions)
    }
    this.canvas.style.cursor = target ? 'pointer' : 'grab'
    this.needsRender = true
    this.onHover(target ? target.userData : null)
  }

  resetPosition() {
    this.turn = null
    this.lastShelfDemand = 1
    if (this.drag) {
      try { this.canvas.releasePointerCapture(this.drag.pointerId) } catch {}
      this.drag = null
    }
    const portrait = window.innerWidth < window.innerHeight * 0.8
    this.camera.position.set(portrait ? -2.3 : 0, ROOM.eye, this.isRoot ? 12.8 : 8.7)
    this.yaw = portrait ? 0.06 : 0
    this.pitch = 0.15
    this.applyLook()
    this.needsRender = true
  }

  applyLook() {
    this.camera.rotation.order = 'YXZ'
    this.camera.rotation.y = this.yaw
    this.camera.rotation.x = this.pitch
    this.needsRender = true
  }

  turnAround() {
    if (this.paused || this.turn) return
    if (this.reduceMotion) {
      this.yaw += Math.PI
      this.pitch = 0.15
      this.applyLook()
      return
    }
    this.turn = { yaw: this.yaw, pitch: this.pitch, elapsed: 0 }
  }

  updateTurn(dt) {
    if (!this.turn) return
    this.turn.elapsed += dt
    const t = Math.min(1, this.turn.elapsed / 0.55)
    const eased = t * t * (3 - 2 * t)
    this.yaw = this.turn.yaw + Math.PI * eased
    this.pitch = this.turn.pitch + (0.15 - this.turn.pitch) * eased
    this.applyLook()
    if (t === 1) this.turn = null
  }

  setPaused(value) {
    this.paused = value
    this.needsRender = true
    this.keys.clear()
    this.virtualMove = { x: 0, y: 0 }
    if (value) this.turn = null
    if (value) this.setHover(null)
  }

  setVirtualMove(x, y) {
    this.virtualMove = { x, y }
  }

  updatePointer(event) {
    const rect = this.canvas.getBoundingClientRect()
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
    this.pointerInside = true
  }

  bindEvents() {
    this.onResize = () => this.resize()
    this.onKeyDown = (event) => {
      if (this.paused || /INPUT|TEXTAREA|SELECT/.test(event.target?.tagName || '')) return
      if (event.code === 'KeyR' && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault()
        this.turnAround()
        return
      }
      const keys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight']
      if (keys.includes(event.code)) {
        event.preventDefault()
        this.keys.add(event.code)
      }
    }
    this.onKeyUp = (event) => this.keys.delete(event.code)
    this.onBlur = () => { this.keys.clear(); this.setHover(null) }
    this.onDown = (event) => {
      if (this.paused || event.button !== 0) return
      this.updatePointer(event)
      this.drag = { x: event.clientX, y: event.clientY, pointerId: event.pointerId, moved: false }
      this.canvas.setPointerCapture?.(event.pointerId)
    }
    this.onMove = (event) => {
      if (this.paused) return
      this.updatePointer(event)
      if (!this.drag) return
      if (!(event.buttons & 1)) { this.drag = null; return }
      const dx = event.clientX - this.drag.x
      const dy = event.clientY - this.drag.y
      if (Math.abs(dx) + Math.abs(dy) > 2) this.drag.moved = true
      if (this.drag.moved) {
        this.turn = null
        this.yaw -= dx * 0.004
        this.pitch = Math.max(-1.15, Math.min(1.15, this.pitch - dy * 0.004))
        this.applyLook()
        this.drag.x = event.clientX
        this.drag.y = event.clientY
        this.canvas.style.cursor = 'grabbing'
      }
    }
    this.onUp = (event) => {
      if (!this.drag) return
      const moved = this.drag.moved
      this.drag = null
      this.updatePointer(event)
      if (!moved && !this.paused) {
        this.updateRaycast()
        if (this.hovered) this.onPick({ ...this.hovered.userData, screenX: event.clientX, screenY: event.clientY })
      }
    }
    this.onLeave = () => {
      if (!this.drag) {
        this.pointerInside = false
        this.setHover(null)
      }
    }
    this.onCancel = () => { this.drag = null; this.pointerInside = false; this.setHover(null) }
    window.addEventListener('resize', this.onResize)
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('blur', this.onBlur)
    this.canvas.addEventListener('pointerdown', this.onDown)
    this.canvas.addEventListener('pointermove', this.onMove)
    this.canvas.addEventListener('pointerup', this.onUp)
    this.canvas.addEventListener('pointerleave', this.onLeave)
    this.canvas.addEventListener('pointercancel', this.onCancel)
    this.canvas.addEventListener('lostpointercapture', this.onCancel)
  }

  updateMovement(dt) {
    if (this.paused) return
    const has = (...codes) => codes.some((code) => this.keys.has(code))
    let forward = Number(has('ArrowUp', 'KeyW')) - Number(has('ArrowDown', 'KeyS')) - this.virtualMove.y
    let sideways = Number(has('ArrowRight', 'KeyD')) - Number(has('ArrowLeft', 'KeyA')) + this.virtualMove.x
    const length = Math.hypot(forward, sideways)
    if (!length) return
    if (length > 1) { forward /= length; sideways /= length }
    const speed = (has('ShiftLeft', 'ShiftRight') ? 6 : 3.5) * dt
    const position = this.camera.position
    let x = position.x + (-Math.sin(this.yaw) * forward + Math.cos(this.yaw) * sideways) * speed
    let z = position.z + (-Math.cos(this.yaw) * forward - Math.sin(this.yaw) * sideways) * speed
    x = Math.max(-10.0, Math.min(10.0, x))
    z = Math.max(-ROOM.z + 0.65, Math.min(13.25, z))
    for (const placement of CASES) {
      if (Math.abs(x - placement.x) < 2.1 && Math.abs(z - placement.z) < 2.1) return
    }
    if (Math.abs(x + 3.9) < 1.55 && Math.abs(z - 10) < 1.65) return
    if (Math.abs(x - 3.9) < 1.65 && Math.abs(z - 9.3) < 0.65) return
    if (Math.hypot(x, z + 0.7) < 1.2) return
    for (const px of [-9.15, 9.15]) {
      for (const pz of [-9.1, -2.5, 4.4]) if (Math.hypot(x - px, z - pz) < 0.65) return
    }
    position.set(x, ROOM.eye, z)
    this.needsRender = true
  }

  updateRaycast() {
    if (this.paused || !this.pointerInside || this.drag?.moved) {
      this.setHover(null)
      return
    }
    this.raycaster.setFromCamera(this.pointer, this.camera)
    const hits = this.raycaster.intersectObjects(this.targets, false)
    this.setHover(hits[0]?.object || null)
  }

  resize() {
    const width = this.canvas.clientWidth || window.innerWidth
    const height = this.canvas.clientHeight || window.innerHeight
    if (!width || !height) return
    this.camera.aspect = width / height
    this.camera.fov = width / height < 0.8 ? 78 : 68
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height, false)
    this.needsRender = true
  }

  frame() {
    this.raf = requestAnimationFrame(() => this.frame())
    const dt = Math.min(this.clock.getDelta(), 0.05)
    if (this.initializing) return
    if (this.paused && !this.needsRender) return
    if (this.motes && !this.reduceMotion) {
      const time = this.clock.elapsedTime
      this.motes.position.y = Math.sin(time * 0.35) * 0.12
      this.motes.position.x = Math.sin(time * 0.19) * 0.13
    }
    this.spiritOrb?.update(this.clock.elapsedTime, !this.reduceMotion)
    this.updateTurn(dt)
    this.updateMovement(dt)
    this.updateLift(dt)
    if (!this.paused) {
      const demand = shelfDemand(this.camera.position.z)
      if (demand > (this.lastShelfDemand || 1)) {
        this.lastShelfDemand = demand
        this.onShelfProgress(demand)
      }
    }
    this.camera.updateMatrixWorld()
    this.updateRaycast()
    const now = performance.now()
    if (!this.needsRender && (this.reduceMotion || now - this.lastRender < 85)) return
    this.renderer.render(this.scene, this.camera)
    this.lastRender = now
    this.needsRender = false
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.clearLift()
    window.removeEventListener('resize', this.onResize)
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('blur', this.onBlur)
    this.canvas.removeEventListener('pointerdown', this.onDown)
    this.canvas.removeEventListener('pointermove', this.onMove)
    this.canvas.removeEventListener('pointerup', this.onUp)
    this.canvas.removeEventListener('pointerleave', this.onLeave)
    this.canvas.removeEventListener('pointercancel', this.onCancel)
    this.canvas.removeEventListener('lostpointercapture', this.onCancel)
    disposeBranch(this.world)
    this.floorReflection.getRenderTarget().dispose()
    this.clothMap.dispose()
    this.bookCovers.forEach((material) => material.dispose())
    Object.values(this.mats).flat().forEach((material) => {
      material.map?.dispose()
      material.normalMap?.dispose()
      material.roughnessMap?.dispose()
      material.bumpMap?.dispose()
      material.dispose()
    })
    this.renderer.dispose()
    this.environmentTarget.dispose()
  }
}
