import * as THREE from 'three'

export function buildTimberDoor(scene, door) {
  const { wood, woodLight, woodDark, redWood, brass } = scene.mats
  scene.box(2.95, 4.45, 0.14, woodDark, 0, 2.23, 0, door)
  for (const x of [-1.5, 1.5]) {
    scene.box(0.2, 4.55, 0.32, redWood, x, 2.28, 0.04, door)
    scene.box(0.25, 0.23, 0.36, brass, x, 0.16, 0.04, door)
  }
  for (const x of [-0.73, 0.73]) {
    scene.box(1.35, 4.23, 0.13, redWood, x, 2.16, 0.08, door)
    scene.box(1.14, 2.6, 0.06, wood, x, 2.64, 0.16, door, false)
    for (const dx of [-0.58, 0.58]) scene.box(0.065, 2.72, 0.1, wood, x + dx, 2.64, 0.19, door)
    for (const y of [1.31, 2.28, 3.98]) scene.box(1.2, 0.075, 0.1, wood, x, y, 0.19, door)
    for (const dx of [-0.36, 0, 0.36]) scene.box(0.038, 1.57, 0.055, woodLight, x + dx, 3.13, 0.215, door, false)
    for (const y of [2.55, 3.13, 3.71]) scene.box(1.12, 0.038, 0.055, wood, x, y, 0.22, door, false)
    for (const dx of [-0.47, 0.47]) scene.box(0.045, 0.76, 0.055, woodLight, x + dx, 1.80, 0.21, door)
    scene.box(1.12, 0.69, 0.08, wood, x, 0.76, 0.16, door)
    scene.box(0.95, 0.5, 0.08, redWood, x, 0.76, 0.19, door)
  }
  scene.box(0.11, 4.4, 0.16, wood, 0, 2.21, 0.16, door)
  for (const x of [-0.15, 0.15]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.023, 8, 18), brass)
    ring.position.set(x, 2.36, 0.28)
    door.add(ring)
  }
  scene.cornice(door, 3.35, 4.78, 0.58)
  scene.box(2.24, 0.55, 0.11, woodDark, 0, 4.48, 0.34, door)
}

export function addDoorPlaque(door, title, paintPlaque) {
  const map = paintPlaque(title)
  const material = new THREE.MeshStandardMaterial({
    map, roughness: 0.75, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.16
  })
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.16, 0.49), material)
  sign.position.set(0, 4.48, 0.401)
  door.add(sign)
  return material
}
