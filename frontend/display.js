export const labels = {
  online: '在线',
  uv: '今日访客',
  pv: '今日浏览',
  visitors: '累计访客',
  views: '累计浏览',
};
export const themes = { light: '浅色紫', dark: '午夜黑', forest: '森林绿', rose: '樱花粉' };
export const positions = {
  auto: '脚本所在位置',
  start: '内容开头',
  end: '内容末尾',
  hidden: '仅采集，不显示',
};
export const layouts = { inline: '行内', compact: '紧凑', full: '详细' };
export function defaults() {
  return {
    layout: 'inline',
    theme: 'light',
    position: 'auto',
    metrics: ['online', 'uv'],
    detail: 'full',
  };
}
