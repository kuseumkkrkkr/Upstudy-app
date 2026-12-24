import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:s11/features/group_study/group_list_page.dart';
import 'package:s11/shared/services/api/api_client.dart';
import 'package:s11/sessions/friend/friend.dart';

void main() {
  const viewport = Size(390, 844);
  final group = StudyGroup(
    id: 'group-1',
    name: '수학 루틴',
    description: '매주 미적분 문제를 함께 풀어요.',
    memberCount: 3,
    maxMembers: 5,
  );

  Future<void> pumpPage(
    WidgetTester tester, {
    required List<Object> groups,
  }) async {
    tester.view.physicalSize = viewport;
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(
      MaterialApp(
        home: GroupListPage(initialGroups: groups),
        routes: {'/social': (_) => const Scaffold(body: Text('social-target'))},
        onGenerateRoute: (settings) {
          if (settings.name == '/group/detail') {
            return MaterialPageRoute<void>(
              settings: settings,
              builder: (_) => const Scaffold(body: Text('group-detail-target')),
            );
          }
          return null;
        },
      ),
    );
    await tester.pump();
  }

  testWidgets('그룹 탭은 메뉴·그룹 추가·검색을 겹침 없이 제공한다', (tester) async {
    await pumpPage(tester, groups: const []);

    final topbar = find.byKey(const ValueKey('groups-mobile-topbar'));
    final tabs = find.byKey(const ValueKey('groups-mobile-tabs'));
    final heading = find.byKey(const ValueKey('groups-mobile-heading'));
    final empty = find.byKey(const ValueKey('groups-mobile-empty'));
    final add = find.byKey(const ValueKey('groups-mobile-add'));
    final emptyAdd = find.byKey(const ValueKey('groups-mobile-empty-add'));

    expect(find.byKey(const ValueKey('student-mobile-menu')), findsOneWidget);
    expect(
      tester.getBottomLeft(topbar).dy,
      lessThanOrEqualTo(tester.getTopLeft(tabs).dy),
    );
    expect(tester.getSize(tabs).height, greaterThanOrEqualTo(44));
    expect(
      tester.getTopLeft(heading).dy,
      greaterThanOrEqualTo(tester.getBottomLeft(tabs).dy),
    );
    expect(add.hitTestable(), findsOneWidget);
    expect(emptyAdd.hitTestable(), findsOneWidget);
    expect(
      tester.getTopLeft(empty).dy,
      greaterThanOrEqualTo(tester.getBottomLeft(heading).dy),
    );
    expect(find.text('내 그룹'), findsOneWidget);
    expect(find.text('코드로 참여'), findsOneWidget);
    expect(find.text('참여 중인 그룹이 없어요.'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('그룹 추가는 하단 시트 세 진입과 기존 검색/생성 흐름을 연다', (tester) async {
    await pumpPage(tester, groups: const []);

    await tester.tap(find.byKey(const ValueKey('groups-mobile-add')));
    await tester.pumpAndSettle();
    final sheet = find.byKey(const ValueKey('group-mobile-add-sheet'));
    expect(sheet, findsOneWidget);
    expect(tester.getBottomLeft(sheet).dy, lessThanOrEqualTo(viewport.height));
    expect(
      tester.getSize(find.byKey(const ValueKey('group-mobile-add-close'))),
      const Size(48, 48),
    );
    expect(
      find.descendant(of: sheet, matching: find.text('공개 그룹 찾기')),
      findsOneWidget,
    );
    expect(
      find.descendant(of: sheet, matching: find.text('코드로 참여')),
      findsOneWidget,
    );
    expect(find.text('그룹 만들기'), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('group-mobile-find')));
    await tester.pumpAndSettle();
    expect(find.text('그룹 찾기'), findsOneWidget);
  });

  testWidgets('실제 그룹 행은 상세 route로, 대화/친구 탭은 해당 소셜 탭으로 이동한다', (tester) async {
    await pumpPage(tester, groups: [group]);

    await tester.tap(find.byKey(const ValueKey('groups-mobile-tab-대화')));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 500));
    final conversation = find.byType(FriendScreen);
    expect(conversation, findsOneWidget);
    expect(tester.widget<FriendScreen>(conversation).initialTab, 0);

    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const ValueKey('groups-mobile-tab-친구')));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 500));
    final friends = find.byType(FriendScreen);
    expect(friends, findsOneWidget);
    expect(tester.widget<FriendScreen>(friends).initialTab, 1);

    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const ValueKey('groups-mobile-row-group-1')));
    await tester.pumpAndSettle();
    expect(find.text('group-detail-target'), findsOneWidget);
  });
}
