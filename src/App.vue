<template>
  <main class="library-app" :class="{ 'hud-hidden': !showHud }">
    <canvas ref="canvas" class="world-canvas" aria-label="青云书院三维漫游场景"></canvas>
    <div class="world-veil" aria-hidden="true"></div>

    <div v-if="loading" class="scene-loading" role="status" aria-live="polite" aria-label="正在加载书阁">
      <div class="loading-frame">
        <span class="loading-seal" aria-hidden="true">云</span>
        <span class="loading-eyebrow">青云宗 · 藏卷漫游</span>
        <strong>青云藏书阁</strong>
        <span class="loading-stage">{{ loadingStage }}</span>
        <div class="loading-track" role="progressbar" aria-label="书阁加载进度" :aria-valuenow="loadingProgress" aria-valuemin="0" aria-valuemax="100">
          <i :style="{ width: loadingProgress + '%' }"></i>
        </div>
      </div>
    </div>

    <header v-if="!loading && showHud && !reader && !catalogOpen" class="world-header">
      <button class="brand" aria-haspopup="dialog" title="归阁灵珠" @click="openOrb">
        <SpiritSeal class="brand-seal" />
        <span class="brand-copy">
          <strong>青云藏书阁</strong>
          <span>青云宗 · 归阁灵珠</span>
        </span>
      </button>
      <nav class="world-actions" aria-label="书阁操作">
        <button v-if="currentFolder" @click="goRoot">返回正厅</button>
        <button @click="resetView">回到门前</button>
        <button class="catalog-trigger" @click="catalogOpen = true">藏书目录</button>
        <button @click="toggleHud" title="快捷键 H">隐藏界面</button>
      </nav>
    </header>

    <div v-if="!loading && showHud && !reader && !catalogOpen" class="room-banner" aria-live="polite" :title="roomName">
      <span class="room-banner-label">所在书阁</span>
      <strong>{{ roomName }}</strong>
    </div>
    <button v-if="!showHud && !reader && !catalogOpen" class="restore-hud" @click="toggleHud" title="快捷键 H">
      显示界面 · H
    </button>

    <div v-if="sceneError" class="scene-fallback">
      <strong>三维书阁未能显示</strong>
      <span>仍可通过藏书目录打开书卷。</span>
      <button @click="catalogOpen = true">打开目录</button>
    </div>

    <div v-if="showHud && hovered && !catalogOpen && !reader" class="pick-card" aria-live="polite">
      <span class="pick-seal">{{ hovered.kind === 'book' ? '卷' : hovered.kind === 'orb' ? '珠' : '门' }}</span>
      <div>
        <strong>{{ hovered.kind === 'book' ? hovered.item.title : hovered.item.name }}</strong>
        <small>{{ hovered.kind === 'book' ? '点击展卷阅读' : hovered.kind === 'orb' ? '点击唤醒灵珠' : hovered.kind === 'return' ? '点击返回正厅' : hovered.kind === 'entrance' ? '点击回到门前' : '点击进入此阁' }}</small>
      </div>
    </div>

    <div v-if="!loading && showHud && !reader && !catalogOpen && !sceneError" class="world-footer">
      <div class="control-guide">
        <div class="guide-title">漫游指引</div>
        <div class="guide-keys">
          <span class="key-cluster"><kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd></span>
          <span>行走</span>
          <i></i>
          <span>拖动环顾</span>
          <i></i>
          <span><kbd>R</kbd> 转身</span>
          <i></i>
          <span>点击书卷、门或灵珠</span>
        </div>
      </div>
      <div class="location-label">
        <span class="location-line"></span>
        <span>{{ roomName }}</span>
      </div>
    </div>

    <div v-if="!loading && showHud && doorPageCount > 1 && !reader && !catalogOpen && !sceneError" class="door-pages" aria-label="切换分门">
      <button :disabled="doorPage <= 0" aria-label="上一组分门" @click="changeDoorPage(-1)">‹</button>
      <span>分门 {{ doorPage + 1 }} / {{ doorPageCount }}</span>
      <button :disabled="doorPage >= doorPageCount - 1" aria-label="下一组分门" @click="changeDoorPage(1)">›</button>
    </div>

    <div v-if="!loading && showHud && !reader && !catalogOpen && !sceneError && (shelfState.windowPages > 1 || shelfState.windowCount > 1 || shelfState.error)"
      class="shelf-progress" aria-label="书架进度">
      <button v-if="shelfState.windowCount > 1" :disabled="shelfState.busy || shelfState.windowIndex === 0"
        aria-label="上一书区" @click="shelfStream.changeWindow(shelfState.windowIndex - 1)">‹</button>
      <span aria-live="polite"><template v-if="shelfState.windowCount > 1">书区 {{ shelfState.windowIndex + 1 }} / {{ shelfState.windowCount }} · </template>已摆 {{ shelfState.loadedPages }} / {{ shelfState.windowPages }} 批</span>
      <button v-if="shelfState.windowCount > 1" :disabled="shelfState.busy || shelfState.windowIndex + 1 >= shelfState.windowCount"
        aria-label="下一书区" @click="shelfStream.changeWindow(shelfState.windowIndex + 1)">›</button>
      <span v-if="shelfState.busy">加载中…</span>
      <button v-if="shelfState.error" class="shelf-retry" :title="shelfState.error" @click="shelfStream.retry()">加载失败 · 重试</button>
    </div>

    <div v-if="!loading && !reader && !catalogOpen && !sceneError" class="touch-pad" aria-label="触屏行走控制">
      <button class="pad-up" aria-label="向前" @pointerdown.prevent="padStart($event, 0, -1)" @pointerup="padEnd" @pointercancel="padEnd">↑</button>
      <button aria-label="向左" @pointerdown.prevent="padStart($event, -1, 0)" @pointerup="padEnd" @pointercancel="padEnd">←</button>
      <button aria-label="向后" @pointerdown.prevent="padStart($event, 0, 1)" @pointerup="padEnd" @pointercancel="padEnd">↓</button>
      <button aria-label="向右" @pointerdown.prevent="padStart($event, 1, 0)" @pointerup="padEnd" @pointercancel="padEnd">→</button>
    </div>

    <div v-if="orbOpen" class="orb-scrim" @click.self="closeOrb()">
      <section ref="orbDialog" class="orb-dialog" role="dialog" aria-modal="true" aria-labelledby="orb-title" @keydown.tab="trapOrbFocus">
        <button class="orb-close" aria-label="关闭灵珠" @click="closeOrb()">×</button>
        <SpiritSeal class="orb-emblem" />
        <span class="orb-caption">青云宗 · 传送灵器</span>
        <h2 id="orb-title">归阁灵珠</h2>
        <p>{{ currentFolder ? '灵珠映照来路，可引你返回书阁正厅，或回到此阁门前。' : '灵珠映照来路，可引你回到正厅门前。' }}</p>
        <div class="orb-actions">
          <button v-if="currentFolder" class="orb-return" @click="goRoot">返回正厅</button>
          <button @click="resetView">回到门前</button>
        </div>
      </section>
    </div>

    <div v-if="catalogOpen" class="panel-scrim" @click.self="catalogOpen = false">
      <aside class="catalog-panel" role="dialog" aria-modal="true" aria-label="藏书目录">
        <div class="catalog-head">
          <div><span class="eyebrow">书院藏目</span><h2>藏书目录</h2></div>
          <button class="close-button" aria-label="关闭目录" @click="catalogOpen = false">×</button>
        </div>
        <p class="catalog-sub">{{ currentFolder ? currentFolder.name : '正厅' }} · 本页 {{ books.length }} 卷 · 第 {{ directoryPage }} / {{ directoryTotal }} 页<span v-if="demoMode"> · 演示书卷</span></p>
        <input v-model.trim="query" class="catalog-search" type="search" placeholder="查找本页书名或分阁" aria-label="查找本页书名或分阁" />
        <div v-if="recentBooks.length && !query" class="catalog-section">
          <h3>最近阅读</h3>
          <div v-for="book in recentBooks" :key="book.path" class="recent-row">
            <button class="book-row" :title="book.title" @click="openBook(book)">
              <span class="row-number">卷</span><span>{{ book.title }}</span><b>续读 ›</b>
            </button>
            <button class="remove-recent" :aria-label="'移除 ' + book.title + ' 的近读记录'" title="移除近读记录" @click="removeRecentBook(book.path)">×</button>
          </div>
        </div>
        <div v-if="filteredFolders.length" class="catalog-section">
          <h3>分阁</h3>
          <button v-for="folder in filteredFolders" :key="folder.path" class="folder-row" :title="folder.name" @click="enterFolder(folder)">
            <span class="row-stamp">门</span><span>{{ folder.name }}</span><b>入阁 ›</b>
          </button>
        </div>
        <div class="catalog-section">
          <h3>书卷</h3>
          <button v-for="(book, index) in filteredBooks" :key="book.path" class="book-row" :title="book.title" @click="openBook(book)">
            <span class="row-number">{{ String(index + 1).padStart(2, '0') }}</span>
            <span>{{ book.title }}</span><b>展卷 ›</b>
          </button>
          <p v-if="!filteredBooks.length" class="empty-list">此处暂无匹配的书卷。</p>
          <div v-if="directoryTotal > 1 && !query" class="catalog-pagination">
            <button :disabled="directoryPage <= 1" @click="changeDirectoryPage(-1)">上一架</button>
            <span>{{ directoryPage }} / {{ directoryTotal }}</span>
            <button :disabled="directoryPage >= directoryTotal" @click="changeDirectoryPage(1)">下一架</button>
          </div>
        </div>
      </aside>
    </div>

    <div v-if="reader?.loading" class="reading-loading" role="dialog" aria-modal="true" :aria-label="'正在展开 ' + reader.book.title">
      <div class="loading-cover">
        <strong>{{ reader.book.title }}</strong>
        <span>正在展卷…</span>
      </div>
      <button @click="closeReader">返回书阁</button>
    </div>
    <ReaderBook
      v-if="reader && !reader.loading"
      :key="reader.book.path"
      :book="reader.book"
      :content="reader.content"
      :page="reader.page"
      :total-page="reader.totalPage"
      :origin="reader.origin"
      :load-page="loadReaderPage"
      @close="closeReader"
      @page-change="updateReader"
    />
    <div v-if="showHud && notice" class="notice" role="status">{{ notice }}</div>
  </main>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import ReaderBook from './ReaderBook.vue'
import SpiritSeal from './SpiritSeal.vue'
import { LibraryScene } from './scene/LibraryScene'
import { DEMO_FOLDERS, demoDirectory, demoPage, fetchBookPage, fetchDirectory } from './api'
import { DIRECTORY_PAGE_SIZE, SHELF_WINDOW_BOOKS, SHELF_WINDOW_PAGES } from './shelfLayout'
import { DOORS_PER_GROUP } from './doorLayout'
import { ShelfStream } from './shelfStream'
import { loadSavedReaderFont } from './readerFont'

const canvas = ref(null)
const books = ref([])
const folders = ref([])
const rootFolders = ref([])
const currentFolder = ref(null)
const hovered = ref(null)
const catalogOpen = ref(false)
const orbOpen = ref(false)
const orbDialog = ref(null)
const query = ref('')
const reader = ref(null)
const demoMode = ref(false)
const sceneError = ref(false)
const loading = ref(true)
const loadingProgress = ref(5)
const loadingStage = ref('正在铺陈书阁…')
const recentBooks = ref(loadRecentBooks())
const notice = ref('')
const directoryPage = ref(1)
const directoryTotal = ref(1)
const doorPage = ref(0)
const shelfState = ref({ windowIndex: 0, windowCount: 1, windowPages: 1, loadedPages: 1, busy: false, error: '' })
function loadHudPreference() {
  try { return localStorage.getItem('yunxiu:show-hud') !== 'false' } catch { return true }
}
const showHud = ref(loadHudPreference())
const roomName = computed(() => currentFolder.value?.name || '藏书正厅')
let scene
let noticeTimer
let directoryRequest = 0
let catalogRequest = 0
let bookRequest = 0
let orbFocus = null
const shelfStream = new ShelfStream({
  onReset: (items) => scene?.setBooks(items),
  onAppend: (items) => scene?.appendBooks(items),
  onChange: (state) => { shelfState.value = state },
  onWindowChange: () => scene?.resetPosition()
})

const filteredBooks = computed(() => books.value.filter((book) => book.title.toLowerCase().includes(query.value.toLowerCase())))
const filteredFolders = computed(() => folders.value.filter((folder) => folder.name.toLowerCase().includes(query.value.toLowerCase())))
const doorPageCount = computed(() => Math.ceil(folders.value.length / DOORS_PER_GROUP))

function changeDoorPage(delta) {
  const next = doorPage.value + delta
  if (next < 0 || next >= doorPageCount.value) return
  doorPage.value = next
  scene?.setFolders(folders.value.slice(next * DOORS_PER_GROUP, (next + 1) * DOORS_PER_GROUP))
}

function toggleHud() {
  showHud.value = !showHud.value
  try { localStorage.setItem('yunxiu:show-hud', String(showHud.value)) } catch {}
}

function showNotice(text) {
  notice.value = text
  window.clearTimeout(noticeTimer)
  noticeTimer = window.setTimeout(() => { notice.value = '' }, 3000)
}

function applyDirectory(nextBooks, nextFolders, folder, isDemo, page = 1, total = 1) {
  ++catalogRequest
  books.value = nextBooks
  folders.value = nextFolders
  currentFolder.value = folder
  demoMode.value = isDemo
  directoryPage.value = page
  directoryTotal.value = total
  doorPage.value = 0
  query.value = ''
  catalogOpen.value = false
  hovered.value = null
  const path = folder?.path || ''
  shelfStream.reset({
    books: nextBooks, totalPages: total,
    fetchPage: (nextPage) => isDemo ? Promise.resolve(demoDirectory(path, nextPage)) : fetchDirectory(path, nextPage)
  })
  scene?.setFolders(nextFolders.slice(0, DOORS_PER_GROUP))
  scene?.setRoomName(roomName.value, !folder)
  scene?.resetPosition()
}

async function mapLimited(items, limit, task) {
  const results = new Array(items.length)
  let next = 0
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++
      results[index] = await task(items[index], index)
    }
  }))
  return results
}

function loadFolderPage(folder, page) {
  return folder.demo ? Promise.resolve(demoDirectory(folder.path, page)) : fetchDirectory(folder.path, page)
}

// 先把本目录能摆的书都摆上，再从分阁借书，尽量把正厅书架排满。
async function fillShelvesFromFolders(result, request) {
  if (!result.folders.length) return
  if (result.totalPage > 1) {
    await shelfStream.demand(Math.min(result.totalPage, SHELF_WINDOW_PAGES))
    if (request !== directoryRequest) return
  }
  let remaining = SHELF_WINDOW_BOOKS - shelfStream.paths.size
  if (remaining <= 0) return
  const folders = result.folders.slice(0, 12)
  const totals = new Map()
  for (let page = 1; page <= SHELF_WINDOW_PAGES && remaining > 0; page++) {
    const active = folders.filter((folder) => page === 1 || (totals.get(folder.path) || 1) >= page)
    if (!active.length) break
    const pages = await mapLimited(active, 4, async (folder) => {
      try {
        const value = await loadFolderPage(folder, page)
        totals.set(folder.path, Math.max(1, value.totalPage))
        return value.books
      } catch {
        totals.set(folder.path, 1)
        return []
      }
    })
    if (request !== directoryRequest) return
    const items = []
    for (let i = 0; i < DIRECTORY_PAGE_SIZE; i++) {
      for (const books of pages) if (books[i]) items.push(books[i])
    }
    if (!items.length) break
    const before = shelfStream.paths.size
    shelfStream.addPreview(items)
    if (shelfStream.paths.size === before) break
    remaining = SHELF_WINDOW_BOOKS - shelfStream.paths.size
  }
}

function applyDemoDirectory(folder = null) {
  const result = demoDirectory(folder?.path || '')
  applyDirectory(result.books, result.folders, folder, true, result.page, result.totalPage)
  fillShelvesFromFolders(result, directoryRequest)
}

async function loadRoot() {
  const request = ++directoryRequest
  try {
    const result = await fetchDirectory()
    if (request !== directoryRequest) return
    rootFolders.value = result.folders
    applyDirectory(result.books, result.folders, null, false, result.page, result.totalPage)
    fillShelvesFromFolders(result, request)
  } catch (error) {
    if (request !== directoryRequest) return
    rootFolders.value = DEMO_FOLDERS
    applyDemoDirectory()
    showNotice('后端暂未连接，已展示演示书卷')
  }
}

async function enterFolder(folder) {
  const request = ++directoryRequest
  if (folder.demo) {
    applyDemoDirectory(folder)
    showNotice('已进入 ' + folder.name)
    return
  }
  try {
    const result = await fetchDirectory(folder.path)
    if (request !== directoryRequest) return
    const nextFolders = result.folders.length
      ? result.folders
      : rootFolders.value.filter((item) => item.path !== folder.path)
    applyDirectory(result.books, nextFolders, folder, false, result.page, result.totalPage)
    fillShelvesFromFolders(result, request)
    showNotice('已进入 ' + folder.name)
  } catch (error) {
    if (request === directoryRequest) showNotice(error.message || '分阁打开失败')
  }
}

async function changeDirectoryPage(delta) {
  const page = directoryPage.value + delta
  if (page < 1 || page > directoryTotal.value) return
  const request = ++catalogRequest
  const path = currentFolder.value?.path || ''
  try {
    const result = demoMode.value ? demoDirectory(path, page) : await fetchDirectory(path, page)
    if (request !== catalogRequest) return
    books.value = result.books
    directoryPage.value = result.page
    directoryTotal.value = result.totalPage
  } catch (error) {
    if (request === catalogRequest) showNotice(error.message || '目录翻页失败')
  }
}

function goRoot() {
  if (orbOpen.value) closeOrb()
  if (demoMode.value) {
    ++directoryRequest
    rootFolders.value = DEMO_FOLDERS
    applyDemoDirectory()
  } else {
    loadRoot()
  }
}

function resetView() {
  if (orbOpen.value) closeOrb()
  scene?.resetPosition()
  catalogOpen.value = false
  showNotice('已回到门前')
}

function readProgress(path) {
  try {
    const saved = JSON.parse(localStorage.getItem('yunxiu:progress') || '{}')
    return Math.max(1, Number(saved[path]) || 1)
  } catch (error) {
    return 1
  }
}

function loadRecentBooks() {
  try {
    const saved = JSON.parse(localStorage.getItem('yunxiu:recent-books') || '[]')
    if (!Array.isArray(saved)) return []
    return saved.filter((book) => typeof book?.path === 'string' && typeof book?.title === 'string')
      .slice(0, 15).map(({ path, title, demo }) => ({ path, title, demo: !!demo }))
  } catch { return [] }
}

function rememberBook(book) {
  const entry = { path: book.path, title: book.title, demo: !!book.demo }
  recentBooks.value = [entry, ...recentBooks.value.filter((item) => item.path !== book.path)].slice(0, 15)
  try { localStorage.setItem('yunxiu:recent-books', JSON.stringify(recentBooks.value)) } catch {}
  scene?.setRecentBooks(recentBooks.value)
}

function removeRecentBook(path) {
  recentBooks.value = recentBooks.value.filter((book) => book.path !== path)
  try { localStorage.setItem('yunxiu:recent-books', JSON.stringify(recentBooks.value)) } catch {}
  scene?.setRecentBooks(recentBooks.value)
}

function saveProgress(path, page) {
  try {
    const saved = JSON.parse(localStorage.getItem('yunxiu:progress') || '{}')
    saved[path] = page
    localStorage.setItem('yunxiu:progress', JSON.stringify(saved))
  } catch (error) {
    // 浏览器禁用本地存储时仍可阅读。
  }
}

async function getPage(book, page, quiet = false) {
  if (book.demo) return demoPage(book, page)
  try {
    return await fetchBookPage(book.path, page)
  } catch (error) {
    if (!quiet) showNotice(error.message || '取页失败，请稍后再试')
    return null
  }
}

async function openBook(book, origin = null) {
  if (reader.value) return
  const request = ++bookRequest
  const page = readProgress(book.path)
  reader.value = { book, origin, page, totalPage: page, loading: true }
  catalogOpen.value = false
  let result = await getPage(book, page)
  if (request !== bookRequest) return
  if (!result) { reader.value = null; return }
  const safePage = Math.min(page, result.totalPage)
  if (safePage !== page) {
    result = await getPage(book, safePage)
    if (request !== bookRequest) return
    if (!result) { reader.value = null; return }
  }
  reader.value = { book, origin, ...result, loading: false }
  saveProgress(book.path, safePage)
  rememberBook(book)
}

function loadReaderPage(page, quiet = false) {
  return reader.value ? getPage(reader.value.book, page, quiet) : Promise.resolve(null)
}

function updateReader(page) {
  if (!reader.value) return
  reader.value = { ...reader.value, ...page }
  saveProgress(reader.value.book.path, page.page)
}

function closeReader() { ++bookRequest; reader.value = null }
function openOrb() {
  orbFocus = document.activeElement
  orbOpen.value = true
  nextTick(() => orbDialog.value?.querySelector('.orb-actions button')?.focus())
}

function closeOrb() {
  orbOpen.value = false
  const previous = orbFocus
  orbFocus = null
  nextTick(() => { if (previous?.isConnected) previous.focus?.() })
}

function trapOrbFocus(event) {
  const buttons = [...(orbDialog.value?.querySelectorAll('button:not(:disabled)') || [])]
  if (!buttons.length) return
  const first = buttons[0], last = buttons[buttons.length - 1]
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
}

function handlePick(hit) {
  if (hit.kind === 'book') openBook(hit.item, { x: hit.screenX, y: hit.screenY })
  if (hit.kind === 'folder') enterFolder(hit.item)
  if (hit.kind === 'orb') openOrb()
  if (hit.kind === 'return') goRoot()
  if (hit.kind === 'entrance') resetView()
}

function padStart(event, x, y) {
  event.currentTarget.setPointerCapture?.(event.pointerId)
  scene?.setVirtualMove(x, y)
}
function padEnd() { scene?.setVirtualMove(0, 0) }
function onKey(event) {
  if (loading.value) return
  if (orbOpen.value) {
    if (event.key === 'Escape') { event.preventDefault(); closeOrb() }
    return
  }
  if (event.key === 'Escape' && reader.value?.loading) closeReader()
  if (event.key === 'Escape' && catalogOpen.value) catalogOpen.value = false
  if (event.key.toLowerCase() === 'h' && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey &&
      !reader.value && !catalogOpen.value && !/INPUT|TEXTAREA|SELECT/.test(event.target?.tagName || '')) {
    toggleHud()
  }
}

watch([catalogOpen, reader, loading, orbOpen], ([catalog, reading, busy, orb]) => {
  scene?.setPaused(catalog || !!reading || busy || orb)
  if (!catalog) query.value = ''
})

onMounted(async () => {
  try {
    scene = new LibraryScene(canvas.value, {
      onHover: (hit) => { hovered.value = hit ? { kind: hit.kind, item: hit.item } : null },
      onPick: handlePick,
      onShelfProgress: (page) => shelfStream.demand(page),
      onLoadProgress: (loaded, total) => {
        if (loadingProgress.value < 75) {
          loadingProgress.value = Math.round(8 + 57 * loaded / total)
          loadingStage.value = '正在铺设木作材质…'
        }
      }
    })
    scene.setPaused(true)
    scene.setRecentBooks(recentBooks.value)
  } catch (error) {
    sceneError.value = true
  }
  window.addEventListener('keydown', onKey)
  await loadRoot()
  if (!sceneError.value && scene) {
    try {
      loadingProgress.value = 78
      loadingStage.value = '正在整理书卷…'
      await new Promise((resolve) => requestAnimationFrame(resolve))
      loadingProgress.value = 92
      loadingStage.value = '正在点亮书阁…'
      await scene.prepareFirstFrame()
    } catch (error) {
      sceneError.value = true
      scene?.dispose()
      scene = null
    }
  }
  loadingProgress.value = 100
  loading.value = false
  scheduleReaderFont()
})
function scheduleReaderFont() {
  const start = () => loadSavedReaderFont()
  if ('requestIdleCallback' in window) window.requestIdleCallback(start, { timeout: 3000 })
  else window.setTimeout(start, 1500)
}
onBeforeUnmount(() => {
  shelfStream.dispose()
  scene?.dispose()
  window.removeEventListener('keydown', onKey)
  window.clearTimeout(noticeTimer)
})
</script>
