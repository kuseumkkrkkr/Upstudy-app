import 'dart:async';

import 'package:flutter/material.dart';

import 'package:s11/sessions/course/session/course_learning_page.dart';
import 'package:s11/shared/business/repositories/activity_store.dart';
import 'package:s11/shared/data/models/course.dart';
import 'package:s11/shared/services/api/course_service.dart';
import 'package:s11/shared/ui/drawer/app_drawer.dart';
import 'package:s11/shared/ui/ios26/ios26_chrome.dart';
import 'package:s11/shared/ui/student_density/student_density.dart';
import 'package:s11/shared/ui/student_density/student_top_navigation.dart';

/// HTML 시안의 코스 상세 구조와 실제 수강 상태를 결합하는 화면이다.
class CourseDetailPage extends StatefulWidget {
  const CourseDetailPage({super.key, required this.course});

  final Course course;

  /// 필요한 변수는 최초 코스 요약이다.
  /// 요약을 즉시 표시하고 서버 상세를 덮어쓸 상태 객체를 생성한다.
  @override
  State<CourseDetailPage> createState() => _CourseDetailPageState();
}

class _CourseDetailPageState extends State<CourseDetailPage> {
  late Course _course;
  bool _loadingCourse = false;
  bool _enrolling = false;

  /// 필요한 변수는 최초 코스와 코스 식별자다.
  /// 화면 조회 활동을 비동기로 남기고 유닛이 없을 때만 로딩 표시와 함께 상세를 조회한다.
  @override
  void initState() {
    super.initState();
    _course = widget.course;
    unawaited(
      ActivityStore.recordCourseView(
        courseId: widget.course.id,
        courseNumber: (widget.course.id.hashCode & 0xFFFF).toString(),
        screen: 'detail',
      ).catchError((_) {}),
    );
    unawaited(_loadCourseDetail(showLoading: _course.units.isEmpty));
  }

  /// 필요한 변수는 코스 ID와 로딩 표시 여부다.
  /// 최신 상세를 한 번 조회해 등록·완료·유닛 상태를 화면의 단일 코스 객체에 반영한다.
  Future<void> _loadCourseDetail({bool showLoading = true}) async {
    if (showLoading && mounted) setState(() => _loadingCourse = true);
    try {
      final full = _course.isEnrolled
          ? await CourseService.fetchLearningCourse(widget.course.id)
          : await CourseService.fetchCourse(widget.course.id);
      if (!mounted) return;
      setState(
        () => _course = _course.isEnrolled && !full.isEnrolled
            ? full.copyWith(
                progress: _course.progress,
                progressDetail: _course.progressDetail,
                status: _course.status,
              )
            : full,
      );
    } catch (_) {
      if (mounted && _course.units.isEmpty) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: const Text('코스 정보를 불러오지 못했어요.'),
            action: SnackBarAction(
              label: '다시 시도',
              onPressed: () => _loadCourseDetail(),
            ),
          ),
        );
      }
    } finally {
      if (mounted && showLoading) setState(() => _loadingCourse = false);
    }
  }

  /// 필요한 변수는 현재 코스의 등록·완료·데모 상태다.
  /// 등록된 코스는 즉시 학습으로 이동하고 미등록 코스만 등록 API를 한 번 호출한다.
  Future<void> _enrollAndGo() async {
    if (_course.isDemo || _course.isCompleted || _enrolling) return;
    if (_course.isEnrolled) {
      await Navigator.of(context).push(
        MaterialPageRoute(builder: (_) => CourseLearningPage(course: _course)),
      );
      if (mounted) await _loadCourseDetail(showLoading: false);
      return;
    }
    setState(() => _enrolling = true);
    try {
      final enrolled = await CourseService.enroll(_course.id);
      if (!mounted) return;
      setState(() => _course = enrolled);
      await Navigator.of(context).push(
        MaterialPageRoute(builder: (_) => CourseLearningPage(course: enrolled)),
      );
      if (mounted) await _loadCourseDetail(showLoading: false);
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('수강 신청에 실패했습니다.')));
    } finally {
      if (mounted) setState(() => _enrolling = false);
    }
  }

  /// 필요한 변수는 첫 코스 유닛과 현재 화면 문맥이다.
  /// 등록 전 미리보기에서는 서버 상태를 변경하지 않고 첫 학습 구성만 대화상자로 보여준다.
  void _showPreview() {
    final first = _course.units.isEmpty ? null : _course.units.first;
    showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('코스 미리보기'),
        content: Text(
          first == null
              ? '공개된 학습 구성이 아직 없습니다.'
              : '${first.title}\n${_unitSubtitle(first)}',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(),
            child: const Text('닫기'),
          ),
        ],
      ),
    );
  }

  /// 필요한 변수는 최신 코스와 화면 폭이다.
  /// HTML의 제목·행동·4분할 지표·학습 흐름·정보 순서를 데스크톱과 모바일에 그대로 배치한다.
  @override
  Widget build(BuildContext context) {
    final course = _course;
    final completed = course.isCompleted;
    final canStart = !course.isDemo && !completed;
    final actionLabel = completed
        ? '완료한 코스 · 미리보기'
        : course.isEnrolled
        ? '코스 계속하기'
        : '코스 등록';
    return Scaffold(
      key: const ValueKey('course-detail-screen'),
      backgroundColor: StudentDensityTokens.background,
      drawer: const AppDrawer(),
      body: SafeArea(
        child: Column(
          children: [
            Builder(
              builder: (context) => Ios26TopBar(
                brandColor: StudentDensityTokens.dark,
                onMenu: () => Scaffold.of(context).openDrawer(),
                onTitleTap: () => Navigator.of(context).pushNamedAndRemoveUntil(
                  '/student/dashboard',
                  (route) => false,
                ),
                showLevelIndicator: false,
                items: studentTopNavItems(
                  context,
                  active: StudentTopDestination.courses,
                ),
              ),
            ),
            Expanded(
              child: _loadingCourse
                  ? const Center(child: CircularProgressIndicator())
                  : SingleChildScrollView(
                      child: StudentDensityPage(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            _DetailHeading(
                              course: course,
                              actionLabel: actionLabel,
                              actionEnabled: canStart,
                              enrolling: _enrolling,
                              onAction: _enrollAndGo,
                              onPreview: _showPreview,
                            ),
                            const SizedBox(height: 16),
                            _MetricGrid(course: course),
                            const SizedBox(height: 14),
                            LayoutBuilder(
                              builder: (context, constraints) {
                                final mobile = constraints.maxWidth <= 780;
                                final flow = _LearningFlow(course: course);
                                final info = _CourseInfo(course: course);
                                if (mobile) {
                                  return Column(
                                    children: [
                                      flow,
                                      const SizedBox(height: 14),
                                      info,
                                    ],
                                  );
                                }
                                return IntrinsicHeight(
                                  child: Row(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.stretch,
                                    children: [
                                      Expanded(flex: 7, child: flow),
                                      const SizedBox(width: 14),
                                      Expanded(flex: 3, child: info),
                                    ],
                                  ),
                                );
                              },
                            ),
                            const SizedBox(height: 40),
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
}

class _DetailHeading extends StatelessWidget {
  const _DetailHeading({
    required this.course,
    required this.actionLabel,
    required this.actionEnabled,
    required this.enrolling,
    required this.onAction,
    required this.onPreview,
  });

  final Course course;
  final String actionLabel;
  final bool actionEnabled;
  final bool enrolling;
  final VoidCallback onAction;
  final VoidCallback onPreview;

  /// 필요한 변수는 코스 제목·설명·행동 상태와 화면 폭이다.
  /// 데스크톱은 행동을 제목 우측에, 모바일은 제목 아래 두 개의 전체 폭 버튼으로 표시한다.
  @override
  Widget build(BuildContext context) {
    final mobile = MediaQuery.sizeOf(context).width <= 780;
    final description = course.description.trim().isEmpty
        ? '아래에서 학습 순서를 확인하세요.'
        : course.description;
    final copy = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          course.isCompleted
              ? '학습 완료'
              : course.isEnrolled
              ? '수강 중'
              : '코스 소개',
          style: const TextStyle(
            color: Color(0xff1f50ed),
            fontWeight: FontWeight.bold,
          ),
        ),
        const SizedBox(height: 8),
        Text(
          course.title,
          style: TextStyle(
            fontSize: mobile ? 26 : 36,
            height: 1.25,
            letterSpacing: -.8,
            fontWeight: FontWeight.w900,
            color: StudentDensityTokens.ink,
          ),
        ),
        const SizedBox(height: 8),
        Text(
          description,
          style: TextStyle(
            fontSize: mobile ? 15 : 16,
            color: StudentDensityTokens.muted,
          ),
        ),
      ],
    );
    final buttons = mobile
        ? Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const SizedBox(height: 16),
              _DetailButton(
                label: actionLabel,
                dark: true,
                busy: enrolling,
                onPressed: actionEnabled ? onAction : onPreview,
              ),
              const SizedBox(height: 8),
              _DetailButton(label: '미리보기', onPressed: onPreview),
            ],
          )
        : Row(
            children: [
              _DetailButton(
                label: actionLabel,
                dark: true,
                busy: enrolling,
                onPressed: actionEnabled ? onAction : onPreview,
              ),
              const SizedBox(width: 10),
              _DetailButton(label: '미리보기', onPressed: onPreview),
            ],
          );
    if (mobile) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [copy, buttons],
      );
    }
    return Row(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        Expanded(child: copy),
        buttons,
      ],
    );
  }
}

class _DetailButton extends StatelessWidget {
  const _DetailButton({
    required this.label,
    required this.onPressed,
    this.dark = false,
    this.busy = false,
  });

  final String label;
  final VoidCallback onPressed;
  final bool dark;
  final bool busy;

  /// 필요한 변수는 버튼 문구·강조 상태·로딩 상태다.
  /// HTML의 44px 캡슐 행동을 흑백 표면과 1px 테두리로 재현한다.
  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 44,
      child: FilledButton(
        onPressed: busy ? null : onPressed,
        style: FilledButton.styleFrom(
          backgroundColor: dark ? const Color(0xff1f50ed) : Colors.white,
          foregroundColor: dark ? Colors.white : StudentDensityTokens.ink,
          disabledBackgroundColor: StudentDensityTokens.dark,
          side: dark
              ? BorderSide.none
              : const BorderSide(color: StudentDensityTokens.line),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.zero),
          padding: const EdgeInsets.symmetric(horizontal: 20),
        ),
        child: busy
            ? const SizedBox.square(
                dimension: 17,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: Colors.white,
                ),
              )
            : Text(label, style: const TextStyle(fontWeight: FontWeight.w800)),
      ),
    );
  }
}

class _MetricGrid extends StatelessWidget {
  const _MetricGrid({required this.course});

  final Course course;

  @override
  Widget build(BuildContext context) {
    final progress = course.isCompleted ? 1.0 : course.progress.clamp(0.0, 1.0);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Wrap(
          spacing: 12,
          runSpacing: 6,
          children: [
            if (course.level.isNotEmpty) Text(course.level),
            if (course.duration.isNotEmpty) Text('예상 시간 ${course.duration}'),
            if (course.isEnrolled) Text('학습 진도 ${(progress * 100).round()}%'),
          ],
        ),
        if (course.isEnrolled) ...[
          const SizedBox(height: 10),
          LinearProgressIndicator(
            value: progress,
            color: const Color(0xff1f50ed),
            backgroundColor: const Color(0xffe8ebf2),
          ),
        ],
      ],
    );
  }
}

class _LearningFlow extends StatelessWidget {
  const _LearningFlow({required this.course});

  final Course course;

  /// 필요한 변수는 코스 유닛 목록과 화면 폭이다.
  /// 최대 네 개의 대표 모듈을 HTML의 첫 행 강조 목록으로 표시한다.
  @override
  Widget build(BuildContext context) {
    final mobile = MediaQuery.sizeOf(context).width <= 780;
    final units = course.units;
    return StudentDensitySurface(
      radius: mobile ? 24 : 28,
      padding: EdgeInsets.all(mobile ? 20 : 20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const Expanded(
                child: Text(
                  '학습 흐름',
                  style: TextStyle(fontSize: 23, fontWeight: FontWeight.w900),
                ),
              ),
              _Pill('${course.units.length}단계'),
            ],
          ),
          const SizedBox(height: 14),
          if (units.isEmpty) const Text('아직 공개된 학습 단계가 없어요.'),
          for (var index = 0; index < units.length; index++) ...[
            _UnitRow(
              unit: units[index],
              index: index,
              active:
                  !course.isCompleted &&
                  units[index].status == CourseUnitStatus.active,
            ),
            if (index != units.length - 1) const SizedBox(height: 8),
          ],
        ],
      ),
    );
  }
}

class _UnitRow extends StatelessWidget {
  const _UnitRow({
    required this.unit,
    required this.index,
    required this.active,
  });

  final CourseUnit unit;
  final int index;
  final bool active;

  /// 필요한 변수는 유닛·순번·강조 여부다.
  /// 첫 학습만 검은 배경과 재생 아이콘을 사용하고 나머지는 흰 테두리 행으로 표시한다.
  @override
  Widget build(BuildContext context) {
    return Container(
      constraints: const BoxConstraints(minHeight: 72),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: active ? StudentDensityTokens.dark : Colors.white,
        border: active ? null : Border.all(color: StudentDensityTokens.line),
        borderRadius: BorderRadius.zero,
      ),
      child: Row(
        children: [
          Container(
            width: 48,
            height: 48,
            decoration: BoxDecoration(
              color: active ? Colors.white : StudentDensityTokens.surfaceMuted,
              border: Border.all(color: StudentDensityTokens.line),
              borderRadius: BorderRadius.zero,
            ),
            alignment: Alignment.center,
            child: active
                ? const Icon(
                    Icons.play_arrow_rounded,
                    size: 30,
                    color: StudentDensityTokens.ink,
                  )
                : const Text(
                    '·',
                    style: TextStyle(fontWeight: FontWeight.w900),
                  ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '${(index + 1).toString().padLeft(2, '0')} · ${unit.title}',
                  style: TextStyle(
                    color: active ? Colors.white : StudentDensityTokens.ink,
                    fontSize: 17,
                    fontWeight: FontWeight.w900,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  _unitSubtitle(unit),
                  style: TextStyle(
                    color: active ? Colors.white60 : StudentDensityTokens.muted,
                    fontSize: 12,
                  ),
                ),
              ],
            ),
          ),
          Icon(
            Icons.chevron_right_rounded,
            color: active ? Colors.white : StudentDensityTokens.ink,
          ),
        ],
      ),
    );
  }
}

class _CourseInfo extends StatelessWidget {
  const _CourseInfo({required this.course});

  final Course course;

  /// 필요한 변수는 코스 태그와 학년·과목 메타다.
  /// HTML 오른쪽 정보 카드의 설명·태그·runtime 안내를 작은 세로 묶음으로 표시한다.
  @override
  Widget build(BuildContext context) {
    final tags = course.focusTags.isEmpty
        ? const <String>[]
        : course.focusTags
              .take(4)
              .map((tag) => tag.startsWith('#') ? tag : '#$tag')
              .toList();
    return StudentDensitySurface(
      radius: 28,
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            '코스 정보',
            style: TextStyle(fontSize: 23, fontWeight: FontWeight.w900),
          ),
          const SizedBox(height: 14),
          Wrap(
            spacing: 7,
            runSpacing: 7,
            children: [for (final tag in tags) _Pill(tag)],
          ),
          const SizedBox(height: 18),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: StudentDensityTokens.surfaceMuted,
              border: Border.all(color: StudentDensityTokens.line),
              borderRadius: BorderRadius.zero,
            ),
            child: const Text(
              '코스에서 학습을 마치면 내 진도에 반영돼요.',
              style: TextStyle(
                fontSize: 14,
                height: 1.45,
                color: StudentDensityTokens.muted,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _Pill extends StatelessWidget {
  const _Pill(this.label);

  final String label;

  /// 필요한 변수는 짧은 상태 문구다.
  /// 흐름 수와 태그를 동일한 연회색 캡슐로 표시한다.
  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
      decoration: BoxDecoration(
        color: StudentDensityTokens.surfaceMuted,
        border: Border.all(color: StudentDensityTokens.line),
        borderRadius: BorderRadius.zero,
      ),
      child: Text(
        label,
        style: const TextStyle(
          fontSize: 10,
          color: StudentDensityTokens.muted,
          fontWeight: FontWeight.w800,
        ),
      ),
    );
  }
}

/// 필요한 변수는 코스 유닛의 상세 type과 설정값이다.
/// 교재·문제·레벨 테스트·시험을 HTML 목록의 짧은 보조 문구로 변환한다.
String _unitSubtitle(CourseUnit unit) {
  final detail = unit.detail;
  final type = detail is Map
      ? detail['type']?.toString() ?? unit.type
      : unit.type;
  String label(String name, String key, String suffix) {
    final value = detail is Map ? detail[key] : null;
    return value == null ? name : '$name · $value$suffix';
  }

  return switch (type) {
    'textbook_view' => label('교재', 'min_minutes', '분 이상'),
    'problem_solve' => label('문제 풀이', 'question_count', '문항'),
    'level_test' => label('레벨 테스트', 'pass_rate', '% 이상'),
    'exam_solve' => label('시험', 'question_count', '문항'),
    _ => '학습 단계',
  };
}
