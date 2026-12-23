import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:s11/main.dart' show studentTheme;
import 'package:s11/sessions/auth/ui/pages/signup_page.dart';
import 'package:s11/sessions/landing/ui/pages/landing_page.dart';
import 'package:s11/shared/theme/app_colors.dart';

void main() {
  for (final size in [
    const Size(320, 640),
    const Size(820, 980),
    const Size(1366, 800),
  ]) {
    testWidgets('학생 로그인과 가입 진입 · $size', (tester) async {
      tester.view.physicalSize = size;
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      await tester.pumpWidget(
        MaterialApp(theme: studentTheme(), home: const LandingPage()),
      );
      final login = find.widgetWithText(FilledButton, '로그인');
      expect(tester.getBottomRight(login).dy, lessThanOrEqualTo(size.height));
      expect(
        tester.widget<FilledButton>(login).style!.backgroundColor!.resolve({}),
        AppColors.primary,
      );
      expect(find.byType(TextFormField), findsNWidgets(2));
      await tester.tap(login);
      await tester.pumpAndSettle();
      expect(find.text('아이디를 입력하세요'), findsOneWidget);
      expect(find.text('비밀번호를 입력하세요'), findsOneWidget);
      final signup = find.textContaining(RegExp('회원가입|새 계정 만들기'));
      await tester.ensureVisible(signup);
      await tester.pumpAndSettle();
      await tester.tap(signup);
      await tester.pumpAndSettle();
      expect(find.byType(SignupPage), findsOneWidget);
    });
  }
}
