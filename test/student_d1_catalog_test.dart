import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:s11/sessions/course/ui/course_catalog_page.dart';
import 'package:s11/shared/data/models/course.dart';
import 'package:s11/shared/services/api/course_service.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  test(
    'D1 course state and public subject metadata use the same two units',
    () {
      final course = CourseService.courseFromJsonForTest({
        'id': 'c1',
        'tags': ['공통수학1'],
        'focus_tags': [],
        'modules': [
          {'id': 'first', 'type': 'problem_solve'},
          {'id': 'second', 'type': 'problem_solve'},
        ],
        'status': 'in_progress',
        'overall_progress': 0.5,
        'student_state': {
          'completed_modules': ['first'],
        },
      });
      expect(course.focusTags, ['공통수학1']);
      expect(course.progress, .5);
      expect(course.units.map((e) => e.status), [
        CourseUnitStatus.completed,
        CourseUnitStatus.active,
      ]);
    },
  );

  testWidgets('전체 코스에서 뒤쪽 단원과 과목 검색, 완료 필터를 적용한다', (tester) async {
    SharedPreferences.setMockInitialValues({});
    tester.view.physicalSize = const Size(320, 760);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    var loads = 0;
    await tester.pumpWidget(
      MaterialApp(
        home: CourseCatalogPage(
          courseFeedLoader:
              ({required String keyword, double? recommend}) async {
                loads++;
                return List.generate(
                  109,
                  (i) => Course(
                    id: 'unit-$i',
                    title: i == 108 ? '정적분 심화' : '단원 $i',
                    description: '',
                    level: '기본',
                    duration: '16분',
                    focusTags: [if (i == 108) '미적분'],
                    status: i == 108 ? 'completed' : null,
                  ),
                );
              },
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('전체 · 109개'), findsOneWidget);
    await tester.enterText(find.byType(TextField), '미적분');
    await tester.pumpAndSettle();
    expect(find.text('정적분 심화'), findsOneWidget);
    await tester.tap(find.byTooltip('검색 지우기'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('완료 코스'));
    await tester.pumpAndSettle();
    expect(find.text('완료 코스 · 1개'), findsOneWidget);
    expect(find.text('정적분 심화'), findsOneWidget);
    expect(loads, 1);
    expect(tester.takeException(), isNull);
  }, skip: !const bool.fromEnvironment('AIFLOW_D1_CLASSROOM'));
}
