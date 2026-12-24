import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:s11/sessions/exam_paper/session/exam_paper_page.dart';

void main() {
  for (final size in const [
    Size(320, 640),
    Size(640, 320),
    Size(820, 1024),
    Size(1280, 800),
  ]) {
    testWidgets('시험 도구는 시험지 밖에 있고 필기 설정을 열 수 있다 · $size', (tester) async {
      tester.view.physicalSize = size;
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      await tester.pumpWidget(
        const MaterialApp(
          home: ExamPaperPage(timeLimitMinutes: 30, pageCountHint: 2),
        ),
      );
      await tester.pump();
      for (final label in ['나가기', '이동', '펜', '지우개', '팔레트', '펜 굵기']) {
        final control = find.byTooltip(label);
        expect(control.hitTestable(), findsOneWidget);
        expect(tester.getSize(control).shortestSide, greaterThanOrEqualTo(44));
      }
      expect(find.text('시험 종료'), findsOneWidget);
      await tester.tap(find.byTooltip('펜'));
      await tester.pump();
      await tester.tap(find.byTooltip('펜 굵기'));
      await tester.pump();
      expect(find.byTooltip('펜 굵기 3').hitTestable(), findsOneWidget);
      await tester.tap(find.byTooltip('펜 굵기 1'));
      await tester.pump();
      expect(find.byTooltip('펜 굵기 3'), findsNothing);
      await tester.tap(find.byTooltip('팔레트'));
      await tester.pump();
      expect(find.byTooltip('파란색').hitTestable(), findsOneWidget);
      await tester.tap(find.byTooltip('파란색'));
      await tester.pump();
      expect(find.byTooltip('파란색'), findsNothing);
      expect(tester.takeException(), isNull);
    });
  }
}
