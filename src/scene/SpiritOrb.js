import * as THREE from 'three'

// 灵珠悬在正厅中轴原来那盏大宫灯的位置上，脚下只留聚灵阵，不落地、不挡路。
const PEARL_Y = 5.15
const ORB_Z = 4.8

const coreVertex = `
  varying vec3 vLocal;
  varying vec3 vNormalW;
  varying vec3 vViewW;
  void main() {
    vLocal = position;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewW = normalize(cameraPosition - world.xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
  }`

const coreFragment = `
  uniform float uTime;
  uniform float uGlow;
  varying vec3 vLocal;
  varying vec3 vNormalW;
  varying vec3 vViewW;
  float hash(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
      mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
      mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  void main() {
    vec3 p = normalize(vLocal);
    float t = uTime;
    float facing = clamp(dot(normalize(vNormalW), normalize(vViewW)), 0.0, 1.0);
    // Slow domain-warped swirl of moon cloud inside the pearl.
    vec3 q = p * 2.0;
    vec3 warp = vec3(
      noise(q + vec3(0.0, t * 0.09, 1.7)),
      noise(q.yzx + vec3(4.2, -t * 0.08, 0.6)),
      noise(q.zxy + vec3(1.3, 2.8, t * 0.07)));
    q += (warp - 0.5) * 1.45;
    float cloud = noise(q * 1.4 + vec3(0.0, t * 0.13, 0.0));
    cloud = cloud * 0.6 + noise(q * 2.7 - vec3(t * 0.10, 0.4, t * 0.04)) * 0.4;
    // Luminous veins drifting through the cloud.
    float phase = q.y * 6.2 + q.x * 2.4 + cloud * 4.4 - t * 0.42;
    float vein = pow(max(0.0, 1.0 - abs(sin(phase))), 9.0);
    float veinFine = pow(max(0.0, 1.0 - abs(sin(phase * 0.53 + 1.4 + t * 0.11))), 16.0);
    // Slow swirling galaxy ribbon and scattered star sparkles.
    float spiral = 0.5 + 0.5 * sin(q.y * 7.0 + q.x * 5.0 - cloud * 6.0 + t * 0.5);
    float sparkle = pow(max(0.0, noise(q * 6.5 + vec3(t * 0.18, 0.0, -t * 0.14)) - 0.5) * 2.0, 7.0);
    // Deep teal abyss, moon-jade body, bright heart.
    float heart = pow(facing, 1.6);
    vec3 abyss = vec3(0.004, 0.03, 0.06);
    vec3 jade = vec3(0.03, 0.32, 0.34);
    vec3 aqua = vec3(0.52, 0.95, 0.87);
    vec3 gold = vec3(1.00, 0.85, 0.62);
    vec3 col = mix(abyss, jade, smoothstep(0.22, 0.92, cloud + (1.0 - facing) * 0.35));
    col = mix(col, aqua, clamp(vein * (0.35 + 0.65 * heart), 0.0, 1.0) * 0.85);
    col += gold * veinFine * (0.20 + 0.22 * uGlow) * (0.35 + 0.65 * heart);
    col += vec3(0.82, 0.98, 0.95) * pow(cloud, 3.0) * heart * 0.95;
    col += vec3(0.62, 0.95, 1.0) * pow(spiral, 6.0) * heart * (0.30 + 0.20 * uGlow);
    col += vec3(1.0, 0.98, 0.92) * sparkle * (1.6 + 1.2 * uGlow) * (0.4 + 0.6 * heart);
    // Faint spectral sheen near the rim, like thin ice.
    float sheen = pow(1.0 - facing, 2.4) * (0.45 + 0.55 * cloud);
    vec3 spectrum = mix(vec3(0.48, 0.88, 1.0), vec3(0.80, 0.66, 1.0), 0.5 + 0.5 * sin(cloud * 8.0 + q.x * 2.0 + t * 0.2));
    col += spectrum * sheen * 0.34;
    col += vec3(0.90, 1.0, 0.98) * heart * (0.42 + 0.30 * uGlow);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

const glassVertex = `
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`

const glassFragment = `
  uniform float uGlow;
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vec3 n = normalize(vNormal), v = normalize(vView);
    float ndv = clamp(dot(n, v), 0.0, 1.0);
    float fres = pow(1.0 - ndv, 2.0);
    float rim = pow(1.0 - ndv, 2.8);
    // Ice-moon rim with a slowly drifting lilac and warm gold sheen.
    vec3 tint = mix(vec3(0.30, 0.78, 0.78), vec3(0.86, 0.94, 1.0), fres);
    float shift = 0.5 + 0.5 * sin(uTime * 0.55 + ndv * 3.2 + n.y * 2.4);
    tint = mix(tint, vec3(0.78, 0.68, 0.98), shift * 0.42);
    tint = mix(tint, vec3(1.0, 0.90, 0.72), (1.0 - shift) * 0.16 * fres);
    vec3 col = tint * fres * (0.85 + 0.25 * uGlow);
    col += vec3(0.40, 0.86, 0.84) * pow(ndv, 2.6) * 0.08;
    float alpha = clamp(0.035 + rim * (0.50 + 0.12 * uGlow + 0.06 * shift) + fres * 0.10, 0.0, 0.9);
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

const glowFragment = `
  uniform float uGlow;
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vec3 n = normalize(vNormal), v = normalize(vView);
    float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.2);
    vec3 l1 = normalize(vec3(-0.42, 0.72, 0.72));
    vec3 l2 = normalize(vec3(0.74, -0.28, 0.52));
    vec3 l3 = normalize(vec3(0.12, 0.94, 0.32));
    float twinkle = 0.72 + 0.28 * sin(uTime * 2.3);
    float s1 = pow(max(dot(n, normalize(l1 + v)), 0.0), 190.0) * twinkle;
    float s2 = pow(max(dot(n, normalize(l2 + v)), 0.0), 46.0) * (0.7 + 0.3 * sin(uTime * 1.4 + 1.7));
    float s3 = pow(max(dot(n, normalize(l3 + v)), 0.0), 320.0) * (0.6 + 0.4 * sin(uTime * 3.1 + 0.4));
    vec3 col = vec3(0.34, 0.86, 0.82) * rim * (0.52 + 0.25 * uGlow);
    col += vec3(0.78, 0.98, 0.98) * rim * rim * 0.55;
    col += vec3(1.0, 0.98, 0.92) * s1 * 1.8;
    col += vec3(0.78, 0.74, 1.0) * s2 * 0.4;
    col += vec3(1.0, 0.92, 0.78) * s3 * 1.5;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

const beamFragment = `
  uniform sampler2D uMap;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float a = texture2D(uMap, vUv).a * uOpacity;
    gl_FragColor = vec4(uColor, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

const pointsVertex = `
  attribute float aPhase;
  attribute float aSize;
  uniform float uTime;
  varying float vTwinkle;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float tw = 0.5 + 0.5 * sin(uTime * 1.6 + aPhase);
    vTwinkle = 0.25 + 0.75 * tw;
    gl_PointSize = aSize * (420.0 / max(1.0, -mv.z)) * (0.85 + 0.35 * tw);
    gl_Position = projectionMatrix * mv;
  }`

const rainVertex = `
  attribute float aPhase;
  attribute float aRadius;
  attribute float aSize;
  uniform float uTime;
  uniform float uBoost;
  varying float vTwinkle;
  void main() {
    float fall = fract(uTime * 0.16 + aPhase);
    float angle = aPhase * 6.2831 + uTime * 0.45 + fall * 5.0;
    float r = aRadius * (0.32 + fall * 1.15);
    vec3 p = vec3(cos(angle) * r, mix(0.1, -4.85, fall), sin(angle) * r);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float fade = smoothstep(0.0, 0.14, fall) * (1.0 - smoothstep(0.72, 1.0, fall));
    vTwinkle = fade * (0.55 + 0.45 * sin(uTime * 4.5 + aPhase * 30.0)) * (0.75 + 0.25 * uBoost);
    gl_PointSize = aSize * (420.0 / max(1.0, -mv.z));
    gl_Position = projectionMatrix * mv;
  }`

const pointsFragment = `
  uniform sampler2D uMap;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vTwinkle;
  void main() {
    float a = texture2D(uMap, gl_PointCoord).a * vTwinkle * uOpacity;
    gl_FragColor = vec4(uColor, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

function makeCanvas(size) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  return canvas
}

function canvasTexture(canvas) {
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

function glowMap() {
  const canvas = makeCanvas(128)
  const ctx = canvas.getContext('2d')
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  gradient.addColorStop(0, 'rgba(255,255,255,.95)')
  gradient.addColorStop(0.22, 'rgba(255,255,255,.42)')
  gradient.addColorStop(0.55, 'rgba(255,255,255,.12)')
  gradient.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 128, 128)
  return canvasTexture(canvas)
}

function petalMap() {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  const gradient = ctx.createLinearGradient(0, 0, 0, 128)
  gradient.addColorStop(0, 'rgba(255,255,255,0)')
  gradient.addColorStop(0.22, 'rgba(255,255,255,.9)')
  gradient.addColorStop(0.68, 'rgba(255,255,255,.58)')
  gradient.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = gradient
  ctx.beginPath()
  ctx.moveTo(32, 4)
  ctx.bezierCurveTo(56, 34, 60, 80, 32, 124)
  ctx.bezierCurveTo(4, 80, 8, 34, 32, 4)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,.4)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(32, 20)
  ctx.lineTo(32, 106)
  ctx.stroke()
  return canvasTexture(canvas)
}

function cloudMap() {
  const canvas = makeCanvas(256)
  const ctx = canvas.getContext('2d')
  let state = 97
  const random = () => ((state = state * 16807 % 2147483647) - 1) / 2147483646
  for (let i = 0; i < 26; i++) {
    const angle = random() * Math.PI * 2
    const dist = random() * 52
    const x = 128 + Math.cos(angle) * dist
    const y = 128 + Math.sin(angle) * dist * 0.62
    const r = 34 + random() * 52
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r)
    gradient.addColorStop(0, 'rgba(255,255,255,.17)')
    gradient.addColorStop(0.55, 'rgba(255,255,255,.07)')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  return canvasTexture(canvas)
}

function outerArrayMap() {
  const canvas = makeCanvas(512)
  const ctx = canvas.getContext('2d')
  ctx.translate(256, 256)
  ctx.strokeStyle = '#ffffff'
  ctx.fillStyle = '#ffffff'
  ctx.lineCap = 'round'
  const circle = (r, width, alpha = 1) => {
    ctx.globalAlpha = alpha
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.stroke()
  }
  circle(246, 3)
  circle(238, 1.2, 0.8)
  circle(220, 1.8, 0.7)
  for (let i = 0; i < 24; i++) {
    ctx.save()
    ctx.rotate(i * Math.PI / 12)
    ctx.globalAlpha = i % 3 === 0 ? 0.9 : 0.5
    ctx.lineWidth = i % 3 === 0 ? 2.6 : 1.2
    ctx.beginPath()
    ctx.moveTo(0, -238)
    ctx.lineTo(0, -246)
    ctx.stroke()
    ctx.restore()
  }
  for (let i = 0; i < 12; i++) {
    ctx.save()
    ctx.rotate(i * Math.PI / 6 + Math.PI / 12)
    ctx.globalAlpha = 0.85
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(0, -230)
    ctx.lineTo(5, -236)
    ctx.lineTo(0, -242)
    ctx.lineTo(-5, -236)
    ctx.closePath()
    ctx.stroke()
    ctx.restore()
  }
  for (let i = 0; i < 8; i++) {
    ctx.save()
    ctx.rotate(i * Math.PI / 4)
    ctx.globalAlpha = 0.55
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.moveTo(0, -214)
    ctx.bezierCurveTo(-22, -204, -20, -184, 0, -176)
    ctx.bezierCurveTo(20, -184, 22, -204, 0, -214)
    ctx.stroke()
    ctx.restore()
  }
  return canvasTexture(canvas)
}

function innerArrayMap() {
  const canvas = makeCanvas(512)
  const ctx = canvas.getContext('2d')
  ctx.translate(256, 256)
  ctx.strokeStyle = '#ffffff'
  ctx.fillStyle = '#ffffff'
  ctx.lineCap = 'round'
  const circle = (r, width, alpha = 1) => {
    ctx.globalAlpha = alpha
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.stroke()
  }
  circle(126, 2.4, 0.9)
  circle(116, 1, 0.55)
  circle(56, 1.8, 0.8)
  circle(46, 1, 0.5)
  for (let i = 0; i < 8; i++) {
    ctx.save()
    ctx.rotate(i * Math.PI / 4)
    ctx.globalAlpha = 0.82
    ctx.lineWidth = 1.9
    ctx.beginPath()
    ctx.moveTo(0, -108)
    ctx.bezierCurveTo(-18, -96, -16, -72, 0, -60)
    ctx.bezierCurveTo(16, -72, 18, -96, 0, -108)
    ctx.stroke()
    ctx.globalAlpha = 0.4
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(0, -98)
    ctx.lineTo(0, -68)
    ctx.stroke()
    ctx.restore()
  }
  for (let i = 0; i < 8; i++) {
    ctx.save()
    ctx.rotate(i * Math.PI / 4 + Math.PI / 8)
    ctx.globalAlpha = 0.8
    ctx.beginPath()
    ctx.arc(0, -126, 3.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  ctx.globalAlpha = 0.7
  ctx.lineWidth = 1.8
  for (let i = 0; i < 3; i++) {
    ctx.save()
    ctx.rotate(i * Math.PI * 2 / 3)
    ctx.beginPath()
    ctx.arc(0, -18, 18, 0.35, 2.5)
    ctx.stroke()
    ctx.restore()
  }
  ctx.globalAlpha = 0.9
  ctx.beginPath()
  ctx.arc(0, 0, 4.5, 0, Math.PI * 2)
  ctx.fill()
  return canvasTexture(canvas)
}

function beamMap() {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  const across = ctx.createLinearGradient(0, 0, 64, 0)
  across.addColorStop(0, 'rgba(255,255,255,0)')
  across.addColorStop(0.34, 'rgba(255,255,255,.22)')
  across.addColorStop(0.5, 'rgba(255,255,255,.55)')
  across.addColorStop(0.66, 'rgba(255,255,255,.22)')
  across.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = across
  ctx.fillRect(0, 0, 64, 256)
  ctx.globalCompositeOperation = 'destination-in'
  const along = ctx.createLinearGradient(0, 0, 0, 256)
  along.addColorStop(0, 'rgba(255,255,255,0)')
  along.addColorStop(0.22, 'rgba(255,255,255,.65)')
  along.addColorStop(0.5, 'rgba(255,255,255,1)')
  along.addColorStop(0.78, 'rgba(255,255,255,.65)')
  along.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = along
  ctx.fillRect(0, 0, 64, 256)
  ctx.globalCompositeOperation = 'source-over'
  return canvasTexture(canvas)
}

export function createSpiritOrb(scene) {
  const group = new THREE.Group()
  group.position.set(0, 0, ORB_Z)
  scene.world.add(group)

  const add = (geometry, material, parent, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }

  const glowTexture = glowMap()

  // 聚灵阵：地面两重旋转光纹，不占行走空间。
  const arrayGroup = new THREE.Group()
  arrayGroup.position.y = 0.03
  group.add(arrayGroup)
  const arrayOuter = new THREE.Group()
  const arrayInner = new THREE.Group()
  arrayGroup.add(arrayOuter, arrayInner)
  const outerMaterial = new THREE.MeshBasicMaterial({
    map: outerArrayMap(), color: '#a9ecd8', transparent: true, opacity: 0.34,
    blending: THREE.AdditiveBlending, depthWrite: false
  })
  const innerMaterial = new THREE.MeshBasicMaterial({
    map: innerArrayMap(), color: '#ffe2ad', transparent: true, opacity: 0.4,
    blending: THREE.AdditiveBlending, depthWrite: false
  })
  for (const [parent, material, size] of [[arrayOuter, outerMaterial, 4.1], [arrayInner, innerMaterial, 2.5]]) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material)
    plane.rotation.x = -Math.PI / 2
    plane.renderOrder = 1
    parent.add(plane)
  }

  // 月华光柱：两片交叉光幕，穿过灵珠。
  const beamMaterial = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: beamMap() }, uColor: { value: new THREE.Color('#c4f6ee') }, uOpacity: { value: 0.24 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: beamFragment,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  })
  const beam = new THREE.Group()
  beam.position.y = PEARL_Y
  group.add(beam)
  for (const angle of [0, Math.PI / 2]) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 4.7), beamMaterial)
    plane.rotation.y = angle
    plane.renderOrder = 1
    beam.add(plane)
  }

  const pearl = new THREE.Group()
  pearl.position.y = PEARL_Y
  group.add(pearl)

  // 月玉珠心。
  const coreMaterial = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uGlow: { value: 0 } },
    vertexShader: coreVertex, fragmentShader: coreFragment
  })
  add(new THREE.SphereGeometry(0.40, 64, 48), coreMaterial, pearl)

  // 冰璃外壳与边缘流光。
  const glassMaterial = new THREE.ShaderMaterial({
    uniforms: { uGlow: { value: 0 }, uTime: { value: 0 } },
    vertexShader: glassVertex, fragmentShader: glassFragment,
    transparent: true, depthWrite: false
  })
  const glass = add(new THREE.SphereGeometry(0.52, 72, 48), glassMaterial, pearl)
  glass.renderOrder = 3
  const glowMaterial = new THREE.ShaderMaterial({
    uniforms: { uGlow: { value: 0 }, uTime: { value: 0 } },
    vertexShader: glassVertex, fragmentShader: glowFragment,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  })
  const glowShell = add(new THREE.SphereGeometry(0.532, 72, 48), glowMaterial, pearl)
  glowShell.renderOrder = 4

  // 珠内流光丝。
  const ribbonMaterial = new THREE.MeshBasicMaterial({
    color: '#c8fff1', transparent: true, opacity: 0.42,
    blending: THREE.AdditiveBlending, depthWrite: false
  })
  const ribbons = new THREE.Group()
  pearl.add(ribbons)
  for (let i = 0; i < 3; i++) {
    const points = []
    for (let j = 0; j <= 56; j++) {
      const t = j / 56, a = t * Math.PI * 3.5 + i * Math.PI * 2 / 3
      const r = 0.44 * Math.sin(Math.PI * (0.12 + t * 0.76))
      points.push(new THREE.Vector3(Math.cos(a) * r, (t - 0.5) * 0.70, Math.sin(a) * r))
    }
    const ribbon = add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 56, 0.007, 5, false), ribbonMaterial, ribbons)
    ribbon.renderOrder = 2
  }

  // 周而复始向外荡开的灵光波纹。
  const pulseRings = []
  for (let i = 0; i < 4; i++) {
    const material = new THREE.SpriteMaterial({
      map: glowTexture, color: i % 2 ? '#d9fff6' : '#e4dcff', transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false
    })
    const sprite = new THREE.Sprite(material)
    sprite.renderOrder = 1
    pearl.add(sprite)
    pulseRings.push({ sprite, material, offset: i / 4 })
  }

  // 月晕。
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture, color: '#bdf8ea', transparent: true, opacity: 0.4,
    blending: THREE.AdditiveBlending, depthWrite: false
  }))
  halo.scale.set(2.0, 2.0, 1)
  pearl.add(halo)
  const haloOuter = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture, color: '#59cbb8', transparent: true, opacity: 0.16,
    blending: THREE.AdditiveBlending, depthWrite: false
  }))
  haloOuter.scale.set(4.2, 4.2, 1)
  pearl.add(haloOuter)

  // 云气。
  const mistTexture = cloudMap()
  const mist = new THREE.Group()
  pearl.add(mist)
  const mistPuffs = []
  let state = 311
  const random = () => ((state = state * 16807 % 2147483647) - 1) / 2147483646
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI * 2 / 6 + random() * 0.5
    const radius = 0.7 + random() * 0.55
    const baseY = -0.25 + random() * 0.55
    const puff = new THREE.Sprite(new THREE.SpriteMaterial({
      map: mistTexture, color: i % 2 ? '#c4f0ea' : '#d9e6ff', transparent: true,
      opacity: 0.1 + random() * 0.05, blending: THREE.AdditiveBlending, depthWrite: false
    }))
    const scale = 2.5 + random() * 1.5
    puff.scale.set(scale, scale * 0.6, 1)
    puff.position.set(Math.cos(angle) * radius, baseY, Math.sin(angle) * radius)
    mist.add(puff)
    mistPuffs.push({ puff, baseY, speed: 0.35 + random() * 0.4, phase: random() * Math.PI * 2 })
  }

  // 飘散光瓣。
  const petalTexture = petalMap()
  const petals = []
  const petalColors = ['#d8fff4', '#fff2d0', '#e2dcff']
  for (let i = 0; i < 14; i++) {
    const material = new THREE.SpriteMaterial({
      map: petalTexture, color: petalColors[i % petalColors.length], transparent: true,
      opacity: 0.38 + random() * 0.24, blending: THREE.AdditiveBlending, depthWrite: false
    })
    const sprite = new THREE.Sprite(material)
    const width = 0.15 + random() * 0.12
    sprite.scale.set(width, width * 1.9, 1)
    sprite.renderOrder = 2
    pearl.add(sprite)
    petals.push({
      sprite, material,
      radius: 0.85 + random() * 0.85,
      angle: random() * Math.PI * 2,
      baseY: -0.9 + random() * 1.8,
      orbitSpeed: (i % 5 === 0 ? -1 : 1) * (0.1 + random() * 0.16),
      bobAmp: 0.07 + random() * 0.1,
      bobSpeed: 0.45 + random() * 0.6,
      bobPhase: random() * Math.PI * 2,
      spin: (random() - 0.5) * 0.5,
      baseRotation: random() * Math.PI * 2
    })
  }

  // 灵光尘与星屑，沿螺旋臂环绕并逐粒明灭。
  const motes = (count, minR, maxR, minSize, maxSize, color, opacity, seed, arms = 3) => {
    const positions = []
    const phases = []
    const sizes = []
    let s = seed
    const rand = () => ((s = s * 16807 % 2147483647) - 1) / 2147483646
    for (let i = 0; i < count; i++) {
      const t = i / count
      const radius = minR + t * (maxR - minR)
      const angle = (i % arms) * Math.PI * 2 / arms + radius * 5.6 + (rand() - 0.5) * 0.6
      positions.push(Math.cos(angle) * radius, (rand() - 0.5) * (0.55 + t), Math.sin(angle) * radius)
      phases.push(rand() * Math.PI * 2)
      sizes.push(minSize + rand() * (maxSize - minSize))
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1))
    geometry.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1))
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uMap: { value: glowTexture },
        uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity }
      },
      vertexShader: pointsVertex, fragmentShader: pointsFragment,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    })
    const points = new THREE.Points(geometry, material)
    points.renderOrder = 2
    pearl.add(points)
    return { points, material }
  }
  const moteDust = motes(66, 0.72, 1.48, 0.055, 0.095, '#d6fff3', 0.95, 21, 3)
  const sparkles = motes(30, 0.85, 1.72, 0.1, 0.16, '#ffedc4', 0.85, 57, 2)

  // 灵露：从珠身螺旋洒落、一路坠向地面聚灵阵的光点。
  const rainCount = 32
  let rainDust
  {
    const positions = [], phases = [], radii = [], sizes = []
    let s = 733
    const rand = () => ((s = s * 16807 % 2147483647) - 1) / 2147483646
    for (let i = 0; i < rainCount; i++) {
      positions.push(0, 0, 0)
      phases.push(i / rainCount + (rand() - 0.5) * 0.02)
      radii.push(0.16 + rand() * 0.5)
      sizes.push(0.06 + rand() * 0.045)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1))
    geometry.setAttribute('aRadius', new THREE.Float32BufferAttribute(radii, 1))
    geometry.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1))
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uBoost: { value: 0 }, uMap: { value: glowTexture },
        uColor: { value: new THREE.Color('#e2fff7') }, uOpacity: { value: 0.9 }
      },
      vertexShader: rainVertex, fragmentShader: pointsFragment,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    })
    const points = new THREE.Points(geometry, material)
    points.frustumCulled = false
    points.renderOrder = 2
    pearl.add(points)
    rainDust = { points, material }
  }

  const light = new THREE.PointLight('#8ef0dc', 16, 12, 1.8)
  pearl.add(light)

  const hit = add(new THREE.BoxGeometry(2.4, 2.4, 2.4), new THREE.MeshBasicMaterial({
    transparent: true, opacity: 0, depthWrite: false, colorWrite: false
  }), group, 0, PEARL_Y, 0)
  hit.visible = false
  hit.userData = { kind: 'orb', item: { name: '归阁灵珠' } }

  let hovered = 0
  return {
    hit,
    setHovered(value) { hovered = value ? 1 : 0 },
    update(time, animate) {
      const t = animate ? time : 0
      const pulse = 0.5 + 0.5 * Math.sin(t * 1.4)
      pearl.position.y = PEARL_Y + Math.sin(t * 0.72) * 0.075
      ribbons.rotation.y = t * 0.26
      ribbons.rotation.z = Math.sin(t * 0.35) * 0.1
      for (const ring of pulseRings) {
        const p = (t * 0.22 + ring.offset) % 1
        const scale = 1.2 + p * 3.4
        ring.sprite.scale.set(scale, scale, 1)
        ring.material.opacity = Math.min(1, p / 0.1) * Math.pow(1 - p, 2) * (0.28 + hovered * 0.1)
      }
      beam.rotation.y = t * 0.055
      arrayGroup.scale.setScalar(1 + Math.sin(t * 1.2) * 0.015)
      arrayOuter.rotation.y = t * 0.035
      arrayInner.rotation.y = -t * 0.07
      outerMaterial.opacity = 0.3 + pulse * 0.08 + hovered * 0.1
      innerMaterial.opacity = 0.36 + pulse * 0.1 + hovered * 0.12
      beamMaterial.uniforms.uOpacity.value = 0.2 + pulse * 0.05 + hovered * 0.08
      mist.rotation.y = t * 0.05
      for (const item of mistPuffs) item.puff.position.y = item.baseY + Math.sin(t * item.speed + item.phase) * 0.11
      for (const petal of petals) {
        const a = petal.angle + t * petal.orbitSpeed
        petal.sprite.position.set(
          Math.cos(a) * petal.radius,
          petal.baseY + Math.sin(t * petal.bobSpeed + petal.bobPhase) * petal.bobAmp,
          Math.sin(a) * petal.radius
        )
        petal.material.rotation = petal.baseRotation + t * petal.spin
      }
      for (const set of [moteDust, sparkles]) set.material.uniforms.uTime.value = t
      moteDust.points.rotation.y = -t * 0.28
      sparkles.points.rotation.y = t * 0.22
      moteDust.points.position.y = Math.sin(t * 0.8) * 0.06
      sparkles.points.position.y = Math.cos(t * 0.6) * 0.08
      rainDust.material.uniforms.uTime.value = t
      rainDust.material.uniforms.uBoost.value = hovered
      coreMaterial.uniforms.uTime.value = t
      coreMaterial.uniforms.uGlow.value = hovered
      glassMaterial.uniforms.uGlow.value = hovered
      glassMaterial.uniforms.uTime.value = t
      glowMaterial.uniforms.uGlow.value = hovered
      glowMaterial.uniforms.uTime.value = t
      ribbonMaterial.opacity = 0.36 + pulse * 0.1 + hovered * 0.08
      light.intensity = 16 + hovered * 7 + pulse * 1.6
      halo.scale.setScalar(2.0 + pulse * 0.12 + hovered * 0.2)
      halo.material.opacity = 0.38 + hovered * 0.12 + pulse * 0.06
      haloOuter.material.opacity = 0.15 + hovered * 0.06 + pulse * 0.04
      halo.material.color.setHSL(0.47 + Math.sin(t * 0.35) * 0.05, 0.62, 0.82)
    }
  }
}
