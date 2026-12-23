// Only requests within the tool's own scope can reach the approved, public assets.
const files = {
  "index.html": "/kZ+fdH6b5FS7ED8+RLsnv0veN/xZqJ2ORPKB+54F34=",
  "style.css": "rf2OnXmhaJY/xHmDID50ZBxnUqHSCFpoRFuffsdMbxg=",
  "app.js": "klKLL4+WVlCC90icqL2fPomEwaRXO0wIEryADE0TImU=",
  "illustration.svg": "b64RNfS9IfV5AaXB0gf55TDHkemvMZf0MT8ZcX188xA=",
  "ocr.js": "XePyWfRmByGKzcYrBWQpczgS2tuButmOSsuDj+QdvQY=",
  "worker.js": "sd+8jQ8++kyv7rX7Bd40eQ28w32fk5Ip3rwN47zlGKk=",
  "review.js": "LBDH8WvZOIan+2b6BkQ9d7M3VTkaQ+lor8MPPBYHpdQ=",
  "model.js": "3x1Chzaab9CeQTcMrZyUzBOeKvxYsicC5JfbwQnBR3o=",
  "book.js": "67cjOxPKW4HSvu/VH8objeO65jeqM4XGiVZ2dMXPM6Y=",
  "stats.js": "vqV2WRzDr4XOhF7vC/0cIVPBnJkwS3Gnit/doAtArQk=",
  "ocr-engine.js": "AAwn2c0N72Vfd7NscqOJwKsTeTqjHLTXqrVtCcCvvH4=",
  "ocr-worker.js": "V2t99+M5PhN+UYSTV8mttT/nrBu2m/oGzz1hUg8YLG0=",
  "ocr-core.js": "7vX4svjiDhUGgLIK2uxKYLq6/uOtvoqUWDyB/uRuhoA=",
  "jpn.txt": "e1KKQmvMeLIulS6+91ZxvSwMCB9p3nEE48JhD9ewg2E=",
  "eng.txt": "OWueo4x7xInN/D5AXoxXKyCtFmdb8V8ZGyYYB4NKdrU=",
  "licenses.txt": "X3fkFk3wUNpJvN7zMesl+6nLBKggweuHpvy4w1sk1B0="
};
const root = new URL(self.registration.scope);
const path = 'https://yoshi1012-play.freefreelife2000.chatgpt.site/_launch/' + "daily-items" + '/';
const types = {js:'text/javascript', css:'text/css', svg:'image/svg+xml', png:'image/png',
  webmanifest:'application/manifest+json', json:'application/json', txt:'text/plain', html:'application/octet-stream'};
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

async function approved(name) {
  try {
    const response = await fetch(path + name, {
      credentials:'omit', redirect:'error', cache:'no-store', referrerPolicy:'no-referrer',
      signal:AbortSignal.timeout(/^ocr-|\.txt$/.test(name)?150000:30000)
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
