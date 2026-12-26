const pins = {"border-history.html":"iharvKlj2SJgnrEdDF33EfqZUUIH+15NxxwWb8xcvPw=","calculation-methods.html":"0fw7Kw1VYT0WYEseYxOP3lmobHt15JLRlSw4N5WrLas=","e-border.html":"blnye0prf8wHVXzOjSOnogPDUhRlpT2tiNMvp2Gmck0=","index.html":"I8ndSLTWhir1uz+ixjNC2750B5SyTuZPO/ldwhrMd0k="}, source = 'https://yoshi1012-play.freefreelife2000.chatgpt.site/meter/v2026.12.26.3/', cacheName = 'meter-approved-html-v1';
async function verified(response, name) {
  if (!response || response.status !== 200) throw Error();
  const bytes = await response.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  if (btoa(String.fromCharCode(...new Uint8Array(digest))) !== pins[name]) throw Error();
  return bytes;
}
async function approved(name) {
  const url = source + name;
  // Only previously authorized copies work without a connection. Never
  // substitute one for a failed online request or a denial.
  if (!navigator.onLine) return verified(await (await caches.open(cacheName)).match(url), name);
  const response = await fetch(url, {
    credentials:'omit', cache:'no-store', redirect:'error', signal:AbortSignal.timeout(30000)
  });
  if (response.status === 404) {
    try { await caches.delete(cacheName); } catch {}
    throw Error('hidden');
  }
  const bytes = await verified(response, name);
  try { await (await caches.open(cacheName)).put(url, new Response(bytes)); } catch {}
  return bytes;
}
const deliveryMark = '<meta name="meter-delivery" content="1">';
async function hasCopy(name) {
  try {
    await verified(await (await caches.open(cacheName)).match(source + name), name);
    return true;
  } catch { return false; }
}
async function prepareCopy(name) {
  if (!await hasCopy(name)) await approved(name);
}
/* Only the calculator shell and its public help/assets are cached. APIs and sign-in pages
   always use the network. Input/record storage remains device-local. */
const BASE = new URL(self.registration.scope);
const CACHE_PREFIX = 'pococha-meter-shell-' + encodeURIComponent(BASE.pathname) + '-';
const CACHE_NAME = CACHE_PREFIX + 'gated-home2-' + 'v63-github-v2026.12.26.3';
const APP_MARKER = '<meta name="pococha-app" content="meter-offline-v1">';
const HOME = BASE.href;
// The Pages build enables unique startup URLs to bypass the hosting cache.
const FRESH_LAUNCH = true;
function freshShellRequest(input) {
  if (!FRESH_LAUNCH) return input;
  const url = new URL(typeof input === 'string' ? input : input.url);
  url.searchParams.set('_meter_launch', Date.now() + '-' + Math.random().toString(36).slice(2));
  return url.href;
}
let shellGeneration = 0, cachedGeneration = 0;
let shellWrites = Promise.resolve(), preparation = null;
const METHOD_PATH = new URL('calculation-methods.html', BASE).pathname;
const HISTORY_PATH = new URL('border-history.html', BASE).pathname;
const HISTORY_MARKER = '<meta name="pococha-history" content="border-history-v1">';
const METHOD_MARKER = '<meta name="pococha-help" content="calculation-methods-v1">';
// The E-band record page keeps its records on the device, so manual entry works
// offline once the page itself is saved. Its title is the page's stable marker.
const EBORDER_PATH = new URL('e-border.html', BASE).pathname;
const EBORDER_MARKER = '<title>E帯のボーダー記録｜ポコメーター番長</title>';
const PAGE_PATHS = [METHOD_PATH, HISTORY_PATH, EBORDER_PATH];
function pageMarker(path) {
  return path === METHOD_PATH ? METHOD_MARKER : path === HISTORY_PATH ? HISTORY_MARKER : path === EBORDER_PATH ? EBORDER_MARKER : '';
}
const ASSETS = ['meter.webmanifest', 'home-v2-32.png', 'home-v2-180.png', 'home-v2-192.png', 'home-v2-512.png', 'home-v2-maskable.png'].map(path => new URL(path, BASE).pathname).concat(METHOD_PATH, HISTORY_PATH, EBORDER_PATH);
function expectedAssetType(response, expected) {
  return (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase() === expected;
}
async function validAsset(response, path) {
  const marker = pageMarker(path);
  const expected = marker ? 'text/html' : path.endsWith('.png') ? 'image/png' : 'application/manifest+json';
  if (!response || response.status !== 200 || response.redirected || !expectedAssetType(response, expected)) return false;
  if (!marker) return true;
  if (response.url && response.url !== new URL(path, HOME).href) return false;
  const html = await response.clone().text(); return html.includes(marker) && html.includes(deliveryMark);
}

function shellRequest(request) {
  const url = new URL(request.url);
  return request.method === 'GET' && url.origin === self.location.origin &&
    [BASE.pathname, new URL('index.html', BASE).pathname].includes(url.pathname) && !url.search && request.mode === 'navigate';
}
async function validShell(response) {
  if (!response) return false;
  const finalURL = response.url ? new URL(response.url) : null;
  if (finalURL && FRESH_LAUNCH) finalURL.searchParams.delete('_meter_launch');
  const canonicalURL = finalURL?.href || '';
  if (response.status !== 200 || response.redirected ||
      !['basic', 'default'].includes(response.type) ||
      !/^text\/html(?:;|$)/i.test(response.headers.get('content-type') || '')) return false;
  if (canonicalURL && ![HOME, new URL('index.html', BASE).href].includes(canonicalURL)) return false;
  const html = await response.clone().text(); return html.includes(APP_MARKER) && html.includes(deliveryMark);
}
function shellHeaders(response) {
  const headers = new Headers(response.headers);
  // The response body contains decoded bytes.
  headers.delete('content-encoding');
  headers.delete('content-length');
  if (FRESH_LAUNCH) headers.set('Cache-Control', 'no-store');
  return headers;
}
// 見出しだけ届いて本文が止まる回線でも3秒の打ち切りが効くようにする。保存版があるときだけ本文がそろうのを待ち、
// 時間切れなら false（保存版が無ければ待たずに届いた分から表示する）。
function bodyInTime(response, timedOut, saved) {
  if (response.status !== 200 || response.redirected) return true;
  return Promise.race([response.clone().text().then(() => true), timedOut.then(() => false),
    saved.then(copy => copy ? new Promise(() => {}) : true)]);
}
function liveShell(response) {
  // Prevent WebKit from reusing this navigation in its own HTTP cache.
  return FRESH_LAUNCH && response.status === 200 && !response.redirected
    ? new Response(response.body, { status: 200, headers: shellHeaders(response) })
    : response;
}
async function cacheShell(response, generation = ++shellGeneration) {
  if (!await validShell(response)) return false;
  // Serialize writes so an old slow response cannot finish after a newer one.
  const write = shellWrites.catch(() => {}).then(async () => {
    if (generation < cachedGeneration) return true;
    const cache = await caches.open(CACHE_NAME);
    const headers = shellHeaders(response);
    headers.set('X-Pococha-Saved-At', new Date().toISOString());
    await cache.put(HOME, new Response(response.body, { status: 200, headers }));
    cachedGeneration = generation;
    return true;
  });
  shellWrites = write;
  return write;
}
async function savedShell() {
  try {
    const cache = await caches.open(CACHE_NAME), response = await cache.match(HOME);
    if (await validShell(response)) return response;
    if (response) await cache.delete(HOME);
  } catch (_) {}
  return null;
}
async function performPreparation() {
  await prepareCopy('index.html');
  const generation = ++shellGeneration;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(freshShellRequest(HOME), { cache: 'no-store', credentials: 'same-origin', signal: controller.signal });
    if (!await cacheShell(response, generation)) throw new Error('App shell unavailable');
  } finally { clearTimeout(timer); }
  // Icons and help/history pages are optional for calculation; their failure must
  // not undo a good shell. They get their own time limit, so a slow shell download
  // does not leave the large history page almost no time to arrive.
  const assetController = new AbortController();
  const assetTimer = setTimeout(() => assetController.abort(), 12000);
  try {
    await Promise.allSettled(ASSETS.map(async path => {
      const asset = await fetch(path, { cache: 'no-cache', credentials: 'same-origin', signal: assetController.signal });
      if (await validAsset(asset, path)) {
        if (pageMarker(path)) await prepareCopy(path.split('/').pop());
        const cache = await caches.open(CACHE_NAME); await cache.put(new URL(path, HOME).href, asset);
      }
    }));
  } finally { clearTimeout(assetTimer); }
}
// Help/history pages saved by an older release are kept when this release could
// not download them while installing, instead of being deleted with the old cache.
// Icons are not carried over, so a release never mixes another release's icons.
async function carryOverPages(oldKeys) {
  const cache = await caches.open(CACHE_NAME);
  for (const path of PAGE_PATHS) {
    const url = new URL(path, HOME).href;
    try {
      if (await validAsset(await cache.match(url), path)) continue;
      for (const key of [...oldKeys].reverse()) {
        const previous = await (await caches.open(key)).match(url);
        if (await validAsset(previous, path)) { await cache.put(url, previous); break; }
      }
    } catch (_) {}
  }
}
function prepareShell() {
  if (preparation) return preparation;
  preparation = performPreparation().finally(() => { preparation = null; });
  return preparation;
}
self.addEventListener('install', event => {
  event.waitUntil(prepareShell().then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // Preserve old shells if this version has not actually been prepared.
    if (await savedShell()) {
      const keys = await caches.keys();
      const obsolete = keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME);
      await carryOverPages(obsolete).catch(() => {});
      await Promise.all(obsolete.map(key => caches.delete(key)));
    }
    await self.clients.claim();
  })());
});
async function navigate(request, event) {
  let timeout;
  const generation = ++shellGeneration;
  // Return an arrived network response immediately. Storage maintenance is
  // independent, so slow phone storage does not delay a fresh page.
  const network = fetch(freshShellRequest(request), { cache: 'no-store' });
  event.waitUntil(network.then(response => cacheShell(response.clone(), generation)).catch(() => {}));
  try {
    const timedOut = new Promise(resolve => { timeout = setTimeout(() => resolve(null), 3000); });
    const response = await Promise.race([network, timedOut]);
    if (response && response.status < 500 && await bodyInTime(response, timedOut, savedShell())) return liveShell(response);
    const cached = await savedShell();
    if (cached) return cached;
    if (response) return response;
    // No saved shell: keep waiting for the real page rather than a blank screen.
    return liveShell(await network);
  } catch (_) {
    const cached = await savedShell();
    if (cached) return cached;
    return new Response('<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>接続が必要です</title><body><p>この端末ではオフライン準備が完了していません。通信できる状態でメーターを一度開いてください。</p><a href="./">もう一度開く</a></body></html>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
  } finally { clearTimeout(timeout); }
}
// Help/history pages change with releases and border updates. A verified page
// opened online replaces the saved copy, so offline viewing is not stuck at the
// version saved when offline use was first prepared.
async function refreshAsset(response, path, url) {
  if (!await validAsset(response, path)) return;
  const cache = await caches.open(CACHE_NAME);
  await cache.put(url, response);
}
async function savedPage(url) {
  try {
    const cache = await caches.open(CACHE_NAME), cached = await cache.match(url);
    if (await validAsset(cached, new URL(url).pathname)) return cached;
  } catch (_) {}
  return null;
}
async function assetRequest(request, url, event) {
  let timer;
  const network = fetch(request, { cache: 'no-store' });
  const path = new URL(url).pathname;
  // The history page is large. On a slow line the saved copy is shown after three
  // seconds, but the page still arriving afterwards must refresh that copy;
  // otherwise slow connections keep showing the same old table indefinitely.
  if (event && PAGE_PATHS.includes(path)) {
    event.waitUntil(network.then(response => response.status === 200
      ? refreshAsset(response.clone(), path, url) : undefined).catch(() => {}));
  }
  try {
    const timedOut = new Promise(resolve => { timer = setTimeout(() => resolve(null), 3000); });
    const response = await Promise.race([network, timedOut]);
    if (response && response.status < 500 && (!PAGE_PATHS.includes(path) || await bodyInTime(response, timedOut, savedPage(url)))) return response;
    const cached = await savedPage(url);
    if (cached) return cached;
    return response || await network;
  } catch (_) {
    const cached = await savedPage(url);
    if (cached) return cached;
    // Opening help/history pages offline before they were saved: explain and
    // link back to the calculator (which may be saved) instead of a browser error.
    if (request.mode === 'navigate') return new Response('<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>接続が必要です</title><body><p>このページはまだこの端末に保存されていないため、オフラインでは開けません。通信できる状態でもう一度開いてください。</p><a href="' + HOME + '">メーターに戻る</a></body></html>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
    return Response.error();
  } finally { clearTimeout(timer); }
}
self.addEventListener('fetch', event => {
  if (shellRequest(event.request)) { event.respondWith(navigate(event.request, event)); return; }
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || url.search || !ASSETS.includes(url.pathname)) return;
  event.respondWith(assetRequest(event.request, url.href, event));

});
let clockMeasurement = null;
async function sampleClock() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  let lo = -Infinity, hi = Infinity;
  try {
    for (let i = 0; i < 4 && !controller.signal.aborted; i++) {
      const started = Date.now(), url = new URL('meter.webmanifest', HOME);
      url.searchParams.set('clock', started);
      // One dropped sample on a shaky line must not discard the good ones.
      const response = await fetch(url.href, { method: 'HEAD', cache: 'no-store', mode: 'same-origin',
        credentials: 'omit', redirect: 'error', signal: controller.signal }).catch(() => null);
      if (controller.signal.aborted) break;
      const received = Date.now(), server = Date.parse(response?.headers.get('date') || '');
      if (response?.ok && Number.isFinite(server) && received >= started && received - started <= 3000) {
        // HTTP Date has one-second resolution. Intersect the bounds from each sample.
        lo = Math.max(lo, started - server - 1000);
        hi = Math.min(hi, received - server);
      }
      if (i < 3) await new Promise(resolve => setTimeout(resolve, 260));
    }
    return !controller.signal.aborted && Number.isFinite(lo) && lo <= hi ? { lo, hi, at: Date.now() } : null;
  } catch (_) { return null; }
  finally { clearTimeout(timeout); }
}

self.addEventListener('message', event => {
  const data = event.data;
  if (!event.source || !data) return;
  // Messages from another origin are ignored, even if a client id is supplied.
  try { if (!event.source.url) return; const clientURL = new URL(event.source.url); if (clientURL.origin !== BASE.origin || ![BASE.pathname, new URL('index.html', BASE).pathname].includes(clientURL.pathname)) return; }
  catch (_) { return; }
  if (data.type === 'POCOCHA_CLOCK_MEASURE') {
    const port = event.ports?.[0];
    if (!port) return;
    // Reloads and tabs can share the same ongoing sample batch.
    if (!clockMeasurement) clockMeasurement = sampleClock().finally(() => { clockMeasurement = null; });
    event.waitUntil(clockMeasurement.then(result => port.postMessage(result)).finally(() => port.close()));
    return;
  }
  if (!['POCOCHA_OFFLINE_STATUS', 'POCOCHA_OFFLINE_PREPARE'].includes(data.type) || !Number.isSafeInteger(data.id)) return;
  event.waitUntil((async () => {
    let failed = false;
    if (data.type === 'POCOCHA_OFFLINE_PREPARE') {
      try { await prepareShell(); } catch (_) { failed = true; }
    }
    const response = await savedShell();
    // 計算画面だけ保存できて、過去ボーダーなど他の画面が保存できていないときに区別できるようにする
    // （更新の直後は、旧版からの引き継ぎが終わるまで旧版の保存分も数える）
    let pagesMissing = 0;
    for (const path of PAGE_PATHS) if (!await caches.match(new URL(path, HOME).href) || !await hasCopy(path.split('/').pop())) pagesMissing++;
    event.source.postMessage({ type: 'POCOCHA_OFFLINE_STATUS', id: data.id,
      ready: !!response && await hasCopy('index.html'), failed, pagesMissing, version: CACHE_NAME, preparedAt: response && response.headers.get('X-Pococha-Saved-At') || '' });
  })());
});

// Public, continuously updated data. Only forward a literal filename; never forward
// local parameters, headers or credentials. Keep the packaged snapshot as fallback.
const dataNames = ["borders.json","event-days.json","forecast-history-13.json","forecast-history-22.json","forecast-history-24.json","meter-forecast.json"];
const localData = new URL('data/', self.registration.scope).href;
async function currentData(name, request) {
  try {
    const response = await fetch('https://poco-meter.pages.dev/data/' + name, {
      cache:'no-cache', credentials:'omit', referrerPolicy:'no-referrer',
      redirect:'error', signal:AbortSignal.timeout(7000)
    });
    if (response.ok) {
      const bytes = await response.arrayBuffer();
      const json = JSON.parse(new TextDecoder().decode(bytes));
      if (json && typeof json === 'object') return new Response(bytes, {
        headers:{'Content-Type':'application/json','Cache-Control':'no-store'}
      });
    }
  } catch { /* Use the local snapshot when the upstream is unavailable. */ }
  return fetch(request);
}
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const name = dataNames.find(file => localData + file === req.url);
  if (name) event.respondWith(currentData(name, req));
});
