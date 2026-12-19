<script setup>
import { computed, ref } from 'vue';
import { ChartNoAxesColumn } from '@lucide/vue';
import Stats from './Stats.ce.vue';
import { labels } from './display';
const props = defineProps({ config: String, report: String });
const cfg = computed(() => JSON.parse(props.config));
const values = computed(() => {
  const d = JSON.parse(props.report);
  return { ...d, ...d.days.at(-1) };
});
const panel = ref();
defineEmits(['closed']);
</script>
<template>
  <div v-if="cfg.position !== 'hidden'" :class="['wrap', cfg.theme]">
    <button
      v-if="cfg.layout === 'inline'"
      class="badge"
      type="button"
      title="查看访客统计"
      aria-haspopup="dialog"
      @click="panel.showModal()"
    >
      <ChartNoAxesColumn :size="14" aria-hidden="true" />
      <span v-for="(key, i) in cfg.metrics" :key="key" :class="{ more: i }"
        >{{ labels[key] }} {{ values[key].toLocaleString() }}</span
      >
    </button>
    <div v-else :class="['card', cfg.layout === 'compact' ? 'narrow' : '']">
      <Stats :theme="cfg.theme" :layout="cfg.layout" :fields="cfg.metrics" :report="report" />
      <button v-if="cfg.layout === 'compact'" class="expand" @click="panel.showModal()">
        查看详情
      </button>
    </div>
    <dialog
      ref="panel"
      :class="{ narrow: cfg.detail === 'compact' }"
      aria-label="访客统计"
      @close="$emit('closed')"
      @click.self="panel.close()"
    >
      <div class="inner">
        <button type="button" class="close" aria-label="关闭统计" @click="panel.close()">×</button>
        <Stats :theme="cfg.theme" :layout="cfg.detail" :report="report" />
      </div>
    </dialog>
  </div>
</template>
<style src="./dock.css"></style>
