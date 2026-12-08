'use strict';
const KEY = 'shiguang-consensus', OLD = 'shiguang-meeting', ALL = window.KB.members, $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const today = () => new Date().toLocaleDateString('sv-SE'), copy = x => JSON.parse(JSON.stringify(x));
const KINDS = { pts: '玩法', why: '為什麼這樣設計', todo: '待確認' };

/* 資料 */
const draft = window.DRAFT, DK = window.DECK;
const blank = () => ({ v: 1, draft: window.PLAN.version, n: 1, date: today(), rule: 'all', absent: [], view: 'concept', touched: false, pitch: true, secs: draft() });
const valid = s => s && s.v === 1 && Array.isArray(s.secs) && s.secs.every(x => x.id && window.MAP.G[x.g] && Array.isArray(x.pts) && Array.isArray(x.why) && Array.isArray(x.todo) && Array.isArray(x.votes) && Array.isArray(x.deck)) && Array.isArray(s.absent);
let S = blank(), undo = [];
const warn = m => { $('#warn').textContent = m; $('#warn').hidden = !m; };
try { const raw = localStorage.getItem(KEY), s = JSON.parse(raw); if (valid(s) && s.draft === S.draft) S = window.JOIN(s); else if (s?.touched) { localStorage.setItem(KEY + '-old', raw); warn('會前草案已更新。你在舊草案改過的內容已另存，可以到「完整版」下載。'); } } catch { warn('讀不到先前的會議內容。若有備份，請到「完整版」還原。'); }

const sec = id => S.secs.find(s => s.id === id), cur = () => sec(S.view);
const here = () => ALL.filter(m => !S.absent.includes(m)), base = () => S.rule === 'all' ? ALL.length : here().length, need = () => Math.floor(base() / 2) + 1;
const of = (v, i) => v.v[i] || [], nid = p => p + '-' + S.n++;
const left = () => S.secs.filter(s => !s.ok).length;
// 給參考資料頁用：每個待決策目前的結果。沒投票但整節已確認，就以確認的內容為準。
function decisions() {
  const out = {};
  for (const s of S.secs) for (const v of s.votes) if (v.dec) {
    const p = s.pts.find(x => x.id === v.bind), won = v.closed?.pass.length, d = out[v.dec] ||= { done: true, text: [] };
    if (s.ok && (won || p)) d.text.push(p ? p.t : v.closed.pass.map(i => v.opts[i].to || v.opts[i].t).join('；')); else d.done = false;
  }
  return out;
}
function save() { S.dec = decisions(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { warn('瀏覽器無法自動儲存。關閉頁面前，請到「完整版」下載備份。'); } }
function remember(s = JSON.stringify(S)) { undo.push(s); if (undo.length > 60) undo.shift(); }
function commit(fn, top) { remember(); fn(); S.touched = true; draw(top); }

/* 投票結果寫回玩法；重新投票時先還原 */
function revert(s, v) {
  const a = v.applied; if (!a) return;
  if (!a.text) ; else if (a.added) s.pts = s.pts.filter(p => p.id !== a.added || p.t !== a.text);
  else { const p = s.pts.find(x => x.id === v.bind); if (p && p.t === a.text) p.t = a.before; }
  if (a.deck) for (const i in a.deck) if (s.deck[i] && !s.deck[i].own) { s.deck[i].s = a.deck[i].s; s.deck[i].sig = a.deck[i].sig; }
  if (a.order && S.secs.map(x => x.id).join() === a.order) S.secs = [...a.old.map(sec).filter(Boolean)];
  delete v.applied;
}
function closeVote(s, v) {
  revert(s, v);
  const pass = v.opts.map((_, i) => i).filter(i => of(v, i).length >= need());
  v.closed = { pass, need: need(), base: base() }; v.open = false; s.ok = false;
  const win = pass.map(i => v.opts[i]).filter(o => !o.no && o.to), text = win.map(o => o.to).join('');
  const dks = pass.map(i => v.opts[i].dk).filter(Boolean), keep = Object.fromEntries(dks.flatMap(Object.keys).filter(i => s.deck[i]).map(i => [i, { s: s.deck[i].s, sig: s.deck[i].sig }]));
  const mark = () => { for (const x of dks) for (const i in x) if (s.deck[i]) { s.deck[i].s = x[i]; s.deck[i].sig = DK.sig(s, s.deck[i]); } if (dks.length) (v.applied ||= {}).deck = keep; };
  if (!win.length) return mark();
  const p = v.bind && s.pts.find(x => x.id === v.bind);
  if (p) { v.applied = { before: p.t, text }; p.t = text; } else { const id = nid('p'); s.pts.push({ id, t: text }); v.applied = { added: id, text }; }
  mark();
  const mv = win.find(o => o.move)?.move;
  if (mv && sec(mv[0]) && sec(mv[1])) {
    const old = S.secs.map(x => x.id), m = sec(mv[0]); S.secs = S.secs.filter(x => x !== m); S.secs.splice(S.secs.indexOf(sec(mv[1])), 0, m);
    Object.assign(v.applied, { old, order: S.secs.map(x => x.id).join() });
  }
}

/* 畫面 */
const PE = (() => { const d = document.createElement('div'); try { d.contentEditable = 'plaintext-only'; return 'plaintext-only'; } catch { return 'true'; } })();
const edit = (attrs, text, label) => `<div class="ed" contenteditable="${PE}" role="textbox" aria-label="${label}" spellcheck="false" ${attrs}>${esc(text)}</div>`;
const BASE = draft(), was = (s, k, p) => { const o = BASE.find(x => x.id === s.id); if (!o) return null; const q = o[k].find(x => x.id === p.id); return !q ? '' : q.t === p.t ? null : q.t; };
const moved = s => { const o = BASE.find(x => x.id === s.id); return !o || o.title !== s.title || Object.keys(KINDS).some(k => o[k].length !== s[k].length || s[k].some(p => was(s, k, p) !== null)); };
const chg = w => w === null ? '' : `<small class="chg"><b>${w ? '已更改' : '新增'}</b>${w ? `原本：${esc(w)}` : ''}</small>`;
const deckBox = s => `<div class="deck"><h2>和提案簡報比對</h2>${s.deck.map((d, i) => {
  const st = DK.st(s, d), todo = st === 'deck' || st === 'demo';
  return `<div class="dk d-${st}"><b>${DK.name[st]}</b><p><span>${esc(d.p)}${d.says ? `：${esc(d.says)}` : ''}</span>${d.note ? `<small>${esc(d.note)}</small>` : ''}</p><div class="dkopt" role="group" aria-label="怎麼處理">${Object.entries(DK.pick).map(([k, t]) => `<button type="button" data-do="dk" data-i="${i}" data-s="${k}" data-k="dk${i}${k}" aria-pressed="${st === k}">${t}</button>`).join('')}${d.own ? `<button type="button" class="link" data-do="dkDel" data-i="${i}">刪除</button>` : ''}</div>${todo ? `<input class="dktodo" data-todo="${i}" value="${esc(d.todo)}" maxlength="200" autocomplete="off" aria-label="要改什麼" placeholder="${st === 'deck' ? '簡報' : 'Demo'}要改什麼（選填）">` : ''}</div>`;
}).join('')}<button type="button" class="link" data-do="dkNew">＋ 加一項簡報或 Demo 要改的地方</button></div>`;
const srcBtn = (key, [h, t]) => `<button type="button" data-do="ref" data-key="${key}" data-h="${h}" aria-pressed="false">${t}</button>`;
const srcs = (s, id, changed) => { const a = window.SRC[s.id]?.[id]; return a ? `<small class="srcs">${changed ? '原本的依據' : '依據'}${a.map((x, i) => typeof x === 'string' ? `<i>${x}</i>` : srcBtn(`${s.id}.${id}.${i}`, x)).join('')}</small>` : ''; };
const list = (s, k) => `<ul class="pts">${s[k].map(p => `<li>${edit(`data-l="${k}" data-p="${p.id}"`, p.t, KINDS[k])}<button type="button" class="x" data-do="del" data-l="${k}" data-p="${p.id}" aria-label="刪除這一點" title="刪除">×</button>${chg(was(s, k, p))}${srcs(s, p.id, was(s, k, p) !== null)}</li>`).join('')}</ul><button type="button" class="link" data-do="add" data-l="${k}">＋ 加一點</button>`;
function voteBox(v) {
  const c = v.closed, res = !c ? '' : c.pass.length ? `過半：${c.pass.map(i => esc(v.opts[i].t)).join('、')}` : '未過半，維持目前內容';
  if (!v.open) return `<div class="vq ${c ? 'done' : ''}"><span><strong>${esc(v.q)}</strong>${c ? `<em>${res}</em>` : ''}${v.dec ? `<small class="srcs">${srcBtn(`vote.${v.id}`, [v.dec, `比較方案 ${v.dec}`])}</small>` : ''}</span><button type="button" data-do="open" data-v="${v.id}">${c ? '重新投票' : '投票'}</button></div>`;
  const any = v.opts.some((_, i) => of(v, i).length), rest = here().filter(m => !v.opts.some((_, i) => of(v, i).includes(m)));
  return `<div class="vbox"><h3>${esc(v.q)}</h3><p class="note">${v.multi ? '可複選，過半的選項都會通過。' : '每人選一項。'}需要 ${need()} 票。${rest.length ? `還沒投：${rest.join('、')}` : '出席的人都投完了。'}</p>
    ${v.opts.map((o, i) => { const n = of(v, i); return `<div class="opt ${n.length >= need() ? 'win' : ''}"><div><strong>${esc(o.t)}</strong>${o.info ? `<p>${esc(o.info)}</p>` : ''}</div><div class="people" role="group" aria-label="投「${esc(o.t)}」的人">${ALL.map(m => `<button type="button" data-k="${v.id}${i}${m}" data-do="cast" data-v="${v.id}" data-i="${i}" data-m="${m}" aria-pressed="${n.includes(m)}" ${S.absent.includes(m) ? 'disabled' : ''}>${m}</button>`).join('')}</div><div class="num"><b>${n.length}</b><button type="button" class="link" data-do="all" data-v="${v.id}" data-i="${i}" title="${v.multi ? '出席的人都投這項' : '還沒投的人都投這項'}">${v.multi ? '全投' : '其餘全投'}</button></div></div>`; }).join('')}
    <div class="acts"><button type="button" data-do="cancelVote" data-v="${v.id}">取消投票</button><button type="button" class="go" data-do="close" data-v="${v.id}" ${any ? '' : 'disabled'}>結束投票</button></div></div>`;
}
// 提案簡報修改：每一項選怎麼處理，文字可以直接改
const isPitch = s => s.g === 'pitch', name = d => d.k || '會議新增';
const costTable = () => window.COST.map(([t, rows]) => `<h3>${t}</h3><table><tbody>${rows.map(x => `<tr><th>${esc(x[0])}</th><td><strong>${esc(x[1])}</strong>${x[2] ? `<br>${esc(x[2])}` : ''}</td></tr>`).join('')}</tbody></table>`).join('');
const pitchView = s => `<ol class="pitch">${s.deck.map((d, i) => { const st = DK.st(s, d); return `<li class="d-${st}"><header><strong>${esc(name(d))}</strong><b>${DK.pick[st] || '還沒選'}</b></header>${d.k ? `<p>要改的位置：${esc(d.p)}<br>簡報目前：${esc(d.says)}</p>` : ''}<label>改成<textarea data-todo="${i}" rows="2" maxlength="400">${esc(d.todo)}</textarea></label>${d.note ? `<p class="tip">${esc(d.note)}</p>` : ''}${srcs(s, 'deck' + i)}<div class="dkopt" role="group" aria-label="怎麼處理">${Object.entries(DK.pick).map(([k, t]) => `<button type="button" data-do="dk" data-i="${i}" data-s="${k}" data-k="dk${i}${k}" aria-pressed="${st === k}">${t}</button>`).join('')}${d.own ? `<button type="button" class="link" data-do="dkDel" data-i="${i}">刪除</button>` : ''}</div></li>`; }).join('')}</ol><button type="button" class="link" data-do="dkNew">＋ 加一項簡報或 Demo 要改的地方</button><section class="cost"><h2>投入成本的依據</h2>${costTable()}</section>`;
function secView(s) {
  const i = S.secs.indexOf(s), last = i === S.secs.length - 1, edge = n => !S.secs[i + n] || isPitch(s) || isPitch(S.secs[i + n]);
  return `<section class="sv"><header class="top"><p>第 ${i + 1} 節，共 ${S.secs.length} 節</p><span><button type="button" class="link" data-do="up" ${edge(-1) ? 'disabled' : ''}>往前移</button><button type="button" class="link" data-do="down" ${edge(1) ? 'disabled' : ''}>往後移</button><button type="button" class="link" data-do="drop" ${S.secs.length > 1 ? '' : 'disabled'}>刪除這一節</button></span></header>
  <h1>${edit('data-title="1"', s.title, '這一節的名稱')}</h1>
  ${isPitch(s) ? pitchView(s) : `${s.votes.filter(v => v.open).map(voteBox).join('')}${deckBox(s)}<div class="grid ${s.img ? '' : 'noimg'}"><div class="play"><h2>${KINDS.pts}</h2>${list(s, 'pts')}<div class="votes2"><h2>有不同想法時再投票</h2>${s.votes.filter(v => !v.open).map(voteBox).join('')}<button type="button" class="link" data-do="newVote">＋ 發起其他投票</button></div></div><div class="why"><h2>${KINDS.why}</h2>${list(s, 'why')}<h2>${KINDS.todo}</h2>${list(s, 'todo')}</div>${s.img ? `<figure><img src="assets/game/${esc(s.img)}.webp" alt="目前 Demo 的「${esc(s.title)}」畫面"><figcaption>目前 Demo 的畫面</figcaption></figure>` : ''}</div>`}</section>
  <footer class="dock"><p id="stat">${stat(s)}</p><div><button type="button" data-do="prev" ${i ? '' : 'disabled'}>上一節</button>${s.ok ? `<button type="button" data-do="unok">取消確認</button><button type="button" class="go" data-do="next">${last ? '看完整版' : '下一節'}</button>` : `<button type="button" data-do="next">${last ? '看完整版' : '先跳過'}</button><button type="button" class="go" data-do="ok" ${s.votes.some(v => v.open) ? 'disabled' : ''}>大家同意，${last ? '看完整版' : '下一節'}</button>`}</div></footer>`;
}
const stat = s => s.ok ? '<b class="okmark">已確認</b>' : s.votes.some(v => v.open) ? '投票進行中' : isPitch(s) ? '選擇每一項怎麼處理' : '點文字就能直接修改';
const marks = s => `${DK.open(s).length ? '<small class="m-dk" title="還沒選怎麼處理">≠</small>' : ''}${DK.by([s], 'deck').length ? '<small class="m-deck" title="簡報需更改">簡</small>' : ''}${DK.by([s], 'demo').length ? '<small class="m-demo" title="Demo 需更改">D</small>' : ''}${moved(s) ? '<small class="m-chg" title="會議中有更改">改</small>' : ''}${s.ok ? '<small class="m-ok" title="已確認">✓</small>' : ''}`;
function rail() {
  $('#rail').innerHTML = `<ol>${S.secs.map((s, i) => `<li><button type="button" data-go="${s.id}" ${S.view === s.id ? 'aria-current="true"' : ''}><i>${i + 1}</i><span>${esc(s.title)}</span>${marks(s)}</button></li>`).join('')}</ol><p class="key"><em><small class="m-ok">✓</small>已確認</em><em><small class="m-chg">改</small>有更改</em><em><small class="m-dk">≠</small>比對待選擇</em><em><small class="m-deck">簡</small>簡報需更改</em><em><small class="m-demo">D</small>Demo 需更改</em></p><button type="button" class="add" data-do="newSec">＋ 新增一節</button>`;
  $('#tally').textContent = `已確認 ${S.secs.length - left()}／${S.secs.length}`;
  $('#undo').disabled = !undo.length; side();
  document.querySelectorAll('.bar [data-go]').forEach(b => b.toggleAttribute('aria-current', b.dataset.go === S.view));
}

/* 完整版 */
function changes() {
  const a = draft(), out = [];
  for (const s of S.secs) {
    const o = a.find(x => x.id === s.id); if (!o) { out.push([s.title, '新增這一節', '']); continue; }
    if (o.title !== s.title) out.push([s.title, `名稱改為「${s.title}」`, o.title]);
    for (const k of Object.keys(KINDS)) {
      for (const p of s[k]) { const q = o[k].find(x => x.id === p.id); if (!q) out.push([s.title, `新增${k === 'why' ? '理由' : KINDS[k]}：${p.t}`, '']); else if (q.t !== p.t) out.push([s.title, p.t, q.t]); }
      for (const q of o[k]) if (!s[k].some(p => p.id === q.id)) out.push([s.title, `刪除${k === 'why' ? '理由' : KINDS[k]}`, q.t]);
    }
  }
  for (const o of a) if (!sec(o.id)) out.push([o.title, '刪除這一節', '']);
  const was = a.map(x => x.id).filter(sec), now = S.secs.map(x => x.id).filter(id => was.includes(id));
  if (was.join() !== now.join()) out.push(['整體順序', S.secs.map(s => s.title).join(' → '), a.map(s => s.title).join(' → ')]);
  return out;
}
// 簡報和 Demo 的修改清單：[標題, 欄名, 每列內容]
function fixes() {
  const follow = (s, d) => `依共識調整：${DK.sig(s, d).split('\n').join('')}`, at = d => d.k ? `${d.k}（${d.p}）` : d.says ? `${d.p}：${d.says}` : d.p, open = S.secs.flatMap(s => DK.open(s).map(d => [s, d]));
  return [
    ['簡報需更改', ['簡報頁碼', '簡報目前寫', '要改什麼'], DK.by(S.secs, 'deck').map(([s, d]) => [d.p, d.k ? `${d.k}（目前：${d.says}）` : d.says || s.title, d.todo || d.note || follow(s, d)])],
    ['Demo 需更改', ['遊戲環節', '比對的內容', '要改什麼'], DK.by(S.secs, 'demo').map(([s, d]) => [s.title, at(d), d.todo || !d.b && d.note || follow(s, d)])],
    ['投票不做後續更改', ['遊戲環節', '維持原樣的內容'], DK.by(S.secs, 'keep').map(([s, d]) => [s.title, at(d)])],
    ['還沒選怎麼處理', ['遊戲環節', '比對的內容', '說明'], open.map(([s, d]) => [s.title, at(d), d.k ? `建議：${d.todo}` : `${DK.name[DK.st(s, d)]}。${d.note}`])],
  ].filter((x, i) => i < 2 || x[2].length);
}
const voted = s => s.votes.filter(v => v.closed);
const outcome = v => v.closed.pass.length ? v.closed.pass.map(i => v.opts[i].t).join('、') + '，過半' : '未過半，維持原內容';
const status = () => left() ? `草案，還有 ${left()} 節沒有確認` : '會議已確認，待每位組員最後確認';
function docHTML() {
  const ch = changes(), todo = S.secs.filter(s => s.todo.length), ul = a => `<ul>${a.map(p => `<li>${esc(p.t)}</li>`).join('')}</ul>`;
  return `<article class="doc"><header><p>${esc(S.date)}　出席：${here().join('、') || '無'}${S.absent.length ? `　缺席：${S.absent.join('、')}` : ''}</p><h1>時光新聞局遊戲設計共識</h1><p class="state">${status()}</p><p>理由中的「5/8」表示 8 位組員中有 5 位在會前問卷提到。</p></header>
  <h2>玩法總覽</h2><div class="dflow">${window.MAP.game(S.secs).map(x => `<div style="--c:${x.color}"><h3>${x.name}</h3><p>${x.list.map(({ s, n }) => `<span>${n} ${esc(s.title)}</span>`).join('')}</p></div>`).join('')}</div>
  ${S.secs.map((s, i) => isPitch(s) ? `<section class="long pdoc"><h2>${i + 1}. ${esc(s.title)}${s.ok ? '' : '<small>未確認</small>'}</h2><table><thead><tr><th>項目</th><th>改成什麼</th><th>決定</th></tr></thead><tbody>${s.deck.map(d => `<tr><td><strong>${esc(name(d))}</strong><br>${esc(d.p)}</td><td>${esc(d.todo)}${d.note ? `<br><small>提醒：${esc(d.note)}</small>` : ''}</td><td><strong>${DK.pick[DK.st(s, d)] || '還沒選'}</strong></td></tr>`).join('')}</tbody></table><div class="cost"><h2>投入成本的依據</h2>${costTable()}</div></section>` : `<section><h2>${i + 1}. ${esc(s.title)}${s.ok ? '' : '<small>未確認</small>'}</h2><div class="two"><div><h3>玩法</h3>${ul(s.pts)}</div><div><h3>為什麼這樣設計</h3>${ul(s.why)}</div></div>${voted(s).map(v => `<p class="vt"><strong>表決：${esc(v.q)}</strong> ${esc(outcome(v))}（${v.opts.map((o, j) => `${esc(o.t)} ${of(v, j).length} 票`).join('、')}；${v.closed.base} 人中需 ${v.closed.need} 票）</p>`).join('')}</section>`).join('')}
  <section class="long fixes"><h2>簡報和 Demo 要更改的地方</h2>${fixes().map(([t, h, rows]) => `<h3>${t}（${rows.length}）</h3>${rows.length ? `<table><thead><tr>${h.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(x => `<tr>${x.map(y => `<td>${esc(y)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '<p>目前沒有。</p>'}`).join('')}</section>
  ${todo.length ? `<section><h2>還要確認的事</h2><table><thead><tr><th>項目</th><th>待確認</th></tr></thead><tbody>${todo.map(s => `<tr><td>${esc(s.title)}</td><td>${s.todo.map(p => esc(p.t)).join('<br>')}</td></tr>`).join('')}</tbody></table></section>` : ''}
  ${ch.length ? `<section class="long"><h2>會議中的更改</h2><table><thead><tr><th>項目</th><th>更改後</th><th>原本的草案</th></tr></thead><tbody>${ch.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></section>` : ''}
  <section><h2>組員確認</h2><table class="sign"><thead><tr><th>姓名</th><th>同意</th><th>想修改的地方</th></tr></thead><tbody>${ALL.map(m => `<tr><td>${m}</td><td></td><td></td></tr>`).join('')}</tbody></table></section></article>`;
}
function docMD() {
  const c = s => String(s).replace(/\|/g, '／').replace(/\s*\n\s*/g, '；'), ul = a => a.map(p => `- ${c(p.t)}`).join('\n') || '- 無', ch = changes(), todo = S.secs.filter(s => s.todo.length);
  return `---\nproject: 時光新聞局\nstatus: ${left() ? 'pending' : 'decided'}\nsource: ["${S.date} 會議"]\nlast_updated: ${today()}\nowner: ""\ntags:\n  - 時光新聞局\n  - 會議決議\n---\n\n# 時光新聞局遊戲設計共識\n\n- 會議日期：${S.date}\n- 出席：${here().join('、') || '無'}\n- 缺席：${S.absent.join('、') || '無'}\n- 狀態：${status()}\n- 理由中的「5/8」表示 8 位組員中有 5 位在會前問卷提到。\n\n## 玩法總覽\n\n${S.secs.filter(s => !isPitch(s)).map((s, i) => `${i + 1}. ${c(s.title)}${s.ok ? '' : '（未確認）'}`).join('\n')}\n\n\`\`\`mermaid\n${window.MAP.mermaid(S.secs)}\n\`\`\`\n\n${S.secs.map((s, i) => isPitch(s) ? `## ${i + 1}. ${c(s.title)}${s.ok ? '' : '（未確認）'}\n\n| 項目 | 頁碼 | 改成什麼 | 提醒 | 決定 |\n|---|---|---|---|---|\n${s.deck.map(d => `| ${[name(d), d.p, d.todo || '', d.note, DK.pick[DK.st(s, d)] || '還沒選'].map(c).join(' | ')} |`).join('\n')}\n${window.COST.map(([t, rows]) => `\n### ${t}\n\n| 項目 | 數量或狀態 | 說明 |\n|---|---|---|\n${rows.map(x => `| ${x.map(c).join(' | ')} |`).join('\n')}\n`).join('')}` : `## ${i + 1}. ${c(s.title)}${s.ok ? '' : '（未確認）'}\n\n### 玩法\n\n${ul(s.pts)}\n\n### 為什麼這樣設計\n\n${ul(s.why)}\n${voted(s).map(v => `\n### 表決：${c(v.q)}\n\n結果：**${c(outcome(v))}**（${v.closed.base} 人中需 ${v.closed.need} 票）\n\n| 選項 | 票數 | 投票的人 |\n|---|---|---|\n${v.opts.map((o, j) => `| ${c(o.t)} | ${of(v, j).length} | ${of(v, j).join('、') || '無'} |`).join('\n')}\n`).join('')}`).join('\n')}\n## 簡報和 Demo 要更改的地方\n\n${fixes().map(([t, h, rows]) => `### ${t}（${rows.length}）\n\n${rows.length ? `| ${h.join(' | ')} |\n|${h.map(() => '---|').join('')}\n${rows.map(x => `| ${x.map(c).join(' | ')} |`).join('\n')}` : '目前沒有。'}\n\n`).join('')}${todo.length ? `## 還要確認的事\n\n| 項目 | 待確認 |\n|---|---|\n${todo.map(s => `| ${c(s.title)} | ${s.todo.map(p => c(p.t)).join('；')} |`).join('\n')}\n\n` : ''}${ch.length ? `## 會議中的更改\n\n| 項目 | 更改後 | 原本的草案 |\n|---|---|---|\n${ch.map(r => `| ${r.map(c).join(' | ')} |`).join('\n')}\n\n` : ''}## 組員確認\n\n| 姓名 | 同意 | 想修改的地方 |\n|---|---|---|\n${ALL.map(m => `| ${m} |  |  |`).join('\n')}\n`;
}
const finalView = () => `<section class="final"><div class="ftools"><div><h1>完整版</h1><p>${left() ? `還有 ${left()} 節沒有確認，現在輸出會標示為草案。` : '每一節都確認了，可以輸出給大家做最後確認。'}</p></div><div class="acts"><button type="button" class="go" data-do="pdf">存成 PDF</button><button type="button" class="go" data-do="md">下載 MD</button><a class="btn" href="index.html#work">回主頁談分工</a></div></div>${docHTML()}
  <div class="acts low"><button type="button" data-do="json">下載備份</button><button type="button" data-do="load">還原備份</button>${localStorage.getItem(KEY + '-old') ? '<button type="button" data-do="oldDraft">下載舊草案內容</button>' : ''}${localStorage.getItem(OLD) ? '<button type="button" data-do="old">下載舊版投票紀錄</button>' : ''}<button type="button" data-do="reset">回到會前草案</button></div></section>`;

// 流程圖：內容跟著目前的共識更新，點任一格前往該節
const mapView = () => `<section class="final map"><div class="ftools"><div><h1>玩法主軸</h1><p>點任一格，前往那一節。</p></div><div class="acts"><button type="button" data-do="canvas">下載 Obsidian 流程圖</button></div></div>
  ${window.MAP.groups(S.secs).map(({ g, name, color, list }) => `<div class="band" style="--c:${color}"><h2>${name}${g === 'long' ? '<small>再接下一個案件</small>' : ''}</h2><ol>${list.map(({ s, n }) => `<li><button type="button" data-go="${s.id}"><b>${n}</b><strong>${esc(s.title)}</strong><em>${marks(s)}</em><span>${esc(s.pts[0]?.t)}</span></button></li>`).join('')}</ol></div>`).join('')}</section>`;

function draw(top) {
  if (!['final', 'map'].includes(S.view) && !cur()) S.view = S.secs[0].id;
  const k = document.activeElement?.dataset?.k, y = $('#rail').scrollTop;
  $('#stage').innerHTML = S.view === 'final' ? finalView() : S.view === 'map' ? mapView() : secView(cur());
  rail(); $('#rail').scrollTop = y; save();
  if (k) document.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true });
  if (top) { $('#rail [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' }); scrollTo({ top: 0, behavior: 'instant' }); $('#stage').focus({ preventScroll: true }); }
}
const go = v => { S.view = v; draw(true); };

/* 右側參考資料：每一節對應的 A～F 內容 */
let sideOn = localStorage.getItem('shiguang-side') !== 'off', sideAt = null;
let refAt = ''; const openRef = h => { refAt = h; const f = $('#ref'); if (f.getAttribute('src')) f.contentWindow.postMessage({ ref: h }, '*'); else f.src = 'index.html?ref'; };
addEventListener('message', e => { if (e.source === $('#ref').contentWindow && e.data === 'ref-ready') openRef(refAt); });
function side() {
  const s = cur(), on = !!s && sideOn; $('#side').hidden = !on; document.body.classList.toggle('split', on);
  $('#sideBtn').hidden = !s; $('#sideBtn').textContent = sideOn ? '收起參考' : '打開參考';
  if (!s) return;
  if (sideAt !== s.id) { // 換節時，先打開第一個依據
    const b = document.querySelector('.srcs button'); if (!on) return;
    sideAt = s.id; refKey = b?.dataset.key || ''; openRef(b?.dataset.h || 'why');
  }
  lit();
}
// 標出目前打開的依據，右上方寫出對應左邊哪一句
let refKey = '';
function lit() {
  let t = ''; document.querySelectorAll('.srcs button').forEach(b => { const on = sideOn && b.dataset.key === refKey; b.setAttribute('aria-pressed', on); const li = b.closest('li, .vq'); if (on) t = (li.querySelector('.ed')?.innerText || li.querySelector('strong').textContent).trim(); });
  document.querySelectorAll('.pts li').forEach(li => li.classList.toggle('lit', !!li.querySelector('.srcs [aria-pressed=true]')));
  $('#rel').innerHTML = t ? `<b>左邊這句的依據</b><span>${esc(t)}</span>` : '<span>點左邊的依據，這裡會跳到對應的內容。</span>';
}

/* 直接編輯文字：離開欄位時存檔，清空就刪除 */
const read = e => e.innerText.replace(/ /g, ' ').trim();
let before = null;
const target = e => { const s = cur(), d = e.dataset; return d.title ? [s, 'title'] : [s[d.l]?.find(p => p.id === d.p), 't']; };
document.addEventListener('focusin', e => { if (e.target.classList?.contains('ed')) before = JSON.stringify(S); });
document.addEventListener('input', e => {
  if (!e.target.classList?.contains('ed')) return;
  const [o, k] = target(e.target), t = read(e.target); if (!o || !t && k === 'title') return;
  o[k] = t; cur().ok = false; S.touched = true; save();
});
function leave(e) {
  const was = before; before = null; const [o, k] = target(e), t = read(e); if (!o) return;
  if (!t && k === 't') { const s = cur(), l = e.dataset.l; s[l] = s[l].filter(p => p !== o); e.closest('li').remove(); save(); }
  if (!t && k === 'title') e.textContent = o.title;
  const strip = j => { const x = JSON.parse(j); return JSON.stringify(x.secs.map(s => [s.title, s.pts, s.why, s.todo])); };
  if (was && strip(was) !== strip(JSON.stringify(S))) {
    remember(was); rail();
    if ($('#stat')?.querySelector('.okmark')) $('#stat').textContent = '已修改，需要重新確認';
    setTimeout(() => { if (!document.activeElement?.classList.contains('ed') && !dlg.open && document.activeElement?.tagName !== 'SELECT') draw(); }, 200);
  }
}
document.addEventListener('focusout', e => { if (e.target.classList?.contains('ed') && e.target.isConnected) leave(e.target); });
document.addEventListener('keydown', e => {
  if (!e.target.classList?.contains('ed') || e.isComposing || e.keyCode === 229) return;
  if (e.key === 'Enter') { e.preventDefault(); const l = e.target.dataset.l; e.target.blur(); if (l) DO.add(cur(), { l }); }
  if (e.key === 'Escape') e.target.blur();
});

const download = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
const dlg = $('#dlg'), form = $('#form'); let done = null;
function ask(title, body, ok, fn) { form.innerHTML = `<h2 id="dlgT">${title}</h2>${body}<div class="acts"><button type="button" data-do="cancel">取消</button><button type="submit" class="go">${ok}</button></div>`; done = fn; dlg.showModal(); }
form.onsubmit = () => { const d = Object.fromEntries(new FormData(form)); for (const k in d) d[k] = d[k].trim(); const f = done; done = null; setTimeout(() => f?.(d)); };
const V = (s, d) => s.votes.find(v => v.id === d.v);
// 移過不同階段的邊界時，先換階段，再換順序
const shift = (s, n) => commit(() => { const i = S.secs.indexOf(s), near = S.secs[i + n]; if (near.g !== s.g) { s.g = near.g; return; } S.secs.splice(i, 1); S.secs.splice(i + n, 0, s); });
const DO = {
  dk: (s, d) => { commit(() => { const x = s.deck[d.i]; x.s = d.s; x.sig = DK.sig(s, x); }); },
  dkDel: (s, d) => commit(() => { s.deck.splice(d.i, 1); }),
  dkNew: () => ask('加一項要改的地方', '<label>要改什麼<input name="t" required maxlength="200" autocomplete="off"></label><fieldset><legend>哪邊要改</legend><label><input type="radio" name="w" value="deck" checked> 簡報需更改</label><label><input type="radio" name="w" value="demo"> Demo 需更改</label></fieldset>', '加入', d => { if (!d.t) return; const s = cur(); commit(() => { const x = { p: '會議新增', says: '', note: '', b: '', own: true, s: d.w, todo: d.t }; x.sig = DK.sig(s, x); s.deck.push(x); }); }),
  ref: (s, d) => { sideAt = s.id; refKey = d.key; openRef(d.h); if (!sideOn) DO.side(); else lit(); }, side: () => { sideOn = !sideOn; try { localStorage.setItem('shiguang-side', sideOn ? 'on' : 'off'); } catch {} side(); },
  add: (s, d) => { commit(() => { s[d.l].push({ id: nid('p'), t: '' }); s.ok = false; }); document.querySelector(`.ed[data-l="${d.l}"][data-p="${s[d.l].at(-1).id}"]`)?.focus(); },
  del: (s, d) => commit(() => { s[d.l] = s[d.l].filter(p => p.id !== d.p); s.ok = false; }),
  up: s => shift(s, -1), down: s => shift(s, 1),
  drop: s => commit(() => { const i = S.secs.indexOf(s); S.secs.splice(i, 1); S.view = (S.secs[i] || S.secs[i - 1]).id; }, true),
  newSec: () => ask('新增一節', '<label>名稱<input name="t" required maxlength="30" autocomplete="off"></label><label>玩法，每行一點<textarea name="p" rows="3"></textarea></label><label>為什麼這樣設計，每行一點<textarea name="w" rows="3"></textarea></label>', '新增', d => {
    if (!d.t) return; const ls = x => x.split('\n').map(t => t.trim()).filter(Boolean).map(t => ({ id: nid('p'), t }));
    commit(() => { const id = nid('s'), p = S.secs.findIndex(isPitch), end = p < 0 ? S.secs.length : p, i = cur() ? Math.min(S.secs.indexOf(cur()) + 1, end) : end; S.secs.splice(i, 0, { id, g: S.secs[i - 1]?.g || 'enter', title: d.t, img: '', ok: false, pts: ls(d.p), why: ls(d.w), todo: [], votes: [], deck: [] }); S.view = id; }, true);
  }),
  ok: s => commit(() => { s.ok = true; S.view = S.secs[S.secs.indexOf(s) + 1]?.id || 'final'; }, true), unok: s => commit(() => { s.ok = false; }),
  prev: s => go(S.secs[S.secs.indexOf(s) - 1].id), next: s => go(S.secs[S.secs.indexOf(s) + 1]?.id || 'final'),
  open: (s, d) => commit(() => { const v = V(s, d); revert(s, v); delete v.closed; v.open = true; s.ok = false; }, true),
  cancelVote: (s, d) => commit(() => { const v = V(s, d); if (v.own) s.votes = s.votes.filter(x => x !== v); else { v.open = false; v.v = {}; } }),
  cast: (s, d) => commit(() => { const v = V(s, d), on = of(v, d.i).includes(d.m); if (!v.multi) v.opts.forEach((_, i) => { v.v[i] = of(v, i).filter(m => m !== d.m); }); v.v[d.i] = on ? of(v, d.i).filter(m => m !== d.m) : [...of(v, d.i), d.m]; }),
  all: (s, d) => commit(() => { const v = V(s, d); v.v[d.i] = [...new Set([...of(v, d.i), ...here().filter(m => v.multi || !v.opts.some((_, i) => of(v, i).includes(m)))])]; }),
  close: (s, d) => commit(() => closeVote(s, V(s, d)), true),
  newVote: s => ask('發起投票', '<label>要決定什麼？<input name="q" required maxlength="60" autocomplete="off"></label><label>選項，每行一個<textarea name="o" rows="4" required></textarea></label><label class="ck"><input type="checkbox" name="m"> 可以複選</label><p class="note">過半的選項會加到這一節的玩法，之後還能修改文字。</p>', '開始投票', d => {
    const opts = [...new Set(d.o.split('\n').map(t => t.trim()).filter(Boolean))]; if (!d.q || opts.length < 2) return warn('投票需要一個問題和至少兩個選項。'); warn('');
    commit(() => { s.votes.push({ id: nid('v'), own: true, q: d.q, multi: !!d.m, open: true, v: {}, opts: opts.map(t => ({ t, to: `${d.q.replace(/[？?]$/, '')}：${t}。` })) }); s.ok = false; }, true);
  }),
  people: () => ask('出席與過半', `<fieldset><legend>今天出席的人</legend><div class="cks">${ALL.map(m => `<label><input type="checkbox" name="${m}" ${S.absent.includes(m) ? '' : 'checked'}> ${m}</label>`).join('')}</div></fieldset><fieldset><legend>投票時，一半怎麼算</legend><label><input type="radio" name="rule" value="all" ${S.rule === 'all' ? 'checked' : ''}> 全組 8 人的一半，需要 5 票</label><label><input type="radio" name="rule" value="here" ${S.rule === 'here' ? 'checked' : ''}> 出席人數的一半</label></fieldset>`, '儲存', d => commit(() => {
    S.absent = ALL.filter(m => !(m in d)); S.rule = d.rule;
    for (const s of S.secs) for (const v of s.votes) if (!v.closed) for (const i in v.v) v.v[i] = v.v[i].filter(m => !S.absent.includes(m));
  })),
  undo: () => { const u = undo.pop(); if (u) { S = JSON.parse(u); draw(true); } },
  pdf: () => print(), md: () => download(`${S.date}_遊戲設計共識.md`, docMD(), 'text/markdown'),
  json: () => download(`${S.date}_共識備份.json`, JSON.stringify(S, null, 1), 'application/json'), old: () => download('舊版投票紀錄.json', localStorage.getItem(OLD), 'application/json'),
  canvas: () => download('玩法主軸.canvas', window.MAP.canvas(S.secs), 'application/json'),
  oldDraft: () => download('舊草案內容.json', localStorage.getItem(KEY + '-old'), 'application/json'),
  load: () => $('#file').click(), cancel: () => dlg.close(),
  reset: () => ask('回到會前草案？', '<p>會議中的修改、確認和投票都會清除。需要保留的話，請先下載備份。</p>', '回到草案', () => { remember(); S = blank(); draw(true); }),
};
// 要改什麼：邊打邊存，不重畫畫面
document.addEventListener('focusin', e => { if (e.target.dataset?.todo) remember(); });
document.addEventListener('input', e => { const i = e.target.dataset?.todo; if (!i) return; cur().deck[i].todo = e.target.value.trim(); S.touched = true; save(); $('#undo').disabled = false; });
document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.go) go(b.dataset.go); else if (b.dataset.do) DO[b.dataset.do](cur(), b.dataset); });
$('#file').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try { const s = JSON.parse(await f.text()); if (!valid(s)) throw 0; ask('還原這份備份？', '<p>目前的內容會被備份取代。</p>', '還原備份', () => { remember(); S = window.JOIN(s); warn(''); draw(true); }); } catch { warn('這個檔案不是共識備份，請選擇「下載備份」產生的 .json 檔。'); }
  e.target.value = '';
};
// 不在完整版時按 Ctrl+P，也會印出完整版
addEventListener('beforeprint', () => { document.title = `${S.date}_時光新聞局遊戲設計共識`; if (S.view !== 'final') { S.back = S.view; S.view = 'final'; draw(); } });
addEventListener('afterprint', () => { document.title = '確認遊戲細節｜時光新聞局'; if (S.back) { S.view = S.back; delete S.back; draw(); } });
// 同時開了兩個分頁時，以最後的操作為準
addEventListener('storage', e => { if (e.key === KEY) location.reload(); });
draw(true);
