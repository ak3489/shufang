export function parseBookBlocks(html, imageUrl) {
  const doc = new DOMParser().parseFromString(String(html || ''), 'text/html')
  doc.querySelectorAll('script, style').forEach((node) => node.remove())
  const nodes = [...doc.body.querySelectorAll('h1, h2, h3, h4, p, blockquote, li, img')]
  if (!nodes.length) {
    const text = doc.body.textContent.trim()
    return text ? [{ text }] : []
  }
  return nodes.map((node) => {
    if (node.tagName === 'IMG') return { image: imageUrl(node.getAttribute('src')), text: '' }
    return { text: node.textContent.trim(), heading: /^H[1-4]$/.test(node.tagName) }
  }).filter((block) => block.text || block.image)
}

function measurementNode(block) {
  const node = document.createElement(block.image ? 'div' : block.heading ? 'h3' : 'p')
  if (block.image) node.className = 'leaf-illustration'
  else {
    node.textContent = block.text
    if (block.continued) node.className = 'continuation'
  }
  return node
}

// Measure with the same styles as a real page so every line stays on the paper.
export function paginateBlocks(blocks, copy) {
  copy.replaceChildren()
  const leaves = []
  let current = []
  let position = 0
  let start = 0
  const finish = () => {
    if (current.length) leaves.push({ blocks: current, start })
    current = []
    start = position
    copy.replaceChildren()
  }
  const fits = () => copy.scrollHeight <= copy.clientHeight + 1
  const add = (block, node, length) => {
    current.push(block)
    position += length
    if (node) copy.append(node)
  }
  for (const original of blocks) {
    let block = { ...original }
    if (block.image) {
      let node = measurementNode(block)
      copy.append(node)
      if (!fits() && current.length) {
        node.remove()
        finish()
        node = measurementNode(block)
        copy.append(node)
      }
      add(block, null, 280)
      continue
    }
    while (block.text) {
      const node = measurementNode(block)
      copy.append(node)
      if (fits()) {
        add(block, null, block.text.length)
        break
      }
      const chars = Array.from(block.text)
      let low = 0
      let high = chars.length
      while (low < high) {
        const mid = Math.ceil((low + high) / 2)
        node.textContent = chars.slice(0, mid).join('')
        if (fits()) low = mid
        else high = mid - 1
      }
      node.remove()
      if (low < 12 && current.length) {
        finish()
        continue
      }
      let cut = Math.max(1, low)
      for (let i = cut - 1; i >= Math.max(1, cut - 14); i--) {
        if (/[。！？；，、.!?;,\s]/.test(chars[i])) {
          cut = i + 1
          break
        }
      }
      const part = chars.slice(0, cut).join('')
      const fragment = { ...block, text: part }
      add(fragment, measurementNode(fragment), part.length)
      block = { ...block, text: chars.slice(cut).join(''), continued: true }
      finish()
    }
  }
  finish()
  if (leaves.length > 1) {
    const penultimate = leaves[leaves.length - 2]
    const last = leaves[leaves.length - 1]
    const tail = [...penultimate.blocks, ...last.blocks]
    const length = (items) => items.reduce((sum, block) => sum + (block.text?.length || 0), 0)
    if (!tail.some((block) => block.image) && length(last.blocks) < length(penultimate.blocks) * 0.65) {
      const joined = []
      for (const block of tail) {
        const previous = joined.at(-1)
        if (block.continued && previous && !previous.heading) previous.text += block.text
        else joined.push({ ...block })
      }
      const halfway = length(joined) / 2
      const left = [], right = []
      let used = 0
      for (const block of joined) {
        if (used >= halfway) { right.push(block); continue }
        if (block.heading || used + block.text.length <= halfway) {
          left.push(block)
          used += block.text.length
          continue
        }
        let cut = Math.floor(halfway - used)
        const startAt = Math.max(0, cut - 14)
        const nearby = block.text.slice(startAt, cut + 1).search(/[。！？；，、.!?;,\s][^。！？；，、.!?;,\s]*$/)
        if (nearby >= 0) cut = startAt + nearby + 1
        if (cut > 0) left.push({ ...block, text: block.text.slice(0, cut) })
        if (cut < block.text.length) right.push({ ...block, text: block.text.slice(cut), continued: true })
        used = halfway
      }
      const fitsBlocks = (items) => {
        copy.replaceChildren(...items.map(measurementNode))
        return fits()
      }
      if (left.length && right.length && fitsBlocks(left) && fitsBlocks(right)) {
        leaves[leaves.length - 2] = { blocks: left, start: penultimate.start }
        leaves[leaves.length - 1] = { blocks: right, start: penultimate.start + length(left) }
      }
      copy.replaceChildren()
    }
  }
  return leaves.length ? leaves : [{ blocks: [], start: 0 }]
}

let grain
function grainTile() {
  if (grain) return grain
  grain = document.createElement('canvas')
  grain.width = grain.height = 160
  const ctx = grain.getContext('2d')
  let seed = 63
  for (let i = 0; i < 2400; i++) {
    seed = (seed * 16807) % 2147483647
    const x = seed % 160
    seed = (seed * 16807) % 2147483647
    ctx.fillStyle = i % 2 ? 'rgba(82,51,23,.055)' : 'rgba(255,248,219,.10)'
    ctx.fillRect(x, seed % 160, 1.5, 1)
  }
  return grain
}
function paper(ctx, width, height, side) {
  const base = ctx.createLinearGradient(0, 0, width, height)
  base.addColorStop(0, '#d4ac70')
  base.addColorStop(0.12, '#e8cf9e')
  base.addColorStop(0.5, '#efdbb2')
  base.addColorStop(0.88, '#e6c895')
  base.addColorStop(1, '#cfa66a')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, width, height)
  const edge = ctx.createRadialGradient(width / 2, height / 2, height * 0.22,
    width / 2, height / 2, height * 0.76)
  edge.addColorStop(0, 'rgba(255,247,219,.16)')
  edge.addColorStop(0.72, 'rgba(125,73,24,0)')
  edge.addColorStop(1, 'rgba(109,60,19,.25)')
  ctx.fillStyle = edge
  ctx.fillRect(0, 0, width, height)
  for (const [x, y, opacity] of [[0.09, 0.15, 0.13], [0.87, 0.67, 0.10]]) {
    const stain = ctx.createRadialGradient(width * x, height * y, 0, width * x, height * y, width * 0.22)
    stain.addColorStop(0, 'rgba(128,73,25,' + opacity + ')')
    stain.addColorStop(1, 'rgba(128,73,25,0)')
    ctx.fillStyle = stain
    ctx.fillRect(0, 0, width, height)
  }
  ctx.fillStyle = ctx.createPattern(grainTile(), 'repeat')
  ctx.fillRect(0, 0, width, height)
  const gutter = ctx.createLinearGradient(side === 'left' ? width - 35 : 0, 0,
    side === 'left' ? width : 35, 0)
  gutter.addColorStop(0, side === 'left' ? 'rgba(82,45,20,0)' : 'rgba(82,45,20,.29)')
  gutter.addColorStop(1, side === 'left' ? 'rgba(82,45,20,.29)' : 'rgba(82,45,20,0)')
  ctx.fillStyle = gutter
  ctx.fillRect(side === 'left' ? width - 35 : 0, 0, 35, height)
}

// Capture the actual typeset page for the moving sheet. Text on the resting
// pages remains normal, selectable HTML.
export async function capturePage(section, side) {
  const root = section?.querySelector('.leaf-inner')
  if (!root) return null
  const bounds = root.getBoundingClientRect()
  const width = bounds.width
  const height = bounds.height
  if (width < 1 || height < 1) return null
  const scale = Math.min(Math.max(window.devicePixelRatio || 1, 1.5), 2)
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(width * scale)
  canvas.height = Math.ceil(height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.scale(scale, scale)
  paper(ctx, width, height, side)
  for (const heading of root.querySelectorAll('.leaf-copy h3')) {
    const rect = heading.getBoundingClientRect()
    const ornament = getComputedStyle(heading, '::before')
    ctx.font = [ornament.fontStyle, ornament.fontWeight, ornament.fontSize, ornament.fontFamily].join(' ')
    ctx.fillStyle = ornament.color
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    ctx.fillText('❦', rect.left - bounds.left + rect.width / 2, rect.top - bounds.top)
  }
  ctx.textAlign = 'left'
  const styles = new Map()
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  let node
  let workStarted = performance.now()
  while ((node = walker.nextNode())) {
    const parent = node.parentElement
    if (!parent || !node.textContent.trim()) continue
    let style = styles.get(parent)
    if (!style) {
      style = getComputedStyle(parent)
      styles.set(parent, style)
    }
    ctx.font = [style.fontStyle, style.fontWeight, style.fontSize, style.fontFamily].join(' ')
    ctx.fillStyle = style.color
    ctx.textBaseline = 'alphabetic'
    const metrics = ctx.measureText('国Mg')
    const ascent = metrics.fontBoundingBoxAscent || parseFloat(style.fontSize) * 0.88
    const descent = metrics.fontBoundingBoxDescent || parseFloat(style.fontSize) * 0.22
    const chars = Array.from(node.textContent)
    const offsets = [0]
    for (const char of chars) offsets.push(offsets.at(-1) + char.length)
    const rectAt = (index) => {
      range.setStart(node, offsets[index])
      range.setEnd(node, offsets[index + 1])
      return range.getBoundingClientRect()
    }
    // Find each line's end with a binary search. Painting whole lines avoids
    // hundreds of layout reads while the reader prepares the next sheet.
    let start = 0
    while (start < chars.length) {
      const first = rectAt(start)
      if (!first.height) { start++; continue }
      let low = start + 1, high = chars.length
      while (low < high) {
        const mid = Math.floor((low + high) / 2)
        if (Math.abs(rectAt(mid).top - first.top) < 1) low = mid + 1
        else high = mid
      }
      const end = low
      const last = rectAt(end - 1)
      const line = chars.slice(start, end).join('').trimEnd()
      const baseline = first.top - bounds.top + (first.height - ascent - descent) / 2 + ascent
      if (line) {
        const spacing = (last.right - first.left - ctx.measureText(line).width) / Math.max(1, Array.from(line).length)
        if ('letterSpacing' in ctx) ctx.letterSpacing = Math.abs(spacing) > .03 ? spacing + 'px' : '0px'
        ctx.fillText(line, first.left - bounds.left, baseline)
        if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'
      }
      start = end
      if (performance.now() - workStarted > 8) {
        await new Promise((resolve) => setTimeout(resolve, 0))
        if (!root.isConnected) return null
        workStarted = performance.now()
      }
    }
  }
  range.detach()
  for (const image of root.querySelectorAll('img')) {
    if (!image.complete || !image.naturalWidth) continue
    try {
      if (new URL(image.currentSrc || image.src, location.href).origin !== location.origin) continue
      const rect = image.getBoundingClientRect()
      const ratio = Math.min(rect.width / image.naturalWidth, rect.height / image.naturalHeight)
      const w = image.naturalWidth * ratio, h = image.naturalHeight * ratio
      ctx.drawImage(image, rect.left - bounds.left + (rect.width - w) / 2,
        rect.top - bounds.top + (rect.height - h) / 2, w, h)
    } catch {}
  }
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) return null
  const url = URL.createObjectURL(blob)
  const decoded = new Image()
  decoded.decoding = 'async'
  decoded.src = url
  try {
    await decoded.decode()
    return { url, width, height, decoded }
  } catch {
    URL.revokeObjectURL(url)
    return null
  }
}
