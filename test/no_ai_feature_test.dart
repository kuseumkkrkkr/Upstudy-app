import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:s11/app/router.dart';
import 'package:s11/sessions/student_dashboard/ui/widgets/learning_tools_strip.dart';
import 'package:s11/sessions/learning_tools/ui/pages/student_learning_tools_page.dart';
import 'package:s11/sessions/learning_tools/ui/pages/server_chat_page.dart';
import 'package:s11/shared/config/ai_features.dart';

void main() {
  testWidgets('tools deep link follows feature flag', (tester) async {
    final widget = Builder(builder: appRoutes()[AppRoutes.tools]!);
    await tester.pumpWidget(MaterialApp(home: widget));
    expect(
      find.byType(aiflowAiEnabled ? ServerChatPage : StudentLearningToolsPage),
      findsOneWidget,
    );
    if (!aiflowAiEnabled) {
      expect(find.byType(ServerChatPage), findsNothing);
      expect(find.text('빠른 노트'), findsOneWidget);
    }
    expect(tester.takeException(), isNull);
  });

  testWidgets('home tools preserve note and graph at both widths', (
    tester,
  ) async {
    for (final width in [390.0, 1100.0]) {
      await tester.binding.setSurfaceSize(Size(width, 850));
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: LearningToolsStrip(
              onNotepad: () {},
              onGraph: () {},
              onTutor: () {},
            ),
          ),
        ),
      );
      expect(find.text('노트패드'), findsOneWidget);
      expect(find.text('그래프'), findsOneWidget);
      expect(
        find.text('과외봇 (챗봇)'),
        aiflowAiEnabled ? findsOneWidget : findsNothing,
      );
    }
    await tester.binding.setSurfaceSize(null);
    expect(tester.takeException(), isNull);
  });
}
