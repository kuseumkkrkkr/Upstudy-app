import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:s11/sessions/marketplace/ui/pages/learningmate_question_library_page.dart';

void main() {
  testWidgets('태그 선택과 페이지 이동은 요청 조건을 바꾸고 목록을 갱신한다', (tester) async {
    final calls = <String>[];
    await tester.pumpWidget(
      MaterialApp(
        home: LearningMateQuestionLibraryPage(
          loadTags: () async => [
            {'tag': '인수분해', 'count': 21},
          ],
          loadPage: (tag, offset) async {
            calls.add('$tag:$offset');
            return {
              'items': [
                {
                  'quest_id': 'q$offset',
                  'title': {
                    'blocks': [
                      {'type': 'text', 'content': '문제 $offset'},
                    ],
                  },
                  'tags': [tag],
                },
              ],
              'total': 21,
              'next_offset': offset == 0 ? 20 : null,
            };
          },
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('문제 0'), findsOneWidget);
    expect(calls, contains(':0'));

    await tester.tap(find.byType(DropdownButtonFormField<String>));
    await tester.pumpAndSettle();
    await tester.tap(find.text('인수분해 · 21문항').last);
    await tester.pumpAndSettle();
    expect(calls, contains('인수분해:0'));

    await tester.ensureVisible(find.text('다음'));
    await tester.tap(find.text('다음'));
    await tester.pumpAndSettle();
    expect(calls, contains('인수분해:20'));
    expect(find.text('문제 20'), findsOneWidget);
  });
}
