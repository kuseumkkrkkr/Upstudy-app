import 'dart:math';
import 'package:flutter_test/flutter_test.dart';
import 'package:s11_teacher/services/variation.dart';

void main() {
  test('일곱 유형마다 서로 다른 보기 다섯 개와 풀이의 정답이 일치한다', () {
    final rng = Random(41);
    for (int unit = 0; unit < variationTopics.length; unit++) {
      final titles = <String>{};
      for (int i = 0; i < 100; i++) {
        final q = makeVariation(unit, rng);
        titles.add(q['text']);
        final options = q['options'] as List<String>;
        expect(options.toSet().length, 5);
        expect(q['reason'], endsWith('정답은 ${options[q['answer']]}입니다.'));
      }
      expect(titles.length, greaterThan(4));
    }
  });
}
