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

      expect(find.text('오늘의 학습'), findsOneWidget);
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

  for (final width in [360.0, 780.0, 820.0, 1280.0]) {
    testWidgets('학습 탭 전환과 화면 복귀 · $width', (tester) async {
      await _pumpAt(
        tester,
        Size(width, 844),
        const MainStudentPage(username: '김학생'),
      );
      expect(find.text('오늘 할 일'), findsOneWidget);
      expect(find.text('필기').hitTestable(), findsOneWidget);
      expect(find.text('학습하기').hitTestable(), findsOneWidget);
      await tester.tap(find.text('내 서재'));
      await tester.pump(const Duration(milliseconds: 350));
      expect(find.text('학습 도구'), findsOneWidget);
      expect(find.text('그래프'), findsOneWidget);
      expect(find.text('노트패드'), findsOneWidget);
      expect(find.text('오늘 할 일'), findsNothing);
      await tester.tap(find.text('학습 기록'));
      await tester.pump(const Duration(milliseconds: 350));
      expect(find.text('학습 도구'), findsNothing);
      expect(find.textContaining('업적'), findsWidgets);
      if (width <= 820) {
        expect(find.textContaining('최근 7일 중'), findsOneWidget);
        expect(find.text('오답 노트').hitTestable(), findsOneWidget);
        await tester.tap(find.textContaining('최근 7일 중'));
        await tester.pump(const Duration(milliseconds: 500));
        expect(
          find.byKey(const ValueKey('activity-history-mobile-sheet')),
          findsOneWidget,
        );
        Navigator.of(
          tester.element(
            find.byKey(const ValueKey('activity-history-mobile-sheet')),
          ),
        ).pop();
        await tester.pumpAndSettle();
      }
      await tester.tap(find.text('오늘'));
      await tester.pump(const Duration(milliseconds: 350));
      expect(find.text('오늘의 학습'), findsOneWidget);
      await tester.tap(find.text('학습하기'));
      await tester.pumpAndSettle();
      expect(
        find.byType(BottomSheet),
        width <= 780 ? findsOneWidget : findsNothing,
      );
      for (final mode in ['이어하기', '코스보기', '복습', '문제세트', '시험지', '교재보기']) {
        expect(find.text(mode), findsWidgets);
      }
      expect(tester.takeException(), isNull);
    });
  }
}
