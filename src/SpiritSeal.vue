<template>
  <svg class="spirit-seal" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient :id="`${id}-jade`" cx="34%" cy="25%" r="76%">
        <stop offset="0" stop-color="#e7f4c8" />
        <stop offset=".22" stop-color="#91d8ad" />
        <stop offset=".58" stop-color="#328675" />
        <stop offset="1" stop-color="#183f3b" />
      </radialGradient>
      <linearGradient :id="`${id}-gold`" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#f2d89b" />
        <stop offset=".45" stop-color="#96703e" />
        <stop offset="1" stop-color="#e4bc73" />
      </linearGradient>
    </defs>
    <g :stroke="`url(#${id}-gold)`" fill="none">
      <circle cx="50" cy="50" r="46" stroke-width="1.4" />
      <circle cx="50" cy="50" r="40" stroke-width=".8" />
      <path v-for="angle in angles" :key="angle" d="M50 4 L53 9 L50 13 L47 9 Z" :transform="`rotate(${angle} 50 50)`" stroke-width="1.2" />
    </g>
    <circle cx="50" cy="50" r="29" :fill="`url(#${id}-jade)`" stroke="#d2b472" stroke-width="1.5" />
    <g fill="none" stroke="#d3edbd" stroke-linecap="round" opacity=".7">
      <path d="M28 57 C41 38 62 65 74 43 M27 48 C42 32 56 56 71 34" stroke-width="1.5" />
      <path d="M35 66 C47 49 59 63 69 57" stroke-width="1" />
    </g>
    <ellipse cx="39" cy="36" rx="7" ry="3" transform="rotate(-35 39 36)" fill="#f4f9da" opacity=".75" />
  </svg>
</template>

<script setup>
import { useId } from 'vue'
const id = useId()
const angles = Array.from({ length: 8 }, (_, index) => index * 45)
</script>
