// SHA-256 (Base64) of the exact bytes that may run. For gateway copies the first value is
// the build for this hub. The second is the copy the gateway serves until it is
// switched to the first; remove it after the switch has been confirmed.
const files = {
  "coin": {
    "index.html": ["asn5h9866lyv0jTNNtmqKoP7xmWUOW7kLJMknzpr9tY=", "iQ+1U1ws3Ywj1XvROVRLkuSzW9RTGDfWzhdBITMfZSA="]
  },
  "tagmaker": {
    "index.html": ["7kBnZDFV0m/aElNzlsDn5NF+DqHui3y7w99jCUEFbOs="]
  }
};
const id = document.body.dataset.tool;
const gateway = 'https://yoshi1012-play.freefreelife2000.chatgpt.site/';
// Served by this site, not the gateway. Kept as text so that opening the file itself never runs the tool.
const local = {tagmaker: '/tag-maker/app.txt'};
const options = {cache:'no-store', credentials:'omit', redirect:'error'};
const hidden = new Error('現在非公開です。');

// The gateway still decides whether a tool is public, also for files served here.
async function requirePublic() {
  const response = await fetch(gateway + 'status', {...options, signal:AbortSignal.timeout(30000)});
  if (!response.ok) throw Error();
  const {visible} = await response.json();
  if (!Array.isArray(visible) || visible.some(x => typeof x !== 'string') || new Set(visible).size !== visible.length) throw Error();
  if (!visible.includes(id)) throw hidden;
}

async function source(file) {
  // Unknown tools and files are refused before any request is made.
  if (!Object.hasOwn(files, id) || !Object.hasOwn(files[id], file)) throw Error();
  const here = Object.hasOwn(local, id);
  if (here) await requirePublic();
  // The version in the address keeps a cached older copy from being used after an update.
  const url = here ? local[id] + '?v=' + encodeURIComponent(files[id][file][0]) : gateway + id + '/' + file;
  const response = await fetch(url, {...options, signal:AbortSignal.timeout(30000)});
  if (response.status === 404 && !here) throw hidden;
  if (!response.ok) throw Error();
  const bytes = await response.arrayBuffer();
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  const actual = btoa(String.fromCharCode(...new Uint8Array(hash)));
  if (!Object.hasOwn(files, id) || !files[id][file]?.includes(actual)) throw Error();
  return new TextDecoder().decode(bytes);
}

const line = document.querySelector('[role=status]');
// Say that a slow answer is still being waited for. The limits above end the wait.
const slow = setTimeout(() => { line.textContent = '通信に時間がかかっています。このままお待ちください…'; }, 8000);

async function launch() {
  let html = await source('index.html');
  if (id === 'coin') {
    // Keep both historical URLs independent, including explicit index.html.
    const key = "'pococha-rights-v13:'+location.pathname";
    if (!html.includes(key)) throw Error();
    const suffix = location.pathname.endsWith('/index.html') ? 'index.html' : '';
    html = html.replace(key, "'pococha-rights-v13:/pococha-coin-calculator/" + suffix + "'");
  }
  // This legacy export embeds its old touch icon after the body starts.
  if (id === 'coin') html = html.replace(/<link rel="apple-touch-icon" href="data:image\/png;base64,[A-Za-z0-9+/=]+"\s*\/?>/i, '');
  // Some verified pages place the title in the body. Anchor to the head instead.
  const end = html.search(/<\/head>|<body\b/i);
  if (end >= 0 && html.slice(0,end).includes('<meta charset')) {
    const links = Array.from(document.querySelectorAll('link[data-home]'), node => node.outerHTML).join('');
    if (links) html = html.slice(0,end)
      .replace(/<link\b[^>]*\brel=["'](?:icon|apple-touch-icon|manifest)["'][^>]*>/gi, '')
      .replace(/<meta charset[^>]*>/i, meta => meta + links) + html.slice(end);
  }
  clearTimeout(slow);
  document.open();
  document.write(html);
  document.close();
  window.yoshiPortrait?.();
  // Optional and same-origin even when the tool sets a different base URL.
  import('./visitor-count.js').catch(() => {});
  window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
}

launch().catch(error => {
  clearTimeout(slow);
  line.textContent = error === hidden ? hidden.message :
    '配信状態を確認できません。時間をおいて、もう一度開いてください。';
  // Opened from the Home Screen there is no reload button, so offer one here.
  const again = document.querySelector('button[hidden]');
  if (again && error !== hidden) again.hidden = false;
});
