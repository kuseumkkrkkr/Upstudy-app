import 'dart:math';

/// Integer arithmetic keeps both the key and the worked steps reproducible.
const variationTopics = [
  '일차방정식',
  '이차방정식',
  '등차수열',
  '지수와 로그',
  '미분과 극값',
  '정적분과 넓이',
  '경우의 수',
];

Map<String, dynamic> makeVariation(int unit, Random rng) {
  final a = 2 + rng.nextInt(8), b = 1 + rng.nextInt(8), n = 4 + rng.nextInt(6);
  final (text, value, reason) = switch (unit) {
    0 => (
      '${a}(x − $b) + $n = ${a * n + n}일 때 x의 값은?',
      n + b,
      '양변에서 ${n}을 빼고 ${a}로 나누면 x − $b = ${n}이다. 따라서 x = ${n + b}이다.',
    ),
    1 => (
      '이차방정식 x² − ${2 * a + b}x + ${a * (a + b)} = 0의 두 근을 α, β라 할 때 α² + β²의 값은?',
      a * a + (a + b) * (a + b),
      '근과 계수의 관계에 의해 α + β = ${2 * a + b}, αβ = ${a * (a + b)}이다. (α + β)² − 2αβ를 계산한다.',
    ),
    2 => (
      '등차수열의 제2항이 ${a + b}, 제5항이 ${a + 4 * b}일 때 첫째항부터 제${n}항까지의 합은?',
      n * (2 * a + (n - 1) * b) ~/ 2,
      '공차는 (${a + 4 * b} − ${a + b}) ÷ 3 = ${b}이고 첫째항은 ${a}이다. 첫 항과 끝 항의 합에 $n/2를 곱한다.',
    ),
    3 => (
      'log₂(x − $a) + log₂(x + ${(1 << n) - 1 - a}) = ${n}을 만족하는 실수 x의 값은?',
      a + 1,
      '정의역은 x > ${a}이다. (x − $a)(x + ${(1 << n) - 1 - a}) = ${1 << n}의 좌변은 이 구간에서 증가한다. x = ${a + 1}을 대입하면 성립한다.',
    ),
    4 => (
      '함수 f(x) = x³ − ${3 * a}x² + $b의 극댓값과 극솟값의 차는?',
      4 * a * a * a,
      '도함수 3x(x − ${2 * a})의 부호는 +, −, + 순서로 변한다. f(0) − f(${2 * a})를 계산한다.',
    ),
    5 => (
      '두 곡선 y = 6x² + $b, y = ${6 * a}x + $b로 둘러싸인 영역의 넓이는?',
      a * a * a,
      '두 교점의 x좌표는 0, ${a}이다. 위쪽 직선에서 아래쪽 포물선을 뺀 6x($a − x)를 0부터 $a까지 적분한다.',
    ),
    6 => (
      '서로 다른 ${n}명의 학생 중 세 명을 뽑는다. 지정된 두 학생 중 정확히 한 명만 뽑히는 경우의 수는?',
      (n - 2) * (n - 3),
      '지정된 두 명 중 한 명을 고르는 2가지에 나머지 ${n - 2}명 중 2명을 고르는 조합의 수를 곱한다.',
    ),
    _ => throw RangeError.index(unit, variationTopics),
  };
  final answers = <int>{value};
  while (answers.length < 5) {
    final candidate = value + rng.nextInt(13) - 6;
    if (candidate > 0) answers.add(candidate);
  }
  final options = answers.toList()..shuffle(rng);
  return {
    'text': text,
    'options': options.map((e) => e.toString()).toList(),
    'answer': options.indexOf(value),
    'reason': '$reason  정답은 ${value}입니다.',
    'variation': true,
  };
}
