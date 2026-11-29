// game.js — Хряк Симулятор v4 (Открытый мир 500x500, 4 биома, радар и Нитро)
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { createPigModel, preloadHryakModel, PIG_TYPES, PIG_LABELS } from './pigGenerator.js';

// ============================================================================
// ХРЯК СИМУЛЯТОР v4 — Открытый мир 500x500, 4 тематических биома, радар и Нитро
// Three.js + cannon-es + pigGenerator.js
// ============================================================================

// Полифилл roundRect для совместимости со старыми мобильными WebView
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    const rad = Array.isArray(r) ? r[0] : (r || 0);
    this.beginPath();
    this.moveTo(x + rad, y);
    this.arcTo(x + w, y, x + w, y + h, rad);
    this.arcTo(x + w, y + h, x, y + h, rad);
    this.arcTo(x, y + h, x, y, rad);
    this.arcTo(x, y, x + w, y, rad);
    this.closePath();
    return this;
  };
}

const WORLD_SIZE = 500;
const HALF_WORLD = WORLD_SIZE / 2;
const isMobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);

// ----------------------------------------------------------------------------
// КАСТОМНЫЕ INLINE SVG-ИКОНКИ
// ----------------------------------------------------------------------------
const ICONS = {
  pig: `<svg class="ui-svg" viewBox="0 0 32 32" fill="none">
    <path d="M5 11L3 5L11 8Z" fill="#e8a88c" stroke="#24140d" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M27 11L29 5L21 8Z" fill="#e8a88c" stroke="#24140d" stroke-width="2.4" stroke-linejoin="round"/>
    <ellipse cx="16" cy="18" rx="12" ry="10.5" fill="#f2bca0" stroke="#24140d" stroke-width="2.4"/>
    <path d="M11 8.2C14 7.2 18 7.2 21 8.2L20 11H12Z" fill="#2b211e"/>
    <circle cx="11" cy="14.5" r="1.7" fill="#24140d"/>
    <circle cx="21" cy="14.5" r="1.7" fill="#24140d"/>
    <ellipse cx="16" cy="20.5" rx="6.2" ry="4.4" fill="#f28d93" stroke="#24140d" stroke-width="2.2"/>
    <ellipse cx="13.8" cy="20.5" rx="1.3" ry="1.8" fill="#4f221e"/>
    <ellipse cx="18.2" cy="20.5" rx="1.3" ry="1.8" fill="#4f221e"/>
  </svg>`,

  crown: `<svg class="ui-svg" viewBox="0 0 32 32" fill="none">
    <path d="M4 23L6 10L12.5 16L16 8L19.5 16L26 10L28 23H4Z" fill="#ffd447" stroke="#24140d" stroke-width="2.4" stroke-linejoin="round"/>
    <rect x="4" y="23" width="24" height="4.5" rx="2" fill="#e89b1e" stroke="#24140d" stroke-width="2.4"/>
    <circle cx="16" cy="18.5" r="1.8" fill="#d93829"/>
  </svg>`,

  eye: `<svg class="ui-svg" viewBox="0 0 32 32" fill="none">
    <path d="M3 16C6.5 10 11 7.5 16 7.5C21 7.5 25.5 10 29 16C25.5 22 21 24.5 16 24.5C11 24.5 6.5 22 3 16Z" stroke="#ffffff" stroke-width="2.6" stroke-linejoin="round"/>
    <circle cx="16" cy="16" r="4.5" fill="#ffffff"/>
  </svg>`,

  eyeFp: `<svg class="ui-svg" viewBox="0 0 32 32" fill="none">
    <path d="M3 16C6.5 10 11 7.5 16 7.5C21 7.5 25.5 10 29 16C25.5 22 21 24.5 16 24.5C11 24.5 6.5 22 3 16Z" stroke="#ffe259" stroke-width="2.6" stroke-linejoin="round"/>
    <circle cx="16" cy="16" r="4.8" fill="#ffe259"/>
  </svg>`,

  soundOn: `<svg class="ui-svg" viewBox="0 0 32 32" fill="none">
    <path d="M5 12H10.5L18 6V26L10.5 20H5V12Z" fill="#ffffff"/>
    <path d="M22 11.5C24 13.8 24 18.2 22 20.5" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M25.8 8.2C29 12.2 29 19.8 25.8 23.8" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>
  </svg>`,

  soundOff: `<svg class="ui-svg" viewBox="0 0 32 32" fill="none">
    <path d="M5 12H10.5L18 6V26L10.5 20H5V12Z" fill="rgba(255,255,255,0.55)"/>
    <path d="M22 12L28 20M28 12L22 20" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>
  </svg>`,

  tractor: `<svg class="ui-svg" viewBox="0 0 32 32" fill="none">
    <rect x="15" y="5" width="3" height="7" rx="1" fill="#ffffff"/>
    <path d="M6 11H16V17H26V22H6V11Z" fill="#ffffff"/>
    <circle cx="10.5" cy="22.5" r="5" fill="#121216" stroke="#ffffff" stroke-width="2.2"/>
    <circle cx="23" cy="24" r="3.4" fill="#121216" stroke="#ffffff" stroke-width="2.2"/>
  </svg>`,

  exit: `<svg class="ui-svg" viewBox="0 0 32 32" fill="none">
    <rect x="5" y="5" width="12" height="22" rx="2.5" stroke="#ffffff" stroke-width="2.4"/>
    <path d="M14 16H27M27 16L22 11M27 16L22 21" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,

  nitro: `<svg class="ui-svg" viewBox="0 0 32 32" fill="none">
    <path d="M17 3L7 18H15L13 29L25 13H17L17 3Z" fill="#ffd970" stroke="#24140d" stroke-width="2.4" stroke-linejoin="round"/>
  </svg>`,

  snout: `<svg class="act-svg" viewBox="0 0 32 32" fill="none">
    <ellipse cx="16" cy="13.5" rx="11" ry="8" fill="#f29aa0" stroke="#24140d" stroke-width="2.4"/>
    <ellipse cx="12" cy="13.5" rx="2.1" ry="3" fill="#4f221e"/>
    <ellipse cx="20" cy="13.5" rx="2.1" ry="3" fill="#4f221e"/>
    <path d="M11 19.5V24.5C11 27.2 13.2 29 16 29C18.8 29 21 27.2 21 24.5V19.5" fill="#ff6699" stroke="#24140d" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M16 20V26" stroke="#b82c5c" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`,

  dizzy: `<svg class="act-svg" viewBox="0 0 32 32" fill="none">
    <path d="M16 4L18.2 10.2L24.8 9.2L20.5 14.2L24.5 19.5L18 18.8L16 25L14 18.8L7.5 19.5L11.5 14.2L7.2 9.2L13.8 10.2L16 4Z" fill="#ffd970" stroke="#24140d" stroke-width="2.3" stroke-linejoin="round"/>
    <circle cx="16" cy="14.5" r="2.6" fill="#fff5e1"/>
  </svg>`,

  trickStar: `<svg class="ui-svg" style="width:14px;height:14px" viewBox="0 0 32 32" fill="none">
    <path d="M16 3L19.8 11.2L28.8 12.2L22 18.2L23.8 27L16 22.5L8.2 27L10 18.2L3.2 12.2L12.2 11.2L16 3Z" fill="#ffd970" stroke="#24140d" stroke-width="2.4" stroke-linejoin="round"/>
  </svg>`,
};

// ----------------------------------------------------------------------------
// ПРОЦЕДУРНЫЙ ЗВУК (Web Audio API)
// ----------------------------------------------------------------------------
class SoundFX {
  constructor() { this.enabled = true; this.ctx = null; }
  init() {
    if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }
  tone(f1, f2, dur, type = 'triangle', vol = 0.16, delay = 0) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }
  jump()    { this.tone(240, 560, 0.16, 'sine', 0.15); }
  butt()    { this.tone(185, 58, 0.15, 'sawtooth', 0.22); }
  boing()   { this.tone(170, 620, 0.26, 'sine', 0.22); this.tone(320, 740, 0.18, 'triangle', 0.12, 0.05); }
  slurp()   { this.tone(280, 720, 0.11, 'sine', 0.18); }
  release() { this.tone(540, 220, 0.10, 'sine', 0.14); }
  flop()    { this.tone(310, 105, 0.19, 'triangle', 0.18); }
  oink()    {
    const b = 175 + Math.random() * 85;
    this.tone(b, b * 1.48, 0.12, 'sawtooth', 0.13);
    this.tone(b * 1.1, b * 0.72, 0.10, 'sawtooth', 0.09, 0.09);
  }
  boom()    { this.tone(120, 26, 0.38, 'sawtooth', 0.28); this.tone(80, 22, 0.34, 'square', 0.14, 0.03); }
  woodBreak() { this.tone(190, 62, 0.13, 'sawtooth', 0.18, 0); this.tone(260, 85, 0.11, 'square', 0.12, 0.03); }
  spark()   { this.tone(920, 240, 0.18, 'sawtooth', 0.16, 0); this.tone(1350, 410, 0.14, 'square', 0.10, 0.04); }
  splash()  { this.tone(320, 110, 0.24, 'sine', 0.16); this.tone(580, 190, 0.18, 'triangle', 0.09, 0.04); }
  nitro()   { this.tone(110, 290, 0.22, 'sawtooth', 0.14); }
  acornGet() {
    this.tone(587, 784, 0.12, 'sine', 0.18, 0);
    this.tone(784, 1046, 0.14, 'triangle', 0.18, 0.09);
    this.tone(1046, 1568, 0.26, 'sine', 0.20, 0.18);
  }
  crate()   { this.tone(150 + Math.random() * 55, 65, 0.08, 'triangle', 0.12); }
  combo()   { this.tone(520, 780, 0.11, 'triangle', 0.11); }
  bank()    {
    this.tone(523, 659, 0.12, 'triangle', 0.15, 0);
    this.tone(659, 784, 0.14, 'triangle', 0.15, 0.09);
    this.tone(784, 1046, 0.22, 'sine', 0.16, 0.18);
  }
  horn()    { this.tone(330, 322, 0.22, 'sawtooth', 0.14); this.tone(415, 405, 0.22, 'square', 0.08); }
  carHit()  { this.tone(160, 48, 0.19, 'sawtooth', 0.24); this.tone(390, 130, 0.14, 'triangle', 0.14, 0.02); }
}
const sfx = new SoundFX();

// ----------------------------------------------------------------------------
// ПРОЦЕДУРНЫЕ ТЕКСТУРЫ ДЛЯ ВСЕХ БИОМОВ
// ----------------------------------------------------------------------------
function setSRGBTex(tex) {
  if ('SRGBColorSpace' in THREE) tex.colorSpace = THREE.SRGBColorSpace;
  else tex.encoding = THREE.sRGBEncoding;
}

function makeSoftTex(size, drawFn, rx = 1, ry = 1) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  drawFn(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  setSRGBTex(tex);
  return tex;
}

const texGrass = makeSoftTex(256, (ctx, s) => {
  ctx.fillStyle = '#68bd4c';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 380; i++) {
    ctx.fillStyle = i % 3 === 0 ? 'rgba(80,162,54,0.28)' : 'rgba(136,222,98,0.22)';
    ctx.beginPath();
    ctx.arc(Math.random() * s, Math.random() * s, 6 + Math.random() * 18, 0, Math.PI * 2);
    ctx.fill();
  }
}, 64, 64);

const texPlaza = makeSoftTex(256, (ctx, s) => {
  ctx.fillStyle = '#ddd0b8';
  ctx.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y += 32) {
    const off = (y / 32) % 2 === 0 ? 0 : 16;
    for (let x = -16; x < s; x += 32) {
      ctx.fillStyle = (x + y) % 64 === 0 ? '#d2c3a8' : '#e6dac4';
      ctx.beginPath();
      ctx.roundRect(x + off + 2, y + 2, 28, 28, 5);
      ctx.fill();
    }
  }
}, 9, 9);

const texRoad = makeSoftTex(256, (ctx, s) => {
  ctx.fillStyle = '#5c6370';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 220; i++) {
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    ctx.fillRect(Math.random() * s, Math.random() * s, 5, 5);
  }
  ctx.fillStyle = '#f5d256';
  ctx.fillRect(122, 24, 12, 86);
  ctx.fillRect(122, 150, 12, 86);
  ctx.fillStyle = 'rgba(255,255,255,0.38)';
  ctx.fillRect(12, 0, 8, s);
  ctx.fillRect(s - 20, 0, 8, s);
}, 1, 44);

const texSand = makeSoftTex(256, (ctx, s) => {
  ctx.fillStyle = '#f2d388';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 320; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(217,181,98,0.32)' : 'rgba(255,238,186,0.35)';
    ctx.beginPath();
    ctx.arc(Math.random() * s, Math.random() * s, 5 + Math.random() * 14, 0, Math.PI * 2);
    ctx.fill();
  }
}, 14, 14);

const texConcrete = makeSoftTex(256, (ctx, s) => {
  ctx.fillStyle = '#9aa1ab';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(70,76,84,0.16)' : 'rgba(220,226,235,0.18)';
    ctx.fillRect(Math.random() * s, Math.random() * s, 8, 8);
  }
  ctx.strokeStyle = 'rgba(60,65,72,0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, s - 8, s - 8);
}, 10, 10);

const texWater = makeSoftTex(256, (ctx, s) => {
  ctx.fillStyle = '#2da8eb';
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = 'rgba(186, 238, 255, 0.45)';
  ctx.lineWidth = 6;
  for (let y = 24; y < s; y += 48) {
    ctx.beginPath();
    for (let x = 0; x <= s; x += 32) {
      const wy = y + Math.sin((x / s) * Math.PI * 4) * 7;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }
}, 12, 12);

function makeWoodWallTex(baseHex, darkHex, lightHex, rx = 2, ry = 2) {
  return makeSoftTex(256, (ctx, s) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);
    const rows = 8;
    const h = s / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * h;
      ctx.fillStyle = r % 2 === 0 ? lightHex : baseHex;
      ctx.globalAlpha = 0.24;
      ctx.fillRect(0, y, s, h);
      ctx.globalAlpha = 1.0;
      ctx.fillStyle = darkHex;
      ctx.fillRect(0, y, s, 3);
    }
  }, rx, ry);
}

function makePlasterWallTex(baseHex, shadeHex) {
  return makeSoftTex(256, (ctx, s) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 220; i++) {
      ctx.fillStyle = shadeHex;
      ctx.globalAlpha = 0.08 + Math.random() * 0.08;
      ctx.beginPath();
      ctx.arc(Math.random() * s, Math.random() * s, 4 + Math.random() * 14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1.0;
    ctx.fillStyle = '#6e4729';
    ctx.fillRect(0, 0, s, 14);
    ctx.fillRect(0, s - 14, s, 14);
    ctx.fillRect(0, 0, 14, s);
    ctx.fillRect(s - 14, 0, 14, s);
  }, 2, 1);
}

function makeRoofTileTex(baseHex, darkHex, lightHex) {
  return makeSoftTex(256, (ctx, s) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);
    const rows = 8, cols = 6, rh = s / rows, cw = s / cols;
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      const off = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + off;
        ctx.fillStyle = (c + r) % 2 === 0 ? lightHex : baseHex;
        ctx.beginPath();
        ctx.roundRect(x + 2, y + 1, cw - 4, rh - 2, [0, 0, 10, 10]);
        ctx.fill();
        ctx.strokeStyle = darkHex;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x + cw * 0.5, y + rh * 0.55, cw * 0.46, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.stroke();
      }
    }
  }, 3, 3);
}

const texCrate = makeSoftTex(256, (ctx, s) => {
  ctx.fillStyle = '#d19852';
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = '#8c5823';
  ctx.lineWidth = 26;
  ctx.strokeRect(13, 13, s - 26, s - 26);
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.moveTo(22, 22); ctx.lineTo(s - 22, s - 22);
  ctx.stroke();
});

const texBarrel = makeSoftTex(256, (ctx, s) => {
  const g = ctx.createLinearGradient(0, 0, 0, s);
  g.addColorStop(0, '#c4271d'); g.addColorStop(0.5, '#e63a2e'); g.addColorStop(1, '#a81d14');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  ctx.fillStyle = '#ffd13b';
  ctx.fillRect(0, 88, s, 80);
  ctx.fillStyle = '#241814';
  for (let x = -64; x < s + 64; x += 52) {
    ctx.beginPath();
    ctx.moveTo(x, 88); ctx.lineTo(x + 26, 88);
    ctx.lineTo(x - 10, 168); ctx.lineTo(x - 36, 168);
    ctx.fill();
  }
});

const texTrampoline = makeSoftTex(256, (ctx, s) => {
  const cx = s / 2, cy = s / 2;
  ctx.fillStyle = '#242933';
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = '#ffbe2e'; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.arc(cx, cy, 82, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ff5470'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.arc(cx, cy, 42, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffe55c';
  ctx.beginPath(); ctx.arc(cx, cy, 16, 0, Math.PI * 2); ctx.fill();
});

const texRamp = makeSoftTex(256, (ctx, s) => {
  ctx.fillStyle = '#f5b82e';
  ctx.fillRect(0, 0, s, s);
  ctx.fillStyle = '#2b2421';
  for (let y = 0; y < s; y += 64) {
    ctx.fillRect(0, y, 28, 32);
    ctx.fillRect(s - 28, y, 28, 32);
  }
  ctx.fillStyle = '#fff9e0';
  ctx.beginPath();
  ctx.moveTo(128, 36); ctx.lineTo(186, 114); ctx.lineTo(152, 114);
  ctx.lineTo(152, 220); ctx.lineTo(104, 220); ctx.lineTo(104, 114);
  ctx.lineTo(70, 114); ctx.closePath();
  ctx.fill();
}, 1, 2);

// ----------------------------------------------------------------------------
// THREE.JS СЦЕНА, ТУМАН (FogExp2), ДАЛЬНОСТЬ КАМЕРЫ (far = 360) И CANNON-ES
// ----------------------------------------------------------------------------
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(isMobile ? Math.min(window.devicePixelRatio || 1, 0.95) : Math.min(window.devicePixelRatio || 1, 1.25));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.BasicShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
if ('SRGBColorSpace' in THREE) renderer.outputColorSpace = THREE.SRGBColorSpace;
else renderer.outputEncoding = THREE.sRGBEncoding;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xcfeaff);
// Мягкая атмосферная дымка, скрывающая дальние границы прорисовки
scene.fog = new THREE.FogExp2(0xcfeaff, isMobile ? 0.0046 : 0.0034);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.22, isMobile ? 195 : 280);
camera.far = isMobile ? 195 : 280;
camera.updateProjectionMatrix();

// Чистое реалистичное голубое небо с мягкими объёмными облаками высоко наверху (без гигантских деревьев HDRI)
const sunDir = new THREE.Vector3(0.52, 0.68, 0.42).normalize();
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
  uniforms: {
    topColor:     { value: new THREE.Color(0x1f6fd6) },
    midColor:     { value: new THREE.Color(0x7ac3ff) },
    horizonColor: { value: new THREE.Color(0xe3f2ff) },
    sunDirection: { value: sunDir },
    uTime:        { value: 0.0 },
  },
  vertexShader: `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 topColor;
    uniform vec3 midColor;
    uniform vec3 horizonColor;
    uniform vec3 sunDirection;
    uniform float uTime;
    varying vec3 vDir;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    float cloudFbm(vec2 p) {
      float v = 0.0;
      float amp = 0.54;
      for (int i = 0; i < 4; i++) {
        v += amp * vnoise(p);
        p = p * 2.07 + vec2(13.4, -7.8);
        amp *= 0.5;
      }
      return v;
    }

    void main() {
      vec3 dir = normalize(vDir);
      float h = clamp(dir.y, 0.0, 1.0);

      // Чистый естественный градиент дневного неба
      vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
      col = mix(col, topColor, smoothstep(0.22, 0.88, h));

      // Мягкий солнечный ореол и диск солнца
      float sunAmt = max(dot(dir, sunDirection), 0.0);
      col += vec3(1.0, 0.94, 0.78) * pow(sunAmt, 24.0) * 0.42;
      col += vec3(1.0, 0.98, 0.92) * smoothstep(0.996, 0.9992, sunAmt) * 0.85;

      // Мягкие объёмные облака высоко над горами (плавно растворяются к горизонту)
      if (dir.y > 0.06) {
        vec2 cloudUV = dir.xz / (dir.y + 0.24) * 1.45 + vec2(uTime * 0.008, uTime * 0.004);
        float cBase = cloudFbm(cloudUV);
        float cDetail = cloudFbm(cloudUV * 2.1 - vec2(uTime * 0.005, 0.0));
        float density = smoothstep(0.50, 0.78, cBase * 0.76 + cDetail * 0.24);
        float horizonFade = smoothstep(0.08, 0.30, dir.y);
        float cloudAlpha = density * horizonFade * 0.78;

        // Светлая солнечная кромка и мягкая голубоватая тень снизу облака
        float shade = smoothstep(0.46, 0.76, cBase);
        vec3 cloudShadow = vec3(0.76, 0.84, 0.94);
        vec3 cloudLit = vec3(1.0, 0.99, 0.97) + vec3(0.08, 0.05, 0.0) * pow(sunAmt, 6.0);
        vec3 cloudCol = mix(cloudShadow, cloudLit, 0.45 + 0.55 * shade);
        col = mix(col, cloudCol, cloudAlpha);
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(185, 24, 16), skyMat);
scene.add(skyDome);

const hemiLight = new THREE.HemisphereLight(0xdff3ff, 0x4d7334, 0.82);
scene.add(hemiLight);

// Фотореалистичное HDRI-освещение (DayEnvironmentHDRI107_1K_HDR.exr через EXRLoader + PMREMGenerator):
// ставится ТОЛЬКО в scene.environment для бликов на воде, машинах и коже хряка — фон остаётся чистым небом!
(function setupHDRIEnvironment() {
  let fallbackEnvRT = null;
  try {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0.00, '#62b6ff');
    grad.addColorStop(0.38, '#b8e3ff');
    grad.addColorStop(0.50, '#fff4dc');
    grad.addColorStop(0.62, '#c8d9b8');
    grad.addColorStop(1.00, '#7ea86b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 64);
    const envTex = new THREE.CanvasTexture(c);
    envTex.mapping = THREE.EquirectangularReflectionMapping;
    setSRGBTex(envTex);
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    fallbackEnvRT = pmrem.fromEquirectangular(envTex);
    scene.environment = fallbackEnvRT.texture;
    envTex.dispose();
    pmrem.dispose();
  } catch (err) {
    console.warn('Временная карта окружения пропущена:', err);
  }

  const exrLoader = new EXRLoader();
  exrLoader.setDataType(THREE.HalfFloatType);
  exrLoader.load(
    './textures/DayEnvironmentHDRI107_1K_HDR.exr',
    (exrTexture) => {
      try {
        exrTexture.mapping = THREE.EquirectangularReflectionMapping;
        const pmrem = new THREE.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();
        const envRT = pmrem.fromEquirectangular(exrTexture);
        // Оставляем EXR только для отражений и освещения (scene.environment), не показывая его на фоне!
        scene.environment = envRT.texture;
        hemiLight.intensity = 0.52;

        exrTexture.dispose();
        pmrem.dispose();
        if (fallbackEnvRT) {
          fallbackEnvRT.dispose();
          fallbackEnvRT = null;
        }
      } catch (err) {
        console.warn('Ошибка применения HDRI через PMREMGenerator:', err);
      }
    },
    undefined,
    (err) => {
      console.warn('HDRI ./textures/DayEnvironmentHDRI107_1K_HDR.exr не загружен, оставлено базовое освещение:', err);
    }
  );
})();
const sun = new THREE.DirectionalLight(0xfff2d6, 1.35);
sun.position.copy(sunDir).multiplyScalar(85);
sun.castShadow = true;
sun.shadow.mapSize.set(isMobile ? 512 : 1024, isMobile ? 512 : 1024);
sun.shadow.camera.near = 15;
sun.shadow.camera.far = 145;
const shD = 42;
sun.shadow.camera.left = -shD;
sun.shadow.camera.right = shD;
sun.shadow.camera.top = shD;
sun.shadow.camera.bottom = -shD;
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.05;
scene.add(sun);
scene.add(sun.target);

const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -24, 0) });
world.broadphase = new CANNON.SAPBroadphase(world);
world.allowSleep = true;
world.defaultContactMaterial.friction = 0.42;
world.defaultContactMaterial.restitution = 0.25;

const matWorld   = new CANNON.Material('world');
const matSlide   = new CANNON.Material('slide');
const matPlayer  = new CANNON.Material('player');
const matTractor = new CANNON.Material('tractor');
const matProp    = new CANNON.Material('prop');
const matNpc     = new CANNON.Material('npc');
const matVehicle = new CANNON.Material('vehicle');

world.addContactMaterial(new CANNON.ContactMaterial(matPlayer,  matWorld,   { friction: 0.0, restitution: 0.05 }));
world.addContactMaterial(new CANNON.ContactMaterial(matPlayer,  matSlide,   { friction: 0.005, restitution: 0.02 }));
world.addContactMaterial(new CANNON.ContactMaterial(matProp,    matSlide,   { friction: 0.01, restitution: 0.05 }));
world.addContactMaterial(new CANNON.ContactMaterial(matNpc,     matSlide,   { friction: 0.01, restitution: 0.05 }));
world.addContactMaterial(new CANNON.ContactMaterial(matTractor, matWorld,   { friction: 0.03, restitution: 0.05 }));
world.addContactMaterial(new CANNON.ContactMaterial(matProp,    matWorld,   { friction: 0.50, restitution: 0.30 }));
world.addContactMaterial(new CANNON.ContactMaterial(matNpc,     matWorld,   { friction: 0.28, restitution: 0.34 }));
world.addContactMaterial(new CANNON.ContactMaterial(matTractor, matProp,    { friction: 0.20, restitution: 0.55 }));
world.addContactMaterial(new CANNON.ContactMaterial(matVehicle, matWorld,   { friction: 0.24, restitution: 0.20 }));
world.addContactMaterial(new CANNON.ContactMaterial(matVehicle, matPlayer,  { friction: 0.12, restitution: 0.25 }));
world.addContactMaterial(new CANNON.ContactMaterial(matVehicle, matTractor, { friction: 0.18, restitution: 0.45 }));
world.addContactMaterial(new CANNON.ContactMaterial(matVehicle, matProp,    { friction: 0.30, restitution: 0.32 }));
world.addContactMaterial(new CANNON.ContactMaterial(matVehicle, matVehicle, { friction: 0.25, restitution: 0.25 }));

function stdMat(color, roughness = 0.78, metalness = 0.04) {
  if (isMobile) {
    return new THREE.MeshLambertMaterial({ color });
  }
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

// Конвертирует любой материал .gltf модели в лёгкий MeshLambertMaterial:
// отключает aoMap, normalMap, roughnessMap и metalnessMap, задаёт map.colorSpace = THREE.SRGBColorSpace
// и сохраняет emissive / emissiveMap (для светящихся фонарей и прожекторов)
function convertToLightweightLambert(srcMat, { tintHex = null } = {}) {
  if (!srcMat) return srcMat;
  if (srcMat.isMeshBasicMaterial || srcMat.isShaderMaterial) {
    if (srcMat.map) setSRGBTex(srcMat.map);
    return srcMat;
  }
  if (srcMat.map) setSRGBTex(srcMat.map);
  if (srcMat.emissiveMap) setSRGBTex(srcMat.emissiveMap);
  const col = srcMat.color ? srcMat.color.clone() : new THREE.Color(0xffffff);
  if (tintHex !== null) col.setHex(tintHex);

  const opts = {
    name: srcMat.name || '',
    color: col,
    map: srcMat.map || null,
    emissive: srcMat.emissive ? srcMat.emissive.clone() : new THREE.Color(0x000000),
    emissiveMap: srcMat.emissiveMap || null,
    emissiveIntensity: srcMat.emissiveIntensity !== undefined ? srcMat.emissiveIntensity : 1.0,
    alphaMap: srcMat.alphaMap || null,
    alphaTest: srcMat.alphaTest || 0,
    transparent: Boolean(srcMat.transparent),
    opacity: srcMat.opacity !== undefined ? srcMat.opacity : 1.0,
    depthWrite: srcMat.depthWrite !== undefined ? srcMat.depthWrite : true,
    side: srcMat.side !== undefined ? srcMat.side : THREE.FrontSide,
    vertexColors: Boolean(srcMat.vertexColors),
    polygonOffset: Boolean(srcMat.polygonOffset),
    polygonOffsetFactor: srcMat.polygonOffsetFactor || 0,
    polygonOffsetUnits: srcMat.polygonOffsetUnits || 0,
  };
  const lambert = new THREE.MeshLambertMaterial(opts);
  lambert.aoMap = null;
  lambert.normalMap = null;
  lambert.roughnessMap = null;
  lambert.metalnessMap = null;
  lambert.needsUpdate = true;
  return lambert;
}

function convertToMobileLambert(srcMat) {
  if (!isMobile || !srcMat) return srcMat;
  return convertToLightweightLambert(srcMat);
}

function makeLightMat(opts) {
  if (isMobile) {
    const lamOpts = {};
    if (opts.color !== undefined) lamOpts.color = opts.color;
    if (opts.map !== undefined) lamOpts.map = opts.map;
    if (opts.emissive !== undefined) lamOpts.emissive = opts.emissive;
    if (opts.emissiveIntensity !== undefined) lamOpts.emissiveIntensity = opts.emissiveIntensity;
    if (opts.transparent !== undefined) lamOpts.transparent = opts.transparent;
    if (opts.opacity !== undefined) lamOpts.opacity = opts.opacity;
    if (opts.depthWrite !== undefined) lamOpts.depthWrite = opts.depthWrite;
    if (opts.alphaTest !== undefined) lamOpts.alphaTest = opts.alphaTest;
    if (opts.alphaMap !== undefined) lamOpts.alphaMap = opts.alphaMap;
    if (opts.side !== undefined) lamOpts.side = opts.side;
    if (opts.vertexColors !== undefined) lamOpts.vertexColors = opts.vertexColors;
    if (opts.polygonOffset !== undefined) lamOpts.polygonOffset = opts.polygonOffset;
    if (opts.polygonOffsetFactor !== undefined) lamOpts.polygonOffsetFactor = opts.polygonOffsetFactor;
    if (opts.polygonOffsetUnits !== undefined) lamOpts.polygonOffsetUnits = opts.polygonOffsetUnits;
    return new THREE.MeshLambertMaterial(lamOpts);
  }
  return new THREE.MeshStandardMaterial(opts);
}

// ----------------------------------------------------------------------------
// СИСТЕМА ОЧКОВ, КОМБО И ТРЮКОВ
// ----------------------------------------------------------------------------
let totalScore = 0;
let comboPoints = 0;
let comboMult = 0;
let comboTimer = 0;
const COMBO_MAX_TIME = 4.2;

const scoreEl      = document.getElementById('score-val');
const scorePill    = document.getElementById('score-pill');
const comboPanel   = document.getElementById('combo-panel');
const comboPtsEl   = document.getElementById('combo-pts');
const comboMultEl  = document.getElementById('combo-mult');
const comboBarFill = document.getElementById('combo-bar-fill');
const trickFeed    = document.getElementById('trick-feed');
const floatLayer   = document.getElementById('float-layer');

// Отметка тел, получивших импульс от игрока (для честного начисления очков)
function markByPlayer(body, duration = 3.0) {
  if (!body) return;
  if (!body.userData) body.userData = {};
  body.userData.byPlayerUntil = Math.max(body.userData.byPlayerUntil || 0, elapsedTime + duration);
}

function isBodyByPlayer(body) {
  return Boolean(body && body.userData && (body.userData.byPlayerUntil || 0) >= elapsedTime);
}

// Одноразовая подсказка при запуске без локального сервера (file:// или content://)
let glbCorsHintShown = false;
function checkLocalGlbProtocolHint() {
  if (glbCorsHintShown) return;
  const proto = window.location && window.location.protocol;
  if (proto !== 'file:' && proto !== 'content:') return;
  glbCorsHintShown = true;

  const tip = document.createElement('div');
  tip.id = 'glb-cors-tip';
  tip.textContent = 'Для загрузки 3D-зданий (.glb) откройте игру через локальный сервер (Acode / Live Server)';
  document.body.appendChild(tip);

  requestAnimationFrame(() => tip.classList.add('visible'));
  setTimeout(() => {
    tip.classList.remove('visible');
    setTimeout(() => tip.remove(), 350);
  }, 5000);
}

function spawnFloatText(worldPos, text, color = '#ffe84d') {
  if (!worldPos) return;
  const v = new THREE.Vector3(worldPos.x, worldPos.y + 1.1, worldPos.z);
  v.project(camera);
  if (v.z > 1) return;
  const x = (v.x * 0.5 + 0.5) * window.innerWidth;
  const y = (-v.y * 0.5 + 0.5) * window.innerHeight;
  const el = document.createElement('div');
  el.className = 'float-pop';
  el.style.color = color;
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  floatLayer.appendChild(el);
  setTimeout(() => el.remove(), 960);
}

function addTrick(label, points, worldPos = null, popColor = '#ffe84d') {
  comboPoints += points;
  comboMult = Math.min(20, comboMult + 1);
  comboTimer = COMBO_MAX_TIME;

  comboPanel.classList.add('visible');
  comboPtsEl.textContent = `+${comboPoints}`;
  comboMultEl.textContent = `×${comboMult}`;

  const item = document.createElement('div');
  item.className = 'trick-item';
  item.textContent = `${label} +${points}`;
  trickFeed.prepend(item);
  while (trickFeed.children.length > 1) trickFeed.lastChild.remove();

  sfx.combo();
  if (worldPos) spawnFloatText(worldPos, `${label} +${points}`, popColor);
}

function updateCombo(dt) {
  if (comboTimer <= 0) return;
  comboTimer -= dt;
  comboBarFill.style.transform = `scaleX(${Math.max(0, comboTimer / COMBO_MAX_TIME)})`;
  if (comboTimer <= 0) {
    const banked = comboPoints * Math.max(1, comboMult);
    totalScore += banked;
    scoreEl.textContent = totalScore.toLocaleString('ru-RU');
    scorePill.classList.add('bump');
    setTimeout(() => scorePill.classList.remove('bump'), 180);
    sfx.bank();
    spawnFloatText(inTractor ? tractor.body.position : playerBody.position, `БАНК! +${banked}`, '#6aff70');

    comboPoints = 0;
    comboMult = 0;
    comboPanel.classList.remove('visible');
    trickFeed.innerHTML = '';
  }
}

const particles = [];
const particleGeo = new THREE.DodecahedronGeometry(0.18, 0);
const splinterGeo = new THREE.BoxGeometry(0.38, 0.08, 0.12);
// Мелкие полупрозрачные белые капли воды (opacity: 0.55, размер 0.06) — вылетают веером только при прыжке в воду
const waterDropGeo = new THREE.SphereGeometry(0.06, 6, 5);
const waterDropMat = makeLightMat({
  color: 0xffffff,
  roughness: 0.12,
  metalness: 0.04,
  transparent: true,
  opacity: 0.55,
  depthWrite: false,
});

// Пул тонких полупрозрачных белых пенных колец на поверхности воды (0 лишних аллокаций -> стабильные 60 FPS)
const foamRingGeo = new THREE.RingGeometry(0.32, 0.44, 24);
foamRingGeo.rotateX(-Math.PI / 2);
const FOAM_RING_POOL_SIZE = 16;
const foamRings = [];
let foamRingCursor = 0;

function initFoamRingPool() {
  if (foamRings.length > 0) return;
  for (let i = 0; i < FOAM_RING_POOL_SIZE; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(foamRingGeo, mat);
    mesh.visible = false;
    mesh.renderOrder = 3;
    scene.add(mesh);
    foamRings.push({
      mesh,
      mat,
      active: false,
      life: 0,
      maxLife: 1.0,
      startScale: 0.6,
      endScale: 2.6,
      startOpacity: 0.52,
    });
  }
}

function spawnWaterFoamRing(x, z, startScale = 0.65, endScale = 2.6, life = 1.05, startOpacity = 0.52) {
  initFoamRingPool();
  const r = foamRings[foamRingCursor];
  foamRingCursor = (foamRingCursor + 1) % FOAM_RING_POOL_SIZE;
  r.active = true;
  r.life = life;
  r.maxLife = life;
  r.startScale = startScale;
  r.endScale = endScale;
  r.startOpacity = startOpacity;
  r.mesh.position.set(x, WATER_LEVEL + 0.028, z);
  r.mesh.scale.setScalar(startScale);
  r.mat.opacity = startOpacity;
  r.mesh.visible = true;
}

function updateFoamRings(dt) {
  for (let i = 0; i < foamRings.length; i++) {
    const r = foamRings[i];
    if (!r.active) continue;
    r.life -= dt;
    if (r.life <= 0) {
      r.active = false;
      r.mesh.visible = false;
      continue;
    }
    const prog = 1 - (r.life / r.maxLife);
    const ease = 1 - Math.pow(1 - prog, 2);
    const sc = r.startScale + (r.endScale - r.startScale) * ease;
    r.mesh.scale.setScalar(sc);
    r.mat.opacity = r.startOpacity * Math.max(0, 1 - prog);
  }
}

// Веер мелких полупрозрачных белых капель (вызывается только в момент всплеска при прыжке в воду)
function spawnWaterSplash(pos, count = 16, intensity = 1.0) {
  const dropCount = isMobile ? Math.max(10, Math.round(count * 0.78)) : count;
  for (let i = 0; i < dropCount; i++) {
    const m = new THREE.Mesh(waterDropGeo, waterDropMat);
    // Равномерный круговой веер с лёгким разбросом
    const ang = (i / dropCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
    const rOff = 0.14 + Math.random() * 0.32 * intensity;
    m.position.set(
      pos.x + Math.cos(ang) * rOff,
      WATER_LEVEL + 0.08,
      pos.z + Math.sin(ang) * rOff
    );
    const sc = (0.78 + Math.random() * 0.44) * Math.min(1.18, intensity);
    m.scale.set(sc * 0.85, sc * 1.15, sc * 0.85);
    scene.add(m);
    const horizSpd = (2.0 + Math.random() * 2.8) * intensity;
    const upSpd = (3.8 + Math.random() * 3.8) * intensity;
    particles.push({
      mesh: m,
      vx: Math.cos(ang) * horizSpd,
      vy: upSpd,
      vz: Math.sin(ang) * horizSpd,
      life: 0.48 + Math.random() * 0.32,
      maxLife: 0.80,
      baseScale: sc,
      isWaterDrop: true,
    });
  }
  spawnWaterFoamRing(pos.x, pos.z, 0.75, 3.8 * Math.min(1.4, intensity), 1.15, 0.58);
}

function spawnBurst(pos, colorHex, count = 10, speed = 8, scaleMul = 1, isSplinter = false) {
  const mat = makeLightMat({
    color: colorHex,
    roughness: isSplinter ? 0.8 : 0.4,
    emissive: isSplinter ? 0x000000 : colorHex,
    emissiveIntensity: isSplinter ? 0 : 0.25,
  });
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(isSplinter ? splinterGeo : particleGeo, mat);
    m.position.set(pos.x, pos.y + 0.35, pos.z);
    m.scale.setScalar((0.6 + Math.random() * 0.7) * scaleMul);
    scene.add(m);
    const a = Math.random() * Math.PI * 2;
    const spd = (0.35 + Math.random() * 0.65) * speed;
    particles.push({
      mesh: m,
      vx: Math.cos(a) * spd,
      vy: 2.5 + Math.random() * speed * 0.85,
      vz: Math.sin(a) * spd,
      life: 0.45 + Math.random() * 0.42,
      maxLife: 0.87,
      baseScale: m.scale.x,
    });
  }
}

const shockwaves = [];
function spawnExplosionFlash(pos) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(1, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0xff8a24, transparent: true, opacity: 0.82 })
  );
  m.position.set(pos.x, pos.y + 0.4, pos.z);
  scene.add(m);
  shockwaves.push({ mesh: m, life: 0.34, maxLife: 0.34 });
}

// ----------------------------------------------------------------------------
// ----------------------------------------------------------------------------
// РЕЛЬЕФ ДОЛИНЫ И ЛЕСА: getTerrainHeight(x, z)
// В деревне, на дорогах и в биомах — идеально ровно (y = 0),
// а в долине и лесу — плавные холмы высотой 4–12 метров.
// ----------------------------------------------------------------------------
const TERRAIN_SIZE = WORLD_SIZE + 40; // 540x540 (покрывает всю долину и стыкуется с горами)
const TERRAIN_SEGMENTS = 128;         // Сетка 128x128 сегментов (общая для рендера и CANNON.Heightfield)
const LAKE_CENTER_X = 0;
const LAKE_CENTER_Z = 156;
const LAKE_RADIUS = 32;
const WATER_LEVEL = 0.16;

function terrainSmoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function getTerrainHeight(x, z) {
  // Чаша озера на Юге: у берега r = 32 -> 0 м, к центру r <= 20 -> -1.65 м (глубина > 0.7 м для плавания!)
  const distLake = Math.hypot(x - LAKE_CENTER_X, z - LAKE_CENTER_Z);
  if (distLake < LAKE_RADIUS) {
    const depthT = terrainSmoothstep(LAKE_RADIUS, 20.0, distLake);
    return -1.65 * depthT;
  }

  let flatMask = 1.0;

  // 1. Магистральные дороги (крест 400м): ровное полотно + мягкие обочины
  const ax = Math.abs(x);
  const az = Math.abs(z);
  if (az < 205) {
    const mRoadX = terrainSmoothstep(12.0, 28.0, ax);
    if (mRoadX < flatMask) flatMask = mRoadX;
  }
  if (ax < 205) {
    const mRoadZ = terrainSmoothstep(12.0, 28.0, az);
    if (mRoadZ < flatMask) flatMask = mRoadZ;
  }

  // 2. Ровные площадки под деревней, домами, фермой, стройкой, озером и скейт-парком (y = 0)
  const flatHubs = [
    [0,    0,    60, 84], // Центральная деревня и все дома
    [0,   -140,  46, 68], // Большая ферма
    [140,  0,    48, 70], // Стройплощадка
    [0,    146,  52, 74], // Озеро и пляж
    [-140, 0,    48, 70], // Скейт-парк и лесные дома
  ];
  for (let i = 0; i < flatHubs.length; i++) {
    const h = flatHubs[i];
    const dist = Math.hypot(x - h[0], z - h[1]);
    if (dist < h[3]) {
      const m = terrainSmoothstep(h[2], h[3], dist);
      if (m < flatMask) flatMask = m;
      if (flatMask <= 0.0001) return 0;
    }
  }

  // 3. Многослойные плавные холмы в долине и лесу высотой ~4–12 метров
  const n1 = Math.sin(x * 0.022 + 0.7) * Math.cos(z * 0.020 - 0.4);
  const n2 = Math.sin(x * 0.036 + z * 0.028 + 1.5) * 0.55;
  const n3 = Math.cos(x * 0.017 - z * 0.031 + 2.3) * 0.45;
  const n4 = Math.sin(x * 0.062 - z * 0.054) * 0.22;

  const combined = (n1 + n2 + n3 + n4 + 2.15) / 4.30;
  const clamped = Math.max(0.0, Math.min(1.0, combined));
  const hillHeight = 3.8 + Math.pow(clamped, 1.12) * 8.4; // ~4–12 м

  return hillHeight * flatMask;
}

function getGroundHeight(x, z) {
  return getTerrainHeight(x, z);
}

// Минимальная высота рельефа под опорным пятном радиуса r — чтобы крупные объекты на склонах не висели краем в воздухе
function getMinTerrainHeightInRadius(x, z, r = 0.5) {
  let minH = getTerrainHeight(x, z);
  if (r <= 0.05) return minH;
  const h1 = getTerrainHeight(x + r, z);
  const h2 = getTerrainHeight(x - r, z);
  const h3 = getTerrainHeight(x, z + r);
  const h4 = getTerrainHeight(x, z - r);
  if (h1 < minH) minH = h1;
  if (h2 < minH) minH = h2;
  if (h3 < minH) minH = h3;
  if (h4 < minH) minH = h4;
  return minH;
}

// 1. ОТКРЫТЫЙ МИР 500x500: 5 ТЕМАТИЧЕСКИХ БИОМОВ + ПУЛ КОЛЛАЙДЕРОВ ДЕРЕВЬЕВ
// ----------------------------------------------------------------------------
const trampolines = [];
const windTunnelFans = [];
const cafeTableAnchors = []; // Точки столов летнего кафе для спавна солонок и перечниц
const coveredCarColliders = []; // Единый реестр Box3/OBB коллайдеров (машины под тентом, стены, контейнеры, башни, опоры)

function removeStaticOBBCollider(entry) {
  if (!entry) return;
  const idx = coveredCarColliders.indexOf(entry);
  if (idx >= 0) coveredCarColliders.splice(idx, 1);
}

// Создаёт статический CANNON.Body (mass: 0) по мировому THREE.Box3 любого меша/стены/опоры
// и регистрирует его в OBB-коллайдерах, чтобы хряк гарантированно упирался и не проходил сквозь стены/объекты
function addStaticBoxColliderFromMesh(mesh, { registerOBB = true, topTrim = 0, minHalf = 0.14 } = {}) {
  if (!mesh) return null;
  mesh.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(mesh);
  if (box.isEmpty()) return null;
  if (topTrim > 0) box.max.y = Math.max(box.min.y + 0.12, box.max.y - topTrim);

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const hx = Math.max(minHalf, size.x * 0.5);
  const hy = Math.max(0.08, size.y * 0.5);
  const hz = Math.max(minHalf, size.z * 0.5);

  const body = new CANNON.Body({
    mass: 0,
    type: CANNON.Body.STATIC,
    material: matWorld,
    position: new CANNON.Vec3(center.x, center.y, center.z),
  });
  body.addShape(new CANNON.Box(new CANNON.Vec3(hx, hy, hz)));
  body.collisionResponse = true;
  body.updateBoundingRadius();
  body.updateAABB();
  world.addBody(body);

  let obb = null;
  if (registerOBB) {
    obb = {
      cx: center.x,
      cz: center.z,
      minY: center.y - hy,
      maxY: center.y + hy,
      hx,
      hz,
      cosY: 1,
      sinY: 0,
    };
    coveredCarColliders.push(obb);
  }
  return { body, obb };
}

function resolveCoveredCarCollisions(body, radius, allowRoofStand = true) {
  let roofSupportY = null;
  if (coveredCarColliders.length === 0) return roofSupportY;
  const p = body.position;
  const rHoriz = radius + 0.10;

  for (let i = 0; i < coveredCarColliders.length; i++) {
    const car = coveredCarColliders[i];
    const dx = p.x - car.cx;
    const dz = p.z - car.cz;
    // Переход в локальные координаты повёрнутого объекта (-yaw)
    const lx = dx * car.cosY - dz * car.sinY;
    const lz = dx * car.sinY + dz * car.cosY;

    const limX = car.hx + rHoriz;
    const limZ = car.hz + rHoriz;
    if (Math.abs(lx) >= limX || Math.abs(lz) >= limZ) continue;

    const footY = p.y - radius;
    if (p.y + radius <= car.minY || footY > car.maxY + 0.08) continue;

    // Если хряк запрыгнул сверху (на крышу тента/контейнера/башни/стены) — твёрдо ставим его на поверхность!
    if (allowRoofStand && footY >= car.maxY - 0.42 && body.velocity.y <= 1.2 &&
        Math.abs(lx) <= car.hx + radius * 0.65 && Math.abs(lz) <= car.hz + radius * 0.65) {
      p.y = car.maxY + radius;
      if (body.velocity.y < 0) body.velocity.y = 0;
      if (roofSupportY === null || car.maxY > roofSupportY) roofSupportY = car.maxY;
      continue;
    }

    // Боковое/фронтальное столкновение — жёстко выталкиваем наружу и гасим скорость вглубь объекта
    const penX = limX - Math.abs(lx);
    const penZ = limZ - Math.abs(lz);
    let newLx = lx;
    let newLz = lz;
    let nLocX = 0;
    let nLocZ = 0;
    if (penX < penZ) {
      nLocX = lx >= 0 ? 1 : -1;
      newLx = nLocX * limX;
    } else {
      nLocZ = lz >= 0 ? 1 : -1;
      newLz = nLocZ * limZ;
    }

    // Возврат в мировые координаты (+yaw)
    p.x = car.cx + newLx * car.cosY + newLz * car.sinY;
    p.z = car.cz - newLx * car.sinY + newLz * car.cosY;

    const nWorldX = nLocX * car.cosY + nLocZ * car.sinY;
    const nWorldZ = -nLocX * car.sinY + nLocZ * car.cosY;
    const vn = body.velocity.x * nWorldX + body.velocity.z * nWorldZ;
    if (vn < 0) {
      body.velocity.x -= nWorldX * vn;
      body.velocity.z -= nWorldZ * vn;
    }
  }
  return roofSupportY;
}
let slideZone = null;
const noTreeZones = []; // { x, z, r, isBuilding?: boolean }
const buildingFootprints = []; // Точные ориентированные прямоугольники домов, крылец, ангаров и построек
const yardTreeCenters = []; // Координаты дворов домов для посадки 2–3 деревьев у каждого дома
const roadBoulderClusters = []; // Координаты валунов для густой травы и цветов вокруг них
const treePositions = []; // Координаты всех деревьев (до 260)
const trunkColliderTargets = []; // Ближайшие к дорогам и дворам 92 дерева со статическими коллайдерами стволов
let windmillBlades = null;
let windmillHubWorld = new THREE.Vector3(16, 13.5, -152);
let lakeMesh = null;
let waterSplashCooldown = 0;
let foamRingTimer = 0;
let wasInLakeWater = false;
let isSwimming = false;
let swimJumpGrace = 0;
let cachedPigWorldHeight = 1.55;
let pigHeightMeasured = false;

// Умный генератор позиций: проверяет дистанцию до асфальта дорог, площади, скейт-парка,
// стройплощадки, воды озера и внутрь домов/построек
function isPositionFree(x, z, minRoadDist = 6.2, minBuildingDist = 3.5) {
  if (Math.abs(x) > HALF_WORLD - 5.5 || Math.abs(z) > HALF_WORLD - 5.5) return false;

  // 1. Асфальт главных дорог (крест 390 м шириной 9.2 м -> полуширина полотна 4.6 м)
  const roadHalf = 4.6 + Math.max(0, minRoadDist);
  if (Math.abs(x) < roadHalf && Math.abs(z) < 200) return false;
  if (Math.abs(z) < roadHalf && Math.abs(x) < 200) return false;

  // 2. Деревенская площадь (центр 0, 0, радиус 20.5 м)
  if (Math.hypot(x, z) < 20.5 + minBuildingDist * 0.5) return false;

  // 3. Скейт-парк (-140, 0, площадка 62x56 м)
  if (Math.abs(x - (-140)) < (31.0 + minBuildingDist * 0.4) && Math.abs(z) < (28.0 + minBuildingDist * 0.4)) {
    return false;
  }

  // 4. Стройплощадка (140, 0, бетонная площадка 66x66 м)
  if (Math.abs(x - 140) < (33.0 + minBuildingDist * 0.4) && Math.abs(z) < (33.0 + minBuildingDist * 0.4)) {
    return false;
  }

  // 5. Вода озера (LAKE_CENTER_X = 0, LAKE_CENTER_Z = 156, LAKE_RADIUS = 32)
  if (Math.hypot(x - LAKE_CENTER_X, z - LAKE_CENTER_Z) < (LAKE_RADIUS + 1.4)) return false;

  // 6. Точные ориентированные прямоугольники домов, крылец, амбаров и ангаров
  for (let i = 0; i < buildingFootprints.length; i++) {
    const b = buildingFootprints[i];
    const dx = x - b.cx;
    const dz = z - b.cz;
    const lx = dx * b.cosY - dz * b.sinY;
    const lz = dx * b.sinY + dz * b.cosY;
    if (Math.abs(lx) < (b.hx + minBuildingDist) && Math.abs(lz) < (b.hz + minBuildingDist)) {
      return false;
    }
  }

  // 7. Прочие зарезервированные зоны (батуты, трамплины, вышка, кафе, лабиринт из сена, припаркованные машины)
  for (let i = 0; i < noTreeZones.length; i++) {
    const nz = noTreeZones[i];
    const extra = nz.isBuilding ? minBuildingDist : Math.min(2.2, minBuildingDist * 0.45);
    if (Math.hypot(x - nz.x, z - nz.z) < (nz.r + extra)) return false;
  }

  return true;
}

// Статические цилиндрические коллайдеры стволов (80–100 ближайших к дорогам и дворам деревьев, CANNON.Body mass: 0)
const staticTreeTrunkBodies = [];
function rebuildStaticTreeTrunkColliders() {
  for (let i = 0; i < staticTreeTrunkBodies.length; i++) {
    world.removeBody(staticTreeTrunkBodies[i]);
  }
  staticTreeTrunkBodies.length = 0;

  const limit = Math.min(trunkColliderTargets.length, isMobile ? 84 : 96);
  for (let i = 0; i < limit; i++) {
    const tp = trunkColliderTargets[i];
    const gy = getTerrainHeight(tp.x, tp.z);
    const rScale = tp.rScale || 1.0;
    const b = new CANNON.Body({
      mass: 0,
      type: CANNON.Body.STATIC,
      material: matWorld,
      position: new CANNON.Vec3(tp.x, gy + 2.3, tp.z),
    });
    b.addShape(new CANNON.Cylinder(0.42 * rScale, 0.54 * rScale, 4.6, 7));
    b.updateBoundingRadius();
    b.updateAABB();
    world.addBody(b);
    staticTreeTrunkBodies.push(b);
  }
}

function updateTreeColliderPool() {
  // Статические коллайдеры стволов для 80–96 ближайших к дорогам и дворам деревьев уже добавлены в world
}

// ----------------------------------------------------------------------------
// КЭШИРУЮЩИЙ ЗАГРУЗЧИК 3D-МОДЕЛЕЙ ОКРУЖЕНИЯ KENNEY (./models/*.glb)
// ----------------------------------------------------------------------------
const MODEL_DIR = './models/';
const KENNEY_BUILDINGS = [
  'building-a.glb', 'building-b.glb', 'building-d.glb', 'building-h.glb',
  'building-k.glb', 'building-o.glb', 'building-q.glb', 'building-t.glb',
];
const envGltfLoader = new GLTFLoader();
const envModelCache = new Map(); // filename -> Promise<THREE.Object3D | null>

function loadModel(filename) {
  if (!envModelCache.has(filename)) {
    const promise = new Promise((resolve) => {
      envGltfLoader.load(
        `${MODEL_DIR}${filename}`,
        (gltf) => {
          const root = gltf.scene || (gltf.scenes && gltf.scenes[0]);
          if (!root) {
            resolve(null);
            return;
          }
          const isMajorBuilding = /building-|water-tower|windmill/i.test(filename);
          root.traverse((obj) => {
            if (obj.isMesh) {
              obj.castShadow = isMajorBuilding;
              obj.receiveShadow = true;
              if (Array.isArray(obj.material)) {
                obj.material = obj.material.map((m) => {
                  if (!m) return m;
                  if (m.map) setSRGBTex(m.map);
                  return isMobile ? convertToMobileLambert(m) : m;
                });
              } else if (obj.material) {
                if (obj.material.map) setSRGBTex(obj.material.map);
                if (isMobile) obj.material = convertToMobileLambert(obj.material);
              }
            }
          });
          resolve(root);
        },
        undefined,
        (err) => {
          console.warn(`Не удалось загрузить ${MODEL_DIR}${filename}, оставлен процедурный fallback:`, err);
          checkLocalGlbProtocolHint();
          resolve(null);
        }
      );
    });
    envModelCache.set(filename, promise);
  }
  return envModelCache.get(filename).then((template) => (template ? template.clone(true) : null));
}

// Хранилище привязок крыш для актуализации высоты золотых желудей после загрузки .glb
const roofHeightHooks = new Map(); // acornIdx -> (roofY) => void

/**
 * Ставит 3D-модель из ./models/<filename> с автоматическим расчётом Box3, масштабированием,
 * постановкой на y = yBase, тенями и точным CANNON.Box-коллайдером под реальные габариты.
 * Пока .glb грузится (или если он недоступен), отображается мягкий процедурный fallback.
 */
const placedKenneyCoords = [];

function placeKenneyModel({
  filename,
  x,
  z,
  yBase = 0,
  yaw = 0,
  targetSize = 11.0,
  scaleMode = 'maxHoriz', // 'maxHoriz' | 'height'
  pbrStyle = null,        // 'brick-house' | 'concrete-house' | 'windmill' | 'water-tower' | 'container'
  pbrTint = 0xffffff,
  fallbackBuilder,
  onLoaded = null,
}) {
  // Защита от двойного спавна постройки в одних и тех же координатах (исключает наложение стен и Z-fighting)
  for (const prev of placedKenneyCoords) {
    if (Math.hypot(prev.x - x, prev.z - z) < 1.5 && Math.abs(prev.yBase - yBase) < 1.0) {
      console.warn(`Пропущен дубликат постройки ${filename} в (${x}, ${z})`);
      return;
    }
  }
  placedKenneyCoords.push({ filename, x, z, yBase });

  const fallback = fallbackBuilder ? fallbackBuilder() : null;

  loadModel(filename).then((model) => {
    if (!model) return; // Мягкий fallback остаётся на месте

    const worldYBase = yBase + getTerrainHeight(x, z);
    const holder = new THREE.Group();
    holder.position.set(x, worldYBase, z);
    holder.rotation.y = yaw;

    const inner = new THREE.Group();
    inner.add(model);
    holder.add(inner);

    model.updateMatrixWorld(true);
    const rawBox = new THREE.Box3().setFromObject(model);
    const rawSize = new THREE.Vector3();
    rawBox.getSize(rawSize);

    const denom = scaleMode === 'height'
      ? Math.max(0.01, rawSize.y)
      : Math.max(0.01, rawSize.x, rawSize.z);
    const s = targetSize / denom;
    model.scale.multiplyScalar(s);

    inner.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(inner);
    const center = new THREE.Vector3();
    const finalSize = new THREE.Vector3();
    scaledBox.getCenter(center);
    scaledBox.getSize(finalSize);

    // Центрируем по X и Z, ставим основание строго на y = 0 в локальных координатах holder
    model.position.x -= center.x;
    model.position.z -= center.z;
    model.position.y -= scaledBox.min.y;
    inner.updateMatrixWorld(true);

    // Заменяем мультяшные материалы Kenney на реалистичные PBR-текстуры с корректными мировыми UV
    if (pbrStyle) {
      applyPBRToKenneyModel(inner, finalSize, pbrStyle, pbrTint);
    }

    const isMajorStructure = /building-|water-tower|windmill/i.test(filename);
    model.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = isMajorStructure && !obj.userData.noShadowCast;
        obj.receiveShadow = true;
      }
    });

    // Удаляем процедурный fallback (визуал + физику + OBB)
    if (fallback) {
      if (fallback.mesh) scene.remove(fallback.mesh);
      if (fallback.body) world.removeBody(fallback.body);
      if (fallback.obb) removeStaticOBBCollider(fallback.obb);
    }

    scene.add(holder);

    // Точный статический физический коллайдер CANNON.Box + OBB под реальные размеры .glb
    const hx = Math.max(0.45, finalSize.x / 2);
    const hy = Math.max(0.45, finalSize.y / 2);
    const hz = Math.max(0.45, finalSize.z / 2);
    const body = new CANNON.Body({
      mass: 0,
      type: CANNON.Body.STATIC,
      material: matWorld,
      position: new CANNON.Vec3(x, worldYBase + hy, z),
    });
    body.quaternion.setFromEuler(0, yaw, 0);
    body.addShape(new CANNON.Box(new CANNON.Vec3(hx, hy, hz)));
    body.collisionResponse = true;
    body.updateBoundingRadius();
    body.updateAABB();
    world.addBody(body);

    coveredCarColliders.push({
      cx: x,
      cz: z,
      minY: worldYBase,
      maxY: worldYBase + finalSize.y,
      hx,
      hz,
      cosY: Math.cos(yaw),
      sinY: Math.sin(yaw),
    });

    if (onLoaded) onLoaded(holder, finalSize, body);
  });
}

// ----------------------------------------------------------------------------
// КЭШИРУЮЩИЙ ЗАГРУЗЧИК РЕАЛИСТИЧНЫХ PBR-МАТЕРИАЛОВ (./textures/*.jpg)
// ----------------------------------------------------------------------------
const TEXTURE_DIR = './textures/';
const pbrTextureLoader = new THREE.TextureLoader();
const pbrBaseTexCache = new Map();  // url -> Promise<THREE.Texture | null>
const pbrMaterialCache = new Map(); // cacheKey -> THREE.MeshStandardMaterial

function loadCachedRawTexture(url) {
  if (!pbrBaseTexCache.has(url)) {
    const promise = new Promise((resolve) => {
      pbrTextureLoader.load(
        url,
        (tex) => resolve(tex),
        undefined,
        (err) => {
          console.warn(`PBR-текстура не загружена (${url}), оставлен процедурный fallback:`, err);
          resolve(null);
        }
      );
    });
    pbrBaseTexCache.set(url, promise);
  }
  return pbrBaseTexCache.get(url);
}

function configurePBRTexture(baseTex, repeatX, repeatY, isColor) {
  if (!baseTex || !baseTex.image) return null;
  const tex = new THREE.Texture(baseTex.image);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(isMobile ? 4 : 8, renderer.capabilities.getMaxAnisotropy() || 1);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  if (isColor) setSRGBTex(tex);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Загружает и кэширует PBR-материал из ./textures/<prefix>_{Color,NormalGL,Roughness}.jpg
 * с анизотропией и RepeatWrapping; до загрузки (или при ошибке) работает мягкий процедурный fallback.
 */
function loadPBRMaterial(prefix, repeatX, repeatY, options = {}) {
  const {
    fallbackMap = null,
    fallbackRoughness = 0.90,
    roughness = 0.92,
    metalness = 0.0,
    envMapIntensity = 1.0,
    polygonOffset = false,
    polygonOffsetFactor = 0,
    polygonOffsetUnits = 0,
    useNormal = false,
    useRoughness = false,
    useMetalness = false,
    normalScale = 0.5,
    color = 0xffffff,
    side = THREE.FrontSide,
  } = options;

  const key = `${prefix}|${repeatX}x${repeatY}|${roughness}|${metalness}|${envMapIntensity}|${polygonOffset}:${polygonOffsetFactor}:${polygonOffsetUnits}|${useNormal}|${useRoughness}|${useMetalness}|${normalScale}|${color}|${side}`;
  if (pbrMaterialCache.has(key)) return pbrMaterialCache.get(key);

  const mat = isMobile
    ? new THREE.MeshLambertMaterial({
        color,
        map: fallbackMap || null,
        polygonOffset,
        polygonOffsetFactor,
        polygonOffsetUnits,
        side,
      })
    : new THREE.MeshStandardMaterial({
        color,
        map: fallbackMap || null,
        roughness: fallbackRoughness,
        metalness: useMetalness ? Math.max(0.5, metalness) : metalness,
        envMapIntensity,
        polygonOffset,
        polygonOffsetFactor,
        polygonOffsetUnits,
        side,
      });
  pbrMaterialCache.set(key, mat);

  const colorUrl = `${TEXTURE_DIR}${prefix}_Color.jpg`;
  const normalUrl = `${TEXTURE_DIR}${prefix}_NormalGL.jpg`;
  const roughUrl = `${TEXTURE_DIR}${prefix}_Roughness.jpg`;
  const metalUrl = `${TEXTURE_DIR}${prefix}_Metalness.jpg`;

  // На мобильных подключаем только диффузную карту Color (без normalMap, roughnessMap и metalnessMap)
  Promise.all([
    loadCachedRawTexture(colorUrl),
    (!isMobile && useNormal) ? loadCachedRawTexture(normalUrl) : Promise.resolve(null),
    (!isMobile && useRoughness) ? loadCachedRawTexture(roughUrl) : Promise.resolve(null),
    (!isMobile && useMetalness) ? loadCachedRawTexture(metalUrl) : Promise.resolve(null),
  ]).then(([rawColor, rawNormal, rawRough, rawMetal]) => {
    let changed = false;
    if (rawColor) {
      const cTex = configurePBRTexture(rawColor, repeatX, repeatY, true);
      if (cTex) {
        mat.map = cTex;
        if ('roughness' in mat) mat.roughness = roughness;
        changed = true;
      }
    }
    if (!isMobile && rawNormal) {
      const nTex = configurePBRTexture(rawNormal, repeatX, repeatY, false);
      if (nTex) {
        mat.normalMap = nTex;
        mat.normalScale = new THREE.Vector2(normalScale, normalScale);
        changed = true;
      }
    }
    if (!isMobile && rawRough) {
      const rTex = configurePBRTexture(rawRough, repeatX, repeatY, false);
      if (rTex) {
        mat.roughnessMap = rTex;
        changed = true;
      }
    }
    if (!isMobile && rawMetal) {
      const mTex = configurePBRTexture(rawMetal, repeatX, repeatY, false);
      if (mTex) {
        mat.metalnessMap = mTex;
        mat.metalness = metalness > 0 ? metalness : 1.0;
        changed = true;
      }
    }
    if (changed) mat.needsUpdate = true;
  });

  return mat;
}

/**
 * Загружает и кэширует материал с одиночной диффузной текстурой ./textures/<filename>
 * (без тёмных aoMap/metalnessMap; на мобильных автоматически используется MeshLambertMaterial).
 */
function loadDiffuseMaterial(filename, repeatX = 1, repeatY = 1, options = {}) {
  const {
    fallbackMap = null,
    polygonOffset = false,
    polygonOffsetFactor = 0,
    polygonOffsetUnits = 0,
    color = 0xffffff,
    side = THREE.FrontSide,
  } = options;

  const key = `diff_lambert|${filename}|${repeatX}x${repeatY}|${polygonOffset}:${polygonOffsetFactor}:${polygonOffsetUnits}|${color}|${side}`;
  if (pbrMaterialCache.has(key)) return pbrMaterialCache.get(key);

  const mat = new THREE.MeshLambertMaterial({
    color,
    map: fallbackMap || null,
    polygonOffset,
    polygonOffsetFactor,
    polygonOffsetUnits,
    side,
  });
  pbrMaterialCache.set(key, mat);

  loadCachedRawTexture(`${TEXTURE_DIR}${filename}`).then((rawColor) => {
    if (!rawColor) return;
    const cTex = configurePBRTexture(rawColor, repeatX, repeatY, true);
    if (cTex) {
      cTex.colorSpace = THREE.SRGBColorSpace;
      cTex.wrapS = THREE.RepeatWrapping;
      cTex.wrapT = THREE.RepeatWrapping;
      mat.map = cTex;
      mat.needsUpdate = true;
    }
  });

  return mat;
}

// Набор реалистичных кэшированных PBR-материалов для домов, крыш, заборов, башни, мельницы, силосов и контейнеров
let worldPBRCache = null;
function getWorldPBRMaterials() {
  if (worldPBRCache) return worldPBRCache;
  worldPBRCache = {
    // Тёплый красный кирпич стен домов (Bricks085): сочный, светлый, DoubleSide
    bricks: loadPBRMaterial('Bricks085_1K-JPG', 2.2, 2.2, {
      fallbackMap: texPlaza,
      fallbackRoughness: 0.74,
      roughness: 0.74,
      metalness: 0.04,
      envMapIntensity: 1.4,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
      color: 0xf4a084,
      side: THREE.DoubleSide,
      useNormal: true,
      useRoughness: true,
      normalScale: 0.72,
    }),
    // Спокойная приглушённая штукатурка фасадов домов GoatVille (./textures/plastered_wall_02_diff_1k.jpg)
    plasterLight: loadDiffuseMaterial('plastered_wall_02_diff_1k.jpg', 2.2, 1.5, {
      fallbackMap: texPlaza,
      color: 0xede3d2,
      side: THREE.DoubleSide,
    }),
    plasterCream: loadDiffuseMaterial('plastered_wall_02_diff_1k.jpg', 2.2, 1.5, {
      fallbackMap: texPlaza,
      color: 0xede3d2,
      side: THREE.DoubleSide,
    }),
    plasterGreyBlue: loadDiffuseMaterial('plastered_wall_02_diff_1k.jpg', 2.2, 1.5, {
      fallbackMap: texPlaza,
      color: 0xcad6df,
      side: THREE.DoubleSide,
    }),
    plasterSand: loadDiffuseMaterial('plastered_wall_02_diff_1k.jpg', 2.2, 1.5, {
      fallbackMap: texPlaza,
      color: 0xe2d2b8,
      side: THREE.DoubleSide,
    }),
    // Светлый бетон для цоколей домов, крылец, тротуаров, рамп и скейт-парка (./textures/concrete_wall_008_diff_1k.jpg)
    concretePlinth: loadDiffuseMaterial('concrete_wall_008_diff_1k.jpg', 2.8, 0.7, {
      fallbackMap: texConcrete,
      color: 0xdce0e4,
    }),
    // Волнистый металл для силосных башен и ангаров (./textures/corrugated_iron_03_diff_1k.jpg, 0xdce3ea)
    siloWall: loadDiffuseMaterial('corrugated_iron_03_diff_1k.jpg', 3.0, 2.2, {
      fallbackMap: texConcrete,
      color: 0xdce3ea,
      side: THREE.DoubleSide,
    }),
    // Потёртый волнистый металл для крыш сараев, гаражей и навесов (./textures/worn_corrugated_iron_diff_1k.jpg, 0xb8a898)
    shedRoofIron: loadDiffuseMaterial('worn_corrugated_iron_diff_1k.jpg', 2.8, 2.2, {
      fallbackMap: texConcrete,
      color: 0xb8a898,
      side: THREE.DoubleSide,
    }),
    // Листовой металл для бортов рамп, контейнеров, каркасов и водостоков (./textures/metal_plate_diff_1k.jpg, 0xb8c2cc)
    metalPlate: loadDiffuseMaterial('metal_plate_diff_1k.jpg', 2.4, 1.6, {
      fallbackMap: texConcrete,
      color: 0xb8c2cc,
      side: THREE.DoubleSide,
    }),
    // Глубокое тёмное стекло объёмных окон GoatVille (color: 0x243442)
    goatWindowGlass: new THREE.MeshLambertMaterial({
      color: 0x243442,
      emissive: new THREE.Color(0x0f1a24),
      emissiveIntensity: 0.35,
    }),
    // Яркая красная конусная крыша силоса/башни (color: 0xc83e3b)
    siloRoof: new THREE.MeshLambertMaterial({
      color: 0xc83e3b,
      side: THREE.DoubleSide,
    }),
    // Светлое тёплое дерево для стен домов (Planks039, DoubleSide)
    woodLight: loadPBRMaterial('Planks039_1K-JPG', 2.0, 2.0, {
      fallbackMap: texCrate,
      fallbackRoughness: 0.80,
      roughness: 0.82,
      metalness: 0.03,
      envMapIntensity: 1.35,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
      color: 0xffdfad,
      side: THREE.DoubleSide,
      useNormal: true,
      useRoughness: true,
      normalScale: 0.62,
    }),
    // Бетонные стены/цоколи (Concrete042C, DoubleSide)
    concrete: loadPBRMaterial('Concrete042C_1K-JPG', 1.6, 1.6, {
      fallbackMap: texConcrete,
      fallbackRoughness: 0.75,
      roughness: 0.75,
      metalness: 0.05,
      envMapIntensity: 1.4,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
      color: 0xf0ece4,
      side: THREE.DoubleSide,
      useNormal: true,
      useRoughness: true,
      normalScale: 0.62,
    }),
    // Водонапорная башня (Concrete042C, DoubleSide)
    concreteTower: loadPBRMaterial('Concrete042C_1K-JPG', 2, 3, {
      fallbackMap: texConcrete,
      fallbackRoughness: 0.75,
      roughness: 0.75,
      metalness: 0.05,
      envMapIntensity: 1.45,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
      color: 0xffffff,
      side: THREE.DoubleSide,
      useNormal: true,
      useRoughness: true,
      normalScale: 0.62,
    }),
    // Насыщенная терракотово-красная черепица для крыш (RoofingTiles001, DoubleSide)
    roofTerracotta: loadPBRMaterial('RoofingTiles001_1K-JPG', 2.4, 2.4, {
      fallbackMap: texPlaza,
      fallbackRoughness: 0.78,
      roughness: 0.78,
      metalness: 0.05,
      envMapIntensity: 1.35,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
      color: 0xe04b34,
      side: THREE.DoubleSide,
      useNormal: true,
      useRoughness: true,
      normalScale: 0.72,
    }),
    // Насыщенная синяя черепица для крыш (RoofingTiles001, DoubleSide)
    roofBlue: loadPBRMaterial('RoofingTiles001_1K-JPG', 2.4, 2.4, {
      fallbackMap: texPlaza,
      fallbackRoughness: 0.78,
      roughness: 0.78,
      metalness: 0.06,
      envMapIntensity: 1.35,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
      color: 0x3276e3,
      side: THREE.DoubleSide,
      useNormal: true,
      useRoughness: true,
      normalScale: 0.72,
    }),
    // Основная черепица (терракотово-красная по умолчанию)
    roofTiles: loadPBRMaterial('RoofingTiles001_1K-JPG', 2.4, 2.4, {
      fallbackMap: texPlaza,
      fallbackRoughness: 0.78,
      roughness: 0.78,
      metalness: 0.05,
      envMapIntensity: 1.35,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
      color: 0xe04b34,
      side: THREE.DoubleSide,
      useNormal: true,
      useRoughness: true,
      normalScale: 0.72,
    }),
    // Деревянные доски (Planks039) для мельницы и деревянных вставок на домах (DoubleSide)
    planksWindmill: loadPBRMaterial('Planks039_1K-JPG', 2, 2, {
      fallbackMap: texCrate,
      fallbackRoughness: 0.84,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
      color: 0xffe2b8,
      side: THREE.DoubleSide,
      useNormal: true,
      useRoughness: true,
      normalScale: 0.65,
    }),
    planksFenceRail: loadPBRMaterial('Planks039_1K-JPG', 2.2, 0.45, {
      fallbackMap: texCrate,
      fallbackRoughness: 0.85,
      roughness: 0.86,
      useNormal: true,
      useRoughness: true,
      normalScale: 0.62,
    }),
    planksFencePost: loadPBRMaterial('Planks039_1K-JPG', 0.45, 1.4, {
      fallbackMap: texCrate,
      fallbackRoughness: 0.85,
      roughness: 0.86,
      useNormal: true,
      useRoughness: true,
      normalScale: 0.62,
    }),
    // Яркое голубое глянцевое стекло с тёплым свечением (emissive: 0x66aaff, emissiveIntensity: 0.6)
    glassWindow: makeLightMat({
      color: 0x70d6ff,
      emissive: new THREE.Color(0x66aaff),
      emissiveIntensity: 0.6,
      roughness: 0.1,
      metalness: 0.30,
      envMapIntensity: 1.45,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    // Тёплое голубовато-золотистое жилое стекло для оживления окон на домах
    warmGlassWindow: makeLightMat({
      color: 0x9ae2ff,
      emissive: new THREE.Color(0x66aaff),
      emissiveIntensity: 0.6,
      roughness: 0.1,
      metalness: 0.25,
      envMapIntensity: 1.4,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    // Контрастные светлые оконные рамы и подоконники
    windowFrame: makeLightMat({
      color: 0xf7f1e3,
      roughness: 0.55,
      metalness: 0.05,
      envMapIntensity: 1.2,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    windowMullion: makeLightMat({
      color: 0x3b302a,
      roughness: 0.65,
      metalness: 0.08,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    metalContainer(tintHex = 0xb8c2cc) {
      return loadDiffuseMaterial('metal_plate_diff_1k.jpg', 2.4, 1.8, {
        fallbackMap: texConcrete,
        color: tintHex,
        side: THREE.DoubleSide,
      });
    },
  };
  return worldPBRCache;
}

// Гарантирует, что материал стены здания двусторонний (DoubleSide) и никогда не имеет чёрного цвета (0x000000)
function sanitizeBuildingMaterial(mat, allowDarkTrim = false) {
  if (!mat) return mat;
  mat.side = THREE.DoubleSide;
  if (mat.color) {
    const hex = mat.color.getHex();
    const lum = 0.299 * mat.color.r + 0.587 * mat.color.g + 0.114 * mat.color.b;
    if (hex === 0x000000 || (!allowDarkTrim && lum < 0.12)) {
      mat.color.setHex(mat.map ? 0xffffff : 0xd8d0c4);
    }
  }
  if ('vertexColors' in mat && mat.map && !allowDarkTrim) {
    mat.vertexColors = false;
  }
  mat.needsUpdate = true;
  return mat;
}

// Удаляет дублирующиеся и копланарные перекрывающиеся треугольники на стенах зданий (устраняет чёрное мерцание)
// и чистит устаревший атрибут tangent перед пересчётом мировых UV для normalMap
function deduplicateBuildingGeometry(mesh, rootInverseMatrix) {
  if (!mesh || !mesh.geometry || !mesh.geometry.attributes || !mesh.geometry.attributes.position) return;
  let geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  geo.deleteAttribute('tangent');
  if (!geo.attributes.normal) geo.computeVertexNormals();

  const posAttr = geo.attributes.position;
  const normAttr = geo.attributes.normal;
  const uvAttr = geo.attributes.uv;
  const colorAttr = geo.attributes.color;

  const relMat = new THREE.Matrix4().multiplyMatrices(rootInverseMatrix, mesh.matrixWorld);
  const triCount = Math.floor(posAttr.count / 3);
  const keptTris = [];
  const seenVertKeys = new Set();
  const seenPlaneCells = new Set();

  const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), p2 = new THREE.Vector3();
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), faceN = new THREE.Vector3();
  const q = (v) => Math.round(v * 250); // квант 4 мм

  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3, i1 = i0 + 1, i2 = i0 + 2;
    p0.fromBufferAttribute(posAttr, i0).applyMatrix4(relMat);
    p1.fromBufferAttribute(posAttr, i1).applyMatrix4(relMat);
    p2.fromBufferAttribute(posAttr, i2).applyMatrix4(relMat);

    // Пропускаем вырожденные треугольники нулевой площади
    e1.subVectors(p1, p0);
    e2.subVectors(p2, p0);
    faceN.crossVectors(e1, e2);
    const area2Sq = faceN.lengthSq();
    if (area2Sq < 1e-8) continue;
    faceN.normalize();

    // 1) Проверка на точный дубликат треугольника (включая обратный порядок обхода)
    const k0 = `${q(p0.x)},${q(p0.y)},${q(p0.z)}`;
    const k1 = `${q(p1.x)},${q(p1.y)},${q(p1.z)}`;
    const k2 = `${q(p2.x)},${q(p2.y)},${q(p2.z)}`;
    const triKey = [k0, k1, k2].sort().join('|');
    if (seenVertKeys.has(triKey)) continue;
    seenVertKeys.add(triKey);

    // 2) Проверка на наложенные копланарные дубликаты стен (одинаковый центр и плоскость, даже с перевёрнутой нормалью)
    const cx = Math.round(((p0.x + p1.x + p2.x) / 3) * 100);
    const cy = Math.round(((p0.y + p1.y + p2.y) / 3) * 100);
    const cz = Math.round(((p0.z + p1.z + p2.z) / 3) * 100);
    const anx = Math.round(Math.abs(faceN.x) * 10);
    const any = Math.round(Math.abs(faceN.y) * 10);
    const anz = Math.round(Math.abs(faceN.z) * 10);
    const cellKey = `${cx},${cy},${cz}|${anx},${any},${anz}`;
    if (seenPlaneCells.has(cellKey)) continue;
    seenPlaneCells.add(cellKey);

    keptTris.push(t);
  }

  if (keptTris.length > 0 && keptTris.length < triCount) {
    const outCount = keptTris.length * 3;
    const newPos = new Float32Array(outCount * 3);
    const newNorm = new Float32Array(outCount * 3);
    const newUv = uvAttr ? new Float32Array(outCount * 2) : null;
    const newCol = colorAttr ? new Float32Array(outCount * colorAttr.itemSize) : null;

    for (let k = 0; k < keptTris.length; k++) {
      const srcT = keptTris[k];
      for (let c = 0; c < 3; c++) {
        const sIdx = srcT * 3 + c;
        const dIdx = k * 3 + c;
        newPos[dIdx * 3]     = posAttr.getX(sIdx);
        newPos[dIdx * 3 + 1] = posAttr.getY(sIdx);
        newPos[dIdx * 3 + 2] = posAttr.getZ(sIdx);
        newNorm[dIdx * 3]     = normAttr.getX(sIdx);
        newNorm[dIdx * 3 + 1] = normAttr.getY(sIdx);
        newNorm[dIdx * 3 + 2] = normAttr.getZ(sIdx);
        if (newUv) {
          newUv[dIdx * 2]     = uvAttr.getX(sIdx);
          newUv[dIdx * 2 + 1] = uvAttr.getY(sIdx);
        }
        if (newCol) {
          for (let ci = 0; ci < colorAttr.itemSize; ci++) {
            newCol[dIdx * colorAttr.itemSize + ci] = colorAttr.array[sIdx * colorAttr.itemSize + ci];
          }
        }
      }
    }

    const cleanGeo = new THREE.BufferGeometry();
    cleanGeo.setAttribute('position', new THREE.BufferAttribute(newPos, 3));
    cleanGeo.setAttribute('normal', new THREE.BufferAttribute(newNorm, 3));
    if (newUv) cleanGeo.setAttribute('uv', new THREE.BufferAttribute(newUv, 2));
    if (newCol) cleanGeo.setAttribute('color', new THREE.BufferAttribute(newCol, colorAttr.itemSize));
    cleanGeo.computeBoundingBox();
    cleanGeo.computeBoundingSphere();
    mesh.geometry = cleanGeo;
  } else {
    mesh.geometry = geo;
  }
}

// Генерирует аккуратные мировые Box-Projection UV в метрах для моделей Kenney
function applyWorldBoxUVs(mesh, rootInverseMatrix, uvUnitMeters = 4.0) {
  if (!mesh || !mesh.geometry || !mesh.geometry.attributes || !mesh.geometry.attributes.position) return;
  const geo = mesh.geometry.clone();
  geo.deleteAttribute('tangent');
  mesh.geometry = geo;
  if (!geo.attributes.normal) geo.computeVertexNormals();

  const relMat = new THREE.Matrix4().multiplyMatrices(rootInverseMatrix, mesh.matrixWorld);
  const normMat = new THREE.Matrix3().getNormalMatrix(relMat);
  const posAttr = geo.attributes.position;
  const normAttr = geo.attributes.normal;
  const uvArr = new Float32Array(posAttr.count * 2);

  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const invScale = 1.0 / Math.max(0.25, uvUnitMeters);

  for (let i = 0; i < posAttr.count; i++) {
    p.fromBufferAttribute(posAttr, i).applyMatrix4(relMat);
    n.fromBufferAttribute(normAttr, i).applyMatrix3(normMat).normalize();
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);

    let u, v;
    if (ay >= ax && ay >= az) {
      u = p.x * invScale;
      v = p.z * invScale;
    } else if (ax >= az) {
      u = p.z * invScale;
      v = p.y * invScale;
    } else {
      u = p.x * invScale;
      v = p.y * invScale;
    }
    uvArr[i * 2] = u;
    uvArr[i * 2 + 1] = v;
  }

  geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  geo.attributes.uv.needsUpdate = true;
}

// Проверяет, является ли материал/меш стеклом или рамой/дверью по имени или исходному цвету
function classifyHouseMaterialByMeta(oldMat, meshName) {
  const mName = `${meshName || ''} ${(oldMat && oldMat.name) || ''}`.toLowerCase();
  if (/glass|window|pane/.test(mName)) return 'glass';
  if (/door|frame|trim|shutter|sill|porch|handle/.test(mName)) return 'native';

  if (oldMat && oldMat.color) {
    const c = oldMat.color;
    const lum = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
    // Синий/голубой исходный цвет -> стекло
    if (c.b > c.r * 1.18 && c.b > 0.28) return 'glass';
    // Тёмный (рамы, двери, козырьки) -> сохраняем родной материал
    if (lum < 0.28) return 'native';
  }
  return null;
}

// Считывает пиксели родной текстуры (colormap.png) здания в Canvas для точного распознавания окон и дверей в слитых мешах
function sampleNativeTexturePixels(tex) {
  if (!tex || !tex.image) return null;
  try {
    const img = tex.image;
    const w = img.width || img.naturalWidth;
    const h = img.height || img.naturalHeight;
    if (!w || !h) return null;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    return { data: ctx.getImageData(0, 0, w, h).data, w, h, flipY: tex.flipY !== false };
  } catch (_) {
    return null;
  }
}

// Разделяет слитый меш здания (building-*.glb) на 5 групп материалов:
// 0: основные стены (Bricks085 / светлая штукатурка / Concrete042C),
// 1: крыша (RoofingTiles001 — строго по наклону нормалей normal.y > 0.5),
// 2: глянцевое тёмно-голубое стекло (roughness: 0.1, metalness: 0.8),
// 3: родной материал рам и дверей (с сохранением оригинальных UV!),
// 4: деревянные вставки (Planks039)
function splitMergedHouseMesh(mesh, rootInverseMatrix, buildingHeight, wallMat, roofMat, glassMat, nativeMat, woodMat, hasWoodInserts) {
  deduplicateBuildingGeometry(mesh, rootInverseMatrix);
  let geo = mesh.geometry;
  if (geo.index) {
    geo = geo.toNonIndexed();
    mesh.geometry = geo;
  }
  geo.deleteAttribute('tangent');
  if (!geo.attributes.normal) geo.computeVertexNormals();

  const posAttr = geo.attributes.position;
  const normAttr = geo.attributes.normal;
  const uvAttr = geo.attributes.uv;
  const colorAttr = geo.attributes.color;
  const relMat = new THREE.Matrix4().multiplyMatrices(rootInverseMatrix, mesh.matrixWorld);
  const normMat = new THREE.Matrix3().getNormalMatrix(relMat);

  if (nativeMat && nativeMat.map) setSRGBTex(nativeMat.map);
  const texSampler = (nativeMat && nativeMat.map && uvAttr) ? sampleNativeTexturePixels(nativeMat.map) : null;

  const vCount = posAttr.count;
  const triCount = Math.floor(vCount / 3);
  const buckets = [[], [], [], [], []]; // 0:wall, 1:roof, 2:glass, 3:native(doors/frames), 4:woodInsert

  const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), p2 = new THREE.Vector3();
  const n0 = new THREE.Vector3(), n1 = new THREE.Vector3(), n2 = new THREE.Vector3();
  const invScale = 1.0 / 4.0;

  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3, i1 = i0 + 1, i2 = i0 + 2;
    p0.fromBufferAttribute(posAttr, i0).applyMatrix4(relMat);
    p1.fromBufferAttribute(posAttr, i1).applyMatrix4(relMat);
    p2.fromBufferAttribute(posAttr, i2).applyMatrix4(relMat);
    n0.fromBufferAttribute(normAttr, i0).applyMatrix3(normMat).normalize();
    n1.fromBufferAttribute(normAttr, i1).applyMatrix3(normMat).normalize();
    n2.fromBufferAttribute(normAttr, i2).applyMatrix3(normMat).normalize();

    const avgY = (p0.y + p1.y + p2.y) / 3;
    const avgNy = (n0.y + n1.y + n2.y) / 3;

    // 1. Крыши отделяем строго по наклону нормалей (normal.y > 0.5) и выше цоколя
    if (avgNy > 0.5 && avgY > 0.45) {
      buckets[1].push(t);
      continue;
    }

    // 2. Определяем родной цвет треугольника (из colormap текстуры или vertexColors) для сохранения окон и дверей
    let r = -1, g = -1, b = -1;
    if (texSampler) {
      const cu = (((uvAttr.getX(i0) + uvAttr.getX(i1) + uvAttr.getX(i2)) / 3) % 1 + 1) % 1;
      let cv = (((uvAttr.getY(i0) + uvAttr.getY(i1) + uvAttr.getY(i2)) / 3) % 1 + 1) % 1;
      if (texSampler.flipY) cv = 1 - cv;
      const px = Math.min(texSampler.w - 1, Math.floor(cu * texSampler.w));
      const py = Math.min(texSampler.h - 1, Math.floor(cv * texSampler.h));
      const idx4 = (py * texSampler.w + px) * 4;
      r = texSampler.data[idx4] / 255;
      g = texSampler.data[idx4 + 1] / 255;
      b = texSampler.data[idx4 + 2] / 255;
    } else if (colorAttr) {
      r = (colorAttr.getX(i0) + colorAttr.getX(i1) + colorAttr.getX(i2)) / 3;
      g = (colorAttr.getY(i0) + colorAttr.getY(i1) + colorAttr.getY(i2)) / 3;
      b = (colorAttr.getZ(i0) + colorAttr.getZ(i1) + colorAttr.getZ(i2)) / 3;
    }

    if (r >= 0) {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = (maxC - minC) / Math.max(0.01, maxC);

      // Стёкла окон (голубой/синий оттенок или тёмно-синее стекло на стене)
      const isBlueGlass = (b > r * 1.15 && b > 0.26 && avgY > 0.55 && Math.abs(avgNy) < 0.45);
      if (isBlueGlass) {
        buckets[2].push(t);
        continue;
      }

      // Оконные рамы, двери, козырьки и тёмные/белые наличники -> оставляем родной материал и родные UV!
      const isDarkDoorOrFrame = (lum < 0.30 && Math.abs(avgNy) < 0.45);
      const isWhiteWindowTrim = (lum > 0.84 && sat < 0.14 && avgY > 0.45 && Math.abs(avgNy) < 0.45);
      if (isDarkDoorOrFrame || isWhiteWindowTrim) {
        buckets[3].push(t);
        continue;
      }
    }

    // 3. Деревянные вставки (Planks039) на верхнем ярусе / фронтонах у комбинированных домов
    if (hasWoodInserts && avgY > buildingHeight * 0.46 && Math.abs(avgNy) <= 0.5) {
      buckets[4].push(t);
      continue;
    }

    // 4. Основные стены дома (кирпич / светлая штукатурка / бетон)
    buckets[0].push(t);
  }

  const newPos = new Float32Array(vCount * 3);
  const newNorm = new Float32Array(vCount * 3);
  const newUv = new Float32Array(vCount * 2);

  let cursor = 0;
  geo.clearGroups();
  const pTmp = new THREE.Vector3();
  const nTmp = new THREE.Vector3();

  for (let matIdx = 0; matIdx < buckets.length; matIdx++) {
    const list = buckets[matIdx];
    if (list.length === 0) continue;
    const useNativeUV = (matIdx === 2 || matIdx === 3) && uvAttr;

    for (let k = 0; k < list.length; k++) {
      const srcT = list[k];
      for (let c = 0; c < 3; c++) {
        const sIdx = srcT * 3 + c;
        const dIdx = cursor + k * 3 + c;
        const vx = posAttr.getX(sIdx);
        const vy = posAttr.getY(sIdx);
        const vz = posAttr.getZ(sIdx);
        const nx = normAttr.getX(sIdx);
        const ny = normAttr.getY(sIdx);
        const nz = normAttr.getZ(sIdx);

        newPos[dIdx * 3]     = vx;
        newPos[dIdx * 3 + 1] = vy;
        newPos[dIdx * 3 + 2] = vz;
        newNorm[dIdx * 3]     = nx;
        newNorm[dIdx * 3 + 1] = ny;
        newNorm[dIdx * 3 + 2] = nz;

        if (useNativeUV) {
          newUv[dIdx * 2]     = uvAttr.getX(sIdx);
          newUv[dIdx * 2 + 1] = uvAttr.getY(sIdx);
        } else {
          pTmp.set(vx, vy, vz).applyMatrix4(relMat);
          nTmp.set(nx, ny, nz).applyMatrix3(normMat).normalize();
          const ax = Math.abs(nTmp.x), ay = Math.abs(nTmp.y), az = Math.abs(nTmp.z);
          if (ay >= ax && ay >= az) {
            newUv[dIdx * 2]     = pTmp.x * invScale;
            newUv[dIdx * 2 + 1] = pTmp.z * invScale;
          } else if (ax >= az) {
            newUv[dIdx * 2]     = pTmp.z * invScale;
            newUv[dIdx * 2 + 1] = pTmp.y * invScale;
          } else {
            newUv[dIdx * 2]     = pTmp.x * invScale;
            newUv[dIdx * 2 + 1] = pTmp.y * invScale;
          }
        }
      }
    }

    geo.addGroup(cursor, list.length * 3, matIdx);
    cursor += list.length * 3;
  }

  geo.setAttribute('position', new THREE.BufferAttribute(newPos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(newNorm, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(newUv, 2));
  geo.deleteAttribute('tangent');
  geo.deleteAttribute('color');
  geo.attributes.position.needsUpdate = true;
  geo.attributes.normal.needsUpdate = true;
  geo.attributes.uv.needsUpdate = true;

  const safeNative = nativeMat ? sanitizeBuildingMaterial(nativeMat.clone(), true) : wallMat;
  mesh.material = [
    sanitizeBuildingMaterial(wallMat, false),
    sanitizeBuildingMaterial(roofMat, false),
    sanitizeBuildingMaterial(glassMat, false),
    safeNative,
    sanitizeBuildingMaterial(woodMat, false),
  ];
}

// Заменяет мультяшные материалы на реалистичные PBR-текстуры, сохраняя окна, рамы и двери
// Добавляет на стены домов контрастные оконные рамы со светло-голубыми/тёплыми стёклами.
// Все детали сдвинуты на 0.045 вдоль внешней нормали стены (без наложения полигонов и Z-fighting)
function addContrastingWindowsToHouse(innerRoot, finalSize, houseSeed = 0) {
  const pbr = getWorldPBRMaterials();
  const WINDOW_NORMAL_OFFSET = 0.045; // Вынос оконной рамы от стены вдоль нормали (0.03–0.05)

  innerRoot.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(innerRoot.matrixWorld).invert();
  const rootMatrix = innerRoot.matrixWorld;
  const wallMeshes = [];

  const h = Math.max(3.0, finalSize.y);
  let wallMinX = Infinity, wallMaxX = -Infinity;
  let wallMinZ = Infinity, wallMaxZ = -Infinity;
  const p = new THREE.Vector3();

  // Собираем меши стен и их контур ниже свесов крыши (14%..50% высоты здания)
  innerRoot.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes || !obj.geometry.attributes.position) return;
    wallMeshes.push(obj);
    const relMat = new THREE.Matrix4().multiplyMatrices(invRoot, obj.matrixWorld);
    const posAttr = obj.geometry.attributes.position;
    const step = Math.max(1, Math.floor(posAttr.count / 600));
    for (let i = 0; i < posAttr.count; i += step) {
      p.fromBufferAttribute(posAttr, i).applyMatrix4(relMat);
      if (p.y >= h * 0.14 && p.y <= h * 0.50) {
        if (p.x < wallMinX) wallMinX = p.x;
        if (p.x > wallMaxX) wallMaxX = p.x;
        if (p.z < wallMinZ) wallMinZ = p.z;
        if (p.z > wallMaxZ) wallMaxZ = p.z;
      }
    }
  });

  if (!Number.isFinite(wallMinX) || (wallMaxX - wallMinX) < 1.5) {
    wallMinX = -finalSize.x * 0.46;
    wallMaxX = finalSize.x * 0.46;
  }
  if (!Number.isFinite(wallMinZ) || (wallMaxZ - wallMinZ) < 1.5) {
    wallMinZ = -finalSize.z * 0.46;
    wallMaxZ = finalSize.z * 0.46;
  }

  const wallW = Math.max(3.2, wallMaxX - wallMinX);
  const wallDep = Math.max(3.2, wallMaxZ - wallMinZ);
  const wallCx = (wallMinX + wallMaxX) * 0.5;
  const wallCz = (wallMinZ + wallMaxZ) * 0.5;

  const winW = Math.min(1.50, Math.max(0.92, Math.min(wallW, wallDep) * 0.16));
  const winH = Math.min(1.45, Math.max(0.92, h * 0.19));
  const frameThick = 0.12;
  const frameDepth = 0.12;
  const paneDepth = 0.04;

  const floorsY = h >= 7.6
    ? [Math.max(1.55, h * 0.25), Math.min(h * 0.55, h * 0.25 + winH + 1.35)]
    : [Math.min(h * 0.42, Math.max(1.45, h * 0.30))];

  const winGroup = new THREE.Group();
  winGroup.name = 'house_contrasting_windows';

  // Все элементы окна начинаются от z >= 0 (не заходят внутрь стены и не пересекают друг друга в одной плоскости)
  function makeSingleWindow(warm) {
    const wg = new THREE.Group();
    const glassMat = warm ? pbr.warmGlassWindow : pbr.glassWindow;
    const frameMat = pbr.windowFrame;
    const mullionMat = pbr.windowMullion;

    // Стекло: занимает z = [0.00, 0.04]
    const pane = new THREE.Mesh(new THREE.BoxGeometry(winW - 0.01, winH - 0.01, paneDepth), glassMat);
    pane.position.z = paneDepth * 0.5;

    // Перекладины рамы разнесены по Z, чтобы исключить Z-fighting на перекрестии и со стеклом
    const vMullion = new THREE.Mesh(new THREE.BoxGeometry(0.065, winH - 0.02, 0.035), mullionMat);
    vMullion.position.z = paneDepth + 0.020;
    const hMullion = new THREE.Mesh(new THREE.BoxGeometry(winW - 0.02, 0.065, 0.035), mullionMat);
    hMullion.position.set(0, winH * 0.12, paneDepth + 0.030);

    // Наружная рама и выступающий подоконник: z >= 0
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(winW + frameThick * 2, frameThick, frameDepth), frameMat);
    topBar.position.set(0, winH * 0.5 + frameThick * 0.5, frameDepth * 0.5);

    const botBar = new THREE.Mesh(new THREE.BoxGeometry(winW + frameThick * 2.4, frameThick * 1.25, frameDepth + 0.06), frameMat);
    botBar.position.set(0, -winH * 0.5 - frameThick * 0.5, (frameDepth + 0.06) * 0.5);

    const leftBar = new THREE.Mesh(new THREE.BoxGeometry(frameThick, winH, frameDepth), frameMat);
    leftBar.position.set(-winW * 0.5 - frameThick * 0.5, 0, frameDepth * 0.5);

    const rightBar = new THREE.Mesh(new THREE.BoxGeometry(frameThick, winH, frameDepth), frameMat);
    rightBar.position.set(winW * 0.5 + frameThick * 0.5, 0, frameDepth * 0.5);

    wg.add(pane, vMullion, hMullion, topBar, botBar, leftBar, rightBar);
    wg.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = true;
        o.userData.noShadowCast = true;
      }
    });
    return wg;
  }

  // Лучевая проверка точной плоскости стены в локальных координатах innerRoot
  const raycaster = new THREE.Raycaster();
  const rayOriginWorld = new THREE.Vector3();
  const rayDirWorld = new THREE.Vector3();
  const localHit = new THREE.Vector3();
  const worldNormal = new THREE.Vector3();
  const localNormal = new THREE.Vector3();
  const invNormalMat = new THREE.Matrix3().getNormalMatrix(invRoot);
  const rootRotMat = new THREE.Matrix3().getNormalMatrix(rootMatrix);

  function probeFlatWall(localOrigin, localDir, expectedNormal, halfU, halfV, uAxis) {
    // Проверяем центр и 4 угла окна, чтобы оно гарантированно легло на ровный участок стены
    const offsets = [
      [0, 0],
      [-halfU, -halfV],
      [ halfU, -halfV],
      [-halfU,  halfV],
      [ halfU,  halfV],
    ];
    let maxOutwardCoord = -Infinity;
    let minOutwardCoord = Infinity;

    for (const [du, dv] of offsets) {
      const oLoc = localOrigin.clone();
      oLoc.y += dv;
      if (uAxis === 'x') oLoc.x += du;
      else oLoc.z += du;

      rayOriginWorld.copy(oLoc).applyMatrix4(rootMatrix);
      rayDirWorld.copy(localDir).applyMatrix3(rootRotMat).normalize();
      raycaster.set(rayOriginWorld, rayDirWorld);
      const hits = raycaster.intersectObjects(wallMeshes, false);
      if (hits.length === 0) return null;

      const hit = hits[0];
      if (!hit.face) return null;
      const objNormMat = new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld);
      worldNormal.copy(hit.face.normal).applyMatrix3(objNormMat).normalize();
      localNormal.copy(worldNormal).applyMatrix3(invNormalMat).normalize();

      // Должна быть именно вертикальная плоская стена, обращённая наружу (не крыша и не скос)
      if (localNormal.dot(expectedNormal) < 0.88) return null;

      localHit.copy(hit.point).applyMatrix4(invRoot);
      const proj = localHit.dot(expectedNormal);
      if (proj > maxOutwardCoord) maxOutwardCoord = proj;
      if (proj < minOutwardCoord) minOutwardCoord = proj;
    }

    // Если стена в этом месте имеет ступеньку/выступ > 0.14 м, пропускаем окно, чтобы не было наложений
    if ((maxOutwardCoord - minOutwardCoord) > 0.14) return null;
    return maxOutwardCoord + WINDOW_NORMAL_OFFSET;
  }

  const frontCols = wallW >= 7.4 ? [wallCx - wallW * 0.25, wallCx + wallW * 0.25] : [wallCx];
  const sideCols = wallDep >= 7.4 ? [wallCz - wallDep * 0.25, wallCz + wallDep * 0.25] : [wallCz];
  const halfU = winW * 0.45;
  const halfV = winH * 0.45;
  let idx = 0;

  const nFront = new THREE.Vector3(0, 0,  1), dFront = new THREE.Vector3(0, 0, -1);
  const nBack  = new THREE.Vector3(0, 0, -1), dBack  = new THREE.Vector3(0, 0,  1);
  const nRight = new THREE.Vector3( 1, 0, 0), dRight = new THREE.Vector3(-1, 0, 0);
  const nLeft  = new THREE.Vector3(-1, 0, 0), dLeft  = new THREE.Vector3( 1, 0, 0);

  for (const wy of floorsY) {
    for (const cx of frontCols) {
      const zFront = probeFlatWall(new THREE.Vector3(cx, wy, wallMaxZ + 2.5), dFront, nFront, halfU, halfV, 'x');
      if (zFront !== null) {
        const wFront = makeSingleWindow(((houseSeed + idx++) % 3) === 0);
        wFront.position.set(cx, wy, zFront);
        winGroup.add(wFront);
      }

      const zBackProj = probeFlatWall(new THREE.Vector3(cx, wy, wallMinZ - 2.5), dBack, nBack, halfU, halfV, 'x');
      if (zBackProj !== null) {
        const wBack = makeSingleWindow(((houseSeed + idx++) % 3) === 1);
        wBack.position.set(cx, wy, -zBackProj);
        wBack.rotation.y = Math.PI;
        winGroup.add(wBack);
      }
    }
    for (const cz of sideCols) {
      const xRight = probeFlatWall(new THREE.Vector3(wallMaxX + 2.5, wy, cz), dRight, nRight, halfU, halfV, 'z');
      if (xRight !== null) {
        const wRight = makeSingleWindow(((houseSeed + idx++) % 3) === 0);
        wRight.position.set(xRight, wy, cz);
        wRight.rotation.y = Math.PI / 2;
        winGroup.add(wRight);
      }

      const xLeftProj = probeFlatWall(new THREE.Vector3(wallMinX - 2.5, wy, cz), dLeft, nLeft, halfU, halfV, 'z');
      if (xLeftProj !== null) {
        const wLeft = makeSingleWindow(((houseSeed + idx++) % 3) === 1);
        wLeft.position.set(-xLeftProj, wy, cz);
        wLeft.rotation.y = -Math.PI / 2;
        winGroup.add(wLeft);
      }
    }
  }

  innerRoot.add(winGroup);
}

function applyPBRToKenneyModel(innerRoot, finalSize, style, tintHex = 0xffffff) {
  const pbr = getWorldPBRMaterials();
  innerRoot.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(innerRoot.matrixWorld).invert();

  const meshes = [];
  innerRoot.traverse((obj) => {
    if (obj.isMesh && obj.geometry) meshes.push(obj);
  });
  if (meshes.length === 0) return;

  if (style === 'silo' || style === 'water-tower') {
    const wallMat = pbr.siloWall;
    const roofMat = pbr.siloRoof;
    const roofMinY = finalSize.y * (style === 'water-tower' ? 0.72 : 0.64);

    // Если силос/башня пришли одним слитым мешем — делим треугольники на стены и красную конусную крышу!
    if (meshes.length === 1 && !Array.isArray(meshes[0].material)) {
      const m = meshes[0];
      deduplicateBuildingGeometry(m, invRoot);
      let geo = m.geometry;
      if (geo.index) {
        geo = geo.toNonIndexed();
        m.geometry = geo;
      }
      geo.deleteAttribute('tangent');
      if (!geo.attributes.normal) geo.computeVertexNormals();

      const posAttr = geo.attributes.position;
      const normAttr = geo.attributes.normal;
      const relMat = new THREE.Matrix4().multiplyMatrices(invRoot, m.matrixWorld);
      const normMat = new THREE.Matrix3().getNormalMatrix(relMat);
      const vCount = posAttr.count;
      const triCount = Math.floor(vCount / 3);
      const wallTris = [];
      const roofTris = [];
      const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), p2 = new THREE.Vector3();
      const n0 = new THREE.Vector3(), n1 = new THREE.Vector3(), n2 = new THREE.Vector3();

      for (let t = 0; t < triCount; t++) {
        const i0 = t * 3, i1 = i0 + 1, i2 = i0 + 2;
        p0.fromBufferAttribute(posAttr, i0).applyMatrix4(relMat);
        p1.fromBufferAttribute(posAttr, i1).applyMatrix4(relMat);
        p2.fromBufferAttribute(posAttr, i2).applyMatrix4(relMat);
        n0.fromBufferAttribute(normAttr, i0).applyMatrix3(normMat).normalize();
        n1.fromBufferAttribute(normAttr, i1).applyMatrix3(normMat).normalize();
        n2.fromBufferAttribute(normAttr, i2).applyMatrix3(normMat).normalize();
        const avgY = (p0.y + p1.y + p2.y) / 3;
        const avgNy = (n0.y + n1.y + n2.y) / 3;
        if (avgY > roofMinY && avgNy > 0.25) roofTris.push(t);
        else wallTris.push(t);
      }

      const newPos = new Float32Array(vCount * 3);
      const newNorm = new Float32Array(vCount * 3);
      const newUv = new Float32Array(vCount * 2);
      const pTmp = new THREE.Vector3();
      let cursor = 0;
      geo.clearGroups();
      const invH = 1.0 / Math.max(1.0, finalSize.y * 0.45);
      const buckets = [wallTris, roofTris];

      for (let matIdx = 0; matIdx < buckets.length; matIdx++) {
        const list = buckets[matIdx];
        if (list.length === 0) continue;
        for (let k = 0; k < list.length; k++) {
          const srcT = list[k];
          for (let c = 0; c < 3; c++) {
            const sIdx = srcT * 3 + c;
            const dIdx = cursor + k * 3 + c;
            const vx = posAttr.getX(sIdx), vy = posAttr.getY(sIdx), vz = posAttr.getZ(sIdx);
            newPos[dIdx * 3] = vx; newPos[dIdx * 3 + 1] = vy; newPos[dIdx * 3 + 2] = vz;
            newNorm[dIdx * 3] = normAttr.getX(sIdx);
            newNorm[dIdx * 3 + 1] = normAttr.getY(sIdx);
            newNorm[dIdx * 3 + 2] = normAttr.getZ(sIdx);
            pTmp.set(vx, vy, vz).applyMatrix4(relMat);
            const ang = Math.atan2(pTmp.z, pTmp.x);
            newUv[dIdx * 2] = (ang / (Math.PI * 2) + 0.5) * 4.0;
            newUv[dIdx * 2 + 1] = pTmp.y * invH;
          }
        }
        geo.addGroup(cursor, list.length * 3, matIdx);
        cursor += list.length * 3;
      }

      geo.setAttribute('position', new THREE.BufferAttribute(newPos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(newNorm, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(newUv, 2));
      geo.deleteAttribute('tangent');
      geo.deleteAttribute('color');
      geo.attributes.position.needsUpdate = true;
      geo.attributes.normal.needsUpdate = true;
      geo.attributes.uv.needsUpdate = true;
      m.material = [wallMat, roofMat];
      return;
    }

    for (const m of meshes) {
      applyWorldBoxUVs(m, invRoot, 3.2);
      const nameStr = `${m.name || ''} ${(m.material && m.material.name) || ''}`.toLowerCase();
      const relMat = new THREE.Matrix4().multiplyMatrices(invRoot, m.matrixWorld);
      const mBox = new THREE.Box3();
      const posAttr = m.geometry.attributes.position;
      const pTmp = new THREE.Vector3();
      const step = Math.max(1, Math.floor(posAttr.count / 80));
      for (let i = 0; i < posAttr.count; i += step) {
        pTmp.fromBufferAttribute(posAttr, i).applyMatrix4(relMat);
        mBox.expandByPoint(pTmp);
      }
      const isRoofMesh = /roof|cap|cone|dome|top/.test(nameStr) || mBox.min.y > roofMinY;
      m.material = isRoofMesh ? roofMat : wallMat;
    }
    return;
  }

  if (style === 'container') {
    const metalMat = pbr.metalContainer(tintHex);
    for (const m of meshes) {
      applyWorldBoxUVs(m, invRoot, 3.6);
      m.material = metalMat;
    }
    return;
  }

  if (style === 'windmill') {
    for (const m of meshes) {
      applyWorldBoxUVs(m, invRoot, 4.2);
      const nameStr = `${m.name || ''} ${(m.material && m.material.name) || ''}`.toLowerCase();
      if (/cloth|canvas/.test(nameStr)) continue;
      if (/roof|cap|tile/.test(nameStr)) {
        m.material = pbr.roofTiles;
      } else {
        m.material = pbr.planksWindmill;
      }
    }
    return;
  }

  // Красочное чередование домов: светло-бежевая штукатурка, тёплый красный кирпич (Bricks085), светлое дерево (Planks039)
  // и крыши: насыщенная терракотово-красная / насыщенная синяя поверх RoofingTiles001
  let wallMat = pbr.bricks;
  let hasWoodInserts = false;
  let roofMat = pbr.roofTerracotta;

  if (style === 'plaster-terracotta') {
    wallMat = pbr.plasterLight;
    roofMat = pbr.roofTerracotta;
  } else if (style === 'brick-blue') {
    wallMat = pbr.bricks;
    roofMat = pbr.roofBlue;
  } else if (style === 'wood-terracotta') {
    wallMat = pbr.woodLight;
    roofMat = pbr.roofTerracotta;
  } else if (style === 'plaster-blue') {
    wallMat = pbr.plasterLight;
    roofMat = pbr.roofBlue;
    hasWoodInserts = true;
  } else if (style === 'brick-terracotta') {
    wallMat = pbr.bricks;
    roofMat = pbr.roofTerracotta;
    hasWoodInserts = true;
  } else if (style === 'wood-blue') {
    wallMat = pbr.woodLight;
    roofMat = pbr.roofBlue;
  } else if (style === 'plaster-house') {
    wallMat = pbr.plasterLight;
  } else if (style === 'concrete-house') {
    wallMat = pbr.concrete;
  } else if (style === 'wood-accent-house') {
    wallMat = pbr.plasterLight;
    hasWoodInserts = true;
  } else if (style === 'brick-wood-house') {
    wallMat = pbr.bricks;
    hasWoodInserts = true;
  }

  // Если здание пришло единым слитым мешем с 1 материалом — разделяем стены, крышу (normal.y > 0.5), окна, двери и вставки!
  const singleMergedMesh = meshes.length === 1 && !Array.isArray(meshes[0].material);
  if (singleMergedMesh) {
    const nativeMat = meshes[0].material;
    splitMergedHouseMesh(
      meshes[0],
      invRoot,
      Math.max(2.0, finalSize.y),
      wallMat,
      roofMat,
      pbr.glassWindow,
      nativeMat,
      pbr.planksWindmill,
      hasWoodInserts
    );
    addContrastingWindowsToHouse(innerRoot, finalSize, Math.round(finalSize.x * 11 + finalSize.z * 5));
    return;
  }

  // Многомешевые / многоматериальные здания: сохраняем родные материалы окон, рам и дверей!
  const pickHouseMaterial = (oldMat, meshName, meshBox, avgNy) => {
    const metaClass = classifyHouseMaterialByMeta(oldMat, meshName);
    if (metaClass === 'glass') return pbr.glassWindow;
    if (metaClass === 'native') {
      if (oldMat && oldMat.map) setSRGBTex(oldMat.map);
      return oldMat;
    }

    const mName = `${meshName || ''} ${(oldMat && oldMat.name) || ''}`.toLowerCase();
    if (/roof|tile|shingle|chimney/.test(mName)) return roofMat;
    if (/wood|plank|gable/.test(mName)) return pbr.planksWindmill;
    if (/concrete|stone|base|foundation|step|gutter/.test(mName)) return pbr.concrete;

    // Крышу отделяем строго по наклону нормалей (normal.y > 0.5)
    if (avgNy > 0.5 && (!meshBox || meshBox.min.y > 0.45)) {
      return roofMat;
    }
    if (hasWoodInserts && meshBox && meshBox.min.y > finalSize.y * 0.45) {
      return pbr.planksWindmill;
    }
    return wallMat;
  };

  for (const m of meshes) {
    deduplicateBuildingGeometry(m, invRoot);
    const relMat = new THREE.Matrix4().multiplyMatrices(invRoot, m.matrixWorld);
    const normMat = new THREE.Matrix3().getNormalMatrix(relMat);
    const posAttr = m.geometry.attributes.position;
    const normAttr = m.geometry.attributes.normal;
    const mBox = new THREE.Box3();
    const p = new THREE.Vector3();
    const n = new THREE.Vector3();
    let nySum = 0;
    const step = Math.max(1, Math.floor(posAttr.count / 120));
    let samples = 0;
    for (let i = 0; i < posAttr.count; i += step) {
      p.fromBufferAttribute(posAttr, i).applyMatrix4(relMat);
      mBox.expandByPoint(p);
      if (normAttr) {
        n.fromBufferAttribute(normAttr, i).applyMatrix3(normMat).normalize();
        nySum += n.y;
        samples++;
      }
    }
    const avgNy = samples > 0 ? nySum / samples : 0;

    // Проверяем, является ли весь меш окном/дверью/рамой — тогда не трогаем его родные UV!
    const singleMat = !Array.isArray(m.material) ? m.material : null;
    const singleMeta = singleMat ? classifyHouseMaterialByMeta(singleMat, m.name) : null;
    if (singleMeta === 'glass') {
      m.material = pbr.glassWindow;
      continue;
    }
    if (singleMeta === 'native') {
      if (singleMat) {
        if (singleMat.map) setSRGBTex(singleMat.map);
        m.material = sanitizeBuildingMaterial(singleMat.clone(), true);
      }
      continue;
    }

    applyWorldBoxUVs(m, invRoot, 4.0);
    if (Array.isArray(m.material)) {
      m.material = m.material.map((oldMat) => sanitizeBuildingMaterial(pickHouseMaterial(oldMat, m.name, mBox, avgNy), false));
    } else {
      m.material = sanitizeBuildingMaterial(pickHouseMaterial(m.material, m.name, mBox, avgNy), false);
    }
  }

  addContrastingWindowsToHouse(innerRoot, finalSize, Math.round(finalSize.x * 13 + finalSize.z * 7));
}

// ----------------------------------------------------------------------------
// ЗАГРУЗЧИК 3D-РАСТЕНИЙ (.gltf) И ПРЕОБРАЗОВАНИЕ В INSTANCEDMESH
// ----------------------------------------------------------------------------
const gltfPlantCache = new Map(); // filename -> Promise<Array<Array<{ geometry, material }>> | null>

function prepareFoliageMaterial(srcMat, { tintHex = null, isOpaqueSolid = false } = {}) {
  if (!srcMat) {
    return new THREE.MeshLambertMaterial({ color: tintHex || 0x567530, side: isOpaqueSolid ? THREE.FrontSide : THREE.DoubleSide });
  }
  if (srcMat.map) {
    setSRGBTex(srcMat.map);
    srcMat.map.anisotropy = Math.min(isMobile ? 4 : 8, renderer.capabilities.getMaxAnisotropy() || 1);
  }
  if (srcMat.emissiveMap) setSRGBTex(srcMat.emissiveMap);

  const col = srcMat.color ? srcMat.color.clone() : new THREE.Color(0xffffff);
  if (tintHex !== null) {
    col.setHex(tintHex);
  } else if (!isOpaqueSolid) {
    const lum = 0.299 * col.r + 0.587 * col.g + 0.114 * col.b;
    if (lum < 0.25) col.setHex(0x63ad44);
  }

  const lam = new THREE.MeshLambertMaterial({
    color: col,
    map: srcMat.map || null,
    emissive: srcMat.emissive ? srcMat.emissive.clone() : new THREE.Color(0x000000),
    emissiveMap: srcMat.emissiveMap || null,
    emissiveIntensity: srcMat.emissiveIntensity !== undefined ? srcMat.emissiveIntensity : 1.0,
    alphaMap: srcMat.alphaMap || null,
    alphaTest: isOpaqueSolid ? (srcMat.alphaTest || 0) : 0.45,
    side: isOpaqueSolid ? (srcMat.side !== undefined ? srcMat.side : THREE.FrontSide) : THREE.DoubleSide,
    transparent: isOpaqueSolid ? Boolean(srcMat.transparent) : false,
    opacity: srcMat.opacity !== undefined ? srcMat.opacity : 1.0,
    depthWrite: isOpaqueSolid ? (srcMat.depthWrite !== undefined ? srcMat.depthWrite : true) : true,
    vertexColors: false,
  });
  lam.aoMap = null;
  lam.normalMap = null;
  lam.roughnessMap = null;
  lam.metalnessMap = null;
  lam.needsUpdate = true;
  return lam;
}

function bakeNodeToNormalizedParts(node, scaleMode = 'height', matOpts = {}) {
  node.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(node);
  if (box.isEmpty()) return [];

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const denom = scaleMode === 'maxHoriz'
    ? Math.max(0.001, size.x, size.z)
    : Math.max(0.001, size.y);
  const normScale = 1.0 / denom;

  // Переносим центр по X/Z в 0, низ ставим на y = 0 и приводим к единичному масштабу (1м)
  const normMat = new THREE.Matrix4()
    .makeScale(normScale, normScale, normScale)
    .multiply(new THREE.Matrix4().makeTranslation(-center.x, -box.min.y, -center.z));

  const parts = [];
  node.traverse((child) => {
    if (!child.isMesh || !child.geometry) return;
    const geo = child.geometry.clone();
    const baked = new THREE.Matrix4().multiplyMatrices(normMat, child.matrixWorld);
    geo.applyMatrix4(baked);
    geo.computeBoundingSphere();

    const mat = Array.isArray(child.material)
      ? child.material.map((m) => prepareFoliageMaterial(m, matOpts))
      : prepareFoliageMaterial(child.material, matOpts);

    parts.push({ geometry: geo, material: mat, aspect: { x: size.x * normScale, y: size.y * normScale, z: size.z * normScale } });
  });
  return parts;
}

/**
 * Загружает .gltf ассет 1 раз и автоматически разделяет его на варианты,
 * если в файле несколько отдельных модулей/кустов, либо сохраняет как единый объект.
 */
function loadPlantVariants(filename, scaleMode = 'height', matOpts = {}) {
  const cacheKey = `${filename}|${scaleMode}|${matOpts.tintHex || ''}|${matOpts.isOpaqueSolid ? 1 : 0}`;
  if (!gltfPlantCache.has(cacheKey)) {
    const promise = new Promise((resolve) => {
      envGltfLoader.load(
        `${MODEL_DIR}${filename}`,
        (gltf) => {
          const root = gltf.scene || (gltf.scenes && gltf.scenes[0]);
          if (!root) {
            resolve(null);
            return;
          }
          root.updateMatrixWorld(true);

          // Находим уровень узлов, содержащий возможные варианты (как в наборах Poly Haven)
          let container = root;
          while (container.children.length === 1 && !container.children[0].isMesh && container.children[0].children.length > 0) {
            container = container.children[0];
          }

          const candidates = container.children.filter((ch) => {
            let hasMesh = false;
            ch.traverse((o) => { if (o.isMesh) hasMesh = true; });
            return hasMesh;
          });

          // Проверяем, разнесены ли дочерние объекты по плоскости XZ (набор вариантов) или это части одного растения
          let treatAsVariants = false;
          if (candidates.length > 1) {
            const boxes = candidates.map((ch) => new THREE.Box3().setFromObject(ch));
            let separatedPairs = 0;
            let totalPairs = 0;
            for (let i = 0; i < boxes.length; i++) {
              const ci = new THREE.Vector3(), si = new THREE.Vector3();
              boxes[i].getCenter(ci); boxes[i].getSize(si);
              for (let j = i + 1; j < boxes.length; j++) {
                const cj = new THREE.Vector3(), sj = new THREE.Vector3();
                boxes[j].getCenter(cj); boxes[j].getSize(sj);
                const distXZ = Math.hypot(ci.x - cj.x, ci.z - cj.z);
                const avgSpan = (Math.max(si.x, si.z) + Math.max(sj.x, sj.z)) * 0.35;
                totalPairs++;
                if (distXZ > Math.max(0.18, avgSpan)) separatedPairs++;
              }
            }
            treatAsVariants = totalPairs > 0 && (separatedPairs / totalPairs) >= 0.5;
          }

          const variants = [];
          if (treatAsVariants) {
            for (const ch of candidates) {
              const parts = bakeNodeToNormalizedParts(ch, scaleMode, matOpts);
              if (parts.length > 0) variants.push(parts);
            }
          } else {
            const parts = bakeNodeToNormalizedParts(root, scaleMode, matOpts);
            if (parts.length > 0) variants.push(parts);
          }

          resolve(variants.length > 0 ? variants : null);
        },
        undefined,
        (err) => {
          console.warn(`3D-растение ${MODEL_DIR}${filename} не загружено, используется процедурный fallback:`, err);
          checkLocalGlbProtocolHint();
          resolve(null);
        }
      );
    });
    gltfPlantCache.set(cacheKey, promise);
  }
  return gltfPlantCache.get(cacheKey);
}

/**
 * Расставляет массив трансформов [{ x, y, z, rotY, tiltX, tiltZ, sx, sy, sz }]
 * по всем вариантам загруженного .gltf через THREE.InstancedMesh.
 */
function buildInstancedPlantGroup(variants, transforms, { castShadow = false, receiveShadow = true } = {}) {
  const group = new THREE.Group();
  const buckets = variants.map(() => []);
  transforms.forEach((tr, idx) => {
    buckets[idx % variants.length].push(tr);
  });

  const dummy = new THREE.Object3D();
  variants.forEach((parts, vIdx) => {
    const list = buckets[vIdx];
    if (list.length === 0) return;

    for (const part of parts) {
      const inst = new THREE.InstancedMesh(part.geometry, part.material, list.length);
      inst.castShadow = castShadow;
      inst.receiveShadow = receiveShadow;
      inst.frustumCulled = false;

      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        dummy.position.set(t.x, t.y || 0, t.z);
        dummy.rotation.set(t.tiltX || 0, t.rotY || 0, t.tiltZ || 0);
        dummy.scale.set(t.sx, t.sy, t.sz);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      group.add(inst);
    }
  });

  scene.add(group);
  return group;
}

// Строит по периметру карты кольцо высоких остроконечных горных хребтов
// с раскраской вершин (Vertex Colors): зелёная трава у подножия, серо-коричневые скалы
// с картой рельефа Rock030_1K-JPG_NormalGL.jpg в середине и белый снег на пиках.
function buildMountainRidgeRing() {
  const angleSegs = 180;
  const radialSegs = 22;
  const vertCount = (angleSegs + 1) * (radialSegs + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const colors = new Float32Array(vertCount * 3);
  const indices = [];

  const ridged = (v) => 1.0 - Math.abs(Math.sin(v));

  let ptr = 0;
  for (let ai = 0; ai <= angleSegs; ai++) {
    const u = ai / angleSegs;
    const theta = u * Math.PI * 2;
    const ca = Math.cos(theta);
    const sa = Math.sin(theta);
    // Контур скруглённого квадрата, плотно огибающий карту 500x500
    const sqScale = 1.0 / Math.pow(Math.pow(Math.abs(ca), 6) + Math.pow(Math.abs(sa), 6), 1 / 6);

    // Остроконечный многооктавный силуэт хребта по кругу
    const r1 = Math.pow(ridged(theta * 7.0 + 0.6), 1.7);
    const r2 = Math.pow(ridged(theta * 15.0 + 2.1), 1.9);
    const r3 = Math.pow(ridged(theta * 29.0 + 4.3), 2.1);
    const r4 = Math.pow(ridged(theta * 51.0 + 1.4), 2.0);
    const peakFactor = 0.42 + 0.58 * (0.48 * r1 + 0.28 * r2 + 0.16 * r3 + 0.08 * r4);

    for (let ri = 0; ri <= radialSegs; ri++) {
      const t = ri / radialSegs;
      const dist = (HALF_WORLD - 4.0 + t * 130.0) * sqScale;
      const x = ca * dist;
      const z = sa * dist;

      let y;
      if (ri === 0) {
        y = getTerrainHeight(x, z) - 1.2;
      } else if (ri === radialSegs) {
        y = -8.0;
      } else {
        const envMain = Math.pow(Math.sin(Math.min(1.0, t / 0.88) * Math.PI), 1.25);
        const ridgeCross = Math.pow(ridged(t * 7.5 + theta * 11.0 + 1.2), 1.5);
        const spur = 0.72 + 0.36 * ridgeCross;
        const baseEdgeH = getTerrainHeight(ca * (HALF_WORLD - 4.0) * sqScale, sa * (HALF_WORLD - 4.0) * sqScale);
        let rawY = envMain * spur * (48.0 + peakFactor * 64.0);
        if (t < 0.16) {
          const blend = terrainSmoothstep(0.0, 0.16, t);
          y = baseEdgeH * (1 - blend) + rawY * blend;
        } else {
          y = rawY;
        }
      }

      positions[ptr * 3]     = x;
      positions[ptr * 3 + 1] = y;
      positions[ptr * 3 + 2] = z;

      uvs[ptr * 2]     = u * 38.0;
      uvs[ptr * 2 + 1] = t * 7.0;
      ptr++;
    }
  }

  // Порядок обхода вершин так, чтобы нормали смотрели вверх и внутрь долины
  const stride = radialSegs + 1;
  for (let ai = 0; ai < angleSegs; ai++) {
    for (let ri = 0; ri < radialSegs; ri++) {
      const a00 = ai * stride + ri;
      const a10 = (ai + 1) * stride + ri;
      const a01 = a00 + 1;
      const a11 = a10 + 1;
      indices.push(a00, a10, a01);
      indices.push(a10, a11, a01);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Раскраска вершин (Vertex Colors): зелёная трава у подножия -> серо-коричневые скалы -> белый снег на пиках
  const normAttr = geo.attributes.normal;
  const colGrassLow  = new THREE.Color(0x528f3d);
  const colGrassHigh = new THREE.Color(0x417332);
  const colRockDark  = new THREE.Color(0x5d564f);
  const colRockWarm  = new THREE.Color(0x7a6e62);
  const colSnow      = new THREE.Color(0xf6f9ff);
  const tmpC = new THREE.Color();
  const rockC = new THREE.Color();

  for (let i = 0; i < vertCount; i++) {
    const vx = positions[i * 3];
    const vy = positions[i * 3 + 1];
    const vz = positions[i * 3 + 2];
    const ny = Math.max(0, Math.min(1, normAttr.getY(i)));
    const ang = Math.atan2(vz, vx);

    // Плавный переход травы в скалы по высоте и крутизне склона
    const rockNoise = Math.sin(vx * 0.045 + vz * 0.038) * 0.5 + 0.5;
    rockC.copy(colRockDark).lerp(colRockWarm, rockNoise);

    const grassShade = terrainSmoothstep(0.0, 18.0, vy);
    tmpC.copy(colGrassLow).lerp(colGrassHigh, grassShade);

    const hRockT = terrainSmoothstep(10.0, 24.0, vy);
    const slopeRockT = terrainSmoothstep(0.84, 0.58, ny);
    const rockBlend = Math.min(1.0, Math.max(hRockT, slopeRockT * 0.92));
    tmpC.lerp(rockC, rockBlend);

    // Неровная снеговая линия + скальные выступы на очень крутых обрывах
    const snowLine = 46.0 + Math.sin(ang * 9.0 + 0.4) * 7.5 + Math.cos(ang * 21.0 - 0.8) * 4.5;
    let snowBlend = terrainSmoothstep(snowLine - 6.0, snowLine + 11.0, vy);
    // Очень крутые скалы (ny < 0.45) удерживают меньше снега
    snowBlend *= terrainSmoothstep(0.32, 0.62, ny);
    // Самые высокие вершины (> 72 м) всегда заснежены
    snowBlend = Math.max(snowBlend, terrainSmoothstep(68.0, 82.0, vy));
    tmpC.lerp(colSnow, Math.min(1.0, snowBlend));

    colors[i * 3]     = tmpC.r;
    colors[i * 3 + 1] = tmpC.g;
    colors[i * 3 + 2] = tmpC.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mountainMat = makeLightMat({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.90,
    metalness: 0.04,
    envMapIntensity: 0.9,
  });

  // Карта рельефа скал Rock030_1K-JPG_NormalGL.jpg (+ шероховатость) — только на ПК
  if (!isMobile) Promise.all([
    loadCachedRawTexture(`${TEXTURE_DIR}Rock030_1K-JPG_NormalGL.jpg`),
    loadCachedRawTexture(`${TEXTURE_DIR}Rock030_1K-JPG_Roughness.jpg`),
  ]).then(([rawNorm, rawRough]) => {
    let changed = false;
    if (rawNorm) {
      const nTex = configurePBRTexture(rawNorm, 1, 1, false);
      if (nTex) {
        mountainMat.normalMap = nTex;
        mountainMat.normalScale = new THREE.Vector2(1.15, 1.15);
        changed = true;
      }
    }
    if (rawRough) {
      const rTex = configurePBRTexture(rawRough, 1, 1, false);
      if (rTex) {
        mountainMat.roughnessMap = rTex;
        changed = true;
      }
    }
    if (changed) mountainMat.needsUpdate = true;
  });

  const mountainMesh = new THREE.Mesh(geo, mountainMat);
  mountainMesh.name = 'mountain_ridge_ring';
  mountainMesh.castShadow = false;
  mountainMesh.receiveShadow = true;
  scene.add(mountainMesh);
}

function buildWorld() {
  // 1) Рельефная сетка земли (128x128 сегментов) с точным физическим CANNON.Heightfield
  const elemSize = TERRAIN_SIZE / TERRAIN_SEGMENTS;
  const halfT = TERRAIN_SIZE / 2;
  const hfMatrix = [];
  for (let xi = 0; xi <= TERRAIN_SEGMENTS; xi++) {
    const row = [];
    const wx = -halfT + xi * elemSize;
    for (let yi = 0; yi <= TERRAIN_SEGMENTS; yi++) {
      const wz = halfT - yi * elemSize;
      row.push(getTerrainHeight(wx, wz));
    }
    hfMatrix.push(row);
  }
  const groundBody = new CANNON.Body({ mass: 0, material: matWorld });
  groundBody.addShape(new CANNON.Heightfield(hfMatrix, { elementSize: elemSize }));
  groundBody.position.set(-halfT, 0, halfT);
  groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  world.addBody(groundBody);

  const grassMat = loadPBRMaterial('Grass004_1K-JPG', 72, 72, {
    fallbackMap: texGrass,
    fallbackRoughness: 0.92,
    roughness: 0.94,
    useNormal: true,
    useRoughness: true,
    normalScale: 0.65,
  });
  const terrainGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, TERRAIN_SEGMENTS, TERRAIN_SEGMENTS);
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    tPos.setY(i, getTerrainHeight(tPos.getX(i), tPos.getZ(i)));
  }
  tPos.needsUpdate = true;
  terrainGeo.computeVertexNormals();

  const grass = new THREE.Mesh(terrainGeo, grassMat);
  grass.name = 'terrain_ground';
  grass.receiveShadow = true;
  scene.add(grass);

  // Невидимые физические границы долины 500x500 (высокие, с запасом над холмами)
  const borderDefs = [
    [0, 18.0, -HALF_WORLD, WORLD_SIZE + 10, 36, 2.0],
    [0, 18.0,  HALF_WORLD, WORLD_SIZE + 10, 36, 2.0],
    [-HALF_WORLD, 18.0, 0, 2.0, 36, WORLD_SIZE + 10],
    [ HALF_WORLD, 18.0, 0, 2.0, 36, WORLD_SIZE + 10],
  ];
  for (const [x, y, z, w, h, dep] of borderDefs) {
    const b = new CANNON.Body({ mass: 0, material: matWorld, position: new CANNON.Vec3(x, y, z) });
    b.addShape(new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, dep / 2)));
    world.addBody(b);
  }

  // Кольцо высоких остроконечных горных хребтов по краям карты (вместо мультяшных полусфер)
  buildMountainRidgeRing();

  // Скалы и валуны у подножия горного хребта по периметру с PBR-текстурой Rock030_1K-JPG
  const RIM_ROCK_COUNT = isMobile ? 64 : 105;
  const rimRockGeo = new THREE.DodecahedronGeometry(1.0, 0);
  const rimRockMat = loadPBRMaterial('Rock030_1K-JPG', 2, 2, {
    fallbackRoughness: 0.92,
    roughness: 0.90,
    useNormal: true,
    useRoughness: true,
    normalScale: 0.85,
  });
  const rimRockInst = new THREE.InstancedMesh(rimRockGeo, rimRockMat, RIM_ROCK_COUNT);
  rimRockInst.castShadow = false;
  rimRockInst.receiveShadow = !isMobile;
  const rimDummy = new THREE.Object3D();
  const rimCol = new THREE.Color();
  for (let i = 0; i < RIM_ROCK_COUNT; i++) {
    const side = i % 4;
    const along = (Math.random() - 0.5) * (WORLD_SIZE - 10);
    const offset = HALF_WORLD - 4 + Math.random() * 6;
    const rx = side === 0 ? along : (side === 1 ? along : (side === 2 ? -offset : offset));
    const rz = side === 0 ? -offset : (side === 1 ? offset : along);
    const sc = 2.0 + Math.random() * 2.4;
    const ry = getMinTerrainHeightInRadius(rx, rz, sc * 0.65);
    rimDummy.position.set(rx, ry + sc * 0.22, rz);
    rimDummy.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    rimDummy.scale.set(sc * 1.2, sc * 0.85, sc);
    rimDummy.updateMatrix();
    rimRockInst.setMatrixAt(i, rimDummy.matrix);
    const gShade = 0.78 + Math.random() * 0.22;
    rimCol.setRGB(gShade, gShade * 0.98, gShade * 0.95);
    rimRockInst.setColorAt(i, rimCol);
  }
  rimRockInst.instanceMatrix.needsUpdate = true;
  if (rimRockInst.instanceColor) rimRockInst.instanceColor.needsUpdate = true;
  scene.add(rimRockInst);

  // Лесные рощи, опушки и дворовые деревья формируются единым InstancedMesh ниже (220–260 шт.)

  // Сеть магистральных дорог с PBR-материалом Road012B_1K-JPG (разметка строго вдоль полотна)
  const roadMat = loadPBRMaterial('Road012B_1K-JPG', 1, 42, {
    fallbackMap: texRoad,
    fallbackRoughness: 0.85,
    roughness: 0.90,
    useNormal: true,
    useRoughness: false,
    normalScale: 0.5,
  });
  const rNS = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 390), roadMat);
  rNS.rotation.x = -Math.PI / 2; rNS.position.y = 0.022; rNS.receiveShadow = true;
  scene.add(rNS);

  const rEW = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 390), roadMat);
  rEW.rotation.x = -Math.PI / 2; rEW.rotation.z = Math.PI / 2; rEW.position.y = 0.018; rEW.receiveShadow = true;
  scene.add(rEW);

  // Старые мультяшные облака удалены — небо и облака рисуются фотореалистичной HDRI-картой

  // Реалистично-пародийный генератор пригородных домов GoatVille (Goat Simulator):
  // бетонный цоколь 0.5м, спокойная штукатурка с пилястрами и карнизом, скатная крыша со свесами 0.4м,
  // водостоками и кирпичным дымоходом, объёмные окна с тёмным стеклом 0x243442 и бетонное крыльцо со ступеньками и козырьком!
  const GOATVILLE_FACADE_CYCLE = ['cream', 'greyBlue', 'sand'];
  let goatHouseCounter = 0;

  function createGoatVilleHouse(x, z, yaw, {
    w = 9.8,
    h = 5.0,
    dep = 8.4,
    facadeTone = null,    // 'cream' | 'greyBlue' | 'sand' | 'barn' | 'garage'
    roofKind = 'terracotta', // 'terracotta' | 'slate' | 'shedIron'
    floors = 1,
    acornIdx = -1,
  } = {}) {
    noTreeZones.push({ x, z, r: Math.max(w, dep) * 0.62, isBuilding: true });
    buildingFootprints.push({
      cx: x,
      cz: z,
      hx: w * 0.5 + 0.65,
      hz: dep * 0.5 + 1.85,
      cosY: Math.cos(yaw),
      sinY: Math.sin(yaw),
    });
    yardTreeCenters.push({ x, z, rMin: Math.max(w, dep) * 0.72 + 2.2, rMax: Math.max(w, dep) * 0.72 + 11.5 });
    const gy = getTerrainHeight(x, z);
    const pbrMats = getWorldPBRMaterials();

    const tone = facadeTone || GOATVILLE_FACADE_CYCLE[goatHouseCounter++ % GOATVILLE_FACADE_CYCLE.length];
    const isBarn = (tone === 'barn');
    const isGarage = (tone === 'garage');

    const wallMat = isBarn
      ? loadDiffuseMaterial('plastered_wall_02_diff_1k.jpg', 2.4, 1.8, { fallbackMap: texPlaza, color: 0x9f3f38, side: THREE.DoubleSide })
      : isGarage
        ? pbrMats.siloWall
        : (tone === 'greyBlue' ? pbrMats.plasterGreyBlue : (tone === 'sand' ? pbrMats.plasterSand : pbrMats.plasterCream));

    const roofMat = (roofKind === 'shedIron' || isBarn || isGarage)
      ? pbrMats.shedRoofIron
      : (roofKind === 'slate' ? pbrMats.roofBlue : pbrMats.roofTerracotta);

    const plinthMat  = pbrMats.concretePlinth;
    const trimMat    = new THREE.MeshLambertMaterial({ color: 0xf4f1ea });
    const mullionMat = new THREE.MeshLambertMaterial({ color: 0xdad5cc });
    const glassMat   = pbrMats.goatWindowGlass; // Глубокое тёмное стекло 0x243442
    const gutterMat  = pbrMats.metalPlate;      // Водостоки и отливы (metal_plate_diff_1k.jpg)
    const canopyMat  = pbrMats.shedRoofIron;    // Козырёк крыльца (worn_corrugated_iron_diff_1k.jpg)
    const doorMat    = new THREE.MeshLambertMaterial({ color: isBarn ? 0x5c3622 : 0x6f472c });
    const handleMat  = new THREE.MeshLambertMaterial({ color: 0xd4b26a });
    const brickChimMat = new THREE.MeshLambertMaterial({ color: 0x9c493b });

    const plinthH = 0.50;
    const overhang = 0.42; // Свесы крыши выступают за стены на >= 0.4 м
    const ridgeRise = Math.min(3.4, dep * 0.30);
    const eaveY = plinthH + h;
    const ridgeY = eaveY + ridgeRise;

    const g = new THREE.Group();
    g.position.set(x, gy, z);
    g.rotation.y = yaw;

    // 1. Выступающий бетонный фундамент / цоколь высотой 0.5 м (concrete_wall_008_diff_1k.jpg)
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.46, plinthH + 0.16, dep + 0.46), plinthMat);
    plinth.position.y = plinthH * 0.5 - 0.08;
    plinth.castShadow = false;
    plinth.receiveShadow = true;
    g.add(plinth);

    // 2. Основные стены дома (штукатурка plastered_wall_02_diff_1k.jpg)
    const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, dep), wallMat);
    walls.position.y = plinthH + h * 0.5;
    walls.castShadow = true;
    walls.receiveShadow = true;
    g.add(walls);

    // Угловые пилястры по всем 4 углам
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.32, h + 0.06, 0.32), trimMat);
        pil.position.set(sx * (w * 0.5 - 0.08), plinthH + h * 0.5, sz * (dep * 0.5 - 0.08));
        pil.castShadow = false; pil.receiveShadow = true;
        g.add(pil);
      }
    }

    // Горизонтальный карниз под крышей (и межэтажный поясок для двухэтажных домов)
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.30, 0.24, dep + 0.30), trimMat);
    cornice.position.y = eaveY - 0.08;
    cornice.castShadow = false; cornice.receiveShadow = true;
    g.add(cornice);

    if (floors >= 2) {
      const belt = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 0.16, dep + 0.18), trimMat);
      belt.position.y = plinthH + h * 0.50;
      g.add(belt);
    }

    // 3. Скатная крыша с реальными свесами 0.42 м, фронтонами, водостоками и кирпичным дымоходом
    // Фронтоны по бокам (X = ±w/2)
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-dep * 0.5, 0);
    gableShape.lineTo( dep * 0.5, 0);
    gableShape.lineTo(0, ridgeRise);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: w, bevelEnabled: false });
    gableGeo.translate(0, 0, -w * 0.5);
    gableGeo.rotateY(Math.PI / 2);
    const gableMesh = new THREE.Mesh(gableGeo, wallMat);
    gableMesh.position.y = eaveY;
    gableMesh.castShadow = true;
    gableMesh.receiveShadow = true;
    g.add(gableMesh);

    // Две наклонные скатные плиты крыши со свесами по X и Z на 0.42 м
    const halfSpanZ = dep * 0.5 + overhang;
    const slopeAngle = Math.atan2(ridgeRise, dep * 0.5);
    const slopeLen = halfSpanZ / Math.cos(slopeAngle) + 0.16;
    const roofW = w + overhang * 2;
    const roofThick = 0.22;

    for (const side of [-1, 1]) {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(roofW, roofThick, slopeLen), roofMat);
      const midZ = side * (halfSpanZ * 0.5);
      const midY = ridgeY - (halfSpanZ * 0.5) * Math.tan(slopeAngle) + roofThick * 0.45;
      slope.position.set(0, midY, midZ);
      slope.rotation.x = side * slopeAngle;
      slope.castShadow = true;
      slope.receiveShadow = true;
      g.add(slope);

      // Горизонтальный жёлоб водостока по краю свеса (metal_plate_diff_1k.jpg)
      const gutterZ = side * (dep * 0.5 + overhang + 0.04);
      const gutterY = eaveY - overhang * Math.tan(slopeAngle) - 0.04;
      const gutter = new THREE.Mesh(new THREE.BoxGeometry(roofW + 0.08, 0.14, 0.16), gutterMat);
      gutter.position.set(0, gutterY, gutterZ);
      g.add(gutter);

      // Вертикальная водосточная труба у правого/левого угла
      const pipeH = Math.max(1.2, gutterY - 0.15);
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, pipeH, 6), gutterMat);
      pipe.position.set(side * (w * 0.5 + 0.10), pipeH * 0.5 + 0.15, side * (dep * 0.5 + 0.08));
      g.add(pipe);
    }

    // Конёк крыши
    const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(roofW + 0.06, 0.20, 0.34), gutterMat);
    ridgeCap.position.set(0, ridgeY + 0.12, 0);
    g.add(ridgeCap);

    // Кирпичный дымоход с бетонным оголовком
    if (!isGarage) {
      const chimH = 2.1;
      const chim = new THREE.Mesh(new THREE.BoxGeometry(0.95, chimH, 0.95), brickChimMat);
      chim.position.set(w * 0.24, ridgeY + 0.18, -dep * 0.14);
      chim.castShadow = false; chim.receiveShadow = true;
      const chimCap = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.16, 1.16), plinthMat);
      chimCap.position.set(w * 0.24, ridgeY + 0.18 + chimH * 0.5 + 0.08, -dep * 0.14);
      g.add(chim, chimCap);
    }

    // 4. Объёмные окна с выступающей белой рамой, подоконником, тонким переплётом и глубоким тёмным стеклом (0x243442)
    function makeVolumetricWindow(winW = 1.45, winH = 1.42) {
      const wg = new THREE.Group();
      const ft = 0.11; // толщина рамы
      const fd = 0.14; // глубина выноса рамы

      // Глубокое тёмное стекло чуть утоплено внутрь рамы (z = 0.03)
      const pane = new THREE.Mesh(new THREE.BoxGeometry(winW - 0.04, winH - 0.04, 0.04), glassMat);
      pane.position.z = 0.03;
      // Тонкий переплёт
      const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.055, winH - 0.04, 0.04), mullionMat);
      vBar.position.z = 0.065;
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(winW - 0.04, 0.055, 0.04), mullionMat);
      hBar.position.set(0, winH * 0.10, 0.075);

      // Выступающая белая рама (4 стороны) + выступающий подоконник
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(winW + ft * 2, ft, fd), trimMat);
      topBar.position.set(0, winH * 0.5 + ft * 0.5, fd * 0.5);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(winW + ft * 2.8, ft * 1.35, fd + 0.12), trimMat);
      sill.position.set(0, -winH * 0.5 - ft * 0.55, (fd + 0.12) * 0.5);
      const leftBar = new THREE.Mesh(new THREE.BoxGeometry(ft, winH, fd), trimMat);
      leftBar.position.set(-winW * 0.5 - ft * 0.5, 0, fd * 0.5);
      const rightBar = new THREE.Mesh(new THREE.BoxGeometry(ft, winH, fd), trimMat);
      rightBar.position.set(winW * 0.5 + ft * 0.5, 0, fd * 0.5);

      wg.add(pane, vBar, hBar, topBar, sill, leftBar, rightBar);
      return wg;
    }

    const winFloorYs = floors >= 2
      ? [plinthH + 1.85, plinthH + h * 0.5 + 1.75]
      : [plinthH + Math.min(2.35, h * 0.50)];

    // Передняя и задняя стены (Z = ±dep/2)
    const frontXs = w >= 8.5 ? [-w * 0.31, w * 0.31] : [-w * 0.28, w * 0.28];
    for (let fIdx = 0; fIdx < winFloorYs.length; fIdx++) {
      const wy = winFloorYs[fIdx];
      for (const wx of frontXs) {
        const wF = makeVolumetricWindow();
        wF.position.set(wx, wy, dep * 0.5 + 0.01);
        g.add(wF);

        const wB = makeVolumetricWindow();
        wB.position.set(wx, wy, -dep * 0.5 - 0.01);
        wB.rotation.y = Math.PI;
        g.add(wB);
      }
      // Верхнее центральное окно над крыльцом у 2-этажных домов
      if (fIdx >= 1) {
        const wTopMid = makeVolumetricWindow(1.35, 1.32);
        wTopMid.position.set(0, wy, dep * 0.5 + 0.01);
        g.add(wTopMid);
      }
    }
    // Боковые стены (X = ±w/2)
    const sideZs = dep >= 8.5 ? [-dep * 0.24, dep * 0.24] : [0];
    for (const wy of winFloorYs) {
      for (const wz of sideZs) {
        const wR = makeVolumetricWindow();
        wR.position.set(w * 0.5 + 0.01, wy, wz);
        wR.rotation.y = Math.PI / 2;
        g.add(wR);

        const wL = makeVolumetricWindow();
        wL.position.set(-w * 0.5 - 0.01, wy, wz);
        wL.rotation.y = -Math.PI / 2;
        g.add(wL);
      }
    }

    // 5. Объёмная входная дверь + бетонное крыльцо со ступеньками и козырьком спереди (Z = +dep/2)
    const doorW = isBarn ? 2.4 : 1.48;
    const doorH = isBarn ? 3.2 : 2.38;
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.26, doorH + 0.18, 0.16), trimMat);
    doorFrame.position.set(0, plinthH + doorH * 0.5 + 0.04, dep * 0.5 + 0.06);
    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.10), doorMat);
    doorLeaf.position.set(0, plinthH + doorH * 0.5, dep * 0.5 + 0.10);
    const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(doorW * 0.55, doorH * 0.30, 0.04), glassMat);
    doorGlass.position.set(0, plinthH + doorH * 0.68, dep * 0.5 + 0.15);
    const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.12), handleMat);
    doorHandle.position.set(doorW * 0.34, plinthH + doorH * 0.45, dep * 0.5 + 0.18);
    g.add(doorFrame, doorLeaf, doorGlass, doorHandle);

    // Бетонное крыльцо + 2 ступеньки + козырёк со стойками
    const porchW = Math.max(2.9, doorW + 1.4);
    const porchD = 1.65;
    const porchZ = dep * 0.5 + porchD * 0.5 + 0.16;
    const porchDeck = new THREE.Mesh(new THREE.BoxGeometry(porchW, plinthH, porchD), plinthMat);
    porchDeck.position.set(0, plinthH * 0.5, porchZ);
    porchDeck.receiveShadow = true;
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(porchW - 0.2, plinthH * 0.52, 0.62), plinthMat);
    step1.position.set(0, plinthH * 0.26, porchZ + porchD * 0.5 + 0.30);
    step1.receiveShadow = true;
    g.add(porchDeck, step1);

    const canopyY = plinthH + doorH + 0.46;
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(porchW + 0.4, 0.14, porchD + 0.55), canopyMat);
    canopy.position.set(0, canopyY, porchZ + 0.05);
    canopy.rotation.x = 0.16;
    canopy.receiveShadow = true;
    g.add(canopy);

    for (const psx of [-porchW * 0.44, porchW * 0.44]) {
      const colH = canopyY - plinthH - 0.14;
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.14, colH, 0.14), trimMat);
      col.position.set(psx, plinthH + colH * 0.5, porchZ + porchD * 0.42);
      g.add(col);
    }

    scene.add(g);

    // 6. Точные статические коллизии (CANNON.Body, mass: 0) для стен, скатной крыши и крыльца!
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const toWorld = (lx, ly, lz) => new CANNON.Vec3(
      x + lx * cosY + lz * sinY,
      gy + ly,
      z - lx * sinY + lz * cosY
    );

    // 6a) Стены и фундамент дома
    const wallBodyH = plinthH + h;
    const wallBody = new CANNON.Body({
      mass: 0,
      type: CANNON.Body.STATIC,
      material: matWorld,
      position: toWorld(0, wallBodyH * 0.5, 0),
    });
    wallBody.quaternion.setFromEuler(0, yaw, 0);
    wallBody.addShape(new CANNON.Box(new CANNON.Vec3(w * 0.5 + 0.18, wallBodyH * 0.5, dep * 0.5 + 0.18)));
    wallBody.updateBoundingRadius(); wallBody.updateAABB();
    world.addBody(wallBody);

    coveredCarColliders.push({
      cx: x,
      cz: z,
      minY: gy,
      maxY: gy + wallBodyH,
      hx: w * 0.5 + 0.18,
      hz: dep * 0.5 + 0.18,
      cosY,
      sinY,
    });

    // 6b) Два ската крыши (можно бегать и прыгать по крыше!)
    for (const side of [-1, 1]) {
      const midZ = side * (halfSpanZ * 0.5);
      const midY = ridgeY - (halfSpanZ * 0.5) * Math.tan(slopeAngle) + roofThick * 0.45;
      const qRoof = new CANNON.Quaternion().setFromEuler(0, yaw, 0)
        .mult(new CANNON.Quaternion().setFromEuler(side * slopeAngle, 0, 0));
      const roofBody = new CANNON.Body({
        mass: 0,
        type: CANNON.Body.STATIC,
        material: matWorld,
        position: toWorld(0, midY, midZ),
        quaternion: qRoof,
      });
      roofBody.addShape(new CANNON.Box(new CANNON.Vec3(roofW * 0.5, roofThick * 0.5, slopeLen * 0.5)));
      roofBody.updateBoundingRadius(); roofBody.updateAABB();
      world.addBody(roofBody);
    }

    // 6c) Бетонное крыльцо + ступенька + козырёк (CANNON.Body, mass: 0)
    const porchBody = new CANNON.Body({
      mass: 0,
      type: CANNON.Body.STATIC,
      material: matWorld,
      position: toWorld(0, plinthH * 0.5, porchZ),
    });
    porchBody.quaternion.setFromEuler(0, yaw, 0);
    porchBody.addShape(new CANNON.Box(new CANNON.Vec3(porchW * 0.5, plinthH * 0.5, porchD * 0.5)));
    porchBody.addShape(
      new CANNON.Box(new CANNON.Vec3((porchW - 0.2) * 0.5, plinthH * 0.26, 0.31)),
      new CANNON.Vec3(0, -plinthH * 0.24, porchD * 0.5 + 0.30)
    );
    porchBody.updateBoundingRadius(); porchBody.updateAABB();
    world.addBody(porchBody);

    const canopyBody = new CANNON.Body({
      mass: 0,
      type: CANNON.Body.STATIC,
      material: matWorld,
      position: toWorld(0, canopyY, porchZ + 0.05),
      quaternion: new CANNON.Quaternion().setFromEuler(0, yaw, 0).mult(new CANNON.Quaternion().setFromEuler(0.16, 0, 0)),
    });
    canopyBody.addShape(new CANNON.Box(new CANNON.Vec3((porchW + 0.4) * 0.5, 0.08, (porchD + 0.55) * 0.5)));
    canopyBody.updateBoundingRadius(); canopyBody.updateAABB();
    world.addBody(canopyBody);

    if (acornIdx >= 0 && roofHeightHooks.has(acornIdx)) {
      roofHeightHooks.get(acornIdx)(gy + ridgeY + 0.95);
    }

    return { mesh: g, body: wallBody, ridgeWorldY: gy + ridgeY, eaveWorldY: gy + eaveY };
  }

  function createCottage(x, z, yaw, wallTex, roofTex, w = 9.5, h = 5.2, dep = 8.2) {
    return createGoatVilleHouse(x, z, yaw, { w, h, dep });
  }

  function createGlbHouse(filename, x, z, yaw, targetSize, wallTex, roofTex, fw = 9.5, fh = 5.2, fdep = 8.2, acornIdx = -1, wallKind = null) {
    // Заменяем мультяшные кубики Kenney building-*.glb на аккуратные пригородные дома GoatVille!
    const isBigBarn = (acornIdx === 3) || /building-t/i.test(filename);
    const isGarageBuilding = (x > 120 && /building-k/i.test(filename));
    const isTwoStory = !isBigBarn && !isGarageBuilding && (fw >= 9.6 || targetSize >= 11.0);
    const finalH = isBigBarn ? Math.max(6.8, fh) : (isTwoStory ? 6.6 : Math.max(4.6, fh));
    const roofKind = isBigBarn || isGarageBuilding
      ? 'shedIron'
      : (roofTex === roofBlue || roofTex === roofViolet ? 'slate' : 'terracotta');
    const tone = isBigBarn ? 'barn' : (isGarageBuilding ? 'garage' : wallKind);
    return createGoatVilleHouse(x, z, yaw, {
      w: fw,
      h: finalH,
      dep: fdep,
      facadeTone: tone,
      roofKind,
      floors: isTwoStory ? 2 : 1,
      acornIdx,
    });
  }

  function createFallbackWaterTower(x, z) {
    noTreeZones.push({ x, z, r: 9.0 });
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const pbrMats = getWorldPBRMaterials();
    const wallMat = pbrMats.siloWall;
    const roofMat = pbrMats.siloRoof;
    for (const sx of [-2.1, 2.1]) {
      for (const sz of [-2.1, 2.1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 10.5, 8), wallMat);
        leg.position.set(sx, 5.25, sz); leg.castShadow = true; leg.receiveShadow = true;
        g.add(leg);
      }
    }
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 4.2, 14), wallMat);
    tank.position.y = 12.2; tank.castShadow = true; tank.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(3.6, 2.2, 14), roofMat);
    cap.position.y = 15.2; cap.castShadow = true;
    g.add(tank, cap);
    scene.add(g);
    const body = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: matWorld, position: new CANNON.Vec3(x, 8.0, z) });
    body.addShape(new CANNON.Box(new CANNON.Vec3(3.0, 8.0, 3.0)));
    body.updateBoundingRadius(); body.updateAABB();
    world.addBody(body);
    const obb = { cx: x, cz: z, minY: 0, maxY: 16.0, hx: 3.0, hz: 3.0, cosY: 1, sinY: 0 };
    coveredCarColliders.push(obb);
    return { mesh: g, body, obb };
  }

  function createFallbackContainer(x, z, yaw, colorHex = 0xd94b38, yBase = 0) {
    noTreeZones.push({ x, z, r: 6.5 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.9, 7.6), getWorldPBRMaterials().metalContainer(colorHex));
    m.position.set(x, yBase + 1.45, z); m.rotation.y = yaw;
    m.castShadow = false; m.receiveShadow = true;
    scene.add(m);
    const body = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: matWorld, position: new CANNON.Vec3(x, yBase + 1.45, z) });
    body.quaternion.setFromEuler(0, yaw, 0);
    body.addShape(new CANNON.Box(new CANNON.Vec3(1.5, 1.45, 3.8)));
    body.updateBoundingRadius(); body.updateAABB();
    world.addBody(body);
    const obb = { cx: x, cz: z, minY: yBase, maxY: yBase + 2.9, hx: 1.5, hz: 3.8, cosY: Math.cos(yaw), sinY: Math.sin(yaw) };
    coveredCarColliders.push(obb);
    return { mesh: m, body, obb };
  }

  function createFallbackTank(x, z, yaw = 0) {
    noTreeZones.push({ x, z, r: 6.0 });
    const pbrMats = getWorldPBRMaterials();
    const g = new THREE.Group();
    g.position.set(x, 0, z); g.rotation.y = yaw;
    const bodyMesh = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 5.2, 16), pbrMats.siloWall);
    bodyMesh.position.y = 2.6; bodyMesh.castShadow = false; bodyMesh.receiveShadow = true;
    const coneRoof = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.1, 16), pbrMats.siloRoof);
    coneRoof.position.y = 6.2; coneRoof.castShadow = false; coneRoof.receiveShadow = true;
    g.add(bodyMesh, coneRoof);
    scene.add(g);
    const body = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: matWorld, position: new CANNON.Vec3(x, 3.4, z) });
    body.quaternion.setFromEuler(0, yaw, 0);
    body.addShape(new CANNON.Box(new CANNON.Vec3(2.3, 3.4, 2.3)));
    body.updateBoundingRadius(); body.updateAABB();
    world.addBody(body);
    const obb = { cx: x, cz: z, minY: 0, maxY: 6.8, hx: 2.3, hz: 2.3, cosY: Math.cos(yaw), sinY: Math.sin(yaw) };
    coveredCarColliders.push(obb);
    return { mesh: g, body, obb };
  }

  // Фирменные синие круглые батуты с чёрной рамой (Coffee Stain Studios / Goat Simulator)
  const texBlueTrampoline = makeSoftTex(256, (ctx, s) => {
    const cx = s / 2, cy = s / 2;
    ctx.fillStyle = '#1d6ce0';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#6eb4ff'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(cx, cy, 88, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(cx, cy, 42, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy); ctx.lineTo(cx + 24, cy);
    ctx.moveTo(cx, cy - 24); ctx.lineTo(cx, cy + 24);
    ctx.stroke();
  });
  const trampolineRubberMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    map: texBlueTrampoline,
  });
  const trampolineMetalMat = new THREE.MeshLambertMaterial({
    color: 0x1a1c22,
  });
  // Светлый бетон для рамп, тротуаров и пола скейт-парка (./textures/concrete_wall_008_diff_1k.jpg, color: 0xdce0e4)
  const skateRampConcreteMat = loadDiffuseMaterial('concrete_wall_008_diff_1k.jpg', 2, 3, {
    fallbackMap: texConcrete,
    color: 0xdce0e4,
  });
  const rampMetalPlateMat = loadDiffuseMaterial('metal_plate_diff_1k.jpg', 3, 1, {
    fallbackMap: texConcrete,
    color: 0xb8c2cc,
  });
  // Светлое дерево для бортиков и перил скейт-парка (Planks039, color: 0xdba972, без тёмных aoMap/metalnessMap)
  const skateWoodRailMat = loadPBRMaterial('Planks039_1K-JPG', 3, 1, {
    fallbackMap: texCrate,
    fallbackRoughness: 0.78,
    roughness: 0.78,
    metalness: 0.0,
    color: 0xdba972,
    useNormal: false,
    useRoughness: false,
    useMetalness: false,
  });
  // Яркий окрашенный металл для перил и бортиков (синий 0x3b82f6 и янтарный 0xf59e0b, без тёмных aoMap/metalnessMap)
  const skateMetalBlueMat = makeLightMat({
    color: 0x3b82f6,
    roughness: 0.36,
    metalness: 0.22,
    envMapIntensity: 1.1,
  });
  const skateMetalAmberMat = makeLightMat({
    color: 0xf59e0b,
    roughness: 0.36,
    metalness: 0.22,
    envMapIntensity: 1.1,
  });
  const skateRailMetalMat = skateMetalBlueMat;

  const rampWoodMat = loadPBRMaterial('Planks039_1K-JPG', 2, 3, {
    fallbackMap: texCrate,
    fallbackRoughness: 0.80,
    roughness: 0.80,
    metalness: 0.0,
    color: 0xdba972,
    useNormal: false,
    useRoughness: false,
    useMetalness: false,
  });
  const rampBaseConcreteMat = loadDiffuseMaterial('concrete_wall_008_diff_1k.jpg', 1, 1, {
    fallbackMap: texConcrete,
    roughness: 0.78,
    metalness: 0.02,
    envMapIntensity: 1.05,
    color: 0xd8dce0,
  });

  function createTrampoline(x, z, radius = 2.6, power = 23.5, yBase = 0, onWater = false) {
    noTreeZones.push({ x, z, r: radius + 2.5 });
    const groundY = getTerrainHeight(x, z);
    const surfaceY = onWater ? Math.max(groundY, WATER_LEVEL - 0.08) : groundY;
    const actualYBase = surfaceY + yBase;
    const g = new THREE.Group();
    g.position.set(x, actualYBase, z);

    // Ножки всегда доходят строго до поверхности земли/дна, чтобы батут никогда не висел в воздухе
    const legBottomRel = (groundY - 0.25) - actualYBase;
    const legH = Math.max(0.82, 0.80 - legBottomRel);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, legH, 8), trampolineMetalMat);
      leg.position.set(Math.cos(a) * (radius - 0.25), 0.80 - legH * 0.5, Math.sin(a) * (radius - 0.25));
      leg.castShadow = false; leg.receiveShadow = true;
      g.add(leg);
    }
    const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.26, 10, 24), trampolineMetalMat);
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.82;
    rim.castShadow = false; rim.receiveShadow = true;
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(radius - 0.12, radius - 0.12, 0.14, 24), trampolineRubberMat);
    pad.position.y = 0.80; pad.receiveShadow = true;
    g.add(rim, pad);
    scene.add(g);

    const body = new CANNON.Body({ mass: 0, material: matWorld, position: new CANNON.Vec3(x, actualYBase + 0.45, z) });
    body.addShape(new CANNON.Cylinder(radius + 0.1, radius + 0.1, 0.85, 14));
    world.addBody(body);

    trampolines.push({ x, yBase: actualYBase, z, radius, power, group: g, pad, bounceAnim: 0, cooldowns: new Map() });
  }

  // Промышленный вентилятор-аэротруба (поднимает хряка на 25–30м для планирования в рэгдолле!)
  function createWindTunnelFan(x, yWorld, z, radius = 2.6, liftHeight = 28.0) {
    noTreeZones.push({ x, z, r: radius + 2.5 });
    const pbrMats = getWorldPBRMaterials();
    const housingMat = loadDiffuseMaterial('metal_plate_diff_1k.jpg', 3, 1, {
      fallbackMap: texConcrete,
      color: 0x5c646d,
    });
    const hazardMat = new THREE.MeshLambertMaterial({ color: 0xf2b724 });
    const bladeMat = new THREE.MeshLambertMaterial({ color: 0x262a30 });
    const darkMeshMat = new THREE.MeshLambertMaterial({ color: 0x1b1e24 });

    const g = new THREE.Group();
    g.position.set(x, yWorld, z);

    // Металлическое основание и цилиндрический кожух аэротрубы
    const basePad = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.2, 0.36, radius * 2.2), pbrMats.concretePlinth);
    basePad.position.y = 0.18; basePad.receiveShadow = true;
    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.06, 0.95, 16, 1, true), housingMat);
    shroud.position.y = 0.72; shroud.receiveShadow = true;
    const rimTop = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.16, 8, 20), hazardMat);
    rimTop.rotation.x = Math.PI / 2; rimTop.position.y = 1.18;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.55, 10), darkMeshMat);
    hub.position.y = 0.62;
    g.add(basePad, shroud, rimTop, hub);

    // Вращающиеся 6 широких лопастей
    const blades = new THREE.Group();
    blades.position.y = 0.78;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const bWrap = new THREE.Group();
      bWrap.rotation.y = a;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.86, 0.08, 0.48), bladeMat);
      blade.position.set(radius * 0.48, 0, 0);
      blade.rotation.x = 0.38;
      bWrap.add(blade);
      blades.add(bWrap);
    }
    g.add(blades);

    // Полупрозрачный восходящий воздушный столб и кольца потока (анимируются в updateWorldMechanics)
    const airRingMats = [];
    const airRings = [];
    for (let r = 0; r < 4; r++) {
      const rm = new THREE.MeshBasicMaterial({
        color: 0xd9f6ff,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 0.52, radius * 0.78, 18), rm);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 1.5 + (r / 4) * liftHeight;
      g.add(ring);
      airRings.push(ring);
      airRingMats.push(rm);
    }
    scene.add(g);

    // Статический коллайдер под базой вентилятора (хряк может встать на него и взлететь!)
    const fanBody = new CANNON.Body({
      mass: 0,
      type: CANNON.Body.STATIC,
      material: matWorld,
      position: new CANNON.Vec3(x, yWorld + 0.48, z),
    });
    fanBody.addShape(new CANNON.Cylinder(radius + 0.12, radius + 0.16, 0.92, 12));
    fanBody.updateBoundingRadius(); fanBody.updateAABB();
    world.addBody(fanBody);

    windTunnelFans.push({
      x,
      y: yWorld,
      z,
      radius,
      liftHeight,
      group: g,
      blades,
      airRings,
      airRingMats,
      particleTimer: 0,
      trickCooldown: 0,
    });
  }

  // Высокий жёлтый башенный кран на стройплощадке (для секретного Золотого жёлудя на стреле!)
  function createTowerCrane(x, z, yaw = 0) {
    noTreeZones.push({ x, z, r: 9.0 });
    const gy = getTerrainHeight(x, z);
    const craneYellow = new THREE.MeshLambertMaterial({ color: 0xe6a817 });
    const craneSteel  = getWorldPBRMaterials().metalPlate;
    const craneDark   = new THREE.MeshLambertMaterial({ color: 0x2d3238 });
    const craneGlass  = getWorldPBRMaterials().goatWindowGlass;

    const g = new THREE.Group();
    g.position.set(x, gy, z);
    g.rotation.y = yaw;

    // Бетонный противовес-фундамент
    const base = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.4, 5.2), getWorldPBRMaterials().concretePlinth);
    base.position.y = 0.7; base.receiveShadow = true;
    g.add(base);

    // Вертикальная решётчатая башня крана высотой 23.5 м (4 стойки + перекладины)
    const mastH = 23.5;
    for (const sx of [-1.1, 1.1]) {
      for (const sz of [-1.1, 1.1]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.24, mastH, 0.24), craneYellow);
        col.position.set(sx, 1.4 + mastH * 0.5, sz);
        g.add(col);
      }
    }
    for (let y = 3.0; y <= mastH + 1.0; y += 3.2) {
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.18, 0.18), craneYellow);
      b1.position.set(0, y, 1.1);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.18, 0.18), craneYellow);
      b2.position.set(0, y, -1.1);
      const b3 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 2.3), craneYellow);
      b3.position.set(1.1, y, 0);
      const b4 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 2.3), craneYellow);
      b4.position.set(-1.1, y, 0);
      g.add(b1, b2, b3, b4);
    }

    // Кабина крановщика на высоте 22.8 м
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.6, 2.6), craneYellow);
    cab.position.set(0, 23.2, 1.8);
    const cabWin = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.4, 0.12), craneGlass);
    cabWin.position.set(0, 23.4, 3.12);
    g.add(cab, cabWin);

    // Горизонтальная стрела крана (вылет 18м влево/вперёд по -X, противовес 7м по +X)
    const jibY = 24.4;
    const jibLen = 26.0;
    const jib = new THREE.Mesh(new THREE.BoxGeometry(jibLen, 1.25, 1.9), craneYellow);
    jib.position.set(-5.5, jibY, 0);
    const catwalk = new THREE.Mesh(new THREE.BoxGeometry(jibLen, 0.16, 2.1), craneSteel);
    catwalk.position.set(-5.5, jibY + 0.68, 0);
    const counterWeight = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 2.4), craneDark);
    counterWeight.position.set(6.2, jibY, 0);
    // Оголовок и тросы
    const apex = new THREE.Mesh(new THREE.ConeGeometry(1.4, 4.2, 4), craneYellow);
    apex.position.set(0, jibY + 2.6, 0);
    const hookCable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 13.5, 6), craneDark);
    hookCable.position.set(-15.5, jibY - 6.8, 0);
    const hookBlock = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.1, 0.7), craneDark);
    hookBlock.position.set(-15.5, jibY - 13.6, 0);
    g.add(jib, catwalk, counterWeight, apex, hookCable, hookBlock);
    scene.add(g);

    // Коллайдеры фундамента, мачты и верхней площадки-стрелы (хряк может приземлиться и пробежать по стреле крана!)
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    const toW = (lx, ly, lz) => new CANNON.Vec3(x + lx * cosY + lz * sinY, gy + ly, z - lx * sinY + lz * cosY);

    const mastBody = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: matWorld, position: toW(0, 12.6, 0) });
    mastBody.quaternion.setFromEuler(0, yaw, 0);
    mastBody.addShape(new CANNON.Box(new CANNON.Vec3(2.6, 0.7, 2.6)), new CANNON.Vec3(0, -11.9, 0));
    mastBody.addShape(new CANNON.Box(new CANNON.Vec3(1.25, 12.2, 1.25)), new CANNON.Vec3(0, 0.4, 0));
    mastBody.updateBoundingRadius(); mastBody.updateAABB();
    world.addBody(mastBody);

    const jibBody = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: matWorld, position: toW(-5.5, jibY + 0.1, 0) });
    jibBody.quaternion.setFromEuler(0, yaw, 0);
    jibBody.addShape(new CANNON.Box(new CANNON.Vec3(jibLen * 0.5, 0.72, 1.15)));
    jibBody.updateBoundingRadius(); jibBody.updateAABB();
    world.addBody(jibBody);

    coveredCarColliders.push({
      cx: x + (-5.5) * cosY, cz: z - (-5.5) * sinY,
      minY: gy + jibY - 0.62, maxY: gy + jibY + 0.82,
      hx: jibLen * 0.5, hz: 1.15, cosY, sinY,
    });
  }

  // Строит рампу/трамплин из бетона (Concrete042C) или досок (Planks039) с металлическими бортиками (Metal041B)
  // и массивным монолитным бетонным основанием, уходящим глубоко в землю (ни одна рампа не висит в воздухе!)
  function createRamp(x, z, yaw, width = 6.2, length = 8.6, angle = 0.35, yBase = 0, surfaceKind = 'concrete', onWaterPier = false) {
    noTreeZones.push({ x, z, r: Math.max(width, length) * 0.85 });
    const rawGroundY = getTerrainHeight(x, z);
    const refSurfaceY = onWaterPier ? 0.0 : rawGroundY;
    const actualYBase = refSurfaceY + yBase;
    const thickness = 0.52;
    const cy = actualYBase + (length / 2) * Math.sin(angle) - (thickness / 2) * Math.cos(angle) - 0.03;
    const rg = new THREE.Group();
    rg.position.set(x, 0, z);
    rg.rotation.y = yaw;

    const useWoodDeck = (surfaceKind === 'wood');
    const isSkateStyle = (surfaceKind === 'skate');
    const deckMat = useWoodDeck ? rampWoodMat : skateRampConcreteMat;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(width, thickness, length), deckMat);
    deck.position.y = cy; deck.rotation.x = angle;
    deck.castShadow = false; deck.receiveShadow = true;
    rg.add(deck);

    // Бортики и перила: светлое дерево (Planks039 0xdba972) + яркие металлические трубы (0x3b82f6 и 0xf59e0b)
    const curbMat = isSkateStyle ? skateWoodRailMat : rampMetalPlateMat;
    [-1, 1].forEach((sideSign) => {
      const sx = sideSign * (width / 2 + 0.11);
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.62, length), curbMat);
      curb.position.set(sx, cy + 0.22, 0);
      curb.rotation.x = angle;
      curb.castShadow = false; curb.receiveShadow = true;
      rg.add(curb);

      const railMat = sideSign < 0 ? skateMetalBlueMat : skateMetalAmberMat;
      const topRail = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, length + 0.08, 8), railMat);
      topRail.rotation.x = Math.PI / 2 + angle;
      topRail.position.set(sx, cy + 0.56, 0);
      topRail.castShadow = false; topRail.receiveShadow = true;
      rg.add(topRail);
    });

    // Массивное светлое бетонное основание-клин (concrete_wall_008), уходящее прямо в землю на 0.55м ниже рельефа
    const zLow = (length / 2) * Math.cos(angle);
    const zHigh = -(length / 2) * Math.cos(angle);
    const yLowTop = cy - (length / 2) * Math.sin(angle) + 0.08;
    const yHighTop = cy + (length / 2) * Math.sin(angle) - 0.04;
    const yFloor = Math.min(rawGroundY, refSurfaceY) - 0.55;

    const wedgeShape = new THREE.Shape();
    wedgeShape.moveTo(zLow, yFloor);
    wedgeShape.lineTo(zHigh, yFloor);
    wedgeShape.lineTo(zHigh, yHighTop);
    wedgeShape.lineTo(zLow, Math.max(yFloor + 0.12, yLowTop));
    wedgeShape.closePath();

    const baseWidth = Math.max(0.4, width - 0.08);
    const wedgeGeo = new THREE.ExtrudeGeometry(wedgeShape, { depth: baseWidth, bevelEnabled: false });
    wedgeGeo.translate(0, 0, -baseWidth / 2);
    wedgeGeo.rotateY(-Math.PI / 2);
    const wUv = wedgeGeo.attributes.uv;
    if (wUv) {
      for (let i = 0; i < wUv.count; i++) {
        wUv.setXY(i, wUv.getX(i) * 0.24, wUv.getY(i) * 0.24);
      }
      wUv.needsUpdate = true;
    }
    const baseMesh = new THREE.Mesh(wedgeGeo, rampBaseConcreteMat);
    baseMesh.castShadow = false;
    baseMesh.receiveShadow = true;
    rg.add(baseMesh);

    scene.add(rg);

    // Физика рампы: наклонное полотно + твёрдые физические борта с обеих сторон
    const qFinal = new CANNON.Quaternion().setFromEuler(0, yaw, 0).mult(new CANNON.Quaternion().setFromEuler(angle, 0, 0));
    const body = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: matWorld, position: new CANNON.Vec3(x, cy, z), quaternion: qFinal });
    body.addShape(new CANNON.Box(new CANNON.Vec3(width / 2, thickness / 2, length / 2)));
    body.addShape(new CANNON.Box(new CANNON.Vec3(0.14, 0.36, length / 2)), new CANNON.Vec3(-width / 2 - 0.11, 0.24, 0));
    body.addShape(new CANNON.Box(new CANNON.Vec3(0.14, 0.36, length / 2)), new CANNON.Vec3( width / 2 + 0.11, 0.24, 0));
    body.updateBoundingRadius();
    body.updateAABB();
    world.addBody(body);

    // Твёрдые ступенчатые блоки под бетонным основанием рампы (строго ниже полотна),
    // чтобы хряк не мог зайти внутрь рампы сбоку или сзади!
    const cosYaw = Math.cos(yaw);
    const sinYaw = Math.sin(yaw);
    const stepCount = 3;
    const spanZ = zLow - zHigh;
    const sliceLen = spanZ / stepCount;
    for (let s = 0; s < stepCount; s++) {
      const zA = zHigh + s * sliceLen;
      const zB = zA + sliceLen;
      const zMid = (zA + zB) * 0.5;
      // Высота нижнего края наклонного полотна в точке zB (минимальная на этом срезе)
      const fracB = (zLow - zB) / Math.max(0.01, spanZ);
      const topY = yLowTop + fracB * (yHighTop - yLowTop) - 0.26;
      const blockH = topY - yFloor;
      if (blockH < 0.45) continue;
      const wx = x + zMid * sinYaw;
      const wz = z + zMid * cosYaw;
      const wy = yFloor + blockH * 0.5;
      const underBody = new CANNON.Body({
        mass: 0,
        type: CANNON.Body.STATIC,
        material: matWorld,
        position: new CANNON.Vec3(wx, wy, wz),
      });
      underBody.quaternion.setFromEuler(0, yaw, 0);
      underBody.addShape(new CANNON.Box(new CANNON.Vec3(baseWidth * 0.5, blockH * 0.5, sliceLen * 0.5)));
      underBody.updateBoundingRadius();
      underBody.updateAABB();
      world.addBody(underBody);
    }
  }

  const wallPlasterWarm  = makePlasterWallTex('#ffe5a8', '#d9b56c');
  const wallPlasterCream = makePlasterWallTex('#f7ebd7', '#cbb899');
  const wallPlasterBlue  = makePlasterWallTex('#c2e8ff', '#87bee0');
  const wallWoodPeach    = makeWoodWallTex('#f2b68d', '#a6653c', '#ffd0ad');
  const wallWoodMint     = makeWoodWallTex('#bfe89c', '#6e9e49', '#daf7be');
  const wallWoodLavender = makeWoodWallTex('#ecc7eb', '#9e689d', '#fadcf9');
  const wallBarnRed      = makeWoodWallTex('#d94136', '#7a1c16', '#f26257', 4, 3);
  const wallWoodSand     = makeWoodWallTex('#f2d494', '#a6823f', '#ffe8b5');

  const roofRed    = makeRoofTileTex('#cf4436', '#7a1f16', '#e86154');
  const roofBlue   = makeRoofTileTex('#3b6fd9', '#1d3e85', '#588cf5');
  const roofGreen  = makeRoofTileTex('#3c994a', '#1d5c26', '#56ba65');
  const roofBrown  = makeRoofTileTex('#8c4a2b', '#4d2310', '#ab623f');
  const roofViolet = makeRoofTileTex('#7346bd', '#3f2073', '#9263de');
  const roofDark   = makeRoofTileTex('#4f322a', '#261511', '#6e493e');

  // ==========================================================================
  // БИОМ 1: ЦЕНТР (0, 0) — ДЕРЕВЕНСКАЯ ПЛОЩАДЬ
  // ==========================================================================
  noTreeZones.push({ x: 0, z: 0, r: 34 });
  const plazaMat = loadDiffuseMaterial('concrete_wall_008_diff_1k.jpg', 7, 7, {
    fallbackMap: texPlaza,
    color: 0xdce0e4,
  });
  const plaza = new THREE.Mesh(
    new THREE.CylinderGeometry(20, 20.4, 0.08, 32),
    plazaMat
  );
  plaza.position.y = 0.035; plaza.receiveShadow = true;
  scene.add(plaza);

  // Бетонные тротуары вдоль главных дорог в деревне (concrete_wall_008_diff_1k.jpg, color: 0xdce0e4)
  const sidewalkMat = loadDiffuseMaterial('concrete_wall_008_diff_1k.jpg', 1, 22, {
    fallbackMap: texConcrete,
    color: 0xdce0e4,
  });
  for (const sx of [-5.7, 5.7]) {
    const swNS = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 160), sidewalkMat);
    swNS.rotation.x = -Math.PI / 2; swNS.position.set(sx, 0.028, 0); swNS.receiveShadow = true;
    scene.add(swNS);
  }
  for (const sz of [-5.7, 5.7]) {
    const swEW = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 160), sidewalkMat);
    swEW.rotation.x = -Math.PI / 2; swEW.rotation.z = Math.PI / 2; swEW.position.set(0, 0.026, sz); swEW.receiveShadow = true;
    scene.add(swEW);
  }

  // Чёткие бетонные бордюры (concrete_wall_008_diff_1k.jpg) и придорожные столбики каждые 18 м вдоль всех дорог
  (function createRoadCurbsAndBollards() {
    const curbMat = loadDiffuseMaterial('concrete_wall_008_diff_1k.jpg', 1, 65, {
      fallbackMap: texConcrete,
      color: 0xdce0e4,
    });
    const postWhiteMat = new THREE.MeshLambertMaterial({ color: 0xf4f6f8 });
    const reflectorMat = new THREE.MeshLambertMaterial({ color: 0xf59e0b, emissive: 0x6b3f00 });

    const curbSpecs = [];
    // Север-Юг (разрывы на перекрёстке Z = [-5..+5] и на площади R = 20 м)
    for (const sideX of [-4.72, 4.72]) {
      curbSpecs.push({ x: sideX, z: -107.5, w: 0.28, d: 175 });
      curbSpecs.push({ x: sideX, z:  107.5, w: 0.28, d: 175 });
    }
    // Восток-Запад (разрывы на перекрёстке X = [-5..+5] и на площади R = 20 м)
    for (const sideZ of [-4.72, 4.72]) {
      curbSpecs.push({ x: -107.5, z: sideZ, w: 175, d: 0.28 });
      curbSpecs.push({ x:  107.5, z: sideZ, w: 175, d: 0.28 });
    }

    const curbGeoNS = new THREE.BoxGeometry(0.28, 0.16, 175);
    const curbGeoEW = new THREE.BoxGeometry(175, 0.16, 0.28);
    for (const cs of curbSpecs) {
      const m = new THREE.Mesh(cs.d > cs.w ? curbGeoNS : curbGeoEW, curbMat);
      m.position.set(cs.x, 0.08, cs.z);
      m.receiveShadow = true;
      scene.add(m);
    }

    // Придорожные столбики со светоотражателями каждые 18 м через InstancedMesh
    const bollardCoords = [];
    for (let z = -186; z <= 186; z += 18) {
      if (Math.abs(z) < 22) continue;
      bollardCoords.push({ x: -5.15, z });
      bollardCoords.push({ x:  5.15, z });
    }
    for (let x = -186; x <= 186; x += 18) {
      if (Math.abs(x) < 22) continue;
      bollardCoords.push({ x, z: -5.15 });
      bollardCoords.push({ x, z:  5.15 });
    }

    const postGeo = new THREE.CylinderGeometry(0.085, 0.105, 0.88, 7);
    postGeo.translate(0, 0.44, 0);
    const bandGeo = new THREE.CylinderGeometry(0.092, 0.092, 0.16, 7);
    bandGeo.translate(0, 0.72, 0);

    const postInst = new THREE.InstancedMesh(postGeo, postWhiteMat, bollardCoords.length);
    const bandInst = new THREE.InstancedMesh(bandGeo, reflectorMat, bollardCoords.length);
    postInst.castShadow = false; postInst.receiveShadow = true;
    bandInst.castShadow = false;

    const bDummy = new THREE.Object3D();
    for (let i = 0; i < bollardCoords.length; i++) {
      const bc = bollardCoords[i];
      const gy = getTerrainHeight(bc.x, bc.z);
      bDummy.position.set(bc.x, gy, bc.z);
      bDummy.rotation.set(0, 0, 0);
      bDummy.scale.set(1, 1, 1);
      bDummy.updateMatrix();
      postInst.setMatrixAt(i, bDummy.matrix);
      bandInst.setMatrixAt(i, bDummy.matrix);
    }
    postInst.instanceMatrix.needsUpdate = true;
    bandInst.instanceMatrix.needsUpdate = true;
    scene.add(postInst, bandInst);
  })();

  const houseRoofFanHost = createGlbHouse('building-a.glb',  26, -24, -0.35, 11.5, wallPlasterWarm,  roofRed,    10.0, 5.2, 8.2);
  createGlbHouse('building-b.glb', -28,  24,  2.85, 11.0, wallPlasterBlue,  roofBlue,    9.6, 5.0, 8.0);
  createGlbHouse('building-d.glb',  28,  25, -2.80, 11.5, wallWoodPeach,    roofGreen,  10.0, 5.2, 8.4);
  createGlbHouse('building-h.glb', -46, -12,  1.57, 10.5, wallWoodMint,     roofBrown,   9.5, 5.0, 8.0);
  createGlbHouse('building-k.glb',  46,  14, -1.57, 10.5, wallWoodLavender, roofViolet,  9.5, 5.0, 8.0);
  createGlbHouse('building-o.glb',  44, -22, -1.35, 10.0, wallPlasterCream, roofRed,     9.2, 4.9, 7.8);

  // Промышленный вентилятор-аэротруба на крыше двухэтажного дома (доступен по пожарной лестнице!)
  if (houseRoofFanHost && houseRoofFanHost.ridgeWorldY) {
    createWindTunnelFan(26, houseRoofFanHost.ridgeWorldY - 0.15, -24, 2.4, 28.0);
  }

  // Водонапорная башня (~16м) за северо-западным краем деревни
  placeKenneyModel({
    filename: 'water-tower.glb',
    x: -24,
    z: 14,
    yaw: 0.4,
    targetSize: 16.0,
    scaleMode: 'height',
    pbrStyle: 'water-tower',
    fallbackBuilder: () => createFallbackWaterTower(-24, 14),
  });

  // Морской контейнер за центральным трамплином (можно запрыгивать на крышу!)
  placeKenneyModel({
    filename: 'shipping-container-a.glb',
    x: 16,
    z: -15.5,
    yaw: Math.PI / 2,
    targetSize: 7.8,
    scaleMode: 'maxHoriz',
    pbrStyle: 'container',
    pbrTint: 0xf0c2b8,
    fallbackBuilder: () => createFallbackContainer(16, -15.5, Math.PI / 2, 0xf0c2b8),
  });

  // Цилиндрический силос и мультяшный трактор убраны с площади — центр освобождён под летнее кафе и зону отдыха!
  // Синие пружинящие батуты во дворах домов (нарастающий отскок до 22 м!)
  createTrampoline( 22.0, -13.0, 2.7, 21.0);
  createTrampoline(-26.0, -15.0, 2.8, 21.0);
  createRamp( 14, -4, 0.0, 6.2, 8.6, 0.35);

  // Вышка с горкой в центре: доски Planks039, бетон Concrete042C, металлические бортики Metal041B и монолитные опоры в землю
  (function createTowerWithSlide() {
    const tx = -18, tz = -18, deckH = 9.0, deckW = 5.6;
    noTreeZones.push({ x: -8, z: -22, r: 22 });
    const towerWoodMat = loadPBRMaterial('Planks039_1K-JPG', 2, 2, {
      fallbackMap: texCrate,
      fallbackRoughness: 0.85,
      roughness: 0.85,
      useNormal: true,
      useRoughness: true,
      normalScale: 0.68,
    });
    const stairWoodMat = loadPBRMaterial('Planks039_1K-JPG', 1.5, 6, {
      fallbackMap: texCrate,
      fallbackRoughness: 0.85,
      roughness: 0.85,
      useNormal: true,
      useRoughness: true,
      normalScale: 0.68,
    });
    const slideConcreteMat = loadPBRMaterial('Concrete042C_1K-JPG', 5, 1.5, {
      fallbackMap: texConcrete,
      fallbackRoughness: 0.78,
      roughness: 0.76,
      metalness: 0.05,
      envMapIntensity: 1.25,
      useNormal: true,
      useRoughness: true,
      normalScale: 0.55,
    });
    const sideMetalMat = skateRailMetalMat;

    const tg = new THREE.Group();
    tg.position.set(tx, 0, tz);

    // Монолитный бетонный фундамент под вышкой (уходит в землю)
    const towerBase = new THREE.Mesh(new THREE.BoxGeometry(deckW + 0.8, 0.9, deckW + 0.8), rampBaseConcreteMat);
    towerBase.position.y = 0.0; towerBase.receiveShadow = true;
    tg.add(towerBase);

    const towerPosts = [];
    for (const sx of [-2.3, 2.3]) {
      for (const sz of [-2.3, 2.3]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.46, deckH + 0.4, 0.46), towerWoodMat);
        post.position.set(sx, deckH / 2 - 0.2, sz); post.castShadow = true; post.receiveShadow = true;
        tg.add(post);
        towerPosts.push(post);
      }
    }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.55, deckW), towerWoodMat);
    deck.position.y = deckH; deck.castShadow = true; deck.receiveShadow = true;
    tg.add(deck);
    scene.add(tg);

    // Твёрдые статические CANNON.Body (mass: 0) по мировому Box3 для фундамента и всех 4 опор башни
    addStaticBoxColliderFromMesh(towerBase);
    for (const post of towerPosts) addStaticBoxColliderFromMesh(post);

    const deckBody = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: matWorld, position: new CANNON.Vec3(tx, deckH, tz) });
    deckBody.addShape(new CANNON.Box(new CANNON.Vec3(deckW / 2, 0.28, deckW / 2)));
    deckBody.updateBoundingRadius(); deckBody.updateAABB();
    world.addBody(deckBody);

    // Заездная деревянная лестница с металлическими бортиками и массивным бетонным основанием в землю
    const stairLen = 19.5, stairAng = Math.asin(deckH / stairLen);
    const stairZ = tz - deckW / 2 - (stairLen / 2) * Math.cos(stairAng) + 0.2;
    const stairY = deckH / 2 - 0.15;
    const stairGroup = new THREE.Group();
    stairGroup.position.set(tx, 0, stairZ);
    const stairMesh = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.45, stairLen), stairWoodMat);
    stairMesh.position.y = stairY; stairMesh.rotation.x = -stairAng;
    stairMesh.castShadow = false; stairMesh.receiveShadow = true;
    stairGroup.add(stairMesh);
    for (const sx of [-1.8, 1.8]) {
      const sRail = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.65, stairLen), sideMetalMat);
      sRail.position.set(sx, stairY + 0.28, 0); sRail.rotation.x = -stairAng;
      sRail.castShadow = false; sRail.receiveShadow = true;
      stairGroup.add(sRail);
    }
    // Бетонное основание-клин под заездом (Concrete042C)
    const stHalfZ = (stairLen / 2) * Math.cos(stairAng);
    const stShape = new THREE.Shape();
    stShape.moveTo(-stHalfZ, -0.5);
    stShape.lineTo( stHalfZ, -0.5);
    stShape.lineTo( stHalfZ, deckH - 0.35);
    stShape.lineTo(-stHalfZ, 0.05);
    stShape.closePath();
    const stGeo = new THREE.ExtrudeGeometry(stShape, { depth: 3.3, bevelEnabled: false });
    stGeo.translate(0, 0, -1.65);
    stGeo.rotateY(-Math.PI / 2);
    if (stGeo.attributes.uv) {
      for (let i = 0; i < stGeo.attributes.uv.count; i++) {
        stGeo.attributes.uv.setXY(i, stGeo.attributes.uv.getX(i) * 0.22, stGeo.attributes.uv.getY(i) * 0.22);
      }
      stGeo.attributes.uv.needsUpdate = true;
    }
    const stairBase = new THREE.Mesh(stGeo, rampBaseConcreteMat);
    stairBase.receiveShadow = true;
    stairGroup.add(stairBase);
    scene.add(stairGroup);

    const stairBody = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: matWorld, position: new CANNON.Vec3(tx, stairY, stairZ) });
    stairBody.quaternion.setFromEuler(-stairAng, 0, 0);
    stairBody.addShape(new CANNON.Box(new CANNON.Vec3(1.7, 0.225, stairLen / 2)));
    stairBody.addShape(new CANNON.Box(new CANNON.Vec3(0.12, 0.34, stairLen / 2)), new CANNON.Vec3(-1.8, 0.28, 0));
    stairBody.addShape(new CANNON.Box(new CANNON.Vec3(0.12, 0.34, stairLen / 2)), new CANNON.Vec3( 1.8, 0.28, 0));
    stairBody.updateBoundingRadius(); stairBody.updateAABB();
    world.addBody(stairBody);

    // Ступенчатые твёрдые блоки под бетонным основанием лестницы (строго ниже ступеней)
    for (let s = 0; s < 3; s++) {
      const z0 = -stHalfZ + (s / 3) * (stHalfZ * 2);
      const z1 = -stHalfZ + ((s + 1) / 3) * (stHalfZ * 2);
      const topY = 0.05 + (s / 3) * (deckH - 0.40) - 0.35;
      const bh = topY + 0.5;
      if (bh < 0.45) continue;
      const sb = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: matWorld, position: new CANNON.Vec3(tx, -0.5 + bh * 0.5, stairZ + (z0 + z1) * 0.5) });
      sb.addShape(new CANNON.Box(new CANNON.Vec3(1.65, bh * 0.5, (z1 - z0) * 0.5)));
      sb.updateBoundingRadius(); sb.updateAABB();
      world.addBody(sb);
    }

    // Бетонная горка-спуск с металлическими бортиками (Metal041B) и монолитным бетонным основанием
    const slideLen = 21.5, slideW = 3.5, slideAng = Math.asin((deckH - 0.35) / slideLen);
    const slideX = tx + deckW / 2 + (slideLen / 2) * Math.cos(slideAng) - 0.25;
    const slideY = (deckH + 0.2) / 2;
    const sg = new THREE.Group();
    sg.position.set(slideX, slideY, tz); sg.rotation.z = -slideAng;
    const chuteFloor = new THREE.Mesh(new THREE.BoxGeometry(slideLen, 0.35, slideW), slideConcreteMat);
    chuteFloor.castShadow = false; chuteFloor.receiveShadow = true;
    const wallL = new THREE.Mesh(new THREE.BoxGeometry(slideLen, 0.95, 0.26), sideMetalMat);
    wallL.position.set(0, 0.45, -slideW / 2 - 0.1);
    const wallR = new THREE.Mesh(new THREE.BoxGeometry(slideLen, 0.95, 0.26), sideMetalMat);
    wallR.position.set(0, 0.45,  slideW / 2 + 0.1);
    sg.add(chuteFloor, wallL, wallR);
    scene.add(sg);

    // Монолитное бетонное основание под горкой-спуском (уходит прямо в землю)
    const slHalfX = (slideLen / 2) * Math.cos(slideAng);
    const slShape = new THREE.Shape();
    slShape.moveTo(-slHalfX, -0.5);
    slShape.lineTo( slHalfX, -0.5);
    slShape.lineTo( slHalfX, 0.25);
    slShape.lineTo(-slHalfX, deckH - 0.25);
    slShape.closePath();
    const slGeo = new THREE.ExtrudeGeometry(slShape, { depth: slideW - 0.1, bevelEnabled: false });
    slGeo.translate(0, 0, -(slideW - 0.1) / 2);
    if (slGeo.attributes.uv) {
      for (let i = 0; i < slGeo.attributes.uv.count; i++) {
        slGeo.attributes.uv.setXY(i, slGeo.attributes.uv.getX(i) * 0.22, slGeo.attributes.uv.getY(i) * 0.22);
      }
      slGeo.attributes.uv.needsUpdate = true;
    }
    const slideBase = new THREE.Mesh(slGeo, rampBaseConcreteMat);
    slideBase.position.set(slideX, 0, tz);
    slideBase.receiveShadow = true;
    scene.add(slideBase);

    const slideBody = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: matSlide, position: new CANNON.Vec3(slideX, slideY, tz) });
    slideBody.quaternion.setFromEuler(0, 0, -slideAng);
    slideBody.addShape(new CANNON.Box(new CANNON.Vec3(slideLen / 2, 0.18, slideW / 2)));
    slideBody.addShape(new CANNON.Box(new CANNON.Vec3(slideLen / 2, 0.52, 0.15)), new CANNON.Vec3(0, 0.45, -slideW / 2 - 0.1));
    slideBody.addShape(new CANNON.Box(new CANNON.Vec3(slideLen / 2, 0.52, 0.15)), new CANNON.Vec3(0, 0.45,  slideW / 2 + 0.1));
    slideBody.updateBoundingRadius(); slideBody.updateAABB();
    world.addBody(slideBody);

    // Ступенчатые твёрдые блоки под бетонным основанием горки (чтобы нельзя было пройти внутрь сбоку)
    for (let s = 0; s < 3; s++) {
      const x0 = -slHalfX + (s / 3) * (slHalfX * 2);
      const x1 = -slHalfX + ((s + 1) / 3) * (slHalfX * 2);
      const topY = (deckH - 0.25) - ((s + 1) / 3) * (deckH - 0.50) - 0.35;
      const bh = topY + 0.5;
      if (bh < 0.45) continue;
      const sb = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: matWorld, position: new CANNON.Vec3(slideX + (x0 + x1) * 0.5, -0.5 + bh * 0.5, tz) });
      sb.addShape(new CANNON.Box(new CANNON.Vec3((x1 - x0) * 0.5, bh * 0.5, (slideW - 0.1) * 0.5)));
      sb.updateBoundingRadius(); sb.updateAABB();
      world.addBody(sb);
    }

    slideZone = { xMin: tx + 2.2, xMax: slideX + slideLen * 0.46, zCenter: tz, halfW: slideW * 0.65 };
  })();

  // ==========================================================================
  // БИОМ 2: СЕВЕР (0, -140) — БОЛЬШАЯ ФЕРМА (Амбар, Ветряная мельница, Лабиринт)
  // ==========================================================================
  noTreeZones.push({ x: 0, z: -140, r: 46 });
  // Фермерский двор
  const farmYard = new THREE.Mesh(
    new THREE.CylinderGeometry(32, 33, 0.06, 28),
    makeLightMat({ map: texPlaza, roughness: 0.9 })
  );
  farmYard.position.set(0, 0.02, -140);
  farmYard.receiveShadow = true;
  scene.add(farmYard);

  // Большая ферма (Север): главные здания building-t.glb, building-q.glb + цистерна + ветряк windmill.glb (~16м)
  createGlbHouse('building-t.glb', -16, -152, 0.22, 13.0, wallBarnRed, roofDark, 14.0, 7.2, 10.5, 3);
  createGlbHouse('building-q.glb', -34, -138, 0.65, 10.5, wallWoodPeach, roofBrown, 9.6, 5.2, 8.0);

  placeKenneyModel({
    filename: 'detail-tank-large.glb',
    x: -28,
    z: -156,
    yaw: 0.2,
    targetSize: 7.5,
    scaleMode: 'height',
    pbrStyle: 'silo',
    fallbackBuilder: () => createFallbackTank(-28, -156, 0.2),
  });

  // Металлический фермерский ангар-гараж (стены corrugated_iron_03_diff_1k.jpg, крыша worn_corrugated_iron_diff_1k.jpg)
  (function createFarmHangar() {
    const hx = 28, hz = -132, hw = 10.0, hh = 4.6, hd = 8.0;
    noTreeZones.push({ x: hx, z: hz, r: 9.0 });
    const pbrMats = getWorldPBRMaterials();
    const hg = new THREE.Group();
    hg.position.set(hx, getTerrainHeight(hx, hz), hz);
    hg.rotation.y = -0.35;

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(hw + 0.4, 0.45, hd + 0.4), pbrMats.concretePlinth);
    plinth.position.y = 0.22; plinth.receiveShadow = true;
    const backW = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, 0.35), pbrMats.siloWall);
    backW.position.set(0, 0.4 + hh * 0.5, -hd * 0.5 + 0.18); backW.receiveShadow = true;
    const leftW = new THREE.Mesh(new THREE.BoxGeometry(0.35, hh, hd), pbrMats.siloWall);
    leftW.position.set(-hw * 0.5 + 0.18, 0.4 + hh * 0.5, 0); leftW.receiveShadow = true;
    const rightW = new THREE.Mesh(new THREE.BoxGeometry(0.35, hh, hd), pbrMats.siloWall);
    rightW.position.set(hw * 0.5 - 0.18, 0.4 + hh * 0.5, 0); rightW.receiveShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(hw + 0.9, 0.24, hd + 0.9), pbrMats.shedRoofIron);
    roof.position.set(0, 0.4 + hh + 0.14, 0); roof.rotation.x = 0.08; roof.castShadow = true; roof.receiveShadow = true;
    hg.add(plinth, backW, leftW, rightW, roof);
    scene.add(hg);

    addStaticBoxColliderFromMesh(backW);
    addStaticBoxColliderFromMesh(leftW);
    addStaticBoxColliderFromMesh(rightW);
    addStaticBoxColliderFromMesh(roof);
  })();

  // Ветряк windmill.glb (~16м) покрытый досками Planks039 с мягким fallback на процедурную мельницу
  placeKenneyModel({
    filename: 'windmill.glb',
    x: 16,
    z: -152,
    yaw: 0,
    targetSize: 16.0,
    scaleMode: 'height',
    pbrStyle: 'windmill',
    fallbackBuilder: () => {
      const wx = 16, wz = -152;
      const wg = new THREE.Group();
      wg.position.set(wx, 0, wz);

      const tower = new THREE.Mesh(
        new THREE.CylinderGeometry(2.2, 3.6, 14.5, 12),
        getWorldPBRMaterials().planksWindmill
      );
      tower.position.y = 7.25; tower.castShadow = true; tower.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(2.7, 3.4, 12), stdMat(0x8f3a26, 0.72));
      cap.position.y = 16.0; cap.castShadow = true;
      wg.add(tower, cap);

      const hub = new THREE.Group();
      hub.position.set(0, 12.2, 2.6);
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.65, 10, 8), stdMat(0x52311d, 0.7));
      hub.add(nose);

      const sailWood = stdMat(0x7a4822, 0.8);
      const sailCloth = stdMat(0xfff5dc, 0.85);
      for (let i = 0; i < 4; i++) {
        const blade = new THREE.Group();
        blade.rotation.z = (i * Math.PI) / 2;
        const spar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 10.6, 0.24), sailWood);
        spar.position.y = 5.3; spar.castShadow = false;
        const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.65, 8.2, 0.10), sailCloth);
        cloth.position.set(0.75, 6.1, 0.06); cloth.castShadow = false;
        blade.add(spar, cloth);
        hub.add(blade);
      }
      wg.add(hub);
      scene.add(wg);

      windmillBlades = hub;
      windmillHubWorld.set(wx, 12.2, wz + 2.6);

      const millBody = new CANNON.Body({ mass: 0, material: matWorld, position: new CANNON.Vec3(wx, 7.25, wz) });
      millBody.addShape(new CANNON.Cylinder(2.3, 3.5, 14.5, 10));
      world.addBody(millBody);
      return { mesh: wg, body: millBody };
    },
    onLoaded: (holder, finalSize) => {
      // Ищем узел лопастей в windmill.glb, если он отделён в иерархии
      let foundRotor = null;
      holder.traverse((obj) => {
        if (obj.name && /blade|fan|sail|rotor|prop|wheel/i.test(obj.name)) {
          foundRotor = obj;
        }
      });
      windmillBlades = foundRotor;
      windmillHubWorld.set(16, finalSize.y * 0.74, -152 + finalSize.z * 0.35);
    },
  });

  // Лабиринт из тюков сена на ферме (0, -124)
  (function createHayMaze() {
    const hayWallMat = makeLightMat({
      map: makeWoodWallTex('#e6bf53', '#b58d28', '#f7d877', 4, 2),
      roughness: 0.92,
    });
    const walls = [
      // Внешний контур лабиринта 22x18 (с входом с юга и севера)
      [-6.5, -115, 9, 2.2, 1.8], [ 6.5, -115, 9, 2.2, 1.8],
      [-6.5, -133, 9, 2.2, 1.8], [ 6.5, -133, 9, 2.2, 1.8],
      [-11,  -124, 1.8, 2.2, 18], [ 11, -124, 1.8, 2.2, 18],
      // Внутренние перегородки лабиринта
      [-3.5, -120, 11, 2.2, 1.8],
      [ 3.5, -124, 11, 2.2, 1.8],
      [-3.5, -128, 11, 2.2, 1.8],
    ];
    for (const [hx, hz, hw, hh, hd] of walls) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, hd), hayWallMat);
      m.position.set(hx, hh / 2, hz); m.castShadow = false; m.receiveShadow = true;
      scene.add(m);
      const b = new CANNON.Body({ mass: 0, material: matWorld, position: new CANNON.Vec3(hx, hh / 2, hz) });
      b.addShape(new CANNON.Box(new CANNON.Vec3(hw / 2, hh / 2, hd / 2)));
      world.addBody(b);
    }
  })();
  createTrampoline(16, -138, 2.7, 24.5);

  // ==========================================================================
  // БИОМ 3: ВОСТОК (140, 0) — СТРОЙКА (Бетонный каркас, деревянные опоры/балки, мега-трамплин!)
  // ==========================================================================
  noTreeZones.push({ x: 140, z: 0, r: 46 });
  // Бетонная площадка-фундамент стройки (Concrete042C_1K-JPG с RepeatWrapping)
  const siteConcreteMat = loadPBRMaterial('Concrete042C_1K-JPG', 14, 14, {
    fallbackMap: texConcrete,
    fallbackRoughness: 0.85,
    roughness: 0.84,
    metalness: 0.04,
    envMapIntensity: 1.15,
    useNormal: true,
    useRoughness: true,
    normalScale: 0.65,
  });
  const siteGround = new THREE.Mesh(
    new THREE.BoxGeometry(66, 0.08, 66),
    siteConcreteMat
  );
  siteGround.position.set(140, 0.02, 0); siteGround.receiveShadow = true;
  scene.add(siteGround);

  // Многоэтажный каркас стройплощадки с пандусами (148, -14):
  // плиты перекрытий и фундамент — бетон Concrete042C_1K-JPG, опоры и балки — доски Planks039_1K-JPG
  (function createScaffolding() {
    const sx = 148, sz = -14;
    const slabConcreteMat = loadPBRMaterial('Concrete042C_1K-JPG', 3, 2, {
      fallbackMap: texConcrete,
      fallbackRoughness: 0.84,
      roughness: 0.82,
      metalness: 0.04,
      envMapIntensity: 1.15,
      useNormal: true,
      useRoughness: true,
      normalScale: 0.68,
    });
    const pillarWoodMat = loadPBRMaterial('Planks039_1K-JPG', 0.6, 4.5, {
      fallbackMap: texCrate,
      fallbackRoughness: 0.85,
      roughness: 0.86,
      metalness: 0.02,
      useNormal: true,
      useRoughness: true,
      normalScale: 0.72,
    });
    const beamWoodMat = loadPBRMaterial('Planks039_1K-JPG', 4.0, 0.5, {
      fallbackMap: texCrate,
      fallbackRoughness: 0.85,
      roughness: 0.86,
      metalness: 0.02,
      useNormal: true,
      useRoughness: true,
      normalScale: 0.72,
    });

    const sg = new THREE.Group();
    sg.position.set(sx, 0, sz);

    // Бетонный фундамент под каркасом (Concrete042C_1K-JPG)
    const foundation = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.36, 7.8), slabConcreteMat);
    foundation.position.y = 0.18;
    foundation.castShadow = false;
    foundation.receiveShadow = true;
    sg.add(foundation);

    // 2 яруса бетонных плит перекрытий (высота 4.2м и 8.4м) + деревянные балки обвязки под ними
    for (let tier = 1; tier <= 2; tier++) {
      const y = tier * 4.2;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(10, 0.38, 7), slabConcreteMat);
      deck.position.y = y;
      deck.castShadow = false;
      deck.receiveShadow = true;
      sg.add(deck);

      // Продольные деревянные балки под плитой перекрытия (Planks039_1K-JPG)
      for (const bz of [-3.2, 3.2]) {
        const longBeam = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.28, 0.26), beamWoodMat);
        longBeam.position.set(0, y - 0.33, bz);
        longBeam.castShadow = false;
        longBeam.receiveShadow = true;
        sg.add(longBeam);
      }
      // Поперечные деревянные балки под плитой перекрытия (Planks039_1K-JPG)
      for (const bx of [-4.7, 0, 4.7]) {
        const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 6.4), beamWoodMat);
        crossBeam.position.set(bx, y - 0.33, 0);
        crossBeam.castShadow = false;
        crossBeam.receiveShadow = true;
        sg.add(crossBeam);
      }

      const b = new CANNON.Body({ mass: 0, material: matWorld, position: new CANNON.Vec3(sx, y, sz) });
      b.addShape(new CANNON.Box(new CANNON.Vec3(5, 0.19, 3.5)));
      world.addBody(b);
    }

    // Вертикальные деревянные опоры каркаса (брус с текстурой Planks039_1K-JPG)
    const scaffPoles = [];
    for (const px of [-4.7, 0, 4.7]) {
      for (const pz of [-3.2, 3.2]) {
        const pole = new THREE.Mesh(new THREE.BoxGeometry(0.32, 9.6, 0.32), pillarWoodMat);
        pole.position.set(px, 4.8, pz);
        pole.castShadow = false;
        pole.receiveShadow = true;
        sg.add(pole);
        scaffPoles.push(pole);
      }
    }
    scene.add(sg);
    addStaticBoxColliderFromMesh(foundation);
    for (const pole of scaffPoles) addStaticBoxColliderFromMesh(pole);

    // Заездные трамплины на ярусы каркаса (доски Planks039 + бетонное основание)
    createRamp(136, -14, -Math.PI / 2, 4.6, 11.5, 0.37, 0, 'wood');
    createRamp(156, -14,  Math.PI / 2, 4.4, 11.5, 0.37, 4.2, 'wood');
  })();

  // ОГРОМНЫЙ МЕГА-ТРАМПЛИН ДЛЯ РЕКОРДНЫХ ПОЛЁТОВ (136, 14) — бетон Concrete042C + металл Metal041B
  createRamp(136, 14, -Math.PI / 2, 8.2, 15.0, 0.44, 0, 'concrete');
  createTrampoline(124, 14, 2.9, 21.5);

  // Промышленный вентилятор-аэротруба и башенный кран на стройплощадке (поднимает на 28–30м к стреле крана!)
  createWindTunnelFan(135, 0.05, 2, 2.8, 29.0);
  createTowerCrane(160, 4, 0.0);

  // Трюковые морские контейнеры (shipping-container-a.glb) из металла Metal041B (с Metalness) у трамплинов стройки
  placeKenneyModel({
    filename: 'shipping-container-a.glb',
    x: 148,
    z: 14,
    yaw: 0,
    targetSize: 8.2,
    scaleMode: 'maxHoriz',
    pbrStyle: 'container',
    pbrTint: 0xc2d8f0,
    fallbackBuilder: () => createFallbackContainer(148, 14, 0, 0xc2d8f0),
  });
  placeKenneyModel({
    filename: 'shipping-container-a.glb',
    x: 148,
    z: 21,
    yaw: 0.14,
    targetSize: 8.2,
    scaleMode: 'maxHoriz',
    pbrStyle: 'container',
    pbrTint: 0xf0c2b8,
    fallbackBuilder: () => createFallbackContainer(148, 21, 0.14, 0xf0c2b8),
  });
  placeKenneyModel({
    filename: 'shipping-container-a.glb',
    x: 124,
    z: -14,
    yaw: Math.PI / 2,
    targetSize: 7.6,
    scaleMode: 'maxHoriz',
    pbrStyle: 'container',
    pbrTint: 0xf2dfc0,
    fallbackBuilder: () => createFallbackContainer(124, -14, Math.PI / 2, 0xf2dfc0),
  });

  // Цистерны (detail-tank-large.glb) рядом со взрывными бочками на стройке
  placeKenneyModel({
    filename: 'detail-tank-large.glb',
    x: 132,
    z: -10.5,
    yaw: 0.25,
    targetSize: 6.8,
    scaleMode: 'height',
    pbrStyle: 'silo',
    fallbackBuilder: () => createFallbackTank(132, -10.5, 0.25),
  });
  placeKenneyModel({
    filename: 'detail-tank-large.glb',
    x: 142,
    z: 26.5,
    yaw: -0.4,
    targetSize: 6.8,
    scaleMode: 'height',
    pbrStyle: 'silo',
    fallbackBuilder: () => createFallbackTank(142, 26.5, -0.4),
  });

  // Бытовка/здание на стройплощадке
  createGlbHouse('building-k.glb', 164, -24, -1.57, 11.0, wallPlasterCream, roofBrown, 9.5, 5.0, 8.0);

  // Бетонные трубы и плиты на стройке
  const pipeMat = loadPBRMaterial('Concrete042C_1K-JPG', 2, 2, { fallbackMap: texConcrete, fallbackRoughness: 0.85, roughness: 0.84, useNormal: true, useRoughness: true, normalScale: 0.62 });
  for (let i = 0; i < 3; i++) {
    const px = 128 + i * 3.4, pz = -22;
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 4.2, 14, 1, true), pipeMat);
    pipe.rotation.z = Math.PI / 2; pipe.position.set(px, 1.15, pz); pipe.castShadow = false; pipe.receiveShadow = true;
    scene.add(pipe);
    const pb = new CANNON.Body({ mass: 0, material: matWorld, position: new CANNON.Vec3(px, 1.15, pz) });
    pb.addShape(new CANNON.Box(new CANNON.Vec3(2.1, 1.15, 1.15)));
    world.addBody(pb);
  }

  // ==========================================================================
  // БИОМ 4: ЮГ (0, 140) — ОЗЕРО И ПЛЯЖ (Песок Ground080, глубокая чаша озера, пирс Planks039, шезлонги и зонтики)
  // ==========================================================================
  noTreeZones.push({ x: 0, z: 146, r: 54 });
  // Рельефный песчаный пляж (Ground080_1K-JPG): плавно уходит под воду в чашу озера!
  const beachSandMat = loadPBRMaterial('Ground080_1K-JPG', 16, 16, {
    fallbackMap: texSand,
    fallbackRoughness: 0.92,
    roughness: 0.92,
    metalness: 0.02,
    useNormal: true,
    useRoughness: true,
    normalScale: 0.72,
  });
  (function createSlopedBeachMesh() {
    const bRadius = 48.5;
    const rings = 14;
    const segs = 40;
    const vCount = 1 + rings * segs;
    const pos = new Float32Array(vCount * 3);
    const uvs = new Float32Array(vCount * 2);
    const idx = [];
    const twoPi = Math.PI * 2;
    const bcx = 0, bcz = 146;

    pos[0] = 0; pos[1] = getTerrainHeight(bcx, bcz) + 0.025; pos[2] = 0;
    uvs[0] = 0.5; uvs[1] = 0.5;

    let vi = 1;
    for (let r = 1; r <= rings; r++) {
      const rad = (r / rings) * bRadius;
      for (let s = 0; s < segs; s++) {
        const ang = (s / segs) * twoPi;
        const vx = Math.cos(ang) * rad;
        const vz = Math.sin(ang) * rad;
        pos[vi * 3]     = vx;
        pos[vi * 3 + 1] = getTerrainHeight(bcx + vx, bcz + vz) + 0.025;
        pos[vi * 3 + 2] = vz;
        uvs[vi * 2]     = 0.5 + vx / (bRadius * 2);
        uvs[vi * 2 + 1] = 0.5 + vz / (bRadius * 2);
        vi++;
      }
    }
    for (let s = 0; s < segs; s++) {
      const next = (s + 1) % segs;
      idx.push(0, 1 + next, 1 + s);
    }
    for (let r = 1; r < rings; r++) {
      const rowA = 1 + (r - 1) * segs;
      const rowB = 1 + r * segs;
      for (let s = 0; s < segs; s++) {
        const next = (s + 1) % segs;
        idx.push(rowA + s, rowA + next, rowB + s);
        idx.push(rowA + next, rowB + next, rowB + s);
      }
    }
    const beachGeo = new THREE.BufferGeometry();
    beachGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    beachGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    beachGeo.setIndex(idx);
    beachGeo.computeVertexNormals();
    const beach = new THREE.Mesh(beachGeo, beachSandMat);
    beach.position.set(bcx, 0, bcz);
    beach.receiveShadow = true;
    scene.add(beach);
  })();

  // Оптимизированная полупрозрачная тёмно-бирюзовая вода с зеркальными HDRI-бликами (roughness: 0.08, metalness: 0.8)
  // и лёгкой анимацией смещения карты нормалей (без тяжёлого пересчёта вершин каждый кадр!)
  (function createAnimatedLakeWater() {
    const wSize = 96;
    const wCanvas = document.createElement('canvas');
    wCanvas.width = wSize;
    wCanvas.height = wSize;
    const wCtx = wCanvas.getContext('2d');
    const wImg = wCtx.createImageData(wSize, wSize);
    const wd = wImg.data;
    const twoPi = Math.PI * 2;
    for (let y = 0; y < wSize; y++) {
      const ny = (y / wSize) * twoPi;
      for (let x = 0; x < wSize; x++) {
        const nx = (x / wSize) * twoPi;
        const dhx = Math.cos(nx * 2 + ny) * 0.40 + Math.cos(nx * 4 - ny * 2) * 0.24;
        const dhy = Math.sin(ny * 2 - nx) * 0.40 + Math.cos(ny * 5 + nx * 2) * 0.20;
        const len = Math.hypot(dhx, dhy, 1.0);
        const idx = (y * wSize + x) * 4;
        wd[idx]     = Math.round(((-dhx / len) * 0.5 + 0.5) * 255);
        wd[idx + 1] = Math.round(((-dhy / len) * 0.5 + 0.5) * 255);
        wd[idx + 2] = Math.round(((1.0 / len) * 0.5 + 0.5) * 255);
        wd[idx + 3] = 255;
      }
    }
    wCtx.putImageData(wImg, 0, 0);
    const waterNormalTex = new THREE.CanvasTexture(wCanvas);
    waterNormalTex.wrapS = THREE.RepeatWrapping;
    waterNormalTex.wrapT = THREE.RepeatWrapping;
    waterNormalTex.repeat.set(9, 9);
    waterNormalTex.needsUpdate = true;

    const lakeGeo = new THREE.CircleGeometry(LAKE_RADIUS, 36);
    lakeGeo.rotateX(-Math.PI / 2);

    const lakeMat = new THREE.MeshStandardMaterial({
      color: 0x0b5f6e,
      roughness: 0.08,
      metalness: 0.8,
      normalMap: waterNormalTex,
      normalScale: new THREE.Vector2(0.30, 0.30),
      envMapIntensity: 1.5,
      transparent: true,
      opacity: 0.78,
    });

    lakeMesh = new THREE.Mesh(lakeGeo, lakeMat);
    lakeMesh.position.set(LAKE_CENTER_X, WATER_LEVEL, LAKE_CENTER_Z);
    lakeMesh.receiveShadow = false;
    lakeMesh.userData.waterNormalTex = waterNormalTex;
    scene.add(lakeMesh);
  })();

  // Деревянный мостик на пляже из досок Planks039_1K-JPG + трамплин на конце пирса + плавучие батуты!
  (function createPierAndBeachSets() {
    const pierDeckMat = loadPBRMaterial('Planks039_1K-JPG', 2, 8, {
      fallbackMap: texCrate,
      fallbackRoughness: 0.85,
      roughness: 0.84,
      metalness: 0.04,
      useNormal: true,
      useRoughness: true,
      normalScale: 0.72,
    });
    const pierPostMat = loadPBRMaterial('Planks039_1K-JPG', 1, 2, {
      fallbackMap: texCrate,
      fallbackRoughness: 0.88,
      roughness: 0.88,
      metalness: 0.04,
      useNormal: true,
      useRoughness: true,
      normalScale: 0.65,
    });
    const pier = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.32, 22), pierDeckMat);
    pier.position.set(0, 1.48, 134); pier.castShadow = false; pier.receiveShadow = true;
    scene.add(pier);

    // Пологий деревянный заход на приподнятый пирс с берега (z = 118.5..123.2)
    createRamp(0, 120.6, Math.PI, 4.4, 5.2, 0.28, 0.0, 'wood', false);

    for (let z = 124; z <= 144; z += 5) {
      for (const sx of [-1.9, 1.9]) {
        const bedY = getTerrainHeight(sx, z) - 0.25;
        const postTop = 1.65;
        const postH = Math.max(1.6, postTop - bedY);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, postH, 8), pierPostMat);
        post.position.set(sx, bedY + postH * 0.5, z); post.castShadow = false;
        scene.add(post);
      }
    }

    const pierBody = new CANNON.Body({ mass: 0, material: matWorld, position: new CANNON.Vec3(0, 1.48, 134) });
    pierBody.addShape(new CANNON.Box(new CANNON.Vec3(2.2, 0.16, 11)));
    world.addBody(pierBody);

    // Трамплин с пирса над водой (доски Planks039 + бетонная опора) + 2 батута в озере
    createRamp(0, 144, Math.PI, 4.4, 6.2, 0.34, 1.55, 'wood', true);
    createTrampoline(0, 160, 3.0, 26.5, 0.05, true);
    createTrampoline(-15, 154, 2.7, 24.5, 0.05, true);

    // Пляжные шезлонги и зонтики из простых мешей с текстурой досок Planks039 (вместо жилых домов на пляже)
    const loungerWoodMat = loadPBRMaterial('Planks039_1K-JPG', 1.4, 2.0, {
      fallbackMap: texCrate,
      fallbackRoughness: 0.82,
      roughness: 0.82,
      metalness: 0.03,
      useNormal: true,
      useRoughness: true,
      normalScale: 0.65,
    });
    const cushionMat = stdMat(0xfff7e6, 0.88, 0.0);

    function createBeachLoungerAndUmbrella(x, z, yaw, umbrellaColor) {
      const gy = getTerrainHeight(x, z);
      const g = new THREE.Group();
      g.position.set(x, gy, z);
      g.rotation.y = yaw;

      // Деревянный лежак (Planks039) на 4 ножках + наклонная спинка + матрас
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.10, 2.05), loungerWoodMat);
      frame.position.set(0, 0.36, 0);
      frame.castShadow = false; frame.receiveShadow = true;
      const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.10, 0.82), loungerWoodMat);
      backrest.position.set(0, 0.62, -0.78);
      backrest.rotation.x = 0.56;
      backrest.castShadow = false; backrest.receiveShadow = true;
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.07, 1.32), cushionMat);
      cushion.position.set(0, 0.44, 0.25);
      g.add(frame, backrest, cushion);

      for (const lx of [-0.40, 0.40]) {
        for (const lz of [-0.82, 0.82]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.08), loungerWoodMat);
          leg.position.set(lx, 0.18, lz);
          g.add(leg);
        }
      }

      // Пляжный зонтик сбоку от шезлонга (деревянная стойка Planks039 + яркий купол)
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 2.85, 8), loungerWoodMat);
      pole.position.set(1.05, 1.38, -0.35);
      pole.rotation.z = 0.08;
      pole.castShadow = false;
      const canopy = new THREE.Mesh(
        new THREE.ConeGeometry(1.75, 0.58, 8),
        stdMat(umbrellaColor, 0.72, 0.02)
      );
      canopy.position.set(0.94, 2.75, -0.35);
      canopy.rotation.z = 0.08;
      canopy.castShadow = false; canopy.receiveShadow = true;
      g.add(pole, canopy);

      scene.add(g);

      const b = new CANNON.Body({ mass: 0, material: matWorld, position: new CANNON.Vec3(x, gy + 0.35, z) });
      b.quaternion.setFromEuler(0, yaw, 0);
      b.addShape(new CANNON.Box(new CANNON.Vec3(0.50, 0.35, 1.05)));
      world.addBody(b);
    }

    createBeachLoungerAndUmbrella(-18, 122,  0.42, 0xe84c3d);
    createBeachLoungerAndUmbrella(-25, 127,  0.60, 0x2c8be6);
    createBeachLoungerAndUmbrella( 19, 122, -0.45, 0xf2b724);
    createBeachLoungerAndUmbrella( 26, 128, -0.62, 0x2eb872);
  })();

  // ==========================================================================
  // БИОМ 5: ЗАПАД (-140, 0) — ХОЛМИСТЫЙ ЛЕС И СВЕТЛЫЙ ЯРКИЙ СКЕЙТ-ПАРК
  // ==========================================================================
  noTreeZones.push({ x: -140, z: 0, r: 44 });
  // Светлый бетонный пол скейт-парка (./textures/concrete_wall_008_diff_1k.jpg, color: 0xd8dce0)
  const skateConcreteMat = loadDiffuseMaterial('concrete_wall_008_diff_1k.jpg', 10, 9, {
    fallbackMap: texConcrete,
    color: 0xdce0e4,
  });
  const skatePad = new THREE.Mesh(
    new THREE.BoxGeometry(62, 0.08, 56),
    skateConcreteMat
  );
  skatePad.position.set(-140, 0.02, 0); skatePad.receiveShadow = true;
  scene.add(skatePad);

  // Яркие оштукатуренные внешние стены скейт-парка (./textures/plastered_wall_02_diff_1k.jpg: голубой 0x8ecae6 и жёлтый 0xffd580)
  const skateWallBlueMat = loadDiffuseMaterial('plastered_wall_02_diff_1k.jpg', 4.5, 1.8, {
    fallbackMap: texPlaza,
    roughness: 0.76,
    metalness: 0.0,
    color: 0x8ecae6,
  });
  const skateWallYellowMat = loadDiffuseMaterial('plastered_wall_02_diff_1k.jpg', 4.5, 1.8, {
    fallbackMap: texPlaza,
    roughness: 0.76,
    metalness: 0.0,
    color: 0xffd580,
  });

  // Внешние ограждающие стены по периметру скейт-парка + широкий открытый проход (16 м) со стороны главной дороги!
  (function createSkatePerimeterWalls() {
    const outerWalls = [
      // Западная стена позади полутрубы (голубая штукатурка + деревянный верх + синий поручень)
      { x: -169.0, z:   0.0, w: 0.7, h: 3.2, d: 26.0, mat: skateWallBlueMat, railMat: skateMetalBlueMat },
      // Северная внешняя стена парка (жёлтая штукатурка + янтарный поручень)
      { x: -138.0, z: -26.8, w: 22.0, h: 2.8, d: 0.7, mat: skateWallYellowMat, railMat: skateMetalAmberMat },
      // Южная внешняя стена парка (голубая штукатурка + синий поручень)
      { x: -138.0, z:  26.8, w: 22.0, h: 2.8, d: 0.7, mat: skateWallBlueMat, railMat: skateMetalBlueMat },
      // Восточные крылья стены со стороны главной дороги (открытый проезд 16 м по центру Z = [-8..+8]!)
      { x: -109.4, z: -17.4, w: 0.7, h: 2.8, d: 18.8, mat: skateWallYellowMat, railMat: skateMetalAmberMat },
      { x: -109.4, z:  17.4, w: 0.7, h: 2.8, d: 18.8, mat: skateWallBlueMat, railMat: skateMetalBlueMat },
    ];
    for (const ow of outerWalls) {
      const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(ow.w, ow.h, ow.d), ow.mat);
      wallMesh.position.set(ow.x, ow.h * 0.5, ow.z);
      wallMesh.castShadow = false; wallMesh.receiveShadow = true;
      scene.add(wallMesh);
      addStaticBoxColliderFromMesh(wallMesh);

      // Верхний деревянный бортик (Planks039 0xdba972) и яркая металлическая труба-перила
      const capMesh = new THREE.Mesh(new THREE.BoxGeometry(ow.w + 0.16, 0.22, ow.d + 0.16), skateWoodRailMat);
      capMesh.position.set(ow.x, ow.h + 0.11, ow.z);
      capMesh.castShadow = false; capMesh.receiveShadow = true;
      scene.add(capMesh);

      const isLongZ = ow.d > ow.w;
      const pipeLen = isLongZ ? ow.d : ow.w;
      const railPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, pipeLen, 8), ow.railMat);
      if (isLongZ) railPipe.rotation.x = Math.PI / 2;
      else railPipe.rotation.z = Math.PI / 2;
      railPipe.position.set(ow.x, ow.h + 0.34, ow.z);
      railPipe.castShadow = false;
      scene.add(railPipe);
    }
  })();

  // Огромная светлая свинская полутруба (Half-Pipe): светлый бетон concrete_wall_008,
  // яркие оштукатуренные боковые стены с открытым проходом в чашу, широкая пологая заездная рампа
  // и ступенчатая лестница прямо на верхнюю площадку/борт с полными коллизиями (CANNON.Body mass: 0)!
  (function createHalfPipe() {
    const cx = -144, cz = 0;
    const width = 18;
    const segments = 10;
    const radius = 11.5;
    const deckMat = skateRampConcreteMat;

    // Боковые стены полутрубы (разделены по центру X = [-147.8..-140.2], оставляя 7.6 м открытый проход в чашу с обеих сторон!)
    [
      { sz: -width / 2 - 0.35, wallMat: skateWallBlueMat,   railMat: skateMetalBlueMat },
      { sz:  width / 2 + 0.35, wallMat: skateWallYellowMat, railMat: skateMetalAmberMat },
    ].forEach(({ sz, wallMat, railMat }) => {
      const wingLen = 9.0;
      for (const side of [-1, 1]) {
        const wx = cx + side * 8.3; // крылья X=[-156.8..-147.8] и [-140.2..-131.2]
        const wall = new THREE.Mesh(new THREE.BoxGeometry(wingLen, 6.8, 0.55), wallMat);
        wall.position.set(wx, 3.4, cz + sz);
        wall.castShadow = false; wall.receiveShadow = true;
        scene.add(wall);
        addStaticBoxColliderFromMesh(wall);

        const topWood = new THREE.Mesh(new THREE.BoxGeometry(wingLen + 0.16, 0.24, 0.68), skateWoodRailMat);
        topWood.position.set(wx, 6.92, cz + sz);
        topWood.castShadow = false; topWood.receiveShadow = true;
        scene.add(topWood);

        const topPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, wingLen + 0.16, 8), railMat);
        topPipe.rotation.z = Math.PI / 2;
        topPipe.position.set(wx, 7.18, cz + sz);
        topPipe.castShadow = false;
        scene.add(topPipe);
      }
    });

    // Светлые бетонные сегменты дуги полутрубы + монолитные опоры с коллайдерами под ними
    for (let i = 0; i < segments; i++) {
      const t = (i + 0.5) / segments; // 0..1
      const theta = (t - 0.5) * Math.PI * 0.86; // от -77° до +77°
      const px = cx + Math.sin(theta) * radius;
      const py = radius - Math.cos(theta) * radius + 0.12;
      const segLen = (Math.PI * 0.86 * radius) / segments + 0.25;

      const m = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.45, width), deckMat);
      m.position.set(px, py, cz);
      m.rotation.z = theta;
      m.castShadow = false; m.receiveShadow = true;
      scene.add(m);

      // Массивный бетонный блок-подпорка под каждым приподнятым сегментом дуги (уходит в землю + твёрдый коллайдер ниже дуги)
      if (py > 0.35) {
        const supportW = Math.max(1.2, segLen * Math.cos(theta) + 0.55);
        const supportH = py + 0.55;
        const support = new THREE.Mesh(new THREE.BoxGeometry(supportW, supportH, width - 0.1), rampBaseConcreteMat);
        support.position.set(px, supportH * 0.5 - 0.5, cz);
        support.receiveShadow = true;
        scene.add(support);
        addStaticBoxColliderFromMesh(support, { registerOBB: false, topTrim: 0.36 });
      }

      const b = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: matSlide, position: new CANNON.Vec3(px, py, cz) });
      b.quaternion.setFromEuler(0, 0, theta);
      b.addShape(new CANNON.Box(new CANNON.Vec3(segLen / 2, 0.22, width / 2)));
      b.updateBoundingRadius(); b.updateAABB();
      world.addBody(b);
    }

    // Монолитные светлые бетонные платформы-площадки за краями полутрубы + яркие коупинги (синий 0x3b82f6 и янтарный 0xf59e0b)
    const rimX = radius * Math.sin(Math.PI * 0.43);
    const rimY = radius - radius * Math.cos(Math.PI * 0.43) + 0.22;
    for (const side of [-1, 1]) {
      const deckBlockH = rimY + 0.5;
      const deckBlock = new THREE.Mesh(new THREE.BoxGeometry(2.6, deckBlockH, width), rampBaseConcreteMat);
      deckBlock.position.set(cx + side * (rimX + 1.25), deckBlockH * 0.5 - 0.5, cz);
      deckBlock.castShadow = false; deckBlock.receiveShadow = true;
      scene.add(deckBlock);
      addStaticBoxColliderFromMesh(deckBlock);

      // Яркая окрашенная металлическая труба-коупинг на верхней кромке
      const copingMat = side < 0 ? skateMetalBlueMat : skateMetalAmberMat;
      const coping = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, width + 0.6, 12), copingMat);
      coping.rotation.x = Math.PI / 2;
      coping.position.set(cx + side * rimX, rimY + 0.12, cz);
      coping.castShadow = false; coping.receiveShadow = true;
      scene.add(coping);
    }

    // 1) ШИРОКАЯ ПОЛОГАЯ ЗАЕЗДНАЯ РАМПА с уровня земли прямо на восточную верхнюю площадку полутрубы (со стороны главной дороги)
    const eastDeckOuterX = cx + rimX + 1.25 + 1.3; // -130.23
    const entryStartX = -111.0;
    const entryRun = entryStartX - eastDeckOuterX; // ~19.23 м -> плавный пологий уклон ~25°
    const entryAngle = Math.atan2(rimY, entryRun);
    const entryLen = Math.hypot(entryRun, rimY);
    const entryMidX = (entryStartX + eastDeckOuterX) * 0.5;
    createRamp(entryMidX, -4.3, Math.PI / 2, 5.6, entryLen, entryAngle, 0, 'skate');

    // 2) СТУПЕНЧАТАЯ ЛЕСТНИЦА с коллизиями (CANNON.Body mass: 0), ведущая с земли прямо на верхнюю площадку скейт-парка
    (function createSkateStaircase() {
      const stairZ = 4.3;
      const stairW = 4.2;
      const stairStartX = -113.0;
      const stairEndX = eastDeckOuterX;
      const stairRun = stairStartX - stairEndX; // ~17.23 м
      const stepsCount = 26;
      const stepRise = rimY / stepsCount;
      const stepDepth = stairRun / stepsCount;
      const stairAng = Math.atan2(rimY, stairRun);
      const stairSlopeLen = Math.hypot(stairRun, rimY);
      const stairMidX = (stairStartX + stairEndX) * 0.5;
      const stairMidY = rimY * 0.5;

      const stGrp = new THREE.Group();
      // Монолитные светлые бетонные ступеньки, уходящие до земли (без щелей и висения в воздухе)
      for (let i = 0; i < stepsCount; i++) {
        const topY = (i + 1) * stepRise;
        const stepH = topY + 0.4;
        const sx = stairStartX - (i + 0.5) * stepDepth;
        const stepMesh = new THREE.Mesh(
          new THREE.BoxGeometry(stepDepth + 0.04, stepH, stairW),
          (i % 2 === 0) ? skateRampConcreteMat : rampBaseConcreteMat
        );
        stepMesh.position.set(sx, stepH * 0.5 - 0.4, stairZ);
        stepMesh.castShadow = false;
        stepMesh.receiveShadow = true;
        stGrp.add(stepMesh);
      }

      // Боковые деревянные тетивы (Planks039) и яркие металлические перила (синий и янтарный) по бокам лестницы
      [-1, 1].forEach((sideSign) => {
        const rz = stairZ + sideSign * (stairW * 0.5 + 0.14);
        const stringer = new THREE.Mesh(new THREE.BoxGeometry(stairSlopeLen, 0.58, 0.24), skateWoodRailMat);
        stringer.position.set(stairMidX, stairMidY + 0.18, rz);
        stringer.rotation.z = -stairAng;
        stringer.castShadow = false; stringer.receiveShadow = true;
        stGrp.add(stringer);

        const handrail = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, stairSlopeLen + 0.1, 8),
          sideSign < 0 ? skateMetalBlueMat : skateMetalAmberMat
        );
        handrail.rotation.z = Math.PI / 2 - stairAng;
        handrail.position.set(stairMidX, stairMidY + 0.92, rz);
        handrail.castShadow = false;
        stGrp.add(handrail);

        for (let pIdx = 0; pIdx <= 5; pIdx++) {
          const frac = pIdx / 5;
          const px = stairStartX - frac * stairRun;
          const py = frac * rimY;
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 0.14), skateWoodRailMat);
          post.position.set(px, py + 0.45, rz);
          post.castShadow = false;
          stGrp.add(post);
        }
      });
      scene.add(stGrp);

      // Физика лестницы: плавная наклонная плита по кромкам ступеней + боковые бортики (CANNON.Body mass: 0),
      // чтобы хряк легко и ровно забегал и сбегал по ступенькам без застревания!
      const stBody = new CANNON.Body({
        mass: 0,
        type: CANNON.Body.STATIC,
        material: matWorld,
        position: new CANNON.Vec3(stairMidX, stairMidY - 0.14, stairZ),
      });
      stBody.quaternion.setFromEuler(0, 0, -stairAng);
      stBody.addShape(new CANNON.Box(new CANNON.Vec3(stairSlopeLen * 0.5, 0.24, stairW * 0.5)));
      stBody.addShape(new CANNON.Box(new CANNON.Vec3(stairSlopeLen * 0.5, 0.48, 0.14)), new CANNON.Vec3(0, 0.42, -stairW * 0.5 - 0.14));
      stBody.addShape(new CANNON.Box(new CANNON.Vec3(stairSlopeLen * 0.5, 0.48, 0.14)), new CANNON.Vec3(0, 0.42,  stairW * 0.5 + 0.14));
      stBody.updateBoundingRadius();
      stBody.updateAABB();
      world.addBody(stBody);

      // Твёрдые ступенчатые блоки под лестницей (CANNON.Body mass: 0), чтобы нельзя было зайти внутрь сбоку
      for (let s = 0; s < 3; s++) {
        const fracA = s / 3;
        const fracB = (s + 1) / 3;
        const xA = stairStartX - fracA * stairRun;
        const xB = stairStartX - fracB * stairRun;
        const topY = fracA * rimY - 0.22;
        const bh = topY + 0.4;
        if (bh < 0.45) continue;
        const under = new CANNON.Body({
          mass: 0,
          type: CANNON.Body.STATIC,
          material: matWorld,
          position: new CANNON.Vec3((xA + xB) * 0.5, -0.4 + bh * 0.5, stairZ),
        });
        under.addShape(new CANNON.Box(new CANNON.Vec3(Math.abs(xA - xB) * 0.5, bh * 0.5, stairW * 0.48)));
        under.updateBoundingRadius();
        under.updateAABB();
        world.addBody(under);
      }
    })();
  })();

  // Светлые бетонные скейт-рампы с деревянными бортиками (Planks039) и яркими синими/янтарными перилами + полные коллизии
  createRamp(-136, -18,  Math.PI / 2, 6.0, 9.5, 0.40, 0, 'skate');
  createRamp(-136,  18, -Math.PI / 2, 6.0, 9.5, 0.40, 0, 'skate');
  createTrampoline(-120, 12, 2.8, 21.5);
  placeKenneyModel({
    filename: 'shipping-container-a.glb',
    x: -124,
    z: 18,
    yaw: 0.25,
    targetSize: 7.8,
    scaleMode: 'maxHoriz',
    pbrStyle: 'container',
    pbrTint: 0x8ecae6,
    fallbackBuilder: () => createFallbackContainer(-124, 18, 0.25, 0x8ecae6),
  });
  createGlbHouse('building-h.glb', -164, -26, 1.2, 10.5, wallWoodMint, roofBrown, 9.4, 5.0, 7.8);
  createGlbHouse('building-q.glb', -164,  26, 2.0, 10.5, wallPlasterBlue, roofViolet, 9.4, 5.0, 7.8);
  createGlbHouse('building-b.glb', -118, -32, 0.4,  9.8, wallWoodPeach, roofRed, 9.2, 4.9, 7.6);

  // ==========================================================================
  // ПЛОТНЫЙ ЛЕС (220–260 ДЕРЕВЬЕВ), ВАЛУНЫ (160–200), КУСТАРНИКИ (200–250) И ОБОЧИНЫ ЧЕРЕЗ INSTANCEDMESH
  // ==========================================================================
  function isClearGround(x, z) {
    return isPositionFree(x, z, 2.2, 2.5);
  }

  const dummy = new THREE.Object3D();
  const tempColor = new THREE.Color();

  // 1) ВАЛУНЫ И СКАЛЬНЫЕ ГРУППЫ (160–200 шт. через InstancedMesh на базе деформированной IcosahedronGeometry
  //    с текстурой ./textures/concrete_wall_008_diff_1k.jpg и оттенками 0x7a7f85, 0x686d73 + коллайдеры для глыб 1.5–2 м!)
  (function spawnBoulderGroups() {
    const BOULDER_TOTAL = isMobile ? 168 : 196;
    const icoGeo = new THREE.IcosahedronGeometry(0.55, 1);
    const posAttr = icoGeo.attributes.position;
    const vTmp = new THREE.Vector3();
    // Деформируем вершины IcosahedronGeometry для естественной угловатой формы валунов
    for (let i = 0; i < posAttr.count; i++) {
      vTmp.fromBufferAttribute(posAttr, i);
      const n = Math.sin(vTmp.x * 5.7 + vTmp.z * 4.3) * 0.16 + Math.cos(vTmp.y * 6.1 - vTmp.x * 3.9) * 0.14;
      vTmp.multiplyScalar(1.0 + n);
      vTmp.y *= 0.82;
      posAttr.setXYZ(i, vTmp.x, vTmp.y, vTmp.z);
    }
    posAttr.needsUpdate = true;
    icoGeo.computeVertexNormals();

    const boulderMat = loadDiffuseMaterial('concrete_wall_008_diff_1k.jpg', 2, 2, {
      fallbackMap: texConcrete,
      color: 0xffffff,
    });
    const boulderInst = new THREE.InstancedMesh(icoGeo, boulderMat, BOULDER_TOTAL);
    boulderInst.castShadow = false;
    boulderInst.receiveShadow = true;

    const shadePalette = [new THREE.Color(0x7a7f85), new THREE.Color(0x686d73), new THREE.Color(0x71767c)];
    const clusterCenters = [];
    // Генерируем 42 центра групп (вдоль берега озера, у подножия холмов, в лесу и у стройки)
    for (let c = 0; c < 46; c++) {
      let cx = 0, cz = 0, found = false;
      for (let attempt = 0; attempt < 25; attempt++) {
        const zonePick = c % 4;
        if (zonePick === 0) {
          // Берег озера
          const ang = Math.random() * Math.PI * 2;
          const rad = 35.5 + Math.random() * 16.0;
          cx = Math.cos(ang) * rad;
          cz = 156 + Math.sin(ang) * rad;
        } else if (zonePick === 1) {
          // У стройплощадки и восточных холмов
          cx = 92 + Math.random() * 98;
          cz = (Math.random() - 0.5) * 190;
        } else if (zonePick === 2) {
          // В западном лесу и на холмах
          cx = -88 - Math.random() * 135;
          cz = (Math.random() - 0.5) * 260;
        } else {
          // По всей остальной долине и у подножия холмов
          cx = (Math.random() - 0.5) * (WORLD_SIZE - 32);
          cz = (Math.random() - 0.5) * (WORLD_SIZE - 32);
        }
        if (isPositionFree(cx, cz, 4.2, 4.2)) {
          found = true;
          break;
        }
      }
      if (found) clusterCenters.push({ x: cx, z: cz });
    }

    let placed = 0;
    roadBoulderClusters.length = 0;
    for (let ci = 0; ci < clusterCenters.length && placed < BOULDER_TOTAL; ci++) {
      const cc = clusterCenters[ci];
      roadBoulderClusters.push({ x: cc.x, z: cc.z });
      const groupCount = 3 + (ci % 3); // 3–5 камней в каждой группе
      for (let k = 0; k < groupCount && placed < BOULDER_TOTAL; k++) {
        const ang = (k / groupCount) * Math.PI * 2 + Math.random() * 0.9;
        const dist = k === 0 ? 0.3 : (1.1 + Math.random() * 2.8);
        const rx = cc.x + Math.cos(ang) * dist;
        const rz = cc.z + Math.sin(ang) * dist;
        if (!isPositionFree(rx, rz, 3.0, 2.8)) continue;

        // Первый камень в группе — крупная глыба (1.5–2.0 м высотой), остальные — средние и мелкие булыжники
        const isBigBoulder = (k === 0) || (k === 1 && ci % 2 === 0);
        const heightM = isBigBoulder ? (1.45 + Math.random() * 0.65) : (0.42 + Math.random() * 0.68);
        const sx = heightM * (1.15 + Math.random() * 0.45);
        const sy = heightM * (0.95 + Math.random() * 0.25);
        const sz = heightM * (1.10 + Math.random() * 0.45);

        const ry = getMinTerrainHeightInRadius(rx, rz, Math.max(sx, sz) * 0.38);
        const rotY = Math.random() * Math.PI * 2;
        dummy.position.set(rx, ry + sy * 0.30, rz);
        dummy.rotation.set((Math.random() - 0.5) * 0.45, rotY, (Math.random() - 0.5) * 0.45);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        boulderInst.setMatrixAt(placed, dummy.matrix);
        boulderInst.setColorAt(placed, shadePalette[(placed + ci) % shadePalette.length]);

        // Крупным валунам (1.5–2 м) добавляем статический коллайдер, чтобы с них можно было прыгать как с трамплинов!
        if (isBigBoulder) {
          const hx = Math.max(0.55, sx * 0.42);
          const hy = Math.max(0.48, sy * 0.44);
          const hz = Math.max(0.55, sz * 0.42);
          const cy = ry + hy * 0.85;
          const bBody = new CANNON.Body({
            mass: 0,
            type: CANNON.Body.STATIC,
            material: matWorld,
            position: new CANNON.Vec3(rx, cy, rz),
          });
          bBody.quaternion.setFromEuler(0, rotY, 0);
          bBody.addShape(new CANNON.Box(new CANNON.Vec3(hx, hy, hz)));
          bBody.updateBoundingRadius();
          bBody.updateAABB();
          world.addBody(bBody);

          coveredCarColliders.push({
            cx: rx,
            cz: rz,
            minY: ry,
            maxY: cy + hy,
            hx,
            hz,
            cosY: Math.cos(rotY),
            sinY: Math.sin(rotY),
          });
        }
        placed++;
      }
    }
    boulderInst.count = placed;
    boulderInst.instanceMatrix.needsUpdate = true;
    if (boulderInst.instanceColor) boulderInst.instanceColor.needsUpdate = true;
    scene.add(boulderInst);
  })();

  // 2) МЯГКИЙ FALLBACK: процедурные деревья, кусты, плоская трава и ромашки
  function spawnFallbackTreesAndBushes() {
    const TREE_TOTAL = isMobile ? 220 : 250;
    const trunkGeo = new THREE.CylinderGeometry(0.32, 0.54, 3.6, 7);
    trunkGeo.translate(0, 1.8, 0);
    const crownGeo = new THREE.IcosahedronGeometry(2.1, 1);
    crownGeo.translate(0, 4.5, 0);

    const trunkInst = new THREE.InstancedMesh(trunkGeo, stdMat(0x784c2c, 0.9), TREE_TOTAL);
    const crownInst = new THREE.InstancedMesh(crownGeo, makeLightMat({ color: 0xffffff, roughness: 0.82 }), TREE_TOTAL);
    trunkInst.castShadow = false; trunkInst.receiveShadow = true;
    crownInst.castShadow = false; crownInst.receiveShadow = true;

    let cnt = 0;
    for (let i = 0; i < treePositions.length && cnt < TREE_TOTAL; i++) {
      const tp = treePositions[i];
      const s = tp.rScale || 1.0;
      dummy.position.set(tp.x, getTerrainHeight(tp.x, tp.z) - 0.15, tp.z);
      dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
      dummy.scale.set(s, s * 1.05, s);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(cnt, dummy.matrix);
      crownInst.setMatrixAt(cnt, dummy.matrix);
      tempColor.setHSL(0.28 + (Math.random() - 0.5) * 0.05, 0.56, 0.38 + Math.random() * 0.14);
      crownInst.setColorAt(cnt, tempColor);
      cnt++;
    }
    trunkInst.count = cnt; crownInst.count = cnt;
    trunkInst.instanceMatrix.needsUpdate = true; crownInst.instanceMatrix.needsUpdate = true;
    if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
    scene.add(trunkInst, crownInst);
  }

  function spawnFallbackGrass() {
    const grassBladeGeo = new THREE.ConeGeometry(0.16, 0.55, 4);
    grassBladeGeo.translate(0, 0.25, 0);
    const GRASS_COUNT = isMobile ? 420 : 650;
    const grassInst = new THREE.InstancedMesh(grassBladeGeo, makeLightMat({ color: 0xffffff, roughness: 0.85 }), GRASS_COUNT);
    let cnt = 0, tr = 0;
    while (cnt < GRASS_COUNT && tr < GRASS_COUNT * 6) {
      tr++;
      const x = (Math.random() - 0.5) * (WORLD_SIZE - 14);
      const z = (Math.random() - 0.5) * (WORLD_SIZE - 14);
      if (!isPositionFree(x, z, 0.8, 1.0)) continue;
      dummy.position.set(x, getTerrainHeight(x, z) - 0.04, z);
      dummy.rotation.set((Math.random() - 0.5) * 0.25, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.25);
      const s = 0.7 + Math.random() * 0.9;
      dummy.scale.set(s * 1.2, s * (0.8 + Math.random() * 0.6), s * 1.2);
      dummy.updateMatrix();
      grassInst.setMatrixAt(cnt, dummy.matrix);
      tempColor.setHSL(0.27 + (Math.random() - 0.5) * 0.04, 0.58, 0.44 + Math.random() * 0.14);
      grassInst.setColorAt(cnt, tempColor);
      cnt++;
    }
    grassInst.count = cnt;
    grassInst.instanceMatrix.needsUpdate = true;
    if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
    scene.add(grassInst);
  }

  function spawnFallbackFlowers() {
    const DAISY_COUNT = isMobile ? 160 : 240;
    const daisyPetals = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.08, 0.04, 7), stdMat(0xffffff, 0.7), DAISY_COUNT);
    const daisyCenters = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 6, 5), stdMat(0xffd426, 0.5), DAISY_COUNT);
    let cnt = 0, tr = 0;
    while (cnt < DAISY_COUNT && tr < DAISY_COUNT * 6) {
      tr++;
      const x = (Math.random() - 0.5) * (WORLD_SIZE - 14);
      const z = (Math.random() - 0.5) * (WORLD_SIZE - 14);
      if (!isPositionFree(x, z, 0.8, 1.0)) continue;
      const h = getTerrainHeight(x, z) + 0.14 + Math.random() * 0.14;
      const s = 0.75 + Math.random() * 0.65;
      dummy.position.set(x, h, z);
      dummy.rotation.set((Math.random() - 0.5) * 0.3, Math.random() * Math.PI, (Math.random() - 0.5) * 0.3);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      daisyPetals.setMatrixAt(cnt, dummy.matrix);
      dummy.position.set(x, h + 0.025, z);
      dummy.updateMatrix();
      daisyCenters.setMatrixAt(cnt, dummy.matrix);
      cnt++;
    }
    daisyPetals.count = cnt; daisyCenters.count = cnt;
    daisyPetals.instanceMatrix.needsUpdate = true; daisyCenters.instanceMatrix.needsUpdate = true;
    scene.add(daisyPetals, daisyCenters);
  }

  // 3) ПЛОТНЫЙ ЛЕС ИЗ ГОТОВОЙ 3D-МОДЕЛИ ./models/pine_tree_low-poly.glb (220–260 ЭКЗЕМПЛЯРОВ ЧЕРЕЗ THREE.InstancedMesh)
  //    Густые рощи по периметру, на холмах, вдоль берега озера и по 2–3 дерева во дворах домов!
  //    Для ближайших к дорогам и дворам 80–100 деревьев создаются статические цилиндрические коллайдеры стволов.
  (function spawnDensePineForest() {
    const TREE_TARGET = isMobile ? 228 : 256;
    const BASE_TREE_H = 8.4;
    treePositions.length = 0;
    trunkColliderTargets.length = 0;
    const pineTransforms = [];

    function tryAddTree(x, z, minSpacing = 4.6, isYardTree = false) {
      if (pineTransforms.length >= TREE_TARGET) return false;
      if (!isPositionFree(x, z, isYardTree ? 2.8 : 3.4, isYardTree ? 1.8 : 3.2)) return false;

      for (let k = 0; k < treePositions.length; k++) {
        if (Math.hypot(x - treePositions[k].x, z - treePositions[k].z) < minSpacing) return false;
      }

      // Масштаб от 0.75x до 1.45x + случайный поворот по Y + лёгкий наклон
      const scaleFactor = 0.75 + Math.random() * 0.70;
      const h = BASE_TREE_H * scaleFactor;
      const w = h * (0.86 + Math.random() * 0.22);

      // Приоритет для статических коллайдеров стволов: деревья во дворах и вдоль дорог/троп
      const distRoadX = Math.abs(x);
      const distRoadZ = Math.abs(z);
      const distToRoad = Math.min(distRoadX, distRoadZ);
      const nearPlayZones = isYardTree || distToRoad < 38 || Math.hypot(x, z) < 75 || Math.hypot(x, z - 156) < 55;

      const entry = { x, z, rScale: scaleFactor, priority: isYardTree ? 0 : distToRoad };
      treePositions.push(entry);
      if (nearPlayZones) trunkColliderTargets.push(entry);

      pineTransforms.push({
        x,
        y: getMinTerrainHeightInRadius(x, z, 0.75 * scaleFactor) - 0.28,
        z,
        rotY: Math.random() * Math.PI * 2,
        tiltX: (Math.random() - 0.5) * 0.085,
        tiltZ: (Math.random() - 0.5) * 0.085,
        sx: w,
        sy: h,
        sz: w,
      });
      return true;
    }

    // A) По 2–3 дерева во дворах домов (около 28–33 деревьев)
    for (let yi = 0; yi < yardTreeCenters.length; yi++) {
      const yc = yardTreeCenters[yi];
      const perYard = 2 + (yi % 2); // 2 или 3 дерева во дворе
      let added = 0;
      for (let attempt = 0; attempt < 36 && added < perYard; attempt++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = yc.rMin + Math.random() * (yc.rMax - yc.rMin);
        if (tryAddTree(yc.x + Math.cos(ang) * rad, yc.z + Math.sin(ang) * rad, 4.2, true)) {
          added++;
        }
      }
    }

    // B) Густые рощи по периметру локации (опушка вдоль горного хребта — ~80 деревьев)
    for (let attempt = 0; attempt < 420 && pineTransforms.length < 112; attempt++) {
      const side = attempt % 4;
      const along = (Math.random() - 0.5) * (WORLD_SIZE - 16);
      const depth = HALF_WORLD - 7 - Math.random() * 26;
      const x = side === 0 ? along : (side === 1 ? along : (side === 2 ? -depth : depth));
      const z = side === 0 ? -depth : (side === 1 ? depth : along);
      tryAddTree(x, z, 5.2, false);
    }

    // C) Рощи вдоль берега озера (~24 дерева)
    for (let attempt = 0; attempt < 180 && pineTransforms.length < 136; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 37.5 + Math.random() * 26.0;
      tryAddTree(Math.cos(ang) * rad, 156 + Math.sin(ang) * rad, 4.8, false);
    }

    // D) Плотный лес на западных, северных и южных холмах + вдоль коридоров дорог (до 220–260 деревьев)
    for (let attempt = 0; attempt < 1400 && pineTransforms.length < TREE_TARGET; attempt++) {
      let x, z;
      const rZone = Math.random();
      if (rZone < 0.38) {
        // Густой западный и северо-западный лесной массив
        x = -55 - Math.random() * 185;
        z = (Math.random() - 0.5) * (WORLD_SIZE - 20);
      } else if (rZone < 0.68) {
        // Холмистые рощи в долине (северо-восток и юго-восток)
        x = 55 + Math.random() * 185;
        z = (Math.random() - 0.5) * (WORLD_SIZE - 20);
      } else {
        // Вдоль дорог и по всей карте
        x = (Math.random() - 0.5) * (WORLD_SIZE - 20);
        z = (Math.random() - 0.5) * (WORLD_SIZE - 20);
      }
      tryAddTree(x, z, 5.0, false);
    }

    // Сортируем кандидатов на коллайдеры стволов по близости к дворам и дорогам (оставляем 80–96 ближайших!)
    trunkColliderTargets.sort((a, b) => a.priority - b.priority);
    rebuildStaticTreeTrunkColliders();

    loadPlantVariants('pine_tree_low-poly.glb', 'height').then((variants) => {
      if (!variants) {
        spawnFallbackTreesAndBushes();
        return;
      }
      buildInstancedPlantGroup(variants, pineTransforms, { castShadow: false, receiveShadow: true });
    });
  })();

  // 4) КУСТАРНИКИ И ПАПОРОТНИКИ (200–250 шт. через InstancedMesh):
  //    рассажены вокруг стволов деревьев, вдоль заборов и у фундаментов домов!
  (function spawnInstancedShrubsAndFerns() {
    const SHRUB_TARGET = isMobile ? 205 : 245;
    const shrubTransforms = [];

    function tryAddShrub(x, z, scaleMul = 1.0) {
      if (shrubTransforms.length >= SHRUB_TARGET) return false;
      if (!isPositionFree(x, z, 1.4, 0.75)) return false;
      const h = (0.78 + Math.random() * 0.68) * scaleMul;
      const w = h * (0.95 + Math.random() * 0.32);
      shrubTransforms.push({
        x,
        y: getMinTerrainHeightInRadius(x, z, 0.35) - 0.08,
        z,
        rotY: Math.random() * Math.PI * 2,
        tiltX: (Math.random() - 0.5) * 0.10,
        tiltZ: (Math.random() - 0.5) * 0.10,
        sx: w,
        sy: h,
        sz: w,
      });
      return true;
    }

    // A) У фундаментов домов (по 3–4 куста вдоль стен)
    for (let bi = 0; bi < buildingFootprints.length; bi++) {
      const b = buildingFootprints[bi];
      for (let k = 0; k < 4; k++) {
        const side = k % 4;
        const lx = side === 0 ? -(b.hx + 0.35) : (side === 1 ? (b.hx + 0.35) : (Math.random() - 0.5) * b.hx * 1.6);
        const lz = side === 2 ? -(b.hz - 0.65) : (side === 3 ? (b.hz - 0.25) : (Math.random() - 0.5) * b.hz * 1.4);
        const wx = b.cx + lx * b.cosY + lz * b.sinY;
        const wz = b.cz - lx * b.sinY + lz * b.cosY;
        tryAddShrub(wx, wz, 0.95);
      }
    }

    // B) Вокруг стволов деревьев (подлесок и папоротники — ~130 шт.)
    for (let ti = 0; ti < treePositions.length && shrubTransforms.length < SHRUB_TARGET - 45; ti++) {
      if (ti % 2 !== 0 && treePositions.length > 140) continue;
      const tp = treePositions[ti];
      const ang = Math.random() * Math.PI * 2;
      const rad = 1.15 + Math.random() * 1.65;
      tryAddShrub(tp.x + Math.cos(ang) * rad, tp.z + Math.sin(ang) * rad, 1.05);
    }

    // C) Вдоль заборов и обочин дорог (до 200–250 шт.)
    const fenceLines = [
      [-22.5, -13], [22.5, -13], [-22.5, 14], [22.5, 14],
      [-23.5, -136], [23.5, -136], [-25.5, 114],
    ];
    for (const [fx, fz] of fenceLines) {
      for (let s = -2.2; s <= 2.2; s += 1.4) {
        tryAddShrub(fx + s, fz + (Math.random() < 0.5 ? -0.75 : 0.75), 0.90);
      }
    }
    for (let attempt = 0; attempt < 500 && shrubTransforms.length < SHRUB_TARGET; attempt++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const alongX = Math.random() < 0.5;
      const x = alongX ? (Math.random() - 0.5) * 320 : side * (6.2 + Math.random() * 9.0);
      const z = alongX ? side * (6.2 + Math.random() * 9.0) : (Math.random() - 0.5) * 320;
      tryAddShrub(x, z, 1.0);
    }

    loadPlantVariants('wild_rooibos_bush_1k.gltf', 'height', { tintHex: 0x52702c }).then((variants) => {
      if (!variants) return;
      buildInstancedPlantGroup(variants, shrubTransforms, { castShadow: false, receiveShadow: false });
    });
  })();

  // Хелпер точек вдоль кромки дорог, вокруг валунов и берега озера
  function sampleRoadsideOrLakePoint() {
    for (let attempt = 0; attempt < 28; attempt++) {
      const mode = Math.random();
      let x, z;
      if (mode < 0.36) {
        // Плотная кромка север-юг дороги (сразу за бордюрами)
        const side = Math.random() < 0.5 ? -1 : 1;
        x = side * (5.25 + Math.random() * 3.8);
        z = (Math.random() - 0.5) * 350;
      } else if (mode < 0.68) {
        // Плотная кромка восток-запад дороги (сразу за бордюрами)
        const side = Math.random() < 0.5 ? -1 : 1;
        x = (Math.random() - 0.5) * 340;
        z = side * (5.25 + Math.random() * 3.8);
      } else if (mode < 0.86 && roadBoulderClusters.length > 0) {
        // Вокруг валунов и скальных групп
        const bc = roadBoulderClusters[Math.floor(Math.random() * roadBoulderClusters.length)];
        const ang = Math.random() * Math.PI * 2;
        const rad = 1.0 + Math.random() * 3.2;
        x = bc.x + Math.cos(ang) * rad;
        z = bc.z + Math.sin(ang) * rad;
      } else {
        // Берег озера и пляжа
        const ang = Math.random() * Math.PI * 2;
        const rad = 35.0 + Math.random() * 14.0;
        x = Math.cos(ang) * rad;
        z = 156 + Math.sin(ang) * rad;
      }
      if (isPositionFree(x, z, 0.55, 1.2)) return { x, z };
    }
    return null;
  }

  // 5) Плотные пучки полевой травы (./models/grass_bermuda_01_1k.gltf с оттенком 0x567530, alphaTest: 0.45)
  loadPlantVariants('grass_bermuda_01_1k.gltf', 'height', { tintHex: 0x567530 }).then((variants) => {
    if (!variants) {
      spawnFallbackGrass();
      return;
    }
    const transforms = [];
    const targetCount = isMobile ? 165 : 220;
    for (let i = 0; i < targetCount; i++) {
      const pt = sampleRoadsideOrLakePoint();
      if (!pt) continue;
      const h = 0.44 + Math.random() * 0.36;
      const w = h * (0.90 + Math.random() * 0.35);
      transforms.push({
        x: pt.x,
        y: getMinTerrainHeightInRadius(pt.x, pt.z, 0.35) - 0.06,
        z: pt.z,
        rotY: Math.random() * Math.PI * 2,
        tiltX: (Math.random() - 0.5) * 0.08,
        tiltZ: (Math.random() - 0.5) * 0.08,
        sx: w,
        sy: h,
        sz: w,
      });
    }
    buildInstancedPlantGroup(variants, transforms, { castShadow: false, receiveShadow: false });
  });

  // 6) Плотные полевые цветы барвинок (./models/periwinkle_plant_1k.gltf, alphaTest: 0.45) вдоль кромки дорог и валунов
  loadPlantVariants('periwinkle_plant_1k.gltf', 'height').then((variants) => {
    if (!variants) {
      spawnFallbackFlowers();
      return;
    }
    const transforms = [];
    const targetCount = isMobile ? 145 : 190;
    for (let i = 0; i < targetCount; i++) {
      const pt = sampleRoadsideOrLakePoint();
      if (!pt) continue;
      const h = 0.36 + Math.random() * 0.28;
      const w = h * (0.92 + Math.random() * 0.28);
      transforms.push({
        x: pt.x,
        y: getMinTerrainHeightInRadius(pt.x, pt.z, 0.30) - 0.06,
        z: pt.z,
        rotY: Math.random() * Math.PI * 2,
        tiltX: (Math.random() - 0.5) * 0.08,
        tiltZ: (Math.random() - 0.5) * 0.08,
        sx: w,
        sy: h,
        sz: w,
      });
    }
    buildInstancedPlantGroup(variants, transforms, { castShadow: false, receiveShadow: false });
  });

  // 3d) Сухие ветки и коряги (dry_branches_medium_01_1k.gltf) в лесу и на берегу — строго на земле (не в воде и не на домах)
  loadPlantVariants('dry_branches_medium_01_1k.gltf', 'maxHoriz').then((variants) => {
    if (!variants) return;
    const transforms = [];
    const targetCount = isMobile ? 14 : 20;
    for (let i = 0; i < targetCount; i++) {
      let x = 0, z = 0, ok = false;
      for (let attempt = 0; attempt < 35; attempt++) {
        if (i < 10) {
          x = -80 - Math.random() * 130;
          z = (Math.random() - 0.5) * 260;
          if (!isClearGround(x, z)) continue;
        } else {
          const ang = Math.random() * Math.PI * 2;
          const rad = 35 + Math.random() * 11; // строго на плоском песчаном пляже вокруг озера
          x = Math.cos(ang) * rad;
          z = 156 + Math.sin(ang) * rad;
          if (Math.hypot(x, z - 156) < 34.5) continue;
          if (Math.abs(x) < 7.5 && z < 156) continue;
          if (Math.hypot(x + 30, z - 124) < 12 || Math.hypot(x - 30, z - 126) < 12) continue;
        }
        ok = true;
        break;
      }
      if (!ok) continue;
      const len = 1.35 + Math.random() * 1.15;
      transforms.push({
        x,
        y: getMinTerrainHeightInRadius(x, z, len * 0.4) - 0.06,
        z,
        rotY: Math.random() * Math.PI * 2,
        tiltX: 0,
        tiltZ: 0,
        sx: len,
        sy: len * 0.85,
        sz: len,
      });
    }
    buildInstancedPlantGroup(variants, transforms, { castShadow: false, receiveShadow: false });
  });
}

// ----------------------------------------------------------------------------
// 2. РАЗРУШАЕМЫЕ ОБЪЕКТЫ (ЗАБОРЫ, СКАМЕЙКИ, ФОНАРИ, ПОЧТОВЫЕ ЯЩИКИ)
// ----------------------------------------------------------------------------
const breakables = [];
const debrisList = [];

function spawnDebrisPiece(mesh, pos, quat, mass, impulse, angVel) {
  mesh.position.copy(pos);
  mesh.quaternion.copy(quat);
  mesh.castShadow = false; mesh.receiveShadow = true;
  scene.add(mesh);

  const box = new THREE.Box3().setFromObject(mesh);
  const sz = new THREE.Vector3();
  box.getSize(sz);
  const body = new CANNON.Body({
    mass,
    material: matProp,
    linearDamping: 0.14,
    angularDamping: 0.18,
    position: new CANNON.Vec3(pos.x, pos.y, pos.z),
    quaternion: new CANNON.Quaternion(quat.x, quat.y, quat.z, quat.w),
  });
  body.addShape(new CANNON.Box(new CANNON.Vec3(Math.max(0.08, sz.x * 0.45), Math.max(0.08, sz.y * 0.45), Math.max(0.08, sz.z * 0.45))));
  body.velocity.set(impulse.x, impulse.y, impulse.z);
  body.angularVelocity.set(angVel.x, angVel.y, angVel.z);
  world.addBody(body);

  debrisList.push({ mesh, body, life: 6.5 });
}

function shatterBreakable(brk, hitDir, speed = 10, awardPoints = true) {
  if (brk.broken) return;
  brk.broken = true;
  world.removeBody(brk.sensorBody);
  scene.remove(brk.group);

  const pos = brk.pos;
  const dir = new THREE.Vector3(hitDir.x || 0, 0, hitDir.z || 1);
  if (dir.lengthSq() < 0.001) dir.set(Math.random() - 0.5, 0, Math.random() - 0.5);
  dir.normalize();
  const power = Math.max(7, Math.min(18, speed * 0.95));

  if (brk.kind === 'fence') {
    sfx.woodBreak(); spawnBurst(pos, 0xb87a42, 10, 7, 1.0, true);
    if (awardPoints) addTrick('Забор в щепки!', 120, pos, '#ffcf66');
  } else if (brk.kind === 'bench') {
    sfx.woodBreak(); spawnBurst(pos, 0xc48246, 10, 8, 1.0, true);
    if (awardPoints) addTrick('Скамейка-катапульта!', 140, pos, '#ffcf66');
  } else if (brk.kind === 'lamp') {
    sfx.spark(); spawnBurst(pos, 0xfff059, 14, 10, 0.9, false); spawnBurst(pos, 0x70e5ff, 8, 8, 0.7, false);
    if (awardPoints) addTrick('Искра-фонарь!', 160, pos, '#fff059');
  } else if (brk.kind === 'mailbox') {
    sfx.woodBreak(); spawnBurst(pos, 0xffffff, 12, 8, 1.1, true);
    if (awardPoints) addTrick('Почта улетела!', 150, pos, '#ff8cc8');
  }

  brk.group.updateMatrixWorld(true);
  const children = [...brk.group.children];
  children.forEach((child, idx) => {
    const wp = new THREE.Vector3(), wq = new THREE.Quaternion();
    child.getWorldPosition(wp); child.getWorldQuaternion(wq);
    brk.group.remove(child);
    const spread = (idx - children.length / 2) * 1.4;
    spawnDebrisPiece(
      child, wp, wq, 3.5,
      new THREE.Vector3(dir.x * power + (-dir.z) * spread + (Math.random() - 0.5) * 3, 4.5 + Math.random() * 5.5, dir.z * power + dir.x * spread + (Math.random() - 0.5) * 3),
      new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14)
    );
  });
}

function clearAndSpawnBreakables() {
  for (const b of breakables) {
    if (!b.broken) { scene.remove(b.group); world.removeBody(b.sensorBody); }
  }
  breakables.length = 0;
  for (const d of debrisList) { scene.remove(d.mesh); world.removeBody(d.body); }
  debrisList.length = 0;

  const pbrMats = getWorldPBRMaterials();
  const woodMat = pbrMats.planksFencePost;
  const plankMat = pbrMats.planksFenceRail;
  const ironMat = stdMat(0x2d3138, 0.45, 0.65), glowMat = new THREE.MeshBasicMaterial({ color: 0xfff3a8 });
  const redBoxMat = stdMat(0xd9362b, 0.45, 0.25);

  function registerBreakable(kind, group, x, y, z, yaw, halfExtents) {
    const gy = getTerrainHeight(x, z);
    group.position.set(x, gy, z); group.rotation.y = yaw;
    group.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
    scene.add(group);

    const sensorBody = new CANNON.Body({ mass: 0, material: matWorld, position: new CANNON.Vec3(x, gy + y, z) });
    sensorBody.quaternion.setFromEuler(0, yaw, 0);
    sensorBody.addShape(new CANNON.Box(halfExtents));

    const brk = { kind, group, sensorBody, pos: new THREE.Vector3(x, gy + y, z), broken: false };
    sensorBody.userData = { breakable: brk };

    sensorBody.addEventListener('collide', (e) => {
      if (brk.broken) return;
      const other = e.body;
      const spd = other.velocity ? other.velocity.length() : 0;
      const isPlayerDirectly = (other === playerBody) || (other === tractor.body && inTractor);
      const isByPlayer = isBodyByPlayer(other) && spd > 2.2;
      if (isPlayerDirectly || isByPlayer) {
        const hitDir = other.velocity && spd > 0.5 ? other.velocity : brk.pos.clone().sub(other.position);
        shatterBreakable(brk, hitDir, Math.max(8, spd), true);
      }
    });
    world.addBody(sensorBody);
    breakables.push(brk);
  }

  function spawnFenceSection(x, z, yaw) {
    const g = new THREE.Group();
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.35, 0.22), woodMat); p1.position.set(-1.35, 0.675, 0);
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.35, 0.22), woodMat); p2.position.set( 1.35, 0.675, 0);
    const rt = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.20, 0.12), plankMat); rt.position.set(0, 1.05, 0);
    const rb = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.20, 0.12), plankMat); rb.position.set(0, 0.52, 0);
    g.add(p1, p2, rt, rb);
    registerBreakable('fence', g, x, 0.7, z, yaw, new CANNON.Vec3(1.55, 0.7, 0.22));
  }

  function spawnBench(x, z, yaw) {
    const g = new THREE.Group();
    const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.55, 0.62), ironMat); l1.position.set(-0.95, 0.275, 0);
    const l2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.55, 0.62), ironMat); l2.position.set( 0.95, 0.275, 0);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.12, 0.64), plankMat); seat.position.set(0, 0.56, 0.02);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.52, 0.12), plankMat); back.position.set(0, 0.88, -0.26); back.rotation.x = -0.18;
    g.add(l1, l2, seat, back);
    registerBreakable('bench', g, x, 0.55, z, yaw, new CANNON.Vec3(1.15, 0.55, 0.36));
  }

  function spawnLamp(x, z) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.45, 8), ironMat); base.position.y = 0.225;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.6, 8), ironMat); pole.position.y = 2.0;
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.20, 0.52, 6), glowMat); head.position.y = 3.95;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.28, 6), ironMat); cap.position.y = 4.32;
    g.add(base, pole, head, cap);
    registerBreakable('lamp', g, x, 2.0, z, 0, new CANNON.Vec3(0.28, 2.0, 0.28));
  }

  function spawnMailbox(x, z, yaw) {
    const g = new THREE.Group();
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.15, 0.16), woodMat); post.position.y = 0.575;
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.68), redBoxMat); box.position.set(0, 1.28, 0);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.28, 0.12), stdMat(0xffe042, 0.4)); flag.position.set(0.23, 1.38, 0.1);
    g.add(post, box, flag);
    registerBreakable('mailbox', g, x, 0.75, z, yaw, new CANNON.Vec3(0.32, 0.75, 0.38));
  }

  // Заборы (Центр + Ферма + Пляж)
  [
    [-21, -13, 0], [-24.2, -13, 0], [21, -13, 0], [24.2, -13, 0],
    [-21,  14, 0], [-24.2,  14, 0], [21,  14, 0], [24.2,  14, 0],
    [-22, -136, 0], [-25.2, -136, 0], [22, -136, 0], [25.2, -136, 0],
    [-24, 114, 0], [-27.2, 114, 0],
  ].forEach(([x, z, y]) => spawnFenceSection(x, z, y));

  // Процедурные скамейки заменены на 10 динамических 3D-скамеек ./models/wooden_bench.glb (mass: 18)

  // Ломаемые декоративные фонари на центральной площади (вдоль дорог стоят 3D-фонари street_lamp_01_1k.gltf!)
  [
    [-13.5, -13.5], [13.5, 13.5], [-13.5, 13.5], [16.5, -8.5],
  ].forEach(([x, z]) => spawnLamp(x, z));

  // Почтовые ящики
  [
    [20.5, -19.5, -0.35], [-22.5, 19.5, 2.85], [22.5, 20.0, -2.80],
    [-40.5, -12.0, 1.57], [40.5, 14.0, -1.57], [-10, -142, 0.22], [-25, 118, 0.65],
  ].forEach(([x, z, y]) => spawnMailbox(x, z, y));
}

// ----------------------------------------------------------------------------
// 3. 10 ЗОЛОТЫХ ЖЕЛУДЕЙ ПО ВСЕМ 5 ЗОНАМ МИРА 500x500
// ----------------------------------------------------------------------------
const goldenAcorns = [];
const TOTAL_GOLDEN_ACORNS = 15;
let acornsCollected = 0;
let goldenSkinUnlocked = false;
const mutators = {
  superHeadbutt: false, // 5 желудей: Супер-бодание ×3
  lowGravity: false,    // 10 желудей: Низкая гравитация
  jetPig: false,        // 15 желудей: Реактивный хряк (удержание прыжка в воздухе)
};
const acornHudVal  = document.getElementById('acorn-val');
const acornHudPill = document.getElementById('acorn-pill');
const acornBarFill = document.getElementById('acorn-bar-fill');
if (acornHudVal) acornHudVal.textContent = `Жёлуди: 0 / ${TOTAL_GOLDEN_ACORNS}`;

function spawnGoldenAcorns() {
  const nutMat  = new THREE.MeshLambertMaterial({ color: 0xffd633, emissive: 0x6b4500 });
  const capMat  = new THREE.MeshLambertMaterial({ color: 0xb87614 });
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffe866, transparent: true, opacity: 0.48, side: THREE.DoubleSide });

  const acornLocations = [
    { x: -18.0, y: 10.4, z:  -18.0 }, // 1. Центр: вершина вышки с горкой
    { x:  22.0, y: 10.0, z:  -13.0 }, // 2. Центр: высоко над синим батутом во дворе
    { x: -28.0, y: 10.2, z:   24.0 }, // 3. Центр: крыша двухэтажного дома у площади
    { x: -16.0, y: 11.2, z: -152.0 }, // 4. Север: крыша большого фермерского амбара (roofHeightHooks)
    { x:   0.0, y:  1.4, z: -124.0 }, // 5. Север: центр лабиринта из сена
    { x: 148.0, y:  9.8, z:  -14.0 }, // 6. Восток: верхний ярус строительных лесов
    { x: 149.0, y: 26.2, z:    4.0 }, // 7. Восток: стрела высокого башенного крана!
    { x: 156.0, y:  9.5, z:   14.0 }, // 8. Восток: в полёте за мега-трамплином стройки
    { x:   0.0, y:  0.45, z: 136.0, rawY: true }, // 9. Юг: секретный жёлудь ПОД ПИРСОМ среди свай!
    { x:   0.0, y:  7.8, z:  160.0 }, // 10. Юг: над плавучим батутом посреди озера
    { x: -144.0, y: 11.5, z:   0.0 }, // 11. Запад: высоко над центром свинской полутрубы
    { x: -156.5, y:  9.8, z:   0.0 }, // 12. Запад: верхняя площадка полутрубы скейт-парка
    { x: -164.0, y:  8.5, z:  -26.0 }, // 13. Запад: крыша лесного коттеджа
    { x:  -24.0, y: 17.2, z:  14.0 }, // 14. Центр: вершина водонапорной башни
    { x:   26.0, y: 23.0, z: -24.0 }, // 15. Центр: в воздухе над аэротрубой на крыше дома!
  ];

  acornLocations.forEach((loc, idx) => {
    const worldY = loc.rawY ? loc.y : (Math.max(0, getTerrainHeight(loc.x, loc.z)) + loc.y);
    const g = new THREE.Group();
    g.position.set(loc.x, worldY, loc.z);

    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), nutMat);
    nut.scale.set(0.88, 1.25, 0.88);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.25, 8), nutMat);
    tip.rotation.x = Math.PI; tip.position.y = -0.56;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.48, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.48), capMat);
    cap.scale.set(0.95, 0.65, 0.95); cap.position.y = 0.23;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.25, 6), capMat);
    stem.position.y = 0.58;
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.82, 16), ringMat);
    halo.rotation.x = Math.PI / 2; halo.position.y = -0.35;

    g.add(nut, tip, cap, stem, halo);
    scene.add(g);
    const acObj = { id: idx, group: g, halo, baseY: worldY, collected: false };
    goldenAcorns.push(acObj);
    if (idx === 3) {
      roofHeightHooks.set(idx, (newY) => {
        acObj.baseY = newY;
        acObj.group.position.y = newY;
      });
    }
  });
}

function updateGoldenAcorns(dt) {
  const pPos = inTractor ? tractor.body.position : playerBody.position;
  for (const ac of goldenAcorns) {
    if (ac.collected) continue;
    ac.group.rotation.y += dt * 2.2;
    ac.group.position.y = ac.baseY + Math.sin(elapsedTime * 3.0 + ac.id) * 0.22;
    ac.halo.rotation.z -= dt * 1.8;

    const dist = Math.hypot(pPos.x - ac.group.position.x, (pPos.y + 0.4) - ac.group.position.y, pPos.z - ac.group.position.z);
    if (dist < (inTractor ? 2.8 : 1.95)) {
      ac.collected = true;
      ac.group.visible = false;
      acornsCollected++;
      if (acornHudVal) acornHudVal.textContent = `Жёлуди: ${acornsCollected} / ${TOTAL_GOLDEN_ACORNS}`;
      if (acornBarFill) acornBarFill.style.transform = `scaleX(${Math.min(1, acornsCollected / TOTAL_GOLDEN_ACORNS)})`;
      if (acornHudPill) {
        acornHudPill.classList.add('bump');
        setTimeout(() => acornHudPill.classList.remove('bump'), 200);
      }

      sfx.acornGet();
      spawnBurst(ac.group.position, 0xffe44a, 14, 10, 1.2);
      addTrick(`Золотой жёлудь (${acornsCollected}/${TOTAL_GOLDEN_ACORNS})!`, 500, ac.group.position, '#ffe44a');

      // Открытие фирменных мутаторов каждые 5 собранных желудей!
      if (acornsCollected >= 5 && !mutators.superHeadbutt) {
        mutators.superHeadbutt = true;
        setTimeout(() => {
          sfx.bank();
          spawnBurst(pPos, 0xff7b36, 20, 12, 1.3);
          addTrick('МУТАТОР: Супер-бодание ×3!', 1000, pPos, '#ff9640');
        }, 320);
      }
      if (acornsCollected >= 10 && !mutators.lowGravity) {
        mutators.lowGravity = true;
        world.gravity.set(0, -11.5, 0);
        setTimeout(() => {
          sfx.bank();
          spawnBurst(pPos, 0x75e6ff, 22, 12, 1.35);
          addTrick('МУТАТОР: Низкая гравитация!', 1500, pPos, '#75e6ff');
        }, 320);
      }
      if (acornsCollected >= TOTAL_GOLDEN_ACORNS && !mutators.jetPig) {
        mutators.jetPig = true;
        goldenSkinUnlocked = true;
        if (acornHudPill) acornHudPill.classList.add('unlocked');
        setTimeout(() => {
          sfx.bank();
          spawnBurst(pPos, 0xffd700, 26, 14, 1.45);
          addTrick('МУТАТОР: Реактивный хряк (держи Прыжок)!', 2500, pPos, '#ffd970');
        }, 350);
      }
    }
  }
}

// ----------------------------------------------------------------------------
// ----------------------------------------------------------------------------
// КЭШИРУЮЩИЙ ЗАГРУЗЧИК 14 НОВЫХ 3D-МОДЕЛЕЙ ПРОПСОВ (./models/*.gltf + ./models/textures/)
// ----------------------------------------------------------------------------
const gltfPropTemplateCache = new Map(); // cacheKey -> Promise<{ template, size } | null>

function loadNormalizedGltfTemplate(filename, targetSize = 1.0, scaleMode = 'height', groundAligned = true, autoHorizontalCar = false, autoThinZ = false) {
  const cacheKey = `${filename}|${targetSize}|${scaleMode}|${groundAligned}|${autoHorizontalCar}|${autoThinZ}`;
  if (!gltfPropTemplateCache.has(cacheKey)) {
    const promise = new Promise((resolve) => {
      envGltfLoader.load(
        `${MODEL_DIR}${filename}`,
        (gltf) => {
          const raw = gltf.scene || (gltf.scenes && gltf.scenes[0]);
          if (!raw) {
            resolve(null);
            return;
          }

          // Скрываем и отключаем внутренние технические меши-тени ('Shadow_Catcher' и т.п.) ДО расчёта Box3!
          const hiddenShadowNodes = [];
          raw.traverse((child) => {
            if (child.name && /shadow/i.test(child.name)) {
              child.visible = false;
              hiddenShadowNodes.push(child);
            }
          });
          for (const hn of hiddenShadowNodes) {
            if (hn.parent) hn.parent.remove(hn);
          }

          const wrapper = new THREE.Group();
          const orient = new THREE.Group();
          let sourceNode = raw;

          // Пожарный гидрант (fire_hydrant_1k.gltf): удаляем бесцветный дубликат рядом с красным гидрантом!
          if (/fire_hydrant/i.test(filename)) {
            raw.updateMatrixWorld(true);
            const allMeshes = [];
            raw.traverse((o) => {
              if (o.isMesh && o.visible) allMeshes.push(o);
            });
            const mItems = allMeshes.map((m) => {
              const b = new THREE.Box3().setFromObject(m);
              const c = new THREE.Vector3(), sz = new THREE.Vector3();
              b.getCenter(c); b.getSize(sz);
              const mats = Array.isArray(m.material) ? m.material : [m.material];
              let redScore = 0;
              let hasTex = 0;
              for (const mt of mats) {
                if (!mt) continue;
                if (mt.map) {
                  hasTex += 1;
                  const px = sampleNativeTexturePixels(mt.map);
                  if (px) {
                    let rAcc = 0, gAcc = 0, bAcc = 0, samples = 0;
                    const step = Math.max(4, Math.floor((px.w * px.h) / 180)) * 4;
                    for (let idx = 0; idx < px.data.length; idx += step) {
                      if (px.data[idx + 3] < 40) continue;
                      rAcc += px.data[idx] / 255;
                      gAcc += px.data[idx + 1] / 255;
                      bAcc += px.data[idx + 2] / 255;
                      samples++;
                    }
                    if (samples > 0) {
                      const ar = rAcc / samples, ag = gAcc / samples, ab = bAcc / samples;
                      redScore += (ar - Math.max(ag, ab)) * 8.0 + (Math.max(ar, ag, ab) - Math.min(ar, ag, ab)) * 3.0;
                    }
                  }
                }
                if (mt.color) {
                  redScore += (mt.color.r - Math.max(mt.color.g, mt.color.b)) * 6.0;
                }
              }
              const badName = /grey|gray|clay|raw|dup|copy|lod|proxy|backup|alt/i.test(m.name || '') ? -5 : 0;
              return { m, b, c, sz, score: hasTex * 2.5 + redScore + badName };
            });

            // Кластеризуем меши по горизонтали XZ (красный гидрант и бесцветный дубликат сбоку -> разные кластеры)
            const hClusters = [];
            for (const it of mItems) {
              let targetCl = null;
              for (const cl of hClusters) {
                const ref = cl[0];
                const horizDist = Math.hypot(it.c.x - ref.c.x, it.c.z - ref.c.z);
                const maxFp = Math.max(it.sz.x, it.sz.z, ref.sz.x, ref.sz.z);
                if (horizDist < Math.max(0.18, maxFp * 0.55)) {
                  targetCl = cl;
                  break;
                }
              }
              if (targetCl) targetCl.push(it);
              else hClusters.push([it]);
            }

            if (hClusters.length >= 2) {
              // Оставляем строго ОДИН самый яркий красный кластер, удаляя бесцветный дубликат!
              hClusters.sort((a, b) => {
                const sA = a.reduce((acc, x) => acc + x.score, 0) / a.length;
                const sB = b.reduce((acc, x) => acc + x.score, 0) / b.length;
                return sB - sA;
              });
              const redGrp = new THREE.Group();
              const chosen = hClusters[0];
              for (const part of chosen) {
                const clonedMesh = part.m.clone();
                part.m.updateMatrixWorld(true);
                clonedMesh.matrixAutoUpdate = true;
                part.m.matrixWorld.decompose(clonedMesh.position, clonedMesh.quaternion, clonedMesh.scale);
                redGrp.add(clonedMesh);
              }
              sourceNode = redGrp;
            }
          }

          // Защита от мульти-паков в .gltf (урны, модульные заборы, столбы, пожарные лестницы):
          // извлекаем строго ОДИН основной модуль!
          if (/metal_trash_can|modular_chainlink_fence|modular_electricity_poles|modular_fire_escape/i.test(filename)) {
            raw.updateMatrixWorld(true);
            let container = raw;
            while (container.children.length === 1 && !container.children[0].isMesh && container.children[0].children.length > 0) {
              container = container.children[0];
            }
            const subNodes = container.children.filter((ch) => {
              let hasM = false;
              ch.traverse((o) => { if (o.isMesh && o.visible) hasM = true; });
              return hasM;
            });
            if (subNodes.length >= 2) {
              const items = subNodes.map((ch) => {
                const b = new THREE.Box3().setFromObject(ch);
                const c = new THREE.Vector3(), sz = new THREE.Vector3();
                b.getCenter(c); b.getSize(sz);
                return { ch, b, c, sz };
              });
              // Группируем по XZ-центру (урна + её крышка над ней — одна группа; вторая урна сбоку — отдельная группа)
              const clusters = [];
              for (const it of items) {
                let targetCluster = null;
                for (const cl of clusters) {
                  const ref = cl[0];
                  const horizDist = Math.hypot(it.c.x - ref.c.x, it.c.z - ref.c.z);
                  const maxFootprint = Math.max(it.sz.x, it.sz.z, ref.sz.x, ref.sz.z);
                  if (horizDist < Math.max(0.15, maxFootprint * 0.45)) {
                    targetCluster = cl;
                    break;
                  }
                }
                if (targetCluster) targetCluster.push(it);
                else clusters.push([it]);
              }
              if (clusters.length >= 2) {
                // Выбираем один самый высокий/основной одиночный кластер
                clusters.sort((a, b) => {
                  const hA = Math.max(...a.map((x) => x.b.max.y)) - Math.min(...a.map((x) => x.b.min.y));
                  const hB = Math.max(...b.map((x) => x.b.max.y)) - Math.min(...b.map((x) => x.b.min.y));
                  return hB - hA;
                });
                const singleGrp = new THREE.Group();
                for (const part of clusters[0]) {
                  singleGrp.add(part.ch.clone(true));
                }
                sourceNode = singleGrp;
              }
            }
          }

          orient.add(sourceNode);
          wrapper.add(orient);
          wrapper.updateMatrixWorld(true);

          const rawBox = new THREE.Box3().setFromObject(orient);
          if (rawBox.isEmpty()) {
            resolve(null);
            return;
          }
          const rawSize = new THREE.Vector3();
          rawBox.getSize(rawSize);

          if (autoHorizontalCar) {
            if (rawSize.y > Math.max(rawSize.x, rawSize.z) * 1.05) {
              orient.rotation.x = -Math.PI / 2;
              orient.updateMatrixWorld(true);
            }
            const hBox = new THREE.Box3().setFromObject(orient);
            const hSize = new THREE.Vector3();
            hBox.getSize(hSize);
            if (hSize.x > hSize.z * 1.12) {
              orient.rotation.y += Math.PI / 2;
              orient.updateMatrixWorld(true);
            }
          }
          if (autoThinZ) {
            const tBox = new THREE.Box3().setFromObject(orient);
            const tSize = new THREE.Vector3();
            tBox.getSize(tSize);
            if (tSize.z > tSize.x * 1.15) {
              orient.rotation.y += Math.PI / 2;
              orient.updateMatrixWorld(true);
            }
          }

          const orientedBox = new THREE.Box3().setFromObject(orient);
          const orientedSize = new THREE.Vector3();
          orientedBox.getSize(orientedSize);

          const denom = scaleMode === 'maxHoriz'
            ? Math.max(0.01, orientedSize.x, orientedSize.z)
            : Math.max(0.01, orientedSize.y);
          const s = targetSize / denom;
          orient.scale.multiplyScalar(s);

          wrapper.updateMatrixWorld(true);
          const scaledBox = new THREE.Box3().setFromObject(wrapper);
          const center = new THREE.Vector3();
          const finalSize = new THREE.Vector3();
          scaledBox.getCenter(center);
          scaledBox.getSize(finalSize);

          orient.position.x -= center.x;
          orient.position.z -= center.z;
          orient.position.y -= groundAligned ? scaledBox.min.y : center.y;

          const isBush = /bush/i.test(filename);
          wrapper.traverse((obj) => {
            if (!obj.isMesh) return;
            obj.castShadow = false;
            obj.receiveShadow = true;
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            const fixedMats = mats.map((origM) => {
              if (!origM) return origM;
              if (!isBush) {
                const needsRedBoost = /fire_hydrant/i.test(filename) && !origM.map;
                return convertToLightweightLambert(origM, needsRedBoost ? { tintHex: 0xd92b24 } : {});
              }
              // Естественный травянисто-оливковый материал кустов (color: 0x52702c, гармонирует с травой)
              const hasSeparateAlpha = Boolean(origM.alphaMap);
              return makeLightMat({
                color: 0x52702c,
                map: null,
                aoMap: null,
                normalMap: null,
                roughnessMap: null,
                metalnessMap: null,
                alphaMap: hasSeparateAlpha ? origM.alphaMap : null,
                alphaTest: hasSeparateAlpha ? 0.5 : 0.0,
                transparent: false,
                depthWrite: true,
                vertexColors: false,
                roughness: 0.80,
                metalness: 0.0,
                envMapIntensity: 0.85,
                side: THREE.DoubleSide,
              });
            });
            obj.material = Array.isArray(obj.material) ? fixedMats : fixedMats[0];
          });

          resolve({ template: wrapper, size: finalSize });
        },
        undefined,
        (err) => {
          console.warn(`Не удалось загрузить 3D-пропс ${MODEL_DIR}${filename}:`, err);
          checkLocalGlbProtocolHint();
          resolve(null);
        }
      );
    });
    gltfPropTemplateCache.set(cacheKey, promise);
  }
  return gltfPropTemplateCache.get(cacheKey);
}

// Расставляет тяжёлые/статичные объекты на обочинах и полянах (валуны, кусты, машины под тентом, складские роллеты)
function spawnStaticWorldModels() {
  // 1. Тяжёлые валуны (namaqualand_boulder_05_1k.gltf) на обочинах дорог, у озера и на лесных полянах
  const BOULDER_SPOTS = [
    { x: -16.5, z:  28.0, size: 3.1, yaw: 0.4 },
    { x:  19.0, z:  34.0, size: 2.8, yaw: 1.9 },
    { x: -34.0, z: -26.0, size: 3.6, yaw: 2.7 },
    { x:  38.0, z: -38.0, size: 3.3, yaw: 0.9 },
    { x: -12.0, z: -78.0, size: 3.2, yaw: 1.3 },
    { x:  14.0, z: -96.0, size: 3.9, yaw: 3.8 },
    { x: -24.0, z:-122.0, size: 3.4, yaw: 5.1 },
    { x:  62.0, z:  14.0, size: 3.5, yaw: 2.2 },
    { x:  98.0, z: -16.0, size: 4.1, yaw: 0.6 },
    { x: -62.0, z:  16.0, size: 3.7, yaw: 4.4 },
    { x: -96.0, z: -18.0, size: 4.3, yaw: 1.7 },
    { x: -34.0, z: 148.0, size: 3.8, yaw: 2.5 },
    { x:  36.0, z: 150.0, size: 3.4, yaw: 0.2 },
    { x:  18.0, z:  88.0, size: 3.0, yaw: 3.1 },
  ];
  for (const b of BOULDER_SPOTS) noTreeZones.push({ x: b.x, z: b.z, r: b.size * 0.95 });

  loadNormalizedGltfTemplate('namaqualand_boulder_05_1k.gltf', 1.0, 'maxHoriz', true).then((tpl) => {
    if (!tpl) return;
    const grp = new THREE.Group();
    grp.name = 'static_boulders';
    for (const sp of BOULDER_SPOTS) {
      const gy = getMinTerrainHeightInRadius(sp.x, sp.z, sp.size * 0.45);
      const clone = tpl.template.clone(true);
      clone.position.set(sp.x, gy - 0.22, sp.z);
      clone.rotation.y = sp.yaw;
      clone.scale.setScalar(sp.size);
      grp.add(clone);

      const hx = Math.max(0.5, (tpl.size.x * sp.size) * 0.44);
      const hy = Math.max(0.45, (tpl.size.y * sp.size) * 0.46);
      const hz = Math.max(0.5, (tpl.size.z * sp.size) * 0.44);
      const body = new CANNON.Body({
        mass: 0,
        material: matWorld,
        position: new CANNON.Vec3(sp.x, gy + hy - 0.18, sp.z),
      });
      body.quaternion.setFromEuler(0, sp.yaw, 0);
      body.addShape(new CANNON.Box(new CANNON.Vec3(hx, hy, hz)));
      world.addBody(body);
    }
    scene.add(grp);
  });

  // 2. Кусты (wild_rooibos_bush_1k.gltf) на обочинах, полянах и у заборов через clone()
  const BUSH_SPOTS = [
    [-19, -8, 1.35], [19, -11, 1.45], [-19, 17, 1.30], [18, 19, 1.50],
    [-33, 14, 1.60], [34, -15, 1.55], [-11, -30, 1.35], [11, -44, 1.45],
    [-10, -56, 1.50], [10, -74, 1.40], [-11, -108, 1.55], [24, -134, 1.65],
    [-10, 32, 1.40], [11, 48, 1.50], [-11, 68, 1.45], [12, 92, 1.60],
    [-22, 118, 1.50], [22, 118, 1.45], [28, -11, 1.35], [52, 11, 1.55],
    [82, -11, 1.50], [108, 12, 1.45], [-28, 11, 1.40], [-54, -11, 1.60],
    [-86, 12, 1.70], [-108, -14, 1.55], [-128, 28, 1.65], [38, 134, 1.50],
  ];
  loadNormalizedGltfTemplate('wild_rooibos_bush_1k.gltf', 1.0, 'height', true).then((tpl) => {
    if (!tpl) return;
    const grp = new THREE.Group();
    grp.name = 'static_rooibos_bushes';
    // Лёгкая естественная вариация травянисто-оливковых оттенков вокруг 0x52702c (кэшированный пул материалов -> 0 потерь FPS)
    const bushShades = [0x52702c, 0x5a7930, 0x4b6828, 0x5d7d34, 0x4e6c2a];
    const shadeMatCache = new Map();
    function getShadedBushMat(baseMat, shadeHex) {
      const k = `${baseMat.uuid}|${shadeHex}`;
      if (!shadeMatCache.has(k)) {
        const clonedM = baseMat.clone();
        clonedM.color.setHex(shadeHex);
        clonedM.needsUpdate = true;
        shadeMatCache.set(k, clonedM);
      }
      return shadeMatCache.get(k);
    }

    BUSH_SPOTS.forEach(([bx, bz, bh], idx) => {
      const clone = tpl.template.clone(true);
      const shadeHex = bushShades[idx % bushShades.length];
      clone.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        o.material = Array.isArray(o.material)
          ? o.material.map((m) => getShadedBushMat(m, shadeHex))
          : getShadedBushMat(o.material, shadeHex);
      });
      clone.position.set(bx, getMinTerrainHeightInRadius(bx, bz, 0.55) - 0.12, bz);
      clone.rotation.y = (idx * 1.618) % (Math.PI * 2);
      const wScale = bh * (0.92 + (idx % 3) * 0.08);
      clone.scale.set(wScale, bh, wScale);
      grp.add(clone);
    });
    scene.add(grp);
  });

  // 3. Тяжёлые статичные машины под тентом (covered_car_1k.gltf) с точным твёрдым коллайдером (Box3)
  const COVERED_CAR_SPOTS = [
    { x:  34.5, z: -15.5, yaw:  0.20 }, // Центральная деревня — у дома на северо-востоке
    { x: -35.5, z:  16.5, yaw: -0.45 }, // Центральная деревня — у дома на юго-западе
    { x: -24.0, z:-144.0, yaw:  0.30 }, // Большая ферма — рядом с амбаром
    { x: 154.0, z: -26.0, yaw: -1.45 }, // Стройплощадка — на обочине у бытовки
    { x: -14.5, z: 102.0, yaw:  0.18 }, // Южная дорога — обочина перед пляжем
    { x:-152.0, z: -24.0, yaw:  1.10 }, // Западный лес — на опушке у домика
  ];
  for (const c of COVERED_CAR_SPOTS) noTreeZones.push({ x: c.x, z: c.z, r: 5.5 });

  loadNormalizedGltfTemplate('covered_car_1k.gltf', 4.8, 'maxHoriz', true, true).then((tpl) => {
    if (!tpl) return;
    const grp = new THREE.Group();
    grp.name = 'static_covered_cars';
    const localSize = new THREE.Vector3();
    const localCenter = new THREE.Vector3();

    for (const sp of COVERED_CAR_SPOTS) {
      const gy = getMinTerrainHeightInRadius(sp.x, sp.z, 1.4);
      const clone = tpl.template.clone(true);

      // Считаем точный неповёрнутый Box3 прямо по клону модели, чтобы коллайдер на 100% совпадал с чёрным тентом
      clone.position.set(0, 0, 0);
      clone.rotation.set(0, 0, 0);
      clone.updateMatrixWorld(true);
      const carBox = new THREE.Box3().setFromObject(clone);
      carBox.getSize(localSize);
      carBox.getCenter(localCenter);

      const baseY = gy - carBox.min.y - 0.02;
      clone.position.set(sp.x, baseY, sp.z);
      clone.rotation.y = sp.yaw;
      grp.add(clone);

      const cosY = Math.cos(sp.yaw);
      const sinY = Math.sin(sp.yaw);
      const cx = sp.x + localCenter.x * cosY + localCenter.z * sinY;
      const cz = sp.z - localCenter.x * sinY + localCenter.z * cosY;
      const hx = Math.max(0.95, localSize.x * 0.50);
      const hy = Math.max(0.72, localSize.y * 0.50);
      const hz = Math.max(1.80, localSize.z * 0.50);
      const cy = baseY + localCenter.y;

      // 1) Твёрдый статический CANNON.Box-коллайдер для физики (трактор, пропсы, рэгдолл, взрывы)
      const body = new CANNON.Body({
        mass: 0,
        type: CANNON.Body.STATIC,
        material: matWorld,
        position: new CANNON.Vec3(cx, cy, cz),
      });
      body.quaternion.setFromEuler(0, sp.yaw, 0);
      body.addShape(new CANNON.Box(new CANNON.Vec3(hx, hy, hz)));
      body.collisionResponse = true;
      body.updateBoundingRadius();
      body.updateAABB();
      world.addBody(body);

      // 2) Точный OBB-коллайдер из Box3 для гарантированного упора хряка в тент и запрыгивания на крышу
      coveredCarColliders.push({
        cx,
        cz,
        minY: cy - hy,
        maxY: cy + hy,
        hx,
        hz,
        cosY,
        sinY,
      });
    }
    scene.add(grp);
  });

  // 4. Уличные фонари (./models/street_lamp_01_1k.gltf) вдоль главных дорог каждые 24м со статическими коллизиями
  const STREET_LAMP_SPOTS = [];
  for (let z = -120; z <= 120; z += 24) {
    if (Math.abs(z) < 20) continue;
    STREET_LAMP_SPOTS.push({ x: 5.9, z, yaw: -Math.PI / 2 });
  }
  for (let x = -96; x <= 96; x += 24) {
    if (Math.abs(x) < 20) continue;
    STREET_LAMP_SPOTS.push({ x, z: 5.9, yaw: Math.PI });
  }
  for (const sp of STREET_LAMP_SPOTS) noTreeZones.push({ x: sp.x, z: sp.z, r: 2.2 });

  loadPlantVariants('street_lamp_01_1k.gltf', 'height', { isOpaqueSolid: true }).then((variants) => {
    if (!variants) return;
    const lampTransforms = STREET_LAMP_SPOTS.map((sp) => {
      const gy = getTerrainHeight(sp.x, sp.z);
      const b = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: matWorld, position: new CANNON.Vec3(sp.x, gy + 2.6, sp.z) });
      b.addShape(new CANNON.Cylinder(0.22, 0.28, 5.2, 6));
      b.updateBoundingRadius(); b.updateAABB();
      world.addBody(b);
      return { x: sp.x, y: gy - 0.05, z: sp.z, rotY: sp.yaw, sx: 5.4, sy: 5.4, sz: 5.4 };
    });
    buildInstancedPlantGroup([variants[0]], lampTransforms, { castShadow: false, receiveShadow: true });
  });

  // 5. Столбы ЛЭП (./models/modular_electricity_poles_1k.gltf — одиночный столб через InstancedMesh) каждые 24м + коллизии
  const POWER_POLE_SPOTS = [];
  for (let z = -120; z <= 120; z += 24) {
    if (Math.abs(z) < 20) continue;
    POWER_POLE_SPOTS.push({ x: -6.6, z, yaw: 0 });
  }
  for (let x = -96; x <= 96; x += 24) {
    if (Math.abs(x) < 20) continue;
    POWER_POLE_SPOTS.push({ x, z: -6.6, yaw: Math.PI / 2 });
  }
  for (const sp of POWER_POLE_SPOTS) noTreeZones.push({ x: sp.x, z: sp.z, r: 2.5 });

  loadPlantVariants('modular_electricity_poles_1k.gltf', 'height', { isOpaqueSolid: true }).then((variants) => {
    if (!variants) return;
    // Выбираем ровно один самый стройный вертикальный столб из модульного набора
    let bestVariant = variants[0];
    let bestSlender = -1;
    for (const v of variants) {
      const p0 = v[0];
      const maxXZ = p0 && p0.aspect ? Math.max(0.05, p0.aspect.x, p0.aspect.z) : 0.4;
      const slender = 1.0 / maxXZ;
      if (slender > bestSlender) { bestSlender = slender; bestVariant = v; }
    }
    const poleTransforms = POWER_POLE_SPOTS.map((sp) => {
      const gy = getTerrainHeight(sp.x, sp.z);
      const b = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: matWorld, position: new CANNON.Vec3(sp.x, gy + 4.4, sp.z) });
      b.addShape(new CANNON.Cylinder(0.26, 0.34, 8.8, 6));
      b.updateBoundingRadius(); b.updateAABB();
      world.addBody(b);
      return { x: sp.x, y: gy - 0.08, z: sp.z, rotY: sp.yaw, sx: 9.2, sy: 9.2, sz: 9.2 };
    });
    buildInstancedPlantGroup([bestVariant], poleTransforms, { castShadow: false, receiveShadow: true });
  });

  // 6. Мачты прожекторов (./models/flood_lights_1k.gltf — 6 шт.) по углам скейт-парка и стройплощадки
  const FLOOD_LIGHT_SPOTS = [
    { x: -166.5, z: -24.0, yaw:  0.75 }, // Скейт-парк СЗ
    { x: -166.5, z:  24.0, yaw:  2.35 }, // Скейт-парк ЮЗ
    { x: -112.0, z: -24.0, yaw: -0.75 }, // Скейт-парк СВ
    { x: -112.0, z:  24.0, yaw: -2.35 }, // Скейт-парк ЮВ
    { x:  113.0, z: -28.0, yaw:  0.80 }, // Стройплощадка СЗ
    { x:  168.0, z:  28.0, yaw: -2.40 }, // Стройплощадка ЮВ
  ];
  for (const sp of FLOOD_LIGHT_SPOTS) noTreeZones.push({ x: sp.x, z: sp.z, r: 3.0 });

  loadNormalizedGltfTemplate('flood_lights_1k.gltf', 5.8, 'height', true).then((tpl) => {
    if (!tpl) return;
    const grp = new THREE.Group();
    grp.name = 'static_flood_lights';
    for (const sp of FLOOD_LIGHT_SPOTS) {
      const gy = getTerrainHeight(sp.x, sp.z);
      const clone = tpl.template.clone(true);
      clone.position.set(sp.x, gy - 0.04, sp.z);
      clone.rotation.y = sp.yaw;
      grp.add(clone);
      const b = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: matWorld, position: new CANNON.Vec3(sp.x, gy + 2.8, sp.z) });
      b.addShape(new CANNON.Box(new CANNON.Vec3(0.45, 2.8, 0.45)));
      b.updateBoundingRadius(); b.updateAABB();
      world.addBody(b);
    }
    scene.add(grp);
  });

  // 7. Бетонные дорожные блоки (concrete_road_barrier_1k.gltf и concrete_road_barrier_02_1k.gltf) у стройки и на поворотах
  const BARRIER_1_SPOTS = [
    { x: 108.5, z:  -9.0, yaw: Math.PI / 2 },
    { x: 108.5, z:   9.0, yaw: Math.PI / 2 },
    { x: 120.0, z:  29.5, yaw: 0 },
    { x: 156.0, z:  29.5, yaw: 0 },
    { x: -107.0, z: -10.0, yaw: Math.PI / 2 },
    { x:   -9.5, z:-108.0, yaw: 0.25 },
  ];
  const BARRIER_2_SPOTS = [
    { x: 108.5, z: -13.2, yaw: Math.PI / 2 },
    { x: 108.5, z:  13.2, yaw: Math.PI / 2 },
    { x: 124.2, z:  29.5, yaw: 0 },
    { x: 160.2, z:  29.5, yaw: 0 },
    { x: -107.0, z:  10.0, yaw: Math.PI / 2 },
    { x:    9.5, z:-108.0, yaw: -0.25 },
  ];

  function spawnConcreteBarriers(filename, spots) {
    loadNormalizedGltfTemplate(filename, 3.4, 'maxHoriz', true, false, true).then((tpl) => {
      if (!tpl) return;
      const grp = new THREE.Group();
      for (const sp of spots) {
        const gy = getTerrainHeight(sp.x, sp.z);
        const clone = tpl.template.clone(true);
        clone.position.set(sp.x, gy - 0.03, sp.z);
        clone.rotation.y = sp.yaw;
        grp.add(clone);

        const hx = Math.max(0.35, tpl.size.x * 0.5);
        const hy = Math.max(0.38, tpl.size.y * 0.5);
        const hz = Math.max(0.35, tpl.size.z * 0.5);
        const b = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: matWorld, position: new CANNON.Vec3(sp.x, gy + hy, sp.z) });
        b.quaternion.setFromEuler(0, sp.yaw, 0);
        b.addShape(new CANNON.Box(new CANNON.Vec3(hx, hy, hz)));
        b.updateBoundingRadius(); b.updateAABB();
        world.addBody(b);

        coveredCarColliders.push({
          cx: sp.x, cz: sp.z, minY: gy, maxY: gy + tpl.size.y,
          hx, hz, cosY: Math.cos(sp.yaw), sinY: Math.sin(sp.yaw),
        });
      }
      scene.add(grp);
    });
  }
  spawnConcreteBarriers('concrete_road_barrier_1k.gltf', BARRIER_1_SPOTS);
  spawnConcreteBarriers('concrete_road_barrier_02_1k.gltf', BARRIER_2_SPOTS);

  // 8. Забор-рабица (./models/modular_chainlink_fence_1k.gltf) вокруг стройплощадки со статическими коллизиями
  const CHAINLINK_SPOTS = [];
  for (let x = 114; x <= 156; x += 6) {
    CHAINLINK_SPOTS.push({ x, z: -32.2, yaw: 0 });
    CHAINLINK_SPOTS.push({ x, z:  32.2, yaw: 0 });
  }
  for (let z = -12; z <= 24; z += 6) {
    CHAINLINK_SPOTS.push({ x: 172.2, z, yaw: Math.PI / 2 });
  }
  loadNormalizedGltfTemplate('modular_chainlink_fence_1k.gltf', 6.0, 'maxHoriz', true, false, true).then((tpl) => {
    if (!tpl) return;
    const grp = new THREE.Group();
    grp.name = 'static_chainlink_fences';
    const hx = Math.max(2.8, tpl.size.x * 0.5);
    const hy = Math.max(1.1, tpl.size.y * 0.5);
    const hz = Math.max(0.22, tpl.size.z * 0.5);

    for (const sp of CHAINLINK_SPOTS) {
      const gy = getTerrainHeight(sp.x, sp.z);
      const clone = tpl.template.clone(true);
      clone.position.set(sp.x, gy - 0.04, sp.z);
      clone.rotation.y = sp.yaw;
      grp.add(clone);

      const b = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: matWorld, position: new CANNON.Vec3(sp.x, gy + hy, sp.z) });
      b.quaternion.setFromEuler(0, sp.yaw, 0);
      b.addShape(new CANNON.Box(new CANNON.Vec3(hx, hy, hz)));
      b.updateBoundingRadius(); b.updateAABB();
      world.addBody(b);

      coveredCarColliders.push({
        cx: sp.x, cz: sp.z, minY: gy, maxY: gy + hy * 2,
        hx, hz, cosY: Math.cos(sp.yaw), sinY: Math.sin(sp.yaw),
      });
    }
    scene.add(grp);
  });

  // 9. Пожарная лестница (./models/modular_fire_escape_1k.gltf) сбоку от большого амбара (-16, -152)
  //    и двухэтажного дома на площади (26, -24) со ступенчатыми коллизиями для подъёма на крышу!
  const FIRE_ESCAPE_SPOTS = [
    // Сбоку большого фермерского амбара (-16, -152, yaw=0.22, w=14, dep=10.5, eaveY=7.7м -> прямо к крыше с Жёлудем!)
    { x: -8.1, z: -153.7, yaw: 0.22 + Math.PI / 2, topY: 7.75, runLen: 9.2 },
    // Сбоку двухэтажного дома у центральной площади (26, -24, yaw=-0.35, w=10, dep=8.2, eaveY=7.1м)
    { x: 31.6, z: -22.0, yaw: -0.35 + Math.PI / 2, topY: 7.15, runLen: 8.4 },
  ];
  loadNormalizedGltfTemplate('modular_fire_escape_1k.gltf', 7.6, 'height', true).then((tpl) => {
    const grp = new THREE.Group();
    grp.name = 'static_fire_escapes';
    const metalMat = getWorldPBRMaterials().metalPlate;

    for (const fe of FIRE_ESCAPE_SPOTS) {
      const gy = getTerrainHeight(fe.x, fe.z);
      if (tpl) {
        const clone = tpl.template.clone(true);
        const scaleY = fe.topY / Math.max(0.5, tpl.size.y);
        clone.scale.set(scaleY, scaleY, scaleY);
        clone.position.set(fe.x, gy - 0.04, fe.z);
        clone.rotation.y = fe.yaw;
        grp.add(clone);
      }

      // Ступенчатые + плавно-наклонные коллизии (CANNON.Body mass: 0), чтобы хряк уверенно забегал на крышу!
      const feCos = Math.cos(fe.yaw);
      const feSin = Math.sin(fe.yaw);
      const slopeAng = Math.atan2(fe.topY, fe.runLen);
      const slopeLen = Math.hypot(fe.runLen, fe.topY);
      const stairW = 1.65;

      // Визуальная опорная рампа-мостик, если 3D-модель короче свеса (гарантирует плавный выход на крышу)
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(stairW, 0.16, 2.2), metalMat);
      const topLx = 0, topLz = fe.runLen * 0.5 + 0.6;
      bridge.position.set(
        fe.x + topLx * feCos + topLz * feSin,
        gy + fe.topY - 0.06,
        fe.z - topLx * feSin + topLz * feCos
      );
      bridge.rotation.y = fe.yaw;
      grp.add(bridge);

      const qSlope = new CANNON.Quaternion().setFromEuler(0, fe.yaw, 0)
        .mult(new CANNON.Quaternion().setFromEuler(-slopeAng, 0, 0));
      const stairBody = new CANNON.Body({
        mass: 0,
        type: CANNON.Body.STATIC,
        material: matWorld,
        position: new CANNON.Vec3(fe.x, gy + fe.topY * 0.5 - 0.08, fe.z),
        quaternion: qSlope,
      });
      stairBody.addShape(new CANNON.Box(new CANNON.Vec3(stairW * 0.5, 0.18, slopeLen * 0.5)));
      stairBody.updateBoundingRadius(); stairBody.updateAABB();
      world.addBody(stairBody);

      // Верхняя площадка-выход на крышу
      const landingBody = new CANNON.Body({
        mass: 0,
        type: CANNON.Body.STATIC,
        material: matWorld,
        position: new CANNON.Vec3(bridge.position.x, bridge.position.y, bridge.position.z),
      });
      landingBody.quaternion.setFromEuler(0, fe.yaw, 0);
      landingBody.addShape(new CANNON.Box(new CANNON.Vec3(stairW * 0.5, 0.12, 1.15)));
      landingBody.updateBoundingRadius(); landingBody.updateAABB();
      world.addBody(landingBody);
    }
    scene.add(grp);
  });

  // 10. Летнее кафе с зонтиками (./models/terrace_cafe.glb) на освободившейся площади и у набережной возле пирса!
  const TERRACE_CAFE_SPOTS = [
    { x: -11.2, z:   9.2, yaw:  0.32, targetH: 3.15 }, // Освободившаяся «Деревенская площадь» (на месте старого силоса)
    { x:  11.8, z: 123.5, yaw: -0.45, targetH: 3.15 }, // У набережной возле пирса
  ];
  for (const cf of TERRACE_CAFE_SPOTS) noTreeZones.push({ x: cf.x, z: cf.z, r: 7.5 });

  loadNormalizedGltfTemplate('terrace_cafe.glb', 3.15, 'height', true).then((tpl) => {
    if (!tpl) return;
    const grp = new THREE.Group();
    grp.name = 'static_terrace_cafes';
    cafeTableAnchors.length = 0;

    for (const sp of TERRACE_CAFE_SPOTS) {
      const gy = getTerrainHeight(sp.x, sp.z);
      const clone = tpl.template.clone(true);
      clone.position.set(sp.x, gy - 0.02, sp.z);
      clone.rotation.y = sp.yaw;
      grp.add(clone);
      clone.updateMatrixWorld(true);

      // Извлекаем отдельные коллизии для столов и зонтиков, чтобы хряк ходил между ними и запрыгивал на столики!
      const meshBoxes = [];
      clone.traverse((o) => {
        if (!o.isMesh || !o.visible) return;
        const b = new THREE.Box3().setFromObject(o);
        if (b.isEmpty()) return;
        const c = new THREE.Vector3(), sz = new THREE.Vector3();
        b.getCenter(c); b.getSize(sz);
        meshBoxes.push({ o, b, c, sz, name: (o.name || '').toLowerCase() });
      });

      // Кластеризуем части кафе по XZ (каждый стол с его ножками и зонтиком — отдельный кластер)
      const tableClusters = [];
      for (const mb of meshBoxes) {
        // Пропускаем гигантскую подложку/пол, если она покрывает всё кафе сразу
        if (mb.sz.x > tpl.size.x * 0.78 && mb.sz.z > tpl.size.z * 0.78 && mb.sz.y < 0.25) continue;
        let dest = null;
        for (const cl of tableClusters) {
          const ref = cl[0];
          if (Math.hypot(mb.c.x - ref.c.x, mb.c.z - ref.c.z) < 1.35) {
            dest = cl;
            break;
          }
        }
        if (dest) dest.push(mb);
        else tableClusters.push([mb]);
      }

      const addedTablesForCafe = [];
      if (tableClusters.length >= 2) {
        for (const cl of tableClusters) {
          const ub = new THREE.Box3();
          let tableSurfaceY = gy + 0.80;
          let hasUmbrella = false;
          for (const part of cl) {
            ub.union(part.b);
            if (/table|desk|top|counter/i.test(part.name) && part.b.max.y > gy + 0.45 && part.b.max.y < gy + 1.35) {
              tableSurfaceY = part.b.max.y;
            }
            if (part.b.max.y > gy + 1.9) hasUmbrella = true;
          }
          const c = new THREE.Vector3(), sz = new THREE.Vector3();
          ub.getCenter(c); ub.getSize(sz);
          const tableH = Math.min(0.88, Math.max(0.55, tableSurfaceY - gy));
          const tableR = Math.min(0.92, Math.max(0.45, Math.min(sz.x, sz.z) * 0.42));

          // Статическая коллизия столика (на который хряк может запрыгнуть!)
          const tBody = new CANNON.Body({
            mass: 0,
            type: CANNON.Body.STATIC,
            material: matWorld,
            position: new CANNON.Vec3(c.x, gy + tableH * 0.5, c.z),
          });
          tBody.addShape(new CANNON.Box(new CANNON.Vec3(tableR, tableH * 0.5, tableR)));
          tBody.updateBoundingRadius(); tBody.updateAABB();
          world.addBody(tBody);

          coveredCarColliders.push({
            cx: c.x, cz: c.z, minY: gy, maxY: gy + tableH,
            hx: tableR, hz: tableR, cosY: 1, sinY: 0,
          });

          // Если над столиком есть зонтик — добавляем тонкую стойку и верхний купол-коллайдер
          if (hasUmbrella) {
            const umbTopY = ub.max.y;
            const uBody = new CANNON.Body({
              mass: 0,
              type: CANNON.Body.STATIC,
              material: matWorld,
              position: new CANNON.Vec3(c.x, umbTopY - 0.16, c.z),
            });
            uBody.addShape(new CANNON.Cylinder(Math.min(1.35, sz.x * 0.45), Math.min(1.45, sz.x * 0.48), 0.28, 8));
            uBody.updateBoundingRadius(); uBody.updateAABB();
            world.addBody(uBody);
          }

          if (sz.x > 0.55 || sz.z > 0.55) {
            addedTablesForCafe.push({ x: c.x, y: gy + tableH, z: c.z });
          }
        }
      }

      // Если terrace_cafe.glb пришёл единым слитым мешем — создаём аккуратную сетку коллизий столов и зонтиков по габаритам
      if (addedTablesForCafe.length === 0) {
        const halfW = Math.max(1.2, tpl.size.x * 0.30);
        const halfD = Math.max(1.0, tpl.size.z * 0.28);
        const cosY = Math.cos(sp.yaw), sinY = Math.sin(sp.yaw);
        const localTables = [
          [-halfW, -halfD], [halfW, -halfD],
          [-halfW,  halfD], [halfW,  halfD],
        ];
        for (const [lx, lz] of localTables) {
          const tx = sp.x + lx * cosY + lz * sinY;
          const tz = sp.z - lx * sinY + lz * cosY;
          const tableH = 0.80;
          const tBody = new CANNON.Body({
            mass: 0,
            type: CANNON.Body.STATIC,
            material: matWorld,
            position: new CANNON.Vec3(tx, gy + tableH * 0.5, tz),
          });
          tBody.addShape(new CANNON.Box(new CANNON.Vec3(0.68, tableH * 0.5, 0.68)));
          tBody.updateBoundingRadius(); tBody.updateAABB();
          world.addBody(tBody);

          coveredCarColliders.push({
            cx: tx, cz: tz, minY: gy, maxY: gy + tableH,
            hx: 0.68, hz: 0.68, cosY: 1, sinY: 0,
          });
          addedTablesForCafe.push({ x: tx, y: gy + tableH, z: tz });
        }
      }

      // Сохраняем координаты столиков и сразу выставляем на них физические солонку, перечницу и чашки!
      for (const tb of addedTablesForCafe.slice(0, 6)) {
        cafeTableAnchors.push(tb);
        spawnCafeTablewareAt(tb.x, tb.y, tb.z);
      }
    }
    scene.add(grp);
  });
}

// 4. ФИЗИЧЕСКИЕ ЯЩИКИ, ВЗРЫВНЫЕ БОЧКИ И ТЮКИ СЕНА (С ОПТИМИЗАЦИЕЙ СНА > 75м)
// ----------------------------------------------------------------------------
const dynamicProps = [];
let propSpawnEpoch = 0;

// Конфигурация динамических 3D-пропсов из ./models/*.gltf (обычные + взрывоопасные)
const GLTF_DYNAMIC_PROP_SPECS = {
  explosive_barrel: {
    file: 'Barrel_01_1k.gltf',
    targetSize: 1.22,
    scaleMode: 'height',
    mass: 13,
    name: 'Взрывная бочка',
    points: 300,
    explosive: true,
    burstColor: 0xff5a1f,
  },
  propane_tank: {
    file: 'propane_tank_1k.gltf',
    targetSize: 1.08,
    scaleMode: 'height',
    mass: 11,
    name: 'Газовый баллон',
    points: 350,
    explosive: true,
    burstColor: 0xff7a29,
  },
  barrel_normal: {
    file: 'Barrel_03_1k.gltf',
    targetSize: 1.18,
    scaleMode: 'height',
    mass: 14,
    name: 'Бочка',
    points: 140,
    explosive: false,
    burstColor: 0x9aa4b0,
  },
  cardboard_box: {
    file: 'cardboard_box_01_1k.gltf',
    targetSize: 0.78,
    scaleMode: 'height',
    mass: 5,
    name: 'Коробка',
    points: 110,
    explosive: false,
    burstColor: 0xd4a46a,
  },
  trashbag: {
    file: 'trashbag_1k.gltf',
    targetSize: 0.78,
    scaleMode: 'height',
    mass: 4.5,
    name: 'Мусорный мешок',
    points: 100,
    explosive: false,
    burstColor: 0x454a52,
  },
  cement_bag: {
    file: 'cement_bag_1k.gltf',
    targetSize: 0.92,
    scaleMode: 'maxHoriz',
    mass: 12,
    name: 'Мешок цемента',
    points: 130,
    explosive: false,
    burstColor: 0xc8c4b8,
  },
  trash_can: {
    file: 'metal_trash_can_1k.gltf',
    targetSize: 0.96,
    scaleMode: 'height',
    mass: 8,
    name: 'Металлическая урна',
    points: 135,
    explosive: false,
    burstColor: 0xaeb5bd,
  },
  old_tyre: {
    file: 'old_tyre_1k.gltf',
    targetSize: 0.86,
    scaleMode: 'maxHoriz',
    mass: 9,
    name: 'Покрышка',
    points: 125,
    explosive: false,
    burstColor: 0x2c2e33,
  },
  wheel_rim: {
    file: 'rusted_wheel_rim_02_1k.gltf',
    targetSize: 0.64,
    scaleMode: 'maxHoriz',
    mass: 10,
    name: 'Колёсный диск',
    points: 145,
    explosive: false,
    burstColor: 0x9e6340,
  },
  metal_rack: {
    file: 'worn_metal_rack_1k.gltf',
    targetSize: 1.92,
    scaleMode: 'height',
    mass: 18,
    name: 'Металлический стеллаж',
    points: 175,
    explosive: false,
    burstColor: 0x8d959e,
  },
  fire_hydrant: {
    file: 'fire_hydrant_1k.gltf',
    targetSize: 1.02,
    scaleMode: 'height',
    mass: 10,
    name: 'Пожарный гидрант',
    points: 250,
    explosive: false,
    isHydrant: true,
    burstColor: 0x66e3ff,
  },
  fire_extinguisher: {
    file: 'korean_fire_extinguisher_01_1k.gltf',
    targetSize: 0.72,
    scaleMode: 'height',
    mass: 4,
    name: 'Огнетушитель',
    points: 300,
    explosive: false,
    isExtinguisher: true,
    burstColor: 0xffffff,
  },
  welding_cart: {
    file: 'portable_welding_cart_1k.gltf',
    targetSize: 1.28,
    scaleMode: 'height',
    mass: 35,
    name: 'Сварочный аппарат',
    points: 200,
    explosive: false,
    isElectrical: true,
    burstColor: 0xffe433,
  },
  generator: {
    file: 'portable_generator_1k.gltf',
    targetSize: 1.05,
    scaleMode: 'height',
    mass: 35,
    name: 'Генератор',
    points: 200,
    explosive: false,
    isElectrical: true,
    burstColor: 0xffe433,
  },
  wet_floor_sign: {
    file: 'WetFloorSign_01_1k.gltf',
    targetSize: 0.78,
    scaleMode: 'height',
    mass: 3,
    name: 'Знак «Мокрый пол»',
    points: 120,
    explosive: false,
    burstColor: 0xffd426,
  },
  plastic_crate: {
    file: 'plastic_crate_03_1k.gltf',
    targetSize: 0.62,
    scaleMode: 'height',
    mass: 5,
    name: 'Пластиковый ящик',
    points: 115,
    explosive: false,
    burstColor: 0x3b82f6,
  },
  oil_can: {
    file: 'small_oil_can_01_1k.gltf',
    targetSize: 0.42,
    scaleMode: 'height',
    mass: 3.5,
    name: 'Маслёнка',
    points: 110,
    explosive: false,
    burstColor: 0xd9483b,
  },
  hand_truck: {
    file: 'hand_truck_1k.gltf',
    targetSize: 1.32,
    scaleMode: 'height',
    mass: 9,
    name: 'Ручная тележка',
    points: 140,
    explosive: false,
    burstColor: 0xd95436,
  },
  tool_cart: {
    file: 'tool_cart_1k.gltf',
    targetSize: 1.08,
    scaleMode: 'height',
    mass: 12,
    name: 'Тележка с инструментами',
    points: 160,
    explosive: false,
    burstColor: 0xcc332b,
  },
  wooden_bench: {
    file: 'wooden_bench.glb',
    targetSize: 0.92,
    scaleMode: 'height',
    mass: 18,
    name: 'Деревянная скамейка',
    points: 100,
    explosive: false,
    isBench: true,
    burstColor: 0xc48246,
  },
  wheelbarrow: {
    file: 'wheelbarrow.glb',
    targetSize: 1.55,
    scaleMode: 'maxHoriz',
    mass: 15,
    name: 'Садовая тачка',
    points: 130,
    explosive: false,
    isWheelbarrow: true,
    burstColor: 0x3b82f6,
  },
  trash_can_bin: {
    file: 'trash_can.glb',
    targetSize: 1.05,
    scaleMode: 'height',
    mass: 10,
    name: 'Мусорный бак',
    points: 120,
    explosive: false,
    isTrashBin: true,
    burstColor: 0x5c6670,
  },
};

// Высыпает физические мусорные пакеты и банки при опрокидывании/ударе по мусорному баку!
const spillBagGeo = new THREE.DodecahedronGeometry(0.22, 0);
const spillCanGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.19, 7);
const spillBagMat = new THREE.MeshLambertMaterial({ color: 0x262b30 });
const spillCanMats = [
  new THREE.MeshLambertMaterial({ color: 0xe03b2e }),
  new THREE.MeshLambertMaterial({ color: 0x2e8be0 }),
  new THREE.MeshLambertMaterial({ color: 0x3ec465 }),
];

function triggerTrashBinSpill(propObj, hitDir, causedByPlayer = true) {
  if (!propObj || !propObj.body) return;
  const pos = propObj.body.position.clone();
  const dir = hitDir ? new THREE.Vector3(hitDir.x || 0, 0, hitDir.z || 1) : new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5);
  if (dir.lengthSq() < 0.001) dir.set(0.6, 0, 0.8);
  dir.normalize();

  propObj.body.wakeUp();
  propObj.body.applyImpulse(new CANNON.Vec3(dir.x * 165, 75, dir.z * 165));
  propObj.body.angularVelocity.set(dir.z * 9, (Math.random() - 0.5) * 8, -dir.x * 9);
  sfx.crate();

  if (!propObj.trashSpilled) {
    propObj.trashSpilled = true;
    const pieces = isMobile ? 5 : 7;
    for (let i = 0; i < pieces; i++) {
      const isBag = i < 3;
      const m = new THREE.Mesh(
        isBag ? spillBagGeo : spillCanGeo,
        isBag ? spillBagMat : spillCanMats[i % spillCanMats.length]
      );
      if (isBag) m.scale.set(1.15, 0.9, 1.0);
      const spPos = new THREE.Vector3(
        pos.x + (Math.random() - 0.5) * 0.45,
        pos.y + 0.35 + Math.random() * 0.3,
        pos.z + (Math.random() - 0.5) * 0.45
      );
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 3, Math.random() * 3, Math.random() * 3));
      const ang = Math.random() * Math.PI * 2;
      spawnDebrisPiece(
        m, spPos, q, isBag ? 1.8 : 0.8,
        new THREE.Vector3(dir.x * 6 + Math.cos(ang) * 4.5, 4.2 + Math.random() * 3.8, dir.z * 6 + Math.sin(ang) * 4.5),
        new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14)
      );
    }
    spawnBurst(pos, 0x6b747d, 8, 7, 0.85);
    if (causedByPlayer) {
      addTrick('МУСОРНЫЙ БАК!', 120, pos, '#a8e6cf');
    }
  }
}

// Спавнит динамические солонку и перечницу прямо на столике летнего кафе («РАЗГРОМ В КАФЕ! +300»)
const shakerGeo = new THREE.CylinderGeometry(0.055, 0.068, 0.19, 8);
const shakerCapGeo = new THREE.CylinderGeometry(0.052, 0.058, 0.045, 8);
const saltMat = new THREE.MeshLambertMaterial({ color: 0xfafaf5 });
const pepperMat = new THREE.MeshLambertMaterial({ color: 0x2e2a28 });
const capMetalMat = new THREE.MeshLambertMaterial({ color: 0xc2cbd4 });
const cupGeo = new THREE.CylinderGeometry(0.065, 0.052, 0.14, 8);
const cupMat = new THREE.MeshLambertMaterial({ color: 0xffe6a8 });

function spawnCafeTablewareAt(tx, ty, tz) {
  const items = [
    { name: 'Солонка', dx: -0.16, dz: -0.08, mat: saltMat, isCup: false },
    { name: 'Перечница', dx:  0.16, dz:  0.06, mat: pepperMat, isCup: false },
    { name: 'Кружка кофе', dx: 0.02, dz: -0.22, mat: cupMat, isCup: true },
  ];
  for (const it of items) {
    const grp = new THREE.Group();
    if (it.isCup) {
      const cup = new THREE.Mesh(cupGeo, it.mat);
      grp.add(cup);
    } else {
      const bodyM = new THREE.Mesh(shakerGeo, it.mat);
      const capM = new THREE.Mesh(shakerCapGeo, capMetalMat);
      capM.position.y = 0.115;
      grp.add(bodyM, capM);
    }
    const px = tx + it.dx;
    const py = ty + 0.12;
    const pz = tz + it.dz;
    grp.position.set(px, py, pz);
    scene.add(grp);

    const body = new CANNON.Body({
      mass: 1.4,
      material: matProp,
      linearDamping: 0.12,
      angularDamping: 0.18,
      position: new CANNON.Vec3(px, py, pz),
    });
    body.addShape(new CANNON.Box(new CANNON.Vec3(0.09, 0.11, 0.09)));
    body.sleepSpeedLimit = 0.25;
    body.sleepTimeLimit = 0.5;
    body.sleep();

    const propObj = {
      kind: 'cafe_prop',
      propType: 'cafe_prop',
      name: it.name,
      points: 300,
      explosive: false,
      isCafeProp: true,
      burstColor: 0xfff0b8,
      halfY: 0.11,
      mesh: grp,
      body,
      hitCooldown: 0,
      exploded: false,
    };
    body.userData = { propObj };
    body.addEventListener('collide', (e) => {
      const other = e.body;
      if (other === playerBody && !inTractor && propObj.hitCooldown <= 0) {
        propObj.hitCooldown = 1.6;
        markByPlayer(body, 3.0);
        const dir = body.position.vsub(playerBody.position);
        dir.y = 0;
        if (dir.lengthSquared() < 0.001) dir.set(Math.random() - 0.5, 0, Math.random() - 0.5);
        dir.normalize();
        body.wakeUp();
        body.velocity.set(dir.x * 11, 7.5, dir.z * 11);
        body.angularVelocity.set(12, 9, -11);
        sfx.crate();
        spawnBurst(body.position, 0xfff5d6, 7, 7, 0.7);
        addTrick('РАЗГРОМ В КАФЕ!', 300, body.position, '#ffcf66');
      }
    });
    world.addBody(body);
    dynamicProps.push(propObj);
  }
}

// Активные фонтаны от сбитых пожарных гидрантов (бьют вверх 6 секунд и подбрасывают хряка!)
const activeGeysers = [];
const geyserColumnGeo = new THREE.CylinderGeometry(0.18, 0.34, 7.2, 8, 1, true);
geyserColumnGeo.translate(0, 3.6, 0);

function triggerHydrantBurst(propObj, hitDir, causedByPlayer = true) {
  if (!propObj || propObj.hydrantTriggered || !propObj.body) return;
  propObj.hydrantTriggered = true;

  const base = propObj.basePos ? propObj.basePos.clone() : new THREE.Vector3(propObj.body.position.x, getTerrainHeight(propObj.body.position.x, propObj.body.position.z), propObj.body.position.z);
  const dir = hitDir ? new THREE.Vector3(hitDir.x || 0, 0, hitDir.z || 1) : new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5);
  if (dir.lengthSq() < 0.001) dir.set(0.7, 0, 0.7);
  dir.normalize();

  // Гидрант отлетает в сторону
  propObj.body.wakeUp();
  propObj.body.velocity.set(dir.x * 11, 10.5, dir.z * 11);
  propObj.body.angularVelocity.set(9, 6, -8);

  sfx.splash();
  spawnBurst(base, 0x8be9ff, 14, 10, 0.9);
  if (causedByPlayer) {
    addTrick('ПРОРВАЛО ТРУБУ!', 250, base, '#66e3ff');
  }

  // На месте гидранта 6 секунд бьёт вертикальный фонтан воды
  const colMat = new THREE.MeshBasicMaterial({
    color: 0xb8f3ff,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const colMesh = new THREE.Mesh(geyserColumnGeo, colMat);
  colMesh.position.set(base.x, base.y, base.z);
  scene.add(colMesh);

  activeGeysers.push({
    x: base.x,
    y: base.y,
    z: base.z,
    life: 6.0,
    maxLife: 6.0,
    particleTimer: 0,
    launchCooldown: 0,
    mesh: colMesh,
    mat: colMat,
  });
}

function triggerExtinguisherJet(propObj, hitDir, causedByPlayer = true) {
  if (!propObj || !propObj.body) return;
  const wasActive = (propObj.jetTimer || 0) > 0.2;
  propObj.jetTimer = 4.0;
  propObj.foamTimer = 0;

  const dir = hitDir ? new THREE.Vector3(hitDir.x || 0, 0, hitDir.z || 1) : new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5);
  if (dir.lengthSq() < 0.001) dir.set(1, 0, 0);
  dir.normalize();

  propObj.body.wakeUp();
  if (causedByPlayer) markByPlayer(propObj.body, 5.0);
  propObj.body.velocity.set(dir.x * 16, Math.max(7.0, propObj.body.velocity.y + 6.5), dir.z * 16);
  propObj.body.angularVelocity.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);

  if (!wasActive) {
    sfx.nitro();
    spawnBurst(propObj.body.position, 0xf2f7ff, 12, 8, 0.9);
    if (causedByPlayer) {
      addTrick('РЕАКТИВНЫЙ БАЛЛОН!', 300, propObj.body.position, '#ffffff');
    }
  }
}

function triggerElectricalSparks(propObj, causedByPlayer = true) {
  if (!propObj || !propObj.body || (propObj.sparkCooldown || 0) > 0) return;
  propObj.sparkCooldown = 1.05;
  sfx.spark();
  spawnBurst(propObj.body.position, 0xffe433, 14, 11, 0.95);
  spawnBurst(propObj.body.position, 0x70e5ff, 6, 9, 0.65);
  if (causedByPlayer) {
    addTrick('КОРОТКОЕ ЗАМЫКАНИЕ!', 200, propObj.body.position, '#ffe84d');
  }
}

function clearAndSpawnProps() {
  propSpawnEpoch++;
  const myEpoch = propSpawnEpoch;
  if (grabbedObj && grabbedObj.kind !== 'npc' && grabbedObj.kind !== 'vehicle') releaseGrabbed(false);
  for (const p of dynamicProps) {
    if (p.mesh) scene.remove(p.mesh);
    if (p.body) world.removeBody(p.body);
  }
  dynamicProps.length = 0;
  for (const g of activeGeysers) {
    if (g.mesh) scene.remove(g.mesh);
  }
  activeGeysers.length = 0;

  const crateMat  = makeLightMat({ map: texCrate, roughness: 0.78 });
  const hayMat    = stdMat(0xe5bd53, 0.92);

  function bindPropCollisions(propObj) {
    const body = propObj.body;
    body.userData = { propObj };
    body.addEventListener('collide', (e) => {
      const other = e.body;
      const impact = Math.abs(e.contact.getImpactVelocityAlongNormal());
      if (other === playerBody && !inTractor) {
        markByPlayer(body, 3.2);
        const pSpd = playerBody.velocity.length();
        const dir = body.position.vsub(playerBody.position);
        dir.y = 0;
        if (dir.lengthSquared() > 0.001) dir.normalize();

        // Пожарный гидрант: сбивается и пускает 6-секундный вертикальный фонтан
        if (propObj.isHydrant && !propObj.hydrantTriggered && pSpd > 1.8) {
          triggerHydrantBurst(propObj, dir, true);
          return;
        }
        // Огнетушитель: при сильном ударе активируется реактивная тяга на 4 секунды
        if (propObj.isExtinguisher && (pSpd > 3.6 || impact > 3.8 || isRagdoll)) {
          triggerExtinguisherJet(propObj, dir, true);
          return;
        }
        // Сварочный аппарат / генератор: при таране выпускают сноп жёлтых искр
        if (propObj.isElectrical && pSpd > 2.2) {
          body.wakeUp();
          body.applyImpulse(new CANNON.Vec3(dir.x * pSpd * 18, 22, dir.z * pSpd * 18));
          triggerElectricalSparks(propObj, true);
          return;
        }
        // Деревянные скамейки (wooden_bench.glb, mass: 18): при таране с разбега отлетают («ВАНДАЛ! +100»)
        if (propObj.isBench && pSpd > 2.2 && propObj.hitCooldown <= 0) {
          propObj.hitCooldown = 1.05;
          body.wakeUp();
          const pwr = Math.min(280, pSpd * (isRagdoll ? 24 : 20));
          body.applyImpulse(new CANNON.Vec3(dir.x * pwr, 70 + pSpd * 5, dir.z * pwr));
          body.angularVelocity.set(dir.z * 7, (Math.random() - 0.5) * 7, -dir.x * 7);
          sfx.woodBreak();
          spawnBurst(body.position, 0xc48246, 8, 7, 0.9, true);
          addTrick('ВАНДАЛ!', 100, body.position, '#ffcf66');
          return;
        }
        // Мусорные баки (trash_can.glb, mass: 10): при ударе опрокидываются и высыпают мусор («МУСОРНЫЙ БАК! +120»)
        if (propObj.isTrashBin && pSpd > 2.0 && propObj.hitCooldown <= 0) {
          propObj.hitCooldown = 1.1;
          triggerTrashBinSpill(propObj, dir, true);
          return;
        }

        // Пинаем мелкие предметы при разбеге с начислением очков!
        if (pSpd > 1.8 && !propObj.explosive && propObj.hitCooldown <= 0) {
          propObj.hitCooldown = 0.85;
          body.wakeUp();
          const kickPower = Math.min(130, pSpd * (isRagdoll ? 14 : 11));
          body.applyImpulse(new CANNON.Vec3(dir.x * kickPower, 28 + pSpd * 3.5, dir.z * kickPower));
          sfx.crate();
          spawnBurst(body.position, propObj.burstColor || 0xd49b50, 5, 5, 0.85);
          addTrick(`Пнул: ${propObj.name}!`, propObj.points || 120, body.position, '#ffd970');
        }
        // Сильный набег/рэгдолл в взрывоопасную бочку или газовый баллон -> взрыв!
        if (propObj.explosive && !propObj.exploded && (impact > 8.5 || (isRagdoll && pSpd > 5.2))) {
          explodeBarrel(propObj);
        }
      } else if (other === tractor.body && inTractor) {
        markByPlayer(body, 3.5);
        const dir = body.position.vsub(tractor.body.position);
        dir.y = 0;
        if (dir.lengthSquared() > 0.001) dir.normalize();
        if (propObj.isHydrant && !propObj.hydrantTriggered && impact > 2.2) {
          triggerHydrantBurst(propObj, dir, true);
        } else if (propObj.isExtinguisher && impact > 2.5) {
          triggerExtinguisherJet(propObj, dir, true);
        } else if (propObj.isElectrical && impact > 2.0) {
          triggerElectricalSparks(propObj, true);
        } else if (propObj.explosive && !propObj.exploded && impact > 5.0) {
          explodeBarrel(propObj);
        }
      } else if (isBodyByPlayer(other) && impact > 2.2) {
        markByPlayer(body, 3.0);
        const dir = body.position.vsub(other.position);
        if (propObj.isHydrant && !propObj.hydrantTriggered && impact > 3.5) {
          triggerHydrantBurst(propObj, dir, true);
        } else if (propObj.isExtinguisher && impact > 4.0) {
          triggerExtinguisherJet(propObj, dir, true);
        } else if (propObj.isElectrical && impact > 3.2) {
          triggerElectricalSparks(propObj, true);
        } else if (propObj.explosive && !propObj.exploded && impact > 9.0) {
          explodeBarrel(propObj);
        }
      } else if (propObj.explosive && !propObj.exploded && impact > 11.5) {
        explodeBarrel(propObj);
      }
    });
  }

  function spawnProp(kind, x, y, z) {
    let mesh, body;
    if (kind === 'crate') {
      const s = 1.24;
      mesh = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), crateMat);
      body = new CANNON.Body({ mass: 10, material: matProp, linearDamping: 0.1, angularDamping: 0.15 });
      body.addShape(new CANNON.Box(new CANNON.Vec3(s / 2, s / 2, s / 2)));
    } else {
      mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 1.35, 12), hayMat);
      mesh.rotation.z = Math.PI / 2;
      const g = new THREE.Group(); g.add(mesh); mesh = g;
      body = new CANNON.Body({ mass: 8, material: matProp, linearDamping: 0.14, angularDamping: 0.18 });
      body.addShape(new CANNON.Box(new CANNON.Vec3(0.68, 0.65, 0.65)));
    }

    mesh.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
    body.position.set(x, getTerrainHeight(x, z) + y, z);
    body.sleepSpeedLimit = 0.25;
    body.sleepTimeLimit = 1.0;

    const propObj = {
      kind,
      name: kind === 'crate' ? 'Ящик' : 'Тюк сена',
      points: 120,
      explosive: false,
      burstColor: 0xd49b50,
      halfY: kind === 'crate' ? 0.62 : 0.65,
      mesh,
      body,
      hitCooldown: 0,
      exploded: false,
    };
    bindPropCollisions(propObj);
    scene.add(mesh);
    world.addBody(body);
    dynamicProps.push(propObj);
  }

  // Спавн клонированного динамического .gltf предмета с точным коллайдером по его Box3
  function spawnGltfDynamicProp(typeKey, x, z, yaw = 0, yExtra = 0) {
    const spec = GLTF_DYNAMIC_PROP_SPECS[typeKey];
    if (!spec) return;
    loadNormalizedGltfTemplate(spec.file, spec.targetSize, spec.scaleMode, false).then((tpl) => {
      if (!tpl || myEpoch !== propSpawnEpoch) return;

      const mesh = tpl.template.clone(true);
      const hx = Math.max(0.18, tpl.size.x * 0.5);
      const hy = Math.max(0.16, tpl.size.y * 0.5);
      const hz = Math.max(0.18, tpl.size.z * 0.5);

      const groundY = getTerrainHeight(x, z);
      const body = new CANNON.Body({
        mass: spec.mass,
        material: matProp,
        linearDamping: 0.12,
        angularDamping: 0.16,
        position: new CANNON.Vec3(x, groundY + hy + yExtra, z),
      });
      body.quaternion.setFromEuler(0, yaw, 0);
      body.addShape(new CANNON.Box(new CANNON.Vec3(hx, hy, hz)));
      body.sleepSpeedLimit = 0.24;
      body.sleepTimeLimit = 1.0;

      mesh.position.copy(body.position);
      mesh.quaternion.copy(body.quaternion);

      if (spec.isHydrant || spec.isElectrical) {
        body.angularDamping = 0.45;
        body.sleep();
      }
      const propObj = {
        kind: spec.explosive ? 'barrel' : typeKey,
        propType: typeKey,
        name: spec.name,
        points: spec.points,
        explosive: Boolean(spec.explosive),
        isExplosive: Boolean(spec.explosive),
        isHydrant: Boolean(spec.isHydrant),
        isExtinguisher: Boolean(spec.isExtinguisher),
        isElectrical: Boolean(spec.isElectrical),
        isBench: Boolean(spec.isBench),
        isWheelbarrow: Boolean(spec.isWheelbarrow),
        isTrashBin: Boolean(spec.isTrashBin),
        trashSpilled: false,
        hydrantTriggered: false,
        jetTimer: 0,
        foamTimer: 0,
        sparkCooldown: 0,
        basePos: new THREE.Vector3(x, groundY, z),
        burstColor: spec.burstColor,
        halfY: hy,
        mesh,
        body,
        hitCooldown: 0,
        exploded: false,
      };
      bindPropCollisions(propObj);
      scene.add(mesh);
      world.addBody(body);
      dynamicProps.push(propObj);
    });
  }

  // Центр: пирамиды деревянных ящиков
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3 - row; col++) {
      spawnProp('crate', 7.5, 0.62 + row * 1.25, -19.8 + col * 1.28 + row * 0.64);
    }
  }
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3 - row; col++) {
      spawnProp('crate', 155.0, 0.62 + row * 1.25, 11.8 + col * 1.28 + row * 0.64);
    }
  }

  // Ферма (Север): тюки сена у амбара
  const hays = [
    [-6, 0.65, -148], [-4.4, 0.65, -148], [-5.2, 1.95, -148],
    [6, 0.65, -144], [7.6, 0.65, -144],
  ];
  for (const [hx, hy, hz] of hays) spawnProp('hay', hx, hy, hz);

  // ВЗРЫВООПАСНЫЕ БОЧКИ (Barrel_01_1k.gltf) И ГАЗОВЫЕ БАЛЛОНЫ (propane_tank_1k.gltf)
  const explosiveSpawns = [
    // Центральная площадь
    ['explosive_barrel', -8.4,  6.2, 0.2],
    ['explosive_barrel', -7.2,  6.2, 1.1],
    ['propane_tank',     -7.8,  7.4, 0.5],
    ['propane_tank',      5.4,  7.6, 1.8],
    ['explosive_barrel',  6.6,  7.6, 0.4],
    // Большая ферма (Север)
    ['propane_tank',     -8.5,-144.0, 0.6],
    ['explosive_barrel', -9.8,-144.0, 1.5],
    // Стройплощадка (Восток)
    ['explosive_barrel', 132.0, -6.0, 0.3],
    ['propane_tank',     133.2, -5.0, 2.0],
    ['explosive_barrel', 152.2, 13.4, 0.8],
    ['propane_tank',     152.2, 14.8, 1.9],
    // Пляж (Юг) и Скейт-парк (Запад)
    ['propane_tank',     -22.0, 121.0, 1.2],
    ['explosive_barrel',-128.0,  14.5, 0.7],
  ];
  for (const [typeKey, x, z, yaw] of explosiveSpawns) {
    spawnGltfDynamicProp(typeKey, x, z, yaw);
  }

  // МЕЛКИЕ ДИНАМИЧЕСКИЕ ПРЕДМЕТЫ У ДОМОВ И ВДОЛЬ ДОРОГ
  // Одиночные металлические урны стоят строго по 1 на точку на расстоянии >= 12 м друг от друга и без пересечений!
  const housePropSpawns = [
    // Центральная площадь и ближайшие дома
    ['cardboard_box',  4.6,  11.0, 0.3],
    ['trash_can',     -6.2,  12.4, 0.0],
    ['trashbag',      -2.6,  14.8, 0.7],
    ['old_tyre',       8.2,   2.2, 0.5],
    ['wheel_rim',      9.4,   2.9, 1.4],
    ['barrel_normal', -14.2, -9.2, 0.2],
    ['cement_bag',    -12.8, -8.2, 0.9],
    ['metal_rack',     19.5, -18.5, -0.35],
    ['cardboard_box',  18.2, -16.8, 0.6],
    ['trash_can',      22.0, -15.5, 0.2],
    ['trash_can',     -21.5,  -6.5, 1.1],
    ['barrel_normal', -22.0,  17.5, 0.4],
    ['old_tyre',      -20.4,  18.4, 1.2],
    ['metal_rack',     22.0,  19.0, 2.7],
    ['cement_bag',     20.4,  19.8, 0.5],

    // Северная дорога и Большая ферма
    ['trash_can',       7.2, -48.0, 0.0],
    ['barrel_normal', -12.0,-141.0, 0.4],
    ['cement_bag',    -10.5,-140.2, 1.1],
    ['old_tyre',      -26.0,-134.0, 0.8],
    ['metal_rack',    -25.5,-142.0, 0.6],
    ['trash_can',      11.5,-142.0, 0.3],

    // Восточная дорога и Стройплощадка
    ['trash_can',      48.0,   7.5, 1.5],
    ['cement_bag',    139.0, -19.5, 0.3],
    ['metal_rack',    156.5, -22.0, -1.5],
    ['barrel_normal', 154.6, -20.2, 0.6],
    ['wheel_rim',     130.0,  -3.6, 1.8],
    ['cardboard_box', 156.2, -24.8, 0.5],
    ['trash_can',     158.0, -16.0, 0.8],

    // Южная дорога, Озеро и пляж
    ['trash_can',       7.5,  52.0, 0.4],
    ['trash_can',     -25.0, 118.5, 0.6],
    ['trashbag',      -21.4, 117.2, 1.4],
    ['cardboard_box',  23.5, 124.0, 0.8],
    ['barrel_normal',  25.2, 125.4, 0.2],
    ['old_tyre',      -19.5, 126.5, 1.0],

    // Западная дорога, Лес и скейт-парк
    ['trash_can',     -52.0,  -7.5, 1.2],
    ['metal_rack',   -155.0, -22.0, 1.2],
    ['barrel_normal',-154.0,  22.0, 0.5],
    ['wheel_rim',    -113.0, -24.5, 2.0],
    ['trash_can',    -113.5, -18.5, 0.3],
    ['cement_bag',   -153.0, -20.5, 1.6],
  ];

  // Контроль отсутствия дубликатов урн (< 10м) и независимый спавн каждого пропса
  const spawnedTrashCanCoords = [];
  for (const [typeKey, x, z, yaw] of housePropSpawns) {
    if (typeKey === 'trash_can') {
      const tooClose = spawnedTrashCanCoords.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 10.0);
      if (tooClose) continue;
      spawnedTrashCanCoords.push([x, z]);
    }
    spawnGltfDynamicProp(typeKey, x, z, yaw);
  }

  // Пожарные гидранты (./models/fire_hydrant_1k.gltf — 8 шт. вдоль тротуаров)
  const hydrantSpawns = [
    [  6.3,  16.5, 0.0],
    [ -6.3, -19.5, 1.5],
    [ 18.5,   6.2, 0.5],
    [-19.5,  -6.2, 2.1],
    [  6.3, -56.0, 0.2],
    [ -6.3,  56.0, 3.0],
    [ 56.0,   6.2, 1.1],
    [-56.0,   6.2, 0.8],
  ];
  for (const [hx, hz, hyaw] of hydrantSpawns) {
    spawnGltfDynamicProp('fire_hydrant', hx, hz, hyaw);
  }

  // Реактивные огнетушители (./models/korean_fire_extinguisher_01_1k.gltf — 8 шт. у домов, в скейт-парке и на стройке)
  const extinguisherSpawns = [
    [  18.5, -19.0, 0.4], // У дома на площади СВ
    [ -21.0,  19.0, 1.2], // У дома на площади ЮЗ
    [  21.5,  17.5, 2.3], // У дома на площади ЮВ
    [  -8.0, -142.0, 0.7], // У амбара на ферме
    [ 140.0,  -8.5, 1.5], // На стройплощадке
    [ 154.0, -18.0, 0.2], // У гаража стройки
    [-117.0,  -9.0, 2.6], // У входа в скейт-парк
    [-131.0,  13.5, 1.0], // В скейт-парке
  ];
  for (const [ex, ez, eyaw] of extinguisherSpawns) {
    spawnGltfDynamicProp('fire_extinguisher', ex, ez, eyaw);
  }

  // Сварочные аппараты и генераторы (mass: 35) на стройке и у гаражей (искры при таране!)
  const electricalSpawns = [
    ['welding_cart', 136.5,  -8.0, 0.4],
    ['generator',    143.0, -19.0, 1.2],
    ['welding_cart', 158.0, -21.5, -0.8],
    ['generator',     24.5, -130.0, 0.5], // У фермерского ангара-гаража
    ['generator',    -38.5,  -8.5, 1.8],  // У западного дома деревни
  ];
  for (const [ek, ex, ez, eyaw] of electricalSpawns) {
    spawnGltfDynamicProp(ek, ex, ez, eyaw);
  }

  // Мелкий физический реквизит (mass: 3–12): знаки «Мокрый пол» у пирса/пляжа, пластиковые ящики, маслёнки, тележки
  const smallInteractProps = [
    // Жёлтые знаки мокрого пола у пирса и пляжа
    ['wet_floor_sign',   2.6, 121.5,  0.3],
    ['wet_floor_sign',  -2.8, 125.0, -0.5],
    ['wet_floor_sign',   1.2, 130.5,  0.8],
    ['wet_floor_sign', -14.5, 121.5,  0.4],
    ['wet_floor_sign',  14.5, 123.0, -0.7],

    // Пластиковые ящики во дворах, у амбара и на стройке
    ['plastic_crate',   20.0, -21.5, 0.2],
    ['plastic_crate',  -23.5,  21.0, 1.1],
    ['plastic_crate',  -11.5,-145.5, 0.6],
    ['plastic_crate',   24.0,-134.5, 1.8],
    ['plastic_crate',  152.0, -18.5, 0.4],

    // Маслёнки во дворах, у амбара и у гаража
    ['oil_can',         19.2, -16.0, 0.9],
    ['oil_can',        -10.2,-146.0, 2.2],
    ['oil_can',         26.5,-133.5, 0.3],
    ['oil_can',        138.0,  -9.5, 1.4],
    ['oil_can',        -19.0,  15.5, 0.7],

    // Ручные тележки и тележки с инструментами во дворах, у амбара и на стройке
    ['hand_truck',      23.0, -18.0, -0.5],
    ['hand_truck',     -13.5,-143.0,  0.8],
    ['hand_truck',     142.5,  -7.5,  1.9],
    ['tool_cart',       25.5,-136.0,  0.3],
    ['tool_cart',      156.0, -19.5, -1.2],
    ['tool_cart',      -24.5, -10.0,  0.6],
  ];
  for (const [pk, px, pz, pyaw] of smallInteractProps) {
    spawnGltfDynamicProp(pk, px, pz, pyaw);
  }

  // Деревянные скамейки (./models/wooden_bench.glb — 10 шт. на площади, вдоль тротуаров и у пирса, mass: 18)
  const woodenBenchSpawns = [
    [ -15.0,  14.2,  0.65], // Площадь рядом с летним кафе
    [  -6.8,  14.8, -0.15], // Площадь южный край зоны отдыха
    [  14.8,  12.2, -2.35], // Площадь ЮВ
    [ -14.8, -11.5,  0.75], // Площадь СЗ
    [  15.5, -11.5, -0.75], // Площадь СВ
    [   6.5, -34.0,  Math.PI / 2], // Вдоль северного тротуара
    [  -6.5,  38.0, -Math.PI / 2], // Вдоль южного тротуара
    [  -8.5, 121.0,  0.25], // У пирса и набережной (запад)
    [   6.8, 120.5, -0.25], // У пирса и летнего кафе (восток)
    [-117.5, -13.5,  Math.PI / 2], // У входа в скейт-парк
  ];
  for (const [bx, bz, byaw] of woodenBenchSpawns) {
    spawnGltfDynamicProp('wooden_bench', bx, bz, byaw);
  }

  // Садовые тачки (./models/wheelbarrow.glb — 6 шт. во дворах домов и на стройке, mass: 15, Shadow_Catcher скрыт)
  const wheelbarrowSpawns = [
    [  21.5, -17.0,  0.6], // Двор дома СВ
    [ -23.0,  18.5,  2.1], // Двор дома ЮЗ
    [  38.0,  12.0, -1.2], // Восточный двор деревни
    [ -12.5,-139.0,  0.4], // Двор Большой фермы
    [ 139.5, -18.0,  1.5], // Стройплощадка у лесов
    [ 153.0, -23.0, -0.8], // Стройплощадка у бытовки
  ];
  for (const [wx, wz, wyaw] of wheelbarrowSpawns) {
    spawnGltfDynamicProp('wheelbarrow', wx, wz, wyaw);
  }

  // Мусорные баки (./models/trash_can.glb — 8 шт. у кафе, у домов и на площади, mass: 10, высыпают мусор!)
  const trashBinSpawns = [
    [ -14.8,   6.2,  0.2], // У летнего кафе на площади
    [  -7.4,  11.8,  1.4], // У зоны отдыха площади
    [  12.8,  15.2, -0.6], // ЮВ край площади
    [  23.2, -20.5,  0.8], // У дома на площади СВ
    [ -25.5,  20.0,  2.4], // У дома на площади ЮЗ
    [  15.5, 125.0, -0.3], // У летнего кафе возле пирса
    [  -6.5,-143.0,  0.5], // У фермерского амбара
    [ 145.0, -22.0,  1.1], // На стройплощадке
  ];
  for (const [tx, tz, tyaw] of trashBinSpawns) {
    spawnGltfDynamicProp('trash_can_bin', tx, tz, tyaw);
  }

  // Восстанавливаем солонки и перечницы на столиках летнего кафе (при сбросе песочницы)
  for (const tb of cafeTableAnchors) {
    spawnCafeTablewareAt(tb.x, tb.y, tb.z);
  }
}

function explodeBarrel(barrelProp) {
  if (!barrelProp || barrelProp.exploded || !barrelProp.body) return;
  barrelProp.exploded = true;
  const causedByPlayer = isBodyByPlayer(barrelProp.body);
  if (grabbedObj === barrelProp) releaseGrabbed(false);

  const pos = barrelProp.body.position.clone();
  const isPropane = barrelProp.propType === 'propane_tank';
  sfx.boom();
  spawnExplosionFlash(pos);
  spawnBurst(pos, 0xff5414, 22, 17, 1.45);
  spawnBurst(pos, 0xffe44a, 14, 13, 1.15);
  spawnBurst(pos, 0xff2600, 10, 15, 1.10);
  spawnBurst(pos, 0x3b3634, 10, 8, 1.50);

  if (causedByPlayer) {
    addTrick(
      isPropane ? 'Газовый взрыв!' : 'Взрывная бочка!',
      isPropane ? 350 : 300,
      pos,
      '#ff6e3a'
    );
  }

  // Применяем импульс отбрасывания к соседним объектам, разрушаемым предметам, NPC, машинам и игроку
  const radius = 11.5;
  const chainTargets = [];
  for (const p of dynamicProps) {
    if (p === barrelProp || p.exploded || !p.body) continue;
    const dist = p.body.position.distanceTo(pos);
    if (dist < radius && dist > 0.05) {
      const dir = p.body.position.vsub(pos);
      dir.normalize();
      const power = (1 - dist / radius) * 240;
      p.body.wakeUp();
      if (causedByPlayer) markByPlayer(p.body, 3.5);
      p.body.applyImpulse(new CANNON.Vec3(dir.x * power, power * 1.05 + 70, dir.z * power));
      if ((p.isExplosive || p.explosive) && !p.exploded && dist < 6.8) {
        chainTargets.push(p);
      }
    }
  }
  for (const target of chainTargets) {
    setTimeout(() => {
      if (target && !target.exploded && target.body && dynamicProps.includes(target)) {
        explodeBarrel(target);
      }
    }, 110 + Math.random() * 140);
  }
  for (const brk of breakables) {
    if (!brk.broken && brk.pos.distanceTo(pos) < radius) {
      shatterBreakable(brk, brk.pos.clone().sub(pos), 16, causedByPlayer);
    }
  }
  for (const npc of npcs) {
    const dist = npc.body.position.distanceTo(pos);
    if (dist < radius) {
      const dir = npc.body.position.vsub(pos);
      dir.normalize();
      if (causedByPlayer) markByPlayer(npc.body, 3.5);
      knockNpc(npc, dir, 24, null, causedByPlayer);
    }
  }
  for (const v of vehicles) {
    const dist = v.body.position.distanceTo(pos);
    if (dist < 12.5 && dist > 0.05) {
      const dir = v.body.position.vsub(pos);
      dir.normalize();
      const power = (1 - dist / 12.5) * 740;
      v.body.wakeUp();
      if (causedByPlayer) markByPlayer(v.body, 4.0);
      v.body.applyImpulse(new CANNON.Vec3(dir.x * power, power * 0.72 + 190, dir.z * power));
      v.body.angularVelocity.set((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5);
      if (causedByPlayer && v.hitCooldown <= 0) {
        v.hitCooldown = 1.0;
        addTrick(`Авто-взлёт: ${v.name}!`, 260, v.body.position, '#ff8e3c');
      }
    }
  }
  if (!inTractor) {
    const distP = playerBody.position.distanceTo(pos);
    if (distP < 9.5) {
      const dir = playerBody.position.vsub(pos);
      if (dir.lengthSquared() < 0.01) dir.set(0.3, 1, 0.3);
      dir.normalize();
      const falloff = 1 - distP / 9.5;
      const k = falloff * 18 + 4;
      playerBody.velocity.x += dir.x * k;
      playerBody.velocity.y = Math.max(playerBody.velocity.y, 17.5 + falloff * 11.5);
      playerBody.velocity.z += dir.z * k;
      if (causedByPlayer) {
        addTrick('Взрывной полёт!', 300, playerBody.position, '#ffbe3b');
      }
    }
  }

  // Полностью удаляем взорвавшуюся бочку/газовый баллон со сцены, из физического мира и из массивов!
  if (barrelProp.mesh) {
    scene.remove(barrelProp.mesh);
    barrelProp.mesh.visible = false;
  }
  if (barrelProp.body) {
    world.removeBody(barrelProp.body);
    barrelProp.body = null;
  }
  const propIdx = dynamicProps.indexOf(barrelProp);
  if (propIdx !== -1) dynamicProps.splice(propIdx, 1);
  const brkIdx = breakables.indexOf(barrelProp);
  if (brkIdx !== -1) breakables.splice(brkIdx, 1);
}

// ----------------------------------------------------------------------------

// ----------------------------------------------------------------------------
// 4b. ИНТЕРАКТИВНЫЕ МАШИНЫ (maintenance_vehicles.glb + bokaroo_67_-_low-poly_model.glb)
//     Вдоль дорог и на площади — хряк может их бодать, сдвигать и получать очки!
// ----------------------------------------------------------------------------
const vehicles = [];
const vehicleVariantsCache = new Map(); // filename -> Promise<Array<{ template, size }> | null>

function normalizeVehicleSubtree(node, targetLength) {
  const wrapper = new THREE.Group();
  const orientGroup = new THREE.Group();
  const inner = node.clone(true);

  // Сохраняем мировую ориентацию родительских узлов glTF (например, поворот Sketchfab_model), сбрасывая только позицию
  node.updateMatrixWorld(true);
  const worldQuat = new THREE.Quaternion();
  node.getWorldQuaternion(worldQuat);
  inner.quaternion.copy(worldQuat);
  inner.position.set(0, 0, 0);

  orientGroup.add(inner);
  wrapper.add(orientGroup);
  wrapper.updateMatrixWorld(true);

  const rawBox = new THREE.Box3().setFromObject(orientGroup);
  if (rawBox.isEmpty()) return null;
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);

  // 1. Если машина стоит вертикально на бампере (самая длинная сторона по Y), укладываем её горизонтально
  if (rawSize.y > Math.max(rawSize.x, rawSize.z) * 1.02) {
    orientGroup.rotation.x = -Math.PI / 2;
    orientGroup.updateMatrixWorld(true);
    const afterXBox = new THREE.Box3().setFromObject(orientGroup);
    const afterXSize = new THREE.Vector3();
    afterXBox.getSize(afterXSize);
    // Если после наклона машина легла на бок (высота по X больше ширины по Y), доворачиваем по Z
    if (afterXSize.y > afterXSize.x * 1.48) {
      orientGroup.rotation.z = Math.PI / 2;
      orientGroup.updateMatrixWorld(true);
    }
  }

  // 2. Выравниваем самую длинную горизонтальную сторону строго вдоль оси Z (вдоль дороги)
  const horizBox = new THREE.Box3().setFromObject(orientGroup);
  const horizSize = new THREE.Vector3();
  horizBox.getSize(horizSize);
  if (horizSize.x > horizSize.z * 1.12) {
    const yawAlign = new THREE.Group();
    wrapper.remove(orientGroup);
    yawAlign.add(orientGroup);
    yawAlign.rotation.y = Math.PI / 2;
    wrapper.add(yawAlign);
  }

  wrapper.updateMatrixWorld(true);
  const rotBox = new THREE.Box3().setFromObject(wrapper);
  const rotSize = new THREE.Vector3();
  rotBox.getSize(rotSize);

  // 3. Проверяем, что колёса снизу, а сужающаяся кабина/крыша сверху (иначе переворачиваем на 180° вокруг Z)
  const midY = (rotBox.min.y + rotBox.max.y) * 0.5;
  const spanY = Math.max(0.01, rotSize.y);
  let bottomW = 0, bottomN = 0, topW = 0, topN = 0;
  const vTmp = new THREE.Vector3();
  wrapper.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
    const pos = obj.geometry.attributes.position;
    const step = Math.max(1, Math.floor(pos.count / 120));
    for (let i = 0; i < pos.count; i += step) {
      vTmp.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
      const normY = (vTmp.y - rotBox.min.y) / spanY;
      if (normY < 0.35) { bottomW += Math.abs(vTmp.x); bottomN++; }
      else if (normY > 0.65) { topW += Math.abs(vTmp.x); topN++; }
    }
  });
  if (bottomN > 0 && topN > 0 && (topW / topN) > (bottomW / bottomN) * 1.18) {
    const flipGroup = new THREE.Group();
    while (wrapper.children.length > 0) flipGroup.add(wrapper.children[0]);
    flipGroup.rotation.z = Math.PI;
    wrapper.add(flipGroup);
    wrapper.updateMatrixWorld(true);
  }

  // 4. Масштабируем по самой длинной горизонтальной стороне и центрируем по (0, 0, 0) для CANNON.Box
  const alignedBox = new THREE.Box3().setFromObject(wrapper);
  const alignedSize = new THREE.Vector3();
  alignedBox.getSize(alignedSize);

  const maxHoriz = Math.max(0.01, alignedSize.x, alignedSize.z);
  const s = targetLength / maxHoriz;
  const rootTransform = new THREE.Group();
  while (wrapper.children.length > 0) rootTransform.add(wrapper.children[0]);
  rootTransform.scale.setScalar(s);
  wrapper.add(rootTransform);

  wrapper.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(wrapper);
  const center = new THREE.Vector3();
  const finalSize = new THREE.Vector3();
  scaledBox.getCenter(center);
  scaledBox.getSize(finalSize);

  rootTransform.position.x -= center.x;
  rootTransform.position.y -= center.y;
  rootTransform.position.z -= center.z;

  wrapper.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = false;
      obj.receiveShadow = true;
      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map((m) => {
          if (!m) return m;
          if (m.map) setSRGBTex(m.map);
          return isMobile ? convertToMobileLambert(m) : m;
        });
      } else if (obj.material) {
        if (obj.material.map) setSRGBTex(obj.material.map);
        if (isMobile) obj.material = convertToMobileLambert(obj.material);
      }
    }
  });

  return { template: wrapper, size: finalSize };
}

function loadVehicleVariants(filename, targetLength = 4.6) {
  const cacheKey = `${filename}|${targetLength}`;
  if (!vehicleVariantsCache.has(cacheKey)) {
    const promise = new Promise((resolve) => {
      envGltfLoader.load(
        `${MODEL_DIR}${filename}`,
        (gltf) => {
          const root = gltf.scene || (gltf.scenes && gltf.scenes[0]);
          if (!root) {
            resolve(null);
            return;
          }
          root.updateMatrixWorld(true);

          // Спускаемся к уровню возможных вариантов (например, если в maintenance_vehicles.glb несколько машин в ряд)
          let container = root;
          while (container.children.length === 1 && !container.children[0].isMesh && container.children[0].children.length > 0) {
            container = container.children[0];
          }

          const candidates = container.children.filter((ch) => {
            let hasMesh = false;
            ch.traverse((o) => { if (o.isMesh) hasMesh = true; });
            return hasMesh;
          });

          let treatAsPack = false;
          if (candidates.length >= 2 && candidates.length <= 16) {
            const boxes = candidates.map((ch) => new THREE.Box3().setFromObject(ch));
            let separatedPairs = 0;
            let totalPairs = 0;
            for (let i = 0; i < boxes.length; i++) {
              const ci = new THREE.Vector3(), si = new THREE.Vector3();
              boxes[i].getCenter(ci); boxes[i].getSize(si);
              for (let j = i + 1; j < boxes.length; j++) {
                const cj = new THREE.Vector3(), sj = new THREE.Vector3();
                boxes[j].getCenter(cj); boxes[j].getSize(sj);
                const distXZ = Math.hypot(ci.x - cj.x, ci.z - cj.z);
                const minSep = Math.max(si.x, si.z, sj.x, sj.z) * 0.65;
                totalPairs++;
                if (distXZ > Math.max(0.4, minSep)) separatedPairs++;
              }
            }
            treatAsPack = totalPairs > 0 && (separatedPairs / totalPairs) >= 0.55;
          }

          const variants = [];
          if (treatAsPack) {
            for (const ch of candidates) {
              const norm = normalizeVehicleSubtree(ch, targetLength);
              if (norm) variants.push(norm);
            }
          } else {
            const norm = normalizeVehicleSubtree(root, targetLength);
            if (norm) variants.push(norm);
          }

          resolve(variants.length > 0 ? variants : null);
        },
        undefined,
        (err) => {
          console.warn(`Не удалось загрузить машину ${MODEL_DIR}${filename}:`, err);
          checkLocalGlbProtocolHint();
          resolve(null);
        }
      );
    });
    vehicleVariantsCache.set(cacheKey, promise);
  }
  return vehicleVariantsCache.get(cacheKey);
}

const VEHICLE_SPAWNS = [
  // Проезжающие по главным дорогам патрульные машины (можно прицепиться пятаком в рэгдолле -> «БЕСПЛАТНЫЙ ПРОЕЗД! +250»)
  { file: 'bokaroo_67_-_low-poly_model.glb', x:   2.4, z: -32.0, yaw:  Math.PI,     len: 4.5, name: 'Бокару-67', patrol: { axis: 'z', lane:  2.4, dir: -1, min: -102, max:  102, speed: 12.5 } },
  { file: 'bokaroo_67_-_low-poly_model.glb', x:  -2.4, z:  34.0, yaw:  0.0,         len: 4.5, name: 'Бокару-67', patrol: { axis: 'z', lane: -2.4, dir:  1, min: -102, max:  102, speed: 12.0 } },
  { file: 'bokaroo_67_-_low-poly_model.glb', x:  38.0, z:   2.4, yaw:  Math.PI / 2, len: 4.5, name: 'Бокару-67', patrol: { axis: 'x', lane:  2.4, dir:  1, min:  -98, max:   98, speed: 13.0 } },
  { file: 'maintenance_vehicles.glb',        x: -44.0, z:  -2.4, yaw: -Math.PI / 2, len: 5.2, name: 'грузовик',  patrol: { axis: 'x', lane: -2.4, dir: -1, min:  -98, max:   98, speed: 11.2 } },

  // Припаркованная техника и машины по краям площади, у домов и в биомах (центр площади свободен под кафе!)
  { file: 'bokaroo_67_-_low-poly_model.glb', x:  10.8, z:  17.5, yaw: -0.65, len: 4.5, name: 'Бокару-67' },
  { file: 'maintenance_vehicles.glb',        x: -17.5, z:  17.5, yaw:  0.55, len: 5.2, name: 'спецтехнику' },
  { file: 'maintenance_vehicles.glb',        x:  -9.5, z: -64.0, yaw:  Math.PI - 0.05, len: 5.2, name: 'спецтехнику' },
  { file: 'maintenance_vehicles.glb',        x:   9.5, z:-104.0, yaw:  0.00, len: 5.2, name: 'спецтехнику' },
  { file: 'bokaroo_67_-_low-poly_model.glb', x:  11.5, z:-132.0, yaw: -0.40, len: 4.5, name: 'Бокару-67' },
  { file: 'maintenance_vehicles.glb',        x:   9.2, z:  72.0, yaw:  0.04, len: 5.2, name: 'спецтехнику' },
  { file: 'bokaroo_67_-_low-poly_model.glb', x: -11.0, z: 112.0, yaw:  0.55, len: 4.5, name: 'Бокару-67' },
  { file: 'maintenance_vehicles.glb',        x: 118.0, z:  -9.5, yaw:  Math.PI / 2 + 0.15, len: 5.2, name: 'спецтехнику' },
  { file: 'maintenance_vehicles.glb',        x: 141.0, z: -28.0, yaw:  0.35, len: 5.2, name: 'спецтехнику' },
  { file: 'bokaroo_67_-_low-poly_model.glb', x:-114.5, z:  11.8, yaw: -Math.PI / 2 - 0.25, len: 4.5, name: 'Бокару-67' },
];

// Резервируем площадки под припаркованные машины, чтобы деревья в них не прорастали
for (const vs of VEHICLE_SPAWNS) {
  noTreeZones.push({ x: vs.x, z: vs.z, r: 5.0 });
}

let vehicleSpawnEpoch = 0;

function clearAndSpawnVehicles() {
  vehicleSpawnEpoch++;
  const myEpoch = vehicleSpawnEpoch;
  if (grabbedObj && grabbedObj.kind === 'vehicle') releaseGrabbed(false);
  for (const v of vehicles) {
    scene.remove(v.mesh);
    world.removeBody(v.body);
  }
  vehicles.length = 0;

  let maintCounter = 0;
  for (const spec of VEHICLE_SPAWNS) {
    const isMaint = spec.file === 'maintenance_vehicles.glb';
    const variantIdx = isMaint ? (maintCounter++) : 0;

    // Спавним ТОЛЬКО реальные 3D-модели .glb (без примитивных кубических коробок на колёсах)
    loadVehicleVariants(spec.file, spec.len).then((variants) => {
      if (!variants || myEpoch !== vehicleSpawnEpoch) return;
      const picked = variants[variantIdx % variants.length];
      if (!picked) return;

      const hx = Math.max(0.88, picked.size.x * 0.5);
      const hy = Math.max(0.45, picked.size.y * 0.5);
      const hz = Math.max(0.80, picked.size.z * 0.5);
      // Пониженный центр масс (смещаем коллайдер и меш вверх относительно центра тела -> грузовик и спецтехника не валятся на бок!)
      const comOffsetY = hy * 0.48;
      const wheelOffset = (hy - comOffsetY) + 0.02;

      const visualHolder = new THREE.Group();
      const modelClone = picked.template.clone(true);
      modelClone.position.y = comOffsetY;
      visualHolder.add(modelClone);

      const groundY = getGroundHeight(spec.x, spec.z);
      const body = new CANNON.Body({
        mass: 68,
        material: matVehicle,
        linearDamping: 0.30,
        angularDamping: 0.65,
        position: new CANNON.Vec3(spec.x, groundY + wheelOffset, spec.z),
      });
      body.quaternion.setFromEuler(0, spec.yaw, 0);
      body.addShape(new CANNON.Box(new CANNON.Vec3(hx, hy, hz)), new CANNON.Vec3(0, comOffsetY, 0));
      body.velocity.set(0, 0, 0);
      body.angularVelocity.set(0, 0, 0);
      body.sleepSpeedLimit = 0.24;
      body.sleepTimeLimit = 0.8;
      body.sleep(); // Спокойно стоит на колёсах до первого столкновения или толчка

      visualHolder.position.copy(body.position);
      visualHolder.quaternion.copy(body.quaternion);
      scene.add(visualHolder);

      if (spec.patrol) body.wakeUp();
      const vehObj = {
        kind: 'vehicle',
        name: spec.name,
        mesh: visualHolder,
        body,
        hitCooldown: 0,
        pushCooldown: 0,
        halfY: hy,
        wheelOffset,
        startSpec: spec,
        isPatrolCar: Boolean(spec.patrol),
        patrol: spec.patrol ? { ...spec.patrol } : null,
        patrolStunTimer: 0,
      };
      body.userData = { vehicleObj: vehObj };

      // Реакция на толчок/сдвиг хряком и столкновение с другими объектами
      body.addEventListener('collide', (e) => {
        const other = e.body;
        if (other === playerBody && !inTractor) {
          const pSpd = playerBody.velocity.length();
          if (pSpd > 1.8) {
            markByPlayer(body, 3.8);
            body.wakeUp();
            const pushDir = body.position.vsub(playerBody.position);
            pushDir.y = 0;
            if (pushDir.lengthSquared() > 0.001) pushDir.normalize();
            const shove = Math.min(260, pSpd * (isRagdoll ? 26 : 19));
            body.applyImpulse(new CANNON.Vec3(pushDir.x * shove, isRagdoll ? 75 : 35, pushDir.z * shove));
            if (vehObj.pushCooldown <= 0) {
              vehObj.pushCooldown = 1.15;
              sfx.carHit();
              spawnBurst(body.position, 0xffe44a, 6, 6, 0.9);
              if (isRagdoll) addTrick('Рэгдолл-ДТП!', 240, body.position, '#ffbe3b');
              else addTrick(`Сдвинул ${vehObj.name}!`, 140, body.position, '#75e6ff');
            }
          }
        } else if (other === tractor.body && inTractor) {
          markByPlayer(body, 4.0);
        } else if (isBodyByPlayer(other)) {
          const impact = Math.abs(e.contact.getImpactVelocityAlongNormal());
          if (impact > 2.5) markByPlayer(body, 3.5);
        }
      });

      world.addBody(body);
      vehicles.push(vehObj);
    });
  }
}

// 5. ТРАКТОР (МАКС. СКОРОСТЬ 32 + НИТРО/УСКОРЕНИЕ!)
// ----------------------------------------------------------------------------
function buildTractor(startX, startZ) {
  const visual = new THREE.Group();
  const blueMat  = stdMat(0x2488eb, 0.45, 0.25);
  const creamMat = stdMat(0xf5edd8, 0.65);
  const darkMat  = stdMat(0x2b2c30, 0.65, 0.3);
  const tireMat  = stdMat(0x202126, 0.92);
  const rimMat   = stdMat(0xf2be32, 0.45, 0.3);
  const glassMat = makeLightMat({ color: 0xa6e6ff, transparent: true, opacity: 0.42, roughness: 0.15 });
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff49c });

  const addPart = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    visual.add(m); return m;
  };

  addPart(new THREE.BoxGeometry(1.5, 0.68, 2.95), darkMat, 0, 0.02, 0.05);
  addPart(new THREE.BoxGeometry(1.36, 0.84, 1.85), blueMat, 0, 0.66, 0.70);
  const nose = addPart(new THREE.CylinderGeometry(0.68, 0.68, 0.84, 12), blueMat, 0, 0.66, 1.56);
  nose.scale.set(1.0, 1.0, 0.25);
  addPart(new THREE.SphereGeometry(0.16, 10, 8), lightMat, -0.48, 0.78, 1.72);
  addPart(new THREE.SphereGeometry(0.16, 10, 8), lightMat,  0.48, 0.78, 1.72);
  const exhaust = addPart(new THREE.CylinderGeometry(0.09, 0.11, 1.25, 10), darkMat, 0.56, 1.48, 1.02);

  addPart(new THREE.BoxGeometry(1.60, 0.26, 1.44), blueMat, 0, 0.32, -0.70);
  addPart(new THREE.BoxGeometry(1.72, 0.16, 1.58), creamMat, 0, 2.25, -0.70);
  for (const sx of [-0.74, 0.74]) {
    for (const sz of [-0.04, -1.36]) {
      addPart(new THREE.CylinderGeometry(0.07, 0.07, 1.88, 8), blueMat, sx, 1.30, sz);
    }
  }
  const ws = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.15, 0.06), glassMat);
  ws.position.set(0, 1.55, -0.02); visual.add(ws);

  const wheelPivot = new THREE.Group();
  wheelPivot.position.set(0, 1.05, -0.18);
  wheelPivot.rotation.x = -0.55;
  const sw = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 8, 16), darkMat);
  sw.rotation.x = Math.PI / 2;
  wheelPivot.add(sw);
  visual.add(wheelPivot);

  const driverSeat = new THREE.Group();
  driverSeat.position.set(0, 0.45, -0.72);
  const driverPig = createPigModel(PIG_TYPES.MEME, { scale: 0.66 });
  driverPig.userData.disposeShadow();
  driverPig.visible = false;
  driverSeat.add(driverPig);
  visual.add(driverSeat);

  function makeWheel(r, w) {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 16), tireMat);
    tire.rotation.z = Math.PI / 2; tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.52, r * 0.52, w + 0.05, 12), rimMat);
    rim.rotation.z = Math.PI / 2;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, r * 0.85, 0.13), darkMat);
    wg.add(tire, rim, bar);
    return wg;
  }

  const rearWheels = [], frontSteerPivots = [], frontWheels = [];
  for (const side of [-1, 1]) {
    const rw = makeWheel(0.76, 0.58);
    rw.position.set(side * 1.12, 0.11, -0.95);
    visual.add(rw); rearWheels.push(rw);

    const fp = new THREE.Group();
    fp.position.set(side * 0.96, -0.15, 1.15);
    const fw = makeWheel(0.50, 0.38);
    fp.add(fw); visual.add(fp);
    frontSteerPivots.push(fp); frontWheels.push(fw);
  }
  scene.add(visual);

  const tractorWheelOffset = 0.68;
  const body = new CANNON.Body({
    mass: 420,
    material: matTractor,
    linearDamping: 0.06,
    angularDamping: 0.65,
    position: new CANNON.Vec3(startX, getGroundHeight(startX, startZ) + tractorWheelOffset, startZ),
  });
  body.addShape(new CANNON.Sphere(0.65), new CANNON.Vec3(-1.05, 0.0, -0.95));
  body.addShape(new CANNON.Sphere(0.65), new CANNON.Vec3( 1.05, 0.0, -0.95));
  body.addShape(new CANNON.Sphere(0.50), new CANNON.Vec3(-0.95, -0.15, 1.15));
  body.addShape(new CANNON.Sphere(0.50), new CANNON.Vec3( 0.95, -0.15, 1.15));
  body.addShape(new CANNON.Box(new CANNON.Vec3(0.85, 0.65, 1.55)), new CANNON.Vec3(0, 0.55, 0.05));
  body.addShape(new CANNON.Box(new CANNON.Vec3(0.78, 0.55, 0.72)), new CANNON.Vec3(0, 1.65, -0.70));
  body.velocity.set(0, 0, 0);
  body.angularVelocity.set(0, 0, 0);
  body.allowSleep = false;
  world.addBody(body);

  const tractor = { visual, body, driverPig, driverSeat, wheelPivot, exhaust, rearWheels, frontWheels, frontSteerPivots, lastGrounded: 0, steerVisual: 0, smokeTimer: 0 };

  body.addEventListener('collide', (e) => {
    const up = new CANNON.Vec3();
    if (e.contact.bi.id === body.id) e.contact.ni.negate(up);
    else up.copy(e.contact.ni);
    if (up.y > 0.42) tractor.lastGrounded = elapsedTime;

    const speed = body.velocity.length();
    if (speed < 2.2) return;

    const other = e.body;
    const causedByPlayer = inTractor || isBodyByPlayer(body);
    if (other.userData && other.userData.breakable && causedByPlayer) {
      shatterBreakable(other.userData.breakable, body.velocity, speed, true);
    } else if (other.userData && other.userData.propObj && speed >= 3.0) {
      const p = other.userData.propObj;
      if (causedByPlayer) markByPlayer(other, 3.0);
      if (p.explosive && speed > 5.0) {
        explodeBarrel(p);
      } else if (p.hitCooldown <= 0) {
        p.hitCooldown = 0.55;
        const dir = other.position.vsub(body.position); dir.normalize();
        other.wakeUp();
        other.applyImpulse(new CANNON.Vec3(dir.x * speed * 15, speed * 9 + 30, dir.z * speed * 15));
        sfx.crate();
        spawnBurst(other.position, 0xd49b50, 6, 7, 1.0, true);
        if (causedByPlayer) addTrick('Тракторный погром', 150, other.position);
      }
    } else if (other.userData && other.userData.vehicleObj && speed >= 3.0) {
      const v = other.userData.vehicleObj;
      if (causedByPlayer) markByPlayer(other, 4.0);
      if (v.hitCooldown <= 0) {
        v.hitCooldown = 0.75;
        const dir = other.position.vsub(body.position); dir.y = 0;
        if (dir.lengthSquared() > 0.001) dir.normalize();
        other.wakeUp();
        other.applyImpulse(new CANNON.Vec3(dir.x * speed * 42, speed * 14 + 130, dir.z * speed * 42));
        other.angularVelocity.set((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 4);
        sfx.carHit();
        spawnBurst(other.position, 0xffe44a, 10, 9);
        if (causedByPlayer) addTrick('Тракторный таран!', 260, other.position, '#ff9640');
      }
    } else if (other.userData && other.userData.npc && speed >= 3.0) {
      const dir = other.position.vsub(body.position); dir.y = 0; dir.normalize();
      if (causedByPlayer) markByPlayer(other, 3.0);
      knockNpc(other.userData.npc, dir, Math.min(30, speed * 1.5 + 8), 'Свинский страйк!', causedByPlayer);
    }
  });

  return tractor;
}

// ----------------------------------------------------------------------------
// 6. ИГРОК, RAGDOLL И ЛИПКИЙ ПЯТАК
// ----------------------------------------------------------------------------
const BREED_ORDER = [
  PIG_TYPES.CLASSIC,
  PIG_TYPES.CURLY,
  PIG_TYPES.APPLE,
  PIG_TYPES.SPOTTED,
  PIG_TYPES.BOAR,
  PIG_TYPES.BLACK,
];
let currentBreedIdx = 0;
const PLAYER_SCALE = 0.45 * 1.45; // Увеличение в 1.45x (~0.6525): крупнее лавочек, по верхний край двери контейнера
const PLAYER_SPHERE_R = 0.58 * PLAYER_SCALE;
const PLAYER_VISUAL_Y_OFFSET = -PLAYER_SPHERE_R;
const CAM_DIST_NORMAL = 3.4 * 1.45;
const CAM_DIST_RAGDOLL = 4.2 * 1.45;
const CAM_HEIGHT_OFFSET = 0.72 * 1.45;
const CAM_LOOK_Y_OFFSET = 0.36 * 1.45;

let playerPig = createPigModel(BREED_ORDER[0], { scale: PLAYER_SCALE });
scene.add(playerPig);

const playerBody = new CANNON.Body({
  mass: 22,
  material: matPlayer,
  fixedRotation: true,
  linearDamping: 0.05,
  angularDamping: 0.25,
  position: new CANNON.Vec3(0, 1.5, 11),
});
playerBody.addShape(new CANNON.Sphere(PLAYER_SPHERE_R));
playerBody.allowSleep = false;
world.addBody(playerBody);

let playerLastGrounded = 0;
let playerWasGrounded = true;
let playerPrevVelY = 0;
let onSlideNow = false;
let slideTrickCooldown = 0;
let isRagdoll = false;
let airTime = 0;
let airSpinAccum = 0;
let hoofDustStepTimer = 0;
let hoofDustSide = 1;
let trampolineChainCount = 0;
let lastTrampolineBounceTime = -10;
let jumpHeld = false;
let jetSmokeTimer = 0;

playerBody.addEventListener('collide', (e) => {
  const up = new CANNON.Vec3();
  if (e.contact.bi.id === playerBody.id) e.contact.ni.negate(up);
  else up.copy(e.contact.ni);
  if (up.y > 0.42) playerLastGrounded = elapsedTime;

  const other = e.body;
  const spd = playerBody.velocity.length();

  if (other.userData && other.userData.breakable && (spd > 6.8 || isRagdoll)) {
    shatterBreakable(other.userData.breakable, playerBody.velocity, Math.max(9, spd));
  }

  if (isRagdoll && spd > 5.5) {
    if (other.userData && other.userData.propObj) {
      const p = other.userData.propObj;
      markByPlayer(other, 3.0);
      if (p.explosive && !p.exploded) explodeBarrel(p);
      else if (p.hitCooldown <= 0) {
        p.hitCooldown = 0.5;
        const dir = other.position.vsub(playerBody.position); dir.normalize();
        other.wakeUp();
        other.applyImpulse(new CANNON.Vec3(dir.x * spd * 11, spd * 6 + 20, dir.z * spd * 11));
        sfx.crate();
        addTrick('Рэгдолл-боулинг!', 200, other.position);
      }
    } else if (other.userData && other.userData.npc) {
      const dir = other.position.vsub(playerBody.position); dir.y = 0; dir.normalize();
      markByPlayer(other, 3.0);
      knockNpc(other.userData.npc, dir, spd * 1.4, 'Свино-кегли!', true);
    }
  }
});

const fpRig = new THREE.Group();
const fpSnout = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 10), stdMat(0xf29aa0, 0.55));
fpSnout.scale.set(1.15, 0.86, 0.58);
fpSnout.position.set(0, -0.34, -0.60);
const fpNostrilGeo = new THREE.SphereGeometry(0.042, 8, 8);
const fpNostrilMat = stdMat(0x4c2420, 0.9);
for (const side of [-1, 1]) {
  const n = new THREE.Mesh(fpNostrilGeo, fpNostrilMat);
  n.position.set(side * 0.065, -0.01, 0.14);
  fpSnout.add(n);
}
fpRig.add(fpSnout);
fpRig.visible = false;
camera.add(fpRig);
scene.add(camera);

const tongueMesh = new THREE.Mesh(
  new THREE.CylinderGeometry(0.055, 0.085, 1, 10),
  makeLightMat({ color: 0xff6da8, roughness: 0.25, metalness: 0.05 })
);
tongueMesh.visible = false;
scene.add(tongueMesh);

let grabbedObj = null;
const grabBadge  = document.getElementById('grab-badge');
const btnSnout   = document.getElementById('btn-snout');
const btnRagdoll = document.getElementById('btn-ragdoll');

function toggleStickySnout() {
  if (inTractor) return;
  if (grabbedObj) { releaseGrabbed(true); return; }

  const origin = playerBody.position;
  const aim = getAimDirection();
  const fwd = new THREE.Vector3(aim.x, 0, aim.z).normalize();

  let best = null, bestScore = Infinity;
  for (const p of dynamicProps) {
    const dx = p.body.position.x - origin.x, dy = p.body.position.y - origin.y, dz = p.body.position.z - origin.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > 4.6) continue;
    const dot = (dx * fwd.x + dz * fwd.z) / Math.max(0.1, Math.hypot(dx, dz));
    if (dot < -0.15 && dist > 2.2) continue;
    const score = dist - dot * 1.4;
    if (score < bestScore) { bestScore = score; best = p; }
  }
  for (const npc of npcs) {
    const dx = npc.body.position.x - origin.x, dy = npc.body.position.y - origin.y, dz = npc.body.position.z - origin.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > 4.8) continue;
    const dot = (dx * fwd.x + dz * fwd.z) / Math.max(0.1, Math.hypot(dx, dz));
    if (dot < -0.15 && dist > 2.2) continue;
    const score = dist - dot * 1.6;
    if (score < bestScore) {
      bestScore = score;
      best = { kind: 'npc', name: PIG_LABELS[npc.breed] || 'Хряк', body: npc.body, npc };
    }
  }

  for (const v of vehicles) {
    const dx = v.body.position.x - origin.x, dy = v.body.position.y - origin.y, dz = v.body.position.z - origin.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > 5.8) continue;
    const dot = (dx * fwd.x + dz * fwd.z) / Math.max(0.1, Math.hypot(dx, dz));
    if (dot < -0.15 && dist > 3.0) continue;
    const score = dist - dot * 1.3;
    if (score < bestScore) { bestScore = score; best = v; }
  }

  if (!best) {
    sfx.release();
    spawnFloatText(origin, 'НЕ ДОТЯНУЛСЯ!');
    return;
  }

  grabbedObj = best;
  markByPlayer(grabbedObj.body, 3.0);
  if (grabbedObj.npc) {
    grabbedObj.npc.state = 'ragdoll';
    grabbedObj.npc.ragdollTimer = 999;
    grabbedObj.npc.body.angularFactor.set(1, 1, 1);
    sfx.oink();
  }
  grabbedObj.body.wakeUp();
  sfx.slurp();
  btnSnout.classList.add('active-mode');
  btnSnout.setAttribute('aria-pressed', 'true');
  grabBadge.style.display = 'inline-flex';
  grabBadge.innerHTML = `${ICONS.snout}<span>Схвачено: ${grabbedObj.name} — нажми БОДНУТЬ</span>`;
  addTrick(`Липкий пятак: ${grabbedObj.name}`, 75, grabbedObj.body.position, '#ff8cc8');
}

function releaseGrabbed(playSfx = true) {
  if (!grabbedObj) return;
  if (grabbedObj.npc) {
    grabbedObj.npc.ragdollTimer = 1.4;
    grabbedObj.npc.fleeTimer = 5.0;
  }
  grabbedObj = null;
  tongueMesh.visible = false;
  btnSnout.classList.remove('active-mode');
  btnSnout.setAttribute('aria-pressed', 'false');
  grabBadge.style.display = 'none';
  if (playSfx) sfx.release();
}

let carTowTrickCooldown = 0;
let carTowDustTimer = 0;

function updateStickySnout(dt = 0.016) {
  if (carTowTrickCooldown > 0) carTowTrickCooldown -= dt;
  if (carTowDustTimer > 0) carTowDustTimer -= dt;
  if (!grabbedObj || inTractor) { tongueMesh.visible = false; return; }

  const snoutWorld = new THREE.Vector3();
  if (firstPerson) fpSnout.getWorldPosition(snoutWorld);
  else playerPig.userData.snoutTip.getWorldPosition(snoutWorld);

  const ob = grabbedObj.body;
  const obSpeed = ob.velocity.length();
  const isMovingCar = (grabbedObj.kind === 'vehicle') && (grabbedObj.isPatrolCar || obSpeed > 3.2);

  // Буксировка пятаком за проезжающей машиной!
  if (isMovingCar) {
    ob.wakeUp();
    const carPos = new THREE.Vector3(ob.position.x, ob.position.y + 0.35, ob.position.z);
    const carDir = obSpeed > 0.5
      ? new THREE.Vector3(ob.velocity.x, 0, ob.velocity.z).normalize()
      : new THREE.Vector3(0, 0, 1).applyQuaternion(new THREE.Quaternion(ob.quaternion.x, ob.quaternion.y, ob.quaternion.z, ob.quaternion.w));
    const towPoint = carPos.clone().addScaledVector(carDir, -3.4);
    const toTowX = towPoint.x - playerBody.position.x;
    const toTowZ = towPoint.z - playerBody.position.z;
    const distCar = Math.hypot(carPos.x - playerBody.position.x, carPos.z - playerBody.position.z);

    if (distCar > 12.5) { releaseGrabbed(true); return; }

    // Машина тащит хряка за собой по дороге (в рэгдолле — полноценное безумное катание на тросе!)
    const pullK = isRagdoll ? 10.5 : 6.2;
    playerBody.velocity.x += (ob.velocity.x + toTowX * pullK - playerBody.velocity.x) * Math.min(1, dt * 8.5);
    playerBody.velocity.z += (ob.velocity.z + toTowZ * pullK - playerBody.velocity.z) * Math.min(1, dt * 8.5);
    if (isRagdoll) {
      playerBody.angularVelocity.x += (Math.random() - 0.5) * 6 * dt;
      playerBody.angularVelocity.z += (Math.random() - 0.5) * 6 * dt;
      if (carTowDustTimer <= 0 && obSpeed > 4.0) {
        carTowDustTimer = 0.14;
        spawnBurst(new THREE.Vector3(playerBody.position.x, getTerrainHeight(playerBody.position.x, playerBody.position.z) + 0.12, playerBody.position.z), 0xe8e2d0, 2, 3.2, 0.55);
      }
      if (carTowTrickCooldown <= 0 && obSpeed > 4.0) {
        carTowTrickCooldown = 4.2;
        addTrick('БЕСПЛАТНЫЙ ПРОЕЗД!', 250, playerBody.position, '#75e6ff');
      }
    }

    const diff = carPos.clone().sub(snoutWorld);
    const len = diff.length();
    if (len > 0.05) {
      tongueMesh.visible = true;
      tongueMesh.position.copy(snoutWorld).addScaledVector(diff, 0.5);
      tongueMesh.scale.set(PLAYER_SCALE, len, PLAYER_SCALE);
      tongueMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), diff.normalize());
    }
    return;
  }

  const aim = getAimDirection();
  const fwd = new THREE.Vector3(aim.x, Math.max(-0.2, Math.min(0.45, aim.y)), aim.z).normalize();
  const holdDist = grabbedObj.kind === 'vehicle' ? 2.95 : (1.42 * 1.45);
  const tx = playerBody.position.x + fwd.x * holdDist;
  const tz = playerBody.position.z + fwd.z * holdDist;
  const target = new THREE.Vector3(
    tx,
    Math.max(getTerrainHeight(tx, tz) + 0.72, playerBody.position.y + (0.24 + fwd.y * 0.85) * 1.45),
    tz
  );

  markByPlayer(ob, 3.0);
  ob.wakeUp();
  const dx = target.x - ob.position.x, dy = target.y - ob.position.y, dz = target.z - ob.position.z;
  const pull = 12.5, maxV = 24;
  ob.velocity.set(
    Math.max(-maxV, Math.min(maxV, playerBody.velocity.x + dx * pull)),
    Math.max(-maxV, Math.min(maxV, playerBody.velocity.y + dy * pull)),
    Math.max(-maxV, Math.min(maxV, playerBody.velocity.z + dz * pull))
  );

  if (Math.hypot(dx, dy, dz) > 7.5) { releaseGrabbed(true); return; }

  const objVec = new THREE.Vector3(ob.position.x, ob.position.y, ob.position.z);
  const diff = objVec.clone().sub(snoutWorld);
  const len = diff.length();
  if (len > 0.05) {
    tongueMesh.visible = true;
    tongueMesh.position.copy(snoutWorld).addScaledVector(diff, 0.5);
    tongueMesh.scale.set(PLAYER_SCALE, len, PLAYER_SCALE);
    tongueMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), diff.normalize());
  }
}

function toggleRagdoll() {
  if (inTractor) return;
  if (!isRagdoll) {
    isRagdoll = true;
    playerBody.fixedRotation = false;
    playerBody.angularFactor.set(1, 1, 1);
    playerBody.updateMassProperties();
    playerBody.wakeUp();

    const aim = getAimDirection();
    const fwd = new THREE.Vector3(aim.x, 0, aim.z).normalize();
    playerBody.velocity.x += fwd.x * 3.8;
    playerBody.velocity.y = Math.max(playerBody.velocity.y, 4.2);
    playerBody.velocity.z += fwd.z * 3.8;
    playerBody.angularVelocity.set(fwd.z * 7.5 + (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 6, -fwd.x * 7.5 + (Math.random() - 0.5) * 4);

    sfx.flop();
    btnRagdoll.classList.add('active-mode');
    btnRagdoll.setAttribute('aria-pressed', 'true');
    spawnFloatText(playerBody.position, 'ОБМЯК!', '#ffd970');
  } else {
    isRagdoll = false;
    playerBody.fixedRotation = true;
    playerBody.angularFactor.set(0, 0, 0);
    playerBody.angularVelocity.set(0, 0, 0);
    playerBody.quaternion.set(0, 0, 0, 1);
    playerBody.updateMassProperties();
    playerBody.position.y += 0.16;
    playerBody.velocity.y = Math.max(playerBody.velocity.y, 4.2);

    sfx.jump();
    btnRagdoll.classList.remove('active-mode');
    btnRagdoll.setAttribute('aria-pressed', 'false');
  }
}

// ----------------------------------------------------------------------------
// 7. NPC-ХРЯКИ ПО ВСЕМ 5 ЗОНАМ (С АВТО-СНОМ ДАЛЬШЕ 75м ДЛЯ 60 FPS!)
// ----------------------------------------------------------------------------
const npcs = [];
const NPC_PHRASES = ['ХРЮЮЮ!', 'АЙ-ЯЙ!', 'ПОЛЕТЕЛИ!', 'УИИИИ!', 'СВИНСКИЙ БЕСПРЕДЕЛ!'];

function spawnNpcs() {
  // Спавн NPC-хряков отключён для экономии FPS (массив npcs остаётся пустым)
  npcs.length = 0;
}

function knockNpc(npc, dirVec, power = 16, customTrick = null, awardPoints = true) {
  if (npc.knockCooldown > 0) return;
  npc.knockCooldown = 0.5;
  npc.state = 'ragdoll';
  npc.ragdollTimer = 2.1;
  npc.fleeTimer = 5.5;

  npc.body.wakeUp();
  npc.body.angularFactor.set(1, 1, 1);
  npc.body.velocity.set(dirVec.x * power, Math.max(8.0, power * 0.65), dirVec.z * power);
  npc.body.angularVelocity.set((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16);

  sfx.oink();
  spawnBurst(npc.body.position, 0xffe44a, 8, 8);
  if (awardPoints) {
    const label = customTrick || NPC_PHRASES[Math.floor(Math.random() * NPC_PHRASES.length)];
    addTrick(label, 180, npc.body.position);
  }
}

function updateNpcs(dt) {
  if (npcs.length === 0) return;
  const threatPos = inTractor ? tractor.body.position : playerBody.position;
  for (const npc of npcs) {
    if (npc.knockCooldown > 0) npc.knockCooldown -= dt;

    // Оптимизация FPS: если NPC дальше 75м от игрока/трактора — усыпляем физику и пропускаем анимацию!
    const distToPlayer = Math.hypot(npc.body.position.x - threatPos.x, npc.body.position.z - threatPos.z);
    if (distToPlayer > 75 && (!grabbedObj || grabbedObj.npc !== npc)) {
      if (npc.body.sleepState !== CANNON.Body.SLEEPING) {
        npc.body.velocity.set(0, 0, 0);
        npc.body.angularVelocity.set(0, 0, 0);
        npc.body.sleep();
      }
      npc.model.visible = distToPlayer < 160;
      npc.model.userData.contactShadow.visible = false;
      continue;
    }

    npc.model.visible = true;
    if (npc.body.sleepState === CANNON.Body.SLEEPING) npc.body.wakeUp();

    if (npc.state === 'ragdoll') {
      npc.ragdollTimer -= dt;
      npc.model.position.copy(npc.body.position);
      npc.model.quaternion.copy(npc.body.quaternion);
      npc.model.userData.update(dt, 'ragdoll');
      npc.model.userData.updateShadow(0.03);

      if (npc.ragdollTimer <= 0 && npc.body.position.y < 1.3 && (!grabbedObj || grabbedObj.npc !== npc)) {
        npc.state = 'flee';
        npc.body.angularFactor.set(0, 1, 0);
        npc.body.angularVelocity.set(0, 0, 0);
        npc.body.quaternion.set(0, 0, 0, 1);
      }
      continue;
    }

    let speed = 0, anim = 'idle';
    if (npc.state === 'flee') {
      npc.fleeTimer -= dt;
      npc.targetAngle = Math.atan2(npc.body.position.x - threatPos.x, npc.body.position.z - threatPos.z);
      speed = 8.4; anim = 'run';
      if (npc.fleeTimer <= 0) { npc.state = 'wander'; npc.stateTimer = 2.0; }
    } else {
      npc.stateTimer -= dt;
      if (npc.stateTimer <= 0) {
        if (Math.random() < 0.35) { npc.stateTimer = 1.6 + Math.random() * 2; npc.idleMove = false; }
        else {
          npc.stateTimer = 2.5 + Math.random() * 3.5; npc.idleMove = true;
          // Гуляют в радиусе 24м от своего родного района
          const dxHome = npc.homeX - npc.body.position.x;
          const dzHome = npc.homeZ - npc.body.position.z;
          if (Math.hypot(dxHome, dzHome) > 24) {
            npc.targetAngle = Math.atan2(dxHome, dzHome) + (Math.random() - 0.5) * 0.7;
          } else {
            npc.targetAngle = Math.random() * Math.PI * 2;
          }
        }
      }
      if (npc.idleMove) { speed = 3.2; anim = 'walk'; }
      else anim = (Math.floor(elapsedTime + npc.yaw) % 2 === 0) ? 'sniff' : 'idle';
    }

    if (speed > 0) {
      npc.body.velocity.x = Math.sin(npc.targetAngle) * speed;
      npc.body.velocity.z = Math.cos(npc.targetAngle) * speed;
      let diff = npc.targetAngle - npc.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      npc.yaw += diff * Math.min(1, dt * 8);
    } else {
      npc.body.velocity.x *= 0.85; npc.body.velocity.z *= 0.85;
    }

    npc.model.position.set(npc.body.position.x, npc.body.position.y - 0.56, npc.body.position.z);
    npc.model.rotation.set(0, npc.yaw, 0);
    npc.model.userData.update(dt, anim);
    npc.model.userData.updateShadow(0.03);
  }
}

// ----------------------------------------------------------------------------
// 8. БОДНУТЬ (HEADBUTT)
// ----------------------------------------------------------------------------
let kickAnimTimer = 0;
let actionCooldown = 0;

function getAimDirection() {
  const dir = new THREE.Vector3(0, 0, -1);
  dir.applyQuaternion(camera.quaternion);
  return dir.normalize();
}

function doTractorHorn() {
  sfx.horn();
  const tPos = tractor.body.position;
  spawnFloatText(tPos, 'БИП-БИП!', '#ffd970');
  spawnBurst(new THREE.Vector3(tPos.x, tPos.y + 1.1, tPos.z), 0xffe44a, 10, 9, 1.1);

  let scaredCount = 0;
  for (const npc of npcs) {
    const dx = npc.body.position.x - tPos.x;
    const dz = npc.body.position.z - tPos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 24 && npc.state !== 'ragdoll') {
      scaredCount++;
      npc.state = 'flee';
      npc.fleeTimer = 6.0;
      npc.body.wakeUp();
      npc.body.velocity.y = Math.max(npc.body.velocity.y, 4.8);
      if (scaredCount <= 3) {
        spawnFloatText(npc.body.position, 'ШУХЕР!', '#ff9e7d');
      }
    }
  }
  if (scaredCount > 0) {
    sfx.oink();
    addTrick(`Гудок трактора (x${scaredCount})`, 80 * scaredCount, tPos, '#75e6ff');
  }
}

function doHeadbutt() {
  if (inTractor) {
    doTractorHorn();
    return;
  }
  if (actionCooldown > 0) return;
  actionCooldown = 0.28;
  kickAnimTimer = 0.25;
  if (playerPig.userData && playerPig.userData.triggerHeadbutt) {
    playerPig.userData.triggerHeadbutt();
  }
  sfx.butt();

  const aim = getAimDirection();
  const fwd = new THREE.Vector3(aim.x, 0, aim.z).normalize();

  if (grabbedObj) {
    const obj = grabbedObj;
    releaseGrabbed(false);
    markByPlayer(obj.body, 3.5);
    obj.body.wakeUp();
    const launchSpeed = 30;
    obj.body.velocity.set(aim.x * launchSpeed, Math.max(7.5, aim.y * launchSpeed + 9.5), aim.z * launchSpeed);
    obj.body.angularVelocity.set(12, 8, -10);
    if (obj.npc) {
      obj.npc.ragdollTimer = 2.4;
      obj.npc.fleeTimer = 6.0;
      sfx.oink();
    }
    spawnBurst(obj.body.position, 0xff80ba, 10, 9);
    addTrick(`Свинский запуск: ${obj.name}!`, 175, obj.body.position, '#ff96d0');
    return;
  }

  const buttMul = mutators.superHeadbutt ? 3.0 : 1.0;
  const buttRangeBonus = mutators.superHeadbutt ? 1.4 : 0.0;
  const origin = playerBody.position;
  const wavePos = new THREE.Vector3(origin.x + fwd.x * 1.3, origin.y + 0.2, origin.z + fwd.z * 1.3);
  spawnBurst(wavePos, mutators.superHeadbutt ? 0xffa630 : 0xffffff, mutators.superHeadbutt ? 12 : 7, mutators.superHeadbutt ? 11 : 6);

  let hitCount = 0;
  for (const brk of breakables) {
    if (brk.broken) continue;
    const toBrk = new THREE.Vector3(brk.pos.x - origin.x, 0, brk.pos.z - origin.z);
    const dist = toBrk.length();
    if (dist < (4.6 + buttRangeBonus) && (toBrk.normalize().dot(fwd) > 0.20 || dist < 2.2)) {
      hitCount++;
      shatterBreakable(brk, fwd, 14 * buttMul, true);
    }
  }

  for (const p of dynamicProps) {
    if (!p.body || p.exploded) continue;
    const toObj = new THREE.Vector3(p.body.position.x - origin.x, p.body.position.y - origin.y, p.body.position.z - origin.z);
    const dist = toObj.length();
    if (dist < (4.5 + buttRangeBonus) && (toObj.normalize().dot(fwd) > 0.22 || dist < 2.1)) {
      hitCount++;
      markByPlayer(p.body, 3.0);
      if (p.explosive && !p.exploded) {
        explodeBarrel(p);
      } else if (p.isHydrant && !p.hydrantTriggered) {
        triggerHydrantBurst(p, fwd, true);
      } else if (p.isExtinguisher) {
        triggerExtinguisherJet(p, fwd, true);
      } else if (p.isElectrical) {
        p.body.wakeUp();
        p.body.applyImpulse(new CANNON.Vec3(fwd.x * 260 * buttMul, 120 * buttMul, fwd.z * 260 * buttMul));
        triggerElectricalSparks(p, true);
      } else if (p.isTrashBin) {
        triggerTrashBinSpill(p, fwd, true);
      } else if (p.isBench) {
        p.body.wakeUp();
        p.body.applyImpulse(new CANNON.Vec3(fwd.x * 260 * buttMul, 130 * buttMul, fwd.z * 260 * buttMul));
        p.body.angularVelocity.set(fwd.z * 9, (Math.random() - 0.5) * 9, -fwd.x * 9);
        sfx.woodBreak();
        spawnBurst(p.body.position, 0xc48246, 8, 8, 1.0, true);
        addTrick('ВАНДАЛ!', 100, p.body.position, '#ffcf66');
      } else if (p.isCafeProp) {
        p.body.wakeUp();
        p.body.velocity.set(fwd.x * 14 * buttMul, 8.5, fwd.z * 14 * buttMul);
        p.body.angularVelocity.set(14, 10, -12);
        sfx.crate();
        spawnBurst(p.body.position, 0xfff5d6, 7, 7, 0.75);
        addTrick('РАЗГРОМ В КАФЕ!', 300, p.body.position, '#ffcf66');
      } else {
        p.body.wakeUp();
        p.body.applyImpulse(new CANNON.Vec3(fwd.x * 195 * buttMul, 115 * buttMul, fwd.z * 195 * buttMul));
        p.body.angularVelocity.set((Math.random() - 0.5) * 10 * buttMul, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10 * buttMul);
        sfx.crate();
        spawnBurst(p.body.position, p.burstColor || 0xd49b50, 6, 6, 1.0, true);
        addTrick(`Боднул: ${p.name}!`, p.points || 150, p.body.position);
      }
    }
  }

  for (const npc of npcs) {
    const toNpc = new THREE.Vector3(npc.body.position.x - origin.x, 0, npc.body.position.z - origin.z);
    const dist = toNpc.length();
    if (dist < (4.6 + buttRangeBonus) && (toNpc.normalize().dot(fwd) > 0.18 || dist < 2.1)) {
      hitCount++;
      markByPlayer(npc.body, 3.0);
      knockNpc(npc, new CANNON.Vec3(fwd.x, 0, fwd.z), 20 * buttMul, 'Мощный бод!', true);
    }
  }

  for (const v of vehicles) {
    const toCar = new THREE.Vector3(v.body.position.x - origin.x, 0, v.body.position.z - origin.z);
    const dist = toCar.length();
    if (dist < (5.6 + buttRangeBonus) && (toCar.clone().normalize().dot(fwd) > 0.16 || dist < 3.2)) {
      hitCount++;
      markByPlayer(v.body, 4.0);
      v.patrolStunTimer = 4.0;
      v.body.wakeUp();
      v.body.applyImpulse(new CANNON.Vec3(fwd.x * 620 * buttMul, 290 * buttMul, fwd.z * 620 * buttMul));
      v.body.angularVelocity.set(
        fwd.z * 3.8 * buttMul + (Math.random() - 0.5) * 2.5,
        (Math.random() - 0.5) * 4.5,
        -fwd.x * 3.8 * buttMul + (Math.random() - 0.5) * 2.5
      );
      sfx.carHit();
      if (Math.random() < 0.45) sfx.horn();
      spawnBurst(v.body.position, 0xffe44a, mutators.superHeadbutt ? 16 : 10, 9);
      addTrick(mutators.superHeadbutt ? `СУПЕР-БОД ${v.name}!` : `Боднул ${v.name}!`, mutators.superHeadbutt ? 350 : 220, v.body.position, '#ffd970');
    }
  }

  const toTr = new THREE.Vector3(tractor.body.position.x - origin.x, 0, tractor.body.position.z - origin.z);
  if (toTr.length() < (4.8 + buttRangeBonus) && toTr.normalize().dot(fwd) > 0.2) {
    markByPlayer(tractor.body, 3.0);
    tractor.body.wakeUp();
    tractor.body.applyImpulse(new CANNON.Vec3(fwd.x * 800 * buttMul, 320 * buttMul, fwd.z * 800 * buttMul));
    hitCount++;
    addTrick('Боднул трактор!', 120, tractor.body.position);
  }

  playerBody.velocity.x += fwd.x * (hitCount > 0 ? 3.5 : 6.0);
  playerBody.velocity.z += fwd.z * (hitCount > 0 ? 3.5 : 6.0);
}

// ----------------------------------------------------------------------------
// 9. ОБНОВЛЕНИЕ БАТУТОВ И ВЕТРЯНОЙ МЕЛЬНИЦЫ
// ----------------------------------------------------------------------------
let millHitCooldown = 0;

function updateWorldMechanics(dt) {
  // Крутящиеся лопасти ветряной мельницы (сбивают и подбрасывают игрока!)
  if (windmillBlades) {
    windmillBlades.rotation.z += dt * 1.45;
    if (millHitCooldown > 0) millHitCooldown -= dt;

    const targetPos = inTractor ? tractor.body.position : playerBody.position;
    const distToHub = Math.hypot(targetPos.x - windmillHubWorld.x, targetPos.z - windmillHubWorld.z);
    if (distToHub < 14 && targetPos.y > 1.2 && targetPos.y < 23 && millHitCooldown <= 0) {
      // Проверяем расстояние до креста лопастей в плоскости XY
      const lx = targetPos.x - windmillHubWorld.x;
      const ly = targetPos.y - windmillHubWorld.y;
      const lz = Math.abs(targetPos.z - windmillHubWorld.z);
      if (lz < 1.8) {
        const ang = -windmillBlades.rotation.z;
        const rx = lx * Math.cos(ang) - ly * Math.sin(ang);
        const ry = lx * Math.sin(ang) + ly * Math.cos(ang);
        const hitBlade = (Math.abs(rx) < 1.2 && Math.abs(ry) < 10.6) || (Math.abs(ry) < 1.2 && Math.abs(rx) < 10.6);
        if (hitBlade) {
          millHitCooldown = 0.9;
          sfx.boing();
          spawnBurst(targetPos, 0xffe44a, 14, 11);
          if (inTractor) {
            tractor.body.velocity.set((Math.random() - 0.5) * 18, 17, 16);
            addTrick('Мельница-катапульта!', 350, targetPos, '#ffd970');
          } else {
            if (!isRagdoll) toggleRagdoll();
            playerBody.velocity.set((Math.random() - 0.5) * 16, 22, 18);
            addTrick('Унесённый ветряком!', 350, targetPos, '#ffd970');
          }
        }
      }
    }
  }

  // Лёгкая анимация бегущей ряби (смещение текстуры нормалей на воде — 0 нагрузки на CPU!)
  if (lakeMesh && lakeMesh.userData && lakeMesh.userData.waterNormalTex) {
    const wNorm = lakeMesh.userData.waterNormalTex;
    wNorm.offset.x = (elapsedTime * 0.030) % 1;
    wNorm.offset.y = (elapsedTime * 0.020) % 1;
  }

  // Белые пенные кольца при движении по воде + веер белых капель ТОЛЬКО в момент всплеска при прыжке в воду
  updateFoamRings(dt);
  if (waterSplashCooldown > 0) waterSplashCooldown -= dt;
  if (foamRingTimer > 0) foamRingTimer -= dt;
  const p = inTractor ? tractor.body.position : playerBody.position;
  const pVel = inTractor ? tractor.body.velocity : playerBody.velocity;
  const distToLakeCenter = Math.hypot(p.x - LAKE_CENTER_X, p.z - LAKE_CENTER_Z);
  const inLakeNow = distToLakeCenter < (LAKE_RADIUS - 0.5) && (p.y - PLAYER_SPHERE_R) <= (WATER_LEVEL + 0.18);

  if (inLakeNow && !wasInLakeWater) {
    // Всплеск в момент прыжка/падения в воду (веер мелких белых капель + крупное пенное кольцо)
    const impactSpeed = Math.abs(pVel.y);
    if (impactSpeed > 1.8 || !isSwimming) {
      const fallBoost = Math.min(1.5, Math.max(0.85, impactSpeed * 0.13 + 0.65));
      sfx.splash();
      spawnWaterSplash(p, impactSpeed > 3.5 ? 20 : 14, fallBoost);
      waterSplashCooldown = 0.45;
      foamRingTimer = 0.28;
    } else {
      spawnWaterFoamRing(p.x, p.z, 0.65, 2.4, 0.95, 0.48);
    }
  } else if (inLakeNow) {
    const horizWaterSpd = Math.hypot(pVel.x, pVel.z);
    if (horizWaterSpd > 0.65 && foamRingTimer <= 0) {
      foamRingTimer = Math.max(0.20, 0.42 - horizWaterSpd * 0.028);
      spawnWaterFoamRing(p.x, p.z, 0.55, 2.45, 1.05, 0.48);
    } else if (isSwimming && foamRingTimer <= 0) {
      // Редкие тихие круги на воде, когда хряк просто покачивается на месте
      foamRingTimer = 0.85;
      spawnWaterFoamRing(p.x, p.z, 0.50, 1.75, 1.15, 0.34);
    }
  }
  wasInLakeWater = inLakeNow;

  // Активные фонтаны от сбитых пожарных гидрантов (6 секунд вертикальная струя, подбрасывающая хряка!)
  for (let i = activeGeysers.length - 1; i >= 0; i--) {
    const g = activeGeysers[i];
    g.life -= dt;
    if (g.launchCooldown > 0) g.launchCooldown -= dt;
    if (g.life <= 0) {
      scene.remove(g.mesh);
      activeGeysers.splice(i, 1);
      continue;
    }

    const fade = Math.min(1.0, g.life / 0.8);
    const pulse = 0.90 + Math.sin(elapsedTime * 22 + i) * 0.12;
    g.mesh.scale.set(pulse, fade * (0.94 + Math.cos(elapsedTime * 18) * 0.08), pulse);
    g.mat.opacity = 0.58 * fade;

    // Скрываем дальний фонтан дальше 80м для экономии GPU
    const refG = inTractor ? tractor.body.position : playerBody.position;
    const gDistSq = (g.x - refG.x) * (g.x - refG.x) + (g.z - refG.z) * (g.z - refG.z);
    g.mesh.visible = gDistSq <= 80 * 80;

    if (g.mesh.visible) {
      g.particleTimer -= dt;
      if (g.particleTimer <= 0) {
        g.particleTimer = isMobile ? 0.14 : 0.09;
        spawnBurst(new THREE.Vector3(g.x, g.y + 5.8 * fade, g.z), 0xdbf8ff, 2, 4.5, 0.55);
      }
    }

    // Подбрасываем хряка (или трактор), если зайти в струю фонтана!
    if (!inTractor) {
      const dpXZ = Math.hypot(playerBody.position.x - g.x, playerBody.position.z - g.z);
      if (dpXZ < 1.75 && playerBody.position.y >= g.y - 0.5 && playerBody.position.y < g.y + 8.2) {
        playerBody.velocity.y = Math.max(playerBody.velocity.y, 17.5);
        if (g.launchCooldown <= 0) {
          g.launchCooldown = 0.65;
          sfx.splash();
          spawnBurst(playerBody.position, 0xb8f3ff, 8, 7, 0.75);
        }
      }
    } else {
      const dtXZ = Math.hypot(tractor.body.position.x - g.x, tractor.body.position.z - g.z);
      if (dtXZ < 2.2 && tractor.body.position.y < g.y + 6.5) {
        tractor.body.velocity.y = Math.max(tractor.body.velocity.y, 11.5);
      }
    }
  }

  // Промышленные вентиляторы-аэротрубы: вращение лопастей, восходящие потоки и подъём хряка на 25–30м!
  for (let i = 0; i < windTunnelFans.length; i++) {
    const f = windTunnelFans[i];
    if (f.trickCooldown > 0) f.trickCooldown -= dt;
    f.blades.rotation.y += dt * 19.0;

    const refF = inTractor ? tractor.body.position : playerBody.position;
    const fDistSq = (f.x - refF.x) * (f.x - refF.x) + (f.z - refF.z) * (f.z - refF.z);
    const showFx = fDistSq <= 95 * 95;

    for (let r = 0; r < f.airRings.length; r++) {
      const ring = f.airRings[r];
      ring.visible = showFx;
      if (!showFx) continue;
      const phase = ((elapsedTime * 0.42 + r / f.airRings.length) % 1);
      ring.position.y = 1.2 + phase * f.liftHeight;
      const sc = 0.85 + phase * 0.55;
      ring.scale.set(sc, sc, 1);
      f.airRingMats[r].opacity = Math.sin(phase * Math.PI) * 0.42;
    }

    if (showFx) {
      f.particleTimer -= dt;
      if (f.particleTimer <= 0) {
        f.particleTimer = isMobile ? 0.18 : 0.11;
        const a = Math.random() * Math.PI * 2;
        const rad = Math.random() * (f.radius * 0.85);
        spawnBurst(new THREE.Vector3(f.x + Math.cos(a) * rad, f.y + 1.2, f.z + Math.sin(a) * rad), 0xd9f6ff, 1, 2.2, 0.52);
      }
    }

    // Восходящий поток аэротрубы поднимает хряка на 25–30м для планирования в рэгдолле!
    if (!inTractor) {
      const dpXZ = Math.hypot(playerBody.position.x - f.x, playerBody.position.z - f.z);
      const relY = playerBody.position.y - f.y;
      if (dpXZ < f.radius + 0.55 && relY >= -0.4 && relY < f.liftHeight + 2.5) {
        const heightRatio = Math.max(0, Math.min(1, relY / f.liftHeight));
        const targetUpVel = 19.5 * (1.0 - heightRatio * 0.55) + 4.5;
        playerBody.velocity.y += (targetUpVel - playerBody.velocity.y) * Math.min(1, dt * 6.5);
        // Мягко центрируем поток и даём планировать над картой
        if (isRagdoll) {
          playerBody.angularVelocity.y += dt * 4.0;
        }
        if (f.trickCooldown <= 0 && relY > 4.5) {
          f.trickCooldown = 4.5;
          sfx.boing();
          addTrick('ПОЛЁТ НАД ГНЕЗДОМ!', 300, playerBody.position, '#75e6ff');
        }
      }
    }
  }

  // Синие пружинящие батуты с чёрной рамой: каждый последовательный отскок подбрасывает выше (до 22 м!)
  for (const tr of trampolines) {
    if (tr.bounceAnim > 0) {
      tr.bounceAnim = Math.max(0, tr.bounceAnim - dt * 4.5);
      const s = 1 + Math.sin(tr.bounceAnim * Math.PI * 3) * 0.18 * tr.bounceAnim;
      tr.pad.position.y = 0.80 - Math.sin(tr.bounceAnim * Math.PI * 3) * 0.14 * tr.bounceAnim;
      tr.pad.scale.set(s, 1, s);
    } else {
      tr.pad.position.y = 0.80;
      tr.pad.scale.set(1, 1, 1);
    }

    if (!inTractor) {
      const dist = Math.hypot(playerBody.position.x - tr.x, playerBody.position.z - tr.z);
      if (dist < tr.radius && Math.abs(playerBody.position.y - (tr.yBase + 1.0)) < 1.05 && playerBody.velocity.y < 6) {
        const last = tr.cooldowns.get('player') || -10;
        if (elapsedTime - last > 0.35) {
          tr.cooldowns.set('player', elapsedTime);
          tr.bounceAnim = 1.0;

          // Нарастающий каскад отскоков: 9м -> 13.5м -> 18м -> 22м!
          if (elapsedTime - lastTrampolineBounceTime < 5.5) {
            trampolineChainCount = Math.min(4, trampolineChainCount + 1);
          } else {
            trampolineChainCount = 1;
          }
          lastTrampolineBounceTime = elapsedTime;

          const targetHeights = [9.0, 13.5, 18.0, 22.0];
          const targetH = targetHeights[trampolineChainCount - 1];
          const gravAbs = Math.max(8, Math.abs(world.gravity.y));
          const bounceVelY = Math.sqrt(2 * gravAbs * targetH);
          playerBody.velocity.y = bounceVelY;

          const mv = getMoveInputs();
          const hasInput = Math.hypot(mv.mx, mv.mz) > 0.12;
          const sinY = Math.sin(camYaw), cosY = Math.cos(camYaw);
          const dirX = hasInput ? (mv.mx * cosY + mv.mz * sinY) : 0;
          const dirZ = hasInput ? (-mv.mx * sinY + mv.mz * cosY) : 0;
          const boostHoriz = hasInput ? 11.5 : 0.8;
          playerBody.velocity.x = dirX * boostHoriz;
          playerBody.velocity.z = dirZ * boostHoriz;
          sfx.boing();
          spawnBurst(new THREE.Vector3(tr.x, tr.yBase + 0.9, tr.z), 0x4ea8ff, 10, 8);
          addTrick(`БАТУТНЫЙ АКРОБАТ! (${Math.round(targetH)}м)`, 150, playerBody.position, '#6be8ff');
        }
      }
    } else {
      const dist = Math.hypot(tractor.body.position.x - tr.x, tractor.body.position.z - tr.z);
      if (dist < tr.radius + 0.6 && Math.abs(tractor.body.position.y - (tr.yBase + 1.2)) < 1.2 && tractor.body.velocity.y < 5) {
        const last = tr.cooldowns.get('tractor') || -10;
        if (elapsedTime - last > 0.5) {
          tr.cooldowns.set('tractor', elapsedTime);
          tr.bounceAnim = 1.0;
          tractor.body.velocity.y = tr.power * 0.72;
          sfx.boing();
          addTrick('Летающий трактор!', 400, tractor.body.position, '#6be8ff');
        }
      }
    }
  }
}

// ----------------------------------------------------------------------------
// 10. КРУГЛЫЙ РАДАР (МИНИ-КАРТА 90x90 PX) И ИНДИКАТОР РАЙОНА
// ----------------------------------------------------------------------------
const radarCanvas = document.getElementById('radar-canvas');
const radarCtx = radarCanvas.getContext('2d');
const zonePill = document.getElementById('zone-pill');

const RADAR_BIOMES = [
  { name: 'Деревенская площадь', x: 0,    z: 0,    r: 22, color: '#d8c5a3' },
  { name: 'Большая ферма',       x: 0,    z: -140, r: 34, color: '#d95345' },
  { name: 'Стройплощадка',       x: 140,  z: 0,    r: 34, color: '#9ba3ad' },
  { name: 'Озеро и пляж',        x: 0,    z: 146,  r: 44, color: '#edd082' },
  { name: 'Озеро и пляж',        x: 0,    z: 156,  r: 30, color: '#32a8eb' },
  { name: 'Лес и скейт-парк',    x: -140, z: 0,    r: 34, color: '#7e8996' },
];

function updateRadarAndZone() {
  const ref = inTractor ? tractor.body.position : playerBody.position;

  // Определяем текущий биом для компактной подписи рядом с радаром
  let currentZone = 'Долина';
  for (const b of RADAR_BIOMES) {
    if (Math.hypot(ref.x - b.x, ref.z - b.z) < b.r + 12) {
      currentZone = b.name;
      break;
    }
  }
  if (zonePill.textContent !== currentZone) zonePill.textContent = currentZone;

  const size = 90;
  const cx = size / 2;
  const cy = size / 2;
  const scale = 0.22; // 1 метр = 0.22 px (видимый радиус ~200м вокруг хряка)

  radarCtx.clearRect(0, 0, size, size);
  radarCtx.fillStyle = '#4e963d';
  radarCtx.fillRect(0, 0, size, size);

  radarCtx.save();
  radarCtx.translate(cx, cy);
  // Вращаем радар по направлению камеры (camYaw = 0 -> вверх смотрит -Z)
  radarCtx.rotate(camYaw);

  // Дороги (крест 390м)
  radarCtx.fillStyle = '#6e7682';
  const rLen = 390 * scale;
  const rW = 10 * scale;
  radarCtx.fillRect(-ref.x * scale - rW / 2, -ref.z * scale - rLen / 2, rW, rLen);
  radarCtx.fillRect(-ref.x * scale - rLen / 2, -ref.z * scale - rW / 2, rLen, rW);

  // Тематические зоны (биомы)
  for (const b of RADAR_BIOMES) {
    const bx = (b.x - ref.x) * scale;
    const bz = (b.z - ref.z) * scale;
    radarCtx.fillStyle = b.color;
    radarCtx.beginPath();
    radarCtx.arc(bx, bz, b.r * scale, 0, Math.PI * 2);
    radarCtx.fill();
  }

  // Несобранные Золотые жёлуди (мерцающие точки)
  radarCtx.fillStyle = '#ffe44a';
  for (const ac of goldenAcorns) {
    if (ac.collected) continue;
    const ax = (ac.group.position.x - ref.x) * scale;
    const az = (ac.group.position.z - ref.z) * scale;
    if (ax * ax + az * az < 38 * 38) {
      radarCtx.beginPath();
      radarCtx.arc(ax, az, 2.0, 0, Math.PI * 2);
      radarCtx.fill();
    }
  }

  // Машины вдоль дорог и на площади (оранжевые метки на радаре)
  radarCtx.fillStyle = '#ff8c42';
  for (const v of vehicles) {
    const vx = (v.body.position.x - ref.x) * scale;
    const vz = (v.body.position.z - ref.z) * scale;
    if (vx * vx + vz * vz < 38 * 38) {
      radarCtx.beginPath();
      radarCtx.arc(vx, vz, 2.0, 0, Math.PI * 2);
      radarCtx.fill();
    }
  }

  // Позиция трактора (синий маркер с белой обводкой)
  if (!inTractor) {
    const tx = (tractor.body.position.x - ref.x) * scale;
    const tz = (tractor.body.position.z - ref.z) * scale;
    const d = Math.hypot(tx, tz);
    const clampD = Math.min(d, 38);
    const ang = Math.atan2(tz, tx);
    const px = Math.cos(ang) * clampD;
    const pz = Math.sin(ang) * clampD;

    radarCtx.fillStyle = '#2da0ff';
    radarCtx.strokeStyle = '#ffffff';
    radarCtx.lineWidth = 1.4;
    radarCtx.beginPath();
    radarCtx.arc(px, pz, 3.4, 0, Math.PI * 2);
    radarCtx.fill();
    radarCtx.stroke();
  }

  radarCtx.restore();

  // Стрелка самого игрока в центре радара (всегда смотрит вперёд)
  radarCtx.fillStyle = '#ff96a8';
  radarCtx.strokeStyle = '#24140d';
  radarCtx.lineWidth = 1.5;
  radarCtx.beginPath();
  radarCtx.moveTo(cx, cy - 5.5);
  radarCtx.lineTo(cx + 4.2, cy + 4.5);
  radarCtx.lineTo(cx, cy + 2.2);
  radarCtx.lineTo(cx - 4.2, cy + 4.5);
  radarCtx.closePath();
  radarCtx.fill();
  radarCtx.stroke();

  // Буква «С» (Север) на краю ободка радара
  const northAng = camYaw - Math.PI / 2;
  const nx = cx + Math.cos(northAng) * 37;
  const ny = cy + Math.sin(northAng) * 37;
  radarCtx.fillStyle = '#ffd970';
  radarCtx.font = '900 9px sans-serif';
  radarCtx.textAlign = 'center';
  radarCtx.textBaseline = 'middle';
  radarCtx.fillText('С', nx, ny);
}

let firstPerson = false;
let inTractor = false;
let nitroActive = false;
let camYaw = 0;
let camPitch = 0.28;
let playerYaw = Math.PI;
let targetYaw = Math.PI;
let elapsedTime = 0;

function lerpAngle(currentYaw, targetAngle, t) {
  const twoPi = Math.PI * 2;
  let diff = ((targetAngle - currentYaw + Math.PI) % twoPi + twoPi) % twoPi - Math.PI;
  return currentYaw + diff * Math.min(1, Math.max(0, t));
}

// ----------------------------------------------------------------------------
// 11. СТРОИМ МИР, ТРАКТОР, NPC, ПРОПСЫ И ЖЁЛУДИ
// ----------------------------------------------------------------------------
preloadHryakModel();
buildWorld();
spawnStaticWorldModels();
clearAndSpawnProps();
clearAndSpawnVehicles();
clearAndSpawnBreakables();
spawnGoldenAcorns();
const tractor = buildTractor(14, -142);
spawnNpcs();
updateTreeColliderPool();

// ----------------------------------------------------------------------------
// 12. УПРАВЛЕНИЕ, НИТРО ТРАКТОРА И СМЕНА ПОРОДЫ
// ----------------------------------------------------------------------------

const keys = {};
const joy = { x: 0, y: 0, active: false, id: null };

window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Space') { e.preventDefault(); if (!jumpHeld) triggerJump(); jumpHeld = true; }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') setNitro(true);
  if (e.code === 'KeyR') toggleRagdoll();
  if (e.code === 'KeyE' || e.code === 'KeyQ') toggleStickySnout();
  if (e.code === 'KeyF') doHeadbutt();
  if (e.code === 'KeyT') toggleTractor();
  if (e.code === 'KeyV') toggleCameraMode();
  if (e.code === 'KeyH') toggleHudVisibility();
  // Смена породы (KeyC) временно отключена до добавления новых 3D-моделей
});
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') setNitro(false);
  if (e.code === 'Space') jumpHeld = false;
});

let mouseDragging = false;
canvas.addEventListener('mousedown', (e) => {
  sfx.init();
  if (e.button === 0) {
    if (document.pointerLockElement === canvas) doHeadbutt();
    else {
      mouseDragging = true;
      doHeadbutt();
      if (!isMobile && canvas.requestPointerLock) {
        try { canvas.requestPointerLock(); } catch (_) {}
      }
    }
  } else if (e.button === 2) toggleStickySnout();
});
window.addEventListener('mouseup', () => { mouseDragging = false; });
window.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === canvas || mouseDragging) {
    camYaw -= e.movementX * 0.0038;
    camPitch = Math.max(-0.55, Math.min(1.15, camPitch + e.movementY * 0.0032));
  }
});

const joyZone = document.getElementById('joystick-zone');
const joyKnob = document.getElementById('joystick-knob');

function updateJoystick(cx0, cy0) {
  const rect = joyZone.getBoundingClientRect();
  const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
  const maxR = rect.width * 0.36;
  let dx = cx0 - cx, dy = cy0 - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
  joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  joy.x = dx / maxR; joy.y = dy / maxR;
}
joyZone.addEventListener('pointerdown', (e) => {
  e.stopPropagation(); sfx.init();
  joyZone.setPointerCapture(e.pointerId);
  joy.active = true; joy.id = e.pointerId;
  updateJoystick(e.clientX, e.clientY);
});
joyZone.addEventListener('pointermove', (e) => {
  if (!joy.active || e.pointerId !== joy.id) return;
  e.stopPropagation(); updateJoystick(e.clientX, e.clientY);
});
function endJoy(e) {
  if (e.pointerId !== joy.id) return;
  joy.active = false; joy.id = null; joy.x = 0; joy.y = 0;
  joyKnob.style.transform = 'translate(-50%, -50%)';
}
joyZone.addEventListener('pointerup', endJoy);
joyZone.addEventListener('pointercancel', endJoy);

let camTouchId = null, lastTX = 0, lastTY = 0;
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch') return;
  sfx.init();
  if (camTouchId === null) { camTouchId = e.pointerId; lastTX = e.clientX; lastTY = e.clientY; }
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'touch' || e.pointerId !== camTouchId) return;
  camYaw -= (e.clientX - lastTX) * 0.0065;
  camPitch = Math.max(-0.5, Math.min(1.12, camPitch + (e.clientY - lastTY) * 0.0052));
  lastTX = e.clientX; lastTY = e.clientY;
});
function endCamTouch(e) { if (e.pointerId === camTouchId) camTouchId = null; }
canvas.addEventListener('pointerup', endCamTouch);
canvas.addEventListener('pointercancel', endCamTouch);

const btnBreed   = document.getElementById('btn-breed');
const btnCam     = document.getElementById('btn-cam');
const btnSound   = document.getElementById('btn-sound');
const btnReset   = document.getElementById('btn-reset');
const btnButt    = document.getElementById('btn-butt');
const btnJump    = document.getElementById('btn-jump');
const tractorBtn  = document.getElementById('tractor-btn');
const btnTrNitro  = document.getElementById('btn-tr-nitro');
const btnTrHorn   = document.getElementById('btn-tr-horn');
const crosshair   = document.getElementById('crosshair');

function updateActionPadMode() {
  btnButt.style.display    = inTractor ? 'none' : 'flex';
  btnSnout.style.display   = inTractor ? 'none' : 'flex';
  btnRagdoll.style.display = inTractor ? 'none' : 'flex';
  btnTrNitro.style.display = inTractor ? 'flex' : 'none';
  btnTrHorn.style.display  = inTractor ? 'flex' : 'none';
}

function setNitro(active) {
  if (!inTractor) {
    nitroActive = false;
    btnTrNitro.classList.remove('boosting', 'pressed');
    return;
  }
  if (active && !nitroActive) {
    sfx.nitro();
    const fwd = new CANNON.Vec3(0, 0, 1);
    tractor.body.quaternion.vmult(fwd, fwd);
    tractor.body.wakeUp();
    tractor.body.velocity.x += fwd.x * 7.5;
    tractor.body.velocity.z += fwd.z * 7.5;
  }
  nitroActive = active;
  btnTrNitro.classList.toggle('boosting', active);
  btnTrNitro.classList.toggle('pressed', active);
}

btnTrNitro.addEventListener('pointerdown', (e) => {
  e.stopPropagation(); e.preventDefault(); sfx.init();
  setNitro(true);
});
['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => {
  btnTrNitro.addEventListener(ev, () => setNitro(false));
});

// Выбор породы/скинов временно отключён, пока не добавлены отдельные 3D-модели
if (btnBreed) btnBreed.style.display = 'none';
function switchPlayerBreed() {}

function toggleCameraMode() {
  firstPerson = !firstPerson;
  btnCam.innerHTML = firstPerson ? ICONS.eyeFp : ICONS.eye;
  btnCam.title = firstPerson ? 'Камера: 1-е лицо' : 'Камера: 3-е лицо';
  btnCam.classList.toggle('active', firstPerson);
  crosshair.style.display = firstPerson ? 'block' : 'none';
  fpRig.visible = firstPerson && !inTractor;
  if (!inTractor) playerPig.visible = !firstPerson;
  else tractor.driverPig.visible = !firstPerson;
}

function triggerJump() {
  if (inTractor) {
    if (elapsedTime - tractor.lastGrounded < 0.22) {
      tractor.body.velocity.y = 8.8;
      sfx.jump();
    }
    return;
  }
  if (isRagdoll) {
    if (elapsedTime - playerLastGrounded < 0.25) {
      playerBody.velocity.y = 9.8;
      playerBody.angularVelocity.x += (Math.random() - 0.5) * 14;
      playerBody.angularVelocity.z += (Math.random() - 0.5) * 14;
      playerLastGrounded = -10;
      sfx.flop();
    }
    return;
  }
  if (isSwimming) {
    isSwimming = false;
    swimJumpGrace = 0.38;
    playerBody.velocity.y = 10.6;
    playerLastGrounded = -10;
    sfx.splash();
    spawnWaterFoamRing(playerBody.position.x, playerBody.position.z, 0.70, 3.0, 1.0, 0.55);
    return;
  }
  if (elapsedTime - playerLastGrounded < 0.24) {
    playerBody.velocity.y = 11.8;
    playerLastGrounded = -10;
    sfx.jump();
    spawnBurst(new THREE.Vector3(playerBody.position.x, Math.max(getTerrainHeight(playerBody.position.x, playerBody.position.z) + 0.04, playerBody.position.y - PLAYER_SPHERE_R), playerBody.position.z), 0xeff7dc, 6, 3.2, 0.65);
  }
}

function canEnterTractor() {
  if (inTractor) return true;
  return playerBody.position.distanceTo(tractor.body.position) < 4.8;
}

function toggleTractor() {
  if (!inTractor) {
    if (!canEnterTractor()) return;
    if (isRagdoll) toggleRagdoll();
    if (grabbedObj) releaseGrabbed(false);
    inTractor = true;
    playerPig.visible = false;
    playerBody.collisionResponse = false;
    playerBody.type = CANNON.Body.KINEMATIC;
    playerBody.velocity.set(0, 0, 0);
    tractor.driverPig.visible = !firstPerson;
    fpRig.visible = false;
    updateActionPadMode();
    sfx.horn();
    spawnFloatText(tractor.body.position, 'ПОГНАЛИ!');
  } else {
    inTractor = false;
    setNitro(false);
    updateActionPadMode();
    tractor.driverPig.visible = false;
    const sideOffset = new CANNON.Vec3(2.3, 1.0, 0);
    tractor.body.quaternion.vmult(sideOffset, sideOffset);
    playerBody.type = CANNON.Body.DYNAMIC;
    playerBody.collisionResponse = true;
    const trFwd = new CANNON.Vec3(0, 0, 1);
    tractor.body.quaternion.vmult(trFwd, trFwd);
    playerYaw = Math.atan2(trFwd.x, trFwd.z);
    targetYaw = playerYaw;
    playerBody.position.copy(tractor.body.position).vadd(sideOffset, playerBody.position);
    const exitGroundY = getTerrainHeight(playerBody.position.x, playerBody.position.z);
    playerBody.position.y = Math.max(playerBody.position.y, exitGroundY + PLAYER_SPHERE_R + 0.25);
    playerBody.velocity.set(tractor.body.velocity.x * 0.35, 3.8, tractor.body.velocity.z * 0.35);
    playerPig.visible = !firstPerson;
    fpRig.visible = firstPerson;
  }
}

function resetSandbox() {
  if (grabbedObj) releaseGrabbed(false);
  if (isRagdoll) toggleRagdoll();
  clearAndSpawnProps();
  clearAndSpawnVehicles();
  clearAndSpawnBreakables();
  tractor.body.position.set(14, getGroundHeight(14, -142) + 0.68, -142);
  tractor.body.velocity.set(0, 0, 0);
  tractor.body.angularVelocity.set(0, 0, 0);
  tractor.body.quaternion.set(0, 0, 0, 1);
  spawnFloatText(playerBody.position, 'СБРОС ПЕСОЧНИЦЫ!', '#75ff88');
}

// Кнопка смены породы скрыта и отключена
btnCam.addEventListener('click', (e) => { e.stopPropagation(); toggleCameraMode(); });
btnSound.addEventListener('click', (e) => {
  e.stopPropagation(); sfx.enabled = !sfx.enabled;
  btnSound.innerHTML = sfx.enabled ? ICONS.soundOn : ICONS.soundOff;
});
btnReset.addEventListener('click', (e) => { e.stopPropagation(); resetSandbox(); });
tractorBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleTractor(); });

function bindTouchBtn(el, fn) {
  el.addEventListener('pointerdown', (e) => {
    e.stopPropagation(); e.preventDefault(); sfx.init();
    el.classList.add('pressed'); fn();
  });
  const un = () => el.classList.remove('pressed');
  el.addEventListener('pointerup', un);
  el.addEventListener('pointercancel', un);
  el.addEventListener('pointerleave', un);
}

btnJump.addEventListener('pointerdown', (e) => {
  e.stopPropagation(); e.preventDefault(); sfx.init();
  btnJump.classList.add('pressed');
  jumpHeld = true;
  triggerJump();
});
['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => {
  btnJump.addEventListener(ev, () => {
    btnJump.classList.remove('pressed');
    jumpHeld = false;
  });
});
bindTouchBtn(btnButt, doHeadbutt);
bindTouchBtn(btnSnout, toggleStickySnout);
bindTouchBtn(btnRagdoll, toggleRagdoll);
bindTouchBtn(btnTrHorn, doTractorHorn);

// Полноэкранный режим по первому касанию экрана
let fullscreenRequestedOnce = false;
function requestGameFullscreen() {
  if (fullscreenRequestedOnce || document.fullscreenElement || document.webkitFullscreenElement) return;
  fullscreenRequestedOnce = true;
  const el = document.documentElement;
  const fn = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
  if (typeof fn === 'function') {
    try {
      const res = fn.call(el);
      if (res && typeof res.catch === 'function') res.catch(() => {});
    } catch (_) {}
  }
}
window.addEventListener('touchstart', requestGameFullscreen, { once: true, passive: true });
window.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch' || isMobile) requestGameFullscreen();
}, { once: true, passive: true });

// Автоматическое скрытие плашки «Поверните телефон горизонтально», когда экран уже горизонтальный
const rotateTipEl = document.getElementById('rotate-tip');
let rotateTipDismissed = false;
function updateRotateTip() {
  if (!rotateTipEl) return;
  const isLandscape = window.innerWidth > window.innerHeight;
  if (isLandscape || rotateTipDismissed || !isMobile) {
    rotateTipEl.style.display = 'none';
  } else {
    rotateTipEl.style.display = 'flex';
  }
}
if (rotateTipEl) {
  rotateTipEl.addEventListener('click', () => {
    rotateTipDismissed = true;
    rotateTipEl.style.display = 'none';
  });
}
updateRotateTip();
window.addEventListener('resize', updateRotateTip);
window.addEventListener('orientationchange', () => setTimeout(updateRotateTip, 120));

// Кнопка-глаз для скрытия/возврата всего интерфейса (чистая запись видео для трейлера)
const btnHideHud = document.getElementById('btn-hide-hud');
let hudHidden = false;
function toggleHudVisibility() {
  hudHidden = !hudHidden;
  document.body.classList.toggle('hud-hidden', hudHidden);
  if (btnHideHud) {
    btnHideHud.classList.toggle('active', hudHidden);
    btnHideHud.setAttribute('aria-pressed', String(hudHidden));
    btnHideHud.title = hudHidden ? 'Показать интерфейс' : 'Скрыть интерфейс (съёмка)';
  }
}
if (btnHideHud) {
  btnHideHud.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleHudVisibility();
  });
}

// ----------------------------------------------------------------------------
// 13. ГЛАВНЫЙ ЦИКЛ (С ОПТИМИЗАЦИЕЙ ПРОПСОВ И ТЕНЕЙ В МИРЕ 500x500)
// ----------------------------------------------------------------------------
function getMoveInputs() {
  let mx = 0, mz = 0;
  if (keys.KeyW || keys.ArrowUp)    mz -= 1;
  if (keys.KeyS || keys.ArrowDown)  mz += 1;
  if (keys.KeyA || keys.ArrowLeft)  mx -= 1;
  if (keys.KeyD || keys.ArrowRight) mx += 1;
  if (joy.active) { mx += joy.x; mz += joy.y; }
  const len = Math.hypot(mx, mz);
  if (len > 1) { mx /= len; mz /= len; }
  return { mx, mz };
}

function updatePlayer(dt, input) {
  const { mx, mz } = input;
  const moving = Math.hypot(mx, mz) > 0.08;
  const p = playerBody.position;
  if (swimJumpGrace > 0) swimJumpGrace -= dt;

  // Измеряем реальный рост модели хряка 1 раз после загрузки hryak.glb для точного погружения по шею
  if (!pigHeightMeasured && playerPig.userData && playerPig.userData.usingGlb) {
    playerPig.updateMatrixWorld(true);
    const pigBox = new THREE.Box3().setFromObject(playerPig);
    const pigSz = new THREE.Vector3();
    pigBox.getSize(pigSz);
    if (pigSz.y > 0.6 && pigSz.y < 3.2) {
      cachedPigWorldHeight = pigSz.y;
      pigHeightMeasured = true;
    }
  }

  const carRoofY = resolveCoveredCarCollisions(playerBody, PLAYER_SPHERE_R, !isRagdoll);
  if (carRoofY !== null) playerLastGrounded = elapsedTime;
  const terrainY = getTerrainHeight(p.x, p.z);
  const groundY = carRoofY !== null ? carRoofY : terrainY;

  // Проверка режима плавания: хряк зашёл в озеро глубже, чем по живот (WATER_LEVEL - terrainY > 0.7)
  const insideLake = Math.hypot(p.x - LAKE_CENTER_X, p.z - LAKE_CENTER_Z) < (LAKE_RADIUS - 0.35);
  const waterDepth = insideLake ? (WATER_LEVEL - terrainY) : 0;
  // Не включаем плавание, если хряк стоит на пирсе/батуте высоко над водой
  const onDryPierOverLake = Math.abs(p.x) < 2.5 && p.z > 122 && p.z < 146 && p.y > WATER_LEVEL + 0.55;
  const shouldSwim = !isRagdoll && !onDryPierOverLake && swimJumpGrace <= 0 &&
    waterDepth > 0.7 && p.y <= (WATER_LEVEL + 0.42);
  isSwimming = shouldSwim;

  const minPlayerY = groundY + PLAYER_SPHERE_R;
  if (!isSwimming) {
    if (p.y < minPlayerY - 0.02) {
      p.y = minPlayerY;
      if (playerBody.velocity.y < 0) playerBody.velocity.y = 0;
      playerLastGrounded = elapsedTime;
    } else if (p.y <= minPlayerY + 0.14 && Math.abs(playerBody.velocity.y) < 3.2) {
      playerLastGrounded = elapsedTime;
    }
  } else {
    // Выталкивающая сила (плавучесть): погружаем корпус по шею, чтобы над водой торчали голова с пятаком, причёска и верх спины
    const swimBob = Math.sin(elapsedTime * 2.6) * 0.055;
    const swimSubmerge = cachedPigWorldHeight * 0.56;
    const targetBodyY = WATER_LEVEL - swimSubmerge + PLAYER_SPHERE_R + swimBob;
    const errY = targetBodyY - p.y;
    playerBody.velocity.y += (errY * 9.5 - playerBody.velocity.y * 5.2 + 24.0 * 0.92) * dt;
    playerBody.velocity.y = Math.max(-5.5, Math.min(5.5, playerBody.velocity.y));
    if (p.y < minPlayerY) p.y = minPlayerY;
    playerLastGrounded = elapsedTime;
  }

  const grounded = !isSwimming && (elapsedTime - playerLastGrounded) < 0.20;

  // Сжатие-растяжение (squash & stretch) и лёгкая пыль при приземлении на сушу
  if (!isSwimming && !playerWasGrounded && grounded && playerPrevVelY < -3.2) {
    const landStrength = Math.min(1.4, Math.abs(playerPrevVelY) / 11.5);
    if (playerPig.userData && playerPig.userData.triggerLand) {
      playerPig.userData.triggerLand(landStrength);
    }
    if (landStrength > 0.55 && !insideLake) {
      spawnBurst(new THREE.Vector3(p.x, Math.max(groundY + 0.04, p.y - PLAYER_SPHERE_R), p.z), 0xeff7dc, 5, 3.0, 0.58);
    }
  }
  playerWasGrounded = grounded || isSwimming;
  playerPrevVelY = playerBody.velocity.y;

  const sinY = Math.sin(camYaw), cosY = Math.cos(camYaw);
  const moveX = mx * cosY + mz * sinY;
  const moveZ = -mx * sinY + mz * cosY;

  if (Math.abs(camera.fov - 62) > 0.05) {
    camera.fov += (62 - camera.fov) * Math.min(1, dt * 8);
    camera.updateProjectionMatrix();
  }
  onSlideNow = slideZone && p.x > slideZone.xMin && p.x < slideZone.xMax &&
               Math.abs(p.z - slideZone.zCenter) < slideZone.halfW && p.y > 0.45 && p.y < 10.5;
  if (slideTrickCooldown > 0) slideTrickCooldown -= dt;
  if (onSlideNow) {
    playerBody.velocity.x += 12 * dt;
    if (slideTrickCooldown <= 0 && playerBody.velocity.x > 8) {
      slideTrickCooldown = 4.0;
      addTrick('Свинская горка!', 300, p, '#ffbe3b');
    }
  }

  if (!grounded && !isSwimming && p.y > Math.max(groundY, WATER_LEVEL) + 2.2) {
    airTime += dt;
    const angSpd = playerBody.angularVelocity.length();
    airSpinAccum += (isRagdoll ? angSpd : (moving ? 2.5 : 0)) * dt;
    if (airSpinAccum > 5.2) {
      airSpinAccum -= 5.2;
      addTrick('Безумное сальто!', 400, p, '#ff73e5');
    }
  } else {
    if (airTime > 1.85) {
      addTrick(`Долгий полёт (${airTime.toFixed(1)}с)`, Math.round(airTime * 110), p, '#75e6ff');
    }
    airTime = 0;
    airSpinAccum = 0;
  }

  // Мутатор 15 желудей — «Реактивный хряк»: ускорение и тяга в воздухе при удержании кнопки прыжка!
  if (mutators.jetPig && jumpHeld && !grounded && !isSwimming) {
    playerBody.velocity.y = Math.min(20.0, playerBody.velocity.y + 32.0 * dt);
    const jetFwdX = moving ? moveX : Math.sin(playerYaw);
    const jetFwdZ = moving ? moveZ : Math.cos(playerYaw);
    playerBody.velocity.x += jetFwdX * 16.0 * dt;
    playerBody.velocity.z += jetFwdZ * 16.0 * dt;
    jetSmokeTimer -= dt;
    if (jetSmokeTimer <= 0) {
      jetSmokeTimer = isMobile ? 0.08 : 0.05;
      spawnBurst(new THREE.Vector3(p.x, p.y - 0.15, p.z), 0xff621a, 2, 4.5, 0.72);
      spawnBurst(new THREE.Vector3(p.x, p.y - 0.25, p.z), 0xffe44a, 1, 3.2, 0.55);
    }
  }

  if (isRagdoll) {
    if (moving) {
      playerBody.angularVelocity.x += moveZ * dt * 16;
      playerBody.angularVelocity.z -= moveX * dt * 16;
      if (!grounded) {
        // Удобное планирование в рэгдолле после взлёта из аэротрубы!
        playerBody.velocity.x += moveX * dt * 8.5;
        playerBody.velocity.z += moveZ * dt * 8.5;
      }
    }
    playerPig.position.copy(playerBody.position);
    playerPig.quaternion.copy(playerBody.quaternion);
    playerPig.userData.update(dt, 'ragdoll');
  } else {
    const baseMoveSpeed = (grounded || isSwimming ? 13.5 : 16.5) * 0.7; // Базовая скорость хряка
    const moveSpeed = isSwimming ? baseMoveSpeed * 0.75 : baseMoveSpeed; // В воде замедляем скорость на 25%
    const accel = isSwimming ? 7.5 : (grounded ? 18 : (moving ? 14.0 : 1.0));
    if (!onSlideNow) {
      if (grounded || isSwimming || moving) {
        playerBody.velocity.x += ((moving ? moveX * moveSpeed : 0) - playerBody.velocity.x) * Math.min(1, dt * accel);
        playerBody.velocity.z += ((moving ? moveZ * moveSpeed : 0) - playerBody.velocity.z) * Math.min(1, dt * accel);
      } else {
        playerBody.velocity.x *= Math.max(0, 1 - dt * 0.9);
        playerBody.velocity.z *= Math.max(0, 1 - dt * 0.9);
      }
    } else if (moving) {
      playerBody.velocity.z += moveZ * dt * 10;
    }

    // Гасим любые паразитные вращения физического сферического коллайдера при столкновениях
    playerBody.angularVelocity.set(0, 0, 0);
    playerBody.quaternion.set(0, 0, 0, 1);

    if (firstPerson) {
      targetYaw = camYaw + Math.PI;
      playerYaw = targetYaw;
    } else {
      // Целевой угол поворота вычисляется ИСКЛЮЧИТЕЛЬНО из отклонения джойстика/клавиш управления
      if (moving) {
        targetYaw = Math.atan2(moveX, moveZ);
      }
      const turnRate = isSwimming ? (dt * 6.5) : (grounded ? (dt * 10) : (dt * 5));
      playerYaw = lerpAngle(playerYaw, targetYaw, turnRate);
    }

    playerPig.position.set(p.x, p.y + PLAYER_VISUAL_Y_OFFSET, p.z);
    if (isSwimming) {
      // Лёгкий подъём головы над водой и плавное покачивание на волнах
      const wavePitch = -0.17 + Math.sin(elapsedTime * 2.2) * 0.045;
      const waveRoll = Math.sin(elapsedTime * 3.1) * (moving ? 0.08 : 0.045);
      playerPig.rotation.order = 'YXZ';
      playerPig.rotation.set(wavePitch, playerYaw, waveRoll);
    } else {
      playerPig.rotation.order = 'XYZ';
      playerPig.rotation.set(0, playerYaw, 0);
    }

    const horizSpeed = Math.hypot(playerBody.velocity.x, playerBody.velocity.z);
    if (isSwimming) {
      // Анимация гребли лапами вместо бега (быстрее при движении, спокойнее на плаву)
      if (kickAnimTimer > 0) {
        playerPig.userData.update(dt, 'kick');
      } else {
        playerPig.userData.update(dt * (moving ? 0.95 : 0.45), 'walk');
      }
    } else {
      let anim = 'idle';
      if (kickAnimTimer > 0) anim = 'kick';
      else if (!grounded) anim = 'jump';
      else if (moving) anim = 'run';
      else anim = 'idle';
      playerPig.userData.update(dt, anim);
    }

    // Спавн лёгких частиц пыли под копытами только на суше (вне воды)
    if (grounded && !insideLake && horizSpeed > 0.1) {
      hoofDustStepTimer -= dt * (1.0 + horizSpeed * 0.14);
      if (hoofDustStepTimer <= 0) {
        hoofDustStepTimer = 0.24;
        hoofDustSide *= -1;
        const sideX = Math.cos(playerYaw) * (0.34 * PLAYER_SCALE) * hoofDustSide;
        const sideZ = -Math.sin(playerYaw) * (0.34 * PLAYER_SCALE) * hoofDustSide;
        const backX = -Math.sin(playerYaw) * (0.42 * PLAYER_SCALE);
        const backZ = -Math.cos(playerYaw) * (0.42 * PLAYER_SCALE);
        const dustX = p.x + sideX + backX;
        const dustZ = p.z + sideZ + backZ;
        spawnBurst(
          new THREE.Vector3(dustX, getTerrainHeight(dustX, dustZ) + 0.04, dustZ),
          0xd8cfb8,
          2,
          1.8,
          0.36
        );
      }
    } else {
      hoofDustStepTimer = 0.08;
    }
  }

  if (isSwimming && playerPig.userData && playerPig.userData.contactShadow) {
    playerPig.userData.contactShadow.visible = false;
  } else {
    if (playerPig.userData && playerPig.userData.contactShadow) {
      playerPig.userData.contactShadow.visible = true;
    }
    playerPig.userData.updateShadow(groundY + 0.03);
  }

  p.x = Math.max(-HALF_WORLD + 2.5, Math.min(HALF_WORLD - 2.5, p.x));
  p.z = Math.max(-HALF_WORLD + 2.5, Math.min(HALF_WORLD - 2.5, p.z));

  if (firstPerson) {
    const bob = moving ? Math.sin(elapsedTime * 15) * 0.032 : Math.sin(elapsedTime * 2.5) * 0.008;
    const kickZ = kickAnimTimer > 0 ? -0.22 : 0;
    fpSnout.position.set(0, -0.34 + bob, -0.60 + kickZ);
  }
}

function updateTractor(dt, input) {
  const b = tractor.body;
  const trGroundY = getTerrainHeight(b.position.x, b.position.z);
  // Надёжная проверка контакта колёс с рельефом, чтобы трактор уверенно заезжал на холмы
  if (b.position.y < trGroundY + 0.68) {
    b.position.y = trGroundY + 0.68;
    if (b.velocity.y < 0) b.velocity.y = 0;
    tractor.lastGrounded = elapsedTime;
  } else if (b.position.y <= trGroundY + 1.28 && Math.abs(b.velocity.y) < 3.5) {
    tractor.lastGrounded = elapsedTime;
  }
  const grounded = (elapsedTime - tractor.lastGrounded) < 0.32;

  const fwd = new CANNON.Vec3(0, 0, 1); b.quaternion.vmult(fwd, fwd);
  const right = new CANNON.Vec3(1, 0, 0); b.quaternion.vmult(right, right);
  const up = new CANNON.Vec3(0, 1, 0); b.quaternion.vmult(up, up);

  // Горизонтальная проекция направления вперёд (чтобы наклон корпуса не гасил скорость)
  const flatFwd = new THREE.Vector3(fwd.x, 0, fwd.z);
  if (flatFwd.lengthSq() > 0.0001) flatFwd.normalize();
  else flatFwd.set(0, 0, 1);
  const flatRight = new THREE.Vector3(flatFwd.z, 0, -flatFwd.x);

  const forwardSpeed = b.velocity.x * flatFwd.x + b.velocity.z * flatFwd.z;
  const lateralSpeed = b.velocity.x * flatRight.x + b.velocity.z * flatRight.z;

  // Активный стабилизатор против опрокидывания на бок (Anti-Roll), как на видео
  b.angularVelocity.x *= Math.max(0, 1 - dt * 12);
  b.angularVelocity.z *= Math.max(0, 1 - dt * 12);
  if (grounded) {
    const yawOnly = Math.atan2(flatFwd.x, flatFwd.z);
    const uprightQ = new CANNON.Quaternion().setFromEuler(0, yawOnly, 0);
    b.quaternion.slerp(uprightQ, Math.min(1, dt * 10), b.quaternion);
    b.quaternion.normalize();
  } else if (up.y < 0.45) {
    const yawOnly = Math.atan2(flatFwd.x, flatFwd.z);
    b.quaternion.slerp(new CANNON.Quaternion().setFromEuler(0, yawOnly, 0), Math.min(1, dt * 4.5), b.quaternion);
    b.quaternion.normalize();
  }

  if (inTractor) {
    b.wakeUp();
    // Полноценная тяга при диагональном отклонении джойстика + подгазовка при развороте на месте
    let throttle = 0;
    if (nitroActive) {
      throttle = 1.0;
    } else if (-input.mz > 0.10) {
      throttle = Math.min(1.0, Math.hypot(input.mx * 0.72, input.mz));
    } else if (input.mz > 0.14) {
      throttle = -Math.min(1.0, Math.hypot(input.mx * 0.72, input.mz));
    } else if (Math.abs(input.mx) > 0.25 && Math.abs(forwardSpeed) < 3.5) {
      throttle = 0.45;
    }

    const steer = -input.mx;
    tractor.steerVisual += (steer * 0.50 - tractor.steerVisual) * Math.min(1, dt * 12);

    if (grounded) {
      const maxFwd = nitroActive ? 46.0 : 32.0;
      const accelRate = nitroActive ? 54.0 : 38.0;
      if (Math.abs(throttle) > 0.04) {
        const desired = Math.max(-15, Math.min(maxFwd, forwardSpeed + throttle * (throttle > 0 ? accelRate : 28) * dt));
        const dv = desired - forwardSpeed;
        b.velocity.x += flatFwd.x * dv;
        b.velocity.z += flatFwd.z * dv;
      } else {
        b.velocity.x *= Math.max(0, 1 - dt * 1.8);
        b.velocity.z *= Math.max(0, 1 - dt * 1.8);
      }

      // Уверенное сцепление колёс без бокового заноса
      const grip = Math.min(1, dt * 11.5);
      b.velocity.x -= flatRight.x * lateralSpeed * grip;
      b.velocity.z -= flatRight.z * lateralSpeed * grip;

      const sFactor = forwardSpeed < -0.8 ? -1 : 1;
      const turnAuthority = Math.min(1, Math.abs(forwardSpeed) / 4.0 + 0.45);
      b.angularVelocity.y = steer * 2.75 * sFactor * turnAuthority;
    } else {
      b.angularVelocity.y += steer * dt * 1.6;
    }

    playerBody.position.copy(b.position);
    tractor.driverPig.userData.update(dt, Math.abs(forwardSpeed) > 1 ? 'run' : 'idle');

    tractor.smokeTimer -= dt;
    if (tractor.smokeTimer <= 0) {
      tractor.smokeTimer = nitroActive ? 0.03 : (Math.abs(forwardSpeed) > 3 ? 0.08 : 0.24);
      const exW = new THREE.Vector3();
      tractor.exhaust.getWorldPosition(exW); exW.y += 0.62;
      if (nitroActive) {
        spawnBurst(exW, 0xff5500, 1, 5.2, 1.35);
        spawnBurst(exW, 0xffd438, 1, 4.2, 1.05);
        spawnBurst(exW, 0xdce2e8, 1, 3.0, 1.15);
      } else {
        spawnBurst(exW, 0xdce2e8, 1, 2.0, 0.9);
      }
    }
  } else if (grounded) {
    b.velocity.x *= Math.max(0, 1 - dt * 2.4);
    b.velocity.z *= Math.max(0, 1 - dt * 2.4);
    tractor.steerVisual *= Math.max(0, 1 - dt * 6);
  }

  const spin = forwardSpeed * dt * 1.4;
  for (const rw of tractor.rearWheels) rw.rotation.x += spin * 0.72;
  for (const fw of tractor.frontWheels) fw.rotation.x += spin * 1.1;
  for (const fp of tractor.frontSteerPivots) fp.rotation.y = tractor.steerVisual;
  tractor.wheelPivot.rotation.y = tractor.steerVisual * 2.2;
  tractor.visual.position.copy(b.position);
  tractor.visual.quaternion.copy(b.quaternion);
}

const startDist = CAM_DIST_NORMAL;
const smoothCamPos = new THREE.Vector3(
  playerBody.position.x + Math.sin(camYaw) * Math.cos(camPitch) * startDist,
  playerBody.position.y + CAM_HEIGHT_OFFSET + Math.sin(camPitch) * startDist,
  playerBody.position.z + Math.cos(camYaw) * Math.cos(camPitch) * startDist
);
const smoothLookAt = new THREE.Vector3(
  playerBody.position.x,
  playerBody.position.y + CAM_LOOK_Y_OFFSET,
  playerBody.position.z
);
playerPig.position.set(playerBody.position.x, playerBody.position.y + PLAYER_VISUAL_Y_OFFSET, playerBody.position.z);
playerPig.rotation.set(0, playerYaw, 0);
camera.position.copy(smoothCamPos);
camera.lookAt(smoothLookAt);

function updateCamera(dt) {
  const ref = inTractor ? tractor.visual.position : playerBody.position;
  // Двигаем солнце за игроком по карте 500x500, чтобы тени (shD = 42) оставались чёткими вокруг хряка
  sun.position.set(ref.x + sunDir.x * 85, ref.y + sunDir.y * 85, ref.z + sunDir.z * 85);
  sun.target.position.set(ref.x, ref.y, ref.z);

  if (inTractor) {
    const tPos = tractor.visual.position;
    const tQuat = tractor.visual.quaternion;
    if (firstPerson) {
      const eye = new THREE.Vector3(0, 1.55, -0.42).applyQuaternion(tQuat);
      const look = new THREE.Vector3(0, 1.42, 4.5).applyQuaternion(tQuat);
      camera.position.copy(tPos).add(eye);
      camera.lookAt(tPos.x + look.x, tPos.y + look.y, tPos.z + look.z);
      if (skyDome.visible) skyDome.position.copy(camera.position);
      return;
    }
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(tQuat);
    if (tractor.body.velocity.length() > 2.5 && camTouchId === null && !mouseDragging && document.pointerLockElement !== canvas) {
      const ty = Math.atan2(-fwd.x, -fwd.z);
      let diff = ty - camYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      camYaw += diff * Math.min(1, dt * 2.4);
    }
    const targetFov = nitroActive ? 68 : 62;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 8);
      camera.updateProjectionMatrix();
    }
    const dist = nitroActive ? 11.2 : 10.2;
    const trCamX = tPos.x + Math.sin(camYaw) * Math.cos(camPitch) * dist;
    const trCamZ = tPos.z + Math.cos(camYaw) * Math.cos(camPitch) * dist;
    const trCamMinY = Math.max(getTerrainHeight(trCamX, trCamZ), WATER_LEVEL) + 0.85;
    smoothCamPos.lerp(new THREE.Vector3(
      trCamX,
      Math.max(trCamMinY, tPos.y + 2.4 + Math.sin(camPitch) * dist),
      trCamZ
    ), Math.min(1, dt * 10));
    smoothLookAt.lerp(new THREE.Vector3(tPos.x, tPos.y + 1.35, tPos.z), Math.min(1, dt * 12));
    camera.position.copy(smoothCamPos);
    camera.lookAt(smoothLookAt);
    if (skyDome.visible) skyDome.position.copy(camera.position);
    return;
  }

  const p = playerBody.position;
  if (firstPerson) {
    camera.position.set(p.x, isSwimming ? Math.max(WATER_LEVEL + 0.45, p.y + 0.46) : (p.y + 0.32 * 1.45), p.z);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = camYaw;
    camera.rotation.x = -camPitch;
    camera.rotation.z = isRagdoll ? Math.sin(elapsedTime * 8) * 0.25 : 0;
  } else {
    const dist = isRagdoll ? CAM_DIST_RAGDOLL : CAM_DIST_NORMAL;
    const pCamX = p.x + Math.sin(camYaw) * Math.cos(camPitch) * dist;
    const pCamZ = p.z + Math.cos(camYaw) * Math.cos(camPitch) * dist;
    const pCamMinY = Math.max(getTerrainHeight(pCamX, pCamZ), WATER_LEVEL) + 0.55;
    smoothCamPos.lerp(new THREE.Vector3(
      pCamX,
      Math.max(pCamMinY, p.y + CAM_HEIGHT_OFFSET + Math.sin(camPitch) * dist),
      pCamZ
    ), Math.min(1, dt * 11));
    smoothLookAt.lerp(new THREE.Vector3(p.x, p.y + CAM_LOOK_Y_OFFSET, p.z), Math.min(1, dt * 14));
    camera.position.copy(smoothCamPos);
    camera.lookAt(smoothLookAt);
  }
  if (skyDome.visible) skyDome.position.copy(camera.position);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(isMobile ? Math.min(window.devicePixelRatio || 1, 0.95) : Math.min(window.devicePixelRatio || 1, 1.25));
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
let poolUpdateTimer = 0;
let radarUpdateTimer = 0;

function syncGroundedFromContacts() {
  for (let i = 0; i < world.contacts.length; i++) {
    const c = world.contacts[i];
    if (c.bi === playerBody || c.bj === playerBody) {
      const ny = (c.bi === playerBody) ? -c.ni.y : c.ni.y;
      if (ny > 0.35) playerLastGrounded = elapsedTime;
    }
    if (c.bi === tractor.body || c.bj === tractor.body) {
      const ny = (c.bi === tractor.body) ? -c.ni.y : c.ni.y;
      if (ny > 0.35) tractor.lastGrounded = elapsedTime;
    }
  }
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsedTime += dt;
  if (kickAnimTimer > 0) kickAnimTimer -= dt;
  if (actionCooldown > 0) actionCooldown -= dt;

  // Обновляем пул физических коллайдеров деревьев (радиус 30м) 5 раз в секунду
  poolUpdateTimer -= dt;
  if (poolUpdateTimer <= 0) {
    poolUpdateTimer = 0.2;
    updateTreeColliderPool();
  }

  const input = getMoveInputs();

  if (!inTractor) updatePlayer(dt, input);
  else playerPig.userData.updateShadow(getTerrainHeight(playerBody.position.x, playerBody.position.z) + 0.03);

  updateTractor(dt, input);
  updateNpcs(dt);
  updateWorldMechanics(dt);
  updateStickySnout(dt);
  updateGoldenAcorns(dt);
  updateCombo(dt);

  world.step(1 / 60, dt, isMobile ? 2 : 3);
  if (!inTractor) {
    const postCarRoofY = resolveCoveredCarCollisions(playerBody, PLAYER_SPHERE_R, !isRagdoll);
    if (postCarRoofY !== null) playerLastGrounded = elapsedTime;
    if (isRagdoll) {
      playerPig.position.copy(playerBody.position);
    } else {
      playerPig.position.set(playerBody.position.x, playerBody.position.y + PLAYER_VISUAL_Y_OFFSET, playerBody.position.z);
    }
  }
  syncGroundedFromContacts();

  // Динамические пропсы (гидранты, огнетушители, ящики, знаки, тележки): Distance Culling > 80м + реактивные огнетушители!
  const refPos = inTractor ? tractor.body.position : playerBody.position;
  const CULL_DIST_SQ = 80 * 80;
  const SLEEP_DIST_SQ = 75 * 75;
  for (const p of dynamicProps) {
    if (!p.body || p.exploded) continue;
    if (p.hitCooldown > 0) p.hitCooldown -= dt;
    if (p.sparkCooldown > 0) p.sparkCooldown -= dt;

    // Реактивная тяга сбитого огнетушителя (4 секунды полёта с белым шлейфом пены!)
    if (p.isExtinguisher && p.jetTimer > 0) {
      p.jetTimer -= dt;
      p.body.wakeUp();
      const jetAxis = new CANNON.Vec3(0, 1, 0);
      p.body.quaternion.vmult(jetAxis, jetAxis);
      const thrust = 115 * dt;
      p.body.velocity.x += jetAxis.x * thrust + Math.sin(elapsedTime * 17 + p.body.id) * 14 * dt;
      p.body.velocity.y += Math.max(0.18, jetAxis.y * 0.65) * thrust;
      p.body.velocity.z += jetAxis.z * thrust + Math.cos(elapsedTime * 19 + p.body.id) * 14 * dt;
      const spd = p.body.velocity.length();
      if (spd > 26) {
        const s = 26 / spd;
        p.body.velocity.scale(s, p.body.velocity);
      }
      p.body.angularVelocity.x += Math.sin(elapsedTime * 14 + p.body.id) * 10 * dt;
      p.body.angularVelocity.z += Math.cos(elapsedTime * 16 + p.body.id) * 10 * dt;

      p.foamTimer -= dt;
      if (p.foamTimer <= 0) {
        p.foamTimer = isMobile ? 0.08 : 0.05;
        spawnBurst(p.body.position, 0xf5f9ff, 2, 3.2, 0.72);
      }
    }

    const dx = p.body.position.x - refPos.x;
    const dz = p.body.position.z - refPos.z;
    const distSq = dx * dx + dz * dz;
    const shouldShow = (p === grabbedObj) || (distSq <= CULL_DIST_SQ);
    if (p.mesh.visible !== shouldShow) p.mesh.visible = shouldShow;
    if (distSq > SLEEP_DIST_SQ && p !== grabbedObj && !(p.isExtinguisher && p.jetTimer > 0)) {
      if (p.body.sleepState !== CANNON.Body.SLEEPING) p.body.sleep();
      continue;
    }
    const pgY = getTerrainHeight(p.body.position.x, p.body.position.z) + (p.halfY || 0.24);
    if (p.body.position.y < pgY - 0.04) {
      p.body.position.y = pgY;
      if (p.body.velocity.y < 0) p.body.velocity.y *= -0.20;
    }
    p.mesh.position.copy(p.body.position);
    p.mesh.quaternion.copy(p.body.quaternion);
  }

  // Разрушаемые объекты (заборы, скамейки, фонари, почтовые ящики): Distance Culling (> 85м скрываем группу)
  for (let i = 0; i < breakables.length; i++) {
    const brk = breakables[i];
    if (brk.broken) continue;
    const dx = brk.pos.x - refPos.x;
    const dz = brk.pos.z - refPos.z;
    const shouldShow = (dx * dx + dz * dz) <= CULL_DIST_SQ;
    if (brk.group.visible !== shouldShow) brk.group.visible = shouldShow;
  }

  // Интерактивные и проезжающие патрульные машины: езда по дорогам, синхронизация физики и авто-сон дальше 95м
  for (const v of vehicles) {
    if (v.hitCooldown > 0) v.hitCooldown -= dt;
    if (v.pushCooldown > 0) v.pushCooldown -= dt;
    if (v.patrolStunTimer > 0) v.patrolStunTimer -= dt;
    const dist = Math.hypot(v.body.position.x - refPos.x, v.body.position.z - refPos.z);

    if (v.isPatrolCar && v.patrol && v.patrolStunTimer <= 0) {
      const pt = v.patrol;
      v.body.wakeUp();
      const targetSpd = pt.speed;
      if (pt.axis === 'z') {
        if (v.body.position.z > pt.max) pt.dir = -1;
        else if (v.body.position.z < pt.min) pt.dir = 1;
        const laneErrX = pt.lane - v.body.position.x;
        v.body.velocity.x += (laneErrX * 2.5 - v.body.velocity.x) * Math.min(1, dt * 6);
        v.body.velocity.z += (pt.dir * targetSpd - v.body.velocity.z) * Math.min(1, dt * 4.5);
        const yawTarget = pt.dir > 0 ? 0 : Math.PI;
        v.body.quaternion.slerp(new CANNON.Quaternion().setFromEuler(0, yawTarget, 0), Math.min(1, dt * 7), v.body.quaternion);
      } else {
        if (v.body.position.x > pt.max) pt.dir = -1;
        else if (v.body.position.x < pt.min) pt.dir = 1;
        const laneErrZ = pt.lane - v.body.position.z;
        v.body.velocity.z += (laneErrZ * 2.5 - v.body.velocity.z) * Math.min(1, dt * 6);
        v.body.velocity.x += (pt.dir * targetSpd - v.body.velocity.x) * Math.min(1, dt * 4.5);
        const yawTarget = pt.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        v.body.quaternion.slerp(new CANNON.Quaternion().setFromEuler(0, yawTarget, 0), Math.min(1, dt * 7), v.body.quaternion);
      }
      v.body.angularVelocity.scale(0.82, v.body.angularVelocity);
    } else if (dist > 85 && v !== grabbedObj) {
      if (v.body.sleepState !== CANNON.Body.SLEEPING) v.body.sleep();
      continue;
    }

    if (v.body.sleepState !== CANNON.Body.SLEEPING) {
      const vgY = getGroundHeight(v.body.position.x, v.body.position.z) + (v.wheelOffset || v.halfY || 0.5);
      if (v.body.position.y < vgY - 0.08) {
        v.body.position.y = vgY;
        if (v.body.velocity.y < 0) v.body.velocity.y = 0;
      }
    }
    v.mesh.position.copy(v.body.position);
    v.mesh.quaternion.copy(v.body.quaternion);
  }

  for (let i = debrisList.length - 1; i >= 0; i--) {
    const d = debrisList[i];
    d.life -= dt;
    d.mesh.position.copy(d.body.position);
    d.mesh.quaternion.copy(d.body.quaternion);
    if (d.life < 1.2) d.mesh.scale.setScalar(Math.max(0.01, d.life / 1.2));
    if (d.life <= 0) { scene.remove(d.mesh); world.removeBody(d.body); debrisList.splice(i, 1); }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.life -= dt;
    if (pt.isWaterDrop) {
      // Капли воды разлетаются дугой и падают обратно в озеро
      pt.vy -= 21 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      const sc = Math.max(0.01, (pt.life / pt.maxLife) * pt.baseScale);
      pt.mesh.scale.set(sc * 0.85, sc * 1.15, sc * 0.85);
      if (pt.life <= 0 || (pt.vy < 0 && pt.mesh.position.y <= WATER_LEVEL)) {
        scene.remove(pt.mesh);
        particles.splice(i, 1);
      }
      continue;
    }
    pt.vy -= 18 * dt;
    pt.mesh.position.x += pt.vx * dt;
    pt.mesh.position.y = Math.max(getTerrainHeight(pt.mesh.position.x, pt.mesh.position.z) + 0.12, pt.mesh.position.y + pt.vy * dt);
    pt.mesh.position.z += pt.vz * dt;
    pt.mesh.rotation.x += dt * 5;
    pt.mesh.rotation.y += dt * 4;
    pt.mesh.scale.setScalar(Math.max(0.01, (pt.life / pt.maxLife) * pt.baseScale));
    if (pt.life <= 0) { scene.remove(pt.mesh); particles.splice(i, 1); }
  }

  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const sw = shockwaves[i];
    sw.life -= dt;
    const prog = 1 - sw.life / sw.maxLife;
    sw.mesh.scale.setScalar(1 + prog * 6.5);
    sw.mesh.material.opacity = Math.max(0, (1 - prog) * 0.78);
    if (sw.life <= 0) { scene.remove(sw.mesh); shockwaves.splice(i, 1); }
  }

  const nearTr = canEnterTractor();
  if (nearTr) {
    tractorBtn.style.display = 'inline-flex';
    tractorBtn.innerHTML = inTractor
      ? `${ICONS.exit}<span>${isMobile ? 'ВЫЙТИ' : 'ВЫЙТИ [T]'}</span>`
      : `${ICONS.tractor}<span>${isMobile ? 'СЕСТЬ В ТРАКТОР' : 'СЕСТЬ В ТРАКТОР [T]'}</span>`;
  } else {
    tractorBtn.style.display = 'none';
  }

  if (skyMat && skyMat.uniforms && skyMat.uniforms.uTime) {
    skyMat.uniforms.uTime.value = elapsedTime;
  }
  updateCamera(dt);
  radarUpdateTimer -= dt;
  if (radarUpdateTimer <= 0) {
    radarUpdateTimer = isMobile ? 0.06 : 0.03;
    updateRadarAndZone();
  }
  renderer.render(scene, camera);
}

checkLocalGlbProtocolHint();
animate();
