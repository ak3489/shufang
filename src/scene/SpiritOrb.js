import * as THREE from 'three'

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
    // Slow domain-warped swirl of the inner cloud.
    vec3 q = p * 2.1;
    vec3 warp = vec3(
      noise(q + vec3(0.0, t * 0.11, 1.7)),
      noise(q.yzx + vec3(4.2, -t * 0.09, 0.6)),
      noise(q.zxy + vec3(1.3, 2.8, t * 0.08)));
    q += (warp - 0.5) * 1.35;
    float cloud = noise(q * 1.45 + vec3(0.0, t * 0.16, 0.0));
    cloud = cloud * 0.62 + noise(q * 2.8 - vec3(t * 0.12, 0.4, t * 0.05)) * 0.38;
    // Luminous veins drifting through the cloud.
    float phase = q.y * 6.4 + q.x * 2.6 + cloud * 4.2 - t * 0.42;
    float vein = pow(max(0.0, 1.0 - abs(sin(phase))), 9.0);
    float veinFine = pow(max(0.0, 1.0 - abs(sin(phase * 0.53 + 1.4 + t * 0.13))), 16.0);
    // Deep jade body with a bright heart visible through the glass.
    float heart = pow(facing, 1.7);
    vec3 abyss = vec3(0.003, 0.035, 0.045);
    vec3 jade = vec3(0.018, 0.30, 0.24);
    vec3 aqua = vec3(0.30, 0.92, 0.70);
    vec3 gold = vec3(1.00, 0.76, 0.42);
    vec3 col = mix(abyss, jade, smoothstep(0.22, 0.92, cloud + (1.0 - facing) * 0.35));
    col = mix(col, aqua, clamp(vein * (0.35 + 0.65 * heart), 0.0, 1.0) * 0.9);
    col += gold * veinFine * (0.22 + 0.24 * uGlow) * (0.35 + 0.65 * heart);
    col += vec3(0.32, 0.88, 0.68) * pow(cloud, 3.0) * heart * 0.75;
    col += vec3(0.55, 1.0, 0.82) * heart * (0.34 + 0.28 * uGlow);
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
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vec3 n = normalize(vNormal), v = normalize(vView);
    float ndv = clamp(dot(n, v), 0.0, 1.0);
    float fres = pow(1.0 - ndv, 1.9);
    float rim = pow(1.0 - ndv, 2.7);
    // Slight dispersion: the rim tints from jade to pale aqua.
    vec3 tint = mix(vec3(0.08, 0.52, 0.42), vec3(0.58, 0.95, 0.80), fres);
    vec3 col = tint * fres * (0.9 + 0.25 * uGlow);
    col += vec3(0.20, 0.66, 0.54) * pow(ndv, 2.4) * 0.10;
    float alpha = clamp(0.05 + rim * (0.56 + 0.12 * uGlow) + fres * 0.12, 0.0, 0.92);
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

const glowFragment = `
  uniform float uGlow;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vec3 n = normalize(vNormal), v = normalize(vView);
    float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.2);
    vec3 l1 = normalize(vec3(-0.42, 0.72, 0.72));
    vec3 l2 = normalize(vec3(0.74, -0.28, 0.52));
    float s1 = pow(max(dot(n, normalize(l1 + v)), 0.0), 190.0);
    float s2 = pow(max(dot(n, normalize(l2 + v)), 0.0), 52.0);
    vec3 col = vec3(0.16, 0.78, 0.62) * rim * (0.55 + 0.25 * uGlow);
    col += vec3(0.35, 1.0, 0.8) * rim * rim * 0.5;
    col += vec3(1.0, 0.97, 0.88) * s1 * 1.6;
    col += vec3(0.5, 0.92, 0.8) * s2 * 0.4;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

function stoneMap(base, vein, seed = 73) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, 512, 512)
  let state = seed
  const random = () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
  // Soft cloudy patches give the stone depth.
  for (let i = 0; i < 70; i++) {
    const x = random() * 512, y = random() * 512, r = 30 + random() * 90
    const shade = ctx.createRadialGradient(x, y, 0, x, y, r)
    shade.addColorStop(0, i % 2 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.07)')
    shade.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = shade
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  // Fine mineral veins wandering across the surface.
  ctx.strokeStyle = vein
  for (let i = 0; i < 16; i++) {
    ctx.globalAlpha = 0.12 + random() * 0.22
    ctx.lineWidth = 0.6 + random() * 1.8
    let x = random() * 512, y = random() * 512
    ctx.beginPath()
    ctx.moveTo(x, y)
    for (let step = 0; step < 7; step++) {
      x += (random() - 0.5) * 120
      y += (random() - 0.5) * 120
      ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return map
}

function glowMap() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  gradient.addColorStop(0, 'rgba(255,255,255,.95)')
  gradient.addColorStop(0.22, 'rgba(255,255,255,.42)')
  gradient.addColorStop(0.55, 'rgba(255,255,255,.12)')
  gradient.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(canvas)
}

export function createSpiritOrb(scene, mergeStatic) {
  const group = new THREE.Group()
  group.position.set(0, 0, -0.7)
  scene.world.add(group)
  const stoneLight = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', map: stoneMap('#d9d6c8', '#8d9a90', 73), roughness: 0.34, metalness: 0.02,
    clearcoat: 0.6, clearcoatRoughness: 0.24
  })
  const stoneDark = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', map: stoneMap('#2c3532', '#7d8a82', 191), roughness: 0.3, metalness: 0.04,
    clearcoat: 0.55, clearcoatRoughness: 0.26
  })
  const gold = new THREE.MeshPhysicalMaterial({
    color: '#c9a35a', metalness: 0.92, roughness: 0.24, clearcoat: 0.35, clearcoatRoughness: 0.32
  })
  const jade = new THREE.MeshPhysicalMaterial({
    color: '#4f9b85', roughness: 0.16, metalness: 0.03, clearcoat: 0.95,
    clearcoatRoughness: 0.12, emissive: '#154638', emissiveIntensity: 0.5
  })
  const add = (geometry, material, parent, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  const tier = (top, bottom, height, material, y, sides = 12) =>
    add(new THREE.CylinderGeometry(top, bottom, height, sides), material, group, 0, y, 0)
  const horizontalRing = (parent, radius, tube, material, y, segments = 72) => {
    const ring = add(new THREE.TorusGeometry(radius, tube, 8, segments), material, parent, 0, y, 0)
    ring.rotation.x = Math.PI / 2
    return ring
  }
  const shadowCanvas = document.createElement('canvas')
  shadowCanvas.width = shadowCanvas.height = 128
  const shadowContext = shadowCanvas.getContext('2d')
  const shadowGradient = shadowContext.createRadialGradient(64, 64, 30, 64, 64, 64)
  shadowGradient.addColorStop(0, 'rgba(18,11,6,.55)')
  shadowGradient.addColorStop(0.55, 'rgba(18,11,6,.32)')
  shadowGradient.addColorStop(1, 'rgba(18,11,6,0)')
  shadowContext.fillStyle = shadowGradient
  shadowContext.fillRect(0, 0, 128, 128)
  const contact = add(new THREE.PlaneGeometry(2.55, 2.55), new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false
  }), group, 0, 0.025, 0)
  contact.rotation.x = -Math.PI / 2
  // A layered, twelve-sided polished stone stand with gold and jade inlay.
  tier(0.86, 0.92, 0.13, stoneDark, 0.075)
  tier(0.84, 0.87, 0.045, gold, 0.158)
  tier(0.73, 0.83, 0.19, stoneLight, 0.27)
  tier(0.75, 0.75, 0.045, gold, 0.375)
  tier(0.65, 0.72, 0.12, stoneDark, 0.45)
  tier(0.60, 0.65, 0.055, gold, 0.535)
  tier(0.41, 0.56, 0.12, stoneLight, 0.62)
  const profile = [[0.38, 0.66], [0.32, 0.70], [0.23, 0.80], [0.20, 0.91],
    [0.25, 1.02], [0.37, 1.08], [0.43, 1.12], [0.42, 1.17]]
  add(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 40), jade, group)
  for (const [r, y] of [[0.36, 0.69], [0.25, 0.99], [0.43, 1.15]]) horizontalRing(group, r, 0.025, gold, y)
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6
    const inset = new THREE.Group()
    inset.position.set(Math.sin(a) * 0.76, 0.27, Math.cos(a) * 0.76)
    inset.rotation.y = a
    group.add(inset)
    const diamond = add(new THREE.BoxGeometry(0.105, 0.105, 0.026), gold, inset)
    diamond.rotation.z = Math.PI / 4
    const inlay = add(new THREE.BoxGeometry(0.065, 0.065, 0.028), jade, inset, 0, 0, 0.013)
    inlay.rotation.z = Math.PI / 4
  }
  // Curved stone petals cradle the hovering pearl.
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3
    const point = (r, y) => new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r)
    const curve = new THREE.CatmullRomCurve3([point(0.28, 1.02), point(0.49, 1.13), point(0.55, 1.32), point(0.49, 1.43)])
    add(new THREE.TubeGeometry(curve, 18, 0.028, 7, false), stoneLight, group)
    const tip = point(0.49, 1.43)
    add(new THREE.SphereGeometry(0.052, 12, 8), jade, group, tip.x, tip.y, tip.z)
  }
  mergeStatic(group)

  const pearl = new THREE.Group()
  pearl.position.y = 1.78
  group.add(pearl)

  // Deep jade heart.
  const coreMaterial = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uGlow: { value: 0 } },
    vertexShader: coreVertex, fragmentShader: coreFragment
  })
  add(new THREE.SphereGeometry(0.40, 64, 48), coreMaterial, pearl)

  // Glass shell with fresnel tint and a separate additive rim for glints.
  const glassMaterial = new THREE.ShaderMaterial({
    uniforms: { uGlow: { value: 0 } },
    vertexShader: glassVertex, fragmentShader: glassFragment,
    transparent: true, depthWrite: false
  })
  const glass = add(new THREE.SphereGeometry(0.52, 72, 48), glassMaterial, pearl)
  glass.renderOrder = 3
  const glowMaterial = new THREE.ShaderMaterial({
    uniforms: { uGlow: { value: 0 } },
    vertexShader: glassVertex, fragmentShader: glowFragment,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  })
  const glowShell = add(new THREE.SphereGeometry(0.532, 72, 48), glowMaterial, pearl)
  glowShell.renderOrder = 4

  // Energy ribbons swirling inside the glass.
  const ribbonMaterial = new THREE.MeshBasicMaterial({
    color: '#a6ffe0', transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false
  })
  const ribbons = new THREE.Group()
  pearl.add(ribbons)
  for (let i = 0; i < 3; i++) {
    const points = []
    for (let j = 0; j <= 56; j++) {
      const t = j / 56, a = t * Math.PI * 3.5 + i * Math.PI * 2 / 3
      const r = 0.455 * Math.sin(Math.PI * (0.12 + t * 0.76))
      points.push(new THREE.Vector3(Math.cos(a) * r, (t - 0.5) * 0.72, Math.sin(a) * r))
    }
    const ribbon = add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 56, 0.008, 5, false), ribbonMaterial, ribbons)
    ribbon.renderOrder = 2
  }

  const glowTexture = glowMap()
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture, color: '#8ff7d6', transparent: true, opacity: 0.36,
    blending: THREE.AdditiveBlending, depthWrite: false
  }))
  halo.scale.set(1.9, 1.9, 1)
  pearl.add(halo)
  const haloOuter = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture, color: '#2fbf96', transparent: true, opacity: 0.18,
    blending: THREE.AdditiveBlending, depthWrite: false
  }))
  haloOuter.scale.set(3.6, 3.6, 1)
  pearl.add(haloOuter)

  const light = new THREE.PointLight('#6fe8bf', 8, 5.4, 2)
  pearl.add(light)

  const dust = (count, minR, maxR, size, color, opacity, seed) => {
    const positions = []
    for (let i = 0; i < count; i++) {
      const a = i * seed
      const r = minR + (i % 7) * ((maxR - minR) / 7)
      positions.push(Math.cos(a) * r, Math.sin(i * 1.7) * 0.66, Math.sin(a) * r)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    return new THREE.Points(geometry, new THREE.PointsMaterial({
      map: glowTexture, color, size, transparent: true, opacity,
      blending: THREE.AdditiveBlending, depthWrite: false
    }))
  }
  const motes = dust(56, 0.60, 0.98, 0.055, '#cdfbe4', 0.78, 2.39996)
  const sparkles = dust(22, 0.72, 1.12, 0.11, '#ffe9b8', 0.5, 1.9132)
  pearl.add(motes, sparkles)

  const hit = add(new THREE.BoxGeometry(1.8, 2.5, 1.8), new THREE.MeshBasicMaterial({
    transparent: true, opacity: 0, depthWrite: false, colorWrite: false
  }), group, 0, 1.25, 0)
  hit.visible = false
  hit.userData = { kind: 'orb', item: { name: '归阁灵珠' } }
  let hovered = 0
  return {
    hit,
    setHovered(value) { hovered = value ? 1 : 0 },
    update(time, animate) {
      const t = animate ? time : 0
      const pulse = 0.5 + 0.5 * Math.sin(t * 1.6)
      pearl.position.y = 1.78 + Math.sin(t * 1.25) * 0.04
      ribbons.rotation.y = t * 0.32
      ribbons.rotation.z = Math.sin(t * 0.4) * 0.12
      motes.rotation.y = -t * 0.24
      sparkles.rotation.y = t * 0.16
      motes.position.y = Math.sin(t * 0.9) * 0.04
      sparkles.position.y = Math.cos(t * 0.7) * 0.05
      coreMaterial.uniforms.uTime.value = t
      coreMaterial.uniforms.uGlow.value = hovered
      glassMaterial.uniforms.uGlow.value = hovered
      glowMaterial.uniforms.uGlow.value = hovered
      ribbonMaterial.opacity = 0.42 + pulse * 0.12 + hovered * 0.08
      light.intensity = 8 + hovered * 5 + pulse * 1.2
      halo.material.opacity = 0.34 + hovered * 0.12 + pulse * 0.06
      haloOuter.material.opacity = 0.16 + hovered * 0.06 + pulse * 0.04
    }
  }
}
