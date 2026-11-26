// 예시 (캐러셀 레이아웃 수정 PR, 2026-11-26) — 선택자는 예시 마크업([data-block="carousel"] .carousel__viewport .swiper-slide) 기준. URL·fixture·화면 폭은 환경 변수로 바꿔 쓴다
// PR 본문용 증상 캡처: 타겟 커밋(전) / PR 커밋(후) 같은 장면
// 격리 Chromium, 로컬 개발 서버, 페이지 응답은 저장 fixture를 COUNT개로 자름. 로그·광고·비GET·외부 이동 차단
// MODE=drag     : 블럭 안에서 화면 끝까지 끈 채(손을 떼기 전) 캡처 — 정지 상태라 그대로 찍힘
// MODE=autoplay : K번째 자동 롤링 전환의 transform 애니메이션을 멈추고 currentTime을 T(ms)로 맞춰 캡처
//                 멈춘 동안 setTimeout 콜백(전환 완료 대비 타이머·자동 롤링)을 미뤄 화면이 바뀌지 않게 한다
//                 T 미지정 시 0~300ms를 10ms 간격으로 훑어 빈칸이 가장 큰 T를 고른다
// 빨간 점선 상자 = 카드가 덮지 못한 가장 큰 구간 (측정 스크립트가 덧그림)
// 사용: BASE_URL=http://localhost:3000 FIXTURE=./fixture.json COUNT=2 WIDTH=1366 MODE=drag LABEL=before bun gap-shots.mjs <outDir>
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const PAGE_PATH = process.env.PAGE_PATH || '/';
const LOCAL_HOST = new URL(BASE_URL).host;
const FIXTURE_PATH = process.env.FIXTURE_PATH || '/api/page'; // 응답을 fixture로 고정할 API 경로

const OUT = process.argv[2];
mkdirSync(OUT, { recursive: true });
const COUNT = Number(process.env.COUNT || 2);
const WIDTH = Number(process.env.WIDTH || 1366);
const MODE = process.env.MODE || 'drag';
const LABEL = process.env.LABEL || 'shot';
const K = Number(process.env.K || 1);
const FIXED_T = process.env.T ? Number(process.env.T) : null;
const BLOCK_RE = /(log|beacon|dmp|idsync|braze|track|trc|collect|analytics|google|doubleclick|facebook|kakao|criteo|appsflyer|sentry|naver|adserver|imp\b)/i;
const fixture = JSON.parse(readFileSync(process.env.FIXTURE, 'utf8'));
// 앱 응답 구조에 맞게 캐러셀 항목 배열을 COUNT개로 자른다
fixture.items = fixture.items.slice(0, COUNT);
const body = JSON.stringify(fixture);

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: WIDTH, height: 900 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
await context.route('**/*', (route) => {
  const req = route.request();
  const url = new URL(req.url());
  const isLocal = url.host === LOCAL_HOST;
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method())) return route.abort();
  if (!isLocal && (BLOCK_RE.test(url.host) || BLOCK_RE.test(url.pathname))) return route.abort();
  if (!isLocal && req.isNavigationRequest()) return route.abort();
  if (isLocal && url.pathname === FIXTURE_PATH) {
    return route.fulfill({ status: 200, contentType: 'application/json;charset=UTF-8', body });
  }
  return route.continue();
});
await context.addInitScript(() => {
  Math.random = () => 0;
  const nativeSetTimeout = window.setTimeout.bind(window);
  window.__deferred = [];
  window.setTimeout = (fn, ms, ...args) =>
    nativeSetTimeout(() => {
      if (typeof fn !== 'function') return;
      if (window.__frozen) window.__deferred.push(() => fn(...args));
      else fn(...args);
    }, ms);
});
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
for (let i = 0; i < 60; i++) {
  try {
    await page.goto(`${BASE_URL}${PAGE_PATH}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForSelector('[data-block="carousel"] .swiper-slide img', { timeout: 120000 });
    break;
  } catch {
    await new Promise((r) => setTimeout(r, 5000));
  }
}
await page.waitForTimeout(1500);
await page.evaluate(() => document.querySelectorAll('.dim').forEach((d) => (d.style.display = 'none')));
await page.evaluate(() => {
  const c = document.querySelector('[data-block="carousel"] .carousel__viewport');
  // 보이는 영역(배너 2개 이하는 왼쪽 16 clip-path 제외)에서 카드가 덮지 못한 가장 큰 구간
  window.__gap = () => {
    const few = !!document.querySelector('[data-block="carousel"] .carousel--few');
    const cr = c.getBoundingClientRect();
    const left = cr.left + (few ? 16 : 0);
    const rects = [...c.querySelectorAll('.swiper-slide')]
      .map((s) => s.getBoundingClientRect())
      .filter((r) => r.right > left && r.left < cr.right)
      .sort((a, b) => a.left - b.left);
    let x = left;
    let gap = 0;
    let at = null;
    for (const r of rects) {
      if (r.left - x > gap) {
        gap = r.left - x;
        at = [x, r.left];
      }
      x = Math.max(x, r.right);
    }
    if (cr.right - x > gap) {
      gap = cr.right - x;
      at = [x, cr.right];
    }
    return { gap: Math.round(gap), at, top: cr.top, height: cr.height };
  };
  window.__mark = (g) => {
    document.querySelectorAll('.__gapmark').forEach((n) => n.remove());
    if (g.gap > 8 && g.at) {
      const box = document.createElement('div');
      box.className = '__gapmark';
      Object.assign(box.style, { position: 'fixed', left: `${g.at[0]}px`, top: `${g.top}px`, width: `${g.at[1] - g.at[0]}px`, height: `${g.height}px`, border: '4px dashed #ff0038', boxSizing: 'border-box', zIndex: 99999, pointerEvents: 'none' });
      const tag = document.createElement('div');
      tag.textContent = `빈칸 ${g.gap}px`;
      Object.assign(tag.style, { position: 'absolute', left: '8px', top: '8px', padding: '4px 10px', background: '#ff0038', color: '#fff', font: 'bold 20px sans-serif', borderRadius: '4px' });
      box.appendChild(tag);
      document.body.appendChild(box);
    }
  };
});
const meta = await page.evaluate(() => ({
  slides: document.querySelectorAll('[data-block="carousel"] .swiper-slide').length,
  duplicates: document.querySelectorAll('[data-block="carousel"] .swiper-slide-duplicate').length,
}));
const clip = await page.evaluate(() => {
  const r = document.querySelector('[data-block="carousel"]').getBoundingClientRect();
  return { x: 0, y: Math.max(0, Math.round(r.top) - 8), width: window.innerWidth, height: Math.round(r.height) + 16 };
});
const file = `${OUT}/${LABEL}-${MODE}-n${COUNT}-w${WIDTH}.png`;
let result;

if (MODE === 'drag') {
  const box = await page.evaluate(() => {
    const r = document.querySelector('[data-block="carousel"] .carousel__viewport').getBoundingClientRect();
    return { left: Math.round(r.left), y: Math.round(r.top + r.height / 2) };
  });
  const touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: box.y, id: 1 }] });
  const from = box.left + 4;
  const to = WIDTH - 4;
  await touch('touchStart', from);
  for (let i = 1; i <= 12; i += 1) await touch('touchMove', from + ((to - from) * i) / 12);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const g = await page.evaluate(() => window.__gap());
  await page.evaluate((x) => window.__mark(x), g);
  await page.screenshot({ path: file, clip });
  await touch('touchEnd', to);
  result = { gap: g.gap, dragFrom: from, dragTo: to };
} else {
  // K번째(0부터) 자동 롤링 전환이 시작되는 프레임에서 모든 애니메이션을 멈춘다
  await page.evaluate((k) => {
    const wrapper = document.querySelector('[data-block="carousel"] .swiper-wrapper');
    let seen = 0;
    let running = false;
    const tick = () => {
      const anims = wrapper.getAnimations();
      if (anims.length && !running) {
        running = true;
        if (seen === k) {
          window.__frozen = true;
          document.getAnimations().forEach((a) => a.pause());
          window.__frozenAt = performance.now();
          return;
        }
        seen += 1;
      } else if (!anims.length) running = false;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, K);
  await page.waitForFunction(() => window.__frozenAt !== undefined, null, { timeout: 60000 });
  const setT = (t) =>
    page.evaluate(async (ms) => {
      document.getAnimations().forEach((a) => (a.currentTime = ms));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const wrapper = document.querySelector('[data-block="carousel"] .swiper-wrapper');
      return { ...window.__gap(), transform: getComputedStyle(wrapper).transform, duration: wrapper.getAnimations()[0]?.effect?.getTiming().duration };
    }, t);
  const sweep = [];
  let chosen = FIXED_T;
  if (chosen === null) {
    let best = { gap: -1, t: 0 };
    // 끝(300ms)까지 가면 전환이 끝나 애니메이션이 사라지므로 끝 직전까지만 훑는다
    for (let t = 0; t < 300; t += 10) {
      const g = await setT(t);
      sweep.push([t, g.gap]);
      if (g.gap > best.gap) best = { gap: g.gap, t };
    }
    chosen = best.t;
  }
  const g = await setT(chosen);
  if (!g.duration) throw new Error('멈춘 전환 애니메이션이 사라짐 — 캡처 중단');
  await page.evaluate((x) => window.__mark(x), g);
  await page.screenshot({ path: file, clip });
  result = { K, T: chosen, gap: g.gap, duration: g.duration, transform: g.transform, sweep: sweep.map(([t, gap]) => `${t}:${gap}`).join(' ') };
}
console.log(JSON.stringify({ label: LABEL, mode: MODE, count: COUNT, width: WIDTH, ...meta, ...result, file }));
await browser.close();
