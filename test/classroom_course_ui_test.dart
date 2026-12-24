import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:s11/shared/data/models/course.dart';
import 'package:s11/sessions/course/session/course_learning_page.dart';
import 'package:s11/sessions/course/ui/course_catalog_page.dart';

const _enrolled = Course(
  id: 'lab-v1-test',
  title: '수학 실험실 · 방정식과 부등식의 해석',
  description: '대수 연습',
  level: '기본',
  duration: '20분',
  progress: .5,
  status: 'in_progress',
  focusTags: ['다항식'],
  units: [
    CourseUnit(
      title: '계수 비교',
      type: 'problem_solve',
      detail: {
        'pass_rate': 75,
        'problem_ids': ['a', 'b', 'c', 'd'],
      },
      status: CourseUnitStatus.active,
      missions: [
        CourseUnitMission(title: '계수 비교 문제', detail: {'type': 'problem_solve'}),
      ],
    ),
    CourseUnit(
      title: '종합 문제',
      type: 'problem_solve',
      detail: {},
      status: CourseUnitStatus.locked,
      missions: [
        CourseUnitMission(title: '종합 평가', detail: {'type': 'problem_solve'}),
      ],
    ),
  ],
);

void main() {
  for (final width in [320.0, 390.0, 820.0, 1280.0]) {
    testWidgets('D1 코스 목록 · 화면에 표시되는 필터, 검색, 진도 $width', (tester) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = Size(width, 844);
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      await tester.pumpWidget(
        MaterialApp(
          home: CourseCatalogPage(
            courseFeedLoader: ({required keyword, recommend}) async => [
              _enrolled,
              const Course(
                id: 'completed',
                title: '도형',
                description: '기하',
                level: '기본',
                duration: '10분',
                status: 'completed',
                progress: 1.0,
              ),
            ],
          ),
        ),
      );
      await tester.pumpAndSettle();
      for (final label in ['전체', '수강 중', '완료 코스', '배정됨', '추천']) {
        final finder = find.widgetWithText(TextButton, label);
        expect(finder.hitTestable(), findsOneWidget);
        final bounds = tester.getRect(finder);
        expect(bounds.left, greaterThanOrEqualTo(0));
        expect(bounds.right, lessThanOrEqualTo(width));
      }
      await tester.tap(find.text('배정됨'));
      await tester.pumpAndSettle();
      expect(find.text('조건에 맞는 코스가 없어요.'), findsOneWidget);
      await tester.tap(find.text('전체 코스 보기'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('수강 중'));
      await tester.pumpAndSettle();
      expect(find.text('50%'), findsOneWidget);
      await tester.enterText(find.byType(TextField), '기하');
      await tester.pumpAndSettle();
      expect(find.text('조건에 맞는 코스가 없어요.'), findsOneWidget);
      await tester.tap(find.byTooltip('검색 지우기'));
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip('태그로 찾기'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('다항식'));
      await tester.pumpAndSettle();
      expect(find.text('수강 중 · 1개'), findsOneWidget);
      await tester.tap(find.text('진도 보기'));
      await tester.pumpAndSettle();
      expect(find.text('수강 중 1개 · 평균 진도 50%'), findsOneWidget);
      expect(tester.takeException(), isNull);
    }, skip: !const bool.fromEnvironment('AIFLOW_D1_CLASSROOM'));

    testWidgets('코스 진행 · 서버 기준과 학습 순서 $width', (tester) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = Size(width, 844);
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      await tester.pumpWidget(
        MaterialApp(
          home: CourseLearningPage(
            course: _enrolled,
            courseLoader: (_) async => _enrolled,
          ),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('완료 조건 확인'));
      await tester.pumpAndSettle();
      expect(find.textContaining('정답률 75%'), findsOneWidget);
      expect(find.textContaining('8분 이상'), findsNothing);
      await tester.tap(find.text('확인'));
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.text('종합 문제'));
      await tester.tap(find.text('종합 문제'));
      await tester.pumpAndSettle();
      expect(find.text('잠김'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  }
}
