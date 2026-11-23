import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:s11/app/learningmate_early_access_page.dart';
import 'package:s11/app/router.dart';
import 'package:s11/app/student_feature_flags.dart';

void main() {
  testWidgets('사전 개방 홈은 두 자료실만 표시한다', (tester) async {
    expect(StudentFeatureFlags.earlyAccess, isTrue);
    await tester.pumpWidget(const MaterialApp(home: LearningMateEarlyAccessPage()));
    expect(find.text('수학 문제은행'), findsOneWidget);
    expect(find.text('체험형 교재 자료실'), findsOneWidget);
    expect(find.text('사전 개방 중입니다. 다른 학습 기능은 준비하고 있어요.'), findsOneWidget);
  });

  testWidgets('인자가 필요한 다른 경로도 사전 개방에서 제한한다', (tester) async {
    await tester.pumpWidget(MaterialApp(
      routes: appRoutes(),
      onGenerateRoute: onGenerateAppRoute,
      initialRoute: AppRoutes.groupJoin,
    ));
    await tester.pumpAndSettle();
    expect(find.text('이 기능은 준비 중입니다.'), findsOneWidget);
  });

  testWidgets('사전 개방에서 다른 명명 경로는 준비 중 화면으로 제한한다', (tester) async {
    await tester.pumpWidget(MaterialApp(
      routes: appRoutes(),
      onGenerateRoute: onGenerateAppRoute,
      initialRoute: AppRoutes.levelTest,
    ));
    await tester.pumpAndSettle();
    expect(find.text('이 기능은 준비 중입니다.'), findsOneWidget);
    expect(find.text('레벨 테스트'), findsNothing);
  });
}
