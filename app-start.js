// The worker only covers this launcher directory. No cached app is used on denial.
(async () => {
  const info = document.querySelector('[role=status]');
  const showError = () => {
    info.textContent = '起動できませんでした。通信とブラウザーの保存設定を確認して、再読み込みしてください。';
    document.getElementById('original').hidden = false;
  };
  try {
    if (!navigator.serviceWorker) throw Error();
    const worker = navigator.serviceWorker;
    // Wait for the worker that knows this release's approved files.
    const url = new URL('app-worker.js', location.href);
    const {tool, workerVersion} = document.body.dataset;
    if (tool === 'daily-items' && workerVersion) url.searchParams.set('v', workerVersion);
    const script = url.href;
    const ready = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error()), 20000);
      function check() {
        if (worker.controller?.scriptURL !== script) return;
        clearTimeout(timer);
        worker.removeEventListener('controllerchange', check);
        resolve();
      }
      worker.addEventListener('controllerchange', check);
      worker.register(script, {scope:'./',updateViaCache:'none'}).then(check, reject);
    });
    await ready;
    const r = await fetch('./_start', {cache:'no-store',redirect:'error',credentials:'omit'});
    if (r.status === 404) {
      info.textContent = '現在このツールは利用できません。';
      return;
    }
    if (r.status !== 200) throw Error();
    const bytes = await r.arrayBuffer();
    const sum = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
    if (btoa(String.fromCharCode(...sum)) !== document.body.dataset.pin) throw Error();
    let html = new TextDecoder().decode(bytes);
    // Keep the shell's local icons when verified HTML replaces the whole document.
    const end = html.search(/<\/head>|<body\b|<style\b|<script\b/i); // Log omits head and body tags.
    if (end >= 0 && html.slice(0,end).includes('</title>')) {
      const links = Array.from(document.querySelectorAll('link[data-home]'), node => node.outerHTML).join('');
      if (links) html = html.slice(0,end)
        .replace(/<link\b[^>]*\brel=["'](?:icon|apple-touch-icon|manifest)["'][^>]*>/gi, '')
        .replace('</title>', () => '</title>' + links) + html.slice(end);
    }
    document.open();
    document.write(html);
    document.close();
    window.yoshiPortrait?.();
    import('./visitor-count.js?v=2').catch(() => {});
    window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
  } catch { showError(); }
})();
