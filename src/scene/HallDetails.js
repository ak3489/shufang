import * as THREE from 'three'
 



// 托柱立在书柜顶冠上，从柜顶一直顶到梁下，不再占用地面走道。
function upperColumn(scene, x, z, baseY = 4.52) {
  const { wood, woodLight, woodDark, redWood, brass, carving } = scene.mats
  const cylinder = (top, bottom, height, material, y, sides = 20) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, sides), material)
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    mesh.receiveShadow = true
    scene.world.add(mesh)
    return mesh
  }
  // 柱础压在书柜顶冠上。
  cylinder(0.50, 0.56, 0.16, woodDark, baseY + 0.08, 12)
  cylinder(0.46, 0.50, 0.12, woodLight, baseY + 0.22, 12)
  cylinder(0.41, 0.45, 0.10, brass, baseY + 0.33, 12)
  const shaftHeight = 1.45
  const shaftY = baseY + 0.38 + shaftHeight / 2
  const column = cylinder(0.36, 0.40, shaftHeight, redWood, shaftY, 24)
  const uv = column.geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i), v = uv.getY(i)
    uv.setXY(i, u * 1.1, v * 2)
  }
  const capY = baseY + 0.38 + shaftHeight
  for (const y of [capY - 0.06, capY - 0.42]) cylinder(0.405, 0.405, 0.055, brass, y, 24)
  // 斗与柱头。
  cylinder(0.39, 0.39, 0.34, woodDark, capY + 0.17, 24)
  for (const y of [capY + 0.02, capY + 0.32]) cylinder(0.405, 0.405, 0.035, woodLight, y, 24)
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6
    const around = (angle, y) => [x + Math.sin(angle) * 0.397, y, z + Math.cos(angle) * 0.397]
    const points = [around(a, capY + 0.28), around(a + 0.18, capY + 0.17), around(a, capY + 0.06), around(a - 0.18, capY + 0.17)]
    for (let j = 0; j < 4; j++) scene.roundBeam(scene.world, points[j], points[(j + 1) % 4], 0.012, woodLight, 6)
  }
  cylinder(0.42, 0.38, 0.14, woodLight, capY + 0.42, 24)
  cylinder(0.49, 0.46, 0.12, brass, capY + 0.55, 24)
  cylinder(0.50, 0.42, 0.18, wood, capY + 0.68, 24)
  // 叠斗托梁，顶到天花梁下。
  for (let tier = 0; tier < 4; tier++) {
    const y = capY + 0.92 + tier * 0.16
    scene.box(0.95 + tier * 0.34, 0.13, 0.48 + tier * 0.12, tier % 2 ? woodLight : wood, x, y, z)
    scene.box(0.48 + tier * 0.12, 0.13, 0.95 + tier * 0.34, tier % 2 ? wood : woodLight, x, y + 0.04, z)
  }
  scene.box(1.9, 0.09, 0.9, carving, x, capY + 1.60, z)
  for (const side of [-1, 1]) {
    const brace = scene.box(0.92, 0.16, 0.22, woodLight, x + side * 0.48, capY + 0.82, z)
    brace.rotation.z = side * 0.48
  }
}


function lantern(scene, x, y, z, scale = 1) {
  const { woodDark, redWood, brass, paper, roof } = scene.mats
  const group = new THREE.Group()
  group.position.set(x, y, z)
  group.scale.setScalar(scale)
  scene.world.add(group)
  const cylinder = (r1, r2, h, mat, cy) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 6), mat)
    m.position.y = cy
    group.add(m)
  }
  cylinder(0.32, 0.37, 0.76, paper, 0)
  cylinder(0.41, 0.41, 0.07, brass, 0.39)
  cylinder(0.41, 0.41, 0.07, brass, -0.39)
  cylinder(0.14, 0.47, 0.19, roof, 0.51)
  cylinder(0.19, 0.23, 0.055, brass, 0.625)
  cylinder(0.34, 0.28, 0.07, woodDark, -0.45)
  cylinder(0.18, 0.12, 0.12, brass, -0.48)
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3
    const dx = Math.sin(a) * 0.35, dz = Math.cos(a) * 0.35
    scene.roundBeam(group, [dx, -0.38, dz], [dx, 0.38, dz], 0.027, redWood)
    const b = a + Math.PI / 6
    const cx = Math.sin(b) * 0.33, cz = Math.cos(b) * 0.33
    const tx = Math.cos(b), tz = -Math.sin(b)
    for (const u of [-0.12, 0.12]) {
      scene.roundBeam(group, [cx + tx * u, -0.32, cz + tz * u],
        [cx + tx * u, 0.32, cz + tz * u], 0.012, redWood)
    }
    for (const y of [-0.25, 0.20]) {
      scene.roundBeam(group, [cx - tx * 0.16, y, cz - tz * 0.16],
        [cx + tx * 0.16, y, cz + tz * 0.16], 0.012, brass)
    }
    const point = (u, y) => [cx + tx * u, y, cz + tz * u]
    for (const y of [-0.17, 0.12]) {
      scene.roundBeam(group, point(-0.12, y), point(0.12, y), 0.009, redWood)
    }
    for (const y of [-0.02, 0.30]) {
      const p = [point(-0.075, y), point(0, y + 0.065), point(0.075, y), point(0, y - 0.065)]
      for (let j = 0; j < p.length; j++) scene.roundBeam(group, p[j], p[(j + 1) % p.length], 0.009, brass)
    }
  }
  scene.roundBeam(group, [0, 0.59, 0], [0, (8.3 - y) / scale, 0], 0.024, woodDark)
  scene.roundBeam(group, [0, -0.54, 0], [0, -0.78, 0], 0.025, brass)
  const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.085, 0.28, 12), redWood)
  tassel.position.y = -0.9
  group.add(tassel)
  if (scene.mats.lanternGlow) {
    for (const turn of [0, Math.PI / 2]) {
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 1.85), scene.mats.lanternGlow)
      glow.rotation.y = turn
      group.add(glow)
    }
  }
}

export function addHallDetails(scene) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  const glow = ctx.createRadialGradient(64, 64, 12, 64, 64, 64)
  glow.addColorStop(0, 'rgba(255,190,100,.8)')
  glow.addColorStop(0.55, 'rgba(255,167,72,.22)')
  glow.addColorStop(1, 'rgba(255,140,55,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 128, 128)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  scene.mats.lanternGlow = new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.13,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
  scene.sharedMaterials.add(scene.mats.lanternGlow)
  for (const x of [-4.4, 4.4]) {
    for (const z of [4.0, -2.6, -9.2]) upperColumn(scene, x, z)
  }
  for (const z of [-2.2, -10.2]) lantern(scene, 0, 5.9, z, 1.35)
  for (const x of [-9.35, 9.35]) {
    for (const z of [-10, -4.5, 1, 6.5]) lantern(scene, x, 4.42, z, 0.78)
  }
}

export function addDeskDetails(scene, desk) {
  const { woodDark, woodLight, brass, glaze } = scene.mats
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.14, 12), glaze)
  pot.scale.z = 0.76
  pot.position.set(-0.95, 1.05, -0.18)
  desk.add(pot)
  const trunk = [[-0.95, 1.12, -0.18], [-0.89, 1.36, -0.19], [-1.04, 1.54, -0.16], [-0.91, 1.72, -0.18]]
  for (let i = 1; i < trunk.length; i++) scene.roundBeam(desk, trunk[i - 1], trunk[i], 0.036 - i * 0.004, woodDark)
  const leaves = ['#405934', '#526d3c', '#69834b', '#849658'].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.95 }))
  let seed = 31
  const random = () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, y = 1.41 + i * 0.052
    const end = [-0.95 + Math.cos(a) * (0.18 + i * 0.015), y + 0.13, -0.18 + Math.sin(a) * 0.13]
    scene.roundBeam(desk, [-0.96, y, -0.18], end, 0.014, woodDark)
    for (let j = 0; j < 46; j++) {
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035, 0), leaves[(i + j) % leaves.length])
      leaf.scale.set(1.3, 0.36, 0.8)
      leaf.rotation.set((random() - 0.5) * 0.6, random() * Math.PI, (random() - 0.5) * 0.5)
      leaf.position.set(end[0] + (random() - 0.5) * 0.28, end[1] + (random() - 0.5) * 0.09, end[2] + (random() - 0.5) * 0.18)
      desk.add(leaf)
    }
  }
  for (let i = 0; i < 3; i++) {
    const book = scene.box(0.48, 0.055, 0.34, i % 2 ? woodDark : woodLight, 0.63, 1.00 + i * 0.065, 0.25, desk)
    book.rotation.y = (i - 1) * 0.11
    scene.box(0.37, 0.026, 0.012, brass, 0.63, 1.00 + i * 0.065, 0.42, desk, false)
  }
}
