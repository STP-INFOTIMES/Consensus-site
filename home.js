'use strict';
/* 主頁：框架總覽、分工草案、提醒。分工與提醒存在瀏覽器。 */
(() => {
  const KEY = 'shiguang-work', ALL = K.members, FORM = '連結請看群組', ORG = 'https://github.com/orgs/STP-INFOTIMES/people';

  /* 框架：讀取「確認遊戲細節」目前的內容 */
  const secs = (() => { try { const s = JSON.parse(localStorage.getItem('shiguang-consensus')); if (s?.draft === window.PLAN.version && s.secs.every(x => x.deck)) return window.JOIN(s).secs; } catch { } return window.DRAFT(); })();
  $('#frame-map').innerHTML = window.MAP.groups(secs).map(({ name, color, list }) => `<div class="fband" style="--c:${color}"><h3>${name}</h3><ol>${list.map(({ s, n }) => `<li><b>${n}</b><strong>${esc(s.title)}</strong>${s.ok ? '<small>已確認</small>' : ''}<p>${esc(s.pts[0]?.t)}</p></li>`).join('')}</ol></div>`).join('');
  const gaps = secs.flatMap(s => window.DECK.open(s)).length;
  const fix = ['deck', 'demo'].map(k => window.DECK.by(secs, k).length);
  $('#deckcount').textContent = [gaps && `和簡報比對，${gaps} 處還沒選怎麼處理`, fix[0] && `簡報 ${fix[0]} 處需更改`, fix[1] && `Demo ${fix[1]} 處需更改`].filter(Boolean).join('；') || '簡報和 Demo 都不用更改。';

  /* 分工草案：lead 主責、help 協助 */
  const draft = () => ({
    v: 2,
    jobs: [
      ['專案管理與企業對接', ['組員4'], ['組員5', '組員7'], ''],
      ['遊戲企劃與關卡', ['組員7'], ['組員5', '組員2'], ''],
      ['新聞資料與題目核對', ['組員2'], ['組員7'], ''],
      ['試玩與測試回饋', ['組員6'], ['組員7', '組員4'], ''],
      ['視覺與介面設計', ['組員3'], ['組員5', '組員4'], ''],
      ['後端與資料庫', ['組員8'], ['組員1', '組員6'], ''],
      ['AI 出題與 RAG', ['組員1'], ['組員3', '組員8'], ''],
      ['前端開發', ['組員1'], ['組員8', '組員7'], ''],
      ['行銷與社群', ['組員5'], ['組員3', '組員4'], ''],
    ].map(([t, lead, help, note], i) => ({ id: 'j' + i, t, lead, help, note })),
    phases: [
      ['12/8～12/13', '', '', '依共識修改簡報，12/12 報告'],
      ['12/14～12/29', '', '', '後端架構、視覺風格、企業待確認事項'],
      ['12/30～1/3', '', '', '集中開發、整合第一版流程'],
      ['1/4～1/26', '', '', 'AI 出題、題目核對、關卡製作'],
      ['1/27～2/9', '', '', '整合測試、開始招募試玩'],
      ['2/10～3/10', '', '', '校園試玩、品質測試，3/10 結案'],
    ].map((r, i) => ({ id: 'p' + i, r })),
    form: [],
    notes: ['12/12（六）提案報告前，依今天的共識修改簡報。由誰改、什麼時候改完？', '固定開會時間要訂在什麼時候？', '詳細時程和遊戲分工，下次再確定。'].map((t, i) => ({ id: 'n' + i, t, done: false })),
    n: 1,
  });
  let W = draft();
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.jobs && s.phases && s.notes && s.form) {
    if (s.v === 2) W = s; else W = { ...s, v: 2, jobs: W.jobs, prev: s.jobs }; // 換成新的分工模擬；其他內容和上一版分工都保留
  } } catch { }
  W.gh ||= []; // 已加入 GitHub 組織的人
  const msg = t => { $('#workmsg').textContent = t; };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(W)); } catch { msg('瀏覽器無法自動儲存，離開前請先下載分工 MD。'); } };
  const PE = (() => { const d = document.createElement('div'); try { d.contentEditable = 'plaintext-only'; return 'plaintext-only'; } catch { return 'true'; } })();
  const ed = (path, t, label) => `<div class="we" contenteditable="${PE}" role="textbox" spellcheck="false" aria-label="${label}" data-path="${path}">${esc(t)}</div>`;

  function draw() {
    const f = document.activeElement?.dataset?.k;
    const left = ALL.filter(m => !W.form.includes(m));
    $('#urgent').innerHTML = `<p class="urgent"><strong>今晚 23:59 前</strong><span>填寫 WC 換桌論壇學員志願序表單。${left.length ? `逾時不再提醒，採隨機分配。` : '大家都填好了。'}</span></p>`;
    $('#mine').innerHTML = ALL.map(m => { const a = W.jobs.filter(j => j.lead.includes(m)).map(j => esc(j.t)); return `<li class="${a.length ? '' : 'none'}"><b>${m}</b>${a.join('<br>') || '還沒有主責'}</li>`; }).join('');
    $('#prevWork').hidden = !W.prev;
    $('#jobs').innerHTML = W.jobs.map((j, i) => `<div class="job ${j.lead.length ? '' : 'nolead'}"><div>${ed(`jobs.${i}.t`, j.t, '工作項目')}${j.lead.length ? '' : '<small>還沒有主責</small>'}</div><div class="who" role="group" aria-label="${esc(j.t)}的人員">${ALL.map(m => { const r = j.lead.includes(m) ? 'lead' : j.help.includes(m) ? 'help' : ''; return `<button type="button" class="${r}" data-k="${j.id}${m}" data-job="${i}" data-m="${m}" aria-label="${m}${r === 'lead' ? '，主責' : r ? '，協助' : ''}">${m}${r ? `<i>${r === 'lead' ? '主責' : '協助'}</i>` : ''}</button>`; }).join('')}</div>${ed(`jobs.${i}.note`, j.note, '時間與備註')}<button type="button" class="wx" data-rm="jobs" data-i="${i}" aria-label="刪除${esc(j.t)}">×</button></div>`).join('') + '<button type="button" class="wadd" data-add="jobs">＋ 新增工作</button>';
    $('#phases').innerHTML = `<table class="tbl"><thead><tr><th>期間</th><th>整段可投入</th><th>受限的人</th><th>適合做的事</th></tr></thead><tbody>${W.phases.map((p, i) => `<tr>${p.r.map((c, k) => `<td data-l="${['期間', '可投入', '受限', '適合做的事'][k]}">${ed(`phases.${i}.r.${k}`, c, ['期間', '整段可投入', '受限的人', '適合做的事'][k])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    $('#notes').innerHTML = `<div class="boxes"><div class="formbox"><h3>WC 換桌論壇學員志願序表單</h3><p><strong>12/08（二）23:59 前繳交。</strong>沒有在時間內填寫，不會再提醒，並採隨機分配。</p><p>表單連結請看群組。</p><p>填好的人，點一下名字：</p><div class="who">${ALL.map(m => `<button type="button" class="${W.form.includes(m) ? 'lead' : ''}" data-k="f${m}" data-form="${m}" aria-pressed="${W.form.includes(m)}">${m}${W.form.includes(m) ? '<i>已填</i>' : ''}</button>`).join('')}</div></div>
      <div class="formbox ghbox"><h3>把大家加入 GitHub 組織</h3><p>散會前，每個人提供 GitHub 帳號，由管理員邀請加入 STP-INFOTIMES，再到信箱或 GitHub 通知接受邀請。</p><p><a class="bigbtn" href="${ORG}" target="_blank" rel="noopener">開啟組織成員頁</a></p><p>已加入的人，點一下名字：</p><div class="who">${ALL.map(m => `<button type="button" class="${W.gh.includes(m) ? 'lead' : ''}" data-k="g${m}" data-gh="${m}" aria-pressed="${W.gh.includes(m)}">${m}${W.gh.includes(m) ? '<i>已加入</i>' : ''}</button>`).join('')}</div></div></div>
      <div>
      <ul class="todo">${W.notes.map((n, i) => `<li class="${n.done ? 'done' : ''}"><input type="checkbox" data-k="c${n.id}" data-note="${i}" ${n.done ? 'checked' : ''} aria-label="已處理">${ed(`notes.${i}.t`, n.t, '事項')}<button type="button" class="wx" data-rm="notes" data-i="${i}" aria-label="刪除這個事項">×</button></li>`).join('')}</ul><button type="button" class="wadd" data-add="notes">＋ 新增事項</button></div>`;
    if (f) document.querySelector(`[data-k="${CSS.escape(f)}"]`)?.focus({ preventScroll: true });
  }
  const change = fn => { fn(); save(); draw(); msg(''); };
  let removed = null; // 剛刪除的項目，可以復原一次
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.job) change(() => { const j = W.jobs[d.job], m = d.m; if (j.lead.includes(m)) { j.lead = j.lead.filter(x => x !== m); j.help.push(m); } else if (j.help.includes(m)) j.help = j.help.filter(x => x !== m); else j.lead.push(m); });
    if (d.form) change(() => { W.form = W.form.includes(d.form) ? W.form.filter(x => x !== d.form) : [...W.form, d.form]; });
    if (d.gh) change(() => { W.gh = W.gh.includes(d.gh) ? W.gh.filter(x => x !== d.gh) : [...W.gh, d.gh]; });
    if (d.rm) { change(() => { removed = [d.rm, +d.i, W[d.rm].splice(d.i, 1)[0]]; }); $('#workmsg').innerHTML = '已刪除。<button type="button" id="back">復原</button>'; }
    if (b.id === 'back' && removed) change(() => { W[removed[0]].splice(removed[1], 0, removed[2]); removed = null; });
    if (d.add) { change(() => { const id = 'x' + W.n++; W[d.add].push(d.add === 'jobs' ? { id, t: '新工作', lead: [], help: [], note: '' } : { id, t: '新事項', done: false }); }); const x = document.querySelector(`[data-path="${d.add}.${W[d.add].length - 1}.t"]`); x.focus(); getSelection().selectAllChildren(x); }
  });
  document.addEventListener('change', e => { const i = e.target.dataset?.note; if (i !== undefined) change(() => { W.notes[i].done = e.target.checked; }); });
  document.addEventListener('input', e => { const p = e.target.dataset?.path; if (!p) return; const a = p.split('.'), k = a.pop(); a.reduce((o, x) => o[x], W)[k] = e.target.innerText.replace(/ /g, ' ').trim(); save(); });
  document.addEventListener('keydown', e => { if (e.target.dataset?.path && (e.key === 'Enter' || e.key === 'Escape') && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); e.target.blur(); } });

  const names = a => a.join('、') || '待討論', c = s => String(s).replace(/\|/g, '／').replace(/\s*\n\s*/g, '；'), today = () => new Date().toLocaleDateString('sv-SE');
  const text = () => `【時光新聞局 分工草案】\n${W.jobs.map(j => `・${j.t}：主責 ${names(j.lead)}${j.help.length ? `；協助 ${names(j.help)}` : ''}${j.note ? `（${j.note.replace(/。$/, '')}）` : ''}`).join('\n')}\n\n【時間】\n${W.phases.map(({ r }) => `・${r[0]}：${r[3]}`).join('\n')}\n\n【提醒】\n・WC 換桌論壇學員志願序表單，12/08（二）23:59 前繳交。逾時不再提醒，採隨機分配。\n${FORM}\n・散會前加入 GitHub 組織 STP-INFOTIMES${W.gh.length < ALL.length ? `，還沒加入：${ALL.filter(m => !W.gh.includes(m)).join('、')}` : '，大家都加入了'}。\n${ORG}\n${W.notes.filter(n => !n.done).map(n => `・${n.t}`).join('\n')}`;
  const markdown = () => `---\nproject: 時光新聞局\nstatus: proposed\nsource: ["${today()} 會議"]\nlast_updated: ${today()}\nowner: ""\ntags:\n  - 時光新聞局\n  - 分工\n---\n\n# 分工與提醒\n\n今天先談大方向，詳細時程與遊戲分工之後再確定。\n\n## 分工\n\n| 工作 | 主責 | 協助 | 時間與備註 |\n|---|---|---|---|\n${W.jobs.map(j => `| ${c(j.t)} | ${names(j.lead)} | ${j.help.join('、') || '無'} | ${c(j.note)} |`).join('\n')}\n\n## 時間\n\n| 期間 | 整段可投入 | 受限的人 | 適合做的事 |\n|---|---|---|---|\n${W.phases.map(p => `| ${p.r.map(c).join(' | ')} |`).join('\n')}\n\n## 提醒\n\n- [${W.form.length === ALL.length ? 'x' : ' '}] WC 換桌論壇學員志願序表單，12/08 23:59 前繳交（已填：${W.form.join('、') || '尚未登記'}）：${FORM}\n- [${W.gh.length === ALL.length ? 'x' : ' '}] 散會前加入 GitHub 組織 STP-INFOTIMES（已加入：${W.gh.join('、') || '尚未登記'}）：${ORG}\n${W.notes.map(n => `- [${n.done ? 'x' : ' '}] ${c(n.t)}`).join('\n')}\n`;
  $('#copyAll').onclick = async () => { try { await navigator.clipboard.writeText(text()); msg('已複製，可以貼到群組。'); } catch { msg('無法複製，請改用「下載分工 MD」。'); } };
  $('#dlWork').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([markdown()], { type: 'text/markdown' })); a.download = `${today()}_分工與提醒.md`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
  $('#resetWork').onclick = () => { if (confirm('回到分工草案？目前的分工和提醒修改都會清除。')) change(() => { W = { ...draft(), gh: [] }; }); };
  $('#prevWork').onclick = () => change(() => { [W.jobs, W.prev] = [W.prev, W.jobs]; });
  window.WORK = { get: () => W, text, markdown };
  draw();
  if (['#work', '#notice', '#frame'].includes(location.hash)) setTimeout(() => $(location.hash).scrollIntoView({ behavior: 'instant' }), 80);
})();
