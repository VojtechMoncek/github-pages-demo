const Core = (() => {
  const STATES = ['healthy', 'dry1', 'dry2', 'rot1', 'rot2'];
  const STATE_FILE = { healthy: 'zdravy', dry1: 'suchy1', dry2: 'suchy2', rot1: 'shnily1', rot2: 'shnily2', bloom: 'kvetouci' };
  // Katalog druhů. Nový druh = nový záznam:
  //   root(r, R)     kmen, případně pole [kmen, ...listy] pro nejmenší velikost
  //   branch(c)      návrh jedné větve, generátor vybere tu, co nejméně koliduje; per = větví na krok
  //   ring(c)        celý věnec listů nebo větví najednou, bez hledání kolizí
  //   thorns, palettes, bloom ('tips' | 'crown' | 'stalk'), tips, flat, smooth (tlumení nepřesnosti a hranatosti), side (pořadí listů podle hloubky), curl, shed, spots, count (výchozí počet květů): vlastní vzhled a chování
  // Proporce vycházejí z fotografií skutečných rostlin, hlídají je testy.
  // List růžice ve 3D: rostou po zlatém úhlu, vnitřní stojí, vnější leží. Kamera se dívá mírně shora.
  const leaf = (r, i, { up, len, w, camera, arch = 0, widest = 180, short = .34 }) => {
    const f = (i * 137.5 + r.range(-9, 9)) * Math.PI / 180, e = (up + r.range(-4, 4)) * Math.PI / 180, c = camera * Math.PI / 180;
    const x = Math.cos(e) * Math.sin(f), y = Math.sin(e) * Math.cos(c) - Math.cos(e) * Math.cos(f) * Math.sin(c), raw = Math.atan2(x, y) * 180 / Math.PI, a = Math.sign(raw) * Math.min(Math.abs(raw), widest - r() * 6);
    return { w: w * r.range(.93, 1.07), h: len * Math.max(short, Math.hypot(x, y)) * r.range(.94, 1.05), angle: a, bend: Math.sign(a) * Math.min(arch * Math.abs(Math.sin(f)), Math.max(0, 86 - Math.abs(a))), u: Math.sin(f) * Math.cos(e) * .9, t: .5 - .4 * Math.cos(f) * Math.cos(e), front: true };
  };
  // Echeverie přesně z boku: prstence [počet listů, sklon, délka, šířka] od poupěte ven.
  // Boční listy jsou vidět z hrany, přední a zadní naplocho a zkrácené. Hodnota t nese hloubku a řídí pořadí kreslení.
  const ROSETTE = [[3, 85, 58, 19], [5, 65, 58, 25], [6, 46, 60, 30], [7, 32, 64, 33], [8, 21, 69, 36], [9, 12, 75, 38], [10, 6, 82, 40], [11, 2, 89, 42]];
  const whorl = (r, k, repeat = 0) => {
    const [n, up, len, w] = ROSETTE[k];
    return Array.from({ length: n }, (_, i) => {
      const f = ((i + (k % 2 ? .5 : 0) + repeat / 2) / n * 360 + r.range(-4, 4)) * Math.PI / 180, e = (up - repeat * 4 + r.range(-2, 2)) * Math.PI / 180, x = Math.cos(e) * Math.sin(f), y = Math.sin(e), a = Math.atan2(x, y) * 180 / Math.PI;
      return { shape: 'spoon', w: w * Math.max(Math.abs(Math.cos(f)), .4) * r.range(.96, 1.04), h: len * Math.max(.4, Math.hypot(x, y)) * r.range(.95, 1.05), angle: a, bend: -Math.sign(a) * Math.abs(Math.sin(f)) * (4 + 15 * Math.cos(e)), u: Math.sin(f) * Math.cos(e) * .9, t: .5 - .4 * Math.cos(f) * Math.cos(e), front: true };
    });
  };
  const SPECIES = {
    saguaro: {
      label: 'Saguaro', group: 'Kaktusy', root: (r, R) => ({ shape: r() < .85 ? 'capsule' : 'octagon', w: R(50, 66), h: R(215, 260) }),
      branch: ({ r, side, root }) => { const a = r.range(74, 96); return [root, { w: root.w * r.range(.56, .78), h: root.h * r.range(.4, .74), angle: side * a, bend: -side * a * r.range(.9, 1.04), u: side * .55, t: r.range(.32, .62) }]; },
    },
    pad: {
      label: 'Opuncie', group: 'Kaktusy', per: 3, root: (r, R) => ({ shape: 'pad', w: R(52, 64), h: R(76, 91) }),
      // Keř, ne řetízek: články přibývají nejdřív u těch, které mají málo potomků a jsou blízko kořene.
      branch: ({ r, side, root, p }) => {
        const depth = x => x.parent == null ? 0 : 1 + depth(p.parts.find(y => y.id === x.parent)), rank = x => p.parts.filter(y => y.parent === x.id).length * .8 + depth(x) * 1.3 + r() * .8, q = p.parts.map(x => [rank(x), x]).sort((a, b) => a[0] - b[0])[0][1], u = side * r.range(.05, .9);
        return [q, { w: root.w * r.range(.72, .98), h: root.h * r.range(.7, .95), angle: u * 40, u, t: 1 - Math.abs(u) * .2 - .03, front: r() < .5 }];
      },
    },
    ball: {
      label: 'Koule', group: 'Kaktusy', root: (r, R) => { const d = R(130, 175); return { shape: r() < .75 ? 'ellipse' : 'octagon', w: d, h: Math.round(d * r.range(.8, 1.05)) }; },
      branch: ({ r, side, root }) => { const d = root.w * r.range(.34, .6); return [root, { w: d, h: d * r.range(.85, 1.1), angle: side * r.range(8, 75), u: side * r.range(.3, .85), t: r.range(.04, .8), front: r() < .4 }]; },
    },
    column: {
      label: 'Trs sloupů', group: 'Kaktusy', root: (r, R) => ({ shape: r() < .7 ? 'capsule' : 'rect', w: R(44, 62), h: R(190, 250) }),
      branch: ({ r, side, root }) => { const a = r.range(22, 60); return [root, { w: root.w * r.range(.6, .9), h: root.h * r.range(.4, .85), angle: side * a, bend: -side * a * r.range(.8, 1), u: side * r.range(.3, .75), t: r.range(.03, .14), front: r() < .35 }]; },
    },
    stack: {
      label: 'Skládaný', group: 'Kaktusy', root: (r, R) => ({ shape: r.pick(['hexagon', 'octagon', 'trapezoid', 'rect']), w: R(80, 110), h: R(80, 115) }),
      branch: ({ r, side, any }) => { const s = r.pick(['hexagon', 'octagon', 'diamond', 'rect', 'triangle', 'trapezoid']), up = r() < .5; return [any, { shape: s, w: any.w * r.range(.6, .9), h: any.h * r.range(.6, .95), angle: up ? side * r.range(0, 16) : side * r.range(38, 95), u: up ? 0 : side * .8, t: up ? .94 : r.range(.35, .75), front: up }]; },
    },
    mammillaria: {
      label: 'Mamilárie', group: 'Kaktusy', palettes: ['sage', 'agave', 'bottle', 'olive'], bloom: 'crown', count: 9, spots: .6,
      thorns: r => ({ mode: 'spiral', glyph: 'star', spacing: Math.round(r.range(15, 19)), length: Math.round(r.range(6, 8)), width: 2, jitter: .25, gaps: 0 }),
      root: (r, R) => { const d = R(92, 112); return { shape: 'ellipse', w: d, h: Math.round(d * r.range(1.05, 1.3)) }; },
      branch: ({ r, side, root }) => { const d = root.w * r.range(.5, .82); return [root, { w: d, h: d * r.range(1, 1.2), angle: side * r.range(20, 62), u: side * r.range(.75, .98), t: r.range(.08, .3), front: r() < .55 }]; },
    },
    candelabra: {
      label: 'Kandelábrový pryšec', group: 'Sukulenty', palettes: ['spurge', 'nopal', 'lime'],
      thorns: r => ({ mode: 'margin', glyph: 'single', spacing: Math.round(r.range(15, 20)), length: Math.round(r.range(5, 7)), width: 2.5, jitter: .3, gaps: .1 }),
      root: (r, R) => [{ shape: 'segmented', w: R(44, 54), h: R(135, 160) }, ...[-1, 1].map(s => { const a = r.range(34, 48); return { shape: 'segmented', w: R(26, 31), h: R(82, 104), angle: s * a, bend: -s * a, u: s * .4, t: r.range(.52, .66) }; }), { shape: 'segmented', w: R(28, 33), h: R(84, 100), angle: r.range(-6, 6), t: .88 }],
      ring: ({ r, size }) => { const a = [0, 62, 24, 76, 44, 66][size - 1]; return [-1, 1, -1, 1].map((s, i) => { const x = Math.min(84, (i < 2 ? a : a * .4 + 5) + r.range(-6, 6)); return { shape: 'segmented', w: r.range(24, 31), h: (128 + size * 9 - x * .12) * r.range(.86, 1.08), angle: s * x, bend: -s * x * r.range(.86, 1.02), u: s * (i < 2 ? .4 : .3), t: i < 2 ? r.range(.44, .7) : r.range(.72, .92), front: i > 1 && r() < .5 }; }); },
    },
    agave: {
      label: 'Agáve', group: 'Sukulenty', palettes: ['powder', 'ash', 'jade'], bloom: 'stalk', count: 14, flat: true, side: true, smooth: [.3, .5], curl: 45, shed: .9,
      thorns: r => ({ mode: 'margin', glyph: 'single', spacing: Math.round(r.range(13, 18)), length: Math.round(r.range(4, 6)), width: 3, jitter: .3, gaps: 0 }),
      root: r => [{ shape: 'ellipse', w: 52, h: 14 }, ...[88, 80, 74, 69, 63, 57, 52].map((up, i) => ({ shape: 'blade', ...leaf(r, i, { up, len: 172 - i * 3, w: 31 + i * 2, camera: 3, widest: 84, short: .42, arch: i * 2 }) }))],
      ring: ({ r, size, n }) => Array.from({ length: 5 }, (_, i) => ({ shape: 'blade', ...leaf(r, n - 1 + i, { up: [0, 41, 28, 17, 9, 4][size - 1] - i, len: 158 + size * 4, w: 44, camera: 3, widest: 84, short: .42, arch: 12 + size * 5 }) })),
    },
    echeveria: {
      label: 'Echeverie', group: 'Sukulenty', palettes: ['jade', 'rose', 'powder', 'lime'], bloom: 'scape', count: 7, tips: true, flat: true, side: true, smooth: [.12, .15], curl: 30, shed: .8,
      thorns: () => ({ mode: 'none' }),
      root: r => [{ shape: 'ellipse', w: 46, h: 12 }, ...[0, 1, 2].flatMap(k => whorl(r, k))],
      ring: ({ r, size, repeat }) => whorl(r, size + 1, repeat),
    },
  };
  const KINDS = Object.fromEntries(Object.entries(SPECIES).map(([k, s]) => [k, s.label]));
  const speciesOf = p => SPECIES[p.kind] || SPECIES.saguaro;
  const MODES = { grid: 'Mřížka', offset: 'Střídavá mřížka', ribs: 'Po žebrech', spiral: 'Spirála', random: 'Náhodně', margin: 'Jen po okraji', none: 'Bez trnů' };
  const GLYPHS = { single: 'Jeden', fan: 'Vějíř', cross: 'Křížek', star: 'Hvězdice', dot: 'Tečka' };
  const LINES = { none: 'Bez obrysu', shadow: 'Jen na stinné straně', full: 'Celý, proměnlivý' };
  const LOOKS = {
    paper: { label: 'Výstřižek', style: { outline: 3, line: 'none', hand: .6, facet: .7, teeth: .45, shade: .6, ink: 0, ribs: 1 }, thorns: { width: 3 }, out: { pixel: '0' } },
    lino: { label: 'Linoryt', style: { outline: 5, line: 'full', hand: .8, facet: .45, teeth: 1, shade: .7, ink: .9, ribs: 2 }, thorns: { width: 3.5 }, out: { pixel: '0' } },
    pixel: { label: 'Pixely', style: { outline: 3, line: 'shadow', hand: .4, facet: .3, teeth: .6, shade: .75, ink: 0, ribs: 0 }, thorns: { width: 2 }, out: { pixel: '1', frame: '128' } },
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
    jade: pal('Nefrit', '#86a88f', '#5a4038', '#dd7358', '#b9a27a', '#6b5142', '#6f6b47', '#41302f', '#57473c'),
    rose: pal('Růžová', '#b0868a', '#5b3b42', '#e3a04a', '#b79a7c', '#6e5046', '#75584a', '#432a30', '#5c4440'),
    powder: pal('Ojíněná', '#8a9fb0', '#4b3f4a', '#e08a6a', '#b0a08c', '#64544c', '#66645a', '#383139', '#4e464a'),
    spurge: pal('Pryšec', '#4f7d5a', '#3f2c27', '#e0a13c', '#a08a5e', '#5b4433', '#5b5c3c', '#30262a', '#45352c'),
    lime: pal('Limetka', '#a5b46c', '#5e4630', '#d9594c', '#c4a86c', '#6f5238', '#7c6f3e', '#48322a', '#594632'),
  };
  const CACTUS_PALETTES = ['sage', 'agave', 'olive', 'bottle', 'nopal', 'ash', 'plum', 'straw'];
  // Květináč zná jen otvor a bod hlíny [0, 0], rostlina jen patu a pivot [0, 0]. Proto jde kombinovat každý s každým.
  // Generátor smí měnit cokoli kromě otvoru: profil začíná vždy na plné šířce a okraj jen přidává ven.
  const POT_SIZES = { S: 64, M: 110, L: 170, XL: 260 }, POT_WALL = 6, SOIL = 4, UNITS = 480;
  // Profil = šířka stěny v místě v (0 = okraj, 1 = dno), t je zúžení dna.
  const POTS = {
    plain: { label: 'Rovný', f: (v, t) => 1 + (t - 1) * v },
    bowl: { label: 'Miska', f: (v, t) => t * .8 + (1 - t * .8) * Math.sqrt(1 - v * v * .98), flat: .62 },
    belly: { label: 'Baculatý', f: (v, t) => 1 + (t - 1) * v + .26 * Math.sin(Math.PI * Math.min(1, v * 1.05)) },
    facet: { label: 'Broušený', f: (v, t) => v < .38 ? 1 + .16 * v / .38 : 1.16 + (t * .85 - 1.16) * (v - .38) / .62, pts: [0, .38, 1] },
  };
  const PATTERNS = { none: 'Bez vzoru', bands: 'Pruhy', zigzag: 'Cikcak', teeth: 'Trojúhelníky', stripes: 'Svislé pruhy', diamonds: 'Kosočtverce', dip: 'Namočený', chips: 'Terazzo' };
  const POT_PALETTES = { terra: ['Terakota', '#b8674a', '#ead2b0'], cream: ['Krémová', '#d9c9a8', '#a8533f'], teal: ['Petrolej', '#4f7c84', '#e0c58a'], slate: ['Břidlice', '#5a5f72', '#c9b8a4'], mustard: ['Hořčice', '#c39a45', '#5b3f3a'], plum: ['Švestka', '#74566f', '#dba58c'], sage: ['Šalvěj', '#8b9b7e', '#f0e2c4'], chalk: ['Křída', '#cfc8c4', '#4f6f7d'] };
  const FROM = { bottom: 'Odspodu', tips: 'Od konců', random: 'Náhodně' };

  // Tvar = poloviční šířka (0..1) v místě t (0 = základna, 1 = vrchol).
  const ell = (t, c) => Math.sqrt(Math.max(0, 1 - ((t - c) / (t < c ? c : 1 - c)) ** 2));
  const lin = pts => t => { for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [a, x] = pts[i - 1], [b, y] = pts[i]; return x + (y - x) * (t - a) / (b - a); } return pts.at(-1)[1]; };
  const poly = (label, pts) => ({ label, f: lin(pts), br: pts.map(p => p[0]) });
  const SHAPES = {
    capsule: { label: 'Kapsle', br: [], f: (t, p) => { const r = Math.min(.5, p.w / 2 / p.h); return t < r ? ell(t / r / 2, .5) : t > 1 - r ? ell((1 - t) / r / 2, .5) : 1; } },
    ellipse: { label: 'Elipsa', br: [], f: t => ell(t, .5) },
    pad: { label: 'List', br: [], f: t => ell(t, .62) },
    blade: { label: 'List agáve', br: [.42, .75], f: t => Math.min(1, Math.sqrt(t / .05)) * (t < .42 ? .7 + .3 * Math.sin(t / .42 * Math.PI / 2) : 1 - ((t - .42) / .58) ** 1.55) },
    spoon: { label: 'Dužnatý list', br: [.06, .2, .4, .55, .66, .76, .84, .9, .95], f: t => t < .66 ? Math.min(1, Math.sqrt(t / .1)) * (.42 + .58 * Math.sin(t / .66 * Math.PI / 2)) : t < .9 ? 1 - .58 * ((t - .66) / .24) ** 2 : .42 * ((1 - t) / .1) ** 1.35 },
    segmented: { label: 'Článkovaný', br: p => { const n = Math.max(2, Math.round(p.h / 38)); return Array.from({ length: n * 2 - 1 }, (_, i) => (i + 1) / n / 2); }, f: (t, p) => { const n = Math.max(2, Math.round(p.h / 38)); return SHAPES.capsule.f(t, p) * (.7 + .3 * Math.abs(Math.sin(t * n * Math.PI)) ** .7); } },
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
    'pot.height': [.35, 1.4, .05, .8], 'pot.taper': [.4, 1.1, .05, .75], 'pot.rim': [0, .35, .01, .2],
    'out.pad': [0, .3, .01, .06],
  };
  const PART = { w: [8, 400, 1, 60], h: [8, 500, 1, 120], angle: [-180, 180, 1, 0], bend: [-180, 180, 1, 0], u: [-1, 1, .01, 0], t: [0, 1, .01, .5] };
  const COL = { 'color.body': '#7c9473', 'color.thorn': '#efe3c8', 'color.flower': '#c8553d', 'dry.color': '#b39b6d', 'dry.thornColor': '#6e5540', 'rot.color': '#6b6640', 'rot.spotColor': '#3e2b2f', 'rot.thornColor': '#9a8a68', 'pot.color': '#b8674a', 'pot.accent': '#ead2b0' };
  const ENUM = { look: [LOOKS, 'paper'], 'style.line': [LINES, 'none'], kind: [KINDS, 'saguaro'], 'thorns.mode': [MODES, 'grid'], 'thorns.glyph': [GLYPHS, 'single'], 'rot.from': [FROM, 'bottom'], 'out.scale': [{ common: 'Stejné pro všechny druhy', fit: 'Vyplnit rámeček' }, 'common'], 'pot.shape': [{ none: 'Bez květináče', ...Object.fromEntries(Object.entries(POTS).map(([k, v]) => [k, v.label])) }, 'none'], 'pot.pattern': [PATTERNS, 'none'], 'pot.size': [{ auto: 'Podle rostliny', ...Object.fromEntries(Object.keys(POT_SIZES).map(k => [k, k])) }, 'auto'], 'out.frame': [{ 32: 1, 64: 1, 128: 1, 256: 1, 512: 1, 1024: 1 }, '256'], 'out.pixel': [{ 0: 1, 1: 1, 2: 1, 4: 1, 8: 1 }, '0'] };
  const BOOL = { 'thorns.edge': true, 'rot.clearSpots': true, 'pot.saucer': false, 'pot.rimAccent': false };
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
  const ANIMS = { life: 'Celý cyklus', grow: 'Růst', dry: 'Sesychání', rot: 'Hnití', bloom: 'Kvetení' };
  function sequence(p, mode, size) {
    const n = p.sizes, at = (s, ...states) => states.map(state => ({ state, size: s })), grow = Array.from({ length: n }, (_, i) => ({ state: 'healthy', size: i + 1 }));
    if (mode === 'grow') return grow; if (mode === 'bloom') return at(n, 'healthy', 'bloom');
    if (mode === 'life') return [...grow, ...at(n, 'bloom', 'healthy', 'dry1', 'dry2', 'healthy', 'rot1', 'rot2')];
    return at(size, 'healthy', mode + 1, mode + 2);
  }
  function colors(p, state) {
    const s = condition(p, state), body = s ? mix(p.color.body, s.color, s.strength) : p.color.body, k = p.style.shade, line = ramp(body, 230, 45, .02, -.3), dark = ramp(body, 230, 34 * k, .03, -.2 * k);
    const c = { body, dark: mix(dark, line, p.style.ink), light: ramp(body, 60, 22 * k, .06 * k, .15 * k), rib: ramp(body, 230, 20, .02, -.11), line, thorn: s ? s.thornColor : p.color.thorn, flower: p.color.flower };
    if (speciesOf(p).flat) { c.back = mix(body, c.dark, .55); c.deep = ramp(c.dark, 230, 14, .02, -.09); }
    if (speciesOf(p).tips) c.tip = mix(body, s ? s.thornColor : p.color.flower, s ? .35 : .5);
    c.thornDark = mix(c.thorn, p.style.ink > .5 ? c.body : c.dark, .4); c.flowerDark = ramp(c.flower, 300, 20, 0, -.14);
    if (s?.type === 'rot') Object.assign(c, { halo: mix(body, s.spotColor, .5), spot: s.spotColor, core: ramp(s.spotColor, 260, 20, 0, -.09), mold: mix(s.spotColor, '#cfd2b4', .7) });
    return c;
  }
  const byId = p => new Map(p.parts.map(x => [x.id, x]));
  function sizeOf(part, ids) { let s = part.size; for (let q = ids.get(part.parent); q; q = ids.get(q.parent)) s = Math.max(s, q.size); return s; }

  // Celá geometrie pracuje v souřadnicích (u, t) na části, takže trny a skvrny drží na místě
  // i po ohnutí, sesychání nebo zmenšení.
  const N = 48;
  function geometry(part, base, angle, k, warp, style, seed, floor = false) {
    const nr = rng(seed + '|hand|' + part.id), left = noise(nr), right = noise(nr), axis = noise(nr), H = style.hand, skew = H * .2 * (nr() * 2 - 1), taper = H * .22 * (nr() - .3), a0 = axis(0);
    const cx = [base.x], cy = [base.y], ca = [], h = part.h * k, bend = part.bend * RAD + (warp.curl || 0), lean = (warp.lean || 0) * RAD;
    for (let i = 0; i <= N; i++) {
      const t = i / N, a = angle + bend * clamp((t - .12) / .43, 0, 1) + lean * t; ca.push(a);
      if (i) { const m = (a + ca[i - 1]) / 2; cx.push(cx[i - 1] + Math.sin(m) * h / N); cy.push(cy[i - 1] - Math.cos(m) * h / N); }
    }
    const f = SHAPES[part.shape].f, sh = warp.shrink || 0, wr = warp.wrinkle || 0;
    const hw = t => part.w / 2 * k * f(t, part) * (1 - sh * Math.sin(Math.PI * clamp(t, .1, .9))) * (1 - wr * .16 * (1 + Math.sin(t * part.h / 7 + part.id * 2)) / 2);
    let low = -Infinity;
    const at = (u, t) => {
      const x = clamp(t, 0, 1) * N, i = Math.min(N - 1, Math.floor(x)), q = x - i, a = ca[i] + (ca[i + 1] - ca[i]) * q, tt = clamp(t, 0, 1), side = 1 + H * .2 * (u < 0 ? left : right)(tt);
      const w = u * hw(tt) * side * (1 - taper * (tt - .4)) + H * .09 * part.w * k * (axis(tt) - a0) * Math.min(1, tt * 3), up = u * skew * part.w * k * tt * f(tt, part);
      const y = cy[i] + (cy[i + 1] - cy[i]) * q + Math.sin(a) * w - Math.cos(a) * up; low = Math.max(low, y);
      return { x: cx[i] + (cx[i + 1] - cx[i]) * q + Math.cos(a) * w + Math.sin(a) * up, y: floor ? Math.min(y, 0) : y, a };
    };
    const g = { part, k, at, angle }; g.outline = rim(part, style.facet, seed).map(([u, t]) => at(u, t)); g.low = low; return g;
  }
  // Hranatost: málo nepravidelně rozmístěných vrcholů, každá strana má vlastní.
  function rim(part, facet = 0, seed = '') {
    const b = SHAPES[part.shape].br, br = typeof b === 'function' ? b(part) : b, r = rng(seed + '|rim|' + part.id), side = () => {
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
    const o = p.thorns; if (o.mode === 'none' || part.virtual) return [];
    return cached(JSON.stringify(['t', o, p.style.ribs, part.id, part.shape, part.w, part.h]), () => {
      const r = rng(o.seed + '|t|' + part.id), gr = rng(o.seed + '|g|' + part.id), bald = Array.from({ length: 4 }, () => [gr() * 2 - 1, gr(), .35 + gr() * .4]), bare = (u, t) => bald.some(([a, b, d]) => Math.hypot((u - a) * .5, (t - b) * Math.max(1, h / w * .6)) < d * o.gaps), long = q => o.jitter && q > .86 ? 1 + o.jitter * .8 : 1, f = SHAPES[part.shape].f, { w, h } = part, sp = o.spacing, out = [];
      const put = (x, y) => {
        const j = o.mode === 'random' ? 0 : o.jitter * sp * .45, rx = (r() * 2 - 1) * j, ry = (r() * 2 - 1) * j, ra = (r() * 2 - 1), a = r(), b = r();
        const t = clamp((y + ry) / h, .02, .98), half = f(t, part) * w / 2; if (half < 3) return;
        const u = (x + rx) / half; if (Math.abs(u) > .9 || bare(u, t)) return;
        out.push({ u, t, ang: u * 1.1 + ra * (o.mode === 'random' ? 1.2 : o.jitter * 1.2), len: (1 - o.jitter * .6 * a) * long(b), r: a, q: b, edge: 0 });
      };
      if (o.mode === 'margin') { /* jen obrys níže */ } else if (o.mode === 'random') {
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
      if (o.edge || o.mode === 'margin') {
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

  const shapeKey = p => JSON.stringify({ ...p, name: 0, out: 0, color: 0, pot: 0 });
  // Nejvzdálenější bod od pivotu ve výšce hlíny.
  const soilReach = parts => { let m = 0; for (const g of parts) g.outline.forEach((a, i) => { const b = g.outline[(i + 1) % g.outline.length]; if (a.y >= -SOIL) m = Math.max(m, Math.abs(a.x)); if (a.y >= -SOIL !== b.y >= -SOIL) m = Math.max(m, Math.abs(a.x + (b.x - a.x) * (-SOIL - a.y) / (b.y - a.y))); }); return m; };
  function layout(p, size, state) {
    const ids = byId(p), done = new Map(), geos = [], st = condition(p, state), sp = speciesOf(p), n = p.sizes, g0 = n > 1 ? p.growth.min + (1 - p.growth.min) * (size - 1) / (n - 1) : 1;
    let sink = null, sag = 1; const style = sp.flat ? { ...p.style, hand: p.style.hand * sp.smooth[0], facet: p.style.facet * sp.smooth[1] } : p.style;
    const visit = (part, parent, depth) => {
      const from = sizeOf(part, ids); if (from > size || done.has(part.id)) return;
      const k = g0 * (from === size && size > 1 ? p.growth.fresh : 1), r = rng((st ? st.seed : '') + '|d|' + part.id), side = r() < .5 ? -1 : 1, x = r();
      // Spodní listy růžice odpadávají první.
      if (parent && sp.shed && st?.type === 'rot' && x * .7 + .45 / part.size < st.amount * sp.shed * .75) return;
      let base = { x: 0, y: 0, a: 0 }, angle = part.angle * RAD, upright = angle; const warp = st ? { shrink: st.shrink, wrinkle: st.wrinkle } : {};
      if (parent) {
        base = parent.at(part.u, part.t); angle += base.a; upright = Math.atan2(Math.sin(angle), Math.cos(angle));
        if (st) { const w = Math.atan2(Math.sin(angle), Math.cos(angle)), s = Math.abs(w) < .03 ? side : Math.sign(w); angle = w + s * Math.min(sag * st.droop * RAD * (.55 + .45 * x), Math.max(0, (sp.flat ? 1.42 - Math.max(0, s * part.bend * RAD) : 2.6) - Math.abs(w))); if (sp.curl && st.type === 'dry') warp.curl = -s * sp.curl * RAD * st.droop / 30; }
      } else if (st) warp.lean = side * (st.lean || 0) * sag;
      if (!parent) base.y = cutOf(part) * part.h * k * Math.cos(angle) - (sink || 0);
      let g = geometry(part, base, angle, k, warp, style, p.seed, !sp.flat);
      // Svěšená větev se zastaví o zem. Zbytek zploští podlaha, jinak by trčela pod okraj květináče.
      const limit = base.y < -12 ? -SOIL - 4 : 2; if (st && parent && !sp.flat) for (let i = 1; i <= 5 && g.low > limit; i++) g = geometry(part, base, angle + (upright - angle) * i / 5, k, warp, style, p.seed, true);
      // Každý list dosedne na zem. Jinak střed růžice visí nad obloukem bočních listů nebo se to ukáže, když přední listy odpadnou.
      if (sp.side && parent && sink !== null) { base = { ...base, y: base.y - Math.max(...g.outline.map(q => q.y)) }; g = geometry(part, base, angle, k, warp, style, p.seed); }
      g.depth = depth; g.base = base; done.set(part.id, g);
      const kids = p.parts.filter(c => c.parent === part.id); if (sp.side) kids.sort((a, b) => b.t - a.t); else if (sp.flat) kids.reverse();
      kids.filter(c => !c.front).forEach(c => visit(c, g, depth + 1)); geos.push(g); kids.filter(c => c.front).forEach(c => visit(c, g, depth + 1));
    };
    const grow = () => p.parts.filter(x => x.parent == null).forEach(x => visit(x, null, 0)); grow();
    // Svěšené větve smějí patu rozšířit jen nepatrně, jinak by se nemocná rostlina nevešla do květináče, kde vyrostla.
    if (st && !sp.flat) { const reach = () => soilReach(geos), max = cached('h' + size + shapeKey(p), () => soilReach(layout(p, size, 'healthy').parts)) + 6; for (let i = 0; i < 6 && reach() > max; i++) { sag *= .6; geos.length = 0; done.clear(); grow(); } }
    // Růžice nemá kmen: druhý průchod ji posadí nejnižším listem na zem.
    if (sp.flat) { sink = Math.max(...geos.flatMap(g => g.outline.map(q => q.y))); geos.length = 0; done.clear(); grow(); }
    if (state === 'bloom' && (sp.bloom === 'stalk' || sp.bloom === 'scape')) {
      const root = done.get(p.parts[0].id), r = rng(p.flowers.seed + '|stalk'), tall = Math.max(...geos.map(g => -Math.min(...g.outline.map(q => q.y)))), side = r() < .5 ? -1 : 1, scape = sp.bloom === 'scape', core = root.at(0, .6);
      const stem = (id, from, o) => { const part = { id, parent: root.part.id, shape: 'capsule', bend: 0, virtual: true, ...o }, g = geometry(part, from, part.angle * RAD, root.k, {}, style, p.seed); g.depth = 1; g.base = from; return g; };
      // Agáve: rovný stožár s vodorovnými větvemi nahoře. Echeverie: tenký stvol, který se obloukem sklání.
      const pole = scape ? stem(0, core, { w: 6, h: tall / root.k * r.range(2, 2.3), angle: side * r.range(2, 8), bend: side * r.range(48, 66) }) : stem(0, core, { w: 9, h: tall / root.k * r.range(1.75, 1.95), angle: side * r.range(0, 3), bend: side * r.range(0, 5) });
      const arms = scape ? [] : [.62, .7, .78, .86, .93].map((t, i) => stem(-1 - i, pole.at(0, t), { w: 5, h: (62 - i * 9) * r.range(.85, 1.1), angle: (i % 2 ? 1 : -1) * r.range(66, 80), bend: (i % 2 ? -1 : 1) * r.range(18, 34) }));
      geos.splice(sp.side ? Math.max(1, geos.findIndex(g => g !== root && g.part.t < .42)) : Math.max(1, geos.length - 3), 0, pole, ...arms);
    }

    for (const g of geos) {
      const { part, k } = g;
      g.spots = st?.type === 'rot' ? spotsOf(p, part, g.depth, st).map(s => {
        const c = g.at(s.u, s.t), rad = Math.min(part.w, part.h) * .5 * k * s.size * st.spotSize * (sp.spots || 1);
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
        if (o.edge && geos.some(q => q !== g && !q.part.virtual && (inside(c, q.outline) || inside({ x: c.x + Math.sin(a) * len, y: c.y - Math.cos(a) * len }, q.outline)))) continue;
        if (!sp.flat && c.y - Math.cos(a) * len > 2) continue;
        g.thorns.push({ ...o, x: c.x, y: c.y, a, len });
      }
    }
    if (state === 'bloom') {
      const stems = geos.filter(g => g.part.virtual), stalk = stems[0], all = (stalk ? stems : geos).flatMap(g => {
        const r = rng(p.flowers.seed + '|f|' + g.part.id), mk = (u, t, turn, k, order) => { const c = g.at(u, t); return { g, order, x: c.x, y: c.y, a: c.a + turn, r: p.flowers.size * g.k / 2 * k, petals: [-.85, .7, -.15].map(a => [a + r.range(-.2, .2), r.range(1.3, 2.1), r.range(.35, .55)]) }; };
        if (sp.bloom === 'scape') return Array.from({ length: 40 }, (_, i) => { const t = i ? .99 - .45 * ((i % 8) + r() * .6) / 8 : 1, u = i ? Math.sign(g.part.bend) * r.range(.4, 1.6 + i / 8) : 0; return mk(u, t, Math.sign(g.part.bend) * r.range(.7, 1.3), r.range(.65, .9), i); });
        if (stalk) return Array.from({ length: g === stalk ? 10 : 9 }, (_, i) => mk(i ? r.range(-1.6, 1.6) : 0, i ? 1 - r() * .3 : 1, r.range(-.5, .5) - (g === stalk ? 0 : g.at(0, 1).a * .7), r.range(.7, .95), i + r()));
        if (sp.bloom === 'crown') return Array.from({ length: 36 }, (_, i) => { const u = r.range(-.85, .85); return mk(u, .9 - .16 * r() - .1 * Math.abs(u), u * .9, r.range(.6, .8), i + r()); });
        const a = [mk(0, 1, 0, 1, r())];
        for (let i = 0; i < 40; i++) { const t = r.range(.5, .97), rim = r() < .7, u = rim ? (r() < .5 ? -.86 : .86) : r.range(-.6, .6); a.push(mk(u, t, u * (1.6 - t), r.range(.65, 1), 1 + r() + (1 - t))); }
        return a;
      }).sort((a, b) => a.order - b.order), open = stalk ? all : all.filter(f => !geos.some(q => q !== f.g && inside(f, q.outline))), picked = new Set();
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
  // Pata = šířka rostliny u hlíny přes všechny stavy, souměrně kolem pivotu. Jediné, co musí květináč znát.
  // U růžic se počítá jen místo, odkud listy vyrůstají: položené listy smějí ležet přes okraj.
  const foot = (p, size) => cached('p' + size + shapeKey(p), () => {
    let m = 0;
    for (const st of STATES) { const l = layout(p, size, st).parts; if (speciesOf(p).flat) for (const g of l) for (const u of [-1, 1]) m = Math.max(m, Math.abs(g.at(u, g.part.parent == null ? .5 : .1).x)); else m = Math.max(m, soilReach(l)); }
    return m * 2;
  });
  const fits = (p, size, key) => foot(p, size) <= POT_SIZES[key];
  const potFor = (p, size) => Object.keys(POT_SIZES).find(k => fits(p, size, k)) || null;
  const potOf = (p, size) => p.pot.size === 'auto' ? potFor(p, size) || Object.keys(POT_SIZES).at(-1) : p.pot.size;
  // Stěna, okraj a podmiska v jednotkách kresby, hlína v [0, 0].
  function potShape(p, key) {
    const o = p.pot, w = POT_SIZES[key] + 2 * POT_WALL, def = POTS[o.shape], h = w * o.height * (def.flat || 1), r = rng(o.seed + '|pot'), H = p.style.hand;
    const vs = def.pts || Array.from({ length: 9 }, (_, i) => i / 8), wob = [-1, 1].map(() => vs.map((v, i) => i ? 1 + (r() - .5) * .045 * H : 1)), sag = (r() - .5) * .03 * H * w;
    const half = (v, side) => { let i = 1; while (i < vs.length - 1 && vs[i] < v) i++; const q = clamp((v - vs[i - 1]) / (vs[i] - vs[i - 1]), 0, 1), e = j => def.f(vs[j], o.taper) * wob[side < 0 ? 0 : 1][j]; return (e(i - 1) + (e(i) - e(i - 1)) * q) * w / 2; };
    const at = (u, v) => ({ x: u * half(clamp(v, 0, 1), u), y: v * h + (v >= 1 ? u * sag : 0) - (v >= 1 ? Math.abs(sag) : 0) }), rim = o.rim * Math.min(h, w * .8), lip = rim ? w * .035 + 2 : 0;
    const body = [...vs.map(v => at(1, v)), ...[...vs].reverse().map(v => at(-1, v))], tilt = 1 + (r() - .5) * .3 * H;
    const rimPts = rim ? [{ x: -half(0, -1) - lip, y: 0 }, { x: half(0, 1) + lip, y: 0 }, { x: half(rim / h, 1) + lip * .75, y: rim * tilt }, { x: -half(rim / h, -1) - lip * .75, y: rim * (2 - tilt) }] : [];
// Podmiska stojí před květináčem, proto musí být širší než stěna v celé výšce, kterou zakrývá.
    const sh = w * .075 + 4, top = h - sh * .85, base = Math.max(...Array.from({ length: 9 }, (_, i) => [1, -1].map(u => half(clamp(top / h, 0, 1) + (1 - clamp(top / h, 0, 1)) * i / 8, u))).flat()), wide = Math.max(base + w * .07 + 3, w * .32);
    const saucer = o.saucer ? [{ x: -wide, y: top }, { x: wide, y: top }, { x: wide - sh * .08, y: top + sh * .42 }, { x: wide - sh * .8, y: h + sh * .35 }, { x: -wide + sh * .8, y: h + sh * .35 }, { x: -wide + sh * .08, y: top + sh * .42 }] : [];
    return { body, rim: rimPts, saucer, at, h, w, r };
  }
  const potOutline = (p, key) => { const s = potShape(p, key); return [...s.body, ...s.rim, ...s.saucer]; };
  function potColors(p) {
    const k = p.style.shade, tones = c => { const line = ramp(c, 230, 45, .02, -.3); return [mix(ramp(c, 230, 34 * k, .03, -.17 * k), line, p.style.ink), ramp(c, 60, 16 * k, .04 * k, .1 * k)]; }, [dark, light] = tones(p.pot.color), [accentDark, accentLight] = tones(p.pot.accent);
    return { body: p.pot.color, dark, light, accent: p.pot.accent, accentDark, accentLight, line: ramp(p.pot.color, 230, 45, .02, -.3), soil: '#4a3a36', soilDark: '#33272a' };
  }
  function randomPot(p, seed) {
    const q = clone(p), r = rng(seed + '|random'), step = (a, b, s) => +(Math.round(r.range(a, b) / s) * s).toFixed(2), [, color, accent] = r.pick(Object.values(POT_PALETTES));
    const shape = r.pick(Object.keys(POTS)); Object.assign(q.pot, { seed, shape, height: shape === 'bowl' ? step(.6, 1, .05) : step(.6, 1.1, .05), taper: step(.55, .95, .05), rim: r() < .3 ? 0 : step(.12, .28, .01), saucer: r() < .3, rimAccent: r() < .3, pattern: r.pick(Object.keys(PATTERNS)), color, accent }); return q;
  }
  const potView = frame => ({ k: frame / UNITS, ox: frame / 2, oy: frame * .1 });

  // Jedno měřítko a pivot pro všechny sprity, jinak by kaktus ve hře mezi stavy poskakoval.
  // common = stejné měřítko i napříč druhy, aby ke všem pasovaly tytéž květináče.
  function view(p, frame, { common = false, pot = false } = {}) {
    const u = cached('v' + shapeKey(p), () => { const a = []; for (const q of sprites(p)) a.push(bounds(p, layout(p, q.size, q.state))); return { w: Math.max(...a.map(b => Math.max(-b.x0, b.x1))) * 2, y0: Math.min(...a.map(b => b.y0)), y1: Math.max(...a.map(b => b.y1)) }; });
    if (common) { const k = frame / UNITS, m = frame * .02; return { k, ox: frame / 2, oy: frame - m - u.y1 * k, over: Math.max(u.w, u.y1 - u.y0) * k / (frame - 2 * m) }; }
    let { w, y0, y1 } = u; if (pot && p.pot.shape !== 'none') for (let z = 1; z <= p.sizes; z++) for (const q of potOutline(p, potOf(p, z))) { w = Math.max(w, Math.abs(q.x) * 2); y1 = Math.max(y1, q.y); }
    const m = frame * p.out.pad, k = Math.min((frame - 2 * m) / w, (frame - 2 * m) / (y1 - y0)); return { k, ox: frame / 2, oy: frame - m - y1 * k, over: 0 };
  }
  function potPattern(p, s) {
    // Vzor se vejde mezi okraj a podmisku.
    const { r } = s, seen = s.saucer.length ? s.saucer[0].y / s.h : 1, at = (u, v) => s.at(u, v * seen), top = s.rim.length ? Math.min(.72, Math.max(...s.rim.map(q => q.y)) / s.h / seen + .08) : .06, mid = (top + 1) / 2, room = Math.min(1, (1 - top) / .7), strip = (a, b, n = 12) => [...Array.from({ length: n + 1 }, (_, i) => at(-1 + 2 * i / n, a(i / n))), ...Array.from({ length: n + 1 }, (_, i) => at(1 - 2 * i / n, b(1 - i / n)))], jit = k => (r() - .5) * k * p.style.hand;
    switch (p.pot.pattern) {
      case 'bands': return [[mid - .16 * room, .11 * room], [mid + .1 * room, .06 * room]].map(([y, h]) => { const a = jit(.04), b = jit(.04); return strip(q => y + a * q, q => y + h + b * q); });
      case 'zigzag': { const n = 12, y = i => mid + (i % 2 ? -.13 : .13) * room, ys = Array.from({ length: n + 1 }, (_, i) => y(i) + jit(.05)); return [strip(q => ys[Math.round(q * n)] - .055 * room, q => ys[Math.round(q * n)] + .065 * room, n)]; }
      case 'teeth': return Array.from({ length: 6 }, (_, i) => { const a = -1 + i / 3; return [at(a + .02, top), at(a + .31, top), at(a + .165 + jit(.08), top + .42 * room + jit(.12))]; });
      case 'stripes': return Array.from({ length: 5 }, (_, i) => { const u = -.8 + i * .4, w = .07 + r() * .03; return [at(u - w, top), at(u + w, top), at(u + w + jit(.04), 1.05), at(u - w + jit(.04), 1.05)]; });
      case 'diamonds': return [0, 1].flatMap(row => Array.from({ length: 5 - row }, (_, i) => { const u = (i - (4 - row) / 2) * .42, v = mid + (row - .5) * .34 * room, z = (.1 + jit(.03)) * (.5 + .5 * room); return [at(u - z, v), at(u, v - z * 1.2), at(u + z, v), at(u, v + z * 1.2)]; }));
      case 'dip': { const e = Array.from({ length: 9 }, () => mid + .06 + jit(.14)); return [strip(q => e[Math.round(q * 8)], () => 1.1, 8)]; }
      case 'chips': return Array.from({ length: 16 }, () => { const u = r.range(-.9, .9), v = r.range(top, .96), z = r.range(.035, .085); return Array.from({ length: 5 }, (_, i) => { const a = i / 5 * 6.283 + r() * .7; return at(clamp(u + Math.cos(a) * z, -1, 1), v + Math.sin(a) * z); }); });
      default: return [];
    }
  }
  function drawPot(ctx, p, key, v, minLine = 0) {
    const s = potShape(p, key), c = potColors(p), y = p.style, h = POT_SIZES[key] / 2, px = w => Math.max(w, minLine / v.k), fill = (pts, col) => { pathOf(ctx, pts); ctx.fillStyle = col; ctx.fill(); }, big = 1e4;
    ctx.save(); ctx.translate(v.ox, v.oy); ctx.scale(v.k, v.k); ctx.lineCap = ctx.lineJoin = 'round';
    const sr = rng(p.pot.seed + '|soil'), n = 9; fill([{ x: -h, y: 2 }, ...Array.from({ length: n }, (_, i) => ({ x: -h + 2 + (2 * h - 4) * i / (n - 1), y: -SOIL + (i && i < n - 1 ? sr() * 1.2 : 1.5) })), { x: h, y: 2 }], c.soil);
    const edge = s.w * s.r.range(.13, .22), slope = s.w * .1, shade = [{ x: edge, y: -big / 100 }, { x: edge - slope, y: s.h * 1.2 }, { x: big, y: s.h * 1.2 }, { x: big, y: -big / 100 }], shine = [{ x: -s.w * .39, y: s.h * .06 }, { x: -s.w * .33, y: s.h * .08 }, { x: -s.w * .3, y: s.h * .7 }, { x: -big, y: s.h * .8 }, { x: -big, y: 0 }];
    // Vzor se kreslí ve stejných rovinách světla jako stěna, aby na ní neležel jako nálepka.
    const piece = (pts, [col, dark, light], marks = [], glow = shine) => {
      if (!pts.length) return; ctx.save(); fill(pts, col); ctx.clip(); marks.forEach(m => fill(m, c.accent));
      if (y.shade) for (const [zone, base, mark] of [[shade, dark, c.accentDark], [glow, light, c.accentLight]]) { ctx.save(); pathOf(ctx, zone); ctx.clip(); ctx.fillStyle = base; ctx.fillRect(-big, -big, 2 * big, 2 * big); marks.forEach(m => fill(m, mark)); ctx.restore(); }
      ctx.restore();
      if (y.line !== 'none' && y.outline) { ctx.strokeStyle = c.line; pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length], d = Math.hypot(b.x - a.x, b.y - a.y); if (d < .01) return; const m = ((b.y - a.y) * .75 - (b.x - a.x) * .65) / d; if (y.line === 'shadow' && m < .1) return; ctx.lineWidth = px(y.outline * (.35 + .85 * Math.max(0, m))); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }); }
    };
    const main = [c.body, c.dark, c.light], second = p.pot.rimAccent ? [c.accent, c.accentDark, c.accentLight] : main;
    const cast = pts => { ctx.save(); pathOf(ctx, s.body); ctx.clip(); fill(pts, y.shade ? c.dark : c.line); ctx.restore(); };
    piece(s.body, main, potPattern(p, s));
    if (s.rim.length) { cast(s.rim.map(q => ({ x: q.x + 2, y: q.y ? q.y + Math.max(3, s.w * .025) : 0 }))); piece(s.rim, second); }
    if (s.saucer.length) { const [a, b] = s.saucer, z = Math.max(2.5, s.w * .022); cast([{ x: a.x, y: a.y - z }, { x: b.x, y: b.y - z }, b, a]); piece(s.saucer, second, [], [{ x: a.x * .97, y: a.y }, { x: a.x * .72, y: a.y }, { x: a.x * .66, y: s.h * 1.2 }, { x: a.x, y: s.h * 1.2 }]); }
    ctx.restore();
  }

  const pathOf = (c, pts, close = true) => { c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); if (close) c.closePath(); };
  function draw(ctx, p, l, v, minLine = 0) {
    const c = colors(p, l.state), px = w => Math.max(w, minLine / v.k), y = p.style, fill = (pts, col) => { pathOf(ctx, pts); ctx.fillStyle = col; ctx.fill(); };
    ctx.save(); ctx.translate(v.ox, v.oy); ctx.scale(v.k, v.k); ctx.lineCap = ctx.lineJoin = 'round';
    // Hranice světla a stínu má zuby jako žebra kaktusu, rovný pruh vypadá jako lesk na plastu.
    const flatLeaf = g => c.back && !g.part.virtual;
    const plane = (g, edge, out, t0, t1, r) => { const n = Math.max(3, Math.round(g.part.h * (t1 - t0) / 17)), a = []; for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * clamp((i + (i && i < n ? (r() - .5) * .5 : 0)) / n, 0, 1), d = (i % 2 ? .3 : -.12) * y.teeth * (flatLeaf(g) ? .25 : 1) * (.5 + r()); a.push(g.at(i === 0 && t0 || i === n && t1 < 1 ? out : edge + Math.sign(out) * d, t)); } return [...a, g.at(out, t1), ...Array.from({ length: 13 }, (_, i) => g.at(out, t1 + (t0 - t1) * i / 12))]; };
    const flower = f => { const at = (a, d) => ({ x: f.x + Math.sin(f.a + a) * d, y: f.y - Math.cos(f.a + a) * d }); f.petals.forEach(([a, n, w], i) => fill([at(a, -f.r * .25), at(a - w, f.r * n * .62), at(a, f.r * n), at(a + w, f.r * n * .55)], i === 1 ? c.flowerDark : c.flower)); };
    const drawn = [], leaves = l.parts.filter(g => !g.part.virtual).length; let order = 0;
    for (const g of l.parts) {
      const flat = c.back && !g.part.virtual, spoon = flat && g.part.shape === 'spoon', rank = flat ? ++order / leaves : 1, back = flat && rank < (spoon ? .34 : .5), body = g.part.virtual && c.tip ? c.tip : back ? c.back : c.body, dark = spoon ? back ? c.dark : c.back : back ? c.deep : c.dark, light = back ? c.body : c.light;
      const holes = g.spots.filter(s => s.hole < l.st.holes), r = rng(p.seed + '|draw|' + g.part.id), mid = g.at(0, .75).a, sh = Math.cos(mid) + .5 * Math.sin(mid) >= 0 ? 1 : -1;
      // Vržený stín odděluje překryté části i bez obrysu.
      if (drawn.length) { ctx.save(); ctx.beginPath(); for (const o of drawn) { o.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.closePath(); } ctx.clip(); const col = c.deep || (y.shade ? c.dark : c.rib), d = (flat ? 3 : 5) * g.k; pathOf(ctx, g.outline.map(q => ({ x: q.x + d, y: q.y + d }))); ctx.fillStyle = ctx.strokeStyle = col; ctx.fill(); pathOf(ctx, g.outline); ctx.lineWidth = px((spoon ? 2.4 : 4) * g.k); ctx.stroke(); ctx.restore(); }
      drawn.push(g.outline);
      ctx.save();
      for (const s of holes) { const h = s.bite; ctx.beginPath(); ctx.rect(-1e4, -1e4, 2e4, 2e4); h.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.closePath(); ctx.clip('evenodd'); }
      ctx.save(); fill(g.outline, body); ctx.clip();
      if (y.shade && spoon) { fill([g.at(0, 0), g.at(0, .5), g.at(0, 1), g.at(sh * 1.5, 1), g.at(sh * 1.5, .5), g.at(sh * 1.5, 0)], dark); fill([g.at(-sh * .8, .3), g.at(-sh * .8, .55), g.at(-sh * .74, .8), g.at(0, 1), g.at(-sh * 1.5, 1), g.at(-sh * 1.5, .3)], light); } else if (y.shade && flat) { fill(plane(g, sh * .12, sh * 1.4, 0, 1, r), dark); fill(plane(g, -sh * .72, -sh * 1.4, .1, .97, r), light); } else if (y.shade) { const t = r.range(.3, .5); fill(plane(g, sh * .34, sh * 1.4, 0, 1, r), c.dark); fill(plane(g, -sh * .66, -sh * 1.4, t, r.range(.86, .98), r), c.light); if (r() < .6) fill(plane(g, -sh * .8, -sh * 1.4, r.range(.06, .12), t - .1, r), c.light); }
      if (c.tip && spoon) fill([g.at(-1.3, .87), g.at(0, .93), g.at(1.3, .87), g.at(1.3, 1), g.at(-1.3, 1)], c.tip);
      ctx.fillStyle = c.rib;
      for (let i = 0; i < (c.back ? 0 : y.ribs); i++) { const u = (-1 + 2 * (i + 1) / (y.ribs + 1)) * .9; let t = r.range(.05, .2); while (t < .9) { const e = Math.min(.95, t + r.range(.12, .4)), w = Math.max(3 * g.k / (g.part.w * g.k / 2), .02), a = [], b = []; for (let j = 0; j <= 8; j++) { const z = Math.sin(Math.PI * j / 8) * w * .6, q = t + (e - t) * j / 8; a.push(g.at(u - z, q)); b.unshift(g.at(u + z, q)); } pathOf(ctx, [...a, ...b]); ctx.fill(); t = e + r.range(.05, .2); } }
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
    l.parts.flatMap(g => g.flowers).sort((a, b) => a.y - b.y).forEach(flower);
    ctx.restore();
  }

  const nextId = p => Math.max(...p.parts.map(x => x.id)) + 1;
  function makePart(id, q, size, o) {
    o = { id, parent: q.id, shape: q.shape, w: q.w, h: q.h, angle: 0, bend: 0, u: 0, t: .5, size, front: false, ...o };
    for (const k of Object.keys(PART)) { const [a, b, s] = PART[k]; o[k] = +clamp(Math.round(o[k] / s) * s, a, b).toFixed(3); }
    return o;
  }
  function addPart(p, size, r) {
    const ids = byId(p), root = p.parts[0], side = r() < .5 ? -1 : 1, avail = p.parts.filter(x => sizeOf(x, ids) <= size), any = r.pick(avail);
    return makePart(nextId(p), ...(([q, o]) => [q, size, o])(speciesOf(p).branch({ r, side, root, any, p })));
  }
  function clash(p, o) {
    const l = layout({ ...p, parts: [...p.parts, o], growth: { ...p.growth, min: 1, fresh: 1 }, sizes: 6, thorns: { ...p.thorns, mode: 'none' } }, 6, 'healthy'), g = l.parts.find(x => x.part.id === o.id); let c = 0;
    g.outline.forEach((q, i) => { if (q.y > -2) c += 3; if (l.parts.some(x => x !== g && x.part.id !== o.parent && inside(q, x.outline))) c++; else if (i > 20 && i < 70 && l.parts.some(x => x.part.id === o.parent && inside(q, x.outline))) c += .7; });
    const wide = Math.max(...l.parts.flatMap(x => x.outline.map(q => Math.abs(q.x)))); return c + Math.max(0, wide - 190) * .4;
  }
  function addBranch(p, size, salt = '') {
    const r = rng([p.seed, 'b', size, p.parts.length, salt].join('|')), sp = speciesOf(p), id = nextId(p);
    const repeat = sp.ring ? Math.round(p.parts.filter(x => x.size === size).length / sp.ring({ r: rng('n'), size, n: 1, repeat: 0 }).length) : 0;
    if (sp.ring) return { ...p, parts: [...p.parts, ...sp.ring({ r, size, root: p.parts[0], n: p.parts.length, repeat }).map((o, i) => makePart(id + i, p.parts[0], size, o))] };
    let best, score = Infinity;
    for (let i = 0; i < 26 && score > 1; i++) { const o = addPart(p, size, r), c = clash(p, o); if (c < score) { best = o; score = c; } }
    return { ...p, parts: [...p.parts, best] };
  }
  function setSizes(p, n) {
    n = clamp(Math.round(n), 1, 6); let q = clone(p); const ids = byId(q);
    if (n < p.sizes) q.parts = q.parts.filter(x => x.parent == null || sizeOf(x, ids) <= n);
    q.sizes = n;
    for (let s = p.sizes + 1; s <= n; s++) for (let i = 0; i < p.growth.perSize * (speciesOf(p).per || 1); i++) q = addBranch(q, s);
    return q;
  }
  function removePart(p, id) {
    const q = clone(p), gone = new Set([id]); if (q.parts.find(x => x.id === id)?.parent == null) return q;
    for (let again = true; again;) { again = false; for (const x of q.parts) if (!gone.has(x.id) && gone.has(x.parent)) { gone.add(x.id); again = true; } }
    q.parts = q.parts.filter(x => !gone.has(x.id)); return q;
  }

  function defaults() {
    const p = { v: 1, name: 'kaktus', sizes: 4 };
    for (const k in NUM) set(p, k, NUM[k][3]); for (const k in COL) set(p, k, COL[k]); for (const k in ENUM) set(p, k, ENUM[k][1]); for (const k in BOOL) set(p, k, BOOL[k]); for (const k of [...SEED, 'pot.seed']) set(p, k, 'a');
    return p;
  }
  function reshape(p) {
    const r = rng(p.seed + '|shape|' + p.kind), R = (a, b) => Math.round(r.range(a, b));
    const [root, ...rest] = [speciesOf(p).root(r, R)].flat(), first = { id: 1, parent: null, ...root, angle: 0, bend: 0, u: 0, t: 0, size: 1, front: false };
    const n = p.sizes; return setSizes({ ...p, sizes: 1, parts: [first, ...rest.map((o, i) => makePart(i + 2, first, 1, o))] }, n);
  }
  function usePalette(p, key) { const c = PALETTES[key]; Object.assign(p.color, { body: c.body, thorn: c.thorn, flower: c.flower }); Object.assign(p.dry, { color: c.dry, thornColor: c.dryThorn }); Object.assign(p.rot, { color: c.rot, spotColor: c.spot, thornColor: c.rotThorn }); return p; }
  function useLook(p, key) { const q = clone(p), l = LOOKS[key]; q.look = key; for (const k of ['style', 'thorns', 'out']) Object.assign(q[k], l[k]); return q; }
  function randomColors(p) { const keys = (speciesOf(p).palettes || CACTUS_PALETTES).filter(k => PALETTES[k].body !== p.color.body); return usePalette(p, rng(p.seed + '|col').pick(keys)); }
  function randomThorns(p) { const r = rng(p.seed + '|th|' + p.thorns.seed); Object.assign(p.thorns, { mode: r.pick(['offset', 'ribs', 'spiral', 'random']), glyph: r.pick(['single', 'single', 'fan', 'star', 'dot']), spacing: Math.round(r.range(20, 34)), length: Math.round(r.range(8, 15)), jitter: Math.round(r.range(7, 16)) / 20, gaps: Math.round(r.range(4, 12)) / 20 }); const own = speciesOf(p).thorns; if (own) Object.assign(p.thorns, own(r)); return p; }
  // Mezi běžnými kaktusy zůstává ruční nastavení, druh s vlastními trny nebo paletou si bere svoje.
  function useSpecies(p, kind) {
    const q = clone(p), a = speciesOf(p), b = SPECIES[kind]; q.kind = kind;
    if (a.palettes !== b.palettes) randomColors(q); if (a.thorns !== b.thorns) { q.thorns.width = LOOKS[q.look].thorns.width; randomThorns(q); }
    if (a.count !== b.count) q.flowers.count = b.count || 4;
    return reshape(q);
  }
  function create({ seed, kind, sizes = 4, base } = {}) {
    const p = base ? clone(base) : defaults(), r = rng(seed + '|k'); p.seed = seed; p.sizes = sizes; p.kind = kind || r.pick(Object.keys(KINDS));
    for (const k of SEED.slice(1)) set(p, k, seed + '-' + k.split('.')[0]);
    const had = base ? speciesOf(base).count : 0, now = speciesOf(p).count; if (had !== now && (had || now)) p.flowers.count = now || 4;
    randomColors(p); randomThorns(p); return reshape(p);
  }

  const factory = () => create({ seed: 'saguaro-7', kind: 'saguaro', sizes: 4 });

  function sanitize(x) {
    if (!x || typeof x !== 'object' || !Array.isArray(x.parts) || !x.parts.length) throw new Error('Soubor neobsahuje projekt kaktusu.');
    const p = defaults(), num = (v, [a, b, , d]) => typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : d;
    for (const k in NUM) set(p, k, num(get(x, k), NUM[k])); for (const k in COL) { const v = get(x, k); if (/^#[0-9a-f]{6}$/i.test(v)) set(p, k, v.toLowerCase()); }
    for (const k in ENUM) { const v = String(get(x, k)); if (Object.hasOwn(ENUM[k][0], v)) set(p, k, v); } for (const k in BOOL) if (typeof get(x, k) === 'boolean') set(p, k, get(x, k));
    for (const k of [...SEED, 'pot.seed']) if (typeof get(x, k) === 'string') set(p, k, get(x, k).slice(0, 80));
    if (typeof x.name === 'string') p.name = x.name.slice(0, 60); p.sizes = Math.round(num(x.sizes, [1, 6, 1, 4]));
    const raw = x.parts.filter(q => q && Number.isInteger(q.id)).slice(0, 160), root = raw.find(q => q.parent == null); if (!root) throw new Error('V projektu chybí kmen.');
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
  return { potPattern, potShape, PATTERNS, POT_PALETTES, potColors, randomPot, POTS, POT_SIZES, UNITS, SOIL, foot, fits, potFor, potOf, potOutline, potView, drawPot, SPECIES, useSpecies, ANIMS, sequence, factory, sprites, condition, LOOKS, LINES, PALETTES, usePalette, useLook, STATES, STATE_FILE, KINDS, MODES, GLYPHS, FROM, SHAPES, NUM, PART, COL, get, set, clamp, clone, colors, byId, sizeOf, inside, layout, thornsOf, bounds, view, draw, addBranch, setSizes, removePart, reshape, randomColors, randomThorns, create, sanitize, slug, zip };
})();
if (typeof module !== 'undefined') module.exports = Core;
