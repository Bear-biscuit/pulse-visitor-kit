<script setup>
import { ref, computed } from 'vue';
import { ArrowLeft, Check, CodeXml, RotateCcw } from '@lucide/vue';
import { layouts, themes, positions, labels, defaults } from './display';
const props = defineProps({ site: Object, save: Function });
const emit = defineEmits(['back']);
const host = new URL(props.site.origin).hostname;
const original = () => JSON.parse(JSON.stringify(props.site.display || defaults()));
const draft = ref(original()),
  message = ref(''),
  error = ref(''),
  saving = ref(false),
  modal = ref(),
  copied = ref(false);
const reset = ref(false);
const code =
  '<script defer charset="utf-8" data-site="' +
  props.site.id +
  '" src="' +
  location.origin +
  '/dock.js"><\/script>';
const dirty = computed(
  () => reset.value || JSON.stringify(draft.value) !== JSON.stringify(original()),
);
const live = computed(() => JSON.stringify(props.site));
function change() {
  message.value = error.value = '';
  reset.value = false;
}
function restore() {
  change();
  reset.value = true;
  draft.value = defaults();
}
function back() {
  if (!dirty.value || confirm('放弃未保存的修改？')) emit('back');
}
async function apply() {
  saving.value = true;
  message.value = error.value = '';
  try {
    await props.save(reset.value ? null : JSON.parse(JSON.stringify(draft.value)));
    reset.value = false;
    message.value = '已保存。刷新站点即可查看，已打开的页面会在下次统计更新时应用。';
  } catch (e) {
    error.value = e.message;
  } finally {
    saving.value = false;
  }
}
async function copy() {
  try {
    await navigator.clipboard.writeText(code);
    copied.value = true;
  } catch {
    modal.value.querySelector('textarea').select();
  }
}
</script>
<template>
  <header>
    <button @click="back" :disabled="saving"><ArrowLeft :size="17" />返回</button
    ><span>显示设置</span>
    <button
      class="code"
      @click="
        copied = false;
        modal.showModal();
      "
    >
      <CodeXml :size="16" />嵌入代码
    </button>
  </header>
  <main class="editor">
    <section>
      <div class="tit">
        <div>
          <h2>{{ site.name }}</h2>
          <small>{{ host }}</small>
        </div>
        <button @click="restore" :disabled="saving"><RotateCcw :size="15" />恢复默认</button>
      </div>
      <fieldset :disabled="saving">
        <div class="choices">
          <div>页面布局</div>
          <button
            v-for="(label, k) in layouts"
            :aria-pressed="draft.layout === k"
            @click="
              change();
              draft.layout = k;
            "
          >
            {{ label }}
          </button>
        </div>
        <div class="choices">
          <div>主题</div>
          <button
            v-for="(label, k) in themes"
            :aria-pressed="draft.theme === k"
            @click="
              change();
              draft.theme = k;
            "
          >
            <i
              :style="{
                background: {
                  light: '#7055ef',
                  dark: '#242638',
                  forest: '#16856d',
                  rose: '#e96791',
                }[k],
              }"
            ></i
            >{{ label }}
          </button>
        </div>
        <div class="choices">
          <div>显示位置</div>
          <select aria-label="显示位置" v-model="draft.position" @change="change">
            <option v-for="(label, k) in positions" :value="k">{{ label }}</option>
          </select>
        </div>
        <div class="choices">
          <div>页面指标</div>
          <button
            v-for="(label, k) in labels"
            :aria-pressed="draft.metrics.includes(k)"
            :disabled="draft.metrics.length === 1 && draft.metrics.includes(k)"
            @click="
              change();
              draft.metrics = draft.metrics.includes(k)
                ? draft.metrics.filter((m) => m !== k)
                : [...draft.metrics, k];
            "
          >
            <Check v-if="draft.metrics.includes(k)" :size="13" />{{ label }}
          </button>
        </div>
        <div class="choices" v-if="draft.layout !== 'full'">
          <div>点击详情</div>
          <button
            v-for="k in ['full', 'compact']"
            :aria-pressed="draft.detail === k"
            @click="
              change();
              draft.detail = k;
            "
          >
            {{ layouts[k] }}</button><small>详情展示全部指标</small>
        </div>
      </fieldset>
      <div class="tit action">
        <small :role="error ? 'alert' : 'status'">{{
          error ||
          message ||
          (reset ? '保存后恢复站点预设' : dirty ? '有未保存的修改' : '仅影响当前站点')
        }}</small><button class="code" @click="apply" :disabled="saving || !dirty">
          {{ saving ? '保存中…' : '保存设置' }}
        </button>
      </div>
      <div class="sample" :class="{ night: draft.theme === 'dark' }">
        <small>实时预览 · {{ positions[draft.position] }}</small>
        <div v-if="draft.position === 'hidden'" class="silent">继续统计访问，页面不显示组件</div>
        <pulse-preview v-else :config="JSON.stringify(draft)" :report="live" />
      </div>
      <p>预览使用本站数据，不产生访问记录。行内文字跟随网站配色，实际位置取决于网站布局。</p>
    </section>
  </main>
  <dialog ref="modal">
    <h3>嵌入代码</h3>
    <p>已接入的站点无需重复粘贴。新站点请在 {{ host }} 页面的目标位置放置一次。</p>
    <textarea readonly :value="code"></textarea>
    <div class="tit">
      <button @click="modal.close()">关闭</button
      ><button class="code" @click="copy">{{ copied ? '已复制' : '复制代码' }}</button>
    </div>
  </dialog>
</template>
<style scoped>
.editor {
  align-items: start;
}
.editor section {
  max-width: 100%;
  width: min(880px, 100%);
}
.tit,
.choices {
  display: flex;
  align-items: center;
  gap: 9px;
}
.tit {
  justify-content: space-between;
}
h2 {
  margin: 0 0 5px;
  overflow-wrap: anywhere;
}
.tit button {
  white-space: nowrap;
}
small {
  color: #6c7084;
  font-size: 13px;
}
.tit small[role='alert'] {
  color: #b02e40;
}
fieldset {
  min-width: 0;
  background: white;
  border: 1px solid #e4e5ef;
  padding: 10px 24px;
  margin: 20px 0 0;
  border-radius: 17px;
}
.choices {
  padding: 13px 0;
  flex-wrap: wrap;
}
.choices + .choices {
  border-top: 1px solid #eff0f6;
}
.choices div {
  width: 84px;
  font-weight: 600;
}
.choices button,
select {
  border: 1px solid #dee1eb;
  padding: 8px 12px;
  border-radius: 9px;
  background: white;
  color: #50576a;
  font: inherit;
}
.choices [aria-pressed='true'] {
  background: #f2efff;
  border-color: #b6a9fb;
  color: #533bc7;
}
.choices i {
  width: 12px;
  height: 12px;
  border-radius: 50%;
}
.action {
  margin: 16px 0 24px;
}
.action button {
  background: #6448de;
}
.action button:disabled {
  background: #81849a;
  cursor: default;
}
.sample {
  background: #fff;
  border: 1px solid #e3e5ee;
  border-radius: 18px;
  padding: 18px;
  min-width: 0;
}
.sample small {
  display: block;
  margin-bottom: 14px;
}
.night {
  background: #161725;
  color: white;
}
.night small {
  color: #bdc0ce;
}
.silent {
  padding: 22px;
  text-align: center;
}
p {
  font-size: 12px;
}
@media (max-width: 660px) {
  .choices div {
    width: 100%;
  }
  .choices {
    gap: 6px;
  }
  .choices button {
    padding: 7px 9px;
    font-size: 13px;
  }
  fieldset,
  .sample {
    padding: 12px;
  }
}
</style>
