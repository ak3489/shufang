export const DIRECTORY_PAGE_SIZE = 96
export const SHELF_WINDOW_PAGES = 9
export const SHELF_WINDOW_BOOKS = DIRECTORY_PAGE_SIZE * SHELF_WINDOW_PAGES
export const SHELF_TIERS = 3
export const SHELF_BOOK_SLOTS = 12
export const SHELF_CASE_FACES = 4

// 六座四面书柜，每面三层、每层十二卷。所有位置一旦使用就保持不变。
export function shelfSlot(index) {
  if (!Number.isInteger(index) || index < 0 || index >= SHELF_WINDOW_BOOKS) return null
  const perShelf = SHELF_BOOK_SLOTS
  const perFace = perShelf * SHELF_TIERS
  const perCase = perFace * SHELF_CASE_FACES
  const caseIndex = Math.floor(index / perCase)
  const inCase = index % perCase
  const faceIndex = Math.floor(inCase / perFace)
  const inFace = inCase % perFace
  const shelfIndex = Math.floor(inFace / perShelf)
  const column = inFace % perShelf
  return {
    caseIndex, faceIndex, shelfIndex, column,
    reversed: (caseIndex + faceIndex + shelfIndex) % 2 === 0
  }
}

// 提前于书柜所在位置请求下一批。
export function shelfDemand(z) {
  if (z > 7.5) return 1
  if (z > 5.2) return 2
  if (z > 3.5) return 3
  if (z > 0.5) return 4
  if (z > -2.5) return 5
  if (z > -5.5) return 6
  if (z > -8) return 7
  if (z > -10.5) return 8
  return 9
}
