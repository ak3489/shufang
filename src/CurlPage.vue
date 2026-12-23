<template>
  <div ref="sheet" class="curl-sheet" :class="[direction, { single }]" aria-hidden="true">
    <div v-for="strip in strips" :key="strip.index" class="curl-strip" :style="strip.style">
      <div class="curl-face curl-front" :style="strip.front"><i class="curl-shading"></i></div>
      <div class="curl-face curl-back" :style="strip.back"><i class="curl-shading"></i></div>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

const props = defineProps({
  direction: { type: String, required: true },
  front: { type: Object, required: true },
  back: { type: Object, required: true },
  single: { type: Boolean, default: false }
})
const emit = defineEmits(['finish'])
const sheet = ref(null)
const count = 22
const width = props.front.width
const height = props.front.height
const step = width / count
const next = props.direction === 'next'
const animations = []

function texture(face, offset) {
  return {
    backgroundImage: 'url("' + face.url + '")',
    backgroundSize: width + 'px ' + height + 'px',
    backgroundPosition: -offset + 'px 0'
  }
}

const strips = computed(() => Array.from({ length: count }, (_, index) => ({
  index,
  style: {
    width: step + 0.45 + 'px',
    height: height + 'px',
    left: next || props.single ? '0' : 'auto',
    right: next || props.single ? 'auto' : '0',
    transformOrigin: next || props.single ? 'left top' : 'right top'
  },
  front: texture(props.front, (next || props.single ? index : count - 1 - index) * step),
  back: texture(props.back, (next || props.single ? count - 1 - index : index) * step)
})))

function pose(index, progress) {
  const forward = next || props.single
  if (props.single && !next) progress = 1 - progress
  const maxAngle = props.single ? Math.PI * 0.49 : Math.PI
  let x = 0, z = 0, angle = 0
  for (let i = 0; i <= index; i++) {
    const bend = Math.sin(Math.PI * progress) * 0.66 * (2 * i / (count - 1) - 1)
    angle = Math.max(0, Math.min(maxAngle, maxAngle * progress + bend * (props.single ? 0.55 : 1)))
    if (i < index) {
      x += step * Math.cos(angle)
      z += step * Math.sin(angle)
    }
  }
  return {
    transform: 'translate3d(' + (forward ? x : -x) + 'px,0,' + z + 'px) rotateY(' +
      (forward ? -angle : angle) + 'rad)',
    shade: Math.sin(angle) * 0.24
  }
}

onMounted(() => {
  const elements = [...sheet.value.children]
  const timing = { duration: 520, easing: 'cubic-bezier(.3,.64,.25,1)', fill: 'both' }
  for (let i = 0; i < elements.length; i++) {
    const frames = [], shading = []
    for (let frame = 0; frame <= 24; frame++) {
      const progress = frame / 24
      const state = pose(i, progress)
      frames.push({ transform: state.transform, offset: progress })
      shading.push({ opacity: state.shade, offset: progress })
    }
    animations.push(elements[i].animate(frames, timing))
    for (const shade of elements[i].querySelectorAll('.curl-shading')) shade.animate(shading, timing)
  }
  Promise.all(animations.map((animation) => animation.finished)).then(() => emit('finish')).catch(() => {})
})
onBeforeUnmount(() => animations.forEach((animation) => animation.cancel()))
</script>
