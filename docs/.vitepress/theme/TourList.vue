<script setup>
import {ref} from 'vue'
const compact=ref(false)
</script>

<template>
  <div class="tour-list" :class="{compact}">
    <button type="button" aria-controls="lessons" :aria-pressed="compact" @click="compact=!compact">
      {{ compact ? 'Show all' : 'Compact' }}
    </button>
    <div id="lessons"><slot /></div>
  </div>
</template>

<style>
.tour-list > button {
  padding: .25rem .9rem;
  border-radius: .4rem;
  border: 1px solid var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
  font-weight: 600;
}
.tour-list h3 { clear: both }
.tour-list video { width: 100%; height: auto; background: #162e51; border-radius: .4rem }
.tour-list.compact video { max-height: 9rem }
@media (min-width: 600px) {
  .tour-list.compact .lesson {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 35%;
    gap: .5rem 1rem;
    margin-top: .75rem;
  }
  .tour-list.compact .lesson p { margin: 0; font-size: .94rem; line-height: 1.5 }
  .tour-list.compact .film { grid-area: 1 / 2 / 3 / 3 }
}
</style>
