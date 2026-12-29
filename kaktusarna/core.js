const Core = (() => {
  const STATES = ['healthy', 'dry1', 'dry2', 'rot1', 'rot2'];
  const STATE_FILE = { healthy: 'zdravy', dry1: 'suchy1', dry2: 'suchy2', rot1: 'shnily1', rot2: 'shnily2', bloom: 'kvetouci' };
  const KINDS = { saguaro: 'Saguaro', pad: 'Opuncie', ball: 'Koule', column: 'Trs sloupů', stack: 'Skládaný' };
  const MODES = { grid: 'Mřížka', offset: 'Střídavá mřížka', ribs: 'Po žebrech', spiral: 'Spirála', random: 'Náhodně', none: 'Bez trnů' };
  const GLYPHS = { single: 'Jeden', fan: 'Vějíř', cross: 'Křížek', star: 'Hvězdice', dot: 'Tečka' };
  const LINES = { none: 'Bez obrysu', shadow: 'Jen na stinné straně', full: 'Celý, proměnlivý' };
  const LOOKS = {
    paper: { label: 'Výstřižek', style: { outline: 3, line: 'none', hand: .6, facet: .7, teeth: .45, shade: .6, ink: 0, ribs: 1 }, thorns: { width: 3 }, out: { pixel: '0' } },
    lino: { label: 'Linoryt', style: { outline: 5, line: 'full', hand: .8, facet: .45, teeth: 1, shade: .7, ink: .9, ribs: 2 }, thorns: { width: 3.5 }, out: { pixel: '0' } },
    pixel: { label: 'Pixely', style: { outline: 3, line: 'shadow', hand: .4, facet: .3, teeth: .6, shade: .75, ink: 0, ribs: 0 }, thorns: { width: 2 }, out: { pixel: '1', frame: '64' } },
  };
  // Ručně zvolené tlumené palety: náhodné HSL dávalo syté "clipartové" zelené.
  const pal = (label, body, thorn, flower, dry, dryThorn, rot, spot, rotThorn) => ({ label, body, thorn, flower, dry, dryThorn, rot, spot, rotThorn });
  const PALETTES = {
    sage: pal('Šalvěj', '#7c9473', '#efe3c8', '#c8553d', '#b39b6d', '#6e5540', '#6b6640', '#3e2b2f', '#9a8a68'),
    agave: pal('Agáve', '#5f8a87', '#e9e0cc', '#d98a7a', '#a89a84', '#5f5148', '#5c6350', '#35303a', '#94917f'),
    olive: pal('Oliva', '#8a8b4a', '#f0dfb0', '#b8405e', '#b58d58', '#6b4630', '#6e5c35', '#402a24', '#a08a5c'),
    bottle: pal('Lahvová', '#3f6b57', '#e6d5a8', '#e0a13c', '#9c8258', '#57412f', '#56573a', '#2e2426', '#8f8460'),
    nopal: pal('Nopál', '#93a65a', '#5a3b2e', '#d65f4a', '#c2a066', '#6b4a35', '#7a6a3c', '#4a2f2c', '#54402f'),
    ash: pal('Popel', '#8b9a8e', '#4a3f45', '#b5657e', '#b3a58d', '#62544c', '#6f6a5a', '#3c3238', '#4c4543'),
    plum: pal('Švestka', '#7b6480', '#ead9c2', '#e6b450', '#a58a78', '#584440', '#5d4a4a', '#2f2230', '#9c8880'),
    straw: pal('Stepní', '#a39a5e', '#4f3a2c', '#c4503a', '#bfa678', '#6a5040', '#77683f', '#45302a', '#54422f'),
  };
  const FROM = { bottom: 'Odspodu', tips: 'Od konců', random: 'Náhodně' };

  // Tvar = poloviční šířka (0..1) v místě t (0 = základna, 1 = vrchol).
  const ell = (t, c) => Math.sqrt(Math.max(0, 1 - ((t - c) / (t < c ? c : 1 - c)) ** 2));
  const lin = pts => t => { for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [a, x] = pts[i - 1], [b, y] = pts[i]; return x + (y - x) * (t - a) / (b - a); } return pts.at(-1)[1]; };
  const poly = (label, pts) => ({ label, f: lin(pts), br: pts.map(p => p[0]) });
  const SHAPES = {
    capsule: { label: 'Kapsle', br: [], f: (t, p) => { const r = Math.min(.5, p.w / 2 / p.h); return t < r ? ell(t / r / 2, .5) : t > 1 - r ? ell((1 - t) / r / 2, .5) : 1; } },
    ellipse: { label: 'Elipsa', br: [], f: t => ell(t, .5) },
    pad: { label: 'List', br: [], f: t => ell(t, .62) },
    rect: poly('Obdélník', [[0, 1], [1, 1]]),
    trapezoid: poly('Lichoběžník', [[0, .62], [1, 1]]),
    triangle: poly('Trojúhelník', [[0, 1], [1, 0]]),
    diamond: poly('Kosočtverec', [[0, 0], [.5, 1], [1, 0]]),
    hexagon: poly('Šestiúhelník', [[0, .5], [.5, 1], [1, .5]]),
    octagon: poly('Osmiúhelník', [[0, .45], [.28, 1], [.72, 1], [1, .45]]),
  };

  // [min, max, krok, výchozí]; stejná tabulka řídí ovládací prvky i kontrolu načtených dat.
  const NUM = {
    'growth.min': [.3, 1, .01, .7], 'growth.fresh': [.3, 1, .01, .7], 'growth.perSize': [1, 3, 1, 1],
    'style.outline': [0, 8, .5, 3], 'style.shade': [0, 1, .05, .6], 'style.ribs': [0, 9, 1, 1], 'style.hand': [0, 1, .05, .6], 'style.facet': [0, 1, .05, .7], 'style.teeth': [0, 1, .05, .45], 'style.ink': [0, 1, .05, 0],
    'thorns.spacing': [8, 60, 1, 26], 'thorns.length': [2, 40, 1, 12], 'thorns.width': [.5, 6, .25, 3], 'thorns.jitter': [0, 1, .05, .5], 'thorns.gaps': [0, 1, .05, .4],
    'flowers.count': [1, 30, 1, 4], 'flowers.size': [6, 50, 1, 20],
    'dry.first': [.1, .9, .05, .45], 'rot.first': [.1, .9, .05, .45],
    'dry.strength': [0, 1, .05, .9], 'dry.shrink': [0, .7, .05, .3], 'dry.wrinkle': [0, 1, .05, .7], 'dry.droop': [0, 90, 1, 28], 'dry.cracks': [0, 1, .05, .8],
    'dry.thornDrop': [0, 1, .05, .5], 'dry.thornLen': [.1, 1.5, .05, .8], 'dry.thornDroop': [0, 1, .05, .5],
    'rot.strength': [0, 1, .05, .75], 'rot.shrink': [0, .7, .05, .05], 'rot.wrinkle': [0, 1, .05, .15], 'rot.droop': [0, 90, 1, 30], 'rot.lean': [0, 60, 1, 14],
    'rot.amount': [0, 1, .05, .65], 'rot.spotSize': [.3, 2, .05, 1], 'rot.holes': [0, 1, .05, .35], 'rot.mold': [0, 1, .05, .15],
    'rot.thornDrop': [0, 1, .05, .4], 'rot.thornLen': [.1, 1.5, .05, .9], 'rot.thornDroop': [0, 1, .05, .7],
    'out.pad': [0, .3, .01, .06],
  };
  const PART = { w: [8, 400, 1, 60], h: [8, 500, 1, 120], angle: [-180, 180, 1, 0], bend: [-180, 180, 1, 0], u: [-1, 1, .01, 0], t: [0, 1, .01, .5] };
  const COL = { 'color.body': '#7c9473', 'color.thorn': '#efe3c8', 'color.flower': '#c8553d', 'dry.color': '#b39b6d', 'dry.thornColor': '#6e5540', 'rot.color': '#6b6640', 'rot.spotColor': '#3e2b2f', 'rot.thornColor': '#9a8a68' };
  const ENUM = { look: [LOOKS, 'paper'], 'style.line': [LINES, 'none'], kind: [KINDS, 'saguaro'], 'thorns.mode': [MODES, 'grid'], 'thorns.glyph': [GLYPHS, 'single'], 'rot.from': [FROM, 'bottom'], 'out.frame': [{ 32: 1, 64: 1, 128: 1, 256: 1, 512: 1, 1024: 1 }, '256'], 'out.pixel': [{ 0: 1, 1: 1, 2: 1, 4: 1, 8: 1 }, '0'] };
  const BOOL = { 'thorns.edge': true, 'rot.clearSpots': true };
  const SEED = ['seed', 'thorns.seed', 'dry.seed', 'rot.seed', 'flowers.seed'];

  const get = (o, path) => path.split('.').reduce((a, k) => a?.[k], o);
  const set = (o, path, v) => { const k = path.split('.'), l = k.pop(); k.reduce((a, x) => a[x] ??= {}, o)[l] = v; };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const clone = o => JSON.parse(JSON.stringify(o));
  const RAD = Math.PI / 180;
  const noise = r => { const k = Array.from({ length: 7 }, () => r() * 2 - 1); return t => { const x = clamp(t, 0, 1) * 5.999, i = Math.floor(x), q = x - i, e = q * q * (3 - 2 * q); return k[i] + (k[i + 1] - k[i]) * e; }; };

  function rng(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
    h = Math.imul(h ^ h >>> 16, 2246822507); h ^= h >>> 13;
    const r = () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    r(); r();
    r.range = (a, b) => a + (b - a) * r();
    r.pick = a => a[Math.floor(r() * a.length)];
    return r;
  }

  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, k) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
  function hsl(h, s, l) { const f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); }

  // Posun odstínu: stín jde k modré, světlo ke žluté. Pouhé ztmavení působí mrtvě.
  function ramp(c, target, dh, ds, dl) {
    const [r, g, b] = hex(c).map(v => v / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m, l = (M + m) / 2, s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    let h = d ? 60 * (M === r ? (g - b) / d : M === g ? (b - r) / d + 2 : (r - g) / d + 4) : target; const to = ((target - h + 540) % 360) - 180;
    h = (h + Math.sign(to) * Math.min(Math.abs(to), dh) + 360) % 360; return hsl(h, clamp(s + ds, 0, 1), clamp(l + dl, .04, .96));
  }
  const SCALED = ['strength', 'shrink', 'wrinkle', 'droop', 'lean', 'cracks', 'amount', 'holes', 'mold', 'thornDrop', 'thornDroop'];
  // Nastavení popisuje silnou úroveň, mírná se z něj odvozuje. Obě tak sdílejí skvrny, praskliny i opadané trny.
  function condition(p, state) {
    const type = state.slice(0, 3), s = type === 'dry' || type === 'rot' ? { type, ...p[type] } : null; if (!s || state.at(-1) === '2') return s;
    const k = s.first; for (const x of SCALED) if (x in s) s[x] *= k;
    s.thornLen = 1 + (s.thornLen - 1) * k; s.thornColor = mix(p.color.thorn, s.thornColor, k); if (s.spotSize) s.spotSize *= .7 + .3 * k; return s;
  }
  const sprites = p => [...STATES.flatMap(state => Array.from({ length: p.sizes }, (_, i) => ({ state, size: i + 1 }))), { state: 'bloom', size: p.sizes }];
  function colors(p, state) {
    const s = condition(p, state), body = s ? mix(p.color.body, s.color, s.strength) : p.color.body, k = p.style.shade, line = ramp(body, 230, 45, .02, -.3), dark = ramp(body, 230, 34 * k, .03, -.2 * k);
    const c = { body, dark: mix(dark, line, p.style.ink), light: ramp(body, 60, 22 * k, .06 * k, .15 * k), rib: ramp(body, 230, 20, .02, -.11), line, thorn: s ? s.thornColor : p.color.thorn, flower: p.color.flower };
    c.thornDark = mix(c.thorn, p.style.ink > .5 ? c.body : c.dark, .4); c.flowerDark = ramp(c.flower, 300, 20, 0, -.14);
    if (s?.type === 'rot') Object.assign(c, { halo: mix(body, s.spotColor, .5), spot: s.spotColor, core: ramp(s.spotColor, 260, 20, 0, -.09), mold: mix(s.spotColor, '#cfd2b4', .7) });
    return c;
  }
  const byId = p => new Map(p.parts.map(x => [x.id, x]));
  function sizeOf(part, ids) { let s = part.size; for (let q = ids.get(part.parent); q; q = ids.get(q.parent)) s = Math.max(s, q.size); return s; }

  // Celá geometrie pracuje v souřadnicích (u, t) na části, takže trny a skvrny drží na místě
  // i po ohnutí, sesychání nebo zmenšení.
  const N = 48;
  function geometry(part, base, angle, k, warp, style, seed) {
    const nr = rng(seed + '|hand|' + part.id), left = noise(nr), right = noise(nr), axis = noise(nr), H = style.hand, skew = H * .2 * (nr() * 2 - 1), taper = H * .22 * (nr() - .3), a0 = axis(0);
    const cx = [base.x], cy = [base.y], ca = [], h = part.h * k, bend = part.bend * RAD, lean = (warp.lean || 0) * RAD;
    for (let i = 0; i <= N; i++) {
      const t = i / N, a = angle + bend * clamp((t - .12) / .43, 0, 1) + lean * t; ca.push(a);
      if (i) { const m = (a + ca[i - 1]) / 2; cx.push(cx[i - 1] + Math.sin(m) * h / N); cy.push(cy[i - 1] - Math.cos(m) * h / N); }
    }
    const f = SHAPES[part.shape].f, sh = warp.shrink || 0, wr = warp.wrinkle || 0;
    const hw = t => part.w / 2 * k * f(t, part) * (1 - sh * Math.sin(Math.PI * clamp(t, .1, .9))) * (1 - wr * .16 * (1 + Math.sin(t * part.h / 7 + part.id * 2)) / 2);
    const at = (u, t) => {
      const x = clamp(t, 0, 1) * N, i = Math.min(N - 1, Math.floor(x)), q = x - i, a = ca[i] + (ca[i + 1] - ca[i]) * q, tt = clamp(t, 0, 1), side = 1 + H * .2 * (u < 0 ? left : right)(tt);
      const w = u * hw(tt) * side * (1 - taper * (tt - .4)) + H * .09 * part.w * k * (axis(tt) - a0) * Math.min(1, tt * 3), up = u * skew * part.w * k * tt * f(tt, part);
      return { x: cx[i] + (cx[i + 1] - cx[i]) * q + Math.cos(a) * w + Math.sin(a) * up, y: cy[i] + (cy[i + 1] - cy[i]) * q + Math.sin(a) * w - Math.cos(a) * up, a };
    };
    const g = { part, k, at, angle }; g.outline = rim(part, style.facet, seed).map(([u, t]) => at(u, t)); return g;
  }
  // Hranatost: málo nepravidelně rozmístěných vrcholů, každá strana má vlastní.
  function rim(part, facet = 0, seed = '') {
    const br = SHAPES[part.shape].br, r = rng(seed + '|rim|' + part.id), side = () => {
      const n = facet ? Math.round(17 - 9 * facet) + (Math.abs(part.bend) > 40 ? 2 : 0) : 44, a = [...br, ...br.length ? [] : [0, 1]];
      for (let i = 0; i <= n; i++) { const t = clamp((1 - Math.cos(Math.PI * (i + (facet && i && i < n ? (r() - .5) * .7 * facet : 0)) / n)) / 2, 0, 1); if (!facet || a.every(b => Math.abs(b - t) > .025)) a.push(t); }
      const cut = cutOf(part); return [...new Set(cut ? [cut, ...a.filter(t => t > cut + .03)] : a)].sort((x, y) => x - y);
    };
    return [...side().map(t => [1, t]), ...side().reverse().map(t => [-1, t])];
  }
  const cutOf = part => part.parent == null && SHAPES[part.shape].f(0, part) < .3 ? .09 : 0;
  function inside(pt, pts) {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if (a.y > pt.y !== b.y > pt.y && pt.x < (b.x - a.x) * (pt.y - a.y) / (b.y - a.y) + a.x) c = !c; }
    return c;
  }

  const memo = new Map();
  function cached(key, f) { let v = memo.get(key); if (!v) { if (memo.size > 400) memo.clear(); memo.set(key, v = f()); } return v; }

  function thornsOf(p, part) {
    const o = p.thorns; if (o.mode === 'none') return [];
    return cached(JSON.stringify(['t', o, p.style.ribs, part.id, part.shape, part.w, part.h]), () => {
      const r = rng(o.seed + '|t|' + part.id), gr = rng(o.seed + '|g|' + part.id), bald = Array.from({ length: 4 }, () => [gr() * 2 - 1, gr(), .35 + gr() * .4]), bare = (u, t) => bald.some(([a, b, d]) => Math.hypot((u - a) * .5, (t - b) * Math.max(1, h / w * .6)) < d * o.gaps), long = q => o.jitter && q > .86 ? 1 + o.jitter * .8 : 1, f = SHAPES[part.shape].f, { w, h } = part, sp = o.spacing, out = [];
      const put = (x, y) => {
        const j = o.mode === 'random' ? 0 : o.jitter * sp * .45, rx = (r() * 2 - 1) * j, ry = (r() * 2 - 1) * j, ra = (r() * 2 - 1), a = r(), b = r();
        const t = clamp((y + ry) / h, .02, .98), half = f(t, part) * w / 2; if (half < 3) return;
        const u = (x + rx) / half; if (Math.abs(u) > .9 || bare(u, t)) return;
        out.push({ u, t, ang: u * 1.1 + ra * (o.mode === 'random' ? 1.2 : o.jitter * 1.2), len: (1 - o.jitter * .6 * a) * long(b), r: a, q: b, edge: 0 });
      };
      if (o.mode === 'random') {
        const pts = [], n = Math.ceil(w * h / sp / sp * 14);
        for (let i = 0; i < n; i++) { const x = (r() - .5) * w, y = r() * h; if (Math.abs(x) < f(y / h, part) * w / 2 * .88 && pts.every(q => (q[0] - x) ** 2 + (q[1] - y) ** 2 > (sp * .8) ** 2)) pts.push([x, y]); }
        pts.forEach(q => put(...q));
      } else if (o.mode === 'spiral') {
        const n = Math.max(2, Math.round(w * h * .8 / sp / sp));
        for (let i = 0; i < n; i++) { const y = (i + .5) / n * h; put((((i * .618034) % 1) * 2 - 1) * .84 * f(y / h, part) * w / 2, y); }
      } else {
        const rows = Math.max(1, Math.floor((h - sp * .4) / sp)), y0 = (h - (rows - 1) * sp) / 2, cols = Math.ceil(w / 2 / sp) + 1, ribs = p.style.ribs || 3;
        for (let i = 0; i < rows; i++) {
          const y = y0 + i * sp;
          if (o.mode === 'ribs') for (let c = 0; c <= ribs; c++) put((-1 + 2 * (c + .5) / (ribs + 1)) * f(y / h, part) * w / 2 * .94, y);
          else for (let c = -cols; c <= cols; c++) put((c + (o.mode === 'offset' && i % 2 ? .5 : 0)) * sp, y);
        }
      }
      if (o.edge) {
        const pts = rim(part).map(([u, t]) => ({ u, t, x: u * f(t, part) * w / 2, y: t * h }));
        let next = sp * .5;
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i], d = Math.hypot(b.x - a.x, b.y - a.y);
          for (; next <= d; next += sp * (1 + (r() - .5) * o.jitter)) {
            const m = next / d, t = a.t + (b.t - a.t) * m, u = a.u + (b.u - a.u) * m, z = (r() * 2 - 1) * o.jitter * .5, x = r(), y = r();
            if (t > .04 && !bare(u, t)) out.push({ u: u * .94, t, ang: Math.atan2(b.y - a.y, -(b.x - a.x)) + z, len: (1 - o.jitter * .6 * x) * long(y), r: x, q: y, edge: 1 });
          }
          next -= d;
        }
      }
      return out;
    });
  }

  function spotsOf(p, part, depth, o) {
    if (!o.amount) return [];
    return cached(JSON.stringify(['s', o.seed, o.from, part.id, depth]), () => {
      const r = rng(o.seed + '|r|' + part.id), a = [];
      for (let i = 0; i < 9; i++) {
        const u = r.range(-.95, .95), t = r.range(.04, .97), x = r(), h = Math.min(1, depth * .3 + t * .7);
        a.push({ i, u, t, score: o.from === 'random' ? x : (o.from === 'bottom' ? h : 1 - h) * .75 + x * .25, size: r.range(.3, .95), hole: r(), mold: Array.from({ length: 4 }, () => [r() * 6.28, r(), r()]), rim: Array.from({ length: 8 }, () => r.range(.62, 1.2)) });
      }
      return a.sort((x, y) => x.score - y.score);
    }).filter((s, i) => s.score <= o.amount || part.parent == null && i === 0);
  }

  function layout(p, size, state) {
    const ids = byId(p), done = new Map(), geos = [], st = condition(p, state), n = p.sizes, g0 = n > 1 ? p.growth.min + (1 - p.growth.min) * (size - 1) / (n - 1) : 1;
    const visit = (part, parent, depth) => {
      const from = sizeOf(part, ids); if (from > size || done.has(part.id)) return;
      const k = g0 * (from === size && size > 1 ? p.growth.fresh : 1), r = rng((st ? st.seed : '') + '|d|' + part.id), side = r() < .5 ? -1 : 1, x = r();
      let base = { x: 0, y: 0, a: 0 }, angle = part.angle * RAD; const warp = st ? { shrink: st.shrink, wrinkle: st.wrinkle } : {};
      if (parent) {
        base = parent.at(part.u, part.t); angle += base.a;
        if (st) { const w = Math.atan2(Math.sin(angle), Math.cos(angle)), s = Math.abs(w) < .03 ? side : Math.sign(w); angle = w + s * Math.min(st.droop * RAD * (.55 + .45 * x), Math.max(0, 2.6 - Math.abs(w))); }
      } else if (st) warp.lean = side * (st.lean || 0);
      if (!parent) base.y = cutOf(part) * part.h * k * Math.cos(angle);
      const g = geometry(part, base, angle, k, warp, p.style, p.seed); g.depth = depth; g.base = base; done.set(part.id, g);
      const kids = p.parts.filter(c => c.parent === part.id);
      kids.filter(c => !c.front).forEach(c => visit(c, g, depth + 1)); geos.push(g); kids.filter(c => c.front).forEach(c => visit(c, g, depth + 1));
    };
    p.parts.filter(x => x.parent == null).forEach(x => visit(x, null, 0));

    for (const g of geos) {
      const { part, k } = g;
      g.spots = st?.type === 'rot' ? spotsOf(p, part, g.depth, st).map(s => {
        const c = g.at(s.u, s.t), rad = Math.min(part.w, part.h) * .5 * k * s.size * st.spotSize;
        const e = g.at(Math.sign(s.u) * .97, Math.max(s.t, .14));
        return { ...s, x: c.x, y: c.y, rad, bite: s.rim.map((_, i) => { const a = i / 8 * 6.2832, m = s.rim[(i + 3) % 8] * Math.min(rad * .5, part.w * k * .2); return { x: e.x + Math.cos(a) * m, y: e.y + Math.sin(a) * m * 1.3 }; }), pts: (q, turn = 0, dy = 0) => s.rim.map((_, i) => { const a = i / 8 * 6.2832 + g.angle, m = s.rim[(i + turn) % 8]; return { x: c.x + Math.cos(a) * rad * m * q, y: c.y + (Math.sin(a) * m * q * 1.15 + dy) * rad }; }) };
      }) : [];
      g.cracks = [];
      if (st?.type === 'dry') {
        const r = rng(st.seed + '|c|' + part.id), n = Math.round(st.cracks * 6);
        for (let i = 0; i < 6; i++) { const u = r.range(-.7, .75), t = r.range(.08, .7), len = r.range(.1, .3), wd = r.range(1.6, 4) / part.w * 2, j = r.range(-.08, .08), q = [[u, t], [u + wd + j, t + len * .35], [u + j * 1.5, t + len], [u - wd * .4 + j, t + len * .55]].map(([x, y]) => g.at(clamp(x, -.98, .98), Math.min(y, .98))); if (i < n) g.cracks.push(q); }
      }
      g.thorns = []; g.flowers = [];
      for (const o of thornsOf(p, part)) {
        if (o.t < cutOf(part) + .02 || st && o.r < st.thornDrop || st?.thornDrop === 1) continue;
        const c = g.at(o.u, o.t); if (!inside(c, g.outline) || g.spots.some(q => q.hole < st.holes && inside(c, q.bite))) continue;
        let a = c.a + o.ang, len = p.thorns.length * k * o.len;
        if (st) { const w = Math.atan2(Math.sin(a), Math.cos(a)), down = w < 0 ? -Math.PI : Math.PI; a = w + (down - w) * st.thornDroop * (.45 + .4 * o.q); len *= st.thornLen * (1 - .3 * o.q); }
        if (st?.type === 'rot' && st.clearSpots && g.spots.some(s => Math.hypot(s.x - c.x, s.y - c.y) < s.rad * .85)) continue;
        if (o.edge && geos.some(q => q !== g && (inside(c, q.outline) || inside({ x: c.x + Math.sin(a) * len, y: c.y - Math.cos(a) * len }, q.outline)))) continue;
        g.thorns.push({ ...o, x: c.x, y: c.y, a, len });
      }
    }
    if (state === 'bloom') {
      const all = geos.flatMap(g => {
        const r = rng(p.flowers.seed + '|f|' + g.part.id), mk = (u, t, turn, k, order) => { const c = g.at(u, t); return { g, order, x: c.x, y: c.y, a: c.a + turn, r: p.flowers.size * g.k / 2 * k, petals: [-.85, .7, -.15].map(a => [a + r.range(-.2, .2), r.range(1.3, 2.1), r.range(.35, .55)]) }; };
        const a = [mk(0, 1, 0, 1, r())];
        for (let i = 0; i < 40; i++) { const t = r.range(.5, .97), rim = r() < .7, u = rim ? (r() < .5 ? -.86 : .86) : r.range(-.6, .6); a.push(mk(u, t, u * (1.6 - t), r.range(.65, 1), 1 + r() + (1 - t))); }
        return a;
      }).sort((a, b) => a.order - b.order), open = all.filter(f => !geos.some(q => q !== f.g && inside(f, q.outline))), picked = new Set();
      // Pořadí nezávisí na počtu, takže přidání květu nepohne s ostatními. Rozestup se povolí, až když dojde místo.
      for (const [list, gap] of [[open, 1.5], [open, .8], [open, 0], [all, 0]]) for (const f of list) if (picked.size < p.flowers.count && !picked.has(f) && [...picked].every(q => Math.hypot(q.x - f.x, q.y - f.y) >= gap * p.flowers.size * f.g.k)) picked.add(f);
      for (const f of picked) f.g.flowers.push(f);
    }
    return { parts: geos, state, size, st };
  }

  function bounds(p, l) {
    const b = { x0: 0, x1: 0, y0: 0, y1: 0 }, add = (x, y, r) => { b.x0 = Math.min(b.x0, x - r); b.x1 = Math.max(b.x1, x + r); b.y0 = Math.min(b.y0, y - r); b.y1 = Math.max(b.y1, y + r); };
    for (const g of l.parts) {
      g.outline.forEach(q => add(q.x, q.y, p.style.outline / 2 + .5)); g.thorns.forEach(t => add(t.x, t.y, t.len + p.thorns.width));
      for (const f of g.flowers) add(f.x, f.y, f.r * 2.2 + p.style.outline);
    }
    return b;
  }
  // Jedno měřítko a pivot pro všechny sprity, jinak by kaktus ve hře mezi stavy poskakoval.
  function view(p, frame) {
    const u = cached('v' + JSON.stringify({ ...p, name: 0, out: 0, color: 0 }), () => { const a = []; for (const q of sprites(p)) a.push(bounds(p, layout(p, q.size, q.state))); return { w: Math.max(...a.map(b => Math.max(-b.x0, b.x1))) * 2, y0: Math.min(...a.map(b => b.y0)), y1: Math.max(...a.map(b => b.y1)) }; });
    const m = frame * p.out.pad, k = Math.min((frame - 2 * m) / u.w, (frame - 2 * m) / (u.y1 - u.y0)); return { k, ox: frame / 2, oy: frame - m - u.y1 * k };
  }

  const pathOf = (c, pts, close = true) => { c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); if (close) c.closePath(); };
  function draw(ctx, p, l, v, minLine = 0, flowersOnly = false) {
    const c = colors(p, l.state), px = w => Math.max(w, minLine / v.k), y = p.style, fill = (pts, col) => { pathOf(ctx, pts); ctx.fillStyle = col; ctx.fill(); };
    ctx.save(); ctx.translate(v.ox, v.oy); ctx.scale(v.k, v.k); ctx.lineCap = ctx.lineJoin = 'round';
    // Hranice světla a stínu má zuby jako žebra kaktusu, rovný pruh vypadá jako lesk na plastu.
    const plane = (g, edge, out, t0, t1, r) => { const n = Math.max(3, Math.round(g.part.h * (t1 - t0) / 17)), a = []; for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * clamp((i + (i && i < n ? (r() - .5) * .5 : 0)) / n, 0, 1), d = (i % 2 ? .3 : -.12) * y.teeth * (.5 + r()); a.push(g.at(i === 0 && t0 || i === n && t1 < 1 ? out : edge + Math.sign(out) * d, t)); } return [...a, g.at(out, t1), ...Array.from({ length: 13 }, (_, i) => g.at(out, t1 + (t0 - t1) * i / 12))]; };
    const flower = f => { const at = (a, d) => ({ x: f.x + Math.sin(f.a + a) * d, y: f.y - Math.cos(f.a + a) * d }); f.petals.forEach(([a, n, w], i) => fill([at(a, -f.r * .25), at(a - w, f.r * n * .62), at(a, f.r * n), at(a + w, f.r * n * .55)], i === 1 ? c.flowerDark : c.flower)); };
    const drawn = [];
    if (!flowersOnly) for (const g of l.parts) {
      const holes = g.spots.filter(s => s.hole < l.st.holes), r = rng(p.seed + '|draw|' + g.part.id), mid = g.at(0, .75).a, sh = Math.cos(mid) + .5 * Math.sin(mid) >= 0 ? 1 : -1;
      // Vržený stín odděluje překryté části i bez obrysu.
      if (drawn.length) { ctx.save(); ctx.beginPath(); for (const o of drawn) { o.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.closePath(); } ctx.clip(); const col = y.shade ? c.dark : c.rib, d = 5 * g.k; pathOf(ctx, g.outline.map(q => ({ x: q.x + d, y: q.y + d }))); ctx.fillStyle = ctx.strokeStyle = col; ctx.fill(); pathOf(ctx, g.outline); ctx.lineWidth = px(4 * g.k); ctx.stroke(); ctx.restore(); }
      drawn.push(g.outline);
      ctx.save();
      for (const s of holes) { const h = s.bite; ctx.beginPath(); ctx.rect(-1e4, -1e4, 2e4, 2e4); h.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.closePath(); ctx.clip('evenodd'); }
      ctx.save(); fill(g.outline, c.body); ctx.clip();
      if (y.shade) { const t = r.range(.3, .5); fill(plane(g, sh * .34, sh * 1.4, 0, 1, r), c.dark); fill(plane(g, -sh * .66, -sh * 1.4, t, r.range(.86, .98), r), c.light); if (r() < .6) fill(plane(g, -sh * .8, -sh * 1.4, r.range(.06, .12), t - .1, r), c.light); }
      ctx.fillStyle = c.rib;
      for (let i = 0; i < y.ribs; i++) { const u = (-1 + 2 * (i + 1) / (y.ribs + 1)) * .9; let t = r.range(.05, .2); while (t < .9) { const e = Math.min(.95, t + r.range(.12, .4)), w = Math.max(3 * g.k / (g.part.w * g.k / 2), .02), a = [], b = []; for (let j = 0; j <= 8; j++) { const z = Math.sin(Math.PI * j / 8) * w * .6, q = t + (e - t) * j / 8; a.push(g.at(u - z, q)); b.unshift(g.at(u + z, q)); } pathOf(ctx, [...a, ...b]); ctx.fill(); t = e + r.range(.05, .2); } }
      for (const s of g.spots) fill(s.pts(1.25, 2, -.12), c.halo); for (const s of g.spots) fill(s.pts(1), c.spot); for (const s of g.spots) fill(s.pts(.55, 5, .22), c.core);
      for (const s of g.spots) for (const [a, d, m] of s.mold) if (m < l.st.mold) { const z = Math.max(s.rad * (.08 + d * .1), minLine / v.k), x = s.x + Math.cos(a) * s.rad * .6, w = s.y + Math.sin(a) * s.rad * .6; fill([{ x: x - z, y: w }, { x: x, y: w - z }, { x: x + z * 1.2, y: w + z * .3 }, { x: x, y: w + z * .8 }], c.mold); }
      g.cracks.forEach(q => fill(q, c.line));
      ctx.restore();
      if (y.line !== 'none' && y.outline) { ctx.strokeStyle = c.line; g.outline.forEach((a, i) => { const b = g.outline[(i + 1) % g.outline.length], d = Math.hypot(b.x - a.x, b.y - a.y); if (d < .01) return; const n = (-(b.y - a.y) * .75 + (b.x - a.x) * .65) / d; if (y.line === 'shadow' && n < .1) return; ctx.lineWidth = px(y.outline * (.35 + .85 * Math.max(0, n))); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }); }
      ctx.restore();
      for (const t of g.thorns) {
        const w = px(p.thorns.width * (.6 + .4 * g.k)), m = p.thorns.glyph; ctx.fillStyle = ctx.strokeStyle = !t.edge && t.u * sh > .4 ? c.thornDark : c.thorn;
        const ray = (a, q = 1) => { const x = Math.sin(t.a + a), z = -Math.cos(t.a + a), n = t.len * q; if (minLine) { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(t.x, t.y); ctx.lineTo(t.x + x * n, t.y + z * n); ctx.stroke(); } else fill([{ x: t.x + z * w / 2, y: t.y - x * w / 2 }, { x: t.x + x * n, y: t.y + z * n }, { x: t.x - z * w / 2, y: t.y + x * w / 2 }], ctx.fillStyle); };
        if (m === 'dot' && !t.edge) { const z = Math.max(t.len * .22, w * .6); fill([{ x: t.x - z, y: t.y }, { x: t.x, y: t.y - z * 1.2 }, { x: t.x + z, y: t.y }, { x: t.x, y: t.y + z }], ctx.fillStyle); continue; }
        ray(0); if (m === 'fan') { ray(.65, .75); ray(-.5, .55); }
        if (!t.edge && m === 'cross') [1, 2, 3].forEach(i => ray(i * Math.PI / 2, 1 - i * .12)); if (!t.edge && m === 'star') [1, 2, 3, 4].forEach(i => ray(i * Math.PI * .4, i % 2 ? .65 : .9));
      }
    }
    // Květy až nakonec: samostatná vrstva pak přesně odpovídá kvetoucímu obrázku.
    l.parts.flatMap(g => g.flowers).sort((a, b) => a.y - b.y).forEach(flower);
    ctx.restore();
  }

  function addPart(p, size, r) {
    const ids = byId(p), root = p.parts[0], side = r() < .5 ? -1 : 1, avail = p.parts.filter(x => sizeOf(x, ids) <= size), any = r.pick(avail), id = Math.max(...p.parts.map(x => x.id)) + 1;
    const mk = (q, o) => ({ id, parent: q.id, shape: q.shape, w: q.w, h: q.h, angle: 0, bend: 0, u: 0, t: .5, size, front: false, ...o });
    let o;
    if (p.kind === 'saguaro') { const q = r() < .75 ? root : any; o = mk(q, { shape: root.shape, w: q.w * r.range(.4, .72), h: q.h * r.range(.26, .78), angle: side * r.range(58, 98), bend: -side * r.range(45, 100), u: side * .6, t: r.range(.2, .74) }); }
    else if (p.kind === 'pad') { const q = r() < .55 ? root : any, u = side * r.range(.15, .85); o = mk(q, { w: q.w * r.range(.62, .85), h: q.h * r.range(.68, .92), angle: u * 62, u, t: 1 - Math.abs(u) * .24 - .03, front: r() < .5 }); }
    else if (p.kind === 'ball') { const d = root.w * r.range(.34, .6); o = mk(root, { w: d, h: d * r.range(.85, 1.1), angle: side * r.range(8, 75), u: side * r.range(.3, .85), t: r.range(.04, .8), front: r() < .4 }); }
    else if (p.kind === 'column') { const a = r.range(22, 60); o = mk(root, { w: root.w * r.range(.6, .9), h: root.h * r.range(.4, .85), angle: side * a, bend: -side * a * r.range(.8, 1), u: side * r.range(.3, .75), t: r.range(.03, .14), front: r() < .35 }); }
    else { const s = r.pick(['hexagon', 'octagon', 'diamond', 'rect', 'triangle', 'trapezoid']), up = r() < .5; o = mk(any, { shape: s, w: any.w * r.range(.6, .9), h: any.h * r.range(.6, .95), angle: up ? side * r.range(0, 16) : side * r.range(38, 95), u: up ? 0 : side * .8, t: up ? .94 : r.range(.35, .75), front: up }); }
    for (const k of Object.keys(PART)) { const [a, b, s] = PART[k]; o[k] = +clamp(Math.round(o[k] / s) * s, a, b).toFixed(3); }
    return o;
  }
  function clash(p, o) {
    const l = layout({ ...p, parts: [...p.parts, o], growth: { ...p.growth, min: 1, fresh: 1 }, sizes: 6, thorns: { ...p.thorns, mode: 'none' } }, 6, 'healthy'), g = l.parts.find(x => x.part.id === o.id); let c = 0;
    g.outline.forEach((q, i) => { if (q.y > -2) c += 3; if (l.parts.some(x => x !== g && x.part.id !== o.parent && inside(q, x.outline))) c++; else if (i > 20 && i < 70 && l.parts.some(x => x.part.id === o.parent && inside(q, x.outline))) c += .7; });
    const wide = Math.max(...l.parts.flatMap(x => x.outline.map(q => Math.abs(q.x)))); return c + Math.max(0, wide - 190) * .4;
  }
  function addBranch(p, size, salt = '') {
    const r = rng([p.seed, 'b', size, p.parts.length, salt].join('|')); let best, score = Infinity;
    for (let i = 0; i < 26 && score > 1; i++) { const o = addPart(p, size, r), c = clash(p, o); if (c < score) { best = o; score = c; } }
    return { ...p, parts: [...p.parts, best] };
  }
  function setSizes(p, n) {
    n = clamp(Math.round(n), 1, 6); let q = clone(p); const ids = byId(q);
    if (n < p.sizes) q.parts = q.parts.filter(x => x.parent == null || sizeOf(x, ids) <= n);
    q.sizes = n;
    for (let s = p.sizes + 1; s <= n; s++) for (let i = 0; i < p.growth.perSize; i++) q = addBranch(q, s);
    return q;
  }
  function removePart(p, id) {
    const q = clone(p), gone = new Set([id]); if (q.parts.find(x => x.id === id)?.parent == null) return q;
    for (let again = true; again;) { again = false; for (const x of q.parts) if (!gone.has(x.id) && gone.has(x.parent)) { gone.add(x.id); again = true; } }
    q.parts = q.parts.filter(x => !gone.has(x.id)); return q;
  }

  function defaults() {
    const p = { v: 1, name: 'kaktus', sizes: 4 };
    for (const k in NUM) set(p, k, NUM[k][3]); for (const k in COL) set(p, k, COL[k]); for (const k in ENUM) set(p, k, ENUM[k][1]); for (const k in BOOL) set(p, k, BOOL[k]); for (const k of SEED) set(p, k, 'a');
    return p;
  }
  function reshape(p) {
    const r = rng(p.seed + '|shape|' + p.kind), R = (a, b) => Math.round(r.range(a, b));
    const root = { saguaro: () => ({ shape: r() < .8 ? 'capsule' : 'octagon', w: R(54, 80), h: R(190, 250) }), pad: () => ({ shape: 'pad', w: R(82, 108), h: R(125, 160) }), ball: () => { const d = R(130, 175); return { shape: r() < .75 ? 'ellipse' : 'octagon', w: d, h: Math.round(d * r.range(.8, 1.05)) }; }, column: () => ({ shape: r() < .7 ? 'capsule' : 'rect', w: R(44, 62), h: R(190, 250) }), stack: () => ({ shape: r.pick(['hexagon', 'octagon', 'trapezoid', 'rect']), w: R(80, 110), h: R(80, 115) }) }[p.kind]();
    const n = p.sizes; return setSizes({ ...p, sizes: 1, parts: [{ id: 1, parent: null, ...root, angle: 0, bend: 0, u: 0, t: 0, size: 1, front: false }] }, n);
  }
  function usePalette(p, key) { const c = PALETTES[key]; Object.assign(p.color, { body: c.body, thorn: c.thorn, flower: c.flower }); Object.assign(p.dry, { color: c.dry, thornColor: c.dryThorn }); Object.assign(p.rot, { color: c.rot, spotColor: c.spot, thornColor: c.rotThorn }); return p; }
  function useLook(p, key) { const q = clone(p), l = LOOKS[key]; q.look = key; for (const k of ['style', 'thorns', 'out']) Object.assign(q[k], l[k]); return q; }
  function randomColors(p) { const keys = Object.keys(PALETTES).filter(k => PALETTES[k].body !== p.color.body); return usePalette(p, rng(p.seed + '|col').pick(keys)); }
  function randomThorns(p) { const r = rng(p.seed + '|th|' + p.thorns.seed); Object.assign(p.thorns, { mode: r.pick(['offset', 'ribs', 'spiral', 'random']), glyph: r.pick(['single', 'single', 'fan', 'star', 'dot']), spacing: Math.round(r.range(20, 34)), length: Math.round(r.range(8, 15)), jitter: Math.round(r.range(7, 16)) / 20, gaps: Math.round(r.range(4, 12)) / 20 }); return p; }
  function create({ seed, kind, sizes = 4, base } = {}) {
    const p = base ? clone(base) : defaults(), r = rng(seed + '|k'); p.seed = seed; p.sizes = sizes; p.kind = kind || r.pick(Object.keys(KINDS));
    for (const k of SEED.slice(1)) set(p, k, seed + '-' + k.split('.')[0]);
    randomColors(p); randomThorns(p); return reshape(p);
  }

  function sanitize(x) {
    if (!x || typeof x !== 'object' || !Array.isArray(x.parts) || !x.parts.length) throw new Error('Soubor neobsahuje projekt kaktusu.');
    const p = defaults(), num = (v, [a, b, , d]) => typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : d;
    for (const k in NUM) set(p, k, num(get(x, k), NUM[k])); for (const k in COL) { const v = get(x, k); if (/^#[0-9a-f]{6}$/i.test(v)) set(p, k, v.toLowerCase()); }
    for (const k in ENUM) { const v = String(get(x, k)); if (Object.hasOwn(ENUM[k][0], v)) set(p, k, v); } for (const k in BOOL) if (typeof get(x, k) === 'boolean') set(p, k, get(x, k));
    for (const k of SEED) if (typeof get(x, k) === 'string') set(p, k, get(x, k).slice(0, 80));
    if (typeof x.name === 'string') p.name = x.name.slice(0, 60); p.sizes = Math.round(num(x.sizes, [1, 6, 1, 4]));
    const raw = x.parts.filter(q => q && Number.isInteger(q.id)).slice(0, 60), root = raw.find(q => q.parent == null); if (!root) throw new Error('V projektu chybí kmen.');
    p.parts = []; const seen = new Set(), add = (q, parent) => { seen.add(q.id); const o = { id: q.id, parent, shape: Object.hasOwn(SHAPES, q.shape) ? q.shape : 'capsule', size: parent == null ? 1 : Math.round(num(q.size, [1, p.sizes, 1, 1])), front: q.front === true }; for (const k in PART) o[k] = num(q[k], PART[k]); p.parts.push(o); };
    add(root, null); for (let again = true; again;) { again = false; for (const q of raw) if (!seen.has(q.id) && seen.has(q.parent)) { add(q, q.parent); again = true; } }
    return p;
  }
  const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'kaktus';

  const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
  // PNG už komprimované jsou, takže ZIP jen ukládá (metoda 0) a nepotřebuje knihovnu.
  function zip(files) {
    const parts = [], dir = []; let off = 0;
    for (const f of files) {
      const name = new TextEncoder().encode(f.name); let c = ~0; for (const b of f.data) c = CRC[(c ^ b) & 255] ^ c >>> 8; c = ~c >>> 0;
      const head = (sig, central) => { const h = new DataView(new ArrayBuffer(central ? 46 : 30)); h.setUint32(0, sig, true); const o = central ? 2 : 0; if (o) h.setUint16(4, 20, true); h.setUint16(4 + o, 20, true); h.setUint16(6 + o, 0x800, true); h.setUint16(12 + o, 0x5C21, true); h.setUint32(14 + o, c, true); h.setUint32(18 + o, f.data.length, true); h.setUint32(22 + o, f.data.length, true); h.setUint16(26 + o, name.length, true); if (central) h.setUint32(42, off, true); return new Uint8Array(h.buffer); };
      const l = head(0x04034b50, false); dir.push(head(0x02014b50, true), name); parts.push(l, name, f.data); off += l.length + name.length + f.data.length;
    }
    const size = dir.reduce((a, x) => a + x.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
    const all = [...parts, ...dir, new Uint8Array(e.buffer)], out = new Uint8Array(off + size + 22); let i = 0; for (const x of all) { out.set(x, i); i += x.length; } return out;
  }
  return { sprites, condition, LOOKS, LINES, PALETTES, usePalette, useLook, STATES, STATE_FILE, KINDS, MODES, GLYPHS, FROM, SHAPES, NUM, PART, COL, get, set, clamp, clone, colors, byId, sizeOf, inside, layout, thornsOf, bounds, view, draw, addBranch, setSizes, removePart, reshape, randomColors, randomThorns, create, sanitize, slug, zip };
})();
if (typeof module !== 'undefined') module.exports = Core;
