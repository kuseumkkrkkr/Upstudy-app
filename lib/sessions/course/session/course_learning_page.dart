import 'dart:async';
import 'package:flutter/material.dart';
import 'package:s11/shared/services/math_lab.dart';

import 'package:s11/shared/data/models/course.dart';
import 'package:s11/shared/data/models/course_module_config.dart';
import 'package:s11/shared/business/repositories/activity_store.dart';
import 'package:s11/shared/services/api/course_service.dart';
import 'package:s11/shared/services/api/api_client.dart';
import 'package:s11/sessions/course/ui/widgets/level_test_widget.dart';
import 'package:s11/sessions/tryout_solve/legacy_entry/tryout.dart';
import 'package:s11/sessions/exam_paper/session/exam_paper_page.dart';
import 'package:s11/sessions/course/ui/course_catalog_page.dart';

import 'package:s11/shared/ui/drawer/app_drawer.dart';
import 'package:s11/shared/ui/ios26/ios26_chrome.dart';
import 'package:s11/shared/ui/student_density/student_density.dart';
import 'package:s11/shared/ui/student_density/student_top_navigation.dart';
import 'teacher_course_textbook_reader_page.dart';

const _blue = Color(0xff1f50ed);
const _soft = Color(0xffeff4ff);
const _muted = Color(0xff586475);
const _ink = Color(0xff151922);
const _border = Color(0xffe5e9f1);

int _courseNumber(Course course) => course.id.hashCode & 0xFFFF;

/// 필요한 변수는 숫자 또는 문자열 형태로 온 서버 값과 기본값이다.
/// 작동 원리: 비정상 값을 기본값으로 바꾸고 음수 시간을 막아 화면 계산이 안전하게 유지되도록 한다.
int _runtimeSeconds(dynamic value, {int fallback = 0}) {
  final parsed = value is num ? value.toInt() : int.tryParse('$value');
  return parsed == null || parsed < 0 ? fallback : parsed;
}

/// 필요한 변수는 코스의 진행 상태에 저장된 교재 열람·문제 풀이 시간이다.
/// 작동 원리: 서로 다른 모듈 유형의 누적 초를 안전하게 더해 현재 코스의 실제 학습 시간을 만든다.
int _courseElapsedSeconds(Course course) {
  final state = course.progressDetail;
  var total = 0;
  final textbookViews = state['textbook_view'];
  if (textbookViews is Map) {
    for (final entry in textbookViews.values) {
      if (entry is Map) {
        total += _runtimeSeconds(entry['total_open_seconds']);
      }
    }
  }
  final moduleResults = state['module_results'];
  if (moduleResults is Map) {
    for (final result in moduleResults.values) {
      if (result is Map) {
        total += _runtimeSeconds(result['latest_elapsed_seconds']);
      }
    }
  }
  return total;
}

/// 필요한 변수는 초 단위의 누적 학습 시간이다.
/// 작동 원리: 서버가 보관한 시간을 0 이상으로 보정한 뒤 화면에서 읽기 쉬운 시:분:초로 변환한다.
String _formatCourseElapsedTime(int seconds) {
  final safeSeconds = seconds < 0 ? 0 : seconds;
  final hours = safeSeconds ~/ 3600;
  final minutes = (safeSeconds % 3600) ~/ 60;
  final remainingSeconds = safeSeconds % 60;
  if (hours > 0) {
    return '${hours.toString().padLeft(2, '0')}:${minutes.toString().padLeft(2, '0')}:${remainingSeconds.toString().padLeft(2, '0')}';
  }
  return '${minutes.toString().padLeft(2, '0')}:${remainingSeconds.toString().padLeft(2, '0')}';
}

/// 필요한 변수는 활성 단원의 상세 정보와 코스 태그·제목이다.
/// 작동 원리: 단원에 명시된 주제를 우선 표시하고, 없을 때만 코스 태그와 제목 순으로 자연스럽게 대체한다.
String _currentLearningTopic(Course course, CourseUnit? unit) {
  final detail = unit?.detail;
  if (detail is Map) {
    for (final key in const ['topic', 'section_title', 'subject', 'category']) {
      final value = detail[key]?.toString().trim() ?? '';
      if (value.isNotEmpty) return value;
    }
  }
  if (course.focusTags.isNotEmpty && course.focusTags.first.trim().isNotEmpty) {
    return course.focusTags.first.trim();
  }
  return course.title.trim().isNotEmpty ? course.title.trim() : '학습 과정';
}

/// 필요한 변수는 코스의 레벨·기간·유형·집중 태그다.
/// 작동 원리: 서버가 실제로 제공한 값만 중복 없이 모아 화면 문맥 라벨로 사용하며,
/// 특정 학년이나 과목을 임의로 채우지 않는다.
List<String> _courseContextLabels(Course course, {int limit = 4}) {
  final labels = <String>[];
  void add(String value) {
    final normalized = value.trim();
    if (normalized.isNotEmpty && !labels.contains(normalized)) {
      labels.add(normalized);
    }
  }

  add(course.level);
  add(course.duration);
  for (final type in course.types) {
    add(type);
  }
  for (final tag in course.focusTags) {
    add(tag);
  }
  return labels.take(limit).toList(growable: false);
}

/// 필요한 변수는 코스 설명·제목·단원 수다.
/// 작동 원리: 서버 설명을 우선 사용하고 설명이 없을 때만 현재 코스의 실제 단원 수로
/// 짧은 대체 문구를 만들어 다른 코스의 내용이 섞이지 않게 한다.
String _courseDisplaySummary(Course course) {
  final description = course.description.trim();
  if (description.isNotEmpty) return description;
  if (course.units.isNotEmpty) return '${course.units.length}단계로 구성된 학습 코스';
  return '${course.title} 학습 코스';
}

int _currentCourseUnitIndex(Course course) {
  if (course.isCompleted) return -1;
  return course.units.indexWhere(
    (unit) => unit.status == CourseUnitStatus.active,
  );
}

/// 필요한 변수는 미션 행동명과 미션 상세 유형이다.
/// 작동 원리: 서버가 제공한 행동명을 우선하고 비어 있을 때만 모듈 종류에 맞는
/// 일반 행동명을 사용해 모든 미션을 교재로 오인하지 않게 한다.
String _missionActionLabel(CourseUnitMission? mission) {
  if (mission == null) return '학습 준비 중';
  final explicit = mission.actionLabel.trim();
  if (explicit.isNotEmpty && explicit != '시작') return explicit;
  final detail = mission.detail;
  final type = detail is Map ? detail['type']?.toString() ?? '' : '';
  switch (type) {
    case 'textbook_view':
      return '교재 이어보기';
    case 'problem_solve':
      return '문제 풀기';
    case 'exam_solve':
      return '시험 시작';
    case 'level_test':
      return '레벨 테스트';
    default:
      return explicit.isEmpty ? '학습 시작' : explicit;
  }
}

class CourseLearningPage extends StatefulWidget {
  const CourseLearningPage({
    super.key,
    required this.course,
    this.courseLoader,
  });

  final Course course;
  final Future<Course> Function(String courseId)? courseLoader;

  @override
  State<CourseLearningPage> createState() => _CourseLearningPageState();
}

class _CourseLearningPageState extends State<CourseLearningPage> {
  final Set<int> _expandedUnits = {};
  late Course _course;
  bool _loadingCourse = false;

  @override
  void initState() {
    super.initState();
    _course = widget.course;
    _expandCurrentUnit(_course);
    unawaited(_loadCourseDetail(showLoading: _course.units.isEmpty));
    final number = _courseNumber(widget.course);
    unawaited(
      ActivityStore.recordCourseView(
        courseId: widget.course.id,
        courseNumber: number > 0 ? number.toString() : widget.course.id,
        screen: 'learning',
      ).catchError((_) {}),
    );
  }

  Future<void> _loadCourseDetail({bool showLoading = true}) async {
    if (showLoading) setState(() => _loadingCourse = true);
    try {
      final loader = widget.courseLoader ?? CourseService.fetchLearningCourse;
      final full = await loader(widget.course.id);
      if (!mounted) return;
      setState(() {
        _course = full;
        _expandCurrentUnit(full);
      });
    } catch (_) {
      if (mounted)
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: const Text('진도를 새로 불러오지 못했어요.'),
            action: SnackBarAction(
              label: '다시 시도',
              onPressed: () => _loadCourseDetail(),
            ),
          ),
        );
    } finally {
      if (mounted && showLoading) setState(() => _loadingCourse = false);
    }
  }

  void _toggleUnit(int index) {
    setState(() {
      if (_expandedUnits.contains(index)) {
        _expandedUnits.remove(index);
      } else {
        _expandedUnits.add(index);
      }
    });
  }

  /// 필요 변수: 최신 [course]의 유닛 상태를 사용한다.
  /// 작동 원리: 진행 중인 유닛을 우선 펼치고, 없으면 첫 수강 가능 유닛을 열어 현재 위치를 즉시 보여준다.
  void _expandCurrentUnit(Course course) {
    if (course.units.isEmpty) return;
    var index = course.units.indexWhere(
      (unit) => unit.status == CourseUnitStatus.active,
    );
    if (index < 0) {
      index = course.units.indexWhere(
        (unit) => unit.status != CourseUnitStatus.locked,
      );
    }
    if (index >= 0) _expandedUnits.add(index);
  }

  Future<void> _handleMissionTap(
    CourseUnit unit,
    CourseUnitMission mission,
  ) async {
    if (unit.status == CourseUnitStatus.locked) return;
    final detail = mission.detail;
    if (detail is Map && detail['type'] == 'textbook_view') {
      final bookId = detail['textbook_id']?.toString() ?? '';
      final from = _safeInt(detail['page_from'], fallback: 1);
      final to = _safeInt(detail['page_to'], fallback: from);
      final minMinutes = _safeInt(detail['min_minutes'], fallback: 0);
      final enforceMinMinutes = detail['enforce_min_minutes'] == true;
      final moduleId = _resolveModuleId(
        detail,
        _course.id,
        bookId,
        from,
        to,
        mission.title,
      );
      await Navigator.of(context).push(
        MaterialPageRoute(
          builder: (_) => TeacherCourseTextbookReaderPage(
            courseId: widget.course.id,
            moduleId: moduleId,
            textbookId: bookId,
            pageFrom: from,
            pageTo: to,
            minMinutes: minMinutes,
            enforceMinMinutes: enforceMinMinutes,
          ),
        ),
      );
      if (mounted) {
        unawaited(_loadCourseDetail(showLoading: false));
      }
      return;
    }
    if (detail is Map && detail['type'] == 'problem_solve') {
      _startProblemSolve(unit, detail);
      return;
    }
    if (detail is Map && detail['type'] == 'exam_solve') {
      _startExamSolve(unit, detail);
      return;
    }
    if (detail is Map && detail['type'] == 'level_test') {
      _startLevelTest(unit, detail);
      return;
    }
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('${unit.title} · ${mission.title} 학습을 시작합니다.')),
    );
  }

  int _safeInt(dynamic value, {required int fallback}) {
    try {
      if (value == null) return fallback;
      if (value is int) return value;
      if (value is num) return value.toInt();
      final parsed = int.tryParse(value.toString());
      return parsed ?? fallback;
    } catch (_) {
      return fallback;
    }
  }

  String _resolveModuleId(
    Map detail,
    String courseId,
    String textbookId,
    int pageFrom,
    int pageTo,
    String missionTitle,
  ) {
    final direct = detail['module_id']?.toString().trim();
    if (direct != null && direct.isNotEmpty) return direct;
    final detailId = detail['moduleId']?.toString().trim();
    if (detailId != null && detailId.isNotEmpty) return detailId;
    final mission = detail['mission_id']?.toString().trim();
    if (mission != null && mission.isNotEmpty) return mission;
    return '${courseId}_${textbookId}_${pageFrom}_${pageTo}_${missionTitle.hashCode}';
  }

  Future<void> _startProblemSolve(CourseUnit unit, Map detail) async {
    final scaffold = ScaffoldMessenger.of(context);
    final navigator = Navigator.of(context);
    try {
      final moduleId =
          (detail['id'] ?? detail['module_id'] ?? detail['moduleId'] ?? '')
              .toString();
      final problems = moduleId.isNotEmpty
          ? await ApiClient.instance.loadCourseProblemSolve(
              courseId: _course.id,
              moduleId: moduleId,
            )
          : await ApiClient.instance.fetchUnitProblems(
              courseId: _course.id,
              unitIndex: _course.units.indexOf(unit),
            );
      final quests = (problems['quests'] as List<dynamic>? ?? [])
          .map((e) => Map<String, dynamic>.from(e as Map))
          .toList();
      if (quests.isEmpty) {
        scaffold.showSnackBar(const SnackBar(content: Text('문제를 불러오지 못했습니다.')));
        return;
      }
      final passRate =
          (problems['pass_rate'] as num?)?.toInt() ??
          (detail['pass_rate'] as num?)?.toInt() ??
          90;
      final hashTags = (detail['hash_tags'] as List<dynamic>? ?? [])
          .map((e) => e.toString())
          .toList();
      final attempt = problems['runtime_attempt'];
      final hostedAttempt = attempt is Map
          ? attempt['attempt_id']?.toString() ?? ''
          : '';
      final courseId = _course.id;
      final config = ProblemSolveConfig(
        questionCount: quests.length,
        hashTags: hashTags,
        gradeImmediately: true,
        minDifficultyTier: (detail['difficulty_tier'] as num?)?.toInt() ?? 3,
        maxDifficultyTier: (detail['difficulty_tier'] as num?)?.toInt() ?? 3,
        passRate: passRate,
        courseId: _course.id,
        unitIndex: _course.units.indexOf(unit),
        quests: quests,
        gradeObjective: hostedAttempt.isEmpty
            ? null
            : ({required String questId, required int selectedIndex}) =>
                  ApiClient.instance.gradeHostedCourseObjective(
                    courseId: courseId,
                    moduleId: moduleId,
                    attemptId: hostedAttempt,
                    questId: questId,
                    selectedIndex: selectedIndex,
                  ),
        onComplete:
            ({
              required int correctCount,
              required int totalCount,
              required bool passed,
              int? elapsedSeconds,
            }) async {
              if (moduleId.isEmpty || hostedAttempt.isNotEmpty) return;
              await ApiClient.instance.submitCourseRuntimeModule(
                courseId: _course.id,
                moduleId: moduleId,
                correctCount: correctCount,
                totalCount: totalCount,
                elapsedSeconds: elapsedSeconds ?? 0,
              );
              if (mounted) {
                unawaited(_loadCourseDetail(showLoading: false));
              }
            },
      );
      await navigator.push(
        MaterialPageRoute(builder: (_) => BuildpageWidget(config: config)),
      );
      if (mounted) {
        unawaited(_loadCourseDetail(showLoading: false));
      }
    } catch (e) {
      scaffold.showSnackBar(SnackBar(content: Text('문제 로드 실패: $e')));
    }
  }

  Future<void> _startExamSolve(CourseUnit unit, Map detail) async {
    final examId = detail['exam_id']?.toString() ?? '';
    final duration = (detail['exam_duration'] as num?)?.toInt();
    final moduleId =
        (detail['id'] ?? detail['module_id'] ?? detail['moduleId'] ?? '')
            .toString();
    final passRate = _safeInt(detail['pass_rate'], fallback: 100).clamp(0, 100);
    if (examId.isNotEmpty) {
      await Navigator.of(context).push(
        MaterialPageRoute(
          builder: (_) => ExamPaperPage(
            examId: examId,
            courseId: _course.id,
            moduleId: moduleId,
            passRate: passRate,
            timeLimitMinutes: (duration != null && duration > 0)
                ? duration
                : null,
          ),
        ),
      );
      if (mounted) {
        unawaited(_loadCourseDetail(showLoading: false));
      }
      return;
    }
    final scaffold = ScaffoldMessenger.of(context);
    final navigator = Navigator.of(context);
    try {
      final problems = await ApiClient.instance.fetchUnitProblems(
        courseId: _course.id,
        unitIndex: _course.units.indexOf(unit),
      );
      final quests = (problems['quests'] as List<dynamic>? ?? [])
          .map((e) => Map<String, dynamic>.from(e as Map))
          .toList();
      if (quests.isEmpty) {
        scaffold.showSnackBar(
          const SnackBar(content: Text('시험 문제를 불러오지 못했습니다.')),
        );
        return;
      }
      final config = ProblemSolveConfig(
        questionCount: quests.length,
        hashTags: const <String>[],
        gradeImmediately: true,
        minDifficultyTier: 1,
        maxDifficultyTier: 5,
        passRate: 100,
        courseId: _course.id,
        unitIndex: _course.units.indexOf(unit),
        quests: quests,
      );
      navigator.push(
        MaterialPageRoute(builder: (_) => BuildpageWidget(config: config)),
      );
    } catch (e) {
      scaffold.showSnackBar(SnackBar(content: Text('시험 문제 로드 실패: $e')));
    }
  }

  Future<void> _startLevelTest(CourseUnit unit, Map detail) async {
    final moduleId =
        (detail['id'] ?? detail['module_id'] ?? detail['moduleId'] ?? '')
            .toString();
    final config = LevelTestConfig.fromJson(Map<String, dynamic>.from(detail))
        .copyWith(
          testType: 'exam',
          moduleId: moduleId,
          courseId: _course.id,
          unitIndex: _course.units.indexOf(unit),
        );
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => LevelTestWidget(
          config: config,
          onComplete:
              ({
                required int correctCount,
                required int totalCount,
                required bool passed,
                int? elapsedSeconds,
              }) async {
                if (moduleId.isEmpty) return;
                await ApiClient.instance.submitCourseRuntimeModule(
                  courseId: _course.id,
                  moduleId: moduleId,
                  correctCount: correctCount,
                  totalCount: totalCount,
                  elapsedSeconds: elapsedSeconds ?? 0,
                );
              },
        ),
      ),
    );
  }

  /// 필요 변수: 현재 Navigator의 이전 경로 존재 여부를 사용한다.
  /// 작동 원리: 이전 코스 화면으로 돌아가며, 단독 진입인 경우 코스 목록을 대체 경로로 제공한다.
  void _goBack() {
    final navigator = Navigator.of(context);
    if (navigator.canPop()) {
      navigator.pop();
      return;
    }
    navigator.pushReplacement(
      MaterialPageRoute(builder: (_) => const CourseCatalogPage()),
    );
  }

  /// 필요한 변수는 최신 코스·펼친 단원·화면 폭이다.
  /// HTML 순서인 제목, 전체 진행, 현재 학습, 코스 경로를 유지하면서 기존 미션 라우팅을 연결한다.
  @override
  Widget build(BuildContext context) {
    final course = _course;
    final mobile = isStudentDensityMobile(context);
    return Scaffold(
      key: const ValueKey('course-learning-screen'),
      backgroundColor: Colors.white,
      drawer: const AppDrawer(),
      bottomNavigationBar: showMathLab && course.id.startsWith('lab-v1-')
          ? SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
                child: Row(
                  children: [
                    for (final (view, label, icon) in const [
                      ('explore', '교재', Icons.auto_stories_outlined),
                      ('diagnosis', '진단', Icons.hub_outlined),
                      ('workbook', '문제집', Icons.edit_note_outlined),
                      ('course', '평가', Icons.task_alt_rounded),
                    ])
                      Expanded(
                        child: FilledButton(
                          style: FilledButton.styleFrom(
                            backgroundColor: view == 'course'
                                ? _blue
                                : Colors.white,
                            foregroundColor: view == 'course'
                                ? Colors.white
                                : StudentDensityTokens.ink,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                            padding: const EdgeInsets.symmetric(vertical: 8),
                          ),
                          onPressed: _loadingCourse
                              ? null
                              : () async {
                                  await readUnit(
                                    context,
                                    course.id,
                                    course.title,
                                    view,
                                  );
                                  if (mounted)
                                    await _loadCourseDetail(showLoading: false);
                                },
                          child: Flex(
                            direction: mobile ? Axis.vertical : Axis.horizontal,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(icon, size: 19),
                              SizedBox(
                                height: mobile ? 3 : 0,
                                width: mobile ? 0 : 8,
                              ),
                              Text(label, textAlign: TextAlign.center),
                            ],
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            )
          : null,
      body: SafeArea(
        child: Column(
          children: [
            if (!mobile)
              Builder(
                builder: (context) => Ios26TopBar(
                  brandColor: _blue,
                  onMenu: () => Scaffold.of(context).openDrawer(),
                  onTitleTap: () =>
                      Navigator.of(context).pushNamedAndRemoveUntil(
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
                  : _CourseLearningBody(
                      course: course,
                      expandedUnits: _expandedUnits,
                      onBack: _goBack,
                      onToggleUnit: _toggleUnit,
                      onMissionTap: _handleMissionTap,
                    ),
            ),
          ],
        ),
      ),
    );
  }
}

class _CourseLearningBody extends StatelessWidget {
  const _CourseLearningBody({
    required this.course,
    required this.expandedUnits,
    required this.onBack,
    required this.onToggleUnit,
    required this.onMissionTap,
  });

  final Course course;
  final Set<int> expandedUnits;
  final VoidCallback onBack;
  final ValueChanged<int> onToggleUnit;
  final Future<void> Function(CourseUnit, CourseUnitMission) onMissionTap;

  @override
  Widget build(BuildContext context) {
    final index = _currentCourseUnitIndex(course);
    final current = index >= 0 ? course.units[index] : null;
    final mission = current?.missions.firstOrNull;
    final mobile = isStudentDensityMobile(context);
    final summary = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _MobileCourseOverview(course: course),
        const SizedBox(height: 16),
        if (course.isCompleted)
          const _FinishedCourse()
        else if (current != null && mission != null)
          _MobileCurrentLearningCard(
            course: course,
            unit: current,
            mission: mission,
            unitIndex: index,
            onStart: () => onMissionTap(current, mission),
          )
        else if (course.units.isNotEmpty)
          const Text(
            '진행할 수 있는 단계가 없어요. 완료한 단계는 아래에서 다시 볼 수 있어요.',
            style: TextStyle(color: _muted, height: 1.5),
          ),
        if (!showMathLab || _courseElapsedSeconds(course) > 0)
          _MobileCourseStats(course: course),
      ],
    );
    final path = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          '학습 순서',
          style: TextStyle(
            fontSize: 19,
            fontWeight: FontWeight.w800,
            color: _ink,
            letterSpacing: -.5,
          ),
        ),
        const SizedBox(height: 12),
        Material(
          key: const ValueKey('course-learning-mobile-route'),
          color: Colors.white,
          shape: RoundedRectangleBorder(
            side: const BorderSide(color: _border),
            borderRadius: BorderRadius.circular(16),
          ),
          clipBehavior: Clip.antiAlias,
          child: course.units.isEmpty
              ? const Padding(
                  padding: EdgeInsets.all(18),
                  child: Text('등록된 학습 단계가 없습니다.'),
                )
              : Column(
                  children: [
                    for (var i = 0; i < course.units.length; i++) ...[
                      if (i > 0)
                        const Divider(height: 1, indent: 64, color: _border),
                      _MobileCourseUnitTile(
                        index: i,
                        unit: course.units[i],
                        expanded: expandedUnits.contains(i),
                        onToggle: () => onToggleUnit(i),
                        onMissionTap: (m) => onMissionTap(course.units[i], m),
                      ),
                    ],
                  ],
                ),
        ),
      ],
    );
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 1120),
        child: Column(
          children: [
            _MobileLearningNavigation(onBack: onBack),
            Expanded(
              child: LayoutBuilder(
                builder: (ctx, box) {
                  final wide =
                      box.maxWidth >= 920 &&
                      MediaQuery.textScalerOf(ctx).scale(16) < 22;
                  return SingleChildScrollView(
                    key: ValueKey(
                      mobile
                          ? 'course-learning-mobile'
                          : 'course-learning-desktop',
                    ),
                    padding: EdgeInsets.fromLTRB(
                      wide ? 24 : 16,
                      14,
                      wide ? 24 : 16,
                      36,
                    ),
                    child: wide
                        ? Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Expanded(flex: 5, child: summary),
                              const SizedBox(width: 36),
                              Expanded(flex: 6, child: path),
                            ],
                          )
                        : Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              summary,
                              const SizedBox(height: 22),
                              path,
                            ],
                          ),
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _MobileLearningNavigation extends StatelessWidget {
  const _MobileLearningNavigation({required this.onBack});

  final VoidCallback onBack;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      const SizedBox(width: 4),
      IconButton(
        tooltip: '이전 화면',
        onPressed: onBack,
        icon: const Icon(Icons.arrow_back_rounded),
      ),
      const Expanded(
        child: Text(
          '코스 학습',
          style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
        ),
      ),
      IconButton(
        tooltip: '전체 메뉴',
        onPressed: () => Scaffold.of(context).openDrawer(),
        icon: const Icon(Icons.menu_rounded),
      ),
      const SizedBox(width: 6),
    ],
  );
}

class _MobileCourseOverview extends StatelessWidget {
  const _MobileCourseOverview({required this.course});

  final Course course;

  /// 필요한 변수는 코스 제목·설명·문맥 라벨·전체 진행률이다.
  /// 작동 원리: 서버 응답만 사용해 코스를 소개하고 큰 진행 숫자 대신 제목과 설명을
  /// 먼저 읽은 뒤 현재 진도를 확인하도록 정보 순서를 정리한다.
  @override
  Widget build(BuildContext context) {
    final labels = _courseContextLabels(course, limit: 3);
    final progress = course.isCompleted ? 1.0 : course.progress.clamp(0.0, 1.0);
    final percent = (progress * 100).round();
    final completed = course.units
        .where((unit) => unit.status == CourseUnitStatus.completed)
        .length;

    return Container(
      key: const ValueKey('course-learning-mobile-overview'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (labels.isNotEmpty) ...[
            Wrap(
              spacing: 7,
              runSpacing: 7,
              children: [
                for (final label in labels) _LearningPill(label),
                if (course.targetOvr > 0)
                  _LearningPill('목표 OVR ${course.targetOvr}'),
              ],
            ),
            const SizedBox(height: 12),
          ],
          Text(
            course.title.replaceFirst(RegExp(r'^수학 실험실 · '), ''),
            style: const TextStyle(
              fontSize: 23,
              height: 1.25,
              fontWeight: FontWeight.w700,
              letterSpacing: -.7,
            ),
          ),
          const SizedBox(height: 11),
          Text(
            _courseDisplaySummary(course),
            style: const TextStyle(
              color: StudentDensityTokens.muted,
              fontSize: 14,
              height: 1.5,
              letterSpacing: -0.2,
            ),
          ),
          const SizedBox(height: 22),
          Row(
            children: [
              Text(
                '$percent%',
                style: const TextStyle(
                  fontSize: 22,
                  fontWeight: FontWeight.w700,
                  letterSpacing: -0.8,
                ),
              ),
              const Spacer(),
              Text(
                '$completed/${course.units.length}단계 완료',
                style: const TextStyle(
                  color: StudentDensityTokens.muted,
                  fontSize: 13,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          ClipRRect(
            borderRadius: const BorderRadius.all(Radius.circular(12)),
            child: LinearProgressIndicator(
              value: progress,
              minHeight: 8,
              backgroundColor: StudentDensityTokens.surfaceMuted,
              color: _blue,
            ),
          ),
        ],
      ),
    );
  }
}

class _FinishedCourse extends StatelessWidget {
  const _FinishedCourse();

  @override
  Widget build(BuildContext context) => const Material(
    borderRadius: BorderRadius.all(Radius.circular(14)),
    color: Color(0xffedf3ff),
    child: Padding(
      padding: EdgeInsets.all(18),
      child: Row(
        children: [
          Icon(Icons.check_circle, color: Color(0xff1f50ed)),
          SizedBox(width: 12),
          Expanded(
            child: Text(
              '모든 단계를 완료했어요',
              style: TextStyle(fontSize: 17, fontWeight: FontWeight.bold),
            ),
          ),
        ],
      ),
    ),
  );
}

class _MobileCurrentLearningCard extends StatelessWidget {
  const _MobileCurrentLearningCard({
    required this.course,
    required this.unit,
    required this.mission,
    required this.unitIndex,
    required this.onStart,
  });

  final Course course;
  final CourseUnit? unit;
  final CourseUnitMission? mission;
  final int unitIndex;
  final VoidCallback? onStart;

  @override
  Widget build(BuildContext context) {
    final title = unit?.title.trim().isNotEmpty == true
        ? unit!.title.trim()
        : course.title;
    final subtitle = mission?.title.trim() ?? '';
    final topic = _currentLearningTopic(course, unit);
    final caption = {
      if (topic != course.title) topic,
      subtitle,
    }.where((v) => v.isNotEmpty && v != title).join(' · ');
    return Container(
      key: const ValueKey('course-learning-mobile-current'),
      padding: const EdgeInsets.fromLTRB(18, 14, 18, 18),
      decoration: BoxDecoration(
        color: _soft,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Text(
                '현재 학습 ${unitIndex + 1}/${course.units.length}',
                style: const TextStyle(
                  color: _blue,
                  fontWeight: FontWeight.w700,
                  fontSize: 14,
                ),
              ),
              TextButton(
                onPressed: () => _showRequirements(context),
                child: const Text('완료 조건 확인'),
              ),
            ],
          ),
          Text(
            title,
            style: const TextStyle(
              fontSize: 20,
              height: 1.35,
              color: _ink,
              fontWeight: FontWeight.w800,
              letterSpacing: -.5,
            ),
          ),
          if (caption.isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(
              caption,
              style: const TextStyle(color: _muted, fontSize: 14, height: 1.45),
            ),
          ],
          const SizedBox(height: 16),
          FilledButton.icon(
            onPressed: onStart,
            icon: const Icon(Icons.play_arrow_rounded),
            label: Text(
              _missionActionLabel(mission),
              textAlign: TextAlign.center,
            ),
            style: FilledButton.styleFrom(
              minimumSize: const Size.fromHeight(50),
              backgroundColor: _blue,
              foregroundColor: Colors.white,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
              ),
              textStyle: const TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ],
      ),
    );
  }

  void _showRequirements(BuildContext context) {
    final data = <dynamic, dynamic>{
      if (unit?.detail is Map) ...(unit!.detail as Map),
      if (mission?.detail is Map) ...(mission!.detail as Map),
    };
    final passRate = num.tryParse('${data['pass_rate']}');
    final minutes = num.tryParse('${data['min_minutes']}');
    final count = data['problem_ids'] is List
        ? (data['problem_ids'] as List).length
        : data['question_count'];
    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        scrollable: true,
        title: const Text('학습 완료 조건'),
        content: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              unit!.title,
              style: const TextStyle(fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 12),
            if (data['type'] == 'textbook_view')
              Text(
                minutes != null &&
                        minutes > 0 &&
                        data['enforce_min_minutes'] == true
                    ? '지정된 교재를 ${minutes}분 이상 읽고 학습을 완료하세요.'
                    : '지정된 교재를 읽고 학습을 완료하세요.',
              )
            else if (passRate != null && passRate > 0)
              Text(
                '${count != null && count != 0 ? '전체 $count문항 중 ' : ''}정답률 $passRate% 이상이면 이 단계를 통과해요.',
              )
            else
              const Text('현재 단계를 열어 안내에 따라 학습을 마치세요.'),
            const SizedBox(height: 10),
            const Text(
              '완료 후 코스로 돌아오면 진도가 갱신돼요.',
              style: TextStyle(color: _muted),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('확인'),
          ),
        ],
      ),
    );
  }
}

class _MobileCourseStats extends StatelessWidget {
  const _MobileCourseStats({required this.course});

  final Course course;

  /// 필요한 변수는 서버 누적 시간과 단원 완료 상태다.
  /// 작동 원리: 별도 대형 카드 대신 같은 면 안의 두 지표로 압축해 현재 학습 행동보다
  /// 기록이 먼저 보이지 않도록 한다.
  @override
  Widget build(BuildContext context) {
    final completed = course.units
        .where((unit) => unit.status == CourseUnitStatus.completed)
        .length;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: const BorderRadius.all(Radius.circular(12)),
      ),
      child: Row(
        children: [
          Expanded(
            child: _MobileCourseStat(
              label: '학습 시간',
              value: _formatCourseElapsedTime(_courseElapsedSeconds(course)),
            ),
          ),
          Container(width: 1, height: 40, color: StudentDensityTokens.line),
          Expanded(
            child: _MobileCourseStat(
              label: '완료한 단계',
              value: '$completed/${course.units.length}',
            ),
          ),
        ],
      ),
    );
  }
}

class _MobileCourseStat extends StatelessWidget {
  const _MobileCourseStat({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) => Column(
    children: [
      Text(
        label,
        style: const TextStyle(
          color: StudentDensityTokens.muted,
          fontSize: 13,
          fontWeight: FontWeight.w700,
        ),
      ),
      const SizedBox(height: 5),
      Text(
        value,
        style: const TextStyle(
          fontSize: 19,
          fontWeight: FontWeight.w700,
          letterSpacing: -0.5,
        ),
      ),
    ],
  );
}

class _MobileCourseUnitTile extends StatelessWidget {
  const _MobileCourseUnitTile({
    required this.index,
    required this.unit,
    required this.expanded,
    required this.onToggle,
    required this.onMissionTap,
  });

  final int index;
  final CourseUnit unit;
  final bool expanded;
  final VoidCallback onToggle;
  final ValueChanged<CourseUnitMission> onMissionTap;

  /// 필요한 변수는 단원 순번·상태·미션과 펼침 콜백이다.
  /// 작동 원리: 단원을 하나의 그룹 행으로 표시하고 펼쳤을 때만 실제 미션 행동을
  /// 노출하며 잠긴 단원의 실행은 차단한다.
  @override
  Widget build(BuildContext context) {
    final status = _statusFor(unit.status);
    final canExpand = unit.missions.isNotEmpty;
    final detail = unit.detail;
    final type = detail is Map ? detail['type'] : unit.type;
    final subtitle = detail is Map && type == 'textbook_view'
        ? _textbookRangeLabel(detail)
        : _moduleTypeLabel(unit.type);
    final tags = detail is Map && detail['hash_tags'] is List
        ? (detail['hash_tags'] as List).join(', ')
        : '';
    final duration = detail is Map && type == 'exam_solve'
        ? _runtimeSeconds(
            detail['exam_duration'],
            fallback: unit.estimatedMinutes,
          )
        : unit.estimatedMinutes;
    final locked = unit.status == CourseUnitStatus.locked;
    return Column(
      children: [
        InkWell(
          onTap: canExpand ? onToggle : null,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(18, 17, 14, 17),
            child: Row(
              children: [
                Container(
                  width: 40,
                  height: 40,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: locked
                        ? StudentDensityTokens.surfaceMuted
                        : status.badgeColor,
                    borderRadius: const BorderRadius.all(Radius.circular(12)),
                  ),
                  child: locked
                      ? const Icon(
                          Icons.lock_outline_rounded,
                          size: 18,
                          color: StudentDensityTokens.muted,
                        )
                      : Text(
                          '${index + 1}',
                          style: const TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        unit.title,
                        style: TextStyle(
                          color: locked
                              ? StudentDensityTokens.muted
                              : StudentDensityTokens.ink,
                          fontSize: 15,
                          height: 1.25,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        [
                          subtitle,
                          status.label,
                          if (duration > 0) '$duration분',
                          if (tags.isNotEmpty) tags,
                        ].join(' · '),
                        style: const TextStyle(
                          color: StudentDensityTokens.muted,
                          fontSize: 13,
                        ),
                      ),
                    ],
                  ),
                ),
                if (canExpand)
                  Icon(
                    expanded
                        ? Icons.keyboard_arrow_up_rounded
                        : Icons.keyboard_arrow_down_rounded,
                    color: StudentDensityTokens.muted,
                  ),
              ],
            ),
          ),
        ),
        if (expanded)
          Padding(
            padding: const EdgeInsets.fromLTRB(18, 0, 18, 18),
            child: Column(
              children: [
                for (final mission in unit.missions)
                  _MobileMissionRow(
                    mission: mission,
                    locked: locked,
                    onTap: () => onMissionTap(mission),
                  ),
              ],
            ),
          ),
      ],
    );
  }

  String _textbookRangeLabel(Map detail) {
    final from = _positivePage(detail['page_from']);
    final to = _positivePage(detail['page_to']);
    if (from != null && to != null) {
      if (from == to) return '교재 열람 ${from.toString()}P';
      return '교재 열람 ${from.toString()}~${to.toString()}P';
    }
    if (from != null) return '교재 열람 ${from.toString()}P부터';
    if (to != null) return '교재 열람 ${to.toString()}P까지';
    return '교재 열람';
  }

  int? _positivePage(dynamic value) {
    final parsed = value is num ? value.toInt() : int.tryParse('$value');
    if (parsed == null || parsed <= 0) return null;
    return parsed;
  }
}

class _MobileMissionRow extends StatelessWidget {
  const _MobileMissionRow({
    required this.mission,
    required this.locked,
    required this.onTap,
  });

  final CourseUnitMission mission;
  final bool locked;
  final VoidCallback onTap;

  /// 필요한 변수는 미션 제목·유형·잠금 상태와 실행 콜백이다.
  /// 작동 원리: 미션 정보를 넓은 터치 행 하나로 묶고 서버 행동명을 오른쪽에 표시한다.
  @override
  Widget build(BuildContext context) {
    final detail = mission.detail;
    final type = detail is Map ? detail['type']?.toString() ?? '' : '';
    return Padding(
      padding: const EdgeInsets.only(top: 8),
      child: Material(
        color: StudentDensityTokens.surfaceMuted,
        borderRadius: const BorderRadius.all(Radius.circular(12)),
        child: InkWell(
          onTap: locked ? null : onTap,
          borderRadius: const BorderRadius.all(Radius.circular(12)),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 14),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        mission.title,
                        style: const TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      if (type.isNotEmpty) ...[
                        const SizedBox(height: 3),
                        Text(
                          _moduleTypeLabel(type),
                          style: const TextStyle(
                            color: StudentDensityTokens.muted,
                            fontSize: 13,
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
                const SizedBox(width: 12),
                Flexible(
                  child: Text(
                    locked ? '잠김' : _missionActionLabel(mission),
                    style: TextStyle(
                      color: locked ? StudentDensityTokens.muted : _blue,
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                const SizedBox(width: 3),
                const Icon(Icons.chevron_right_rounded, size: 19),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _LearningPill extends StatelessWidget {
  const _LearningPill(this.label);

  final String label;

  /// 필요한 변수는 학년·과목·태그 문구다.
  /// HTML 학습 히어로의 작은 연회색 캡슐로 표시한다.
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 6),
    decoration: BoxDecoration(
      color: StudentDensityTokens.surfaceMuted,
      borderRadius: const BorderRadius.all(Radius.circular(12)),
    ),
    child: Text(
      label,
      style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w800),
    ),
  );
}

class _StatusData {
  const _StatusData({
    required this.label,
    required this.badgeColor,
    required this.icon,
  });

  final String label;
  final Color badgeColor;
  final IconData icon;
}

_StatusData _statusFor(CourseUnitStatus status) {
  switch (status) {
    case CourseUnitStatus.completed:
      return const _StatusData(
        label: '완료',
        badgeColor: Color(0xFF8A8A90),
        icon: Icons.check_circle,
      );
    case CourseUnitStatus.active:
      return const _StatusData(
        label: '진행 중',
        badgeColor: _blue,
        icon: Icons.play_circle_fill,
      );
    case CourseUnitStatus.locked:
      return const _StatusData(
        label: '잠금',
        badgeColor: Color(0xFF9A9A9A),
        icon: Icons.lock,
      );
  }
}

String _moduleTypeLabel(String type) {
  switch (type) {
    case 'textbook_view':
      return '교재 열람';
    case 'problem_solve':
      return '문제 풀이';
    case 'exam_solve':
      return '시험지 풀이';
    case 'level_test':
      return '레벨 테스트';
    case 'wrong_answer_review':
      return '오답 복습';
    case 'challenge_group':
      return '도전 학습';
    case 'curriculum_group':
      return '커리큘럼';
    default:
      return type.trim().isEmpty ? '학습 모듈' : type;
  }
}
