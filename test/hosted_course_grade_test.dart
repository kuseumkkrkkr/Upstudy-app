import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:s11/sessions/tryout_solve/legacy_entry/tryout.dart';

void main() {
  testWidgets('hosted course uses selected option without a client answer key', (
    tester,
  ) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(1100, 900);
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    String? submittedQuest;
    int? submittedOption;
    await tester.pumpWidget(
      MaterialApp(
        home: BuildpageWidget(
          config: ProblemSolveConfig(
            questionCount: 1,
            ratingEnabled: false,
            quests: const [
              {
                'header': {'quest_id': 'hosted-test'},
                'data': {
                  'quest_title': '어떤 보기를 골랐나요?',
                  'quest_options': ['첫 번째 보기', '두 번째 보기'],
                },
              },
            ],
            gradeObjective:
                ({required String questId, required int selectedIndex}) async {
                  submittedQuest = questId;
                  submittedOption = selectedIndex;
                  return {'raw_correct': true};
                },
          ),
        ),
      ),
    );
    await tester.pump();
    await tester.tap(find.text('두 번째 보기').first);
    await tester.pump();
    await tester.tap(find.byTooltip('제출').first);
    await tester.pump();
    expect(submittedQuest, 'hosted-test');
    expect(submittedOption, 1);
  });
}
