// Only requests within the tool's own scope can reach the approved, public assets.
const files = {
  "index.html": "xGxS16hvgNCYO9yCDaKXrt3p5chQ7I97r7KxZ+OA4z0=",
  "manifest.webmanifest": "AOnUlrG8SlZ0c+Z8QQlNVElyyXwq2tBJu93hKhmxTe0=",
  "version.json": "zW/lVlA3iGFlW6pE+Q/KRjaYgO+J0VsCXxahtepzpzk=",
  "icons/apple-touch-icon.png": "ZKCKzzJqDuFFZ/2FeCdQUdlEOtk2mgZDDP8fLQvEabs=",
  "icons/icon-192.png": "cMV+/0xBjIqE514ABmV05vRpJTBUl1sHsyyGrzQiZnE=",
  "icons/icon-512.png": "v6TDzggjDqVpDLeLVWGhUothl0Q4h7m4LcS6Aem8gOo=",
  "calendar.cfbec34f7491.js": "z77DT3SR/5t0hhndjoELRPNIWAmGllArSh8be5xnyTQ=",
  "coins.8409f7c2ae27.js": "hAn3wq4na87AelqcbPr2k6oxMuOft0XeGN5OQTWstWI=",
  "favicon.003b5bb4a9b1.svg": "ADtbtKmxzNnAy5SMqZRM1PVysZrnlnYa2vU5ylE6guk=",
  "app.2ae259641fea.js": "KuJZZB/q4uG0LbvmAk/Xk34IwdUR5Jp1HcwRuJnvgVM=",
  "design.90bbed2f9223.css": "kLvtL5IjcpdCNkpPOklwttwkl09RrcAFHQnxZ4Q4PWs=",
  "private.8d9f0a2cc263.js": "jZ8KLMJj1MiV4vyEIKbxBjeByiENc52oLF07Bxtxooc=",
  "rows.ace2d55cf924.js": "rOLVXPkknIzIZAhReVegpmFySV3ihz/bMJBM7+WuRBE="
};
const root = new URL(self.registration.scope);
const path = 'https://yoshi1012-play.freefreelife2000.chatgpt.site/_launch/' + "log" + '/';
const types = {js:'text/javascript', css:'text/css', svg:'image/svg+xml', png:'image/png',
  webmanifest:'application/manifest+json', json:'application/json', txt:'text/plain', html:'application/octet-stream'};
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

async function approved(name) {
  try {
    const response = await fetch(path + name, {
      credentials:'omit', redirect:'error', cache:'no-store', referrerPolicy:'no-referrer',
      signal:AbortSignal.timeout(30000)
    });
    if (response.status === 404) return new Response(null, {status:404});
    if (response.status !== 200) throw Error();
    const bytes = await response.arrayBuffer();
    const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    if (btoa(String.fromCharCode(...sum)) !== files[name]) throw Error();
    return new Response(bytes, {headers:{
      'Cache-Control':'no-store', 'Content-Type':types[name.split('.').pop()],
      'X-Content-Type-Options':'nosniff', 'Cross-Origin-Resource-Policy':'same-origin'
    }});
  } catch {
    return new Response(null,{status:503});
  }
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || req.mode === 'navigate' || !req.url.startsWith(root.href)) return;
  const file = new URL(req.url).pathname.slice(root.pathname.length);
  if (file === 'index.html') return;
  const name = file === '_start' ? 'index.html' : file;
  if (Object.hasOwn(files,name)) event.respondWith(approved(name));
});
