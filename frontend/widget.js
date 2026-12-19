import { defineCustomElement } from 'vue';
import Display from './Display.ce.vue';
if (!customElements.get('pulse-preview'))
  customElements.define('pulse-preview', defineCustomElement(Display));
import Stats from './Stats.ce.vue';
if (!customElements.get('visitor-stats'))
  customElements.define('visitor-stats', defineCustomElement(Stats));
