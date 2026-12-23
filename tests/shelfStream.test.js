import test from 'node:test'
import assert from 'node:assert/strict'
import { SHELF_WINDOW_BOOKS, shelfDemand, shelfSlot } from '../src/shelfLayout.js'
import { ShelfStream } from '../src/shelfStream.js'

const books = (page) => Array.from({ length: 96 }, (_, index) => ({ path: `${page}/${index}`, title: `书 ${index}` }))

test('四面书柜书位唯一且稳定', () => {
  const slots = Array.from({ length: SHELF_WINDOW_BOOKS }, (_, index) => shelfSlot(index))
  assert.equal(new Set(slots.map(({ caseIndex, faceIndex, shelfIndex, column }) => `${caseIndex}/${faceIndex}/${shelfIndex}/${column}`)).size, 864)
  assert.deepEqual([...new Set(slots.map((slot) => slot.shelfIndex))], [0, 1, 2])
  assert.deepEqual([...new Set(slots.slice(0, 96).map((slot) => slot.caseIndex))], [0])
  assert.equal(new Set(slots.slice(0, 96).map((slot) => slot.faceIndex)).size, 3)
  assert.equal(slots[36].faceIndex, 1)
  assert.equal(slots[36].shelfIndex, 0)
  assert.equal(slots[144].caseIndex, 1)
  assert.equal(slots[288].caseIndex, 2)
  assert.notEqual(shelfSlot(863), null)
  assert.equal(shelfSlot(864), null)
  assert.deepEqual([12, 7, 5, 1, -2, -4, -7, -10, -12].map(shelfDemand), [1, 2, 3, 4, 5, 6, 7, 8, 9])
})

test('按需追加、去重并切换书区', async () => {
  const requests = [], appended = [], resets = []
  const stream = new ShelfStream({ onAppend: (items) => appended.push(...items), onReset: (items) => resets.push(items) })
  stream.reset({ books: books(1), totalPages: 19, fetchPage: async (page) => {
    requests.push(page)
    return { books: [...books(page), ...books(1).slice(0, 1)] }
  } })
  await stream.demand(3)
  await stream.demand(3)
  assert.deepEqual(requests, [2, 3])
  assert.equal(appended.length, 192)
  await stream.changeWindow(1)
  assert.equal(requests.at(-1), 10)
  assert.equal(stream.loaded, 1)
  assert.equal(stream.windowCount, 3)
  assert.equal(resets.at(-1)[0].path, '10/0')
  await stream.changeWindow(2)
  assert.equal(requests.at(-1), 19)
  assert.equal(stream.windowPages, 1)
})

test('失败后可以重试，切换房间后忽略旧请求', async () => {
  let fail = true, finish
  const appended = []
  const stream = new ShelfStream({ onAppend: (items) => appended.push(...items) })
  stream.reset({ books: books(1), totalPages: 3, fetchPage: async (page) => {
    if (fail) throw new Error('暂时失败')
    return { books: books(page) }
  } })
  await stream.demand(2)
  assert.equal(stream.error, '暂时失败')
  fail = false
  await stream.retry()
  assert.equal(stream.loaded, 2)
  stream.fetchPage = () => new Promise((resolve) => { finish = resolve })
  const pending = stream.demand(3)
  stream.reset({ books: books(20), totalPages: 1, fetchPage: async () => ({ books: [] }) })
  finish({ books: books(3) })
  await pending
  assert.equal(appended.length, 96)
  assert.equal(stream.loaded, 1)
})

test('子目录预览可填满正厅书架，最多 864 卷', () => {
  const appended = []
  const stream = new ShelfStream({ onAppend: (items) => appended.push(...items) })
  stream.reset({ books: books(1).slice(0, 10), totalPages: 1, fetchPage: async () => ({ books: [] }) })
  stream.addPreview([books(1), books(2), books(3), books(4), books(5), books(6), books(7), books(8), books(9)].flat())
  assert.equal(appended.length, SHELF_WINDOW_BOOKS - 10)
  assert.equal(stream.paths.size, SHELF_WINDOW_BOOKS)
})

test('多页目录也能用子阁预览补满空位', () => {
  const appended = []
  const stream = new ShelfStream({ onAppend: (items) => appended.push(...items) })
  stream.reset({ books: books(1), totalPages: 6, fetchPage: async () => ({ books: [] }) })
  stream.addPreview(books(2))
  assert.equal(appended.length, 96)
  assert.equal(stream.paths.size, 192)
})
