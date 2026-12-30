import { AudioSpectrum } from '@/scenes/AudioSpectrum';
import { SceneLighting, GlowSprite } from '@/scenes/effects/SceneLighting';
import { gameFont } from '@/shared/fonts';

class Pen {
  animated = false;
  ctx!: CanvasRenderingContext2D;
  mode = false;
  victory = -10;
  detail = 0;
  spectrum?: AudioSpectrum;
}
type Paint = string | CanvasGradient;
export function createBrush(P: boolean) {
  const pen = new Pen();
  const lighting = new SceneLighting((size) => gameFont(700, size));
  const glows = new Map<string, GlowSprite>();
  const w = P ? 500 : 800,
    h = P ? 800 : 500,
    X = w / 2,
    Y = P ? 435 : 278,
    F = P ? 538 : 327,
    R = P ? 79 : 117;
  let seed = 8718;
  const figures: [number, number, number, string, number][] = [],
    lights: number[][] = [],
    rays: [number, number, number, string][] = [],
    windows: [number, number, string, number][] = [];
  const paths = new Map<string, Path2D>();

  const TAU = Math.PI * 2,
    { sin, cos, abs, PI } = Math;

  const A = '#ffac59',
    B = '#35e5fa',
    C = '#ff4589',
    D = '#202b52';

  const ink = '#090919',
    night = '#100f24',
    rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
    r = (a: number, b: number) => a + (b - a) * rnd(),
    pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)];

  function block(c: Paint, x: number, y: number, a: number, b: number) {
    pen.ctx.fillStyle = c;
    pen.ctx.fillRect(x, y, a, b);
  }

  function path(c: Paint, d: string, s = 0) {
    let p = paths.get(d);
    if (!p) {
      p = new Path2D(d);
      if (paths.size < 512) paths.set(d, p);
    }
    if (s) {
      pen.ctx.lineWidth = s;
      pen.ctx.strokeStyle = c;
      pen.ctx.stroke(p);
    } else {
      pen.ctx.fillStyle = c;
      pen.ctx.fill(p);
    }
  }

  function poly(c: Paint, ...p: number[]) {
    pen.ctx.beginPath();
    for (let i = 0; i < p.length; i += 2) pen.ctx.lineTo(p[i], p[i + 1]);
    pen.ctx.closePath();
    pen.ctx.fillStyle = c;
    pen.ctx.fill();
  }

  function line(c: Paint, s: number, ...p: number[]) {
    pen.ctx.beginPath();
    for (let i = 0; i < p.length; i += 2) pen.ctx.lineTo(p[i], p[i + 1]);
    pen.ctx.lineWidth = s;
    pen.ctx.strokeStyle = c;
    pen.ctx.stroke();
  }

  function circ(c: Paint, x: number, y: number, a: number, b = a, s = 0) {
    pen.ctx.beginPath();
    pen.ctx.ellipse(x, y, a, b, 0, 0, TAU);
    if (s) {
      pen.ctx.strokeStyle = c;
      pen.ctx.lineWidth = s;
      pen.ctx.stroke();
    } else {
      pen.ctx.fillStyle = c;
      pen.ctx.fill();
    }
  }

  function local(x: number, y: number, fn: () => void, s = 1, sy = s, ang = 0) {
    pen.ctx.save();
    pen.ctx.translate(x, y);
    pen.ctx.rotate(ang);
    pen.ctx.scale(s, sy);
    fn();
    pen.ctx.restore();
  }

  function alpha(a: number, fn: () => void) {
    pen.ctx.save();
    pen.ctx.globalAlpha *= Math.min(1, Math.max(0, a));
    fn();
    pen.ctx.restore();
  }

  function grad(x: number, y: number, u: number, v: number, ...cs: string[]) {
    const f = pen.ctx.createLinearGradient(x, y, u, v);
    cs.forEach((c, i) => f.addColorStop(i / (cs.length - 1), c));
    return f;
  }

  const vert = (y: number, b: number, ...cs: string[]) => grad(0, y, 0, b, ...cs);

  function halo(x: number, y: number, a: number, b: number, c: string, o: number) {
    if (pen.animated) {
      let sprite = glows.get(c);
      if (!sprite) {
        const rgb = parseInt(c.slice(1), 16);
        sprite = lighting.glow([rgb >> 16, (rgb >> 8) & 255, rgb & 255].join(','), 1);
        glows.set(c, sprite);
      }
      lighting.stamp(pen.ctx, sprite, x, y, a, o * pen.ctx.globalAlpha, false, b / a);
      return;
    }
    local(
      x,
      y,
      () => {
        const f = pen.ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        f.addColorStop(0, c);
        f.addColorStop(0.4, c + '68');
        f.addColorStop(1, c + '00');
        alpha(o, () => block(f, -1, -1, 2, 2));
      },
      a,
      b,
    );
  }

  function neon(c: string, s: number, ...p: number[]) {
    line(c + '21', s * 6, ...p);
    line(c + '44', s * 2.7, ...p);
    line(c, s, ...p);
  }

  function label(
    str: string,
    x: number,
    y: number,
    size: number,
    c: string,
    align: CanvasTextAlign = 'center',
    face = 'Arial',
  ) {
    pen.ctx.font = '900 ' + size + 'px ' + face;
    pen.ctx.textAlign = align;
    pen.ctx.fillStyle = c;
    // Local figure poses can face either way. Badges and signs keep their reading direction.
    const m = pen.ctx.getTransform();
    if (m.a * m.d - m.b * m.c < 0) local(x, y, () => pen.ctx.fillText(str, 0, 0), -1, 1);
    else pen.ctx.fillText(str, x, y);
  }

  function paddle(x: number, y: number, s: number, c: string, ang: number) {
    local(
      x,
      y,
      () => {
        circ(c, 0, 0, 12, 15, 3);
        circ(c, 0, 0, 8, 11, 1);
        line(c, 5, 0, 14, 0, 30);
        line(ink, 1, -2, 19, 2, 21);
      },
      s,
      s,
      ang,
    );
  }

  function texture(x: number, y: number, a: number, b: number, n: number) {
    for (let i = 0; i < n; i++) {
      const u = r(x, x + a),
        v = r(y, y + b),
        d = r(1, 6);
      poly(
        pick(['#00001036', '#ffe4aa21', '#00001027']),
        u,
        v,
        u + d,
        v - 1,
        u + d * 0.6,
        v + r(0.5, 3),
      );
    }
  }

  function arch(a: number, b: number) {
    const j = Math.min(a * 1.35, b * 0.65);
    return new Path2D(
      'M' +
        -a +
        ' ' +
        b +
        'V' +
        j +
        'Q' +
        -a +
        ' ' +
        j * 0.42 +
        ' 0 0Q' +
        a +
        ' ' +
        j * 0.42 +
        ' ' +
        a +
        ' ' +
        j +
        'V' +
        b +
        'Z',
    );
  }

  function stroke(p: Path2D, c: Paint, s: number) {
    pen.ctx.lineWidth = s;
    pen.ctx.strokeStyle = c;
    pen.ctx.stroke(p);
  }

  function wire(x: number, y: number, u: number, v: number, slack: number, c = ink, s = 2) {
    path(
      c,
      'M' + x + ' ' + y + ' Q' + (x + u) / 2 + ' ' + ((y + v) / 2 + slack) + ' ' + u + ' ' + v,
      s,
    );
  }

  function beam(
    x: number,
    y: number,
    u: number,
    v: number,
    c: string,
    width: number,
    power: number,
  ) {
    alpha(power, () => {
      const f = grad(x, y, u, v, c, c + '51', c + '00');
      const a = Math.atan2(v - y, u - x),
        q = sin(a) * width,
        j = cos(a) * width;
      poly(f, x, y, u - q, v + j, u + q, v - j);
    });
  }

  function box(x: number, y: number, a: number, b: number) {
    block(ink, x, y, a, b);
    block('#282039', x + 2, y + 2, a - 4, b - 4);
    for (const j of [0.28, 0.72]) {
      const radius = Math.min(a * 0.4, b * 0.19),
        u = x + a / 2,
        v = y + b * j;
      circ('#070914', u, v, radius);
      circ('#483b50', u, v, radius * 0.79);
      circ('#1c182f', u, v, radius * 0.7);
      circ('#0a091a', u, v, radius * 0.34);
      circ('#4b4457', u, v, radius * 0.32, radius * 0.32, 0.8);
    }
    for (let i = 0; i < a; i += 3) block('#03031766', x + i, y, 1, b);
    block('#82727c', x + 2, y + 2, a - 4, 1);
    block(A, x + a * 0.36, y + b - 6, a * 0.28, 2);
  }

  function arcade(x: number, y: number, s: number, c: string, name: string) {
    local(
      x,
      y,
      () => {
        poly(
          '#100d22',
          -30,
          -96,
          25,
          -96,
          26,
          -76,
          19,
          -47,
          30,
          -35,
          27,
          0,
          -27,
          0,
          -29,
          -38,
          -22,
          -48,
        );
        block('#332943', -24, -92, 46, 16);
        label(name, -1, -81, 9, c);
        neon(c, 1, -26, -93, 23, -93);
        poly('#161c33', -24, -74, 22, -74, 19, -45, -20, -45);
        block('#091832', -17, -71, 34, 22);
        block(c + '41', -17, -71, 34, 22);
        block(B, -15, -67, 2, 9);
        block(C, 13, -63, 2, 9);
        block('#fff8ae', 4, -62, 2, 2);
        halo(0, -60, 38, 25, c, 0.37);
        poly('#514466', -21, -45, 20, -45, 29, -36, -28, -36);
        block(c, -28, -36, 56, 2);
        circ('#181029', -10, -42, 3);
        circ(c, -10, -44, 2.4);
        circ(C, 9, -41, 2);
        block('#291d37', -20, -31, 39, 26);
        block(ink, -9, -28, 18, 16);
        block(A, -6, -25, 3, 6);
        line(c, 2, 25, -95, 20, -45, 29, -36, 26, -1);
      },
      s,
    );
  }

  const slate = '#343252';

  const mix = (x: number, y: number, t: number) => x + (y - x) * t;

  function illuminate(fn: () => void) {
    pen.ctx.save();
    pen.ctx.globalCompositeOperation = 'screen';
    fn();
    pen.ctx.restore();
  }

  function rosette(x: number, y: number, a: number, n = 12) {
    local(
      x,
      y,
      () => {
        circ('#151128', 0, 0, 103);
        circ('#8b758a', 0, 0, 101, 101, 2);
        for (let j = 0; j < 3; j++)
          circ(['#b0938d', '#392c4e', '#9e6272'][j], 0, 0, 97 - j * 3, 97 - j * 3, 1.3);
        for (let i = 0; i < n; i++)
          local(
            0,
            0,
            () => {
              const col = [B, C, A, C][i % 4];
              path(ink, 'M0 -92 Q-34 -78 0 -18 Q34 -78 0 -92Z');
              path(grad(0, -89, 0, -20, col, '#7d4385', B), 'M0 -88 Q-27 -70 0 -24 Q27 -70 0 -88Z');
              poly(ink, 0, -84, 9, -65, 0, -38, -9, -65);
              poly(i % 2 ? C : B, 0, -79, 6, -65, 0, -46, -6, -65);
              line('#fff0adac', 1, 0, -75, 0, -49);
              circ(ink, 0, -32, 7);
              circ(A, 0, -32, 5);
              local(
                0,
                0,
                () => {
                  circ(ink, 0, -79, 12);
                  circ(col, 0, -79, 9);
                  circ(ink, 0, -79, 6);
                  poly(B, 0, -85, 5, -79, 0, -73, -5, -79);
                  line('#b09ac0', 1, 0, -64, 0, -40);
                },
                1,
                1,
                PI / n,
              );
            },
            1,
            1,
            (TAU * i) / n,
          );
        circ(ink, 0, 0, 23);
        circ(A, 0, 0, 20, 20, 2);
        paddle(-10, -4, 0.49, B, 0.42);
        paddle(10, -4, 0.49, C, -0.42);
        circ(A, 0, 4, 3);
        for (let i = 0; i < n; i++)
          local(0, 0, () => line('#fff1bd', 1.8, 0, -94, 22, -87, 36, -82), 1, 1, (TAU * i) / n);
      },
      a / 100,
    );
  }

  function lightWindow(x: number, y: number, a: number, b: number, color = B, rich = true) {
    local(x, y, () => {
      const p = arch(a, b);
      for (const [c, s] of [
        [ink, 0.42],
        ['#73607b', 0.32],
        ['#261d39', 0.28],
        ['#9b7894', 0.16],
        [ink, 0.125],
      ] as const)
        stroke(p, c, Math.max(0.7, s * a));
      pen.ctx.save();
      pen.ctx.clip(p);
      block(vert(0, b, color, D, '#3f3165', color), -a, 0, a * 2, b);
      const m = rich ? 3 : 2,
        span = (a * 2) / m;
      for (let i = 0; i < m; i++) {
        const xx = -a + span * (i + 0.5),
          top = a * (i === 1 ? 1.06 : 1.41);
        local(xx, top, () => {
          const f = arch(span * 0.48, b);
          pen.ctx.save();
          pen.ctx.clip(f);
          block(vert(0, b, color, color + 'a0', D), -span / 2, 0, span, b);
          for (let j = 0; j < (b / span) * 1.35; j++) {
            const z = j * span * 0.78;
            poly(
              pick([color + 'c0', D + '88', C + '82', '#ffffff62', ink + '76']),
              0,
              z,
              -span * 0.42,
              z + span * 0.43,
              0,
              z + span * 0.8,
              span * 0.42,
              z + span * 0.43,
            );
            line(
              '#16172c9a',
              0.65,
              0,
              z,
              -span * 0.44,
              z + span * 0.42,
              0,
              z + span * 0.8,
              span * 0.44,
              z + span * 0.42,
              0,
              z,
            );
            if (j % 3 === 0) block('#161124c0', -span / 2, z, span, 1.3);
          }
          pen.ctx.restore();
          stroke(f, '#110f29', Math.max(0.9, span * 0.16));
        });
      }

      if (a > 10) rosette(0, a * 0.82, a * 0.416, 8);
      block(vert(0, b, '#13102700', ink + '26', ink + 'bc'), -a, 0, 2 * a, b);
      pen.ctx.restore();
      stroke(p, ink, 1.6);
      block('#997384', -a * 1.17, b, a * 2.34, 1.7);
    });
  }

  function masonry(x: number, y: number, a: number, b: number, s: number, stone: string) {
    pen.ctx.save();
    pen.ctx.beginPath();
    pen.ctx.rect(x, y, a, b);
    pen.ctx.clip();
    for (let j = 0; j < b; j += s) {
      for (let u = -r(0, 2 * s); u < a;) {
        const len = r(1.3, 2.9) * s;
        block(
          pick([stone + '20', ink + '29', '#ffc0870c', '#0a051717']),
          x + u,
          y + j,
          len - 1,
          s - 0.7,
        );
        if (rnd() < 0.18)
          line('#ebd6bc20', 0.6, x + u, y + j + 0.7, x + u + len * 0.5, y + j + 0.7);
        u += len;
      }
    }
    texture(x, y, a, b, (a * b) / 135);
    pen.ctx.restore();
  }

  function wallArch(x: number, y: number, a: number, b: number, c: Paint) {
    const p = arch(a, b);
    local(x, y, () => {
      pen.ctx.fillStyle = c;
      pen.ctx.fill(p);
      stroke(p, ink, 11);
      stroke(p, '#61465a', 7);
      stroke(p, '#221933', 5);
      stroke(p, '#a16c6c', 0.85);
    });
  }

  function rail(x: number, y: number, u: number, v: number, n: number, size: number) {
    for (let j = 0; j < n; j++) {
      const f = j / n,
        xx = mix(x, u, f),
        yy = mix(y, v, f);
      block(ink, xx - 1, yy - size, 2, size);
      if (size < 23 && rnd() < 0.46)
        person(xx, yy - size * 0.43, size * 0.035, pick([ink, night]), false);
    }
    for (const j of [-size, 0, 4, 8]) {
      line(ink, j === 0 ? 7 : 3, x, y + j, u, v + j);
      line(j === 0 ? A + 'a6' : '#877293', 0.9, x, y + j - 2, u, v + j - 2);
    }
  }

  // The glass and the stone share the same fracture line, so the skyline shows through both.
  function roseSite() {
    return P ? [225, 217, 0.88] : [371, 136, 0.86];
  }

  // All plant silhouettes are baked once. Petioles meet the branch and every blade has a folded side.
  const leafShape = new Path2D(
    'M0 0 C-2 -3 -5 -2 -7 0 Q-3 1 -8 6 Q-4 4 -3 7 Q-2 10 0 15 Q2 9 4 7 Q4 5 8 6 Q5 1 7 0 C4 -2 2 -3 0 0Z',
  );

  const ivyShade = new Path2D('M0 0 C-2 -3 -5 -2 -7 0 Q-3 1 -8 6 Q-4 4 -3 7 Q-2 10 0 15 Q1 7 0 0Z');

  const leafTones = [
    ['#10223a', '#164747', '#507376'],
    ['#13374a', '#197263', '#60ad85'],
    ['#285842', '#599450', '#bacc71'],
    ['#342d46', '#7a5260', '#d4997a'],
  ];

  function ivyLeaf(x: number, y: number, size: number, angle: number, tone: number) {
    const [shadow, color, edge] = leafTones[tone];
    local(
      x,
      y,
      () => {
        pen.ctx.fillStyle = color;
        pen.ctx.fill(leafShape);
        pen.ctx.fillStyle = shadow;
        pen.ctx.fill(ivyShade);
        stroke(leafShape, '#081827c9', 0.95);
        path(edge, 'M0 0 Q2 -2 6 0 M0 0 Q1 6 0 12 M0 1 L-4 4 M0 1 L4 4', 0.63);
        if (size > 0.86) line('#abd4ad7a', 0.65, 0, 4, 2, 6);
      },
      size * r(0.75, 1.04),
      size,
      angle,
    );
  }

  function fern(x: number, y: number, span: number, a: number) {
    local(
      x,
      y,
      () => {
        path('#84a478', 'M0 0 Q9 -33 42 -27', 1);
        for (let i = 1; i < 12; i++) {
          const t = i / 12,
            u = 18 * t + 24 * t * t,
            v = -66 * t + 39 * t * t;
          for (const j of [-1, 1]) {
            local(
              u,
              v,
              () => {
                path(j < 0 ? '#266458' : '#549577', 'M0 0 Q4 -5 15 -7 Q10 -1 0 0');
                path('#9fd3a1', 'M0 0 Q7 -4 13 -6', 0.72);
              },
              0.87 * (1 - t * t),
              j * 0.9 * (1 - t * t),
              Math.atan2(-66 + 78 * t, 18 + 48 * t) + j * 1.35,
            );
          }
        }
      },
      span / 42,
      span / 42,
      a,
    );
  }

  function creeper(x: number, y: number, width: number, drop: number, quantity: number) {
    const count = Math.max(2, Math.round(quantity * 0.37));
    const dark = r(0, TAU);
    // A woody runner follows the lip of the stone. Expose sections of it between clusters.
    local(x, y, () => {
      pen.ctx.scale(width / 25, 1);
      path('#0c1525', 'M-30 4 Q-14 -7 -1 1 T29 -2', 5);
      path('#866152', 'M-30 3 Q-14 -9 -1 0 T29 -3', 1.25);
      path('#546c4a', 'M-28 1 Q-6 7 4 0 T27 -4', 1.6);
    });
    for (let i = 0; i < count; i++) {
      const start = x + width * (((i + 0.35) / count) * 2 - 1),
        len = drop * (i === 1 ? 1.12 : r(0.31, 0.9));
      const freq = r(0.06, 0.099),
        phase = r(0, TAU),
        drift = r(-0.2, 0.23);
      const u = (d: number) => start + drift * d + 5 * (sin(freq * d + phase) - sin(phase));
      let prev = start;
      for (let j = 3; j <= len; j += 3) {
        line('#0a1926', 2.4, prev, y + j - 3, u(j), y + j);
        line('#688569', 0.84, prev + 0.4, y + j - 3, u(j) + 0.4, y + j);
        prev = u(j);
      }
      if (len > 37)
        local(u(len), y + len, () => {
          path('#749675', 'M0 -3 C1 4 -8 8 -4 13 C-1 16 3 12 0 10 Q-2 9 -2 12', 0.95);
        });
      let side = i % 2 ? 1 : -1;
      for (let j = 1; j < len - 1; j += r(6.7, 10.8)) {
        const scale = (1 - (0.52 * j) / len) * r(0.74, 1.18),
          delta = side * r(4.5, 9) * scale;
        const a = u(j),
          b = y + j;
        line('#738763', 1.1, a, b, a + delta, b + 1.6);
        ivyLeaf(
          a + delta,
          b + 1.6,
          scale,
          -side * r(0.31, 1.15),
          i % 3 === 0 ? 0 : pick([1, 1, 1, 2]),
        );
        side *= -1;
      }
    }
    for (let j = 0; j < count + 1; j++) {
      const u = x + width * sin(j * 2.7 + dark),
        v = y + r(-5, 1);
      ivyLeaf(u, v, r(0.6, 0.9), r(-2.6, 2.6), pick([0, 1, 1, 2, 3]));
    }
    if (width >= 15 && drop > 16 && dark > 2.9) {
      const tilt = r(-0.36, 0.32);
      fern(x - width * 0.25, y + 1, r(20, 33), -1.48 + tilt);
      fern(x - width * 0.25, y, r(13, 25), -0.16 + tilt);
      fern(x - width * 0.25, y, r(14, 32), -0.85 + tilt);
    }
  }

  function fracture(x: number, y: number, length: number, angle: number) {
    local(
      x,
      y,
      () => {
        let a = 0;
        for (let j = 0; j < length; j += 9) {
          const b = a + r(-7, 7);
          line('#c9898780', 1.7, a + 1, j, b + 1, j + 9);
          line('#0a0a1c', j < length * 0.5 ? 2.2 : 1.1, a, j, b, j + 9);
          if (rnd() < 0.45) line(ink, 0.98, b, j + 9, b + 9, j + 13, b + 12, j + 24);
          a = b;
        }
      },
      1,
      1,
      angle,
    );
  }

  function fallenStone(x: number, y: number, amount: number) {
    for (let i = 0; i < amount; i++) {
      local(
        x + r(-35, 35),
        y + r(-5, 9),
        () => {
          poly(ink, -8, -4, 4, -10, 13, -4, 10, 2, -9, 3);
          poly('#49394f', -8, -4, 4, -10, 13, -4, 0, -2);
          poly('#2a2840', 0, -2, 13, -4, 10, 2, -1, 2);
          line('#ab766f', 0.75, -8, -4, 4, -10, 13, -4);
        },
        r(0.3, 1.12),
      );
    }
  }

  function monitors() {
    return P
      ? [
          [98, 280, 0.85, 0.042],
          [390, 378, 0.7, -0.062],
        ]
      : [
          [131, 118, 1.08, 0.04],
          [636, 202, 0.89, -0.055],
        ];
  }

  function person(x: number, y: number, s: number, c: string, cheer: boolean, t = 0, style = 0) {
    local(
      x,
      y,
      () => {
        const f = cheer ? sin(t + style) : 0;
        line(c, 3, -2, -10, -3, 0);
        line(c, 3, 2, -10, 3.8, 0);
        local(
          0,
          -10,
          () => {
            poly(c, -4, -1, -5, -11, -3, -14, 2, -14, 5, -11, 4, 0);
            circ(c, 0, -16, 3.35, 4);
            if (style % 5 === 0) {
              circ(c, 0, -18, 3.8, 3.1);
              circ('#815a72', -2, -16, 1.5);
              circ(B, -2, -16, 0.6);
            } else if (style % 3 === 0) circ(c, -2, -20, 1.9);
            if (style % 5 === 1) block(c, -4, -18, 8, 10);
            line(style % 2 ? B + 'a9' : A + 'b0', 0.85, -3, -16, -2, -19, 1, -20);
            if (cheer) {
              line(c, 2.6, -4, -11, -8, -16, -9 + f * 3, -23);
              if (style % 4 > 1) line(c, 2.7, 3, -11, 7, -16, 9 + f * 3, -21);
              line(style % 2 ? B : A, 1.1, -10 + f * 3, -21, -8 + f * 3, -21);
            } else line(c, 2.3, -4, -11, -6, -6, -5, -2);
            if (style % 7 === 1) line(C, 1.3, -4, -10, 3, -7);
            if (style % 5 === 3) line(A, 0.85, -4, -16, -2, -17, 2, -17);
            if (style % 4 === 2) line('#825071', 0.9, -4, -1, -4, -10, -1, -13);
            if (style % 7 === 2 && cheer) {
              line('#60416c', 1, -9, -18, -9, -31);
              block('#2b2443', -14, -32, 10, 7);
              label('BW', -9, -27, 4, B);
            }
          },
          1,
          1,
          f * 0.19,
        );
      },
      s,
    );
  }

  function fans(
    x: number,
    y: number,
    u: number,
    v: number,
    n: number,
    size: number,
    live: boolean,
  ) {
    for (let i = 0; i < n; i++) {
      const t = rnd(),
        px = mix(x, u, t),
        py = mix(y, v, t) + r(-7, 8) * size,
        l = size * r(0.75, 1.26),
        body = pick([ink, ink, night, '#19152e', '#2a1e39']),
        style = Math.floor(rnd() * 53);
      if (live && i % 3 === 0) figures.push([px, py, l, body, style]);
      else person(px, py, l, body, rnd() < 0.22, 0, style);
    }
  }

  function pennant(x: number, y: number, s: number, col: string) {
    local(
      x,
      y,
      () => {
        block('#181529', -23, -2, 46, 3);
        poly('#17142d', -18, 0, 18, 0, 18, 95, 0, 84, -18, 95);
        poly(col + '25', -16, 0, 16, 0, 16, 91, 0, 82, -16, 91);
        line(col + 'a0', 1, -15, 2, -15, 89, 0, 80, 15, 89, 15, 2);
        paddle(-4, 26, 0.54, col, -0.42);
        paddle(4, 26, 0.54, col, 0.42);
        label('BW', 0, 57, 12, col);
        label('2099', 0, 69, 7, '#e1ad87');
        block('#090a1f57', -8, 0, 5, 86);
        block('#a0719d28', 9, 0, 3, 87);
      },
      s,
    );
  }

  function candles(x: number, y: number, s: number) {
    local(
      x,
      y,
      () => {
        for (let j = 0; j < 7; j++) {
          const b = r(4, 22),
            px = j * 5;
          block('#bc7a54', px, -b, 3, b);
          block('#f9c695', px, -b, 1, b);
          circ('#ffd88b', px + 1, -b - 3, 1.2, 2.7);
          halo(px, -b, 9, 12, '#ff8627', 0.62);
        }
        halo(16, -9, 45, 38, '#f46b30', 0.3);
      },
      s,
    );
  }

  function ivy(x: number, y: number, n: number) {
    creeper(x, y, 32, n === 13 ? 88 : 63, n);
    fern(x + 21, y + 1, 33, -0.87);
    for (let i = 0; i < 3; i++) {
      const u = x - 17 + i * 17,
        l = r(65, 102);
      const stem = new Path2D('M0 0 C-9 26 11 44 -1 ' + l);
      local(u, y, () => {
        stroke(stem, '#0c1826', 2.4);
        stroke(stem, '#537352', 0.9);
        for (let j = 1; j <= 8; j++) {
          const z = j / 9,
            k = 3 * (1 - z) * (1 - z) * z * -9 + 3 * (1 - z) * z * z * 11 - z * z * z;
          const d = 3 * (1 - z) * (1 - z) * z * 26 + 3 * (1 - z) * z * z * 44 + z * z * z * l;
          const side = j % 2 ? 1 : -1;
          line('#71906c', 1, k, d, k + side * 4, d - 1);
          ivyLeaf(
            k + side * 4,
            d - 1,
            1.25 - z * 0.68,
            -side * 0.87,
            i === 0 ? 0 : j % 3 === 0 ? 2 : 1,
          );
        }
      });
    }
  }

  function plate(c: Paint, x: number, y: number, width: number, height: number, radius: number) {
    pen.ctx.beginPath();
    pen.ctx.roundRect(x, y, width, height, radius);
    pen.ctx.fillStyle = c;
    pen.ctx.fill();
  }

  // Ease into a gesture, hold it and release before the next action.
  function gesture(t: number, start: number, end: number, ramp = 0.32) {
    const u = Math.max(0, Math.min(1, (t - start) / ramp, (end - t) / ramp));
    return u * u * (3 - 2 * u);
  }

  function cup(x: number, y: number, scale: number) {
    local(
      x,
      y,
      () => {
        for (const j of [-1, 1]) circ('#ed9954', j * 5, -13, 4, 4, 1.3);
        path('#f5b760', 'M-6 -17 L6 -17 Q6 -7 1 -7 L1 -4 L5 -3 L-5 -3 L-1 -4 L-1 -7 Q-6 -7 -6 -17');
        block('#7f4543', -5, -3, 10, 3);
        line('#fff49f', 1, -4, -15, -3, -11);
        halo(0, -12, 16, 16, A, 0.33);
      },
      scale,
    );
  }

  function pool(x: number, y: number, radius: number, col: string) {
    halo(x, y - 8, radius, 21, col, 0.21);
    for (let i = 0; i < 45; i++) {
      const u = x + r(-radius * 0.73, radius * 0.73),
        v = y + r(-14, 28);
      block(col + '45', u, v, r(1, 13), r(0.3, 1.2));
    }
  }

  function footprint(x: number, y: number, s: number) {
    circ('#0b061e8f', x, y, s * 29, 5 * s);
    poly(
      '#100a2275',
      x - s * 12,
      y,
      x + s * 8,
      y,
      x + 14 + s * 21,
      y + 27 * s,
      x + 6 - s * 12,
      y + 27 * s,
    );
  }

  function clubLayout() {
    return {
      floor: h - (P ? 144 : 36),
      danceX: P ? 126 : 173,
      photoX: P ? 339 : 504,
      photoY: h - (P ? 146 : 57),
      gameX: w - 119,
      gameY: h - (P ? 43 : 48),
    };
  }

  const contacts = [0, 1, 2.1, 3, 4, 4.7, 5.25];

  function livePlay(t: number) {
    const clock = (t * 1.27) % 21.75,
      age = clock % 7.25;
    let hit = 0;
    while (hit < 5 && age >= contacts[hit + 1]) hit++;
    const f = (age - contacts[hit]) / (contacts[hit + 1] - contacts[hit]);
    return { round: Math.floor(clock / 7.25), age, hit, f, goal: age >= 5.47 };
  }

  const tableClock = (t: number) => (t * 0.93) % 24;

  function surface(a: number, b: number) {
    const el = document.createElement('canvas');
    el.width = a;
    el.height = b;
    return el;
  }

  // Use the same camera for the architecture, crowd and lights. Rasterize at the final size.
  function camera(x: number, floor: number) {
    pen.ctx.translate(x + (P ? 10 : 29), floor + 15);
    pen.ctx.scale(1.22, 1.22);
    pen.ctx.translate(-x, -floor);
  }
  return {
    P,
    w,
    h,
    X,
    F,
    Y,
    R,
    windows,
    lights,
    rays,
    figures,
    grad,
    vert,
    halo,
    camera,
    block,
    beam,
    texture,
    A,
    B,
    C,
    sin,
    r,
    local,
    alpha,
    fallenStone,
    creeper,
    ink,
    path,
    slate,
    poly,
    line,
    circ,
    cos,
    TAU,
    abs,
    roseSite,
    lighting,
    pen,
    masonry,
    wallArch,
    lightWindow,
    rosette,
    fracture,
    monitors,
    wire,
    plate,
    label,
    box,
    pick,
    fans,
    mix,
    neon,
    cup,
    rail,
    person,
    arcade,
    pennant,
    candles,
    ivy,
    paddle,
    clubLayout,
    pool,
    surface,
    livePlay,
    PI,
    illuminate,
    rnd,
    D,
    tableClock,
    gesture,
    contacts,
    footprint,
  };
}
