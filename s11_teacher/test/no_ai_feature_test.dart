import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:s11_teacher/main.dart';
import 'package:s11_teacher/pages/exam_paper_builder_page.dart';
import 'package:s11_teacher/pages/exam_paper_editor_page.dart';
import 'package:s11_teacher/pages/problem_editor_page.dart';
import 'package:s11_teacher/shared/config/ai_features.dart';

void main() {
  testWidgets(
    'exam builder deep link preserves manual editor in no-AI builds',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(1280, 900));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      await tester.pumpWidget(const MaterialApp(home: SizedBox()));
      final app =
          const TeacherApp().build(tester.element(find.byType(MaterialApp)))
              as MaterialApp;
      await tester.pumpWidget(
        MaterialApp(
          theme: app.theme,
          home: Builder(builder: app.routes!['/exam-builder']!),
        ),
      );
      await tester.pump();
      expect(
        find.byType(
          aiflowAiEnabled ? ExamPaperBuilderPage : ExamPaperEditorPage,
        ),
        findsOneWidget,
      );
      if (!aiflowAiEnabled) {
        expect(find.text('AI 배치'), findsNothing);
        if (find.text('시험지 저장').evaluate().isEmpty) {
          await tester.tap(find.byTooltip('작업 더보기'));
          await tester.pump();
          await tester.pump(const Duration(milliseconds: 400));
        }
        expect(find.text('시험지 저장').hitTestable(), findsOneWidget);
      }
    },
  );

  testWidgets('problem studio keeps personal library without generation', (
    tester,
  ) async {
    await tester.binding.setSurfaceSize(const Size(1280, 900));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    await tester.pumpWidget(const MaterialApp(home: ProblemEditorPage()));
    await tester.pump();
    if (aiflowAiEnabled) {
      expect(find.text('문항 생성'), findsOneWidget);
    } else {
      expect(find.text('문항 생성'), findsNothing);
      expect(find.text('DB 검색'), findsOneWidget);
      expect(find.text('임시저장함'), findsOneWidget);
    }
    expect(tester.takeException(), isNull);
  });
}
