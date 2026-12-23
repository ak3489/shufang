import { DIRECTORY_PAGE_SIZE } from './shelfLayout.js'

const BASE = (import.meta.env.VITE_API_BASE || '/api').replace(/\/+$/, '')

export const DEMO_FOLDERS = [
  { path: 'demo://山水', name: '山水', demo: true },
  { path: 'demo://诗词', name: '诗词', demo: true },
  { path: 'demo://志异', name: '志异', demo: true },
  { path: 'demo://随笔', name: '随笔', demo: true }
]

const demoTitles = [
  ['云岭行记', '溪山小录', '松径寻幽', '江帆远影', '翠微游踪', '山窗听雨',
    '烟岚拾景', '石桥春水', '湖山晚照', '竹坞清游', '白云渡', '秋浦山居'],
  ['月下清词', '花间短章', '春灯诗笺', '听泉集', '晚风吟', '疏影小唱',
    '山月诗稿', '兰汀词选', '桂影集', '江舟夜咏', '梅边新句', '云外歌'],
  ['青灯异闻', '古井夜话', '松林旧事', '纸鸢奇谈', '山神小记', '月照空庭',
    '灵溪录', '南窗怪谈', '长桥夜行', '桃源遗事', '白狐传', '雾山拾遗'],
  ['云窗札记', '四时书简', '松风闲录', '茶边笔谈', '竹里杂记', '小院清谈',
    '闲亭记事', '纸上烟霞', '窗前岁时', '花信随笔', '听雨手札', '灯下录']
]

const volumes = ['卷一', '卷二', '卷三', '卷四', '卷五', '卷六', '卷七', '卷八', '卷九', '卷十', '卷十一', '卷十二']
const editions = ['', '续编', '拾遗', '补录']
export const DEMO_BOOKS = demoTitles.flatMap((titles, index) => titles.flatMap((name) =>
  editions.flatMap((edition, editionIndex) => volumes.map((volume) => {
    const title = name + edition + '·' + volume
    return { path: 'demo://' + title, title, folder: DEMO_FOLDERS[index].path, demo: true, editionIndex }
  }))
))

export const DEMO_FEATURED = DEMO_BOOKS.filter((book) => book.editionIndex === 0).sort((a, b) => {
  const rank = (book) => Math.floor(Math.max(0, volumes.findIndex((volume) => book.title.endsWith(volume))) / 2)
  return rank(a) - rank(b)
})

export function demoDirectory(directoryPath = '', page = 1) {
  const all = directoryPath ? DEMO_BOOKS.filter((book) => book.folder === directoryPath) : DEMO_FEATURED
  const start = (page - 1) * DIRECTORY_PAGE_SIZE
  return {
    directoryPath, page,
    books: all.slice(start, start + DIRECTORY_PAGE_SIZE),
    folders: directoryPath ? DEMO_FOLDERS.filter((folder) => folder.path !== directoryPath) : DEMO_FOLDERS,
    totalPage: Math.max(1, Math.ceil(all.length / DIRECTORY_PAGE_SIZE))
  }
}

function folderName(path) {
  const parts = String(path || '').replace(/\\/g, '/').split('/').filter(Boolean)
  return parts.at(-1) || '书阁'
}

function bookTitle(path) {
  const name = folderName(path)
  return name.replace(/\.(txt|epub)$/i, '')
}

async function request(path, params = {}) {
  const url = new URL(BASE + path, window.location.origin)
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, value)
  })

  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 8000)
  let response
  try {
    response = await fetch(url, { headers: { Accept: 'application/json' }, signal: controller.signal })
  } finally {
    window.clearTimeout(timer)
  }
  const body = await response.json().catch(() => ({}))
  if (!response.ok || !body.code || (body.code !== 200 && body.code !== 201)) {
    throw new Error(body.message || body.msg || '书阁暂时无法回应')
  }
  return body
}

export function bookImageUrl(source) {
  const [path, query] = String(source || '').split('?')
  return path === '/api/book/epub-image' && query ? BASE + '/book/epub-image?' + query : ''
}

export async function fetchDirectory(directoryPath = '', pageNo = 1) {
  const params = { pageNo, pageSize: DIRECTORY_PAGE_SIZE }
  if (directoryPath) params.directoryPath = directoryPath
  const result = await request('/book/booklist', params)
  const data = result.data || {}
  return {
    directoryPath,
    books: (Array.isArray(data.txtFiles) ? data.txtFiles : []).map((path) => ({
      path,
      title: bookTitle(path),
      demo: false
    })),
    folders: (Array.isArray(data.folders) ? data.folders : []).map((path) => ({
      path,
      name: folderName(path),
      demo: false
    })),
    page: pageNo,
    totalPage: Math.max(1, Number(result.totalPage) || 1)
  }
}

export async function fetchBookPage(path, pageNo = 1) {
  const result = await request('/book/readbook', { path, pageNo, maxLength: 1200 })
  return {
    content: result.data || '',
    page: pageNo,
    totalPage: Math.max(1, Number(result.totalPage) || 1),
    charCount: Number(result.pageCharCount) || 0
  }
}

export function demoPage(book, pageNo = 1) {
  const title = book?.title || '山中小记'
  const passages = [
    '山中无历日，春尽不知年。清晨推窗，薄雾沿着松梢缓缓散开，远处溪声明净，像有人在石上轻轻洗墨。',
    '书院依山而建，前庭植竹，后院临水。每到雨后，青瓦间便浮起一层淡青，廊下的灯影映入水中，夜色也温柔起来。',
    '读书不必求快。遇到喜欢的句子，便在页边留下小注；读到不解之处，也不妨合卷片刻，听风穿过窗棂。',
    '窗外的山色每日不同。朝时云白，午后树影渐深，暮色落下时，檐角最后一线金光会停留很久。'
  ]
  const offset = Math.max(0, pageNo - 1)
  const body = Array.from({ length: 7 }, (_, index) => passages[(offset + index) % passages.length])
  return {
    content: '<h2>第' + pageNo + '页　' + title + '</h2>' + body.map((text) => '<p>' + text + '</p>').join(''),
    page: pageNo,
    totalPage: 36,
    charCount: body.join('').length
  }
}
