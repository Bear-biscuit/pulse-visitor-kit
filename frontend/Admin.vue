<script setup>
const sourceUrl =
  import.meta.env.VITE_SOURCE_URL || 'https://github.com/Bear-biscuit/pulse-visitor-kit';
import { ref, computed, onMounted, onUnmounted } from 'vue';
import Editor from './Editor.vue';
import Preview from './App.vue';
import {
  Trash2,
  Undo2,
  Plus,
  LogOut,
  Settings2,
  ArrowLeft,
  LockKeyhole,
  ChartSpline,
} from '@lucide/vue';
const ready = ref(false),
  logged = ref(false),
  preview = ref(false),
  current = ref(''),
  sites = ref([]),
  pwd = ref(''),
  err = ref(''),
  name = ref(''),
  origin = ref(''),
  dialog = ref(),
  busy = ref(false);
const removed = ref([]),
  removeBox = ref(),
  feedback = ref('');
const purgeBox = ref(),
  targetSite = ref(null),
  domain = ref('');
const matches = computed(
  () => targetSite.value && domain.value.trim().toLowerCase() === targetSite.value.origin.slice(8),
);
function requestPurge(s) {
  targetSite.value = s;
  domain.value = '';
  err.value = '';
  purgeBox.value.showModal();
}
function purge() {
  if (!matches.value) return;
  const { id, name, removedAt } = targetSite.value;
  run(async () => {
    await api('purge', { id, removedAt, domain: domain.value });
    removed.value = removed.value.filter((s) => s.id !== id);
    purgeBox.value.close();
    feedback.value = name + ' 已彻底删除';
  });
}
function archive(target, restore = false) {
  run(async () => {
    await api(restore ? 'restore' : 'remove', { id: target.id });
    removeBox.value?.close();
    current.value = '';
    await refresh();
    feedback.value = target.name + (restore ? ' 已恢复' : ' 已移除，可在已移除站点中恢复');
  });
}
const passwordBox = ref();
async function changePassword(event) {
  const form = event.currentTarget;
  const { current, next, confirm } = Object.fromEntries(new FormData(form));
  if (next !== confirm) {
    err.value = '两次输入的新密码不一致';
    return;
  }
  await run(async () => {
    await api('password', { current, next });
    passwordBox.value.close();
    logged.value = false;
    sites.value = [];
    removed.value = [];
    feedback.value = '';
    currentSiteReset();
    err.value = '密码已更新，请重新登录';
  });
}
function currentSiteReset() {
  current.value = '';
}
const site = computed(() => sites.value.find((s) => s.id === current.value));
const sorted = computed(() =>
  [...sites.value].sort((a, b) => b.days.at(-1).pv - a.days.at(-1).pv || b.views - a.views),
);
const report = computed(() => {
  if (site.value) return site.value;
  if (!sites.value.length) return null;
  const total = {
    online: 0,
    visitors: 0,
    views: 0,
    days: sites.value[0].days.map((d) => ({ date: d.date, pv: 0, uv: 0 })),
  };
  for (const s of sites.value) {
    for (const k of ['online', 'visitors', 'views']) total[k] += s[k];
    s.days.forEach((d, i) => {
      total.days[i].pv += d.pv;
      total.days[i].uv += d.uv;
    });
  }
  return total;
});
async function api(action, body = {}) {
  const r = await fetch('/api/' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (r.status === 401) {
    logged.value = false;
    sites.value = [];
    removed.value = [];
    feedback.value = '';
    current.value = '';
    preview.value = false;
    dialog.value?.close();
    passwordBox.value?.close();
  }
  if (!r.ok)
    throw Error(
      {
        403: '当前密码不正确',
        404: '站点状态已变化，请刷新页面',
        410: '此域名已移除，请在总览底部的已移除站点中恢复',
        401: '密码错误或登录已过期',
        422:
          action === 'purge'
            ? '域名不匹配'
            : action === 'password'
              ? '请设置不同于当前密码的 8 至 128 位新密码'
              : '显示设置无效，请检查选项',
        409: '该域名已添加',
        429: '请求过于频繁，请稍后再试',
        400: '请填写站点名称和有效的 HTTPS 域名',
      }[r.status] || '服务暂时不可用',
    );
  return r.json();
}
async function refresh() {
  const list = await api('list', { includeRemoved: true });
  sites.value = list.sites;
  removed.value = list.removed;
  logged.value = true;
}
async function run(fn) {
  if (busy.value) return;
  busy.value = true;
  err.value = '';
  try {
    await fn();
  } catch (e) {
    err.value = e.message;
  } finally {
    busy.value = false;
  }
}
function login() {
  run(async () => {
    await api('login', { password: pwd.value });
    pwd.value = '';
    await refresh();
  });
}
function logout() {
  run(async () => {
    await api('logout');
    logged.value = false;
    sites.value = [];
    removed.value = [];
    feedback.value = '';
    current.value = '';
  });
}
function create() {
  run(async () => {
    const url = origin.value.trim();
    const { id } = await api('create', {
      name: name.value,
      origin: url.includes('://') ? url : 'https://' + url,
    });
    name.value = origin.value = '';
    dialog.value.close();
    await refresh();
    current.value = id;
    preview.value = true;
  });
}
async function saveDisplay(config) {
  const s = site.value;
  await api('display', { id: s.id, config });
  s.display = config;
}
function toggle() {
  run(async () => {
    await api('toggle', { id: site.value.id, enabled: !site.value.enabled });
    await refresh();
  });
}
let timer;
onMounted(async () => {
  await run(async () => {
    if ((await api('session')).logged) await refresh();
  });
  if (err.value === '密码错误或登录已过期') err.value = '';
  ready.value = true;
  timer = setInterval(() => {
    if (
      logged.value &&
      !document.hidden &&
      !preview.value &&
      !dialog.value?.open &&
      !passwordBox.value?.open &&
      !removeBox.value?.open &&
      !purgeBox.value?.open
    )
      run(refresh);
  }, 30000);
});
onUnmounted(() => clearInterval(timer));
</script>
<template>
  <Editor v-if="preview && site" :site="site" :save="saveDisplay" @back="preview = false" />
  <Preview v-else-if="preview" :site="site" @back="preview = false" />
  <div v-else class="admin">
    <header>
      <div class="brand">
        <i><b v-for="h in [13, 24, 17, 9]" :style="{ height: h + 'px' }"></b></i>Pulse
      </div>
      <a :href="sourceUrl" target="_blank" rel="noopener noreferrer">源码</a>
      <template v-if="logged"
        ><button
          class="right"
          @click="
            err = '';
            passwordBox.showModal();
          "
        >
          更改密码</button
        ><button @click="logout"><LogOut :size="16" />退出</button></template
      ><button v-else class="right" @click="preview = true">
        <ChartSpline :size="17" />查看示例
      </button>
    </header>
    <main v-if="ready && !logged">
      <form class="panel auth" @submit.prevent="login">
        <svg viewBox="0 0 360 88" width="100%" aria-hidden="true">
          <defs>
            <linearGradient id="shade" x2="0" y2="1">
              <stop stop-color="#7458fa" stop-opacity=".21" />
              <stop offset="1" stop-color="#7458fa" stop-opacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M0 68Q22 66 45 50T90 43T135 37T180 50T225 36T270 23T315 28T360 6V88H0"
            fill="url(#shade)"
          />
          <path
            d="M0 68Q22 66 45 50T90 43T135 37T180 50T225 36T270 23T315 28T360 6"
            fill="none"
            stroke="#7055ef"
            stroke-width="3"
          />
          <path
            d="M0 80Q22 80 45 70T90 67T135 62T180 69T225 58T270 57T315 55T360 42"
            fill="none"
            stroke="#13b8aa"
            stroke-width="2.5"
          />
        </svg>
        <h1>登录统计后台</h1>
        <p>查看各站访问趋势，管理站点和嵌入代码。</p>
        <label
          >管理员密码<input
            type="password"
            v-model="pwd"
            autocomplete="current-password"
            placeholder="请输入密码"
            required
        /></label>
        <div role="alert">{{ err }}</div>
        <button class="primary" :disabled="busy"><LockKeyhole :size="16" />登录</button>
      </form>
    </main>
    <main v-else-if="logged">
      <section>
        <div class="row">
          <button v-if="site" aria-label="返回总览" @click="current = ''"><ArrowLeft /></button>
          <h1>{{ site?.name || '全部站点' }}</h1>
          <button v-if="site" class="right" @click="toggle">
            {{ site.enabled ? '暂停统计' : '恢复统计' }}
          </button>
          <button v-if="site" class="primary" @click="preview = true">
            <Settings2 :size="17" />显示设置
          </button>
          <button
            v-else
            class="primary right"
            @click="
              err = '';
              dialog.showModal();
            "
          >
            <Plus :size="17" />添加站点
          </button>
        </div>
        <p>
          {{
            site
              ? site.origin + (site.enabled ? ' · 统计已开启' : ' · 已暂停')
              : '共 ' + sites.length + ' 个站点 · 按北京时间统计，跨站访客分别计数'
          }}
        </p>
        <div role="alert">{{ err }}</div>
        <p v-if="feedback && !site" class="feedback" role="status">{{ feedback }}</p>
        <visitor-stats v-if="report" :report="JSON.stringify(report)" />
        <div v-if="!site" class="panel list">
          <h3>今日流量排名</h3>
          <div v-if="!sites.length" class="empty">
            <ChartSpline :size="42" color="#7055ef" />
            <h2>还没有接入站点</h2>
            <p>添加域名后即可选择组件样式，生成专属嵌入代码。</p>
            <button class="primary" @click="preview = true">查看组件示例</button>
          </div>
          <template v-else>
            <div class="line">
              <span>站点</span><span>在线</span><span>今日访客</span><span>今日浏览</span>
            </div>
            <button
              class="line"
              v-for="s in sorted"
              :key="s.id"
              @click="
                feedback = err = '';
                current = s.id;
              "
            >
              <span
                >{{ s.name }} {{ s.enabled ? '' : '（暂停）'
                }}<small>{{ s.origin.slice(8) }}</small></span
              ><span>{{ s.online }}</span
              ><span>{{ s.days.at(-1).uv }}</span
              ><span>{{ s.days.at(-1).pv }}</span>
            </button>
          </template>
        </div>
        <div v-if="site" class="remove-row">
          <button
            class="danger"
            :disabled="busy"
            @click="
              err = '';
              removeBox.showModal();
            "
          >
            <Trash2 :size="16" />移除站点
          </button>
        </div>
        <details v-else-if="removed.length" class="panel list bin">
          <summary>已移除站点（{{ removed.length }}）</summary>
          <div v-for="s in removed" :key="s.id" class="row entry">
            <div>
              {{ s.name
              }}<small>{{ s.origin }} · 恢复后{{ s.wasEnabled ? '继续统计' : '保持暂停' }}</small>
            </div>
            <button class="right" :disabled="busy" @click="archive(s, true)">
              <Undo2 :size="15" />恢复站点
            </button>
            <button class="danger" :disabled="busy" @click="requestPurge(s)">
              <Trash2 :size="15" />彻底删除
            </button>
          </div>
        </details>
      </section>
      <dialog
        ref="purgeBox"
        aria-labelledby="purge-title"
        @close="
          targetSite = null;
          domain = '';
          err = '';
        "
        @cancel="busy && $event.preventDefault()"
      >
        <form @submit.prevent="purge">
          <h3 id="purge-title">彻底删除站点？</h3>
          <p class="identity">
            <strong>{{ targetSite?.name }}</strong><br />{{ targetSite?.origin }}
          </p>
          <p>
            将永久删除该站点在 Pulse
            中的访客记录、历史统计和显示设置，无法恢复。原网站不受影响，重新添加需重新接入。
          </p>
          <label
            >输入域名 <strong class="identity">{{ targetSite?.origin.slice(8) }}</strong> 确认
            <input
              required
              v-model="domain"
              placeholder="仅输入域名，不含 https://"
              autocomplete="off"
              autocapitalize="none"
              spellcheck="false"
              :disabled="busy"
          /></label>
          <div role="alert">{{ err }}</div>
          <div class="row purge-actions">
            <button type="button" :disabled="busy" @click="purgeBox.close()">取消</button>
            <button class="right confirm-remove" :disabled="busy || !matches">
              {{ busy ? '删除中…' : '确认彻底删除' }}
            </button>
          </div>
        </form>
      </dialog>
      <dialog ref="removeBox" aria-labelledby="remove-title" @close="err = ''">
        <template v-if="site">
          <h3 id="remove-title">确认移除站点？</h3>
          <p class="identity">
            <strong>{{ site.name }}</strong><br />{{ site.origin }}
          </p>
          <p>
            移除后将停止采集，隐藏统计组件，并从总览和排名中排除该站。历史数据和显示设置会保留，可随时恢复。
          </p>
          <div role="alert">{{ err }}</div>
          <div class="row">
            <button autofocus :disabled="busy" @click="removeBox.close()">取消</button>
            <button class="right confirm-remove" :disabled="busy" @click="archive(site)">
              确认移除
            </button>
          </div>
        </template>
      </dialog>
      <dialog
        ref="passwordBox"
        @close="
          $event.target.querySelector('form').reset();
          if (logged) err = '';
        "
      >
        <form @submit.prevent="changePassword">
          <h3>更改密码</h3>
          <label
            >当前密码<input name="current" type="password" autocomplete="current-password" required
          /></label>
          <label
            >新密码<input
              name="next"
              type="password"
              minlength="8"
              maxlength="128"
              autocomplete="new-password"
              required
          /></label>
          <label
            >确认新密码<input name="confirm" type="password" autocomplete="new-password" required
          /></label>
          <p>保存后所有设备都需要重新登录。</p>
          <div role="alert">{{ err }}</div>
          <div class="row">
            <button type="button" :disabled="busy" @click="passwordBox.close()">取消</button
            ><button class="primary right" :disabled="busy">保存密码</button>
          </div>
        </form>
      </dialog>
      <dialog ref="dialog" @close="err = ''">
        <form @submit.prevent="create">
          <h3>添加站点</h3>
          <label
            >站点名称<input required maxlength="40" v-model.trim="name" placeholder="我的网站"
          /></label>
          <label>网站域名<input required v-model.trim="origin" placeholder="example.com" /></label>
          <p>仅接受该 HTTPS 来源。添加后还需将代码放入网站。</p>
          <div role="alert">{{ err }}</div>
          <div class="row">
            <button type="button" @click="dialog.close()">取消</button
            ><button class="primary right" :disabled="busy">生成嵌入代码</button>
          </div>
        </form>
      </dialog>
    </main>
    <footer v-if="ready">
      友链 · <a href="https://linux.do/" target="_blank" rel="noopener noreferrer">LINUX DO</a>
    </footer>
  </div>
</template>
<style>
.admin .right {
  margin-left: auto;
}
.admin .panel {
  background: #fff;
  border: 1px solid #e6e8f3;
  border-radius: 22px;
  box-shadow: 0 14px 44px #2520530d;
  padding: 28px;
}
.admin .auth {
  width: min(424px, 100%);
  padding: 34px;
}
.admin h1 {
  font-size: 25px;
  margin: 0;
  overflow-wrap: anywhere;
}
.auth h1 {
  margin-top: 20px;
}
.admin p {
  margin: 9px 0 23px;
  font-size: 14px;
}
.admin .primary {
  border-radius: 10px;
  background: #6749e6;
  color: white;
  padding: 11px 17px;
  white-space: nowrap;
}
.admin .primary:hover {
  background: #583bcf;
}
.admin .auth button {
  width: 100%;
  height: 46px;
  font-size: 16px;
  margin-top: 22px;
}
.admin label {
  display: block;
  margin-top: 15px;
}
.admin input {
  width: 100%;
  margin-top: 9px;
  padding: 13px 15px;
  font: inherit;
  border: 1px solid #d8dbe8;
  border-radius: 10px;
  outline-color: #7055ef;
}
.admin [role='alert']:not(:empty) {
  margin: 14px 0;
  color: #bc194a;
}
.admin .row {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
}
.admin .list {
  margin-top: 23px;
}
.admin .empty {
  text-align: center;
  padding: 50px 0;
}
.empty button {
  margin: auto;
}
.admin .line {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr 1fr;
  gap: 5px;
  padding: 15px 0;
  width: 100%;
  text-align: right;
  border-top: 1px solid #eee;
}
.admin div.line {
  color: #73778b;
  font-size: 12px;
  margin-top: 16px;
}
.line span:first-child {
  text-align: left;
  overflow-wrap: anywhere;
}
.admin button.line:hover {
  color: #6749e6;
  background: #f9f8ff;
}
.line small {
  display: block;
  color: #70738a;
  margin-top: 3px;
}
@media (max-width: 560px) {
  .admin .panel {
    padding: 18px;
  }
  .admin .auth {
    padding: 25px;
  }
  .admin .line {
    font-size: 12px;
  }
  .admin h1 {
    font-size: 21px;
  }
  .admin .row {
    gap: 4px;
  }
}
.remove-row {
  display: flex;
  justify-content: flex-end;
  margin-top: 18px;
}
.admin .danger {
  color: #b32a40;
  background: white;
  border: 1px solid #efc8cf;
  border-radius: 9px;
  padding: 10px 14px;
}
.admin .confirm-remove {
  color: white;
  background: #b52b42;
  border-radius: 9px;
  padding: 10px 15px;
}
.admin .identity,
.entry {
  overflow-wrap: anywhere;
}
.admin .feedback {
  color: #216d54;
}
.bin summary {
  cursor: pointer;
  font-weight: 600;
}
.bin .entry {
  border-top: 1px solid #eee;
  padding-top: 16px;
  margin-top: 16px;
}
.entry small {
  display: block;
  color: #656a80;
  margin-top: 5px;
}
.entry button {
  color: #6244c9;
  white-space: nowrap;
}
.purge-actions {
  margin-top: 20px;
}
.admin .confirm-remove:disabled {
  opacity: 0.46;
  cursor: not-allowed;
}
.bin .entry > div {
  flex: 1 1 210px;
  min-width: 0;
}
@media (max-width: 560px) {
  .bin .entry > div {
    flex-basis: 100%;
  }
}
.admin {
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
}
.admin > main {
  flex: 1 0 auto;
  min-height: auto;
}
.admin footer {
  margin: 0;
  padding: 14px;
  background: #f6f7fc;
  color: #64687e;
}
.admin footer a:hover {
  text-decoration: underline;
}
.admin footer a,
.admin header a {
  font-size: 13px;
  color: #6953c5;
  text-decoration: none;
}
</style>
