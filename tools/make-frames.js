// 포토부스 그림 프레임 배경을 처음부터 그려서 만드는 스크립트 (외부 사진 없이 캔버스로만 그림).
// 천 주름은 높이 지도에 조명 계산을 해서 실사에 가깝게 표현한다.
// 브라우저(Chromium)에서 실행: makeFrames() → { satin, bows, tree, blackbow, balloon } 각각 JPEG data URL.
function makeFrames() {
  const W = 736, H = 1308;
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const canvas = (w = W, h = H) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

  // ---------- 값 노이즈 / fbm ----------
  function makeNoise(seed) {
    const r = rng(seed), P = new Uint8Array(512), G = new Float32Array(256);
    for (let i = 0; i < 256; i++) { P[i] = i; G[i] = r(); }
    for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [P[i], P[j]] = [P[j], P[i]]; }
    for (let i = 0; i < 256; i++) P[i + 256] = P[i];
    const s = t => t * t * (3 - 2 * t);
    const n = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, X = xi & 255, Y = yi & 255;
      const a = G[P[P[X] + Y]], b = G[P[P[X + 1] + Y]], c = G[P[P[X] + Y + 1]], d = G[P[P[X + 1] + Y + 1]];
      const u = s(xf), v = s(yf);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
    return (x, y, oct = 4) => { let v = 0, a = .5, f = 1; for (let i = 0; i < oct; i++) { v += a * n(x * f, y * f); f *= 2; a *= .5; } return v; };
  }

  // ---------- 높이 지도 → 조명 (새틴·실크 질감) ----------
  // heightFn(x, y) → 높이, base 색, spec 세기, shininess
  function shade(w, h, heightFn, base, { spec = .55, shin = 30, amb = .5, diff = .6, light = [-.45, -.6, .66], sheen = null } = {}) {
    const [c, g] = canvas(w, h), img = g.createImageData(w, h), d = img.data;
    const Hm = new Float32Array((w + 2) * (h + 2));
    for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) Hm[(y + 1) * (w + 2) + x + 1] = heightFn(x, y);
    let [lx, ly, lz] = light; const ll = Math.hypot(lx, ly, lz); lx /= ll; ly /= ll; lz /= ll;
    let hx = lx, hy = ly, hz = lz + 1; const hl = Math.hypot(hx, hy, hz); hx /= hl; hy /= hl; hz /= hl;
    const [br, bg, bb] = base, sc = sheen || [255, 255, 255];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y + 1) * (w + 2) + x + 1;
      const dx = (Hm[i + 1] - Hm[i - 1]) * .5, dy = (Hm[i + w + 2] - Hm[i - w - 2]) * .5;
      const nl = Math.hypot(dx, dy, 1), nx = -dx / nl, ny = -dy / nl, nz = 1 / nl;
      const df = Math.max(0, nx * lx + ny * ly + nz * lz);
      const sp = Math.pow(Math.max(0, nx * hx + ny * hy + nz * hz), shin) * spec;
      const k = amb + diff * df, o = (y * w + x) * 4;
      d[o] = Math.min(255, br * k + sc[0] * sp); d[o + 1] = Math.min(255, bg * k + sc[1] * sp); d[o + 2] = Math.min(255, bb * k + sc[2] * sp); d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return c;
  }
  // 천 주름 높이: 큰 물결 + 도메인 왜곡
  const satinHeight = (seed, scale = 1, amp = 38) => {
    const nz = makeNoise(seed);
    return (x, y) => {
      const u = x / scale, v = y / scale;
      const wx = nz(u * .0028, v * .0028, 3) * 260, wy = nz(u * .0028 + 7, v * .0028 + 3, 3) * 260;
      const p = (u + wx) * .011 + (v + wy) * .006;
      return (Math.sin(p) * .65 + Math.sin(p * 2.1 + nz(u * .004, v * .004) * 4) * .25 + nz(u * .01, v * .01, 2) * .5) * amp;
    };
  };

  // ---------- 리본 모양 (경로만) ----------
  function bowPath(g, s, tails, tailLen = 1) {
    g.beginPath();
    for (const d of [-1, 1]) {            // 고리
      g.moveTo(0, 0);
      g.bezierCurveTo(d * .42 * s, -.66 * s, d * 1.14 * s, -.6 * s, d * 1.04 * s, -.02 * s);
      g.bezierCurveTo(d * 1.12 * s, .5 * s, d * .48 * s, .42 * s, 0, 0);
    }
    if (tails) for (const d of [-1, 1]) { // 꼬리
      g.moveTo(d * -.06 * s, .04 * s);
      g.bezierCurveTo(d * .2 * s, .4 * s * tailLen, d * .34 * s, .75 * s * tailLen, d * .76 * s, 1.08 * s * tailLen);
      g.lineTo(d * .58 * s, .98 * s * tailLen); g.lineTo(d * .44 * s, 1.2 * s * tailLen);
      g.bezierCurveTo(d * .2 * s, .8 * s * tailLen, d * .1 * s, .4 * s * tailLen, d * .1 * s, .05 * s);
      g.closePath();
    }
  }
  // 질감을 입힌 리본: 실루엣 안에 조명 계산한 천 질감을 채움
  function texturedBow(g, x, y, s, rot, base, kind, seed, tailLen = 1) {
    const pad = s * 1.5, w = Math.ceil(pad * 2), h = Math.ceil(pad * 2.2);
    const [bc, bg] = canvas(w, h);
    bg.translate(pad, pad * .8);
    const tex = kind === 'velvet'
      ? velvetTex(w, h, base, seed)
      : shade(w, h, satinHeight(seed, s / 120, 22), base, { spec: .9, shin: 24, amb: .42, diff: .75 });
    // 고리
    bowPath(bg, s, true, tailLen); bg.fillStyle = '#000'; bg.fill();
    bg.globalCompositeOperation = 'source-in'; bg.setTransform(1, 0, 0, 1, 0, 0); bg.drawImage(tex, 0, 0);
    // 매듭 쪽 그늘 + 가장자리 빛
    bg.globalCompositeOperation = 'source-atop';
    bg.translate(pad, pad * .8);
    const rg = bg.createRadialGradient(0, 0, s * .05, 0, 0, s * 1.1);
    rg.addColorStop(0, 'rgba(0,0,0,.55)'); rg.addColorStop(.35, 'rgba(0,0,0,.15)'); rg.addColorStop(.75, 'rgba(0,0,0,0)'); rg.addColorStop(1, kind === 'velvet' ? 'rgba(255,170,180,.18)' : 'rgba(0,0,0,.25)');
    bg.fillStyle = rg; bg.fillRect(-pad, -pad, w, h);
    // 고리 안쪽 접힘 그림자
    bg.strokeStyle = 'rgba(0,0,0,.35)'; bg.lineWidth = s * .06; bg.filter = `blur(${s * .04}px)`;
    for (const d of [-1, 1]) { bg.beginPath(); bg.moveTo(d * .12 * s, -.05 * s); bg.quadraticCurveTo(d * .5 * s, -.1 * s, d * .85 * s, .05 * s); bg.stroke(); }
    bg.filter = 'none';
    // 매듭
    bg.globalCompositeOperation = 'source-over';
    bg.shadowColor = 'rgba(0,0,0,.45)'; bg.shadowBlur = s * .08;
    const kg = bg.createLinearGradient(-s * .16, -s * .2, s * .16, s * .2);
    const [r0, g0, b0] = base;
    kg.addColorStop(0, `rgb(${r0 * 1.25 | 0},${g0 * 1.25 | 0},${b0 * 1.25 | 0})`); kg.addColorStop(.5, `rgb(${r0 * .8 | 0},${g0 * .8 | 0},${b0 * .8 | 0})`); kg.addColorStop(1, `rgb(${r0 * .45 | 0},${g0 * .45 | 0},${b0 * .45 | 0})`);
    bg.fillStyle = kg; bg.beginPath(); bg.ellipse(0, 0, s * .16, s * .22, 0, 0, 7); bg.fill();
    // 본 그림에 그림자와 함께
    g.save(); g.translate(x, y); g.rotate(rot);
    g.shadowColor = 'rgba(30,10,10,.42)'; g.shadowBlur = s * .22; g.shadowOffsetX = s * .05; g.shadowOffsetY = s * .1;
    g.drawImage(bc, -pad, -pad * .8);
    g.restore();
  }
  function velvetTex(w, h, base, seed) {
    const nz = makeNoise(seed), r = rng(seed + 1), [c, g] = canvas(w, h), img = g.createImageData(w, h), d = img.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = .62 + nz(x * .03, y * .03, 3) * .5 + (r() - .5) * .22, o = (y * w + x) * 4;
      d[o] = base[0] * k; d[o + 1] = base[1] * k; d[o + 2] = base[2] * k; d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  // 가는 끈/그로그랭 리본
  function thinBow(g, x, y, s, rot, color, lw, edge, hl) {
    g.save(); g.translate(x, y); g.rotate(rot);
    g.lineCap = 'round'; g.lineJoin = 'round';
    const loops = () => { for (const d of [-1, 1]) { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(d * .5 * s, -.62 * s, d * 1.16 * s, -.32 * s, d * .96 * s, 0); g.bezierCurveTo(d * .82 * s, .28 * s, d * .34 * s, .12 * s, 0, 0); g.stroke(); } };
    const tails = () => { for (const d of [-1, 1]) { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(d * .12 * s, .3 * s, d * .22 * s, .7 * s, d * .6 * s, 1.2 * s); g.stroke(); } };
    const all = () => { loops(); tails(); };
    g.shadowColor = 'rgba(0,0,0,.32)'; g.shadowBlur = s * .1; g.shadowOffsetX = s * .04; g.shadowOffsetY = s * .08;
    g.strokeStyle = color; g.lineWidth = s * lw; all();
    g.shadowColor = 'transparent';
    if (edge) { g.strokeStyle = edge; g.lineWidth = s * lw * 1.02; g.setLineDash([]); g.globalCompositeOperation = 'source-over'; }
    if (hl) { g.strokeStyle = hl; g.lineWidth = s * lw * .28; g.filter = `blur(${s * lw * .12}px)`; loops(); g.filter = 'none'; }
    if (edge) { g.strokeStyle = edge; g.lineWidth = Math.max(1, s * lw * .1); g.save(); g.translate(0, -s * lw * .42); all(); g.restore(); g.save(); g.translate(0, s * lw * .42); all(); g.restore(); }
    g.fillStyle = color; g.beginPath(); g.ellipse(0, 0, s * lw * .8, s * lw * .95, 0, 0, 7); g.fill();
    g.restore();
  }

  function pearl(g, x, y, r) {
    g.save();
    g.shadowColor = 'rgba(60,30,30,.38)'; g.shadowBlur = r * .9; g.shadowOffsetX = r * .2; g.shadowOffsetY = r * .45;
    const gr = g.createRadialGradient(x - r * .3, y - r * .35, r * .05, x, y, r);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(.25, '#f8f1ea'); gr.addColorStop(.7, '#dccbbd'); gr.addColorStop(1, '#a8968a');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.shadowColor = 'transparent';
    const sp = g.createRadialGradient(x - r * .35, y - r * .4, 0, x - r * .35, y - r * .4, r * .35);
    sp.addColorStop(0, 'rgba(255,255,255,1)'); sp.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sp; g.beginPath(); g.arc(x - r * .35, y - r * .4, r * .35, 0, 7); g.fill();
    const rim = g.createRadialGradient(x + r * .3, y + r * .4, 0, x + r * .3, y + r * .4, r * .5);
    rim.addColorStop(0, 'rgba(255,225,215,.45)'); rim.addColorStop(1, 'rgba(255,225,215,0)');
    g.fillStyle = rim; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.restore();
  }
  function sparkle(g, x, y, r) {
    g.save(); g.translate(x, y);
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, r * .6); glow.addColorStop(0, 'rgba(255,255,255,.9)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(0, 0, r * .6, 0, 7); g.fill();
    const mg = g.createLinearGradient(-r, -r, r, r); mg.addColorStop(0, '#ffffff'); mg.addColorStop(.5, '#b9b4b6'); mg.addColorStop(1, '#ffffff');
    g.fillStyle = mg; g.shadowColor = 'rgba(80,60,60,.4)'; g.shadowBlur = r * .2; g.shadowOffsetY = r * .08;
    g.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * .12 : r * (i % 4 ? .62 : 1); g.lineTo(Math.sin(a) * rr, -Math.cos(a) * rr); }
    g.closePath(); g.fill(); g.restore();
  }
  // 사진 느낌: 비네트 + 고운 입자
  function finish(g, seed, vig = .28, grain = 9) {
    const v = g.createRadialGradient(W / 2, H / 2, H * .25, W / 2, H / 2, H * .75);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${vig})`);
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    const r = rng(seed), img = g.getImageData(0, 0, W, H), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const n = (r() - .5) * grain; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(img, 0, 0);
  }

  const BURGUNDY = hex('#7a1626'), RED = hex('#b3121f');
  const out = {};

  { // 1) 새틴 리본: 로즈베이지 실크 + 버건디 새틴 리본 + 진주 + 은빛 별
    const [c, g] = canvas();
    g.drawImage(shade(W, H, satinHeight(101), hex('#d9c1bc'), { spec: .7, shin: 22, amb: .62, diff: .5, sheen: [255, 246, 244] }), 0, 0);
    texturedBow(g, 140, 220, 120, -.3, BURGUNDY, 'satin', 3, 1.5);
    texturedBow(g, 610, 930, 118, .35, BURGUNDY, 'satin', 5, 1.55);
    texturedBow(g, 590, 90, 64, .5, BURGUNDY, 'satin', 7, 1.2);
    texturedBow(g, 120, 1170, 78, -.4, BURGUNDY, 'satin', 9, 1.2);
    for (const [x, y, rr] of [[575, 230, 16], [210, 590, 15], [668, 470, 14], [440, 990, 15], [100, 1020, 16], [330, 1255, 13], [380, 340, 12]]) pearl(g, x, y, rr);
    for (const [x, y, rr] of [[640, 160, 26], [86, 480, 22], [600, 535, 22], [205, 760, 26], [660, 1060, 20], [210, 1150, 20], [430, 125, 16]]) sparkle(g, x, y, rr);
    finish(g, 1, .22, 7);
    out.satin = c;
  }
  { // 2) 벨벳 리본: 크림 퍼 + 버건디 벨벳 리본 + 진주
    const [c, g] = canvas(), r = rng(22), nz = makeNoise(22);
    const img = g.createImageData(W, H), d = img.data, [fr, fg, fb] = hex('#efe4da');
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = .86 + nz(x * .012, y * .012, 4) * .22, o = (y * W + x) * 4;
      d[o] = fr * k; d[o + 1] = fg * k; d[o + 2] = fb * k; d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    g.lineCap = 'round';
    for (let layer = 0; layer < 2; layer++) {   // 털 결 (아래층은 흐리게)
      g.filter = layer ? 'none' : 'blur(1.4px)';
      for (let i = 0; i < 14000; i++) {
        const x = r() * W, y = r() * H, a = Math.PI * .5 + nz(x * .005, y * .005) * 3 - 1.5 + (r() - .5) * .5, l = 8 + r() * 20, t = r();
        g.strokeStyle = t < .5 ? 'rgba(255,255,252,.5)' : t < .85 ? 'rgba(205,188,174,.35)' : 'rgba(170,150,136,.3)';
        g.lineWidth = .7 + r() * 1.3;
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5 + (r() - .5) * 4, y + Math.sin(a) * l * .5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
      }
    }
    g.filter = 'none';
    let n = 0;
    for (let row = 0; row < 7; row++) for (let col = 0; col < 3; col++) {
      const x = (col + (row % 2 ? .78 : .22)) * W / 3 + (r() - .5) * 50, y = row * 205 + 70 + (r() - .5) * 50;
      texturedBow(g, x, y, 76 + r() * 14, (r() - .5) * .7, hex('#6a0f1d'), 'velvet', 30 + n++, .85);
    }
    for (let i = 0; i < 36; i++) pearl(g, r() * W, r() * H, 7 + r() * 12);
    finish(g, 2, .2, 8);
    out.bows = c;
  }
  { // 3) 크리스마스 트리: 흐린 안쪽 가지 + 또렷한 솔잎 + 빨간 장식 + 벨벳 리본 + 전구
    const [c, g] = canvas(), r = rng(33);
    g.fillStyle = '#071209'; g.fillRect(0, 0, W, H);
    const needles = (count, blur, alpha, cols, lmin, lmax) => {
      g.filter = blur ? `blur(${blur}px)` : 'none'; g.lineCap = 'round';
      for (let i = 0; i < count; i++) {
        const bx = r() * W, by = r() * H, ba = r() * Math.PI * 2;      // 가지 하나에 솔잎 여러 개
        for (let k = 0; k < 14; k++) {
          const t = k / 14, x = bx + Math.cos(ba) * t * 70, y = by + Math.sin(ba) * t * 70;
          for (const side of [-1, 1]) {
            const a = ba + side * (.7 + r() * .3), l = lmin + r() * (lmax - lmin);
            g.strokeStyle = cols[Math.floor(r() * cols.length)]; g.globalAlpha = alpha * (.6 + r() * .4); g.lineWidth = 1.2 + r() * 1.2;
            g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
          }
        }
      }
      g.filter = 'none'; g.globalAlpha = 1;
    };
    needles(700, 4, .8, ['#0c2414', '#123220', '#0a1d10'], 14, 26);
    needles(900, 1.2, .9, ['#173f26', '#1e4f2f', '#14361f', '#285f3a'], 14, 28);
    needles(500, 0, 1, ['#2c6b40', '#357a4a', '#23573a', '#4a8a5a'], 12, 24);
    // 전구 (뒤쪽은 흐린 보케)
    const bulb = (x, y, rr, a) => {
      const gr = g.createRadialGradient(x, y, 0, x, y, rr);
      gr.addColorStop(0, `rgba(255,252,230,${a})`); gr.addColorStop(.12, `rgba(255,232,160,${a})`); gr.addColorStop(.4, `rgba(255,190,90,${a * .35})`); gr.addColorStop(1, 'rgba(255,170,70,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill();
    };
    for (let i = 0; i < 60; i++) bulb(r() * W, r() * H, 26 + r() * 20, .45);
    // 빨간 장식 공
    for (let i = 0; i < 38; i++) {
      const x = r() * W, y = r() * H, rr = 12 + r() * 10;
      g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 10; g.shadowOffsetY = 4;
      const gr = g.createRadialGradient(x - rr * .3, y - rr * .35, rr * .05, x, y, rr);
      gr.addColorStop(0, '#ffb3b3'); gr.addColorStop(.18, '#e0303f'); gr.addColorStop(.6, '#9e0d1c'); gr.addColorStop(1, '#3d040b');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill(); g.restore();
      g.fillStyle = 'rgba(255,240,210,.85)'; g.beginPath(); g.arc(x - rr * .35, y - rr * .4, rr * .14, 0, 7); g.fill();
      const cap = g.createLinearGradient(x - 4, 0, x + 4, 0); cap.addColorStop(0, '#7a6330'); cap.addColorStop(.5, '#e6cf86'); cap.addColorStop(1, '#6b5528');
      g.fillStyle = cap; g.fillRect(x - 4, y - rr - 5, 8, 6);
    }
    let n = 0;
    for (const [x, y, s, rot] of [[150, 110, 84, .1], [640, 60, 70, -.3], [100, 480, 92, .2], [330, 530, 86, -.15], [660, 420, 80, .25], [480, 720, 96, .1], [180, 890, 98, -.1], [640, 1010, 84, .2], [400, 1140, 100, -.2], [70, 1250, 78, .3]])
      texturedBow(g, x, y, s, rot, hex('#9c0f22'), 'velvet', 60 + n++, 1.25);
    for (let i = 0; i < 90; i++) bulb(r() * W, r() * H, 10 + r() * 12, 1);
    finish(g, 3, .35, 10);
    out.tree = c;
  }
  { // 4) 블랙 리본: 흰 실크 + 테두리 있는 검은 그로그랭 리본
    const [c, g] = canvas();
    g.drawImage(shade(W, H, satinHeight(404, 1.3, 46), hex('#ebe8e4'), { spec: .45, shin: 14, amb: .66, diff: .42, light: [-.5, -.5, .7] }), 0, 0);
    for (const [x, y, s, rot] of [[130, 120, 98, .3], [560, 100, 102, -.35], [280, 530, 118, .1], [610, 650, 82, -.5], [120, 910, 88, .5], [520, 1090, 112, .15], [230, 1250, 72, -.3]])
      thinBow(g, x, y, s, rot, '#111111', .2, 'rgba(210,205,200,.75)', 'rgba(120,120,120,.35)');
    finish(g, 4, .18, 7);
    out.blackbow = c;
  }
  { // 5) 리본 풍선: 회청색 벽 + 크림 라텍스 풍선 + 가는 갈색 리본
    const [c, g] = canvas(), r = rng(55);
    const bg = g.createLinearGradient(0, 0, W * .3, H); bg.addColorStop(0, '#c9d0d2'); bg.addColorStop(1, '#a3acaf');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const balloons = [[680, 1150, 170, 215, 1], [380, 1130, 190, 235, 1], [120, 950, 180, 225, 0], [520, 800, 195, 245, 0], [230, 620, 185, 230, 0], [600, 420, 190, 240, 0], [440, 150, 180, 220, 1], [130, 250, 200, 250, 0]];
    g.strokeStyle = '#7c3f31'; g.lineWidth = 2.2;
    for (const [x, y, , ry] of balloons) { g.beginPath(); g.moveTo(x, y + ry); g.bezierCurveTo(x + 40, y + ry + 200, W / 2 + (x - W / 2) * .2, H - 200, W / 2 + (x - W / 2) * .12, H + 20); g.stroke(); }
    for (const [x, y, rx, ry, back] of balloons) {
      g.save();
      if (back) g.filter = 'blur(1.5px)';
      g.shadowColor = 'rgba(40,50,55,.4)'; g.shadowBlur = 40; g.shadowOffsetX = 18; g.shadowOffsetY = 22;
      const gr = g.createRadialGradient(x - rx * .3, y - ry * .35, rx * .05, x + rx * .1, y + ry * .1, ry * 1.1);
      gr.addColorStop(0, '#fffefa'); gr.addColorStop(.35, '#f6efe2'); gr.addColorStop(.75, '#dccfba'); gr.addColorStop(1, '#a99a83');
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill();
      g.shadowColor = 'transparent';
      g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.clip();
      const sp = g.createRadialGradient(x - rx * .42, y - ry * .48, 0, x - rx * .42, y - ry * .48, rx * .32);   // 광택
      sp.addColorStop(0, 'rgba(255,255,255,.95)'); sp.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = sp; g.fillRect(x - rx, y - ry, rx * 2, ry * 2);
      const rim = g.createRadialGradient(x + rx * .55, y + ry * .55, 0, x + rx * .55, y + ry * .55, rx * .55);  // 벽에서 오는 반사광
      rim.addColorStop(0, 'rgba(190,205,210,.35)'); rim.addColorStop(1, 'rgba(190,205,210,0)');
      g.fillStyle = rim; g.fillRect(x - rx, y - ry, rx * 2, ry * 2);
      for (let i = 0; i < 5; i++) {
        const a = r() * 7, dd = Math.sqrt(r()) * .78;
        thinBow(g, x + Math.cos(a) * rx * dd, y + Math.sin(a) * ry * dd, 30 + r() * 10, (r() - .5) * 1.1, '#7c3f31', .12, null, 'rgba(255,210,190,.5)');
      }
      g.restore();
      g.fillStyle = '#c9bca6'; g.beginPath(); g.moveTo(x - 8, y + ry - 2); g.lineTo(x + 8, y + ry - 2); g.lineTo(x, y + ry + 12); g.fill();   // 매듭
    }
    finish(g, 5, .22, 8);
    out.balloon = c;
  }
  for (const k in out) out[k] = out[k].toDataURL('image/jpeg', .86);
  return out;
}
