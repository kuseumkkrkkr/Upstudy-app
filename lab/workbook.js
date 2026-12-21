// Each exercise names the skill to revisit. Keep the assessment form separate.
function manuscript(key, n) {
  if (skills[key].hard) return skills[key].hard;
  if (skills[key].unit) return unitTasks(key, n);
  const items = [];
  const add = (skill, text, value, why) => items.push({ skill, text, value, why });
  const f = (id, m = n) => {
    const q = skills[id].ask(m);
    add(id, q.text, q.value, q.why);
  };
  switch (key) {
    case 'quad':
      f('eval');
      f('vertex', n + 1);
      add(
        'quad',
        `−1 ≤ x ≤ ${n + 1}에서 (x − ${n})² + 4의 최솟값은?`,
        4,
        `꼭짓점의 x좌표 ${n}이 구간에 있어 제곱항이 0이 돼요. 따라서 최솟값은 4예요.`,
      );
      f('quad', n);
      add(
        'quad',
        `${n} ≤ x ≤ ${n + 3}에서 (x + 1)² − 2의 최솟값은?`,
        (n + 1) ** 2 - 2,
        `축 −1은 구간 왼쪽에 있어요. 왼쪽 끝 ${n}을 대입하면 ${n + 1}² − 2 = ${(n + 1) ** 2 - 2}예요.`,
      );
      add(
        'abs',
        `0 ≤ x ≤ ${n + 2}에서 (x − 1)²의 최댓값은?`,
        (n + 1) ** 2,
        `축 1에서 더 먼 오른쪽 끝을 골라요. 거리가 ${n + 1}이므로 최댓값은 ${(n + 1) ** 2}예요.`,
      );
      break;
    case 'series':
      f('ratio');
      f('term');
      add(
        'term',
        `첫째항 2, 공비 ${n}인 등비수열의 제3항은?`,
        2 * n * n,
        `공비를 두 번 곱해 2 × ${n}² = ${2 * n * n}이 돼요.`,
      );
      f('series', n + 1);
      add(
        'series',
        `첫째항 ${n}, 공비 1인 등비수열의 첫 8개 항의 합은?`,
        8 * n,
        `모든 항이 ${n}이므로 8 × ${n} = ${8 * n}이에요.`,
      );
      add(
        'series',
        `첫째 날 ${n}쪽을 읽고 매일 전날의 3배를 읽어요. 4일간 읽은 총 쪽수는?`,
        40 * n,
        `${n} × (1 + 3 + 9 + 27) = ${40 * n}. 마지막 날의 양도 더해야 해요.`,
      );
      break;
    case 'log':
      f('domain');
      f('inverse');
      add(
        'inverse',
        `log₃ x = ${n}일 때 x는?`,
        3 ** n,
        `x = 3의 ${n}제곱 = ${3 ** n}이고 양수예요.`,
      );
      f('log');
      add(
        'log',
        `log₂(2x − ${2 * n}) = 2일 때 x는?`,
        n + 2,
        `2x − ${2 * n} = 4이므로 x = ${n + 2}. 진수가 4라서 조건을 충족해요.`,
      );
      add(
        'domain',
        `log₂(x − ${n}) + log₂(${n + 6} − x)가 정의되는 정수 x의 개수는?`,
        5,
        `${n} < x < ${n + 6}. 양 끝을 제외하면 ${n + 1}부터 ${n + 5}까지 5개예요.`,
      );
      break;
    case 'integral':
      f('split');
      f('triangle');
      f('area');
      f('integral');
      add(
        'integral',
        `0부터 ${2 * n + 2}까지 |x − 2|의 정적분은?`,
        2 + 2 * n * n,
        `2에서 나누면 밑변은 2와 ${2 * n}이에요. (2² + ${2 * n}²) ÷ 2 = ${2 + 2 * n * n}이에요.`,
      );
      add(
        'integral',
        `0부터 ${2 * n}까지 |2x − ${2 * n}|의 정적분은?`,
        2 * n * n,
        `2|x − ${n}|로 바꿔요. 대칭인 두 삼각형의 넓이 합은 2 × ${n}² = ${2 * n * n}이에요.`,
      );
      break;
    case 'dice':
      f('count');
      f('fraction');
      f('dice');
      add(
        'count',
        `빨강과 파랑 두 주사위에서 첫 눈이 ${n}이고 합이 7인 순서쌍은 몇 개인가요?`,
        1,
        `두 번째 눈은 ${7 - n} 하나로 정해져요.`,
      );
      add(
        'dice',
        `두 주사위의 합이 ${13 - n}일 확률이 k/36일 때 k는?`,
        n + 0,
        `각 눈을 7에서 빼면 합이 ${n + 1}인 경우와 일대일로 대응해요. 따라서 ${n}쌍이에요.`,
      );
      add(
        'dice',
        `두 주사위의 합이 ${n + 1} 이하일 확률이 k/36일 때 k는?`,
        (n * (n + 1)) / 2,
        `합 2부터 ${n + 1}까지 경우의 수를 더하면 1부터 ${n}까지의 합 ${(n * (n + 1)) / 2}이에요.`,
      );
      break;
    case 'distance':
      f('coord');
      f('pyth');
      add(
        'coord',
        `(−3, −${n})과 (−3, 4) 사이의 거리는?`,
        n + 4,
        `세로선 위의 두 점이므로 |4 − (−${n})| = ${n + 4}예요.`,
      );
      f('distance');
      add(
        'pyth',
        `(−${n}, 2)와 (2, 6) 사이 거리의 제곱은?`,
        (n + 2) ** 2 + 16,
        `가로 ${n + 2}, 세로 4이므로 ${n + 2}² + 4² = ${(n + 2) ** 2 + 16}이에요.`,
      );
      add(
        'distance',
        `원점과 (${3 * n}, y)의 거리가 ${5 * n}이고 y > 0일 때 y는?`,
        4 * n,
        `y² = ${5 * n}² − ${3 * n}² = ${16 * n * n}. 양의 제곱근 ${4 * n}을 골라요.`,
      );
      break;
  }
  return items;
}
