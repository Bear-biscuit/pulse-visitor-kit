<script setup>
import { computed, ref, watch } from 'vue';
import { Users, Eye, UsersRound, MousePointerClick, Activity, ChevronDown } from '@lucide/vue';
import { track } from './track';
import { sample } from './demo';
const emit = defineEmits(['update']);
const props = defineProps({
  fields: Array,
  theme: String,
  layout: String,
  demo: Boolean,
  endpoint: String,
  report: String,
});
const data = ref(),
  error = ref(false),
  range = ref(30),
  index = ref(null);
watch(
  () => [props.demo, props.endpoint, props.report],
  ([demo, url, report], _, cleanup) => {
    data.value = null;
    error.value = false;
    if (report) {
      data.value = JSON.parse(report);
      return;
    }
    if (demo) {
      data.value = sample();
      return;
    }
    if (!url) {
      error.value = true;
      return;
    }
    cleanup(
      track(url, (d) => {
        data.value = d;
        error.value = !d;
        emit('update', d);
      }),
    );
  },
  { immediate: true },
);
const days = computed(() => data.value.days.slice(-range.value));
const metrics = computed(() => [
  days.value.at(-1).uv,
  days.value.at(-1).pv,
  data.value.visitors,
  data.value.views,
]);
const max = computed(() =>
  Math.max(
    4,
    Math.ceil(Math.max(...days.value.map((d) => d.pv)) / 4 / scale.value) * 4 * scale.value,
  ),
);
const scale = computed(
  () => 10 ** Math.floor(Math.log10(Math.max(4, ...days.value.map((d) => d.pv)) / 4)),
);
const x = (i) => (100 * i) / Math.max(1, days.value.length - 1);
const y = (v) => 100 - (100 * v) / max.value;
function path(k) {
  return days.value
    .map((d, i, a) => {
      if (!i) return 'M0 ' + y(d[k]);
      const last = x(i - 1),
        w = (x(i) - last) * 0.42;
      return (
        'C' +
        (last + w) +
        ' ' +
        y(a[i - 1][k]) +
        ' ' +
        (x(i) - w) +
        ' ' +
        y(d[k]) +
        ' ' +
        x(i) +
        ' ' +
        y(d[k])
      );
    })
    .join(' ');
}
const ticks = computed(() =>
  Array.from({ length: 7 }, (_, i) => Math.round((i * (days.value.length - 1)) / 6)),
);
const fmt = (n) => n.toLocaleString('en-US');
function locate(e) {
  const r = e.currentTarget.getBoundingClientRect();
  index.value = Math.max(
    0,
    Math.min(
      days.value.length - 1,
      Math.round(((e.clientX - r.left) / r.width) * (days.value.length - 1)),
    ),
  );
}
</script>
<template>
  <div :class="['box', theme, layout]">
    <template v-if="data">
      <div class="heading">
        <strong><Activity :size="22" />访客统计</strong
        ><small v-if="!fields || fields.includes('online')"
          ><i></i>当前在线 <b>{{ data.online }}</b></small
        >
      </div>
      <div
        v-if="!fields || fields.some((k) => k !== 'online')"
        class="metrics"
        :class="{ selected: fields }"
      >
        <div
          v-for="(label, i) in ['今日访客', '今日浏览', '累计访客', '累计浏览']"
          v-show="!fields || fields.includes(['uv', 'pv', 'visitors', 'views'][i])"
        >
          <span
            ><component :is="[Users, Eye, UsersRound, MousePointerClick][i]" :size="16" />{{
              label
            }}</span
          ><b>{{ fmt(metrics[i]) }}</b>
        </div>
      </div>
      <template v-if="!['compact', 'inline'].includes(layout)">
        <div class="bar">
          <span>访问趋势</span>
          <div class="keys"><em></em>访客数<em></em>浏览量</div>
          <label
            ><select v-model="range" @change="index = null" aria-label="统计周期">
              <option v-for="n in [7, 14, 30]" :value="n">近 {{ n }} 天</option></select
            ><ChevronDown :size="14"
          /></label>
        </div>
        <div
          class="plot"
          @pointermove="locate"
          @pointerdown="locate"
          @pointerleave="index = null"
          @click="locate"
        >
          <div v-for="n in 5" class="grid" :style="{ top: (n - 1) * 25 + '%' }">
            <span>{{ fmt((max * (5 - n)) / 4) }}</span>
          </div>
          <svg class="lines" viewBox="0 0 100 100" preserveAspectRatio="none">
            <g v-for="k in ['pv', 'uv']" :style="{ color: k === 'pv' ? 'var(--a)' : 'var(--t)' }">
              <defs>
                <linearGradient :id="k" x1="0" y1="0" x2="0" y2="1">
                  <stop stop-color="currentColor" stop-opacity=".22" />
                  <stop offset="1" stop-color="currentColor" stop-opacity=".01" />
                </linearGradient>
              </defs>
              <path :d="path(k) + ' L100 100H0Z'" :fill="'url(#' + k + ')'" />
              <path
                :d="path(k)"
                fill="none"
                stroke="currentColor"
                stroke-width="2.6"
                vector-effect="non-scaling-stroke"
              />
            </g>
          </svg>
          <span class="date" v-for="i in ticks" :style="{ left: x(i) + '%' }">{{
            days[i].date.slice(5).replace('-', '/')
          }}</span>
          <div v-if="index != null && days[index]" class="marker" :style="{ left: x(index) + '%' }">
            <i
              v-for="k in ['pv', 'uv']"
              :style="{
                top: y(days[index][k]) + '%',
                background: k === 'pv' ? 'var(--a)' : 'var(--t)',
              }"
            ></i>
            <div :class="{ flip: x(index) > 50 }">
              {{ days[index].date }}<br />访客数　{{ fmt(days[index].uv) }}<br />浏览量　{{
                fmt(days[index].pv)
              }}
            </div>
          </div>
        </div></template
      ></template
    >
    <span v-else>{{ error ? '统计暂不可用' : '统计加载中…' }}</span>
  </div>
</template>
<style>
:host {
  display: block;
  container-type: inline-size;
  min-width: 0;
}
* {
  box-sizing: border-box;
  scrollbar-width: none;
}
::-webkit-scrollbar {
  display: none;
}
.box {
  --a: var(--visitor-accent, #7155ef);
  --t: #13b8aa;
  --ink: #191c32;
  --m: #72788e;
  --line: #e9ebf3;
  --paper: #fff;
  background: var(--visitor-bg, var(--paper));
  color: var(--visitor-text, var(--ink));
  font:
    14px/1.4 'Segoe UI',
    'Microsoft YaHei',
    sans-serif;
  padding: 29px 34px;
  border: 1px solid var(--line);
  border-radius: var(--visitor-radius, 23px);
  box-shadow:
    0 14px 44px #2520530d,
    0 3px 9px #22234505;
}
.dark {
  --a: var(--visitor-accent, #aa99ff);
  --paper: #212335;
  --ink: #f6f6ff;
  --line: #383a51;
  --m: #b5b8cc;
  --t: #38d4c6;
  color-scheme: dark;
}
.forest {
  --a: var(--visitor-accent, #16856d);
  --t: #bb942e;
  --ink: #142f27;
}
.rose {
  --a: var(--visitor-accent, #e35286);
  --t: #8c75e8;
  --ink: #392636;
}
.heading,
strong,
small,
.metrics span,
.bar,
.keys,
label,
.inline,
.inline .metrics > div {
  display: flex;
  align-items: center;
}
.heading {
  justify-content: space-between;
}
strong {
  gap: 9px;
  font-size: 19px;
}
strong svg,
.metrics svg {
  color: var(--a);
}
small {
  gap: 7px;
  font-size: 13px;
  color: var(--m);
}
small b {
  color: var(--ink);
  font-size: 15px;
}
i,
em {
  display: block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #21be87;
}
small i {
  box-shadow: 0 0 0 4px #21be8719;
  margin-right: 4px;
}
.metrics {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  margin: 31px 0 26px;
}
.metrics > div + div {
  border-left: 1px solid var(--line);
  padding-left: 17%;
}
.metrics span {
  gap: 7px;
  color: var(--m);
  font-size: 13px;
}
.metrics b {
  display: block;
  font: 600 clamp(20px, 4cqw, 34px)/1.15 Arial;
  letter-spacing: -0.04em;
  margin-top: 9px;
  overflow-wrap: anywhere;
}
.bar {
  border-top: 1px solid var(--line);
  padding-top: 22px;
  font-weight: 600;
  font-size: 16px;
}
.keys {
  margin-left: auto;
  font-size: 12px;
  color: var(--m);
  font-weight: 400;
}
em {
  background: var(--t);
  margin: 0 7px 0 18px;
}
em + em {
  background: var(--a);
}
label {
  position: relative;
  margin-left: 22px;
}
select {
  appearance: none;
  background: transparent;
  border: 1px solid var(--line);
  padding: 7px 29px 7px 11px;
  color: inherit;
  border-radius: 8px;
  cursor: pointer;
  font-size: 12px;
}
option {
  background: var(--paper);
}
label svg {
  position: absolute;
  right: 9px;
  pointer-events: none;
}
.plot {
  height: clamp(154px, 23cqw, 205px);
  position: relative;
  margin: 27px 17px 29px 49px;
  cursor: crosshair;
  color: var(--m);
  font: 12px Arial;
}
.grid,
.lines,
.date,
.grid span,
.marker,
.marker div,
.marker i {
  position: absolute;
}
.grid {
  width: 100%;
  border-top: 1px dashed var(--line);
}
.grid span {
  right: calc(100% + 12px);
  transform: translateY(-55%);
}
.lines {
  width: 100%;
  height: 100%;
  overflow: visible;
}
.date {
  top: calc(100% + 16px);
  transform: translateX(-50%);
}
.marker {
  height: 100%;
  border-left: 1px dashed var(--m);
  pointer-events: none;
}
.marker i {
  width: 11px;
  height: 11px;
  border: 2px solid var(--paper);
  transform: translate(-55%, -50%);
}
.marker div {
  top: 12%;
  left: 9px;
  background: #191c32;
  color: white;
  padding: 10px 13px;
  border-radius: 10px;
  white-space: nowrap;
  line-height: 1.9;
}
.marker .flip {
  left: auto;
  right: 9px;
}
.compact .metrics {
  margin-bottom: 0;
  grid-template-columns: 1fr 1fr;
  row-gap: 20px;
}
.compact .metrics > div:nth-child(3) {
  padding: 0;
  border: 0;
}
.inline {
  padding: 0;
  border: 0;
  box-shadow: none;
  background: transparent;
  justify-content: center;
  flex-wrap: wrap;
  gap: 14px;
}
.inline strong,
.inline .metrics svg {
  display: none;
}
.inline .metrics {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 14px;
}
.inline .metrics > div {
  gap: 7px;
  border: 0;
  padding: 0;
}
.inline b {
  font-size: 15px;
  margin: 0;
}
@container (max-width:640px) {
  .box:not(.inline) {
    padding: 22px 18px;
  }
  .metrics {
    grid-template-columns: 1fr 1fr;
    row-gap: 20px;
    margin: 24px 0 20px;
  }
  .metrics > div:nth-child(3) {
    padding: 0;
    border: 0;
  }
  .box:not(.inline) .metrics b {
    font-size: 25px;
  }
  .bar {
    font-size: 14px;
    flex-wrap: wrap;
    gap: 5px;
  }
  .keys {
    font-size: 11px;
  }
  em {
    margin: 0 4px 0 8px;
  }
  label {
    margin-left: 4px;
  }
  .plot {
    margin-left: 40px;
    font-size: 10px;
  }
  .grid span {
    right: calc(100% + 6px);
  }
}
@container (max-width:390px) {
  .date:nth-of-type(2),
  .date:nth-of-type(4),
  .date:nth-of-type(6) {
    display: none;
  }
  .bar > span {
    display: none;
  }
  .keys {
    margin: 0 auto 0 0;
  }
}
.metrics.selected {
  display: flex;
  flex-wrap: wrap;
  gap: 18px 10px;
}
.metrics.selected > div:nth-child(n) {
  flex: 1 1 21%;
  border: 0;
  padding: 0;
  min-width: 100px;
}
@container (max-width:640px) {
  .metrics.selected > div:nth-child(n) {
    flex-basis: 44%;
  }
}
</style>
