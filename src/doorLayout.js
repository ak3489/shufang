// 正厅和分阁共用门位。先把两侧墙和后墙排满，正墙（藏书正厅一面）只在不够时再用。
export const DOOR_ANCHORS = [
  ...[11.0, 4.2, -1.3, -6.8, -12.2].flatMap((z) => [
    { x: -10.02, z, angle: Math.PI / 2 },
    { x: 10.02, z, angle: -Math.PI / 2 }
  ]),
  { x: 0, z: -13.72, angle: 0 },
  { x: -6.9, z: -13.72, angle: 0 },
  { x: 6.9, z: -13.72, angle: 0 },
  { x: -6.9, z: 13.72, angle: Math.PI },
  { x: 6.9, z: 13.72, angle: Math.PI }
]

export const DOORS_PER_GROUP = DOOR_ANCHORS.length

export function uniqueFolders(paths, currentPath = '') {
  const normalize = (path) => String(path || '').replace(/\\/g, '/').replace(/\/+$/, '')
  const seen = new Set(currentPath ? [normalize(currentPath)] : [])
  return paths.filter((path) => {
    const key = normalize(path)
    if (!key || seen.has(key)) return false
    seen.add(key)
    return true
  })
}
