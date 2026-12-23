<template>
  <section class="reader-overlay" role="dialog" aria-modal="true" :aria-label="'阅读 ' + book.title">
    <header class="reader-toolbar">
      <div class="reader-meta">
        <button class="reader-back" @click="$emit('close')">‹ 返回书阁</button>
        <div class="reader-heading">
          <strong :title="book.title">{{ book.title }}</strong>
          <span>卷页 {{ displayView.chunk.page }} / {{ totalPage }} · 第 {{ displayView.index + 1 }} 叶</span>
        </div>
      </div>
      <div class="reader-tools">
        <button aria-label="缩小字号" @click="changeFont(-1)">A−</button>
        <button aria-label="放大字号" @click="changeFont(1)">A+</button>
        <button aria-haspopup="true" :aria-expanded="showFonts" @click="toggleFonts">字体</button>
        <button @click="toggleJump">页码</button>
        <button @click="$emit('close')">关闭</button>
      </div>
    </header>

    <form v-if="showJump" class="jump-panel" @submit.prevent="jump">
      <label for="page-jump">跳至卷页</label>
      <input id="page-jump" v-model.number="jumpPage" type="number" min="1" :max="totalPage" required />
      <button type="submit" :disabled="fetching">前往</button>
      <button type="button" @click="showJump = false">关闭</button>
    </form>

    <section v-if="showFonts" class="font-panel" aria-label="选择正文字体">
      <div class="font-panel-head">
        <strong>正文字体</strong>
        <button type="button" @click="showFonts = false">关闭</button>
      </div>
      <div class="font-options">
        <button v-for="font in READER_FONTS" :key="font.id" type="button" class="font-option"
          :class="{ active: fontId === font.id }" :aria-pressed="fontId === font.id" :disabled="!!fontLoading"
          @click="chooseFont(font.id)">
          <span>{{ font.name }}</span>
          <small>{{ fontLoading === font.id ? '加载中…' : font.note }}</small>
        </button>
      </div>
      <p v-if="fontError" class="font-error" role="alert">{{ fontError }}</p>
      <p class="font-preview" aria-live="polite">山光悦鸟性，潭影空人心。</p>
    </section>

    <div class="reader-stage" :style="{ '--reader-font': fontSize + 'px' }">
      <div ref="binding" class="book-binding" :class="{ 'single-book': narrow }">
        <div class="book-spread">
          <section v-show="!narrow" ref="leftLeaf" class="leaf leaf-left" @click="turn(-1)">
            <LeafText v-if="leftContent" :title="book.title" :blocks="leftContent.blocks" :number="leafNumber(leftView, 'left')" />
          </section>
          <section ref="rightLeaf" class="leaf leaf-right" @click="turn(1)">
            <LeafText v-if="rightContent" :title="book.title" :blocks="rightContent.blocks" :number="leafNumber(rightView, 'right')" />
            <button v-else-if="joining && !narrow" class="leaf-retry" :disabled="!joinFailed" @click.stop="retryJoin">
              {{ joinFailed ? '接续失败，点击重试' : '正在接续下一页…' }}
            </button>
          </section>

          <section ref="measureLeaf" class="leaf reader-measure" aria-hidden="true">
            <div class="leaf-inner">
              <div class="leaf-running"></div>
              <div class="leaf-copy"></div>
              <div class="leaf-number"></div>
            </div>
          </section>
          <section v-if="neighbors.next" ref="nextStage" class="leaf reader-staging"
            :class="narrow ? 'leaf-right' : 'leaf-left'" aria-hidden="true">
            <LeafText :title="book.title" :blocks="stageContent(neighbors.next, 1)?.blocks || []"
              :number="leafNumber(neighbors.next, narrow ? 'right' : 'left')" />
          </section>
          <section v-if="neighbors.prev" ref="prevStage" class="leaf reader-staging"
            :class="narrow ? 'leaf-right' : 'leaf-right'" aria-hidden="true">
            <LeafText :title="book.title" :blocks="stageContent(neighbors.prev, -1)?.blocks || []"
              :number="leafNumber(neighbors.prev, 'right')" />
          </section>
          <CurlPage v-if="turning" :direction="turning.direction" :front="turning.front"
            :back="turning.back" :single="narrow" @finish="finishTurn" />
        </div>
      </div>
    </div>

    <footer class="reader-footer">
      <button class="page-arrow previous" aria-label="上一页" :disabled="!canTurn(-1) || fetching" @click="turn(-1)">‹</button>
      <span>{{ fetching ? '正在取页…' : '点击书页或使用方向键翻页' }}</span>
      <button class="page-arrow next" aria-label="下一页" :disabled="!canTurn(1) || fetching" @click="turn(1)">›</button>
    </footer>
  </section>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import LeafText from './LeafText.vue'
import CurlPage from './CurlPage.vue'
import { bookImageUrl } from './api'
import { capturePage, paginateBlocks, parseBookBlocks } from './readerLayout'
import { READER_FONTS, getSavedReaderFont, isReaderFontLoaded, loadReaderFont, saveReaderFont } from './readerFont'

const props = defineProps({
  book: { type: Object, required: true },
  content: { type: String, default: '' },
  page: { type: Number, default: 1 },
  totalPage: { type: Number, default: 1 },
  origin: { type: Object, default: null },
  loadPage: { type: Function, required: true }
})
const emit = defineEmits(['close', 'page-change'])
const narrow = ref(window.innerWidth <= 760)
function savedFontSize() {
  try { return Math.max(15, Math.min(26, Number(localStorage.getItem('yunxiu:font-size')) || 19)) }
  catch { return 19 }
}
const fontSize = ref(savedFontSize())
const fontId = ref(getSavedReaderFont())
const showFonts = ref(false), fontLoading = ref(''), fontError = ref('')
const binding = ref(null), measureLeaf = ref(null)
const leftLeaf = ref(null), rightLeaf = ref(null), nextStage = ref(null), prevStage = ref(null)
const turning = shallowRef(null)
const neighbors = shallowRef({ next: null, prev: null })
const fetching = ref(false), showJump = ref(false), jumpPage = ref(1)
const joining = ref(false), joinFailed = ref(false), ready = ref(false)
const initial = { content: props.content, page: props.page, totalPage: props.totalPage }
const fallback = { chunk: initial, index: 0, leaf: { blocks: parseBookBlocks(props.content, bookImageUrl), start: 0 } }
const view = shallowRef({ chunk: initial, index: 0, first: fallback, second: null })
const totalPage = computed(() => view.value.chunk.totalPage)
const displayView = computed(() => turning.value?.target || view.value)
const leftView = computed(() => turning.value?.direction === 'prev' && !narrow.value ? turning.value.target : view.value)
const rightView = computed(() => turning.value?.direction === 'next' ? turning.value.target : view.value)
const leftContent = computed(() => narrow.value ? null : leftView.value.first.leaf)
const rightContent = computed(() => (narrow.value ? rightView.value.first : rightView.value.second)?.leaf || null)
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const chunks = new Map([[initial.page, initial]])
const requests = new Map(), layouts = new Map(), textures = new Map()
const positionKey = 'yunxiu:reader-position:' + props.book.path
let generation = 0, prepared = {}, jobs = {}, queued = 0, waiting = false, disposed = false
let observer, arrival, resizeFrame = 0, lastSize = ''

function leafNumber(state, side) {
  const ref = side === 'left' || narrow.value ? state.first : state.second
  if (!ref) return ''
  const leaf = ref.index + 1
  return ref.chunk.totalPage > 1 ? ref.chunk.page + '–' + leaf : leaf
}
function stageContent(state, direction) {
  if (!state) return null
  return (narrow.value || direction > 0 ? state.first : state.second)?.leaf || null
}
function layoutFor(chunk) {
  if (layouts.has(chunk.page)) return layouts.get(chunk.page)
  const copy = measureLeaf.value?.querySelector('.leaf-copy')
  const blocks = parseBookBlocks(chunk.content, bookImageUrl)
  const leaves = copy?.clientHeight > 0 ? paginateBlocks(blocks, copy) : [{ blocks, start: 0 }]
  layouts.set(chunk.page, leaves)
  return leaves
}
function indexAt(leaves, offset) {
  let index = 0
  for (let i = 1; i < leaves.length; i++) {
    if (leaves[i].start > offset) break
    index = i
  }
  return index
}
function leafAt(chunk, index) {
  return { chunk, index, leaf: layoutFor(chunk)[index] }
}
function localSpread(first) {
  const leaves = layoutFor(first.chunk)
  const second = !narrow.value && first.index + 1 < leaves.length
    ? leafAt(first.chunk, first.index + 1) : null
  return { chunk: first.chunk, index: first.index, first, second }
}
function savedOffset() {
  try {
    const saved = JSON.parse(localStorage.getItem(positionKey) || '{}')
    return saved.page === initial.page ? Math.max(0, Number(saved.offset) || 0) : 0
  } catch { return 0 }
}
function saveOffset(state) {
  try {
    localStorage.setItem(positionKey, JSON.stringify({ page: state.chunk.page, offset: state.first.leaf.start }))
  } catch {}
}
async function getChunk(page, quiet) {
  if (page < 1 || page > totalPage.value) return null
  if (chunks.has(page)) return chunks.get(page)
  if (!requests.has(page)) {
    const request = Promise.resolve(props.loadPage(page, quiet)).then((chunk) => {
      if (chunk) chunks.set(page, chunk)
      return chunk
    }).catch(() => null).finally(() => requests.delete(page))
    requests.set(page, request)
  }
  return requests.get(page)
}
// A source page can contain any number of paper leaves. Continue onto the
// next source page before deciding that the facing sheet is empty.
async function moveLeaf(ref, direction, quiet) {
  const index = ref.index + direction
  const leaves = layoutFor(ref.chunk)
  if (index >= 0 && index < leaves.length) return leafAt(ref.chunk, index)
  const page = ref.chunk.page + direction
  if (page < 1 || page > totalPage.value) return null
  const chunk = await getChunk(page, quiet)
  if (!chunk || disposed) return undefined
  const nextLeaves = layoutFor(chunk)
  return leafAt(chunk, direction > 0 ? 0 : nextLeaves.length - 1)
}
async function completeSpread(first, quiet) {
  if (!first) return first
  const second = narrow.value ? null : await moveLeaf(first, 1, quiet)
  if (second === undefined) return undefined
  return { chunk: first.chunk, index: first.index, first, second }
}
async function adjacent(state, direction, quiet) {
  if (direction > 0) {
    const last = narrow.value ? state.first : state.second
    if (!last) return null
    return completeSpread(await moveLeaf(last, 1, quiet), quiet)
  }
  let first = await moveLeaf(state.first, -1, quiet)
  if (!first) return first
  if (!narrow.value) {
    const earlier = await moveLeaf(first, -1, quiet)
    if (earlier === undefined) return undefined
    first = earlier || first
  }
  return completeSpread(first, quiet)
}
function canTurn(direction) {
  if (!ready.value) return false
  const state = view.value
  const last = narrow.value ? state.first : state.second
  return direction > 0
    ? !!last && (last.index < layoutFor(last.chunk).length - 1 || last.chunk.page < totalPage.value)
    : state.first.index > 0 || state.first.chunk.page > 1
}
function invalidate(clearTextures = false) {
  generation++
  prepared = {}
  jobs = {}
  neighbors.value = { next: null, prev: null }
  if (clearTextures) {
    const old = [...textures.values()].map((item) => item.url)
    textures.clear()
    nextTick(() => old.forEach((url) => URL.revokeObjectURL(url)))
  }
}
async function snapshot(element, state, side, token) {
  const key = state.chunk.page + ':' + state.index + ':' + side
  if (textures.has(key)) {
    const image = textures.get(key)
    textures.delete(key)
    textures.set(key, image)
    return image
  }
  const image = await capturePage(element, side)
  if (!image) return null
  if (disposed || token !== generation) {
    URL.revokeObjectURL(image.url)
    return null
  }
  textures.set(key, image)
  if (textures.size > 18) {
    const oldest = textures.keys().next().value
    const url = textures.get(oldest).url
    textures.delete(oldest)
    nextTick(() => URL.revokeObjectURL(url))
  }
  return image
}
async function prepare(direction, quiet = true) {
  const key = direction > 0 ? 'next' : 'prev'
  if (prepared[key]) return prepared[key]
  if (jobs[key]) return jobs[key]
  const token = generation
  const state = view.value
  const job = (async () => {
    const target = await adjacent(state, direction, quiet)
    if (!target || disposed || token !== generation) return null
    neighbors.value = { ...neighbors.value, [key]: target }
    await nextTick()
    if (disposed || token !== generation) return null
    const stage = direction > 0 ? nextStage.value : prevStage.value
    const frontElement = narrow.value
      ? (direction > 0 ? rightLeaf.value : stage)
      : (direction > 0 ? rightLeaf.value : leftLeaf.value)
    const backElement = narrow.value
      ? (direction > 0 ? stage : rightLeaf.value) : stage
    const frontState = narrow.value && direction < 0 ? target : state
    const backState = narrow.value && direction < 0 ? state : target
    let front, back
    try {
      ;[front, back] = await Promise.all([
        snapshot(frontElement, frontState, direction > 0 || narrow.value ? 'right' : 'left', token),
        snapshot(backElement, backState, direction > 0 && !narrow.value ? 'left' : 'right', token)
      ])
    } catch {}
    if (disposed || token !== generation) return null
    const item = { target, front, back, direction: key }
    prepared[key] = item
    return item
  })().finally(() => { if (token === generation) delete jobs[key] })
  jobs[key] = job
  return job
}
function warm() {
  if (disposed || !ready.value) return
  if (!reducedMotion) {
    for (const direction of [1, -1]) if (canTurn(direction)) prepare(direction)
  }
  // Fetch adjacent parts before reaching the boundary between them.
  getChunk(view.value.chunk.page + 1, true)
  getChunk(view.value.chunk.page - 1, true)
}
function commit(target) {
  const previousPage = view.value.chunk.page
  view.value = target
  turning.value = null
  joining.value = false
  joinFailed.value = false
  ready.value = true
  if (previousPage !== target.chunk.page) emit('page-change', target.chunk)
  saveOffset(target)
  invalidate()
  nextTick(warm)
}
async function turn(direction) {
  if (!canTurn(direction) || window.getSelection()?.toString()) return
  if (fetching.value && !waiting) return
  if (turning.value || waiting) { queued = direction; return }
  if (reducedMotion) {
    waiting = true
    const target = await adjacent(view.value, direction, false)
    waiting = false
    if (target && !disposed) commit(target)
    drainQueued()
    return
  }
  if (arrival?.playState === 'running') arrival.finish()
  const key = direction > 0 ? 'next' : 'prev'
  let item = prepared[key]
  if (!item) {
    waiting = true
    const timer = window.setTimeout(() => { if (!disposed) fetching.value = true }, 200)
    try {
      item = await prepare(direction)
      if (!item && !disposed) item = await prepare(direction, false)
    } finally {
      window.clearTimeout(timer)
      fetching.value = false
      waiting = false
    }
  }
  if (!item || disposed) { drainQueued(); return }
  if (!item.front || !item.back) {
    commit(item.target)
    drainQueued()
    return
  }
  // The pages beneath the sheet change in the same render that starts the turn.
  turning.value = { ...item }
}
function finishTurn() {
  if (!turning.value) return
  commit(turning.value.target)
  drainQueued()
}
function drainQueued() {
  const direction = queued
  queued = 0
  if (direction) nextTick(() => turn(direction))
}
function changeFont(delta) {
  fontSize.value = Math.max(15, Math.min(26, fontSize.value + delta))
  try { localStorage.setItem('yunxiu:font-size', String(fontSize.value)) } catch {}
}
function toggleJump() {
  if (!showJump.value) jumpPage.value = view.value.chunk.page
  showJump.value = !showJump.value
  if (showJump.value) showFonts.value = false
}
function toggleFonts() {
  showFonts.value = !showFonts.value
  fontError.value = ''
  if (showFonts.value) showJump.value = false
}
async function chooseFont(id) {
  if (fontLoading.value || id === fontId.value) return
  const previous = fontId.value
  fontError.value = ''
  fontId.value = id
  if (isReaderFontLoaded(id)) {
    loadReaderFont(id)
    saveReaderFont(id)
    return
  }
  fontLoading.value = id
  let ok = false
  try { ok = await loadReaderFont(id) } catch {}
  if (disposed) return
  fontLoading.value = ''
  if (ok) saveReaderFont(id)
  else {
    fontId.value = previous
    fontError.value = '字体加载失败，请稍后重试。'
  }
}
async function jump() {
  if (turning.value || waiting || fetching.value) return
  const page = Math.max(1, Math.min(totalPage.value, Math.round(Number(jumpPage.value) || 1)))
  fetching.value = true
  const chunk = await getChunk(page, false)
  const target = chunk && await completeSpread(leafAt(chunk, 0), false)
  fetching.value = false
  if (!target || disposed) return
  commit(target)
  showJump.value = false
}
async function joinSpread(first, token, quiet) {
  joining.value = true
  joinFailed.value = false
  const target = await completeSpread(first, quiet)
  if (disposed || token !== generation) return
  if (!target) {
    joinFailed.value = true
    return
  }
  view.value = target
  joining.value = false
  ready.value = true
  if (arrival?.playState !== 'running') nextTick(warm)
}
function retryJoin() {
  if (!joinFailed.value) return
  joinSpread(view.value.first, generation, false)
}
async function relayout() {
  if (!measureLeaf.value || disposed) return
  queued = 0
  if (turning.value) commit(turning.value.target)
  const state = view.value
  const offset = state.first.leaf.start
  if (arrival?.playState === 'running') arrival.finish()
  ready.value = false
  joining.value = false
  invalidate(true)
  const token = generation
  layouts.clear()
  await nextTick()
  if (disposed || token !== generation) return
  const leaves = layoutFor(state.chunk)
  const first = leafAt(state.chunk, indexAt(leaves, offset))
  view.value = localSpread(first)
  await joinSpread(first, token, true)
  if (ready.value && token === generation) saveOffset(view.value)
}
function onResize() { narrow.value = window.innerWidth <= 760 }
function onKey(event) {
  if (event.key === 'Escape') {
    if (showJump.value) showJump.value = false
    else emit('close')
    return
  }
  if (/INPUT|TEXTAREA|SELECT|BUTTON/.test(event.target?.tagName || '') && event.key === ' ') return
  if (/INPUT|TEXTAREA|SELECT/.test(event.target?.tagName || '')) return
  if (event.key === 'ArrowRight' || event.key === 'PageDown' || event.key === ' ') {
    event.preventDefault()
    turn(1)
  } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
    event.preventDefault()
    turn(-1)
  }
}
watch([fontSize, narrow], relayout, { flush: 'post' })
onMounted(async () => {
  await nextTick()
  const leaves = layoutFor(initial)
  const first = leafAt(initial, indexAt(leaves, savedOffset()))
  view.value = localSpread(first)
  await nextTick()
  if (disposed) return
  if (!reducedMotion && binding.value?.animate) {
    const rect = binding.value.getBoundingClientRect()
    const x = props.origin ? props.origin.x - rect.left - rect.width / 2 : 0
    const y = props.origin ? props.origin.y - rect.top - rect.height / 2 : 12
    const start = props.origin ? .24 : .95
    arrival = binding.value.animate([
      { transform: 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + start + ') rotateZ(' + (props.origin ? -6 : 0) + 'deg)', opacity: .5 },
      { transform: 'translate3d(' + x * .07 + 'px,' + y * .07 + 'px,0) scale(.95)', opacity: 1, offset: .72 },
      { transform: 'none', opacity: 1 }
    ], { duration: props.origin ? 440 : 280, easing: 'cubic-bezier(.2,.7,.2,1)' })
    arrival.finished.then(warm).catch(() => {})
  }
  joinSpread(first, generation, true)
  getChunk(initial.page + 1, true)
  getChunk(initial.page - 1, true)
  window.addEventListener('keydown', onKey)
  window.addEventListener('resize', onResize)
  window.addEventListener('reader-font-change', relayout)
  observer = new ResizeObserver(() => {
    if (!binding.value) return
    const size = binding.value.clientWidth + ':' + binding.value.clientHeight
    if (size === lastSize) return
    if (lastSize) {
      cancelAnimationFrame(resizeFrame)
      resizeFrame = requestAnimationFrame(relayout)
    }
    lastSize = size
  })
  observer.observe(binding.value)
})
onBeforeUnmount(() => {
  disposed = true
  arrival?.cancel()
  invalidate(true)
  observer?.disconnect()
  cancelAnimationFrame(resizeFrame)
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('resize', onResize)
  window.removeEventListener('reader-font-change', relayout)
})
</script>
