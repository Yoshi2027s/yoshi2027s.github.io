'use strict';
const cardIcons = new Map([
  ['meter', 'poco-meter/home-v2-180.png'],
  ['challenge', 'challenge/home-v2-180.png'],
  ['library', 'library/home-v2-180.png'],
  ['log', 'log/home-v2-180.png'],
  ['tagmaker', 'tag-maker/home-v2-180.png'],
  ['coin', 'run/coin/home-v2-180.png'],
  ['daily-items', 'daily-items/home-v2-180.png'],
  ['quest', 'assets/icons/home-quest.png'],
  ['railway', 'assets/icons/home-railway.png'],
  ['town', 'assets/icons/home-town.png'],
  ['wars', 'assets/icons/home-wars.png'],
]);

function makeCardIcon(tool) {
  const icon = document.createElement('span');
  icon.className = 'tool-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = tool.icon;
  const src = cardIcons.get(tool.id);
  if (src) {
    const image = new Image(180, 180);
    image.alt = '';
    image.addEventListener('error', () => { icon.textContent = tool.icon; }, {once: true});
    icon.replaceChildren(image);
    image.src = src;
  }
  return icon;
}

const grid = document.querySelector('#grid');
const status = document.querySelector('#status');
const retry = document.querySelector('#retry');
const emptyResults = document.querySelector('#empty-results');
const search = document.querySelector('#search');
const filterState = document.querySelector('#filter-state');
const photos = document.querySelector('#photos');
const heading = document.querySelector('.section-heading');
const jump = document.querySelector('#tool-jump');
const dialog = document.querySelector('#preview-dialog');
const viewerImage = document.querySelector('#viewer-image');
const viewerCanvas = document.querySelector('#viewer-canvas');
const zoomLevels = [1, 1.5, 2, 3];
let viewer = null;
let zoomIndex = 0;
let returnFocus = null;
let tools = [];
const delivery = 'https://yoshi1012-play.freefreelife2000.chatgpt.site';
const launchIds = new Set(['challenge','library','log','daily-items']);
const gameHome = 'https://yoshi2026s.github.io/pococha-tools/';
const gameIds = new Set(['quest','railway','town','wars']);
const fixedUrlIds = new Set(['coin','tagmaker','meter','railway','wars']);
const catalogIds = new Map([['challenge','answers'], ['library','comments-library']]);
const catalogUrl = 'https://pococha-comment-access.freefreelife2000.chatgpt.site/api/catalog';
let requestNumber = 0;
async function readJson(url, timeoutMs) {
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), timeoutMs);
  try {
    const response = await fetch(url, {cache:'no-store', credentials:'omit', redirect:'error', signal:timeout.signal});
    if (response.status !== 200) throw new Error();
    return await response.json();
  } finally { clearTimeout(timer); }
}
function uniqueIds(ids) {
  return Array.isArray(ids) && ids.every(id => typeof id === 'string' && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id))
    && new Set(ids).size === ids.length;
}
async function readVisibility(url) {
  try {
    const result = await readJson(url, 5000);
    if (url === catalogUrl) {
      if (!Array.isArray(result.tools) || !uniqueIds(result.tools.map(item => item?.id))) return null;
      const flags = new Map();
      for (const item of result.tools) {
        // Private entries can omit available. An incomplete public answer needs a retry.
        if (item.enabled === false) flags.set(item.id, false);
        else if (item.enabled === true && item.available === true) flags.set(item.id, true);
      }
      return flags;
    }
    return uniqueIds(result.visible) ? new Set(result.visible) : null;
  } catch { return null; }
}
let category = 'すべて';
document.querySelectorAll('.notice-toggle').forEach(button => button.addEventListener('click', () => {
  button.setAttribute('aria-expanded', String(button.getAttribute('aria-expanded') !== 'true'));
}));
const galleryObservers = [];
// The sticky bar can grow with the device width or enlarged text.
if (typeof ResizeObserver !== 'undefined') {
  const toolbar = document.querySelector('.toolbar');
  const toolbarObserver = new ResizeObserver(() => {
    document.documentElement.style.setProperty('--toolbar-height', `${toolbar.getBoundingClientRect().height}px`);
  });
  toolbarObserver.observe(toolbar);
}
function normalized(text) { return text.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60)); }
function listedTools() {
  return tools.filter(tool => {
    try { return typeof tool.public === 'boolean' && new URL(tool.url).protocol === 'https:'; } catch { return false; }
  });
}
let swipe = null;
function cancelSwipe() { swipe = null; }
function setZoom(index) {
  cancelSwipe();
  // Keep the point under the centre of the viewport in view when panning and zooming.
  const {scrollLeft, scrollTop, clientWidth, clientHeight, scrollWidth, scrollHeight} = viewerCanvas;
  const x = (scrollLeft + clientWidth / 2) / scrollWidth;
  const y = (scrollTop + clientHeight / 2) / scrollHeight;
  zoomIndex = Math.max(0, Math.min(zoomLevels.length - 1, index));
  const scale = zoomLevels[zoomIndex];
  viewerCanvas.classList.toggle('is-zoomed', scale > 1);
  viewerImage.style.setProperty('--preview-zoom', scale);
  document.querySelector('#viewer-zoom-level').textContent = `${scale * 100}%`;
  document.querySelector('#viewer-zoom-out').disabled = zoomIndex === 0;
  document.querySelector('#viewer-zoom-in').disabled = zoomIndex === zoomLevels.length - 1;
  document.querySelector('.viewer-zoom p').textContent = zoomIndex ? '画像を指で動かせます' : '左右にスワイプで切り替え';
  viewerCanvas.scrollTo({
    left: zoomIndex ? x * viewerCanvas.scrollWidth - viewerCanvas.clientWidth / 2 : 0,
    top: zoomIndex ? y * viewerCanvas.scrollHeight - viewerCanvas.clientHeight / 2 : 0,
    behavior: 'auto'
  });
}
function showViewerImage(index) {
  if (!viewer) return;
  viewer.index = Math.max(0, Math.min(viewer.pictures.length - 1, index));
  const picture = viewer.pictures[viewer.index];
  viewerImage.src = picture.src;
  viewerImage.alt = `${viewer.tool.name}：${picture.caption || '画面プレビュー'}${viewer.tool.thumbnailDemo ? '（名前・記録は架空）' : ''}`;
  document.querySelector('#viewer-title').textContent = viewer.tool.name;
  document.querySelector('#viewer-caption').textContent = `${viewer.index + 1} / ${viewer.pictures.length}　${picture.caption || '画面プレビュー'}`;
  document.querySelector('#viewer-previous').disabled = viewer.index === 0;
  document.querySelector('#viewer-next').disabled = viewer.index === viewer.pictures.length - 1;
  document.querySelector('#viewer-demo').hidden = viewer.tool.thumbnailDemo !== true;
  setZoom(0);
  viewer.go(viewer.index);
}
function openViewer(tool, pictures, index, go, trigger) {
  viewer = {tool, pictures, index, go};
  returnFocus = trigger;
  viewerImage.hidden = false;
  showViewerImage(index);
  dialog.showModal();
  document.body.classList.add('viewer-open');
  document.documentElement.classList.add('viewer-open');
}
document.querySelector('#viewer-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => {
  document.body.classList.remove('viewer-open');
  document.documentElement.classList.remove('viewer-open');
  cancelSwipe();
  viewerImage.removeAttribute('src');
  viewer = null;
  const target = returnFocus?.();
  if (target?.isConnected) target.focus({preventScroll:true});
  returnFocus = null;
});
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
dialog.addEventListener('keydown', event => {
  if (event.key === 'Tab') {
    const focusable = Array.from(dialog.querySelectorAll('button:not(:disabled), [tabindex="0"]')).filter(element => element.getClientRects().length);
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (first && event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (last && !event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    return;
  }
  // While zoomed, arrow keys remain available for panning the image.
  if (!viewer || zoomIndex > 0) return;
  if (['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) {
    event.preventDefault();
    showViewerImage(event.key === 'Home' ? 0 : event.key === 'End' ? viewer.pictures.length - 1 : viewer.index + (event.key === 'ArrowRight' ? 1 : -1));
  }
});
document.querySelector('#viewer-previous').addEventListener('click', () => { if (viewer) showViewerImage(viewer.index - 1); });
document.querySelector('#viewer-next').addEventListener('click', () => { if (viewer) showViewerImage(viewer.index + 1); });
document.querySelector('#viewer-zoom-out').addEventListener('click', () => setZoom(zoomIndex - 1));
document.querySelector('#viewer-zoom-in').addEventListener('click', () => setZoom(zoomIndex + 1));
// Native scrolling and pinch zoom take priority over photo navigation.
viewerCanvas.addEventListener('touchstart', event => {
  cancelSwipe();
  if (!viewer || zoomIndex || event.touches.length !== 1) return;
  const {clientX, clientY, identifier} = event.touches[0];
  swipe = {clientX, clientY, identifier};
}, {passive:true});
dialog.addEventListener('touchstart', event => {
  if (event.touches.length > 1) cancelSwipe();
}, {passive:true});
viewerCanvas.addEventListener('touchend', event => {
  const start = swipe;
  cancelSwipe();
  if (!start || !viewer || zoomIndex || event.touches.length) return;
  const end = event.changedTouches[0];
  if (end.identifier !== start.identifier) return;
  const dx = end.clientX - start.clientX;
  if (Math.abs(dx) < 48 || Math.abs(dx) < 1.5 * Math.abs(end.clientY - start.clientY)) return;
  showViewerImage(viewer.index + (dx < 0 ? 1 : -1));
}, {passive:true});
viewerCanvas.addEventListener('touchcancel', cancelSwipe);
window.addEventListener('blur', cancelSwipe);
document.addEventListener('visibilitychange', cancelSwipe);

function makePreview(tool) {
  const allowed = path => typeof path === 'string' && /^assets\/thumbnails\/[a-z0-9-]+\.webp$/.test(path);
  let pictures = Array.isArray(tool.previews) ? tool.previews.filter(p => p && allowed(p.src)).slice(0, 10) : [];
  if (!pictures.length && allowed(tool.thumbnail)) pictures = [{src:tool.thumbnail, caption:'画面プレビュー'}];
  if (gameIds.has(tool.id)) pictures = pictures.map(p => ({...p,src:gameHome + p.src}));
  const preview = document.createElement('div'); preview.className = 'card-preview';
  if (!pictures.length) return preview;
  preview.setAttribute('role', 'group'); preview.setAttribute('aria-roledescription', 'カルーセル');
  preview.setAttribute('aria-label', `${tool.name}の画面プレビュー ${pictures.length}枚`);
  const viewport = document.createElement('div'); viewport.className = 'gallery-viewport';
  const track = document.createElement('div'); track.className = 'gallery-track'; track.tabIndex = 0;
  track.setAttribute('aria-label', `${tool.name}の画像。左右にスワイプ、または左右矢印キーで切り替え`);
  const counter = document.createElement('span'); counter.className = 'gallery-count'; counter.setAttribute('aria-hidden','true');
  const imageButtons = [];
  const slides = [];
  const images = [];
  pictures.forEach((picture, index) => {
    const slide = document.createElement('figure'); slide.className = 'gallery-slide';
    slide.setAttribute('role', 'group'); slide.setAttribute('aria-roledescription','スライド');
    slide.setAttribute('aria-label', `${index + 1} / ${pictures.length}`);
    const image = document.createElement('img');
    image.alt = `${tool.name}：${picture.caption || '画面プレビュー'}${tool.thumbnailDemo ? '（名前・記録は架空）' : ''}`;
    image.width = 800; image.height = 450; image.decoding = 'async'; image.draggable = false;
    image.addEventListener('error', () => {image.hidden = true; slide.classList.add('preview-unavailable');});
    const open = document.createElement('button'); open.type = 'button'; open.className = 'preview-open';
    open.setAttribute('aria-label', `${tool.name}の画像 ${index + 1} / ${pictures.length} を拡大：${picture.caption || '画面プレビュー'}`);
    open.addEventListener('click', () => openViewer(tool, pictures, index, go, () => imageButtons[selected]));
    open.append(image); slide.append(open); track.append(slide); imageButtons.push(open); slides.push(slide); images.push(image);
  });
  const expand = document.createElement('button'); expand.type = 'button'; expand.className = 'gallery-expand'; expand.textContent = '⛶ 拡大';
  expand.setAttribute('aria-label', `${tool.name}の選択中の画像を拡大`);
  expand.addEventListener('click', () => openViewer(tool, pictures, selected, go, () => expand));
  viewport.append(track, counter, expand);
  if (tool.thumbnailDemo === true) {
    const note = document.createElement('span'); note.className = 'preview-note'; note.textContent = '架空名のデモ画面'; viewport.append(note);
  }
  const controls = document.createElement('div'); controls.className = 'gallery-controls';
  const previous = document.createElement('button'); previous.type = 'button'; previous.className = 'gallery-arrow'; previous.textContent = '‹';
  previous.setAttribute('aria-label', `${tool.name}の前の画像`);
  const next = document.createElement('button'); next.type = 'button'; next.className = 'gallery-arrow'; next.textContent = '›';
  next.setAttribute('aria-label', `${tool.name}の次の画像`);
  const middle = document.createElement('div'); middle.className = 'gallery-middle';
  const caption = document.createElement('p'); caption.className = 'gallery-caption'; caption.setAttribute('aria-live','polite'); caption.setAttribute('aria-atomic','true');
  const dots = document.createElement('div'); dots.className = 'gallery-dots'; dots.setAttribute('aria-hidden','true');
  const dotItems = pictures.map(() => { const dot = document.createElement('span'); dots.append(dot); return dot; });
  let selected = -1;
  let observedWidth = 0;
  let near = false;
  // Browsers fetch lazy images thousands of pixels ahead, which meant every photo of every
  // card. Request only the selected photo and its neighbours once the card is close.
  function requestPhotos() {
    if (!near) return;
    for (const index of [selected, selected + 1, selected - 1]) {
      if (images[index] && !images[index].hasAttribute('src')) images[index].src = pictures[index].src;
    }
  }
  function update(index) {
    const current = Math.max(0, Math.min(pictures.length - 1, index));
    if (current === selected) return;
    selected = current;
    counter.textContent = `${selected + 1} / ${pictures.length}`;
    caption.textContent = `${selected + 1} / ${pictures.length}　${pictures[selected].caption || '画面プレビュー'}`;
    previous.disabled = selected === 0; next.disabled = selected === pictures.length - 1;
    dotItems.forEach((dot, i) => dot.classList.toggle('active', i === selected));
    slides.forEach((slide, i) => {
      slide.setAttribute('aria-hidden', String(i !== selected));
      imageButtons[i].tabIndex = i === selected ? 0 : -1;
    });
    requestPhotos();
  }
  function go(index) {
    const target = Math.max(0, Math.min(pictures.length - 1, index));
    const moveFocus = imageButtons.includes(document.activeElement);
    track.scrollTo({left:target * track.clientWidth, behavior:'auto'});
    update(target);
    if (moveFocus) imageButtons[target].focus({preventScroll:true});
  }
  previous.addEventListener('click', () => go(selected - 1));
  next.addEventListener('click', () => go(selected + 1));
  track.addEventListener('scroll', () => {
    const width = track.clientWidth;
    if (width && (!observedWidth || observedWidth === width)) update(Math.round(track.scrollLeft / width));
  }, {passive:true});
  track.addEventListener('keydown', event => {
    if (['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) {
      event.preventDefault(); go(event.key === 'Home' ? 0 : event.key === 'End' ? pictures.length - 1 : selected + (event.key === 'ArrowRight' ? 1 : -1));
    } else if ((event.key === 'Enter' || event.key === ' ') && event.target === track) {
      event.preventDefault(); openViewer(tool, pictures, selected, go, () => track);
    }
  });
  // Preserve the selected slide if a phone rotates or the card changes width.
  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(() => {
      if (track.isConnected && track.clientWidth) {
        observedWidth = track.clientWidth;
        track.scrollTo({left:selected * observedWidth,behavior:'auto'});
      }
    });
    observer.observe(track); galleryObservers.push(observer);
  }
  if (typeof IntersectionObserver !== 'undefined') {
    // Hidden photos have no box, so turning them off also stops the requests.
    const observer = new IntersectionObserver(entries => {
      // A notice queued before the card was replaced or its photos were hidden can still arrive.
      if (!entries[entries.length - 1].isIntersecting || !preview.isConnected || !preview.getClientRects().length) return;
      observer.disconnect(); near = true; requestPhotos();
    }, {rootMargin:'600px 0px'});
    observer.observe(preview); galleryObservers.push(observer);
  } else {
    images.forEach((image, index) => { image.loading = 'lazy'; image.src = pictures[index].src; });
  }
  middle.append(caption, dots); controls.append(previous, middle, next); preview.append(viewport, controls);
  if (pictures.length < 2) { previous.hidden = true; next.hidden = true; dots.hidden = true; controls.className += ' single'; }
  update(0); return preview;
}

function shareTool(name, {url, rows}) {
  const box = document.createElement('dialog');
  box.className = 'share-box';
  box.setAttribute('aria-label', name + 'を共有');
  function add(tag, text, action) {
    const el = document.createElement(tag);
    el.textContent = text;
    if (action) el.addEventListener('click', action);
    box.append(el);
    return el;
  }
  add('button', '閉じる', () => box.close());
  add('h2', name);
  const qr = add('canvas', url);
  qr.setAttribute('role', 'img');
  qr.setAttribute('aria-label', name + 'のQRコード');
  const step = 12;
  qr.width = qr.height = (rows.length + 8) * step;
  const ctx = qr.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, qr.width, qr.height);
  ctx.fillStyle = '#000';
  rows.forEach((row, y) => [...row].forEach((bit, x) => {
    if (bit === '1') ctx.fillRect((x+4)*step, (y+4)*step, step, step);
  }));
  const link = add('a', 'QRコードを保存');
  link.download = name + '.png';
  link.href = qr.toDataURL();
  const field = add('textarea', '');
  field.value = url;
  field.readOnly = true;
  field.rows = 2;
  field.setAttribute('aria-label', '共有URL');
  const message = add('div', '');
  message.setAttribute('role', 'status');
  add('button', 'URLをコピー', async () => {
    message.textContent = '';
    try {
      await navigator.clipboard.writeText(url);
      message.textContent = 'コピーしました';
    } catch {
      if (!box.open) return;
      field.focus();
      field.select();
      message.textContent = '上のURLを選んでコピーしてください';
    }
  });
  if (navigator.share) add('button', '端末で共有', async () => {
    message.textContent = '';
    try { await navigator.share({title:name, url}); }
    catch (err) {
      if (err.name !== 'AbortError') message.textContent = 'URLをコピーして共有してください';
    }
  });
  box.addEventListener('close', () => box.remove(), {once:true});
  document.body.append(box);
  box.showModal();
}

function showAccess(tool, title, footer) {
  title.replaceChildren();
  footer.replaceChildren();
  if (tool.public === true && !tool.ownerOnly) {
    const link = document.createElement('a');
    link.href = launchIds.has(tool.id) ? 'https://yoshi2027s.github.io/' + tool.id + '/' : tool.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = tool.name;
    link.setAttribute('aria-label', `${tool.name}（新しいタブで開く）`);
    title.append(link);

    const bottom = link.cloneNode(false);
    bottom.className = 'card-bottom';
    bottom.setAttribute('aria-label', `${tool.name}を開く（新しいタブ）`);
    const label = document.createElement('span'); label.textContent = gameIds.has(tool.id) ? 'ゲームを開く' : 'ツールを開く';
    const arrow = document.createElement('span'); arrow.textContent = '↗'; arrow.setAttribute('aria-hidden', 'true');
    bottom.append(label, arrow);
    footer.append(bottom);
    const code = globalThis.toolCodes?.[tool.id];
    if (code?.rows && code.url === link.href) {
      const share = document.createElement('button');
      share.type = 'button';
      share.className = 'share-tool';
      share.textContent = '共有・QRコード';
      share.setAttribute('aria-label', tool.name + 'の共有・QRコード');
      share.addEventListener('click', () => shareTool(tool.name, code));
      footer.append(share);
    }
  } else {
    title.textContent = tool.name;
    const notice = document.createElement('span');
    notice.className = 'card-bottom private-notice';
    notice.textContent = tool.unknown ? '配信状態を確認できません' : tool.ownerOnly === true ? '現在非公開' : 'リンク停止中';
    footer.append(notice);
  }
}

function render(resetPosition = false) {
  if (!tools.length) return;
  galleryObservers.splice(0).forEach(observer => observer.disconnect());
  grid.replaceChildren();
  const query = search.value.trim();
  const words = normalized(query).split(/\s+/).filter(Boolean);
  const listed = listedTools();
  const visible = listed.filter(tool => {
    if (category !== 'すべて' && tool.category !== category) return false;
    const text = normalized([tool.name, tool.description, tool.category, gameIds.has(tool.id) ? 'ゲーム' : 'ツール'].join(' '));
    return words.every(word => text.includes(word));
  });
  const criteria = [category !== 'すべて' ? category : '', query && '「' + query + '」'].filter(Boolean).join('・');
  filterState.hidden = !criteria;
  document.querySelector('#criteria').textContent = criteria;
  const matches = visible.length + ' / ' + listed.length + '件';
  document.querySelector('#matches').textContent = matches;
  document.querySelector('#result-summary').textContent = criteria ? criteria + '、' + matches : '全' + listed.length + '件';
  photos.hidden = false;
  updateJump(visible);
  document.querySelector('#count').textContent = `${visible.length}件`;
  emptyResults.hidden = visible.length > 0;
  for (const tool of visible) {
    const card = document.createElement('article');
    card.className = 'card'; card.dataset.id = tool.id;
    card.id = `tool-${tool.id}`;
    const preview = makePreview(tool);
    const content = document.createElement('div'); content.className = 'card-content';
    const top = document.createElement('div'); top.className = 'card-top';
    const badge = document.createElement('span'); badge.className = 'category'; badge.textContent = tool.category;
    const title = document.createElement('h3');
    top.append(makeCardIcon(tool), title, badge);
    const desc = document.createElement('p'); desc.textContent = tool.description;
    const footer = document.createElement('div'); footer.className = 'card-footer';
    showAccess(tool, title, footer);
    content.append(top, desc);
    card.append(content, preview, footer);
    grid.append(card);
  }
  // A shorter result set can otherwise leave the first rows above the sticky controls.
  if (resetPosition && heading.getBoundingClientRect().bottom < 0) {
    heading.scrollIntoView({block:'start', behavior:'auto'});
  }
}
function withVisibility(tool, visible, catalog) {
  if (catalogIds.has(tool.id)) {
    const enabled = catalog?.get(catalogIds.get(tool.id));
    return {...tool, public:enabled === true, ownerOnly:enabled === false, unknown:enabled == null};
  }
  const fixedUrl = fixedUrlIds.has(tool.id);
  if (!visible || !visible.has(tool.id) || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(tool.id)) {
    return {...tool, public:false, ownerOnly:true, unknown:!visible};
  }
  return {...tool, public:true, ownerOnly:false, unknown:false, url:fixedUrl ? tool.url : delivery + '/' + (tool.id === 'quest' ? 'sun' : tool.id) + '/'};
}

async function readTools() {
  const data = await readJson('tools.json?t=' + Date.now(), 10000);
  if (!Array.isArray(data.tools) || !data.tools.length || data.tools.some(t => !t?.id || !t.name)) throw new Error();
  // Game cards are links only. Never take a launch URL or permission from the snapshot.
  const games = data.gameLinks ?? [];
  if (!Array.isArray(games) || !uniqueIds([...data.tools,...games].map(t=>t?.id)) ||
      data.tools.some(t=>gameIds.has(t.id)) || games.some(g=>!gameIds.has(g.id) || !g.name)) throw new Error();
  return data.tools.concat(games.map(game => ({
    ...game, category:'遊ぶ', public:false, ownerOnly:true, url:gameHome + 'run/' + game.id + '/'
  })));
}

async function load(retrying = false) {
  const current = ++requestNumber;
  const partial = retrying && tools.length > 0;
  if (!partial) {
    if (dialog.open) dialog.close();
    galleryObservers.splice(0).forEach(observer => observer.disconnect());
    tools = []; grid.replaceChildren(); updateJump([]);
    filterState.hidden = photos.hidden = true;
    document.querySelector('#result-summary').textContent = '';
    document.querySelector('#count').textContent = '';
    emptyResults.hidden = true;
  }
  // Keep the retry control focusable while the request is pending.
  retry.hidden = !retrying;
  retry.setAttribute('aria-disabled', 'true');
  status.textContent = partial ? '配信状態を確認しています…' : '一覧を読み込んでいます…';
  try {
    const pending = tools.filter(tool => tool.unknown);
    const checkDelivery = !partial || pending.some(t => !catalogIds.has(t.id));
    const checkCatalog = catalogIds.size > 0 && (!partial || pending.some(t => catalogIds.has(t.id)));
    const [data, visible, catalog] = await Promise.all([
      partial ? tools : readTools(),
      checkDelivery ? readVisibility(delivery + '/status') : null,
      checkCatalog ? readVisibility(catalogUrl) : null
    ]);
    if (current !== requestNumber) return;
    // Apply fresh decisions for the whole source, including any newly private tools.
    tools = data.map(tool => {
      const checked = catalogIds.has(tool.id) ? checkCatalog : checkDelivery;
      return checked ? withVisibility(tool, visible, catalog) : tool;
    });
    if (partial) {
      // Only update affected actions. A photo may be open or a filter changed during retry.
      tools.forEach((tool, index) => {
        const previous = data[index];
        if (previous.public === tool.public && previous.unknown === tool.unknown) return;
        const card = document.getElementById('tool-' + tool.id);
        if (card) showAccess(tool, card.querySelector('h3'), card.querySelector('.card-footer'));
      });
    } else {
      render();
    }
    const missing = tools.filter(tool => tool.unknown).length;
    status.textContent = missing ? missing + '件の配信状態を確認できませんでした。' : '';
    if (!missing && document.activeElement === retry) document.querySelector('#tools-title').focus();
    retry.hidden = !missing;
    retry.textContent = '配信状態を再確認';
  } catch {
    if (current !== requestNumber) return;
    status.textContent = '一覧を読み込めませんでした。通信を確認して、もう一度お試しください。';
    retry.textContent = 'もう一度読み込む';
    retry.hidden = false;
  } finally {
    if (current === requestNumber) retry.removeAttribute('aria-disabled');
  }
}
function updateJump(visible) {
  const placeholder = document.createElement('option'); placeholder.value = ''; placeholder.textContent = '作品を選ぶ';
  jump.replaceChildren(placeholder);
  const listed = listedTools();
  listed.forEach(tool => {
    const option = document.createElement('option'); option.value = tool.id; option.textContent = `${tool.icon} ${tool.name}`;
    if (!visible.includes(tool)) option.textContent += '（絞り込みを解除）';
    jump.append(option);
  });
  jump.disabled = listed.length === 0;
  jump.value = '';
}
function setCategory(value) {
  category = value;
  document.querySelectorAll('.filter').forEach(button => {
    const active = button.dataset.category === category;
    button.classList.toggle('active', active); button.setAttribute('aria-pressed', String(active));
  });
}
jump.addEventListener('change', () => {
  const id = jump.value;
  if (!listedTools().some(tool => tool.id === id)) return;
  if (!document.getElementById('tool-' + id)) {
    search.value = ''; setCategory('すべて'); render();
  }
  const card = Array.from(grid.children).find(element => element.dataset.id === id);
  if (card) {
    card.scrollIntoView({behavior:'auto', block:'start'});
    const title = card.querySelector('h3'); title.tabIndex = -1; title.focus({preventScroll:true});
  }
  jump.value = '';
});
document.querySelectorAll('.filter').forEach(button => button.addEventListener('click', () => {
  setCategory(button.dataset.category);
  render(true);
}));
search.addEventListener('input', () => render(true));
photos.addEventListener('click', () => {
  const compact = grid.classList.toggle('compact');
  photos.setAttribute('aria-checked', String(!compact));
  document.querySelector('#photo-note').hidden = compact;
});
document.querySelector('#clear-filters').addEventListener('click', () => {
  search.value = ''; setCategory('すべて'); render(true);
  search.focus({preventScroll:true});
});
retry.addEventListener('click', () => {
  if (!retry.hasAttribute('aria-disabled')) load(true);
});
window.addEventListener('pageshow', event => { if (event.persisted) load(); });
load();
