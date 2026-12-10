'use strict';
const app = document.getElementById('app');
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- lưu trữ (localStorage, có try/catch) ---------- */
const KEY = 'mkt.v1';
let mem = { done: {}, drafts: {}, ice: [], lang: 'vi' };
function load() { try { const r = JSON.parse(localStorage.getItem(KEY)); if (r) mem = { ...mem, ...r }; } catch (e) {} }
function save() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) {} }
load();

/* ---------- dữ liệu ---------- */
let INDEX = null;
const cache = {};
async function getIndex() {
  if (!INDEX) INDEX = await (await fetch('data/index.json')).json();
  return INDEX;
}
async function getSkill(name) {
  if (!cache[name]) {
    const r = await fetch(`data/skills/${encodeURIComponent(name)}.json`);
    if (!r.ok) throw new Error('not found');
    cache[name] = await r.json();
  }
  return cache[name];
}
// Chọn bản tiếng Việt nếu có và người học đang bật tiếng Việt
const view = (e) => (mem.lang !== 'en' && e.vi) ? { ...e.vi, vi: true } : { prompt: e.prompt, expected: e.expected, assertions: e.assertions, vi: false };
const meta = (name) => INDEX.skills.find((s) => s.name === name);

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 1800);
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('Đã sao chép'); }
  catch (e) {
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta);
    ta.select(); document.execCommand('copy'); ta.remove(); toast('Đã sao chép');
  }
}

/* ---------- định tuyến ---------- */
async function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean).map(decodeURIComponent);
  const [a, b, c, d] = parts;
  $$('.top nav a').forEach((l) => l.classList.toggle('on', l.dataset.nav === (a === 'skill' ? 'skills' : a === 'do' || a === 'random' ? 'practice' : a)));
  const toTop = () => window.scrollTo(0, 0);
  toTop();
  try {
    await getIndex();
    if (!a) await home();
    else if (a === 'skills') await library();
    else if (a === 'skill') await skillPage(b, c, d);
    else if (a === 'practice') await practiceHome();
    else if (a === 'do') await exercise(b, Number(c));
    else if (a === 'random') return randomPick();
    else if (a === 'tools') await tools();
    else if (a === 'progress') await progress();
    else app.innerHTML = '<header class="page-head"><h1>Không tìm thấy trang</h1><p class="lead"><a href="#/">Về trang chủ</a></p></header>';
    toTop();
  } catch (e) {
    console.error(e);
    app.innerHTML = '<h1>Có lỗi khi tải dữ liệu</h1><p class="muted">Hãy chạy <code>node site/build.mjs</code> rồi mở site qua một máy chủ tĩnh (không mở thẳng file).</p>';
  }
}
window.addEventListener('hashchange', route);
route();

const doneCount = (name) => Object.keys(mem.done).filter((k) => k.startsWith(name + '#')).length;
const totalEvals = () => INDEX.skills.reduce((n, s) => n + s.evals, 0);

/* ---------- biểu tượng & thành phần dùng chung ---------- */
const SVG = (d) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  conv: SVG('<path d="M3 4h18l-7 8.5V19l-4 2v-8.5z"/>'),
  seo: SVG('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>'),
  ads: SVG('<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>'),
  chan: SVG('<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m8.2 10.8 7.6-3.6M8.2 13.2l7.6 3.6"/>'),
  strat: SVG('<path d="M5 21V4M5 4h12l-2.5 4L17 12H5"/>'),
  grow: SVG('<path d="m3 17 6-6 4 4 8-8M15 7h6v6"/>'),
  read: SVG('<path d="M4 4h6a3 3 0 0 1 2 1 3 3 0 0 1 2-1h6v15h-6a3 3 0 0 0-2 1 3 3 0 0 0-2-1H4z"/><path d="M12 5v15"/>'),
  scene: SVG('<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM9 12h6M9 16h4"/>'),
  write: SVG('<path d="m4 20 1-4L17 4l3 3L8 19z"/><path d="m14 7 3 3"/>'),
  check: SVG('<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'),
  flask: SVG('<path d="M9 3h6M10 3v6L5 19a1.5 1.5 0 0 0 1.4 2h11.2A1.5 1.5 0 0 0 19 19l-5-10V3"/><path d="M7.5 15h9"/>'),
  calc: SVG('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h2M12 12h2M8 16h2M12 16h2"/>'),
  star: SVG('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'),
  dice: SVG('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 9h.01M15 9h.01M9 15h.01M15 15h.01M12 12h.01"/>'),
};
const catOf = (id) => INDEX.cats.find((c) => c[0] === id) || INDEX.cats[0];
const ring = (pct, size = 64, stroke = 7) => {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, h = size / 2;
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${Math.round(pct)}%"><circle class="ring-bg" cx="${h}" cy="${h}" r="${r}" fill="none" stroke-width="${stroke}"/><circle class="ring-fg" cx="${h}" cy="${h}" r="${r}" fill="none" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.min(100, pct) / 100)}" transform="rotate(-90 ${h} ${h})"/></svg>`;
};

/* ---------- trang chủ ---------- */
function home() {
  const total = totalEvals();
  const done = Object.keys(mem.done).length;
  const steps = [
    ['read', 'Đọc bài', 'Mỗi skill là một bài học gọn, có khung phân tích và ví dụ.'],
    ['scene', 'Nhận tình huống', 'Đề thực tế: trang không ra đơn, quảng cáo đắt, email không ai mở...'],
    ['write', 'Viết câu trả lời', 'Tự viết trước khi xem tiêu chí. Bài của bạn lưu ngay trên máy.'],
    ['check', 'Tự chấm', 'Tick từng tiêu chí bạn đã đáp ứng và thấy ngay mình bỏ sót gì.'],
  ];
  const tools = [
    ['flask', 'Cỡ mẫu A/B test', 'Cần bao nhiêu khách và bao nhiêu ngày để kết luận được.'],
    ['calc', 'CAC, ROAS, LTV', 'Kiểm tra sức khỏe tài chính của kênh bạn đang chạy.'],
    ['star', 'Chấm điểm ý tưởng ICE', 'Xếp thứ tự những thứ nên thử trước.'],
  ];
  app.innerHTML = `
  <section class="hero">
    <div class="hero-text">
      <span class="eyebrow">Phòng tập cho người làm marketing</span>
      <h1>Học marketing bằng cách <span class="mark">làm</span>, không chỉ đọc.</h1>
      <p class="lead">${INDEX.skills.length} skill và ${total} tình huống thực tế, đều đã có tiếng Việt. Viết câu trả lời của riêng bạn rồi so với tiêu chí của chuyên gia.</p>
      <div class="row hero-cta">
        <a class="btn lg" href="#/random">${IC.dice}Làm một bài ngẫu nhiên</a>
        <a class="btn lg ghost" href="#/skills">Xem thư viện skill</a>
      </div>
      ${done ? `<p class="muted small hero-note">Bạn đã làm ${done}/${total} bài. <a href="#/progress">Xem tiến độ</a></p>` : ''}
    </div>
    <div class="hero-card" aria-hidden="true">
      <div class="hc-bar"><i></i><i></i><i></i><span>Đề luyện tập</span></div>
      <div class="hc-scn">Trang đích có 5.000 lượt truy cập mỗi tháng từ Google Ads nhưng chỉ 1,2% đăng ký dùng thử. Mình nên sửa gì trước?</div>
      <ul class="hc-list">
        <li class="ok"><b></b>Xác định mục tiêu chuyển đổi</li>
        <li class="ok"><b></b>Nhận ra thông điệp quảng cáo chưa khớp trang đích</li>
        <li class="ok"><b></b>Phân tích tiêu đề và nút CTA</li>
        <li><b></b>Đề xuất 2-3 phương án tiêu đề</li>
      </ul>
      <div class="hc-foot"><span>3/4 tiêu chí</span><div class="bar"><i style="width:75%"></i></div></div>
    </div>
  </section>

  <div class="stats">
    <div><b>${INDEX.skills.length}</b><span>skill marketing</span></div>
    <div><b>${total}</b><span>tình huống thực tế</span></div>
    <div><b>3</b><span>công cụ tính nhanh</span></div>
    <div><b>100%</b><span>có tiếng Việt</span></div>
  </div>

  <h2 class="sec">Học theo 4 bước</h2>
  <div class="steps">
    ${steps.map(([i, t, d], n) => `<div class="step"><span class="icon-tile">${IC[i]}</span><span class="step-n">0${n + 1}</span><h3>${t}</h3><p>${d}</p></div>`).join('')}
  </div>

  <h2 class="sec">Chọn nhóm để bắt đầu</h2>
  <div class="grid cats">
    ${INDEX.cats.map(([id, name, desc]) => {
      const list = INDEX.skills.filter((s) => s.cat === id);
      const ev = list.reduce((n, s) => n + s.evals, 0);
      return `<a class="card cat c-${id}" href="#/skills?cat=${id}" data-cat="${id}">
        <span class="icon-tile">${IC[id]}</span>
        <h3>${esc(name)}</h3><p>${esc(desc)}</p>
        <p class="chips-row"><span class="tag">${list.length} skill</span><span class="tag soft">${ev} đề</span></p></a>`;
    }).join('')}
  </div>

  <h2 class="sec">Công cụ tính nhanh</h2>
  <div class="grid">
    ${tools.map(([i, t, d]) => `<a class="card tool" href="#/tools"><span class="icon-tile sm">${IC[i]}</span><div><h3>${t}</h3><p>${d}</p></div></a>`).join('')}
  </div>

  <div class="cta-band">
    <div><h2>Sẵn sàng làm bài đầu tiên?</h2><p>Mất khoảng 10 phút. Không cần đăng ký, mọi thứ nằm trong trình duyệt của bạn.</p></div>
    <a class="btn lg light" href="#/random">Bắt đầu ngay</a>
  </div>`;
  $$('[data-cat]').forEach((el) => el.addEventListener('click', () => { libCat = el.dataset.cat; }));
}

/* ---------- thư viện ---------- */
let libCat = 'all', libQ = '';
function library() {
  const fromHash = (location.hash.match(/cat=(\w+)/) || [])[1];
  if (fromHash) libCat = fromHash;
  app.innerHTML = `
    <header class="page-head">
      <h1>Thư viện skill</h1>
      <p class="lead">Mỗi skill là một bài học. Bài giảng, đề và tiêu chí đều có tiếng Việt; tài liệu tham khảo kèm theo vẫn là bản gốc tiếng Anh.</p>
    </header>
    <div class="searchbox"><span aria-hidden="true">${IC.seo}</span><input type="search" id="q" placeholder="Tìm skill: giá, email, SEO, popup..." value="${esc(libQ)}" aria-label="Tìm skill"></div>
    <div class="chips" id="chips"></div>
    <p class="muted small" id="count"></p>
    <div class="grid" id="list"></div>`;
  const chips = [['all', 'Tất cả'], ...INDEX.cats.map((c) => [c[0], c[1]])];
  const draw = () => {
    $('#chips').innerHTML = chips.map(([id, n]) => `<button class="chip ${id !== 'all' ? 'c-' + id : ''} ${libCat === id ? 'on' : ''}" data-id="${id}">${esc(n)}</button>`).join('');
    const q = libQ.trim().toLowerCase();
    const list = INDEX.skills.filter((s) => (libCat === 'all' || s.cat === libCat) &&
      (!q || (s.title + ' ' + s.summary + ' ' + s.name + ' ' + s.description).toLowerCase().includes(q)));
    $('#count').textContent = `${list.length} skill`;
    $('#list').innerHTML = list.map((s) => {
      const d = doneCount(s.name);
      return `<a class="card skill c-${s.cat}" href="#/skill/${s.name}">
        <span class="icon-tile sm">${IC[s.cat]}</span>
        <h3>${esc(s.title)}</h3>
        <p>${esc(s.summary)}</p>
        <div class="card-foot"><span class="tag soft">${s.evals} đề</span>${d ? `<span class="tag ok">đã làm ${d}</span>` : ''}</div>
        ${d ? `<div class="bar"><i style="width:${Math.round(d / s.evals * 100)}%"></i></div>` : ''}
      </a>`;
    }).join('') || '<p class="muted">Không có skill nào khớp.</p>';
    $$('#chips .chip').forEach((b) => b.onclick = () => { libCat = b.dataset.id; draw(); });
  };
  $('#q').oninput = (e) => { libQ = e.target.value; draw(); };
  draw();
}

/* ---------- trang một skill ---------- */
function mdToHtml(md, name) {
  const box = document.createElement('div');
  box.innerHTML = marked.parse(md);
  $$('a', box).forEach((a) => {
    const h = a.getAttribute('href') || '';
    let m;
    if (/^https?:/.test(h)) { a.target = '_blank'; a.rel = 'noopener'; }
    else if ((m = h.match(/^(?:\.\/)?references\/([\w.-]+\.md)/))) a.href = `#/skill/${name}/ref/${m[1]}`;
    else if ((m = h.match(/^\.\.\/([\w-]+)\//)) && meta(m[1])) a.href = `#/skill/${m[1]}`;
    else if (!h.startsWith('#')) { a.removeAttribute('href'); }
  });
  return box.innerHTML;
}

async function skillPage(name, tab, file) {
  const m = meta(name);
  if (!m) { app.innerHTML = '<h1>Không có skill này</h1><p><a href="#/skills">Về thư viện</a></p>'; return; }
  app.innerHTML = '<p class="muted">Đang tải...</p>';
  const s = await getSkill(name);
  const tabs = [['', 'Bài học'], ['practice', `Luyện tập (${s.evals.length})`]];
  if (s.refs.length) tabs.splice(1, 0, ['ref', `Tài liệu tham khảo (${s.refs.length})`]);
  const cur = tab || '';
  let body = '';
  if (cur === '') {
    const useVi = mem.lang !== 'en' && s.bodyVi;
    body = `${s.bodyVi ? `<p class="small"><button class="btn sm ghost" id="lessonLang">${useVi ? 'Xem bản gốc tiếng Anh' : 'Xem bản tiếng Việt'}</button></p>` : ''}<div class="prose">${mdToHtml(useVi ? s.bodyVi : s.body, name)}</div>`;
  }
  else if (cur === 'ref') {
    if (file) {
      const r = s.refs.find((x) => x.file === file);
      body = r ? `<p class="small"><a href="#/skill/${name}/ref">← Danh sách tài liệu</a></p><div class="prose">${mdToHtml(r.body, name)}</div>` : '<p>Không có tài liệu này.</p>';
    } else body = s.refs.map((r) => `<a class="list-row" href="#/skill/${name}/ref/${r.file}"><div class="t"><b>${esc(r.file)}</b></div><span>→</span></a>`).join('');
  } else {
    body = s.evals.map((e) => {
      const d = mem.done[`${name}#${e.id}`];
      return `<a class="list-row" href="#/do/${name}/${e.id}">
        <div class="t"><div>${esc(view(e).prompt)}</div></div>
        ${d ? `<span class="tag ok">${d.score}/${d.total}</span>` : '<span class="tag">Chưa làm</span>'}</a>`;
    }).join('') || '<p class="muted">Skill này chưa có đề.</p>';
  }
  app.innerHTML = `
    <div class="c-${m.cat}">
    <p class="crumbs"><a href="#/skills">Thư viện</a> › ${esc(catOf(m.cat)[1])}</p>
    <header class="skill-head"><span class="icon-tile lg">${IC[m.cat]}</span><div><h1>${esc(m.title)}</h1>
    <p class="lead">${esc(m.summary)}</p>
    <p class="chips-row"><span class="tag">${esc(catOf(m.cat)[1])}</span><span class="tag soft">${s.evals.length} đề</span><span class="tag soft"><code>${esc(name)}</code>${m.version ? ' · v' + esc(m.version) : ''}</span></p></div></header></div>
    <div class="tabs">${tabs.map(([t, n]) => `<a href="#/skill/${name}${t ? '/' + t : ''}" class="${(t === cur) ? 'on' : ''}">${esc(n)}</a>`).join('')}</div>
    ${body}`;
  const lb = $('#lessonLang');
  if (lb) lb.onclick = () => { mem.lang = mem.lang === 'en' ? 'vi' : 'en'; save(); skillPage(name, tab, file); };
}

/* ---------- luyện tập ---------- */
function practiceHome() {
  const total = totalEvals(), done = Object.keys(mem.done).length;
  const pct = total ? done / total * 100 : 0;
  app.innerHTML = `
    <header class="page-head split">
      <div>
        <h1>Luyện tập</h1>
        <p class="lead">Chọn một skill để làm các đề của nó, hoặc để mình chọn một đề ngẫu nhiên chưa làm.</p>
        <a class="btn lg" href="#/random">${IC.dice}Bài ngẫu nhiên chưa làm</a>
      </div>
      <div class="ring-box">${ring(pct, 96, 9)}<div><b>${done}/${total}</b><span>bài đã làm</span></div></div>
    </header>
    ${INDEX.cats.map(([id, n]) => `
      <h2 class="sec cat-h c-${id}"><span class="icon-tile sm">${IC[id]}</span>${esc(n)}</h2>
      <div class="grid">${INDEX.skills.filter((s) => s.cat === id).map((s) => {
        const d = doneCount(s.name);
        return `<a class="card skill c-${id}" href="#/skill/${s.name}/practice">
          <h3>${esc(s.title)}</h3>
          <div class="bar"><i style="width:${s.evals ? Math.round(d / s.evals * 100) : 0}%"></i></div>
          <p class="small">${d}/${s.evals} bài</p>
        </a>`;
      }).join('')}</div>`).join('')}`;
}

async function randomPick() {
  const pool = [];
  INDEX.skills.forEach((s) => { for (let i = 1; i <= s.evals; i++) if (!mem.done[`${s.name}#${i}`]) pool.push([s.name, i]); });
  if (!pool.length) { app.innerHTML = '<header class="page-head"><h1>Bạn đã làm hết rồi!</h1><p class="lead">Đủ mọi đề. <a href="#/progress">Xem tiến độ</a></p></header>'; return; }
  // id trong eval có thể không bắt đầu từ 1 -> nạp skill rồi chọn id thật
  const [name] = pool[Math.floor(Math.random() * pool.length)];
  const s = await getSkill(name);
  const left = s.evals.filter((e) => !mem.done[`${name}#${e.id}`]);
  const e = (left.length ? left : s.evals)[Math.floor(Math.random() * (left.length || s.evals.length))];
  location.replace(`#/do/${name}/${e.id}`);
}

function buildPrompt(s, e, draft, withAnswer) {
  const m = meta(s.name);
  let t = `Mình đang luyện marketing. Hãy dùng skill "${s.name}" (${m.title}).\n\nTình huống (gốc tiếng Anh):\n${e.prompt}\n`;
  if (withAnswer) {
    t += `\nBài làm của mình:\n${draft || '(mình chưa viết gì)'}\n\nHãy chấm bài của mình theo các tiêu chí dưới đây: tiêu chí nào đạt, chưa đạt, vì sao, rồi chỉ ra 3 chỗ nên sửa trước. Trả lời bằng tiếng Việt.\n`;
    t += e.assertions.map((a) => `- ${a}`).join('\n');
  } else {
    t += '\nHãy làm bài này như một chuyên gia theo đúng quy trình của skill, rồi giải thích bằng tiếng Việt vì sao bạn chọn như vậy.';
  }
  return t;
}

const verdict = (p) => p >= 80 ? ['Rất tốt', 'Bạn đã bao quát gần hết những gì chuyên gia sẽ làm.']
  : p >= 50 ? ['Khá rồi', 'Đã có nền tốt. Đọc những tiêu chí chưa tick để biết còn thiếu gì.']
  : p > 0 ? ['Còn chỗ để học', 'Không sao. Xem hướng đi mẫu rồi thử viết lại một lần nữa.']
  : ['Chưa chấm', 'Tick những tiêu chí bài của bạn đã đáp ứng.'];

async function exercise(name, id) {
  const m = meta(name);
  if (!m) return route404();
  const s = await getSkill(name);
  const idx = s.evals.findIndex((x) => x.id === id);
  if (idx < 0) return route404();
  const e = s.evals[idx];
  const k = `${name}#${id}`;
  const prev = mem.done[k];
  const checked = new Set(prev ? prev.checked : []);
  const next = s.evals[idx + 1];
  const v = view(e);
  const n = v.assertions.length;
  app.innerHTML = `
    <div class="ex c-${m.cat}">
    <p class="crumbs"><a href="#/skills">Thư viện</a> › <a href="#/skill/${name}/practice">${esc(m.title)}</a></p>
    <header class="ex-head">
      <span class="icon-tile">${IC[m.cat]}</span>
      <div><h1>${esc(m.title)}</h1><p class="muted small">Đề ${idx + 1} trên ${s.evals.length}</p></div>
    </header>
    <ol class="stepbar" aria-label="Các bước">
      <li class="on" id="st1"><b>1</b>Đọc đề</li><li id="st2"><b>2</b>Viết câu trả lời</li><li id="st3"><b>3</b>Tự chấm</li>
    </ol>
    <div class="scenario"><span class="q" aria-hidden="true">“</span>${esc(v.prompt)}</div>
    <div class="row sm-gap">${e.vi ? `<button class="btn sm ghost" id="lang">${v.vi ? 'Xem bản gốc tiếng Anh' : 'Xem bản tiếng Việt'}</button>` : `<button class="btn sm ghost" id="cpTr">Sao chép nhờ Claude dịch & giải thích</button>`}
      <a class="btn sm ghost" href="#/skill/${name}">Đọc lại bài học</a></div>
    <h3>Câu trả lời của bạn</h3>
    <textarea id="draft" placeholder="Viết ra: bạn sẽ chẩn đoán gì, hỏi thêm gì, đề xuất gì và theo thứ tự nào..."></textarea>
    <p class="small muted">Tự lưu trên máy bạn.</p>
    <div class="row"><button class="btn lg" id="reveal">Xem tiêu chí để tự chấm</button></div>
    <div id="rubric" hidden>
      <h3>Tự chấm: bài của bạn có đáp ứng không?</h3>
      <div class="scorebox"><div id="ringBox"></div><div><b id="vt"></b><p id="vd" class="muted"></p><span class="small muted" id="sc"></span></div></div>
      <div id="checks">${v.assertions.map((a, i) => `<label class="check ${checked.has(i) ? 'done' : ''}"><input type="checkbox" data-i="${i}" ${checked.has(i) ? 'checked' : ''}><span class="box" aria-hidden="true"></span><span>${esc(a)}</span></label>`).join('')}</div>
      <div class="row" style="margin-top:14px"><button class="btn" id="saveBtn">Lưu kết quả</button></div>
      <details><summary>Hướng đi mẫu của chuyên gia</summary><p style="white-space:pre-wrap">${esc(v.expected)}</p></details>
      <div class="row sm-gap">
        <button class="btn sm ghost" id="cpGrade">Sao chép: nhờ Claude chấm bài của mình</button>
        <button class="btn sm ghost" id="cpDo">Sao chép: nhờ Claude làm thử bài này</button>
      </div>
      <div class="row" style="margin-top:22px">
        ${next ? `<a class="btn lg" href="#/do/${name}/${next.id}">Đề tiếp theo →</a>` : ''}
        <a class="btn lg ghost" href="#/random">${IC.dice}Bài ngẫu nhiên</a>
      </div>
    </div></div>`;
  const ta = $('#draft');
  ta.value = mem.drafts[k] || '';
  const setStep = (st) => { ['st1', 'st2', 'st3'].forEach((x, i) => { $('#' + x).className = i + 1 < st ? 'done' : i + 1 === st ? 'on' : ''; }); };
  const rub = $('#rubric');
  const refreshStep = () => setStep(!rub.hidden ? 3 : ta.value.trim() ? 2 : 1);
  ta.oninput = () => { mem.drafts[k] = ta.value; save(); refreshStep(); };
  const upd = () => {
    const p = n ? checked.size / n * 100 : 0, [t, d] = verdict(p);
    $('#ringBox').innerHTML = `<div class="ring-wrap">${ring(p, 92, 9)}<span>${Math.round(p)}%</span></div>`;
    $('#vt').textContent = t; $('#vd').textContent = d;
    $('#sc').textContent = `${checked.size}/${n} tiêu chí đạt`;
  };
  upd();
  if (prev) rub.hidden = false;
  refreshStep();
  $('#reveal').onclick = () => { rub.hidden = false; $('#reveal').hidden = true; refreshStep(); rub.scrollIntoView({ behavior: 'smooth' }); };
  if (prev) $('#reveal').hidden = true;
  $$('#checks input').forEach((c) => c.onchange = () => {
    const i = Number(c.dataset.i);
    c.checked ? checked.add(i) : checked.delete(i);
    c.closest('.check').classList.toggle('done', c.checked);
    upd();
  });
  $('#saveBtn').onclick = () => {
    mem.done[k] = { score: checked.size, total: n, checked: [...checked], at: Date.now() };
    save(); toast('Đã lưu kết quả');
  };
  if ($('#lang')) $('#lang').onclick = () => { mem.lang = v.vi ? 'en' : 'vi'; save(); exercise(name, id); };
  if ($('#cpTr')) $('#cpTr').onclick = () => copy(`Hãy dịch tình huống marketing sau sang tiếng Việt, giải thích các thuật ngữ khó, rồi nói ngắn gọn bài này đang kiểm tra kỹ năng gì:\n\n${e.prompt}`);
  $('#cpGrade').onclick = () => copy(buildPrompt(s, e, ta.value, true));
  $('#cpDo').onclick = () => copy(buildPrompt(s, e, '', false));
}
function route404() { app.innerHTML = '<header class="page-head"><h1>Không tìm thấy</h1><p class="lead"><a href="#/practice">Về trang luyện tập</a></p></header>'; }

/* ---------- tiến độ ---------- */
function progress() {
  const total = totalEvals();
  const items = Object.entries(mem.done);
  const pts = items.reduce((n, [, v]) => n + v.score, 0);
  const max = items.reduce((n, [, v]) => n + v.total, 0);
  const pct = max ? Math.round(pts / max * 100) : 0;
  const tried = INDEX.skills.filter((s) => doneCount(s.name) > 0).length;
  app.innerHTML = `
    <header class="page-head"><h1>Tiến độ của bạn</h1><p class="lead">Mọi thứ nằm trong trình duyệt này, không gửi đi đâu.</p></header>
    <div class="stat-cards">
      <div class="card big"><div class="ring-wrap">${ring(total ? items.length / total * 100 : 0, 92, 9)}<span>${items.length}</span></div><div><b>${items.length}/${total}</b><span>bài đã làm</span></div></div>
      <div class="card big"><div class="ring-wrap">${ring(pct, 92, 9)}<span>${pct}%</span></div><div><b>${pct}%</b><span>tiêu chí đạt trung bình</span></div></div>
      <div class="card big"><div class="ring-wrap">${ring(tried / INDEX.skills.length * 100, 92, 9)}<span>${tried}</span></div><div><b>${tried}/${INDEX.skills.length}</b><span>skill đã thử</span></div></div>
    </div>
    <h2 class="sec">Theo nhóm</h2>
    <div class="catbars">${INDEX.cats.map(([id, n]) => {
      const list = INDEX.skills.filter((s) => s.cat === id);
      const ev = list.reduce((a, s) => a + s.evals, 0), dn = list.reduce((a, s) => a + doneCount(s.name), 0);
      return `<div class="catbar c-${id}"><span class="icon-tile sm">${IC[id]}</span><div class="cb-t"><b>${esc(n)}</b><div class="bar"><i style="width:${ev ? Math.round(dn / ev * 100) : 0}%"></i></div></div><span class="small muted">${dn}/${ev}</span></div>`;
    }).join('')}</div>
    <h2 class="sec">Theo skill</h2>
    ${INDEX.skills.filter((s) => doneCount(s.name)).map((s) => {
      const its = items.filter(([k]) => k.startsWith(s.name + '#'));
      const p = its.reduce((a, [, v]) => a + v.score, 0), mx = its.reduce((a, [, v]) => a + v.total, 0);
      return `<a class="list-row c-${s.cat}" href="#/skill/${s.name}/practice"><span class="icon-tile sm">${IC[s.cat]}</span><div class="t"><b>${esc(s.title)}</b><div class="bar"><i style="width:${mx ? Math.round(p / mx * 100) : 0}%"></i></div></div><span class="small muted">${its.length}/${s.evals} bài · ${mx ? Math.round(p / mx * 100) : 0}%</span></a>`;
    }).join('') || '<p class="muted">Chưa có bài nào. <a href="#/random">Làm bài đầu tiên</a>.</p>'}
    <h2 class="sec">Dữ liệu</h2>
    <p class="small muted">Xóa dữ liệu trình duyệt hoặc bấm nút dưới là mất. Bạn nên tải bản sao lưu trước.</p>
    <div class="row"><button class="btn sm ghost" id="exp">Tải bản sao lưu</button><button class="btn sm ghost" id="rst">Xóa toàn bộ tiến độ</button></div>`;
  $('#exp').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(mem, null, 1)], { type: 'application/json' }));
    a.download = 'tien-do-marketing.json'; a.click();
  };
  $('#rst').onclick = () => { if (confirm('Xóa toàn bộ bài đã làm và bản nháp?')) { mem = { done: {}, drafts: {}, ice: [], lang: mem.lang }; save(); progress(); } };
}

/* ---------- công cụ ---------- */
const fmt = (n, d = 0) => isFinite(n) ? n.toLocaleString('vi-VN', { maximumFractionDigits: d }) : '—';
function field(id, label, val, step = 'any') { return `<div><label for="${id}">${label}</label><input type="number" id="${id}" value="${val}" step="${step}" min="0"></div>`; }
const num = (id) => parseFloat($('#' + id).value) || 0;

function tools() {
  app.innerHTML = `
    <header class="page-head"><h1>Công cụ tính nhanh</h1>
    <p class="lead">Ba phép tính marketer dùng hằng ngày. Số liệu chỉ tính trên máy bạn.</p></header>

    <h2 class="sec"><span class="icon-tile sm">${IC.flask}</span>1. Cỡ mẫu A/B test</h2>
    <p class="muted small">Thử trước khi bấm "dừng sớm vì thấy bên B đang thắng". Skill liên quan: <a href="#/skill/ab-testing">Thử nghiệm A/B</a>.</p>
    <div class="fields">
      ${field('ab_base', 'Tỷ lệ chuyển đổi hiện tại (%)', 3)}
      ${field('ab_mde', 'Mức cải thiện nhỏ nhất muốn phát hiện (% tương đối)', 20)}
      ${field('ab_vis', 'Lượt truy cập mỗi ngày vào trang', 500)}
      <div><label for="ab_conf">Độ tin cậy</label><select id="ab_conf"><option value="1.645">90%</option><option value="1.96" selected>95%</option><option value="2.576">99%</option></select></div>
      <div><label for="ab_pow">Sức mạnh kiểm định</label><select id="ab_pow"><option value="0.8416" selected>80%</option><option value="1.2816">90%</option></select></div>
    </div>
    <div class="out" id="ab_out"></div>

    <h2 class="sec"><span class="icon-tile sm">${IC.calc}</span>2. CAC, ROAS, LTV</h2>
    <p class="muted small">Skill liên quan: <a href="#/skill/ads">Quảng cáo trả phí</a>, <a href="#/skill/pricing">Định giá</a>, <a href="#/skill/attribution">Phân bổ nguồn doanh thu</a>.</p>
    <div class="fields">
      ${field('ue_spend', 'Chi marketing trong kỳ (tiền)', 20000000)}
      ${field('ue_cust', 'Số khách mới có được', 40)}
      ${field('ue_arpu', 'Doanh thu bình quân mỗi khách mỗi tháng', 900000)}
      ${field('ue_margin', 'Biên lợi nhuận gộp (%)', 60)}
      ${field('ue_churn', 'Tỷ lệ rời bỏ hằng tháng (%)', 5)}
    </div>
    <div class="out" id="ue_out"></div>

    <h2 class="sec"><span class="icon-tile sm">${IC.star}</span>3. Chấm điểm ý tưởng (ICE)</h2>
    <p class="muted small">Impact × Confidence × Ease, mỗi mục 1–10. Điểm là trung bình ba mục; xếp từ cao xuống thấp.</p>
    <table class="ice"><thead><tr><th>Ý tưởng</th><th style="width:70px">Tác động</th><th style="width:70px">Chắc chắn</th><th style="width:70px">Dễ làm</th><th style="width:60px">Điểm</th><th style="width:34px"></th></tr></thead><tbody id="ice_body"></tbody></table>
    <div class="row" style="margin-top:10px"><button class="btn sm" id="ice_add">+ Thêm ý tưởng</button></div>`;

  const ab = () => {
    const p1 = num('ab_base') / 100, rel = num('ab_mde') / 100, p2 = p1 * (1 + rel);
    const z = parseFloat($('#ab_conf').value) + parseFloat($('#ab_pow').value);
    const n = p1 > 0 && p2 > 0 && p2 < 1 && p1 !== p2 ? Math.ceil(z * z * (p1 * (1 - p1) + p2 * (1 - p2)) / ((p2 - p1) ** 2)) : NaN;
    const days = Math.ceil(n * 2 / (num('ab_vis') || NaN));
    $('#ab_out').innerHTML = `
      <div class="card"><b>${fmt(n)}</b>lượt truy cập cần cho mỗi nhánh</div>
      <div class="card"><b>${fmt(n * 2)}</b>tổng cộng hai nhánh</div>
      <div class="card"><b>${fmt(days)} ngày</b>${days < 7 ? 'nên chạy tròn ít nhất 7 ngày để phủ đủ các thứ trong tuần' : 'thời gian ước tính, làm tròn lên tuần'}</div>`;
  };
  const ue = () => {
    const spend = num('ue_spend'), cust = num('ue_cust'), arpu = num('ue_arpu'), mg = num('ue_margin') / 100, ch = num('ue_churn') / 100;
    const cac = spend / cust, ltv = arpu * mg / ch, ratio = ltv / cac, payback = cac / (arpu * mg);
    const rev = cust * arpu;
    $('#ue_out').innerHTML = `
      <div class="card"><b>${fmt(cac)}</b>CAC: chi phí có một khách</div>
      <div class="card"><b>${fmt(ltv)}</b>LTV: lợi nhuận gộp cả vòng đời</div>
      <div class="card"><b>${fmt(ratio, 1)}×</b>LTV/CAC ${ratio >= 3 ? '(đạt mốc 3×)' : '(dưới mốc 3× thường dùng)'}</div>
      <div class="card"><b>${fmt(payback, 1)} tháng</b>thời gian hoàn vốn CAC</div>
      <div class="card"><b>${fmt(spend ? rev / spend : NaN, 2)}</b>ROAS tháng đầu (doanh thu / chi phí)</div>`;
  };
  ['ab_base', 'ab_mde', 'ab_vis', 'ab_conf', 'ab_pow'].forEach((i) => $('#' + i).oninput = ab);
  ['ue_spend', 'ue_cust', 'ue_arpu', 'ue_margin', 'ue_churn'].forEach((i) => $('#' + i).oninput = ue);
  ab(); ue();

  // ICE
  if (!mem.ice.length) mem.ice = [{ t: 'Rút form đăng ký từ 6 xuống 3 ô', i: 8, c: 7, e: 9 }, { t: 'Thêm bảng so sánh vào trang giá', i: 6, c: 5, e: 6 }];
  const drawIce = () => {
    const rows = mem.ice.map((r, k) => ({ ...r, k, s: (r.i + r.c + r.e) / 3 })).sort((a, b) => b.s - a.s);
    $('#ice_body').innerHTML = rows.map((r) => `<tr>
      <td><input type="text" data-k="${r.k}" data-f="t" value="${esc(r.t)}"></td>
      ${['i', 'c', 'e'].map((f) => `<td><input type="number" min="1" max="10" data-k="${r.k}" data-f="${f}" value="${r[f]}"></td>`).join('')}
      <td><b>${fmt(r.s, 1)}</b></td><td><button class="chip" data-del="${r.k}" aria-label="Xóa">×</button></td></tr>`).join('');
    $$('#ice_body input').forEach((el) => el.onchange = () => {
      const r = mem.ice[el.dataset.k], f = el.dataset.f;
      r[f] = f === 't' ? el.value : Math.min(10, Math.max(1, parseInt(el.value) || 1));
      save(); drawIce();
    });
    $$('[data-del]').forEach((b) => b.onclick = () => { mem.ice.splice(Number(b.dataset.del), 1); save(); drawIce(); });
  };
  $('#ice_add').onclick = () => { mem.ice.push({ t: 'Ý tưởng mới', i: 5, c: 5, e: 5 }); save(); drawIce(); };
  drawIce();
}
