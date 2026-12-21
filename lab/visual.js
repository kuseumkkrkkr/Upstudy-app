const blue = '#285ce5',
  mint = '#009779',
  orange = '#e17927',
  ink = '#415573';
const settings = {
  quad: [
    ['축 h', -4, 4, 3],
    ['높이 k', 0, 4, 1],
  ],
  series: [
    ['공비 r', 1, 3, 2],
    ['항 수 n', 2, 6, 4],
  ],
  log: [
    ['경계 a', -2, 3, 1],
    ['높이 b', 0, 3, 2],
  ],
  integral: [['접히는 점 a', 0, 8, 3]],
  dice: [['두 눈의 합', 2, 12, 7]],
  distance: [
    ['점 B의 x', -4, 6, 4],
    ['점 B의 y', -3, 5, 5],
  ],
};
const line = (x, y, u, v, c = ink, w = 1, d = '') =>
  `<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${c}" stroke-width="${w}" stroke-dasharray="${d}"/>`;
const rect = (x, y, w, h, c, r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
const label = (x, y, s, c = ink, a = 'middle') =>
  `<text x="${x}" y="${y}" fill="${c}" text-anchor="${a}" font-weight="600">${s}</text>`;
const dot = (x, y, c) =>
  `<circle cx="${x}" cy="${y}" r="7" fill="${c}" stroke="white" stroke-width="3"/>`;
const path = (points, c, fill = 'none') =>
  `<polyline points="${points.join(' ')}" stroke="${c}" fill="${fill}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>`;
const minus = (x) => (x === 0 ? '' : x < 0 ? ' + ' + -x : ' − ' + x);
function visual(id, [a, b]) {
  let svg = '',
    formula,
    headline,
    why,
    calc,
    keys = [];
  const grid = (lo, hi, bottom, top, same = false) => {
    const sx = same ? Math.min(510 / (hi - lo), 230 / (top - bottom)) : 510 / (hi - lo),
      sy = same ? sx : 230 / (top - bottom);
    const X = (x) => 300 + (x - (hi + lo) / 2) * sx,
      Y = (y) => 265 - (y - bottom) * sy;
    for (let x = lo; x <= hi; x++) {
      svg += line(X(x), 35, X(x), 265, x === 0 ? '#a9b6cd' : '#dfe6f2', x === 0 ? 1.7 : 1);
      if ((hi - lo < 13 || x % 2 === 0) && !(id === 'distance' && x % 2))
        svg += label(X(x), 288, x);
    }
    for (let y = bottom; y <= top; y++) {
      svg += line(X(lo), Y(y), X(hi), Y(y), y === 0 ? '#a9b6cd' : '#dfe6f2', y === 0 ? 1.7 : 1);
      if (top - bottom < 10 || y % 2 === 0) svg += label(X(lo) - 12, Y(y) + 5, y, ink, 'end');
    }
    return [X, Y];
  };
  switch (id) {
    case 'quad': {
      const [X, Y] = grid(-5, 5, 0, 12),
        v = Math.max(-2, Math.min(2, a)),
        m = (v - a) ** 2 + b;
      const f = (x) => (x - a) ** 2 + b,
        curve = (l, r) =>
          Array.from({ length: 181 }, (_, i) => {
            const x = l + ((r - l) * i) / 180;
            return X(x) + ',' + Y(f(x));
          });
      const span = Math.sqrt(12 - b),
        l = Math.max(-5, a - span),
        r = Math.min(5, a + span);
      svg +=
        rect(X(-2), 35, 204, 230, '#285ce511') +
        line(X(-2), 35, X(-2), 265, blue, 1.5, '4 5') +
        line(X(2), 35, X(2), 265, blue, 1.5, '4 5');
      svg +=
        path(curve(l, r), '#a7bde8') +
        path(curve(Math.max(l, -2), Math.min(r, 2)), blue) +
        line(X(a), 35, X(a), 265, orange, 2, '5 4') +
        label(X(a), 23, '축 ' + a, orange);
      if (v !== a) svg += dot(X(a), Y(b), orange);
      svg +=
        dot(X(v), Y(m), mint) +
        label(
          X(v) + (a >= 0 ? -18 : 18),
          Y(m) - 16,
          '(' + v + ', ' + m + ')',
          mint,
          a >= 0 ? 'end' : 'start',
        );
      formula = `y = (x${minus(a)})² + ${b}`;
      keys = [
        [blue, '구간 [−2, 2]'],
        [orange, '대칭축'],
        [mint, '최솟값을 주는 점'],
      ];
      headline = '최솟값은 ' + m;
      why =
        v === a
          ? '꼭짓점이 구간 안에 있어요. 제곱항이 0이 될 수 있으니 높이 k가 곧 최솟값이에요.'
          : `축이 구간 ${a < 0 ? '왼쪽' : '오른쪽'}에 있어요. 축에서 가장 가까운 끝점 x = ${v}을 고르세요.`;
      calc = `(${v}${minus(a)})² + ${b} = ${m}`;
      break;
    }
    case 'series': {
      const vals = Array.from({ length: b }, (_, i) => a ** i),
        sum = vals.reduce((x, y) => x + y, 0),
        s = 500 / b;
      svg += line(50, 253, 550, 253);
      vals.forEach((v, i) => {
        const h = (190 * v) / vals[b - 1],
          x = 50 + s * (i + 0.5);
        svg +=
          rect(x - s * 0.28, 253 - h, s * 0.56, h, i === b - 1 ? mint : blue, Math.min(6, h / 2)) +
          label(x, 242 - h, v) +
          label(x, 280, i + 1 + '항');
      });
      formula = `첫째항 1 · 공비 ${a}`;
      headline = `첫 ${b}개 항의 합은 ${sum}`;
      why =
        a === 1
          ? '공비가 1이면 매번 같은 수예요. 합 공식의 분모가 0이 되므로 항 수를 그대로 곱해요.'
          : `마지막 항은 ${vals[b - 1]}이에요. 모든 막대의 값을 더한 합과 비교하세요. 합에 공비를 곱하고 원래 합을 빼면 중간 항이 사라져요.`;
      calc = vals.join(' + ') + ' = ' + sum;
      keys = [
        [blue, '앞선 항'],
        [mint, '마지막 항'],
      ];
      break;
    }
    case 'log': {
      const [X, Y] = grid(-3, 12, -3, 4),
        x = a + 2 ** b;
      svg +=
        rect(X(-3), 35, X(a) - X(-3), 230, '#ee92341c') +
        line(X(a), 35, X(a), 265, orange, 2, '5 4') +
        label(X(a), 23, 'x = ' + a, orange);
      const points = [];
      for (let i = 0; i <= 240; i++) {
        const y = -3 + ((Math.log2(12 - a) + 3) * i) / 240;
        points.push(X(a + 2 ** y) + ',' + Y(y));
      }
      svg +=
        path(points, blue) +
        line(45, Y(b), 555, Y(b), mint, 2, '6 4') +
        dot(X(x), Y(b), mint) +
        label(X(x), Y(b) - 15, '(' + x + ', ' + b + ')', mint);
      formula = `log₂(x${minus(a)}) = ${b}`;
      headline = `해는 x = ${x}`;
      why = `주황색 경계보다 오른쪽인 x > ${a}에서만 로그를 계산할 수 있어요. 초록 선과 만나는 점에서 진수는 ${2 ** b}이에요.`;
      calc = `x = ${a} + ${2 ** b} = ${x}`;
      keys = [
        [orange, '정의되지 않는 영역'],
        [blue, '로그함수'],
        [mint, '해'],
      ];
      break;
    }
    case 'integral': {
      const [X, Y] = grid(0, 8, 0, 8),
        l = (a * a) / 2,
        r = (8 - a) ** 2 / 2;
      svg +=
        path([X(0) + ',265', X(0) + ',' + Y(a), X(a) + ',265'], blue, '#285ce532') +
        path([X(a) + ',265', X(8) + ',' + Y(8 - a), X(8) + ',265'], mint, '#00977930') +
        dot(X(a), 265, orange);
      if (a >= 2) svg += label(X(a * 0.24), Y(a * 0.25), l, blue);
      if (a <= 6) svg += label(X(8 - (8 - a) * 0.24), Y((8 - a) * 0.25), r, mint);
      formula = `y = |x${minus(a)}| · 0 ≤ x ≤ 8`;
      headline = `정적분은 ${l + r}`;
      why =
        a === 4
          ? '접히는 점이 정확히 가운데예요. 두 삼각형의 넓이가 같고 전체 넓이가 가장 작아요.'
          : '접히는 점을 기준으로 왼쪽과 오른쪽을 나눠서 더하세요. 한쪽이 넓어질 때 다른 쪽이 얼마나 줄어드는지도 살펴보세요.';
      calc = `${a}²/2 + ${8 - a}²/2 = ${l + r}`;
      keys = [
        [blue, '왼쪽 ' + l],
        [mint, '오른쪽 ' + r],
      ];
      break;
    }
    case 'dice': {
      let count = 0;
      for (let i = 1; i <= 6; i++) {
        svg += label(165 + i * 40, 27, i, blue) + label(161, 18 + i * 40, i, mint);
        for (let j = 1; j <= 6; j++) {
          const on = i + j === a;
          count += Number(on);
          svg +=
            rect(148 + i * 40, -4 + j * 40, 35, 35, on ? blue : '#e4ebfa', 8) +
            label(165 + i * 40, 19 + j * 40, i + j, on ? 'white' : ink);
        }
      }
      formula = `두 눈의 합 = ${a}`;
      headline = `확률은 ${count}/36`;
      why = `공정한 두 주사위를 독립적으로 던지면 각 칸의 확률은 같아요. 합이 ${a}인 칸은 ${count}개예요. 7에서 멀어지면 가능한 짝이 줄어들어요.`;
      calc = `${count} ÷ 36 ≈ ${((100 * count) / 36).toFixed(1)}%`;
      keys = [
        [blue, '가로 · 첫 눈'],
        [mint, '세로 · 둘째 눈'],
      ];
      break;
    }
    case 'distance': {
      const [X, Y] = grid(-5, 7, -4, 6, true),
        dx = Math.abs(a - 1),
        dy = Math.abs(b - 1),
        s = dx * dx + dy * dy;
      svg +=
        line(X(1), Y(1), X(a), Y(1), orange, 3, '6 3') +
        line(X(a), Y(1), X(a), Y(b), mint, 3, '6 3') +
        line(X(1), Y(1), X(a), Y(b), blue, 4) +
        dot(X(1), Y(1), ink) +
        dot(X(a), Y(b), blue) +
        label(X(1) - 15, Y(1) + 18, 'A') +
        label(X(a) + 14, Y(b) - 8, 'B', blue, 'start');
      formula = `A(1, 1) · B(${a}, ${b})`;
      headline =
        '거리 ' +
        (Number.isInteger(Math.sqrt(s)) ? Math.sqrt(s) : '√' + s + ' ≈ ' + Math.sqrt(s).toFixed(2));
      why =
        s === 0
          ? '두 점이 겹쳐 거리가 0이 됐어요.'
          : `가로 거리는 ${dx}, 세로 거리는 ${dy}예요. 좌표 차를 제곱해 더한 뒤 제곱근을 취하면 직선거리가 돼요.`;
      calc = `AB² = ${dx}² + ${dy}² = ${s}`;
      keys = [
        [orange, '가로'],
        [mint, '세로'],
        [blue, '직선거리'],
      ];
      break;
    }
  }
  return { svg, formula, headline, why, calc, keys };
}

for (const t of topics.filter((t) => t.rows)) settings[t.key] = [['입력 n', 2, 9, 4]];
function experiment(t, n) {
  const row = t.rows[part],
    values = row.values;
  const value = values[n - 2],
    max = Math.max(...values);
  const ref = n === 2 ? 3 : n - 1,
    delta = value - values[ref - 2];
  let svg = line(28, 254, 574, 254, '#cdd8eb');
  for (const [i, v] of values.entries()) {
    const x = 68 + i * 66,
      h = (192 * v) / max,
      color = n === i + 2 ? blue : ref === i + 2 ? mint : '#b8cbed';
    svg += rect(x - 20, 254 - h, 40, h, color, 6) + label(x, 283, i + 2);
    if (n === i + 2 || ref === i + 2) svg += label(x, 238 - h, v, color);
  }
  const model = concrete(row, n);
  return {
    formula: row.prompt,
    headline: 'n = ' + n + '일 때 ' + value,
    calc: 'n = ' + ref + '일 때보다 ' + Math.abs(delta) + (delta > 0 ? ' 증가' : ' 감소'),
    why: row.hint,
    svg: model?.svg || svg,
    keys: model?.keys || [
      [blue, '선택한 입력'],
      [mint, '비교할 입력'],
      ['#b8cbed', '다른 입력의 결과'],
    ],
  };
}

// Use a geometric model where the slider is a length, count or area.
function concrete(row, n) {
  const id = Number(row.key.slice(1)),
    result = row.values[n - 2];
  let svg = '',
    keys = [];
  if ([47, 48, 49, 182].includes(id)) {
    const [a, b, c] =
      id === 48 ? [Math.sqrt(3), 1, 2] : id === 49 ? [1, 1, Math.sqrt(2)] : [4, 3, 5];
    const scale = (22 * n) / Math.min(3, b),
      x = 130,
      y = 253,
      w = a * scale,
      h = b * scale;
    svg =
      path(
        [
          [x, y],
          [x + w, y],
          [x + w, y - h],
          [x, y],
        ],
        blue,
        '#e4edff',
      ) +
      path(
        [
          [x + w - 13, y],
          [x + w - 13, y - 13],
          [x + w, y - 13],
        ],
        mint,
      ) +
      label(x + w / 2, y + 32, id === 48 ? n + '√3' : a * n) +
      label(x + w + 34, y - h / 2, b * n, mint) +
      label(x + w / 2 - 30, y - h / 2 - 24, id === 49 ? n + '√2' : c * n, blue);
    keys = [
      [blue, '빗변'],
      [mint, '높이'],
    ];
  } else if ([37, 223, 235].includes(id)) {
    const count = id === 235 ? n : n + 2;
    const pts = Array.from({ length: count }, (_, i) => [
      300 + 117 * Math.sin((2 * Math.PI * i) / count),
      154 - 117 * Math.cos((2 * Math.PI * i) / count),
    ]);
    for (let i = 0; i < count; i++) {
      if (id === 235) for (let j = 0; j < i; j++) svg += line(...pts[i], ...pts[j], blue, 2);
      else {
        svg += line(...pts[i], ...pts[(i + 1) % count], blue, 4);
        if (id === 37 && i > 1 && i < count - 1) svg += line(...pts[0], ...pts[i], mint, 2);
        if (id === 223) svg += line(300, 154, ...pts[i], mint, 2);
      }
    }
    svg += pts.map((p) => dot(...p, blue)).join('');
    keys = [
      [blue, '꼭짓점 ' + count + '개'],
      [mint, id === 37 ? '삼각형 ' + n + '개' : id === 223 ? '회전 대칭' : '변 ' + result + '개'],
    ];
  } else if ([54, 57, 141, 143, 144, 147, 213, 227, 234].includes(id)) {
    const total = [54, 57, 141, 147].includes(id) ? 20 : [213, 234].includes(id) ? 100 : 10;
    const count = (result * total) / 100;
    for (let i = 0; i < total; i++)
      svg += rect(
        54 + 50 * (i % 10),
        154 + (Math.floor(i / 10) - total / 20) * (total === 100 ? 26 : 50),
        41,
        total === 100 ? 20 : 41,
        i < count ? blue : '#d6e0f1',
        5,
      );
    keys = [
      [blue, '해당 ' + count + '칸'],
      ['#d6e0f1', '나머지 ' + (total - count) + '칸'],
    ];
  } else if ([56, 75, 204, 225, 231].includes(id)) {
    const cols = id === 75 ? n + 2 : n,
      rows = result / cols;
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++)
        svg += rect(
          300 + (i - cols / 2) * 46,
          154 + (j - rows / 2) * 46,
          39,
          39,
          i === cols - 1 ? mint : blue,
          7,
        );
    keys = [
      [blue, cols + '열 × ' + rows + '행'],
      [mint, '마지막 한 열'],
    ];
  } else if ([32, 68, 69, 122, 126].includes(id)) {
    const sx = (x) => 56 + 45 * x,
      sy = (y) => 265 - 2.6 * y;
    const f = (x) => (id === 32 ? (x - n) ** 2 + 1 : id === 69 ? (x - n) ** 2 : x * x);
    const pts = Array.from({ length: 101 }, (_, i) => [sx(i / 10), sy(f(i / 10))]);
    svg = line(40, 265, 555, 265) + line(56, 16, 56, 282) + path(pts, blue);
    if ([68, 122, 126].includes(id))
      svg += line(sx(n - 1), sy(n * n - 2 * n), sx(n + 1), sy(n * n + 2 * n), mint, 5);
    if (id === 69) svg += path(pts.slice(0, 11), mint) + dot(sx(1), sy(f(1)), mint);
    svg += dot(sx(n), sy(f(n)), blue) + label(sx(n), 293, n);
    keys = [
      [
        blue,
        [32, 69].includes(id)
          ? '포물선과 꼭짓점'
          : id === 126
            ? 'y = 3x² (세로축 1/3 축소)'
            : 'y = x²',
      ],
    ];
    if (id !== 32) keys.push([mint, id === 69 ? '허용 구간' : '접선']);
  } else return null;
  return { svg, keys };
}

for (const t of challengeSets) settings[t.key] = [];
