(() => {
  const $ = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const root = document.documentElement;
  function theme(value) {
    root.dataset.theme = value === 'light' ? 'light' : 'dark';
    $('#theme').setAttribute('aria-label', value === 'light' ? '切换到深色' : '切换到浅色');
    window.dispatchEvent(new Event('palette'));
  }
  theme(root.dataset.theme);
  $('#theme').onclick = () => {
    theme(root.dataset.theme === 'dark' ? 'light' : 'dark');
    try { localStorage.setItem('spatic-theme', root.dataset.theme); } catch {}
  };
  window.addEventListener('pageshow', () => {
    try { theme(localStorage.getItem('spatic-theme') || root.dataset.theme); } catch {}
  });
  window.addEventListener('storage', e => { if (e.key === 'spatic-theme') theme(e.newValue); });
  const dialog = $('#auth');
  $('#login').onclick = () => dialog.showModal();
  dialog.onclick = e => { if (e.target === dialog || e.target.closest('a')) dialog.close(); };
  function menu(open) {
    $('#nav').classList.toggle('open', open);
    $('#menu').setAttribute('aria-expanded', String(open));
  }
  $('#menu').onclick = () => menu(!$('#nav').classList.contains('open'));
  document.addEventListener('click', e => { if (!e.target.closest('#menu')) menu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') menu(false); });

  // 厂商、显示名、模型 ID、每百万输入和输出价格、能力
  const models = [
    ['OpenAI','GPT-4o','gpt-4o',18,72,'通用 视觉'],
    ['Anthropic','Claude Sonnet 4','claude-sonnet-4',21,105,'推理 编程 视觉'],
    ['DeepSeek','DeepSeek V3','deepseek-chat',2,8,'通用 编程'],
    ['Google','Gemini 2.5 Pro','gemini-2.5-pro',9,72,'推理 视觉 编程'],
    ['Qwen','Qwen3 Max','qwen3-max',6,24,'通用 编程'],
    ['xAI','Grok 3','grok-3',21,105,'通用 推理'],
    ['OpenAI','GPT-4o mini','gpt-4o-mini',1.1,4.4,'通用 视觉'],
    ['DeepSeek','DeepSeek R1','deepseek-reasoner',4,16,'推理 编程'],
    ['Google','Gemini 2.5 Flash','gemini-2.5-flash',1.8,14,'通用 视觉']
  ];
  $('#vendor').insertAdjacentHTML('beforeend', [...new Set(models.map(m => m[0]))].map(v => `<option value="${v}">${v}</option>`).join(''));
  function filter() {
    const [query, vendor, cap, cost, order] = all('.filters > *').map(el => el.value || '');
    const items = models.filter(([brand,name,id,input,,skills]) =>
      `${brand} ${name} ${id}`.toLowerCase().includes(query.trim().toLowerCase()) &&
      (!vendor || brand === vendor) && skills.includes(cap) && (!cost || input <= Number(cost)));
    if (order) items.sort((a,b) => a[order] - b[order]);
    $('#total').textContent = `共 ${items.length} 个模型`;
    $('#results').innerHTML = items.map(([brand,name,id,input,output,skills]) => `<article class="card">
      <h3>${name}</h3><span>${skills.split(' ').join('　/　')}</span>
      <div class="row"><span>输入<b>¥${input}</b></span><span>输出<b>¥${output}</b></span></div>
      <a class="btn" href="#docs/${id}">查看接入代码</a></article>`).join('') || '<p>没有匹配的模型，请调整筛选条件。</p>';
  }
  $('.filters').oninput = filter;
  $('#reset').onclick = () => {
    $('#query').value = '';
    all('.filters select').forEach(el => el.selectedIndex = 0);
    filter();
  };
  filter();

  const url = 'https://api.spatic.cc/v1';
  const snippets = {
    Python: id => `import os
from openai import OpenAI

client = OpenAI(
    base_url="${url}",
    api_key=os.environ["SPATIC_API_KEY"]
)
response = client.chat.completions.create(
    model="${id}",
    messages=[{"role": "user", "content": "你好"}]
)
print(response.choices[0].message.content)`,
    'Node.js': id => `import OpenAI from 'openai';

const client = new OpenAI({
  baseURL: '${url}',
  apiKey: process.env.SPATIC_API_KEY
});
const response = await client.chat.completions.create({
  model: '${id}',
  messages: [{ role: 'user', content: '你好' }]
});
console.log(response.choices[0].message.content);`,
    cURL: id => `curl ${url}/chat/completions \\
  -H "Authorization: Bearer $SPATIC_API_KEY" \\
  -H 'Content-Type: application/json' \\
  -d '{
    "model": "${id}",
    "messages": [{"role":"user","content":"你好"}]
  }'`
  };
  let timer;
  async function copy(pre) {
    let message = '已复制示例代码';
    try { await navigator.clipboard.writeText(pre.textContent); }
    catch {
      const range = document.createRange();
      range.selectNodeContents(pre);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      try { if (!document.execCommand('copy')) throw Error(); }
      catch { message = '代码已选中，请手动复制'; }
    }
    $('#toast').textContent = message;
    $('#toast').hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => $('#toast').hidden = true, 2100);
  }
  for (const block of all('.example')) {
    block.innerHTML = `<div class="tabs">${Object.keys(snippets).map(lang => `<button>${lang}</button>`).join('')}<button aria-label="复制示例代码">复制</button></div>
      <pre tabindex="0"></pre><div class="row">选择模型<select aria-label="示例模型">${models.map(m => `<option value="${m[2]}">${m[1]}</option>`).join('')}</select></div>`;
    const buttons = [...block.querySelectorAll('button')];
    const pre = block.querySelector('pre');
    const select = block.querySelector('select');
    buttons.pop().onclick = () => copy(pre);
    let lang = 'Python';
    function update() {
      buttons.forEach(b => b.setAttribute('aria-pressed', String(b.textContent === lang)));
      pre.textContent = snippets[lang](select.value || models[0][2]);
    }
    buttons.forEach(b => b.onclick = () => { lang = b.textContent; update(); });
    select.onchange = update;
    update();
  }
  function route() {
    const [,page,id] = /^#(docs|models)(?:\/([^/]+))?$/.exec(location.hash) || ['', 'home'];
    all('.page').forEach(el => el.hidden = el.id !== page);
    all('nav a').forEach(a => {
      if (a.getAttribute('href') === '#' + page) a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    });
    document.title = {home:'Spatic',models:'Spatic · 模型与价格',docs:'Spatic · 接入文档'}[page];
    if (page === 'docs' && models.some(m => m[2] === id)) {
      const select = $('#docs .example select');
      select.value = id;
      select.onchange();
    }
    if (location.hash === '#connect') $('#connect').scrollIntoView();
    else window.scrollTo(0,0);
  }
  window.addEventListener('hashchange', route);
  route();
})();

