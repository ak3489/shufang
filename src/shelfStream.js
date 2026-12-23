import { SHELF_WINDOW_BOOKS, SHELF_WINDOW_PAGES } from './shelfLayout.js'

export class ShelfStream {
  constructor({ onReset = () => {}, onAppend = () => {}, onChange = () => {}, onWindowChange = () => {} } = {}) {
    this.onReset = onReset
    this.onAppend = onAppend
    this.onChange = onChange
    this.onWindowChange = onWindowChange
    this.version = 0
    this.reset({ books: [], totalPages: 1, fetchPage: async () => ({ books: [] }) })
  }

  reset({ books, totalPages, fetchPage }) {
    this.version++
    this.fetchPage = fetchPage
    this.totalPages = Math.max(1, Number(totalPages) || 1)
    this.windowIndex = 0
    this.loaded = 1
    this.wanted = 1
    this.busy = false
    this.error = ''
    this.failedWindow = null
    this.paths = new Set()
    const first = this.unique(books)
    this.onReset(first)
    this.emit()
  }

  get windowCount() { return Math.ceil(this.totalPages / SHELF_WINDOW_PAGES) }
  get windowPages() { return Math.min(SHELF_WINDOW_PAGES, this.totalPages - this.windowIndex * SHELF_WINDOW_PAGES) }
  get startPage() { return this.windowIndex * SHELF_WINDOW_PAGES + 1 }

  unique(books = []) {
    return books.filter((book) => {
      if (!book?.path || this.paths.has(book.path)) return false
      this.paths.add(book.path)
      return true
    })
  }

  emit() {
    this.onChange({
      windowIndex: this.windowIndex, windowCount: this.windowCount, windowPages: this.windowPages,
      loadedPages: this.loaded, busy: this.busy, error: this.error
    })
  }

  async demand(page) {
    this.wanted = Math.max(this.wanted, Math.min(this.windowPages, Math.max(1, Math.floor(page))))
    if (this.busy || this.error || this.wanted <= this.loaded) return
    const version = this.version
    this.busy = true
    this.emit()
    try {
      while (this.loaded < this.wanted) {
        const result = await this.fetchPage(this.startPage + this.loaded)
        if (version !== this.version) return
        const added = this.unique(result.books)
        if (added.length) this.onAppend(added)
        this.loaded++
        this.emit()
      }
    } catch (error) {
      if (version === this.version) this.error = error.message || '书架加载失败'
    } finally {
      if (version === this.version) { this.busy = false; this.emit() }
    }
  }

  async changeWindow(index) {
    if (this.busy || index < 0 || index >= this.windowCount || index === this.windowIndex) return
    const version = ++this.version
    this.busy = true
    this.error = ''
    this.failedWindow = null
    this.emit()
    try {
      const result = await this.fetchPage(index * SHELF_WINDOW_PAGES + 1)
      if (version !== this.version) return
      this.windowIndex = index
      this.loaded = this.wanted = 1
      this.paths.clear()
      this.onReset(this.unique(result.books))
      this.onWindowChange()
    } catch (error) {
      if (version === this.version) {
        this.error = error.message || '书区加载失败'
        this.failedWindow = index
      }
    } finally {
      if (version === this.version) { this.busy = false; this.emit() }
    }
  }

  retry() {
    const failedWindow = this.failedWindow
    this.error = ''
    this.failedWindow = null
    if (failedWindow !== null) return this.changeWindow(failedWindow)
    return this.demand(this.wanted)
  }

  addPreview(books) {
    const added = []
    for (const book of books) {
      if (this.paths.size >= SHELF_WINDOW_BOOKS) break
      if (book?.path && !this.paths.has(book.path)) {
        this.paths.add(book.path)
        added.push(book)
      }
    }
    if (added.length) this.onAppend(added)
  }

  dispose() { this.version++ }
}
