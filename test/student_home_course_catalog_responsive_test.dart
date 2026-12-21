import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:s11/app/router.dart';
import 'package:s11/shared/data/models/course.dart';
import 'package:s11/shared/ui/drawer/app_drawer.dart';
import 'package:s11/sessions/course/ui/course_catalog_page.dart';
import 'package:s11/sessions/student_dashboard/session/main_student_page.dart';

/// 필요한 값은 코스 상태가 다른 고정 목록이다.
/// 네트워크 없이 수강 중 직행과 완료 코스 미리보기의 반응형 카드 구조를 재현한다.
List<Course> _courses() {
  return const [
    Course(
      id: 'active',
      title: '일차함수 완성',
      description: '그래프와 기울기를 학습하는 진행 코스',
      level: '중2',
      duration: '3주',
      status: 'in_progress',
      progress: .42,
      lessons: 12,
      targetOvr: 22,
      focusTags: ['함수', '그래프'],
    ),
    Course(
      id: 'complete',
      title: '일차방정식 기초',
      description: '완료한 코스는 상세에서만 미리보기 합니다.',
      level: '중2',
      duration: '2주',
      status: 'completed',
      progress: 1,
      lessons: 8,
      focusTags: ['방정식'],
    ),
  ];
}

/// 필요한 값은 논리 화면 크기와 실제 학생 화면이다.
/// 390·780·1280 폭을 직접 주입해 공용 셸과 화면 내부 반응형 키·주요 문구를 함께 검증한다.
Future<void> _pumpAt(WidgetTester tester, Size size, Widget page) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  await tester.pumpWidget(MaterialApp(home: page));
  await tester.pump();
}

/// 필요한 변수는 현재 폭이 모바일 공용 셸인지 여부다.
/// 작동 원리는 780px 이하에서 바텀 탭 대신 햄버거·드로어를, 데스크톱에서는 중앙 탭 메뉴를 검증하는 것이다.
void _expectReferenceShell({required bool mobile}) {
  expect(find.byType(MobileStudentBottomAppBar), findsNothing);
  expect(find.byType(NavigationRail), findsNothing);
  expect(find.byKey(const ValueKey('student-mobile-menu')), findsOneWidget);
  expect(find.byTooltip('전체 메뉴'), findsOneWidget);
  expect(
    find.descendant(
      of: find.byKey(const ValueKey('student-brand-home')),
      matching: find.byIcon(Icons.menu_book_outlined),
    ),
    findsOneWidget,
  );
  expect(
    find.descendant(
      of: find.byKey(const ValueKey('student-brand-home')),
      matching: find.text('AIFlow'),
    ),
    findsOneWidget,
  );
  expect(find.byTooltip('검색'), findsOneWidget);
  expect(find.byTooltip('알림'), findsOneWidget);
  expect(
    find.byKey(const ValueKey('student-top-nav-코스')),
    mobile ? findsNothing : findsOneWidget,
  );
}

void main() {
  testWidgets('명명 /courses 라우트는 공용 셸을 가진 CourseCatalogPage를 연다', (
    tester,
  ) async {
    Widget? resolved;
    await tester.pumpWidget(
      MaterialApp(
        home: Builder(
          builder: (context) {
            resolved = appRoutes()[AppRoutes.courses]!(context);
            return const SizedBox();
          },
        ),
      ),
    );

    expect(resolved, isA<CourseCatalogPage>());
  });

  testWidgets('코스 카탈로그는 1280 PC와 390·780 모바일에서 모든 필터와 상태 카드를 유지한다', (
    tester,
  ) async {
    for (final width in [1280.0, 780.0, 390.0]) {
      await _pumpAt(
        tester,
        Size(width, 900),
        CourseCatalogPage(
          courseFeedLoader: ({required keyword, recommend}) async => _courses(),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('나의 코스'), findsWidgets);
      expect(find.text('일차함수 완성'), findsWidgets);
      expect(
        find.byKey(
          ValueKey(
            width <= 780 ? 'course-catalog-mobile' : 'course-catalog-desktop',
          ),
        ),
        findsOneWidget,
      );
      expect(
        find.byKey(const ValueKey('course-catalog-mobile-redesign')),
        width <= 780 ? findsOneWidget : findsNothing,
      );
      expect(
        find.byType(MobileStudentBottomAppBar),
        width <= 780 ? findsOneWidget : findsNothing,
      );
      await tester.tap(find.byTooltip('코스 검색'));
      await tester.pumpAndSettle();
      expect(find.text('완료 코스'), findsOneWidget);
      expect(
        find.byKey(const ValueKey('course-mobile-search-dock')),
        width <= 780 ? findsOneWidget : findsNothing,
      );
      expect(
        find.byKey(const ValueKey('course-mobile-search-button')),
        width <= 780 ? findsOneWidget : findsNothing,
      );
      await tester.ensureVisible(find.text('완료 코스'));
      await tester.tap(find.text('완료 코스'));
      await tester.pumpAndSettle();
      expect(find.text('일차방정식 기초'), findsWidgets);
      await tester.tap(
        find.byKey(const ValueKey('course-mobile-discovery-close')),
      );
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
    }
  });

  testWidgets('학생 홈은 1280 PC와 390·780 모바일에서 학습 시작 흐름을 유지한다', (tester) async {
    for (final width in [1280.0, 780.0, 390.0]) {
      await _pumpAt(
        tester,
        Size(width, 900),
        const MainStudentPage(username: '김학생'),
      );
      await tester.pump();

      expect(find.text('오늘의 학습 노트'), findsOneWidget);
      expect(
        find.byKey(
          ValueKey(
            width <= 780 ? 'student-home-mobile' : 'student-home-desktop',
          ),
        ),
        findsOneWidget,
      );
      _expectReferenceShell(mobile: width <= 780);
      expect(tester.takeException(), isNull);
    }
  });

  testWidgets('홈 하단 정보는 PC·태블릿에 유지하고 세로 모바일은 핵심 행동만 남긴다', (tester) async {
    const cases = <(double, String)>[
      (1280, 'student-home-footer-desktop'),
      (900, 'student-home-footer-tablet'),
    ];

    for (final (width, layoutKey) in cases) {
      await _pumpAt(
        tester,
        Size(width, 3200),
        const MainStudentPage(username: '김학생'),
      );
      await tester.pump();

      expect(find.byKey(ValueKey(layoutKey)), findsOneWidget);
      expect(find.text('일정 달력'), findsOneWidget);
      expect(find.text('도전과제 / 업적'), findsOneWidget);
      expect(find.text('공지사항'), findsWidgets);
      expect(tester.takeException(), isNull);
    }

    await _pumpAt(
      tester,
      const Size(500, 900),
      const MainStudentPage(username: '김학생'),
    );
    await tester.pump();

    expect(find.text('학습하기'), findsOneWidget);
    expect(find.text('현재 코스'), findsOneWidget);
    expect(find.text('오늘 할 일'), findsOneWidget);
    expect(find.text('학습 현황'), findsOneWidget);
    expect(find.text('레이팅'), findsOneWidget);
    expect(find.text('업적'), findsOneWidget);
    expect(find.text('공지'), findsOneWidget);
    expect(find.text('AIFlow'), findsOneWidget);
    expect(find.text('학습 도구'), findsOneWidget);
    expect(find.text('빠른 실행'), findsOneWidget);
    expect(find.text('노트패드'), findsOneWidget);
    expect(find.text('타이머'), findsNothing);
    expect(find.text('집중 모드'), findsNothing);
    expect(find.text('그래프'), findsOneWidget);
    expect(find.text('과외봇 (챗봇)'), findsOneWidget);
    expect(find.text('오늘의 학습 루트'), findsNothing);
    expect(find.text('일정 달력'), findsNothing);
    expect(find.text('도전과제 / 업적'), findsNothing);
    expect(find.text('공지사항'), findsNothing);
    await tester.tap(find.text('학습하기'));
    await tester.pumpAndSettle();
    expect(find.byType(BottomSheet), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('모바일 홈의 학습·상태·현황 그룹은 같은 가로축과 폭을 사용한다', (tester) async {
    await _pumpAt(
      tester,
      const Size(390, 900),
      const MainStudentPage(username: '김학생'),
    );
    await tester.pump();

    final learnRect = tester.getRect(
      find.byKey(const ValueKey('student-home-mobile-learn-banner')),
    );
    final statusRect = tester.getRect(
      find.byKey(const ValueKey('student-home-mobile-status-group')),
    );
    final insightsRect = tester.getRect(
      find.byKey(const ValueKey('student-home-mobile-insights-group')),
    );

    expect(statusRect.left, closeTo(learnRect.left, 0.1));
    expect(insightsRect.left, closeTo(learnRect.left, 0.1));
    expect(statusRect.width, closeTo(learnRect.width, 0.1));
    expect(insightsRect.width, closeTo(learnRect.width, 0.1));
    expect(learnRect.height, lessThanOrEqualTo(130));
    expect(find.text('이어 하거나 새로 시작'), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('세로 모바일 홈은 실제 학습 도구와 스크롤을 제공한다', (tester) async {
    await _pumpAt(
      tester,
      const Size(390, 844),
      const MainStudentPage(username: '김학생'),
    );
    await tester.pump();

    expect(
      find.byKey(const ValueKey('student-home-mobile-practical-tools')),
      findsOneWidget,
    );
    expect(
      find.byKey(const ValueKey('student-home-mobile-action-journey')),
      findsNothing,
    );
    expect(
      find.byKey(const ValueKey('learning-tools-mobile-group')),
      findsOneWidget,
    );

    final scrollable = tester.state<ScrollableState>(
      find.byType(Scrollable).first,
    );
    expect(find.text('필기').hitTestable(), findsOneWidget);
    expect(scrollable.position.maxScrollExtent, greaterThan(0));
    await tester.drag(
      find.byType(SingleChildScrollView),
      const Offset(0, -400),
    );
    await tester.pump();
    expect(scrollable.position.pixels, greaterThan(0));
    expect(find.text('그래프').hitTestable(), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('모바일 실용 도구 그룹은 데스크톱 홈에 추가되지 않는다', (tester) async {
    await _pumpAt(
      tester,
      const Size(1280, 900),
      const MainStudentPage(username: '김학생'),
    );
    await tester.pump();

    expect(
      find.byKey(const ValueKey('student-home-mobile-practical-tools')),
      findsNothing,
    );
    expect(tester.takeException(), isNull);
  });
}
