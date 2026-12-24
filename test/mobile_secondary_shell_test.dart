import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:s11/features/arena/arena_page.dart';
import 'package:s11/features/group_study/group_list_page.dart';
import 'package:s11/features/level_test/level_test_home_page.dart';
import 'package:s11/features/student_schedule/schedule_page.dart';
import 'package:s11/features/wrong_answer/wrong_answer_list_page.dart';
import 'package:s11/sessions/friend/friend.dart';
import 'package:s11/sessions/friend/ui/student_direct_chat_page.dart';
import 'package:s11/sessions/learning_tools/ui/pages/server_chat_page.dart';
import 'package:s11/shared/ui/drawer/app_drawer.dart';

/// 필요한 변수는 390px에서 확인할 학생 보조 화면이다.
/// 작동 원리는 참조 시안처럼 바텀 탭 대신 햄버거와 공용 드로어를 렌더하고,
/// 실제 메뉴 버튼으로 드로어가 열리는지 확인하는 것이다.
Future<void> _expectReferenceMobileShell(
  WidgetTester tester,
  Widget page,
) async {
  tester.view.physicalSize = const Size(390, 844);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);

  await tester.pumpWidget(MaterialApp(home: page));
  await tester.pump();

  expect(find.byType(MobileStudentBottomAppBar), findsNothing);
  expect(find.byKey(const ValueKey('student-mobile-menu')), findsOneWidget);
  expect(find.text('AIFlow'), findsAtLeastNWidgets(1));
  expect(find.byType(NavigationRail), findsNothing);

  await tester.tap(find.byKey(const ValueKey('student-mobile-menu')));
  await tester.pump(const Duration(milliseconds: 300));
  expect(find.byType(AppDrawer), findsOneWidget);
  expect(find.text('전체 메뉴'), findsOneWidget);
  expect(tester.takeException(), isNull);
}

void main() {
  testWidgets('일정은 모바일 햄버거 셸을 사용한다', (tester) async {
    await _expectReferenceMobileShell(
      tester,
      SchedulePage(
        initialSchedule: const [],
        initialDate: DateTime(2026, 7, 29),
      ),
    );
  });

  testWidgets('오답 노트는 모바일 햄버거 셸을 사용한다', (tester) async {
    await _expectReferenceMobileShell(tester, const WrongAnswerListPage());
  });

  testWidgets('레벨 테스트는 모바일 햄버거 셸을 사용한다', (tester) async {
    await _expectReferenceMobileShell(tester, const LevelTestHomePage());
  });

  testWidgets('대결은 모바일 햄버거 셸을 사용한다', (tester) async {
    await _expectReferenceMobileShell(
      tester,
      const ArenaPage(initialSummary: {'queues': <Object>[]}),
    );
  });

  testWidgets('친구와 소셜은 모바일 햄버거 셸을 사용한다', (tester) async {
    await _expectReferenceMobileShell(tester, const SoWidget(preview: true));
  });

  testWidgets('스터디 그룹은 모바일 햄버거 셸을 사용한다', (tester) async {
    await _expectReferenceMobileShell(
      tester,
      const GroupListPage(initialGroups: <Object>[]),
    );
    expect(find.byKey(const ValueKey('group-mobile-actions')), findsOneWidget);
    expect(find.text('코드로 참여'), findsOneWidget);
  });

  testWidgets('AI 학습 튜터는 모바일 햄버거 셸을 사용한다', (tester) async {
    await _expectReferenceMobileShell(
      tester,
      const ServerChatPage(standalone: true),
    );
  });

  testWidgets('대결은 1280px에서 중앙 캡슐 메뉴를 유지한다', (tester) async {
    tester.view.physicalSize = const Size(1280, 900);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(
      const MaterialApp(
        home: ArenaPage(initialSummary: {'queues': <Object>[]}),
      ),
    );
    await tester.pump();

    expect(find.byType(MobileStudentBottomAppBar), findsNothing);
    expect(find.byKey(const ValueKey('student-top-nav-코스')), findsOneWidget);
    expect(
      find.byKey(const ValueKey('student-top-nav-마켓플레이스')),
      findsOneWidget,
    );
    expect(tester.takeException(), isNull);
  });

  for (final width in [320.0, 820.0, 1280.0]) {
    testWidgets('소셜 경로와 일정은 폭 $width 에서 긴 이름·대결 조건을 그린다', (tester) async {
      tester.view.physicalSize = Size(width, 844);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      for (final page in <Widget>[
        const SoWidget(preview: true),
        const FriendScreen(preview: true, initialTab: 1),
        const GroupListPage(initialGroups: []),
        const StudentDirectChatPage(
          peerUsername: '길게 표시되는 친구 이름도 문제 없이 출력 가능해야 합니다',
          preview: true,
        ),
        SchedulePage(
          initialDate: DateTime(2026, 7, 15),
          initialSchedule: const [
            {
              'date': '2026-07-15',
              'title': '2학기 중간고사 대비 수학 기출문제 복습하기',
              'time': '15:00',
              'type': '숙제',
              'status': '진행 중',
            },
          ],
        ),
        const ArenaPage(
          initialSummary: {
            'profile': {'rating': 1500, 'tier': 'E'},
            'queues': [
              {
                'queue_type': 'duel_exam',
                'question_count': 7,
                'duration_minutes': 15,
                'coming_soon': false,
              },
              {'queue_type': 'team_exam', 'coming_soon': true},
            ],
          },
        ),
      ]) {
        await tester.pumpWidget(MaterialApp(home: page));
        await tester.pump();
        expect(
          tester.takeException(),
          isNull,
          reason: page.runtimeType.toString(),
        );
        if (page is SchedulePage) {
          await tester.tap(find.text('월간'));
          await tester.pump();
          expect(find.text('2026년 7월'), findsOneWidget);
          expect(tester.takeException(), isNull);
        }
        if (page is ArenaPage) {
          expect(find.text('1v1 문제풀이'), findsOneWidget);
          if (width < 1000) expect(find.text('7문항 · 15분'), findsOneWidget);
        }
        await tester.pumpWidget(const SizedBox.shrink());
      }
    });
  }
}
