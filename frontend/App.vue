<script setup>
import { ref, computed } from 'vue';
import {
  ChartSpline,
  PanelsTopLeft,
  AlignCenter,
  CodeXml,
  Check,
  X,
  Copy,
  Info,
} from '@lucide/vue';
const props = defineProps({ site: Object });
defineEmits(['back']);
const styles = ['full', 'compact', 'inline'],
  themes = ['light', 'dark', 'forest', 'rose'];
const layout = ref(0),
  theme = ref(0),
  modal = ref(),
  copied = ref(false);
const snippet = computed(
  () => `<script defer charset="utf-8" src="${location.origin}/visitor.js"><\/script>
<visitor-stats
  layout="${styles[layout.value]}"
  theme="${themes[theme.value]}"
  endpoint="${location.origin}/api/visit/${props.site?.id}">
</visitor-stats>`,
);
async function copy() {
  try {
    await navigator.clipboard.writeText(snippet.value);
    copied.value = true;
  } catch {
    document.querySelector('textarea').select();
  }
}
</script>
<template>
  <header>
    <div class="brand">
      <i><b v-for="h in [13, 24, 17, 9]" :style="{ height: h + 'px' }"></b></i>Pulse
    </div>
    <span>{{ site?.name || '组件演示' }}</span>
    <button style="margin-left: auto" @click="$emit('back')">返回</button
    ><button
      v-if="site"
      style="margin-left: 12px"
      class="code"
      @click="
        copied = false;
        modal.showModal();
      "
    >
      <CodeXml :size="17" />嵌入代码
    </button>
  </header>
  <main :class="themes[theme]">
    <section>
      <nav>
        <div class="tabs">
          <button
            v-for="(name, i) in ['详细', '紧凑', '行内']"
            :aria-pressed="layout === i"
            @click="layout = i"
          >
            <component :is="[ChartSpline, PanelsTopLeft, AlignCenter][i]" :size="16" />{{ name }}
          </button>
        </div>
        <div class="colors">
          <span>主题</span
          ><button
            v-for="(color, i) in ['#7055ef', '#242638', '#16856d', '#e96791']"
            :title="['浅色紫', '午夜黑', '森林绿', '樱花粉'][i]"
            :aria-pressed="theme === i"
            @click="theme = i"
            :style="{ '--c': color }"
          >
            <Check v-if="theme === i" :size="15" :stroke-width="3" />
          </button>
        </div>
      </nav>
      <div class="stage">
        <visitor-stats demo :theme="themes[theme]" :layout="styles[layout]" />
      </div>
      <footer><Info :size="14" />当前为示例数据，未采集真实访问记录</footer>
    </section>
  </main>
  <dialog v-if="site" ref="modal">
    <button class="close" aria-label="关闭" @click="modal.close()"><X /></button>
    <h3>嵌入代码</h3>
    <p>将以下代码放到 {{ site.origin }} 页面中需要显示统计的位置，每页仅放一次。</p>
    <textarea readonly :value="snippet"></textarea
    ><button class="code" @click="copy">
      <Copy :size="16" />{{ copied ? '已复制' : '复制代码' }}
    </button>
  </dialog>
</template>
<style>
* {
  box-sizing: border-box;
  scrollbar-width: none;
}
::-webkit-scrollbar {
  display: none;
}
body {
  margin: 0;
  font:
    14px 'Segoe UI',
    'Microsoft YaHei',
    sans-serif;
  color: #191a2a;
}
button,
header,
nav,
.tabs,
.colors,
.brand,
i,
footer,
.stage {
  display: flex;
  align-items: center;
}
button {
  cursor: pointer;
  border: none;
  font: inherit;
  gap: 7px;
  justify-content: center;
  background: transparent;
  color: inherit;
}
button:hover {
  filter: brightness(0.9);
}
header {
  height: 74px;
  background: white;
  padding: 0 5%;
  border-bottom: 1px solid #e6e7ee;
}
.brand {
  font: bold 25px Arial;
  letter-spacing: -1px;
  gap: 10px;
}
i {
  height: 35px;
  width: 35px;
  justify-content: center;
  background: #7055ef;
  border-radius: 11px;
  gap: 2.5px;
}
b {
  background: white;
  width: 3px;
  border-radius: 4px;
}
header span {
  margin-left: 20px;
  padding-left: 20px;
  border-left: 1px solid #dedfe6;
  color: #56596b;
}
.code {
  margin-left: auto;
  background: #202131;
  color: white;
  border-radius: 10px;
  padding: 10px 16px;
  font-size: 13px;
}
main {
  --bg: #f6f7fc;
  --dot: #dee0ef;
  --panel: white;
  --muted: #70738a;
  --accent: #7055ef;
  min-height: calc(100dvh - 74px);
  background:
    radial-gradient(var(--dot) 0.85px, transparent 1px) center/19px 19px,
    var(--bg);
  display: grid;
  place-items: center;
  padding: 38px 16px;
}
.dark {
  --bg: #13141f;
  --panel: #292b3c;
  --muted: #b7b9cc;
  --dot: #292a3a;
  --accent: #c3baff;
}
.forest {
  --bg: #edf6f0;
  --dot: #cedfd5;
  --accent: #16856d;
}
.rose {
  --bg: #fff4f7;
  --dot: #f0d8e0;
  --accent: #ce406f;
}
section {
  width: min(876px, 100%);
  min-width: 0;
}
nav {
  justify-content: space-between;
  margin-bottom: 21px;
  gap: 16px;
  flex-wrap: wrap;
}
.tabs,
.colors {
  color: var(--muted);
  font-size: 13px;
}
.tabs {
  padding: 4px;
  background: color-mix(in srgb, var(--dot) 60%, var(--bg));
  border-radius: 13px;
}
.tabs button {
  height: 34px;
  padding: 0 17px;
  border-radius: 9px;
}
.tabs [aria-pressed='true'] {
  background: var(--panel);
  color: var(--accent);
  font-weight: bold;
  box-shadow: 0 2px 5px #15143215;
}
.colors {
  gap: 14px;
  padding: 0 5px;
}
.colors button {
  background: var(--c);
  border-radius: 50%;
  width: 24px;
  height: 24px;
  padding: 0;
  color: white;
  box-shadow: 0 0 0 1px #8883;
}
.colors [aria-pressed='true'] {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
}
.stage {
  justify-content: center;
  min-height: 470px;
}
visitor-stats {
  width: 100%;
}
visitor-stats[layout='compact'] {
  max-width: 396px;
}
visitor-stats[layout='inline'] {
  width: fit-content;
  container-type: normal;
  background: var(--panel);
  padding: 17px 25px;
  border-radius: 15px;
}
footer {
  justify-content: center;
  color: var(--muted);
  gap: 6px;
  margin-top: 25px;
  font-size: 12px;
}
dialog {
  width: min(440px, 94vw);
  padding: 24px;
  border: 0;
  border-radius: 20px;
}
dialog::backdrop {
  background: #13142a66;
}
.close {
  float: right;
}
h3 {
  margin: 0;
}
p {
  color: #67687a;
  line-height: 1.7;
}
textarea {
  width: 100%;
  height: 155px;
  padding: 12px;
  border: none;
  background: #f4f5fa;
  border-radius: 8px;
  margin-bottom: 14px;
}
@media (max-width: 560px) {
  header {
    height: 60px;
  }
  header span {
    display: none;
  }
  main {
    padding: 24px 12px;
    min-height: calc(100dvh - 60px);
  }
  nav {
    justify-content: center;
    gap: 18px;
  }
  .stage {
    min-height: 405px;
  }
  .tabs button {
    padding: 0 14px;
  }
}
</style>
