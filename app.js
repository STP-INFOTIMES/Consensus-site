'use strict';
const K = window.KB, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// 資料裡的 **粗體** 與 `標記`
const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`(.+?)`/g, '$1').replace(/&lt;br&gt;/g, '<br>');
const ST = {
  verified: ['已核實', '已由原始資料核實。用在設計上時，表示確實是原始 Demo 的設計，不代表正式版定案。'],
  consensus: ['共識傾向', '問卷中有 5 位以上組員明確寫出。這不等於正式決議。'],
  proposed: ['提案', '有人提出的設計方案，尚未決定。'],
  pending: ['待決策', '尚待團隊討論，或等企業確認。'],
  decided: ['正式決議', '有正式團隊決議紀錄。目前沒有任何項目。'],
  implemented: ['已實作', '正式版已經完成。目前沒有任何項目；v2 的功能屬於 Demo。'],
  deferred: ['暫緩', '已決定暫緩。目前沒有任何項目。'],
};
// 「確認遊戲細節」頁的結果（存在同一個瀏覽器）
const DEC = (() => { try { return JSON.parse(localStorage.getItem('shiguang-consensus'))?.dec || {}; } catch { return {}; } })();
const EMB = document.documentElement.classList.contains('emb');
const dst = id => DEC[id]?.done ? 'decided' : 'pending', dtext = id => (DEC[id]?.text || []).map(esc).join('<br>');
const left = K.decisions.filter(d => dst(d.id) === 'pending').length, won = K.decisions.length - left;
if (won) { ST.decided[1] = '團隊在「確認遊戲細節」頁確認過的項目。'; $('h1').innerHTML = `玩法已有雛形，<br>${left ? `還有 ${left} 件事等團隊決定` : '九件事都有共識'}`; $('#decisions h2').textContent = left ? `還有 ${left} 項等團隊決定` : '九項都有共識'; }
addEventListener('storage', e => { if (e.key !== 'shiguang-consensus') return; let d = {}; try { d = JSON.parse(e.newValue)?.dec || {}; } catch {} if (!EMB || JSON.stringify(d) !== JSON.stringify(DEC)) location.reload(); });
const tag = s => `<button type="button" class="st ${s}" data-st="${s}">${ST[s][0]}</button>`;
const src = id => id ? `<button type="button" class="src" data-tr="${id}">看來源 ${id}</button>` : '';
const D = Object.fromEntries(K.decisions.map(d => [d.id, d])), T = Object.fromEntries(K.trace.map(t => [t.id, t]));
const dl = id => `<a class="dlink" href="#${id}">${id} ${D[id].file}</a>`;
const bar = n => `<span class="bar8" role="img" aria-label="8 人中有 ${n} 人">${Array.from({ length: 8 }, (_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('')}</span>`;
const names = o => K.members.filter(m => m in o).join('、');

/* 首頁 */
$('#updated').textContent = `資料更新：${K.updated}`;
$('#facts').innerHTML = [['8', '位組員填答'], ['2', '個案件可玩'], [left, '項待決策'], [won, '項正式決議']].map(([n, t]) => `<div><dd>${n}</dd><dt>${t}</dt></div>`).join('');
$('#legend').innerHTML = Object.keys(ST).map(tag).join('');

/* A */
const RESP = {
  Q2: '對外題材從當代話題切入', Q4: '保留快速開始與簡短題目', Q5: '作答後顯示解析；時機待決定',
  Q6: '案件 3～7 的選題參考', Q7: '推廣素材可優先考慮這些平台', Q8: '分享內容可能要帶出答案，不只職等',
};
$('#consensus').innerHTML = Object.entries(K.survey).map(([q, s]) => {
  const c = s.categories.filter(c => c.votes >= 5);
  return c.length ? `<a href="#${q}" class="con"><b>${q}</b><span>${c.map(x => `${esc(x.name)} <em>${x.votes}/8</em>`).join('<br>')}</span><span class="to">${RESP[q]}</span></a>` : '';
}).join('');

/* B */
$('#questions').innerHTML = Object.entries(K.survey).map(([q, s]) => {
  const top = s.categories[0], maj = s.categories.filter(c => c.votes >= 5), few = s.categories.filter(c => c.votes <= 2);
  const loose = s.categories.flatMap(c => Object.entries(c.loose).map(([m, t]) => [c.name, m, t])).filter(x => !(q === 'Q8' && x[1] === '組員4'));
  return `<details class="q" id="${q}"><summary><b class="qn">${q}</b><span class="qt"><strong>${s.title}</strong><small>${esc(s.question)}</small></span><span class="qtop"><span>${esc(top.name)}</span>${bar(top.votes)}<em>${top.votes}/8</em></span></summary>
  <div class="qb">
  <div class="v-sum"><p class="meta">有效回答 ${s.n}/8，開放題，人工分類</p>
  <table class="votes"><thead><tr><th>分類</th><th>票數</th><th>明確寫出的人</th></tr></thead><tbody>${s.categories.map(c => `<tr class="${c.votes >= 5 ? 'maj' : ''}"><td>${esc(c.name)}</td><td>${bar(c.votes)}<em>${c.votes}/8</em></td><td>${names(c.explicit)}</td></tr>`).join('')}</tbody></table>
  <div class="qgrid"><div><h4>主要傾向</h4><p>${maj.length ? maj.map(c => `${esc(c.name)}（${c.votes}/8）`).join('、') : '沒有分類過半。'}</p></div>
  <div><h4>少數意見</h4><p>${few.map(c => `${esc(c.name)}：${names(c.explicit)}`).join('；') || '無'}${q === 'Q8' ? '；組員4認為「我出生那天的頭版」沒辦法有未來持續性' : ''}</p></div>
  <div><h4>分析解讀（AI）</h4><p>${esc(s.reading)}</p></div><div><h4>對設計的影響</h4><p>${esc(s.impact)}</p></div></div>
  ${loose.length ? `<p class="note">相近但不計票：${loose.map(([c, m, t]) => `${m}「${esc(t)}」→ ${esc(c)}`).join('；')}</p>` : ''}</div></div></details>`;
}).join('');
$$('.seg button').forEach(b => b.onclick = () => {
  const box = b.closest('.qb');
  box.querySelectorAll('.seg button').forEach(x => x.setAttribute('aria-pressed', x === b));
  box.querySelector('.v-sum').hidden = b.dataset.v !== 'sum'; box.querySelector('.v-raw').hidden = b.dataset.v !== 'raw';
});
$('#qAll').onclick = e => {
  const open = e.target.getAttribute('aria-pressed') !== 'true';
  $$('.q').forEach(d => d.open = open); e.target.setAttribute('aria-pressed', open); e.target.textContent = open ? '全部收合' : '全部展開';
};

/* C */
$('#rooms').innerHTML = K.rooms.map((r, i) => `<article class="room r${i}" id="room${i}"><h3>${r.name}</h3>${tag(r.status)}<dl><dt>用途</dt><dd>${r.use}</dd><dt>玩家可以</dt><dd>${r.do}</dd><dt>為什麼</dt><dd>${r.why}</dd></dl><p class="base">${r.base}</p>${src(r.tr)}</article>`).join('') + `<p class="room-d">提出者：組員8（1/8）。要做幾個空間：${dl('D-04')}</p>`;
$('#features').innerHTML = K.features.map((f, i) => `<article id="feat${i}"><h4>${f.name}</h4>${tag(f.status)}<p>${f.use}。<br>玩家：${f.do}。</p><p class="base">出處：${f.src}</p>${src(f.tr)}</article>`).join('');

/* D */
$('#steps').innerHTML = K.steps.map((s, i) => `<li id="step${i + 1}"><span class="sn">${i + 1}</span><div><h3>${s.name}</h3><p>${s.what}</p><p class="base">${s.note}</p>${s.dec.map(dl).join('')}${src(s.tr)}</div>${s.img ? `<img src="assets/game/${s.img}.webp" alt="v2「${s.name}」畫面">` : ''}</li>`).join('');
$('#orders').innerHTML = K.orders.map(([w, a]) => `<div><b>${w}</b><span>${a.map(x => `<i>${x}</i>`).join('<u aria-hidden="true">→</u>')}</span></div>`).join('');
$('#fixes').innerHTML = `<table class="tbl"><thead><tr><th>案件</th><th>事件日</th><th>編輯台</th><th>見報日</th><th>調整</th></tr></thead><tbody>${K.caseDays.map(r => `<tr>${r.map((c, i) => `<td data-l="${['案件', '事件日', '編輯台', '見報日', '調整'][i]}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table>` +
  K.fixes.map(f => `<details class="fix" id="${f.id}"><summary><b>${f.id}</b> ${f.name}</summary><p><strong>問題：</strong>${f.problem}</p><p><strong>判斷：</strong>${f.logic}</p><p><strong>更正：</strong>${f.fix}</p><table class="tbl"><thead><tr><th>位置</th><th>原本</th><th>更正後</th></tr></thead><tbody>${f.rows.map(r => `<tr><td data-l="位置">${r[0]}</td><td data-l="原本">${r[1]}</td><td data-l="更正後">${r[2]}</td></tr>`).join('')}</tbody></table></details>`).join('');

/* E */
$('#caselist').innerHTML = K.cases.map(c => `<article id="case${c.no}" class="${c.no > 2 ? 'empty' : ''}"><p class="cno">案件 ${c.no}<span>${c.field}</span></p><h3>${c.title}</h3><p class="yr">${c.date}</p>${tag(c.status)}<p><strong>${c.kind}</strong>：${c.role}</p>${c.pts.length ? `<ul>${c.pts.map(p => `<li>${p}</li>`).join('')}</ul>` : ''}<p class="base">來源：${c.src}</p></article>`).join('');

/* 待決策 */
$('#declist').innerHTML = K.decisions.map(d => `<details class="dec" id="${d.id}"><summary><b>${d.id}</b><span><strong>${d.file}</strong><small>${d.q}</small></span></summary><div class="decb">
  <p>${tag(dst(d.id))} 由誰決定：${d.who}</p>${dtext(d.id) ? `<p class="fixed"><strong>會議確認的內容：</strong><br>${dtext(d.id)}</p>` : ''}${d.fix ? `<p class="fixed"><strong>依原始資料更正：</strong>${md(d.fix)}</p>` : ''}
  <div class="opts">${d.opts.map(o => `<article><h4><b>${o[0]}</b>${md(o[1])}</h4><dl><dt>提出者</dt><dd>${md(o[2])}</dd><dt>優點</dt><dd>${o[3]}</dd><dt>缺點</dt><dd>${o[4]}</dd><dt>技術工作量</dt><dd>${o[5]}</dd></dl></article>`).join('')}</div>
  <ul>${d.sub.map(s => `<li>${md(s)}</li>`).join('')}</ul>
  <div class="qgrid"><div><h4>對玩家體驗的影響</h4><p>${d.exp}</p></div><div><h4>對團隊時程的影響</h4><p>${d.time}</p></div><div><h4>待確認</h4><ul>${d.ask.map(a => `<li>${a}</li>`).join('')}</ul></div><div class="ai"><h4>AI 建議，不是團隊決議</h4><p>${d.ai}</p></div></div>
  <p>${d.tr.map(src).join(' ')}</p></div></details>`).join('');

/* 查找 */
const items = [
  ...K.trace.map(t => ({ type: '設計', id: t.id, title: t.name, status: t.status, sub: `${t.origin}｜${t.response}`, text: Object.values(t).join(' '), tr: t.id })),
  ...K.decisions.map(d => ({ type: '待決策', id: d.id, title: d.file, status: dst(d.id), sub: d.q, text: [d.q, d.file, ...d.opts.flat(), ...d.sub, ...d.ask, d.ai, d.fix || ''].join(' '), href: d.id })),
  ...Object.entries(K.survey).map(([q, s]) => ({ type: '問卷', id: q, title: s.title, status: 'verified', sub: s.question, text: [s.question, s.reading, ...Object.entries(s.raw).flat(), ...s.categories.map(c => c.name)].join(' '), href: q })),
  ...K.cases.map(c => ({ type: '案件', id: '案件 ' + c.no, title: c.title, status: c.status, sub: `${c.kind}｜${c.date}`, text: [c.title, c.field, c.role, ...c.pts].join(' '), href: 'case' + c.no })),
  ...K.fixes.map(f => ({ type: '更正', id: f.id, title: f.name, status: 'proposed', sub: f.fix, text: [f.name, f.problem, f.fix, ...f.rows.flat()].join(' '), href: f.id })),
];
let cur = 'all';
const count = s => s === 'all' ? items.length : items.filter(i => i.status === s).length;
$('#filters').innerHTML = ['all', ...Object.keys(ST)].map(s => `<button type="button" data-f="${s}" aria-pressed="${s === 'all'}">${s === 'all' ? '全部' : ST[s][0]} ${count(s)}</button>`).join('');
const find = () => {
  const q = $('#q').value.trim().toLowerCase();
  const r = items.filter(i => (cur === 'all' || i.status === cur) && (!q || `${i.id} ${i.title} ${i.sub} ${i.text}`.toLowerCase().includes(q)));
  $('#count').textContent = r.length ? `${r.length} 筆` : cur === 'all' ? '找不到符合的內容，換個關鍵字試試。' : `「${ST[cur][0]}」沒有符合的項目。`;
  $('#results').innerHTML = r.map(i => `<div class="res"><small>${i.type} ${i.id.replace('案件 ', '')}</small><strong>${i.title}</strong>${tag(i.status)}<p>${md(i.sub)}</p>${i.tr ? src(i.tr) : `<a class="dlink" href="#${i.href}">前往內容</a>`}</div>`).join('');
};
$('#q').oninput = find;
$$('#filters button').forEach(b => b.onclick = () => { cur = b.dataset.f; $$('#filters button').forEach(x => x.setAttribute('aria-pressed', x === b)); find(); });
find();
$('#sources').innerHTML = `<table class="tbl"><thead><tr><th>代號</th><th>來源</th><th>等級</th><th>用途</th></tr></thead><tbody>${K.sources.map(s => `<tr><td data-l="代號">${s[0]}</td><td data-l="來源">${md(s[1])}</td><td data-l="等級">${s[2]}</td><td data-l="用途">${md(s[3])}</td></tr>`).join('')}</tbody></table>`;

/* 對話框、連結、導覽、列印 */
const dlg = $('#dlg');
const show = h => { $('#dlgB').innerHTML = h; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; };
const reveal = id => { const e = document.getElementById(id); if (e?.tagName === 'DETAILS') e.open = true; return e; };
document.addEventListener('click', e => {
  const s = e.target.closest('[data-st]'), t = e.target.closest('[data-tr]'), a = e.target.closest('a[href^="#"]');
  if (s) show(`<h2 id="dlgT">${ST[s.dataset.st][0]}</h2><p>${ST[s.dataset.st][1]}</p>`);
  if (t) {
    const x = T[t.dataset.tr];
    show(`<small>${x.id}｜${x.origin}</small><h2 id="dlgT">${x.name}</h2><ol class="chain">${[['原始資料', x.source], ['團隊意見', `${x.voice}<br><small>是否多數：${x.major}。不同意見：${x.dissent}。</small>`], ['分析與解讀（AI）', x.read], ['設計回應', x.response], ['待決策', x.dec.map(dl).join(' ') || '沒有編號決策'], ['正式決議', x.dec.map(dtext).filter(Boolean).join('<br>') || '尚無決議紀錄'], ['v2 程式', md(x.game)]].map(([k, v]) => `<li><b>${k}</b><div>${v}</div></li>`).join('')}</ol><p>目前狀態：<span class="st ${x.status}">${ST[x.status][0]}</span></p>`);
  }
  if (a) { if (dlg.open) dlg.close(); reveal(a.getAttribute('href').slice(1)); if (EMB) { e.preventDefault(); pick(a.getAttribute('href').slice(1)); } }
  if (e.target === dlg) dlg.close();
});
if (location.hash) { const e = reveal(decodeURIComponent(location.hash.slice(1))); if (e) setTimeout(() => e.scrollIntoView(), 60); }
const links = $$('#nav a').filter(a => EMB ? !a.matches('[href="#frame"],[href="#work"],[href="#notice"]') : $(a.getAttribute('href')).offsetParent), secs = links.map(a => $(a.getAttribute('href')));
$$('#nav a').forEach(a => { a.hidden = !links.includes(a); });
// 確認頁右側：一次只顯示一章
// 只捲動右側本身；用 hash 或 scrollIntoView 會連左側一起捲動
const pick = k => {
  const [, h, how, arg] = k.match(/^([^#@]+)([#@]?)(.*)$/); let e = reveal(h) || $('#why'), hits = [e];
  if (how) {
    const want = arg.split(','), raw = how === '@'; 
    hits = raw ? [...e.querySelectorAll('.answers div')].filter(x => want.includes(x.firstChild.textContent)) : want.map(i => e.querySelectorAll('.votes tbody tr')[i]);
  }
  const s = e.closest('.sec'); if (!s) return;
  secs.forEach((x, i) => { x.classList.toggle('on', x === s); links[i].toggleAttribute('aria-current', x === s); });
  $$('.hit').forEach(x => x.classList.remove('hit')); if (e !== s) hits.forEach(x => x.classList.add('hit'));
  scrollTo({ top: e === s ? 0 : e.getBoundingClientRect().top + scrollY - $('.bar').offsetHeight - 12, behavior: 'instant' });
};
const onScroll = () => {
  const h = document.documentElement, y = scrollY + 140; let k = -1; secs.forEach((s, i) => { if (s.offsetTop <= y) k = i; });
  if (h.scrollHeight - innerHeight - scrollY < 4) k = secs.length - 1;
  links.forEach((a, i) => { if (i === k) { if (!a.hasAttribute('aria-current')) { a.setAttribute('aria-current', 'true'); const n = $('#nav'); n.scrollTo({ left: a.offsetLeft - n.clientWidth / 2 + a.clientWidth / 2 }); } } else a.removeAttribute('aria-current'); });
  $('#progress').style.width = `${scrollY / Math.max(1, h.scrollHeight - innerHeight) * 100}%`; $('#up').classList.toggle('on', scrollY > 900);
};
if (EMB) { addEventListener('message', e => { if (e.source === parent && typeof e.data?.ref === 'string') pick(e.data.ref); }); pick('why'); parent.postMessage('ref-ready', '*'); } else { addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll); onScroll(); }
let was = [];
addEventListener('beforeprint', () => { was = $$('details').map(d => [d, d.open]); was.forEach(([d]) => d.open = true); });
addEventListener('afterprint', () => was.forEach(([d, o]) => d.open = o));
$('#print').onclick = () => print();
