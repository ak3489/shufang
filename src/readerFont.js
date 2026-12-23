import wenkaiUrl from './assets/fonts/LXGWWenKaiGB-Regular.woff2?url'

const FALLBACK = '"Songti SC", "SimSun", "Noto Serif SC", "Times New Roman", serif'
const STORAGE_KEY = 'yunxiu:reader-font'

export const READER_FONTS = [
  { id: 'wenkai', name: '霞鹜文楷', note: '楷体 · 1.6 MB', family: 'LXGW WenKai', url: wenkaiUrl },
  { id: 'song', name: '系统宋体', note: '本机字体 · 不下载', family: null, url: null }
]

const DEFAULT_FONT = READER_FONTS[0].id
const loaded = new Set()
const pending = new Map()
let wanted = null
let applied = null

function findFont(id) {
  return READER_FONTS.find((font) => font.id === id) || READER_FONTS[0]
}

export function getSavedReaderFont() {
  try {
    const id = localStorage.getItem(STORAGE_KEY)
    return READER_FONTS.some((font) => font.id === id) ? id : DEFAULT_FONT
  } catch {
    return DEFAULT_FONT
  }
}

export function saveReaderFont(id) {
  try { localStorage.setItem(STORAGE_KEY, id) } catch {}
}

export function isReaderFontLoaded(id) {
  const font = findFont(id)
  return !font.family || loaded.has(font.id)
}

function applyFont(font) {
  applied = font.id
  const family = font.family ? '"' + font.family + '", ' + FALLBACK : FALLBACK
  document.documentElement.style.setProperty('--reader-font-family', family)
  window.dispatchEvent(new Event('reader-font-change'))
}

export function loadReaderFont(id) {
  const font = findFont(id)
  wanted = font.id
  if (!font.family) {
    if (applied !== font.id) applyFont(font)
    return Promise.resolve(true)
  }
  if (loaded.has(font.id)) {
    if (applied !== font.id) applyFont(font)
    return Promise.resolve(true)
  }
  if (pending.has(font.id)) return pending.get(font.id)
  if (typeof FontFace === 'undefined' || !document.fonts) return Promise.resolve(false)
  const job = new FontFace(font.family, 'url("' + font.url + '")', { display: 'swap' }).load().then((face) => {
    document.fonts.add(face)
    loaded.add(font.id)
    if (wanted === font.id) applyFont(font)
    return true
  }).catch(() => false).finally(() => pending.delete(font.id))
  pending.set(font.id, job)
  return job
}

export function loadSavedReaderFont() {
  return loadReaderFont(getSavedReaderFont())
}
