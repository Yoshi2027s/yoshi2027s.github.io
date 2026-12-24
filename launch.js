// SHA-256 (Base64) of the exact bytes the gateway may serve. The first value is
// the build for this hub. The second is the copy the gateway serves until it is
// switched to the first; remove it after the switch has been confirmed.
const files = {
  "coin": {
    "index.html": ["iQ+1U1ws3Ywj1XvROVRLkuSzW9RTGDfWzhdBITMfZSA=", "zGeB37SoMl04CFKpRjyha4b1lKRCoNC14J3DJRN9Vxk="]
  },
  "tagmaker": {
    "index.html": ["ST599QNZiTp7lYggNFG/Mtj2XhAsbH5eE8yXlBuzoCY=", "2h1yTnwF4xuT9S399dWONMuMQIXHUY5yNBY/pKU/IXM="]
  }
};
const id = document.body.dataset.tool;
const base = 'https://yoshi1012-play.freefreelife2000.chatgpt.site/' + id + '/';
const hidden = new Error('現在非公開です。');

async function source(file) {
  // Unknown tools and files are refused before any request is made.
  if (!Object.hasOwn(files, id) || !Object.hasOwn(files[id], file)) throw Error();
  const response = await fetch(base + file, {
    cache:'no-store', credentials:'omit', redirect:'error', signal:AbortSignal.timeout(30000)
  });
  if (response.status === 404) throw hidden;
  if (!response.ok) throw Error();
  const bytes = await response.arrayBuffer();
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  const actual = btoa(String.fromCharCode(...new Uint8Array(hash)));
  if (!Object.hasOwn(files, id) || !files[id][file]?.includes(actual)) throw Error();
  return new TextDecoder().decode(bytes);
}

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
  document.open();
  document.write(html);
  document.close();
  // Optional and same-origin even when the tool sets a different base URL.
  import('./visitor-count.js').catch(() => {});
  window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
}

launch().catch(error => {
  document.querySelector('[role=status]').textContent = error === hidden ? hidden.message :
    '配信状態を確認できません。時間をおいて再読み込みしてください。';
});
