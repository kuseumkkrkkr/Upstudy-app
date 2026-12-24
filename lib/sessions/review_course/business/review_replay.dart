import 'package:s11/sessions/review_course/business/review_course_store.dart';
import 'package:s11/sessions/tryout_solve/legacy_entry/tryout.dart';
import 'package:s11/shared/services/api/api_client.dart';

/// The D1 assessment uses one-based question numbers in groups of three
/// (lab/pack.mjs). The workbook search API uses different, zero-based IDs.
/// Reopen the actual assessment and verify its question ID before grading.
Future<ProblemSolveConfig> loadReviewReplay(
  List<SolveHistoryItem> history, {
  required bool hosted,
}) async {
  if (history.isEmpty) throw StateError('복습할 문제가 없어요.');
  if (!hosted) {
    final task = ReviewTask(
      id: 'review-history',
      title: '오답 다시 풀기',
      description: '',
      required: false,
      kind: ReviewTaskKind.redoProblems,
      problemRefs: [
        for (final item in history)
          ReviewProblemRef(
            questId: item.questId,
            codebaseId: item.codebaseId,
            seed: item.seed,
          ),
      ],
    );
    final quests = await ReviewCourseStore.instance.loadQuestsForTask(task);
    if (quests.length != history.length) throw StateError('문제를 찾을 수 없어요.');
    return ProblemSolveConfig(questionCount: quests.length, quests: quests);
  }

  final modules = <(String, String), Map<String, dynamic>>{};
  final attempts = <String, (String, String, String)>{};
  final quests = <Map<String, dynamic>>[];
  for (final item in history) {
    final id = item.questId ?? '';
    final match = RegExp(r'^(lab-v1-[\w-]+)-([1-6])$').firstMatch(id);
    if (match == null) throw StateError('지원하지 않는 문제예요.');
    final course = match[1]!;
    final module = int.parse(match[2]!) <= 3 ? 'step1' : 'step2';
    final data = modules[(course, module)] ??= await ApiClient.instance
        .loadCourseProblemSolve(courseId: course, moduleId: module);
    final attempt = data['runtime_attempt']?['attempt_id'] as String?;
    if (attempt == null || attempt.isEmpty) throw StateError('회차를 확인할 수 없어요.');
    final quest = (data['quests'] as List).whereType<Map>().firstWhere(
      (q) => q['header']?['quest_id'] == id,
    );
    quests.add(Map<String, dynamic>.from(quest));
    attempts[id] = (course, module, attempt);
  }
  return ProblemSolveConfig(
    questionCount: quests.length,
    quests: quests,
    ratingEnabled: false,
    gradeObjective: ({required String questId, required int selectedIndex}) {
      final (course, module, attempt) = attempts[questId]!;
      return ApiClient.instance.gradeHostedCourseObjective(
        courseId: course,
        moduleId: module,
        attemptId: attempt,
        questId: questId,
        selectedIndex: selectedIndex,
      );
    },
  );
}
