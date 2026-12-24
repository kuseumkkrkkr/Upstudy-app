import 'dart:async';

import 'package:flutter/material.dart';
import 'package:s11/features/level_test/level_test_result_page.dart';
import 'package:s11/sessions/tryout_solve/legacy_entry/tryout.dart';
import 'package:s11/shared/business/repositories/rating_store.dart';
import 'package:s11/shared/services/api/api_client.dart';
import 'package:s11/shared/services/api/student_facing_api_error.dart';
import 'package:s11/shared/ui/drawer/app_drawer.dart';
import 'package:s11/shared/ui/ios26/ios26_chrome.dart';
import 'package:s11/shared/ui/student_density/student_density.dart';
import 'package:s11/shared/ui/student_density/student_top_navigation.dart';

class LevelTestHomePage extends StatefulWidget {
  const LevelTestHomePage({super.key, this.initialStats});

  final LevelTestPlacementStats? initialStats;

  static const routeName = '/level_test';

  @override
  State<LevelTestHomePage> createState() => _LevelTestHomePageState();
}

class _LevelTestHomePageState extends State<LevelTestHomePage> {
  bool _loading = false;
  String? _error;
  LevelTestPlacementStats? _stats;
  LevelTestPlacementResult? _completedResult;
  Timer? _statsTimer;

  @override
  void initState() {
    super.initState();
    _stats = widget.initialStats;
    if (_stats == null) unawaited(_loadStats());
    unawaited(_loadStatus());
    _statsTimer = Timer.periodic(
      const Duration(seconds: 30),
      (_) => unawaited(_loadStats()),
    );
  }

  @override
  void dispose() {
    _statsTimer?.cancel();
    super.dispose();
  }

  Future<void> _loadStatus() async {
    try {
      final status = await ApiClient.instance.fetchLevelTestPlacementStatus();
      if (!mounted) return;
      setState(
        () => _completedResult = status.completed ? status.result : null,
      );
    } catch (_) {
      // 상태 조회 실패는 통계와 안내 화면 렌더링을 막지 않는다.
    }
  }

  Future<void> _loadStats() async {
    try {
      final stats = await ApiClient.instance.fetchLevelTestPlacementStats();
      if (mounted) setState(() => _stats = stats);
    } catch (_) {
      // 통계 조회 실패가 시험 시작을 막지는 않는다.
    }
  }

  Future<void> _startPlacement() async {
    if (_loading || _completedResult != null) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final session = await ApiClient.instance.startLevelTestPlacement();
      if (!mounted) return;
      final questions = session.questions;
      if (questions.isEmpty) {
        throw Exception('레벨테스트 문제를 불러오지 못했어요');
      }
      final config = ProblemSolveConfig(
        questionCount: questions.length,
        timeLimitSeconds: session.timeLimitSeconds,
        hashTags: questions.expand((q) => q.hashTags).toSet().toList(),
        gradeImmediately: false,
        minDifficultyTier: 2,
        maxDifficultyTier: 5,
        passRate: 0,
        ratingEnabled: false,
        placementExam: true,
        quests: questions.map((q) => q.quest).toList(),
        onPlacementSubmit:
            ({
              required List<PlacementExamAnswer> answers,
              required int elapsedSeconds,
            }) => _finishPlacement(
              session.sessionId,
              answers: answers,
              elapsedSeconds: elapsedSeconds,
            ),
      );
      await Navigator.of(context).push(
        MaterialPageRoute(builder: (_) => BuildpageWidget(config: config)),
      );
      if (mounted) setState(() => _loading = false);
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = studentFacingApiError(
          error,
          fallback: '레벨 테스트를 시작하지 못했어요.',
          notFound: '레벨 테스트를 준비 중이에요. 잠시 후 다시 시도해 주세요.',
          unavailable: '레벨 테스트 연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.',
        );
      });
    }
  }

  Future<void> _finishPlacement(
    String sessionId, {
    required List<PlacementExamAnswer> answers,
    required int elapsedSeconds,
  }) async {
    final result = await ApiClient.instance.submitLevelTestPlacement(
      sessionId,
      answers: answers
          .map(
            (answer) => <String, dynamic>{
              'item_index': answer.itemIndex,
              'quest_id': answer.questId,
              'user_answer': answer.userAnswer,
              'selected_index': answer.selectedIndex,
            },
          )
          .toList(growable: false),
      elapsedSeconds: elapsedSeconds,
    );
    RatingStore.updateFromRating(result.toUserRating());
    if (!mounted) return;
    Navigator.of(context).pushReplacement(
      MaterialPageRoute(
        builder: (_) => LevelTestResultPage(placementResult: result),
      ),
    );
  }

  /// 필요한 변수는 배치 테스트 로딩·오류 상태와 화면 폭이다.
  /// 작은 화면에서도 시험 조건과 시작 동작을 먼저 표시한다.
  @override
  Widget build(BuildContext context) {
    if (_completedResult != null) {
      return LevelTestResultPage(placementResult: _completedResult);
    }
    final mobile = isStudentDensityMobile(context);
    return Scaffold(
      key: const ValueKey('level-test-screen'),
      backgroundColor: Colors.white,
      drawer: const AppDrawer(),
      body: SafeArea(
        child: Column(
          children: [
            Builder(
              builder: (context) => Ios26TopBar(
                brandColor: StudentDensityTokens.dark,
                onMenu: () => toggleAppDrawer(context),
                onTitleTap: () => Navigator.of(context).pushNamedAndRemoveUntil(
                  '/student/dashboard',
                  (route) => false,
                ),
                showLevelIndicator: false,
                showUtilityActions: true,
                items: studentTopNavItems(
                  context,
                  active: StudentTopDestination.learning,
                ),
              ),
            ),
            Expanded(
              child: SingleChildScrollView(
                child: StudentDensityPage(
                  child: Column(
                    key: mobile
                        ? const ValueKey('level-test-mobile-flat')
                        : null,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const Text(
                        '레벨 테스트',
                        style: TextStyle(
                          fontSize: 24,
                          fontWeight: FontWeight.w800,
                          letterSpacing: -1,
                        ),
                      ),
                      const SizedBox(height: 16),
                      if (mobile) ...[
                        _startCard(),
                        const SizedBox(height: 24),
                        _PlacementStatistics(stats: _stats),
                      ] else
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Expanded(flex: 5, child: _startCard()),
                            const SizedBox(width: 24),
                            Expanded(
                              flex: 6,
                              child: _PlacementStatistics(stats: _stats),
                            ),
                          ],
                        ),
                      const SizedBox(height: 32),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _startCard() => Container(
    padding: const EdgeInsets.all(18),
    decoration: _sheet.copyWith(color: const Color(0xffeff4ff)),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            const Icon(Icons.timer_outlined, color: _blue, size: 22),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                '수학 · ${_stats?.questionCount ?? 25}문항',
                style: const TextStyle(
                  color: _blue,
                  fontWeight: FontWeight.w800,
                  fontSize: 16,
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        const Text(
          '지금 내 실력을 확인해요',
          style: TextStyle(
            fontSize: 22,
            fontWeight: FontWeight.w800,
            letterSpacing: -.6,
          ),
        ),
        const SizedBox(height: 6),
        const Text(
          '첫 학습 점수(OVR)와 복습할 단원을 확인할 수 있어요.',
          style: TextStyle(
            color: StudentDensityTokens.muted,
            height: 1.5,
            fontSize: 15,
          ),
        ),
        const Divider(height: 32),
        const Text(
          '30분 · 자유 이동 · 마지막에 한 번 채점',
          style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14),
        ),
        const SizedBox(height: 6),
        const Text(
          '모르는 문제는 건너뛰어도 돼요.\n시작 후에는 화면을 나가도 시간이 흘러요.',
          style: TextStyle(
            color: StudentDensityTokens.muted,
            fontSize: 14,
            height: 1.5,
          ),
        ),
        const SizedBox(height: 18),
        if (_error != null)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: Semantics(
              liveRegion: true,
              child: Text(
                _error!,
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
            ),
          ),
        FilledButton(
          key: const ValueKey('level-test-mobile-start'),
          onPressed: _loading ? null : _startPlacement,
          style: FilledButton.styleFrom(
            backgroundColor: _blue,
            foregroundColor: Colors.white,
            minimumSize: const Size.fromHeight(52),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
            ),
          ),
          child: _loading
              ? const SizedBox.square(
                  dimension: 20,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    semanticsLabel: '문제 불러오는 중',
                  ),
                )
              : Text(
                  _error == null ? '레벨 테스트 시작' : '다시 시도',
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w800,
                  ),
                ),
        ),
      ],
    ),
  );
}

const _blue = Color(0xFF1F50ED);
final _sheet = BoxDecoration(
  color: Colors.white,
  borderRadius: BorderRadius.circular(16),
  border: Border.all(color: const Color(0xffe5e9f1)),
);

class _PlacementStatistics extends StatelessWidget {
  const _PlacementStatistics({required this.stats});

  final LevelTestPlacementStats? stats;

  static const _fallbackDifficulty = [
    LevelTestDifficultyBand(tier: 2, label: '기초', questionCount: 5),
    LevelTestDifficultyBand(tier: 3, label: '기본', questionCount: 10),
    LevelTestDifficultyBand(tier: 4, label: '응용', questionCount: 7),
    LevelTestDifficultyBand(tier: 5, label: '심화', questionCount: 3),
  ];
  static const _fallbackEstimates = [
    LevelTestEstimatedBand(
      grade: '9등급',
      ovrMin: 800,
      ovrMax: 827,
      expectedCorrect: 2.0,
    ),
    LevelTestEstimatedBand(
      grade: '8등급',
      ovrMin: 828,
      ovrMax: 923,
      expectedCorrect: 3.7,
    ),
    LevelTestEstimatedBand(
      grade: '7등급',
      ovrMin: 924,
      ovrMax: 1060,
      expectedCorrect: 5.8,
    ),
    LevelTestEstimatedBand(
      grade: '6등급',
      ovrMin: 1061,
      ovrMax: 1170,
      expectedCorrect: 8.2,
    ),
    LevelTestEstimatedBand(
      grade: '5등급',
      ovrMin: 1171,
      ovrMax: 1279,
      expectedCorrect: 10.7,
    ),
    LevelTestEstimatedBand(
      grade: '4등급',
      ovrMin: 1280,
      ovrMax: 1378,
      expectedCorrect: 13.2,
    ),
    LevelTestEstimatedBand(
      grade: '3등급',
      ovrMin: 1379,
      ovrMax: 1478,
      expectedCorrect: 15.6,
    ),
    LevelTestEstimatedBand(
      grade: '2등급',
      ovrMin: 1479,
      ovrMax: 1606,
      expectedCorrect: 18.1,
    ),
    LevelTestEstimatedBand(
      grade: '1등급',
      ovrMin: 1607,
      ovrMax: 2200,
      expectedCorrect: 22.6,
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final difficulty = stats?.difficultyBands.isNotEmpty == true
        ? stats!.difficultyBands
        : _fallbackDifficulty;
    final estimates = stats?.estimatedBands.isNotEmpty == true
        ? stats!.estimatedBands
        : _fallbackEstimates;
    return Column(
      key: const ValueKey('level-test-statistics'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Text(
          '시험 난이도',
          style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 10),
        Container(
          padding: const EdgeInsets.all(18),
          decoration: _sheet,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (final band in difficulty)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 5),
                  child: Row(
                    children: [
                      Expanded(
                        flex: 2,
                        child: Text(
                          '${band.label} ${band.questionCount}',
                          style: const TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        flex: 5,
                        child: LinearProgressIndicator(
                          semanticsLabel: '${band.label} 문항 비율',
                          value:
                              (band.questionCount /
                                      ((stats?.questionCount ?? 25) > 0
                                          ? (stats?.questionCount ?? 25)
                                          : 25))
                                  .clamp(0.0, 1.0),
                          minHeight: 8,
                          color: _blue,
                          backgroundColor: const Color(0xFFEDF1FA),
                          borderRadius: BorderRadius.circular(4),
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 24),
        const Text(
          '등급대별 추정 결과',
          style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 6),
        const Text(
          '등급별 예상 정답 수예요. 실제 등급과 다를 수 있어요.',
          style: TextStyle(color: StudentDensityTokens.muted, fontSize: 13),
        ),
        const SizedBox(height: 10),
        Container(
          key: const ValueKey('level-test-grade-chart'),
          padding: const EdgeInsets.all(18),
          decoration: _sheet,
          child: Material(
            color: Colors.transparent,
            child: _EstimatedOvrChart(bands: estimates),
          ),
        ),
      ],
    );
  }
}

class _EstimatedOvrChart extends StatelessWidget {
  const _EstimatedOvrChart({required this.bands});

  final List<LevelTestEstimatedBand> bands;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      const Row(
        children: [
          Text(
            '예상 정답 수',
            style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800),
          ),
          Spacer(),
          Text(
            '0–25문항',
            style: TextStyle(color: StudentDensityTokens.muted, fontSize: 11),
          ),
        ],
      ),
      const SizedBox(height: 10),
      SizedBox(
        key: const ValueKey('level-test-estimated-ovr-line-chart'),
        height: 190,
        child: CustomPaint(painter: _EstimatedOvrChartPainter(bands)),
      ),
      const SizedBox(height: 8),
      ExpansionTile(
        tilePadding: EdgeInsets.zero,
        title: const Text(
          '등급별 정답 수와 점수 범위',
          style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
        ),
        children: [
          for (final band in bands.reversed)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 6),
              child: Row(
                children: [
                  Expanded(child: Text(band.grade)),
                  Expanded(
                    child: Text('${band.expectedCorrect.toStringAsFixed(1)}개'),
                  ),
                  Expanded(
                    flex: 2,
                    child: Text(
                      'OVR ${band.ovrMin}–${band.ovrMax}',
                      textAlign: TextAlign.end,
                    ),
                  ),
                ],
              ),
            ),
        ],
      ),
    ],
  );
}

class _EstimatedOvrChartPainter extends CustomPainter {
  const _EstimatedOvrChartPainter(this.bands);

  final List<LevelTestEstimatedBand> bands;

  @override
  void paint(Canvas canvas, Size size) {
    if (bands.isEmpty) return;
    const left = 24.0;
    const top = 12.0;
    const bottom = 30.0;
    final chartWidth = size.width - left - 8;
    final chartHeight = size.height - top - bottom;
    final grid = Paint()
      ..color = const Color(0xFFE5E5E2)
      ..strokeWidth = 1;
    final line = Paint()
      ..color = _blue
      ..strokeWidth = 3
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    for (final value in const [0, 5, 10, 15, 20, 25]) {
      final y = top + chartHeight * (1 - value / 25);
      canvas.drawLine(Offset(left, y), Offset(size.width - 8, y), grid);
      final tick = TextPainter(
        text: TextSpan(
          text: '$value',
          style: const TextStyle(
            fontSize: 11,
            color: StudentDensityTokens.muted,
          ),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      tick.paint(canvas, Offset(0, y - tick.height / 2));
    }
    final path = Path();
    final divisor = bands.length > 1 ? bands.length - 1 : 1;
    for (var index = 0; index < bands.length; index++) {
      final x = left + chartWidth * index / divisor;
      final y = top + chartHeight * (1 - bands[index].expectedCorrect / 25);
      if (index == 0) {
        path.moveTo(x, y);
      } else {
        path.lineTo(x, y);
      }
    }
    canvas.drawPath(path, line);
    final dot = Paint()..color = _blue;
    for (var index = 0; index < bands.length; index++) {
      final x = left + chartWidth * index / divisor;
      final y = top + chartHeight * (1 - bands[index].expectedCorrect / 25);
      canvas.drawCircle(Offset(x, y), 4, dot);
      final label = TextPainter(
        text: TextSpan(
          text: bands[index].grade.replaceAll('등급', ''),
          style: const TextStyle(
            color: StudentDensityTokens.muted,
            fontSize: 11,
            fontWeight: FontWeight.w700,
          ),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      label.paint(canvas, Offset(x - label.width / 2, size.height - 17));
    }
  }

  @override
  bool shouldRepaint(covariant _EstimatedOvrChartPainter oldDelegate) =>
      oldDelegate.bands != bands;
}
