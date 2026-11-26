// 예시 (노출 로그 기준 변경 PR, 2026-11-26) — 선택자는 예시 마크업 기준. URL·fixture·로그 SDK 위치·전송 모듈 전역 이름은 환경 변수와 상수로 바꿔 쓴다
// PR 본문용 노출 판정 캡처: 수정 전(타겟 커밋) / 수정 후(PR 커밋) 같은 장면
// 격리 Chromium, 로컬 개발 서버, 페이지 응답은 저장 fixture. 로그·광고·비GET·외부 이동 차단
// 로그 SDK의 전송 모듈 자리에 기록용 가짜 객체를 넣는다: setter는 아무 일도 하지 않고,
// 노출 로그(action_id impression.*)가 수집될 때 그 본문을 기록한다. 실제 전송 스크립트는 차단 규칙으로 막혀 밖으로 나가는 요청은 없다.
// MODE=static : 진입 후 1.5초 동안 보낸 노출
// MODE=swipe  : 진입 1.5초 뒤 빠르게 5번 넘기고(90ms 간격) 1.5초 기다리는 동안 보낸 노출
// 사용: BASE_URL=http://localhost:3000 FIXTURE=./fixture.json WIDTH=390 MODE=static LABEL=before bun impression-shots.mjs <outDir>
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const PAGE_PATH = process.env.PAGE_PATH || '/';
const LOCAL_HOST = new URL(BASE_URL).host;
const FIXTURE_PATH = process.env.FIXTURE_PATH || '/api/page'; // 응답을 fixture로 고정할 API 경로

const OUT = process.argv[2];
mkdirSync(OUT, { recursive: true });
const WIDTH = Number(process.env.WIDTH || 390);
const MODE = process.env.MODE || 'static';
const LABEL = process.env.LABEL || 'shot';
const BLOCK_RE = /(log|beacon|dmp|idsync|braze|track|trc|collect|analytics|google|doubleclick|facebook|kakao|criteo|appsflyer|sentry|naver|adserver|imp\b)/i;
const body = readFileSync(process.env.FIXTURE, 'utf8');
// 앱이 운영 CDN에서 받는 로그 SDK(LOG_SDK_URL)를 운영 요청 대신 레포 빌드 결과(LOG_SDK_BUNDLE)로 응답한다
const LOG_SDK_URL = new URL(process.env.LOG_SDK_URL || 'https://cdn.example.com/log-sdk/v1/log-sdk.js');
const LOG_SDK_BUNDLE = readFileSync(process.env.LOG_SDK_BUNDLE || './packages/log-sdk/dist/bundle.min.js', 'utf8');
const TRANSPORT_URL = new URL(process.env.LOG_TRANSPORT_URL || 'https://cdn.example.com/log-transport/'); // 전송 모듈 스크립트 위치
const TRANSPORT_GLOBAL = 'LogTransport'; // SDK가 new 로 만드는 전송 모듈 전역 이름
const QUEUE_GLOBAL = 'LOG_QUEUE'; // SDK 스니펫이 쓰는 수집 큐 전역 이름
const IMPRESSION_ACTION = 'impression.carousel.banner'; // 캐러셀 노출 로그 action id
const served = { logSdk: 0, transport: 0 };

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: WIDTH, height: 900 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const external = new Set();
await context.route('**/*', (route) => {
  const req = route.request();
  const url = new URL(req.url());
  const isLocal = url.host === LOCAL_HOST;
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method())) return route.abort();
  if (url.host === LOG_SDK_URL.host && url.pathname === LOG_SDK_URL.pathname) {
    served.logSdk += 1;
    return route.fulfill({ status: 200, contentType: 'application/javascript; charset=utf-8', body: LOG_SDK_BUNDLE });
  }
  // 전송 모듈은 initScript의 기록용 가짜 객체를 쓰므로 빈 스크립트로 응답
  if (url.host === TRANSPORT_URL.host && url.pathname.startsWith(TRANSPORT_URL.pathname)) {
    served.transport += 1;
    return route.fulfill({ status: 200, contentType: 'application/javascript; charset=utf-8', body: '' });
  }
  if (!isLocal && (BLOCK_RE.test(url.host) || BLOCK_RE.test(url.pathname))) return route.abort();
  if (!isLocal && req.isNavigationRequest()) return route.abort();
  if (isLocal && url.pathname === FIXTURE_PATH) {
    return route.fulfill({ status: 200, contentType: 'application/json;charset=UTF-8', body });
  }
  if (!isLocal) external.add(url.host);
  return route.continue();
});
await context.addInitScript(({ TRANSPORT_GLOBAL, QUEUE_GLOBAL }) => {
  Math.random = () => 0;
  window.__impLog = [];
  function RecordingTransport() {
    const st = { action_id: 'page_show', body: {} };
    return new Proxy(
      {},
      {
        get(_, key) {
          if (key === 'setAction_id') return (id) => (st.action_id = id);
          if (key === 'getAction_id') return () => st.action_id;
          if (key === 'setBodyByJSonString')
            return (json) => {
              try {
                st.body = JSON.parse(json);
              } catch {
                st.body = {};
              }
            };
          if (key === 'get') return () => ({ _$body: st.body, action_id: st.action_id });
          if (key === 'getHeaderFields') return () => ['poc_clf', 'page_id', 'action_id', 'session_id'];
          if (key === 'getImmutableJSONObject')
            return () => {
              if (String(st.action_id).startsWith('impression.')) {
                const rec = { t: performance.now(), action: st.action_id, body: { ...st.body } };
                window.__impLog.push(rec);
                window.__pendingImp = rec;
              }
              return { _$body: { ...st.body }, action_id: st.action_id, sentinel_meta: { _$schemaId: 'LogClient' } };
            };
          if (typeof key === 'string' && /^(set|get)/.test(key)) return () => undefined;
          return undefined;
        },
      },
    );
  }
  Object.defineProperty(window, TRANSPORT_GLOBAL, { value: RecordingTransport, writable: false, configurable: false });
  // 로그 SDK는 노출을 보낼 때 요소마다 수집(→ getImmutableJSONObject) 직후 같은 흐름에서 그 요소에 전송 표시(data-log-sent="true")를 단다.
  // 노출 기록 직후의 첫 표시를 그 노출을 보낸 요소로 묶는다 (앱 코드가 노출을 막으려고 다는 같은 표시는 별도 흐름이라 섞이지 않는다)
  const nativeSetAttribute = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (name, value) {
    const pending = window.__pendingImp;
    if (pending && name === 'data-log-sent' && String(value) === 'true') {
      pending.idx = Number(this.getAttribute('data-index'));
      pending.clone = !!this.closest('.swiper-slide-duplicate');
      pending.inBlock = !!this.closest('[data-block="carousel"]');
      window.__pendingImp = null;
    }
    return nativeSetAttribute.call(this, name, value);
  };
  if (!Array.isArray(window[QUEUE_GLOBAL])) window[QUEUE_GLOBAL] = [];
}, { TRANSPORT_GLOBAL, QUEUE_GLOBAL });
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
const t0 = await page.evaluate(() => performance.now());
await page.evaluate(() => document.querySelectorAll('.dim').forEach((d) => (d.style.display = 'none')));
await page.waitForTimeout(1500);

// 캐러셀 노출 기록 (보낸 요소를 직접 묶었으므로 배너 번호·복제 여부를 그대로 쓴다)
const blockSent = (fromT) =>
  page.evaluate(({ from, action }) => {
    const recs = window.__impLog.filter((r) => r.t >= from && r.action === action);
    return {
      block: recs.map((r) => ({ idx: r.inBlock ? r.idx : `?`, clone: !!r.clone, t: Math.round(r.t) })),
      blockRecords: recs.length,
      unbound: recs.filter((r) => !r.inBlock).length,
      totalImpressions: window.__impLog.filter((r) => r.t >= from).length,
    };
  }, { from: fromT, action: IMPRESSION_ACTION });

let swipeStart = null;
if (MODE === 'swipe') {
  const y = await page.evaluate(() => {
    const r = document.querySelector('[data-block="carousel"] .carousel__viewport').getBoundingClientRect();
    return Math.round(r.top + r.height / 2);
  });
  const touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  swipeStart = await page.evaluate(() => performance.now());
  for (let i = 0; i < 5; i += 1) {
    const from = WIDTH * 0.7;
    await touch('touchStart', from);
    for (let s = 1; s <= 3; s += 1) await touch('touchMove', from - (160 * s) / 3);
    await touch('touchEnd', from - 160);
    await page.waitForTimeout(90);
  }
  await page.waitForTimeout(1500);
}

// 보이는 배너마다 위치·보이는 너비 비율(PR 코드와 같은 정의: 스와이퍼 영역 ∩ 화면 가로 구간 안의 너비 ÷ 배너 너비)
const segs = await page.evaluate(() => {
  const c = document.querySelector('[data-block="carousel"] .carousel__viewport');
  const cr = c.getBoundingClientRect();
  const vw = document.documentElement.clientWidth;
  const left = Math.max(cr.left, 0);
  const right = Math.min(cr.right, vw);
  return [...c.querySelectorAll('.swiper-slide')]
    .map((s) => {
      const r = s.getBoundingClientRect();
      const x0 = Math.max(r.left, left);
      const x1 = Math.min(r.right, right);
      return { x0, x1, ratio: Math.max(0, x1 - x0) / r.width, clone: s.classList.contains('swiper-slide-duplicate'), idx: Number(s.querySelector('.carousel__link')?.getAttribute('data-index')) };
    })
    .filter((s) => s.x1 - s.x0 > 0.5)
    .map((s) => ({ ...s, x0: Math.round(s.x0), x1: Math.round(s.x1), pct: Math.round(s.ratio * 100) }));
});
const clip = await page.evaluate(() => {
  const r = document.querySelector('[data-block="carousel"]').getBoundingClientRect();
  return { x: 0, y: Math.max(0, Math.round(r.top)), width: window.innerWidth, height: Math.round(r.height) };
});
// 진입 직후(이미지가 뜨기 전) 보낸 노출도 세도록 페이지 시작부터 센다
const all = await blockSent(0);
const during = swipeStart === null ? null : await blockSent(swipeStart);
const indicator = await page.evaluate(() => document.querySelector('[data-block="carousel"] .pagination__active')?.textContent);
const file = `${OUT}/${LABEL}-${MODE}-w${WIDTH}.png`;
await page.screenshot({ path: file, clip });
const sdkState = await page.evaluate((q) => ({ queued: Array.isArray(window[q]) ? window[q].length : typeof window[q], actions: window.__impLog.length }), QUEUE_GLOBAL);
const result = { label: LABEL, mode: MODE, width: WIDTH, indicator, segs, sentAll: all, sentDuringSwipe: during, served, sdkState, externalHosts: [...external], file };
writeFileSync(`${OUT}/${LABEL}-${MODE}-w${WIDTH}.json`, JSON.stringify(result, null, 1));
console.log(JSON.stringify({ ...result, segs: segs.map((s) => `${s.clone ? '복제' : ''}#${s.idx}:${s.pct}%`).join(' '), sentAll: all.block.map((b) => b.idx).join(','), sentDuringSwipe: during?.block.map((b) => b.idx).join(',') }));
await browser.close();
