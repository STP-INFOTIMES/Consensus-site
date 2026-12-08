'use strict';
// 玩法主軸圖：網站流程圖、Obsidian Canvas、MD 內的 Mermaid 共用同一份內容
window.MAP = (() => {
  const G = { enter: ['進入遊戲', '#66847C'], play: ['查一個案件', '#C47B45'], long: ['持續玩下去', '#89769A'], make: ['製作與驗證', '#C7A85B'], pitch: ['提案簡報', '#263E50'] };
  const groups = secs => Object.entries(G).map(([g, [name, color]]) => ({ g, name, color, list: secs.map((s, i) => ({ s, n: i + 1 })).filter(x => x.s.g === g) })).filter(x => x.list.length);
  const game = secs => groups(secs).filter(x => x.g !== 'pitch'); // 流程圖只放玩法
  const flat = s => String(s).replace(/\s*\n\s*/g, '；');
  const loop = gs => { const p = gs.find(x => x.g === 'play'), l = gs.find(x => x.g === 'long'); return p && l ? [l.list[0], p.list[0]] : null; };

  function canvas(secs) {
    const W = 360, GAP = 70, nodes = [], edges = [], gs = game(secs);
    const lines = (a, per) => a.reduce((n, t) => n + Math.ceil([...flat(t)].length / per), 0);
    const height = (a, head) => head + Math.max(1, lines(a, 16)) * 28 + a.length * 6 + 44;
    const edge = (a, b, x = {}) => edges.push({ id: `e${edges.length}`, fromNode: a, toNode: b, fromSide: 'right', toSide: 'left', ...x });
    let y = 0;
    for (const { g, name, color, list } of gs) {
      const ph = Math.max(...list.map(x => height(x.s.pts.map(p => p.t), 60))), wh = Math.max(...list.map(x => height(x.s.why.map(p => p.t), 40)));
      const h = ph + wh + 60 + 80;
      nodes.push({ id: 'g-' + g, type: 'group', x: -40, y, width: list.length * (W + GAP) - GAP + 80, height: h, label: name, color });
      list.forEach(({ s, n }, i) => {
        const x = i * (W + GAP);
        nodes.push({ id: s.id, type: 'text', x, y: y + 40, width: W, height: ph, color, text: `## ${n}. ${flat(s.title)}\n${s.pts.map(p => `- ${flat(p.t)}`).join('\n')}` });
        if (s.why.length) {
          nodes.push({ id: s.id + '-why', type: 'text', x, y: y + 40 + ph + 60, width: W, height: wh, text: `**為什麼這樣設計**\n${s.why.map(p => `- ${flat(p.t)}`).join('\n')}` });
          edge(s.id, s.id + '-why', { fromSide: 'bottom', toSide: 'top', toEnd: 'none' });
        }
        if (i) edge(list[i - 1].s.id, s.id);
      });
      y += h + 130;
    }
    for (let i = 1; i < gs.length; i++) edge('g-' + gs[i - 1].g, 'g-' + gs[i].g, { fromSide: 'bottom', toSide: 'top' });
    if (loop(gs)) edge('g-long', 'g-play', { fromSide: 'left', toSide: 'left', label: '下一個案件' });
    return JSON.stringify({ nodes, edges }, null, '\t');
  }
  function mermaid(secs) {
    const gs = game(secs), id = x => 'n' + x.n, txt = x => `${id(x)}["${x.n} ${flat(x.s.title).replace(/"/g, '＂')}"]`;
    const all = gs.flatMap(x => x.list), lp = loop(gs);
    return `flowchart TD\n${gs.map(x => `  subgraph ${x.g}["${x.name}"]\n${x.list.map(y => '    ' + txt(y)).join('\n')}\n  end`).join('\n')}\n  ${all.map(id).join(' --> ')}${lp ? `\n  ${id(lp[0])} -. 下一個案件 .-> ${id(lp[1])}` : ''}`;
  }
  return { G, groups, game, canvas, mermaid };
})();
