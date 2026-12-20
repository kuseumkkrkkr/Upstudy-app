import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:s11_teacher/main.dart';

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
      final f = find.text(label).first;
      await waitFor(find.text(label));
      await t.ensureVisible(f);
      await t.pump(const Duration(milliseconds: 300));
      await t.tap(f);
      await t.pump(const Duration(milliseconds: 400));
    }

    await t.pumpWidget(const TeacherApp());

    await waitFor(find.byType(TextFormField));
    await t.enterText(find.byType(TextFormField).first, 'test@example.test');
    await t.enterText(
      find.byType(TextFormField).last,
      'test-password-only-pass',
    );
    await tap('로그인');
    await tap('시험지 만들기');
    if (const bool.fromEnvironment('REVIEW')) {
      await tap('제출 현황');
      await waitFor(find.textContaining('제출 완료  1 / 1'));
      return;
    }
    await tap('문항 작성');
    final form = find.descendant(
      of: find.byType(AlertDialog),
      matching: find.byType(TextFormField),
    );
    await waitFor(form);
    for (var i = 0; i < 6; i++) {
      await t.enterText(form.at(i), i == 0 ? '2x + 1 = 3 의 해는?' : '${i - 1}');
    }
    await t.tap(find.byTooltip('2번을 정답으로'));
    await t.pump();
    await tap('저장하고 담기');
    await t.pump(const Duration(seconds: 1));
    await t.enterText(
      find.byWidgetPredicate(
        (w) => w is TextField && w.decoration?.hintText == '시험지 제목',
      ),
      '수학 검증 시험지',
    );
    await tap('문서함 저장');
    await waitFor(find.textContaining('보관했습니다'));
    await tap('시험지 열기');
    await waitFor(find.byType(SimpleDialog));
    await t.tap(
      find
          .descendant(
            of: find.byType(SimpleDialog),
            matching: find.text('수학 검증 시험지'),
          )
          .first,
    );
    await t.pump(const Duration(milliseconds: 500));
    await tap('열기');
    await t.pump(const Duration(seconds: 1));
    await tap('과제 배정');
    await t.enterText(
      find.descendant(
        of: find.byType(AlertDialog),
        matching: find.byType(TextField),
      ),
      'runtime.fixture',
    );
    await tap('이 학생에게 배정');
    await waitFor(find.textContaining('과제를 배정했습니다'));
    await t.pump(const Duration(milliseconds: 300));
  });
}
