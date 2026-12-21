import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:s11/sessions/auth/ui/pages/login_page.dart';

class _LocalBinding extends LiveTestWidgetsFlutterBinding {
  @override
  bool get overrideHttpClient => false;
}

void main() {
  if (const String.fromEnvironment('API_BASE_URL') !=
      'http://127.0.0.1:8793/backend')
    throw StateError('Local D1 tests only');
  _LocalBinding();
  testWidgets('classroom', (t) async {
    SharedPreferences.setMockInitialValues({});
    t.view.devicePixelRatio = 1;
    t.view.physicalSize = const Size(1600, 1050);
    await t.binding.setSurfaceSize(const Size(1600, 1050));
    Future<void> waitFor(Finder f) async {
      for (var i = 0; i < 180; i++) {
        await t.pump(const Duration(milliseconds: 120));
        if (f.evaluate().isNotEmpty) {
          await t.pump(const Duration(milliseconds: 350));
          return;
        }
      }
      fail('Missing $f');
    }

    Future<void> tap(String label) async {
      final f = find.text(label).last;
      await waitFor(find.text(label));
      await t.ensureVisible(f);
      await t.pump(const Duration(milliseconds: 300));
      await t.tap(f);
      await t.pump(const Duration(milliseconds: 400));
    }

    await t.pumpWidget(const MaterialApp(home: LoginPage()));

    await waitFor(find.byType(TextFormField));
    await t.enterText(find.byType(TextFormField).first, 'runtime.fixture');
    await t.enterText(
      find.byType(TextFormField).last,
      'test-password-only-pass',
    );
    await tap('로그인');
    await tap('내 서재');
    await tap('배정된 과제');
    await tap('수학 검증 시험지');
    await waitFor(find.text('문제 1'));
    await t.tap(find.byIcon(Icons.radio_button_off).at(1));
    await waitFor(find.byIcon(Icons.radio_button_checked));
    await tap('과제 제출');
    await waitFor(find.textContaining('제출 완료 · 1 / 1'));
    await t.pump(const Duration(milliseconds: 300));
  });
}
