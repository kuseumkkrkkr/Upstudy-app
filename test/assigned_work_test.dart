import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:s11/sessions/course/session/course_textbook_annotation_canvas.dart';
import 'package:s11/sessions/student_dashboard/session/assigned_work.dart';

void main() {
  testWidgets('학생 과제는 선택 시 열고 저장한 답 이후부터 이어 푼 뒤 제출한다', (tester) async {
    tester.view.physicalSize = const Size(320, 700);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final calls = <String>[];
    bool submitted = false;
    Future<Map<String, dynamic>> request(
      String path, [
      Map<String, dynamic>? body,
    ]) async {
      calls.add(path);
      if (path == '/assignments') {
        return {
          'items': [
            {
              'course_id': 'c',
              'title': '선생님의 과제',
              'started_at': 'y',
              'total': 2,
              if (submitted) ...{'submitted_at': 'done', 'correct': 1},
            },
          ],
        };
      }
      expect(body!['course_id'], 'c');
      expect(body['module_id'], 'exam');
      if (path.endsWith('/load')) {
        return {
          'quests': [
            for (var i = 0; i < 2; i++)
              {
                'header': {'quest_id': 'q$i'},
                'data': {
                  'quest_title': '1+1=?',
                  'quest_options': ['1', '2', '3', '4', '5'],
                },
              },
          ],
          'runtime_attempt': {'attempt_id': 'a'},
          'answers': [
            {'quest_id': 'q0', 'selected_index': 0},
          ],
        };
      }
      if (path.endsWith('/grade')) {
        expect(body['quest_id'], 'q1');
        expect(body['attempt_id'], 'a');
        expect(body['selected_index'], 1);
      }
      if (path.endsWith('/submit')) submitted = true;
      return {};
    }

    await tester.pumpWidget(MaterialApp(home: AssignedWork(request: request)));
    await tester.pumpAndSettle();
    expect(calls, ['/assignments']);
    await tester.tap(find.text('선생님의 과제'));
    await tester.pumpAndSettle();
    expect(find.text('문제 2').hitTestable(), findsOneWidget);
    expect(find.text('과제 제출'), findsNothing);
    final paper = find.byKey(
      const ValueKey('course-textbook-annotation-canvas'),
    );
    expect(paper, findsOneWidget);
    // Canvas.drawColor would cover earlier siblings, including the question.
    final pad = tester.widget<CourseTextbookAnnotationCanvas>(
      find.byType(CourseTextbookAnnotationCanvas),
    );
    final sheet = find.descendant(
      of: find.byWidget(pad.child),
      matching: find.byType(CustomPaint),
    );
    final background = tester.widget<CustomPaint>(sheet).painter!;
    final size = tester.getSize(paper);
    void paintSheet(Canvas canvas) => background.paint(canvas, size);
    expect(paintSheet, paintsExactlyCountTimes(#drawColor, 0));
    expect(
      paintSheet,
      paints..rect(rect: Offset.zero & size, color: Colors.white),
    );
    // Two short strokes must make an equals sign, even below touch slop.
    final center = tester.getCenter(paper);
    for (final offset in [0.0, 7.0]) {
      final finger = await tester.startGesture(center + Offset(0, offset));
      await finger.moveBy(const Offset(10, 0));
      await finger.up();
    }
    await tester.pump();
    final overlay = find.descendant(
      of: paper,
      matching: find.byType(CustomPaint),
    );
    void paintInk(Canvas canvas) =>
        tester.widget<CustomPaint>(overlay).painter!.paint(canvas, size);
    expect(paintInk, paintsExactlyCountTimes(#drawLine, 2));
    await tester.tap(find.byTooltip('실행 취소'));
    await tester.pump();
    expect(paintInk, paintsExactlyCountTimes(#drawLine, 1));
    await tester.dragFrom(tester.getCenter(paper), const Offset(40, 22));
    await tester.pump();
    expect(
      tester
          .widget<IconButton>(
            find.byWidgetPredicate(
              (w) => w is IconButton && w.tooltip == '실행 취소',
            ),
          )
          .onPressed,
      isNotNull,
    );
    await tester.tap(find.byTooltip('필기장 확대'));
    await tester.pumpAndSettle();
    expect(tester.getSize(paper).height, greaterThan(370));
    await tester.tap(find.byTooltip('문제와 함께 보기'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('필기 접기'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('필기 열기'));
    await tester.pumpAndSettle();
    expect(
      tester
          .widget<IconButton>(
            find.byWidgetPredicate(
              (w) => w is IconButton && w.tooltip == '실행 취소',
            ),
          )
          .onPressed,
      isNotNull,
    );
    await tester.tap(find.byTooltip('문제 선택'));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(OutlinedButton, '1'));
    await tester.pumpAndSettle();
    expect(find.text('문제 1').hitTestable(), findsOneWidget);
    await tester.tap(find.text('남은 문제 풀기 · 2번'));
    await tester.pumpAndSettle();
    await tester.tap(find.byIcon(Icons.radio_button_off).hitTestable().at(1));
    await tester.pumpAndSettle();
    await tester.tap(find.byIcon(Icons.radio_button_off).hitTestable().first);
    await tester.pumpAndSettle();
    expect(calls.where((p) => p.endsWith('/grade')).length, 1);
    await tester.tap(find.text('과제 제출'));
    await tester.pumpAndSettle();
    expect(find.textContaining('제출 완료 · 1 / 2'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
