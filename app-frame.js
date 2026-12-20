// Only the two public Sites with a live catalog entry run inside a frame.
(async () => {
  const frame = document.querySelector('iframe');
  const info = document.querySelector('[role=status]');
  const id = document.body.dataset.tool;
  const answers = id === 'challenge';
  const entry = answers ? 'answers' : 'comments-library';
  const target = new URL(answers ? 'https://pococha-challenge.freefreelife2000.chatgpt.site/'
    : 'https://pococha-comment-library.freefreelife2000.chatgpt.site/');
  if (answers) {
    const input = new URLSearchParams(location.search);
    function pass(key, rule) {
      const values = input.getAll(key);
      if (values.length === 1 && rule.test(values[0])) target.searchParams.set(key, values[0]);
    }
    pass('event', /^[a-z0-9-]{1,64}$/);
    pass('month', /^[0-9]{4}-(0[1-9]|1[0-2])$/);
  }
  try {
    const r = await fetch('https://pococha-comment-access.freefreelife2000.chatgpt.site/api/catalog', {
      cache:'no-store', credentials:'omit', redirect:'error', signal:AbortSignal.timeout(12000)
    });
    if (!r.ok) throw Error();
    const rows = (await r.json()).tools.filter(t => t.id === entry);
    if (rows.length !== 1 || rows[0].enabled !== true || rows[0].available !== true) {
      info.textContent = '現在このツールは利用できません。';
      return;
    }
    frame.addEventListener('load', () => { document.querySelector('main').hidden = true; }, {once:true});
    frame.src = target.href;
    frame.hidden = false;
    window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
  } catch {
    info.textContent = '公開状態を確認できません。通信を確認して再読み込みしてください。';
  }
})();
