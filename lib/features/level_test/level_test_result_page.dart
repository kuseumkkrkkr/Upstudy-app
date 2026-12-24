import 'package:flutter/material.dart';
import 'package:s11/shared/services/api/api_client.dart';

/// 레벨 테스트의 일반 결과와 배치 결과를 같은 학생용 리포트 표면으로 표시한다.
/// 필요한 값은 채점 수치 또는 배치 API 결과이며, 홈 이동은 기존 Navigator 흐름을 그대로 사용한다.
class LevelTestResultPage extends StatelessWidget {
  const LevelTestResultPage({
    super.key,
    this.correctCount = 0,
    this.totalCount = 0,
    this.passed = false,
    this.placementResult,
  });

  final int correctCount;
  final int totalCount;
  final bool passed;
  final LevelTestPlacementResult? placementResult;

  /// 필요한 값은 정답 수와 전체 문항 수다.
  /// 0문항 응답에서도 0으로 안전하게 표시해 결과 화면 렌더링을 보장한다.
  double get _percentage {
    if (totalCount == 0) return 0;
    return (correctCount / totalCount) * 100;
  }

  /// 배치 결과 유무에 따라 기존 두 결과 계약을 하나의 시안형 화면으로 분기한다.
  @override
  Widget build(BuildContext context) {
    final placement = placementResult;
    final report = placement == null
        ? _LevelResultReport.standard(
            correctCount: correctCount,
            totalCount: totalCount,
            passed: passed,
            percentage: _percentage,
          )
        : _LevelResultReport.placement(placement);

    return _LevelResultScaffold(report: report);
  }
}

/// HTML 시안의 결과 리포트 구조를 PC의 2열, 모바일의 단일 열로 전환한다.
/// 결과 데이터는 [_LevelResultReport]로 정규화하여 API·일반 시험 흐름이 같은 위젯을 재사용한다.
class _LevelResultScaffold extends StatelessWidget {
  const _LevelResultScaffold({required this.report});

  final _LevelResultReport report;

  /// 필요한 값은 화면 폭과 결과 요약이다.
  /// 780px 이하에서는 읽기 순서를 유지한 단일 열, 그보다 넓으면 요약과 분석을 분리한 2열로 배치한다.
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: _LevelResultTokens.canvas,
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            final compact = constraints.maxWidth <= 780;
            final horizontal = compact ? 18.0 : 42.0;
            final content = ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 1180),
              child: Padding(
                padding: EdgeInsets.fromLTRB(
                  horizontal,
                  compact ? 16 : 28,
                  horizontal,
                  36,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    _ResultTopBar(compact: compact),
                    Expanded(
                      child: SingleChildScrollView(
                        padding: EdgeInsets.only(top: compact ? 12 : 20),
                        child: _ResultBody(report: report, compact: compact),
                      ),
                    ),
                  ],
                ),
              ),
            );
            return Align(alignment: Alignment.topCenter, child: content);
          },
        ),
      ),
    );
  }
}

/// 결과 상단의 제품명과 홈 복귀 동작을 제공한다.
/// 뒤로 가기 대신 기존 결과 흐름과 동일하게 첫 라우트까지 정리해 학습 진입점을 명확히 한다.
class _ResultTopBar extends StatelessWidget {
  const _ResultTopBar({required this.compact});

  final bool compact;

  /// 필요한 값은 현재 Navigator다.
  /// 모든 시험 결과 진입 경로에서 동일한 홈 복귀 계약을 유지한다.
  void _goHome(BuildContext context) {
    Navigator.of(
      context,
    ).pushNamedAndRemoveUntil('/student/dashboard', (route) => false);
  }

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        const Icon(
          Icons.functions_rounded,
          color: _LevelResultTokens.blue,
          size: 25,
        ),
        const SizedBox(width: 8),
        const Expanded(
          child: Text(
            '테스트 결과',
            style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800),
          ),
        ),
        OutlinedButton.icon(
          key: const ValueKey('level-result-home-button'),
          onPressed: () => _goHome(context),
          icon: const Icon(Icons.home_outlined, size: 18),
          label: Text(compact ? '홈' : '학습 홈으로'),
          style: OutlinedButton.styleFrom(
            foregroundColor: _LevelResultTokens.ink,
            minimumSize: Size(0, compact ? 44 : 48),
            side: const BorderSide(color: _LevelResultTokens.line),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
            ),
          ),
        ),
      ],
    );
  }
}

/// 결과 카드·태그 분석·다음 행동을 시안의 읽기 순서로 조합한다.
/// PC와 모바일 모두 같은 데이터이지만 폭에 따라 레이아웃만 달라져 분석 정보가 누락되지 않는다.
class _ResultBody extends StatelessWidget {
  const _ResultBody({required this.report, required this.compact});

  final _LevelResultReport report;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final overview = _ResultOverview(report: report, compact: compact);
    final analysis = _ResultAnalysis(report: report, compact: compact);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          report.isPlacement ? '나의 학습 기준점이\n완성됐어요.' : '이번 테스트를\n완료했어요.',
          style: TextStyle(
            fontSize: compact ? 24 : 32,
            height: 1.22,
            letterSpacing: -.75,
            fontWeight: FontWeight.w800,
            color: _LevelResultTokens.ink,
          ),
        ),
        const SizedBox(height: 12),
        Text(
          report.description,
          style: TextStyle(
            fontSize: compact ? 14 : 16,
            height: 1.55,
            color: _LevelResultTokens.muted,
          ),
        ),
        SizedBox(height: compact ? 14 : 20),
        if (compact) ...[
          overview,
          const SizedBox(height: 14),
          analysis,
        ] else
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(flex: 6, child: overview),
              const SizedBox(width: 18),
              Expanded(flex: 5, child: analysis),
            ],
          ),
        SizedBox(height: compact ? 18 : 24),
        _NextStepCard(report: report, compact: compact),
      ],
    );
  }
}

/// OVR 또는 정답률을 가장 큰 숫자로 표시하고 시험 계약의 부가 수치를 같은 카드에 묶는다.
/// 텍스트 크기는 좁은 화면에서만 줄여 390px에서도 줄바꿈이나 오버플로를 막는다.
class _ResultOverview extends StatelessWidget {
  const _ResultOverview({required this.report, required this.compact});

  final _LevelResultReport report;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const ValueKey('level-result-overview'),
      padding: EdgeInsets.all(compact ? 22 : 30),
      decoration: _LevelResultTokens.cardDecoration(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  report.isPlacement ? '첫 학습 점수 · OVR' : '정답률',
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 16,
                  ),
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(
                  vertical: 5,
                  horizontal: 10,
                ),
                decoration: BoxDecoration(
                  color: const Color(0xFFEFF3FF),
                  borderRadius: BorderRadius.circular(6),
                ),
                child: Text(
                  report.statusLabel,
                  style: const TextStyle(
                    color: _LevelResultTokens.blue,
                    fontWeight: FontWeight.w800,
                    fontSize: 13,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            report.primaryValue,
            style: TextStyle(
              color: _LevelResultTokens.blue,
              fontSize: compact ? 44 : 58,
              fontWeight: FontWeight.w800,
              letterSpacing: -1.5,
            ),
          ),
          if (!report.isPlacement)
            Text(
              report.primaryCaption,
              style: const TextStyle(fontWeight: FontWeight.w700),
            ),
          const SizedBox(height: 12),
          LinearProgressIndicator(
            value: report.accuracy.clamp(0.0, 1.0),
            minHeight: 8,
            borderRadius: BorderRadius.circular(4),
            color: _LevelResultTokens.blue,
            backgroundColor: const Color(0xffedf1fa),
            semanticsLabel: '정답률',
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: Text(
                  report.firstMetricLabel,
                  style: const TextStyle(color: _LevelResultTokens.muted),
                ),
              ),
              Text(
                report.firstMetricValue,
                style: const TextStyle(fontWeight: FontWeight.w800),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: Text(
                  report.secondMetricLabel,
                  style: const TextStyle(color: _LevelResultTokens.muted),
                ),
              ),
              Text(
                report.secondMetricValue,
                style: const TextStyle(fontWeight: FontWeight.w800),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _ResultAnalysis extends StatelessWidget {
  const _ResultAnalysis({required this.report, required this.compact});

  final _LevelResultReport report;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const ValueKey('level-result-analysis'),
      padding: EdgeInsets.all(compact ? 20 : 26),
      decoration: _LevelResultTokens.cardDecoration(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            report.isPlacement ? 'OVR 배정 결과' : '학습 제안',
            style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800),
          ),
          if (report.weakTags.isNotEmpty) ...[
            const SizedBox(height: 16),
            _TagGroup(title: '먼저 복습할 단원', tags: report.weakTags),
          ],
          if (report.strongTags.isNotEmpty) ...[
            const SizedBox(height: 16),
            _TagGroup(title: '잘하는 단원', tags: report.strongTags, positive: true),
          ],
          const SizedBox(height: 14),
          Row(
            children: [
              const Icon(Icons.verified_outlined, size: 19),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  report.confidenceCopy,
                  style: const TextStyle(
                    fontSize: 13,
                    height: 1.35,
                    color: _LevelResultTokens.muted,
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _NextStepCard extends StatelessWidget {
  const _NextStepCard({required this.report, required this.compact});

  final _LevelResultReport report;
  final bool compact;

  void _goHome(BuildContext context) {
    Navigator.of(
      context,
    ).pushNamedAndRemoveUntil('/student/dashboard', (route) => false);
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: EdgeInsets.all(compact ? 20 : 26),
      decoration: _LevelResultTokens.cardDecoration(),
      child: compact
          ? Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: _content(context, stacked: true),
            )
          : Row(children: _content(context, stacked: false)),
    );
  }

  /// 필요한 값은 화면 폭과 홈 이동 콜백이다.
  /// 모바일에서는 설명과 버튼을 세로로, PC에서는 같은 행의 명확한 CTA로 구성한다.
  List<Widget> _content(BuildContext context, {required bool stacked}) {
    final copy = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          report.nextTitle,
          style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 4),
        Text(
          report.nextDescription,
          style: const TextStyle(fontSize: 13, color: _LevelResultTokens.muted),
        ),
      ],
    );
    final button = FilledButton.icon(
      key: const ValueKey('level-result-next-button'),
      onPressed: () => _goHome(context),
      icon: const Icon(Icons.arrow_forward_rounded),
      label: const Text('학습 홈에서 이어가기'),
      style: FilledButton.styleFrom(
        backgroundColor: const Color(0xff1f50ed),
        foregroundColor: Colors.white,
        minimumSize: Size(0, compact ? 50 : 52),
        padding: const EdgeInsets.symmetric(horizontal: 18),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    );
    if (stacked) return [copy, const SizedBox(height: 18), button];
    return [Expanded(child: copy), const SizedBox(width: 20), button];
  }
}

/// 흑백 결과 화면에 필요한 상태·태그·보조 문구를 두 API 계약에서 계산한다.
/// 서버 값은 그대로 보존하고 표현만 이 모델에서 통일해 UI 분기를 간결하게 유지한다.
class _LevelResultReport {
  const _LevelResultReport._({
    required this.isPlacement,
    required this.primaryValue,
    required this.primaryCaption,
    required this.statusLabel,
    required this.firstMetricLabel,
    required this.firstMetricValue,
    required this.secondMetricLabel,
    required this.secondMetricValue,
    required this.accuracy,
    required this.description,
    required this.confidenceCopy,
    required this.strongTags,
    required this.weakTags,
    required this.nextTitle,
    required this.nextDescription,
  });

  factory _LevelResultReport.standard({
    required int correctCount,
    required int totalCount,
    required bool passed,
    required double percentage,
  }) {
    return _LevelResultReport._(
      isPlacement: false,
      primaryValue: '${percentage.toStringAsFixed(0)}%',
      primaryCaption: '$correctCount / $totalCount 문항 정답',
      statusLabel: passed ? 'PASS' : 'REVIEW',
      firstMetricLabel: '정답률',
      firstMetricValue: '${percentage.toStringAsFixed(1)}%',
      secondMetricLabel: '결과',
      secondMetricValue: passed ? '통과' : '복습 추천',
      accuracy: percentage / 100,
      description: passed
          ? '현재 단원의 핵심 개념을 안정적으로 이해하고 있어요.'
          : '틀린 문항을 복습하면 다음 학습을 더 단단하게 시작할 수 있어요.',
      confidenceCopy: '다음 학습 전에 헷갈렸던 문제의 풀이를 한 번 더 확인해 보세요.',
      strongTags: const [],
      weakTags: const [],
      nextTitle: passed ? '다음 학습으로 넘어갈 준비가 됐어요.' : '복습부터 차근차근 이어가 볼까요?',
      nextDescription: '학습 홈에서 코스와 복습 과제를 확인하세요.',
    );
  }

  factory _LevelResultReport.placement(LevelTestPlacementResult result) {
    final confidence = (result.confidence * 100).round();
    final correctCount = (result.recentAccuracy * 25).round();
    return _LevelResultReport._(
      isPlacement: true,
      primaryValue: result.ovr > 0
          ? result.ovr.toStringAsFixed(result.ovr == result.ovr.round() ? 0 : 1)
          : '--',
      primaryCaption: '레벨 테스트로 배정된 첫 OVR',
      statusLabel: '배정 완료',
      firstMetricLabel: '정답 수',
      firstMetricValue: '$correctCount / 25',
      secondMetricLabel: '제한 시간',
      secondMetricValue: '30분',
      accuracy: result.recentAccuracy,
      description: '25문항의 전체 답안을 한 번에 채점해 첫 OVR을 배정했습니다.',
      confidenceCopy: '측정 신뢰도 $confidence%',
      strongTags: result.strongTags,
      weakTags: result.weakTags,
      nextTitle: result.weakTags.isEmpty ? '다음 학습을 시작해요' : '복습할 단원부터 다시 풀어봐요',
      nextDescription: '학습 홈으로 돌아가 원하는 학습을 시작하세요.',
    );
  }

  final bool isPlacement;
  final String primaryValue;
  final String primaryCaption;
  final String statusLabel;
  final String firstMetricLabel;
  final String firstMetricValue;
  final String secondMetricLabel;
  final String secondMetricValue;
  final double accuracy;
  final String description;
  final String confidenceCopy;
  final List<Map<String, dynamic>> strongTags;
  final List<Map<String, dynamic>> weakTags;
  final String nextTitle;
  final String nextDescription;
}

/// 태그 평점 목록을 간결한 흑백 배지로 표현한다.
/// 태그 값이 없거나 형식이 달라도 안전한 텍스트로 변환해 서버 응답 오류가 화면을 막지 않게 한다.
class _TagGroup extends StatelessWidget {
  const _TagGroup({
    required this.title,
    required this.tags,
    this.positive = false,
  });

  final String title;
  final List<Map<String, dynamic>> tags;
  final bool positive;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title,
          style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 9),
        Wrap(
          spacing: 7,
          runSpacing: 7,
          children: tags
              .map((tag) {
                final label = (tag['tag'] ?? '학습 태그').toString();
                final correct = tag['correct'];
                final count = tag['attempts'];
                return Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 7,
                  ),
                  decoration: BoxDecoration(
                    color: positive
                        ? const Color(0xFFF2F3F5)
                        : const Color(0xFFEFF3FF),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    correct is num && count is num
                        ? '$label   $correct/$count'
                        : label,
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w800,
                      color: positive
                          ? _LevelResultTokens.ink
                          : _LevelResultTokens.blue,
                    ),
                  ),
                );
              })
              .toList(growable: false),
        ),
      ],
    );
  }
}

abstract final class _LevelResultTokens {
  static const canvas = Color(0xfff5f7fb);
  static const ink = Color(0xff151922);
  static const muted = Color(0xff586475);
  static const line = Color(0xffe5e9f1);
  static const blue = Color(0xff1f50ed);
  static BoxDecoration cardDecoration() => BoxDecoration(
    color: Colors.white,
    borderRadius: BorderRadius.circular(16),
    border: Border.all(color: line),
  );
}
