<template>
  <div class="leaf-inner">
    <div class="leaf-running" :title="title">{{ title }}</div>
    <div class="leaf-copy">
      <template v-for="(block, index) in blocks" :key="index">
        <img v-if="block.image" class="leaf-illustration" :src="block.image" alt="书中插图" />
        <h3 v-else-if="block.heading">{{ block.text }}</h3>
        <p v-else :class="{ continuation: block.continued }">{{ block.text }}</p>
      </template>
    </div>
    <div class="leaf-number">· {{ number }} ·</div>
  </div>
</template>

<script setup>
defineProps({
  title: { type: String, default: '' },
  blocks: { type: Array, default: () => [] },
  number: { type: [Number, String], default: 1 }
})
</script>
