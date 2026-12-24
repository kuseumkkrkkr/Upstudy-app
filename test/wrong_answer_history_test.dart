import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:s11/features/wrong_answer/wrong_answer_list_page.dart';
import 'package:s11/sessions/review_course/business/review_replay.dart';
import 'package:s11/shared/services/api/api_client.dart';
import 'package:shared_preferences/shared_preferences.dart';

http.Response _json(Object data, [int status = 200]) => http.Response.bytes(
  utf8.encode(jsonEncode(data)),
  status,
  headers: {'content-type': 'application/json; charset=utf-8'},
);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  late final api = ApiClient.instance;
  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    await api.setToken('mock-review-history');
  });
  tearDown(() async {
    api.setHttpClientForTest(http.Client());
    await api.clearToken();
  });
  for (final width in [320.0, 820.0, 1280.0]) {
    testWidgets('오답 노트 $width · 실패, 재시도, 빈 상태, 갱신, 정렬, 기간', (tester) async {
      tester.view.physicalSize = Size(width, 1000);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      int calls = 0;
      final now = DateTime.now();
      Map<String, dynamic> solve(int index, int days, bool correct) => {
        'quest_id': 'lab-v1-unit1-$index',
        'created_at': DateUtils.addDaysToDate(
          now,
          -days,
        ).toUtc().toIso8601String(),
        'data': {
          'is_correct': correct,
          'quest_title': '문항 $index',
          'tags': ['기하'],
        },
      };
      api.setHttpClientForTest(
        MockClient((request) async {
          if (request.url.path != '/history/solve') return _json({}, 404);
          calls++;
          if (calls == 1) return _json({}, 503);
          return _json({
            'items': [
              if (calls > 2) ...[
                solve(1, 0, false),
                solve(1, 0, false),
                solve(2, 1, false),
                solve(3, 1, true),
                solve(3, 2, false),
              ],
            ],
          });
        }),
      );
      await tester.pumpWidget(
        MaterialApp(
          home: const WrongAnswerListPage(),
          routes: {'/courses': (_) => const Scaffold(body: Text('코스 목록'))},
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('다시 시도'));
      await tester.pumpAndSettle();
      expect(find.text('이 기간에 풀이 기록이 없어요'), findsOneWidget);
      expect(find.textContaining('0문제'), findsNothing);
      expect(find.textContaining('풀기'), findsNothing);
      await tester.tap(find.text('코스 보기'));
      await tester.pumpAndSettle();
      expect(find.text('코스 목록'), findsOneWidget);
      Navigator.of(tester.element(find.text('코스 목록'))).pop();
      await tester.pumpAndSettle();
      expect(find.text('2문제 이어 풀기'), findsOneWidget);
      await tester.tap(find.byTooltip('새로고침'));
      await tester.pumpAndSettle();
      expect(find.text('2문제 이어 풀기'), findsOneWidget);
      expect(find.textContaining('복습 완료'), findsOneWidget);
      expect(find.text('문항 1'), findsOneWidget);
      await tester.tap(find.text('최신순'));
      await tester.pumpAndSettle();
      expect(
        tester.getTopLeft(find.text('문항 1')).dy,
        greaterThan(tester.getTopLeft(find.text('문항 2')).dy),
      );
      await tester.tap(find.byTooltip('기록 필터'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('반복 오답'));
      await tester.pumpAndSettle();
      expect(find.text('문항 1'), findsOneWidget);
      expect(find.text('문항 2'), findsNothing);
      await tester.tap(find.byTooltip('복습 기간'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('오늘'));
      await tester.pumpAndSettle();
      expect(find.text('문항 1'), findsOneWidget);
      expect(find.text('문항 2'), findsNothing);
      expect(find.text('다시 풀기'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  }

  test('D1 복습은 같은 단계에 회차를 공유하며 선택한 문제만 서버 채점으로 보낸다', () async {
    final loads = <String>[];
    Map? grade;
    api.setHttpClientForTest(
      MockClient((request) async {
        final data = jsonDecode(request.body);
        if (request.url.path.endsWith('/load')) {
          final module = data['module_id'] as String;
          loads.add(module);
          return _json({
            'success': true,
            'data': {
              'runtime_attempt': {'attempt_id': 'session-$module'},
              'quests': [
                for (final i in (module == 'step1' ? [1, 2, 3] : [4, 5, 6]))
                  {
                    'header': {'quest_id': 'lab-v1-unit1-$i'},
                  },
              ],
            },
          });
        }
        grade = data;
        return _json({
          'success': true,
          'data': {'raw_correct': true},
        });
      }),
    );
    final config = await loadReviewReplay([
      for (final i in [2, 1, 5])
        SolveHistoryItem(questId: 'lab-v1-unit1-$i', createdAt: ''),
    ], hosted: true);
    expect(loads, ['step1', 'step2']);
    expect(config.quests.map((q) => q['header']['quest_id']), [
      'lab-v1-unit1-2',
      'lab-v1-unit1-1',
      'lab-v1-unit1-5',
    ]);
    await config.gradeObjective!(questId: 'lab-v1-unit1-5', selectedIndex: 3);
    expect(grade, {
      'course_id': 'lab-v1-unit1',
      'module_id': 'step2',
      'attempt_id': 'session-step2',
      'quest_id': 'lab-v1-unit1-5',
      'selected_index': 3,
    });
  });
}
