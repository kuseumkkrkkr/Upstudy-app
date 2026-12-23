import 'package:flutter/material.dart';
import 'package:s11/sessions/course/session/course_learning_page.dart';
import 'package:s11/shared/data/models/course.dart';
import 'package:s11/shared/services/api/course_service.dart';

import 'package:s11/shared/ui/drawer/app_drawer.dart';
import 'package:s11/shared/ui/ios26/ios26_chrome.dart';
import 'package:s11/shared/ui/student_density/student_density.dart';
import 'package:s11/shared/ui/student_density/student_top_navigation.dart';

import 'models.dart';
import 'student_runtime_service.dart';

const _blue = Color(0xff1f50ed);

class StudentRuntimePage extends StatefulWidget {
  const StudentRuntimePage({super.key, this.initialCourses});

  static const routeName = '/student/runtime';

  /// 캡처·위젯 검증에서만 주입하는 고정 런타임 데이터다.
  /// null이면 실제 서비스의 캐시·API 경로를 그대로 사용한다.
  final List<RuntimeCourseModel>? initialCourses;

  @override
  State<StudentRuntimePage> createState() => _StudentRuntimePageState();
}

class _StudentRuntimePageState extends State<StudentRuntimePage> {
  List<RuntimeCourseModel> _courses = const [];
  bool _loading = true;
  bool _failed = false;
  List<RuntimeEnrollment> _enrolled = const [];
  bool get _d1 =>
      const bool.fromEnvironment('AIFLOW_D1_CLASSROOM') &&
      widget.initialCourses == null;

  @override
  void initState() {
    super.initState();
    if (widget.initialCourses != null) {
      _courses = List<RuntimeCourseModel>.unmodifiable(widget.initialCourses!);
      _loading = false;
      return;
    }
    _loadCourses();
  }

  Future<void> _loadCourses() async {
    try {
      final service = StudentRuntimeService.instance;
      if (_d1) {
        _enrolled = await service.loadEnrollments();
      } else {
        _courses = await service.loadEnrolledCourses();
      }
      _failed = false;
    } catch (_) {
      _failed = true;
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _openCourse(Course course) async {
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) =>
            CourseLearningPage(course: course.copyWith(units: const [])),
      ),
    );
    if (mounted) await _loadCourses();
  }

  /// 필요한 변수는 선택한 코스·모듈과 기존 런타임 시작 서비스다.
  /// 작동 원리: 시작 전 설명 시트를 열고, 확인 시에만 기존 next-module 요청을 수행해 레거시 계약을 보존한다.
  void _openModule(RuntimeCourseModel course, RuntimeModuleModel module) {
    if (module.status == 'locked') return;
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (sheetContext) => _RuntimeModuleSheet(
        course: course,
        module: module,
        onStart: () async {
          Navigator.of(sheetContext).pop();
          final started = await StudentRuntimeService.instance.startSession(
            course.id,
          );
          if (!mounted) return;
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(
                started
                    ? '${module.title} 학습을 시작했습니다.'
                    : '학습을 시작하지 못했습니다. 잠시 후 다시 시도해 주세요.',
              ),
            ),
          );
        },
      ),
    );
  }

  /// 필요한 변수는 현재 Navigator와 코스 명명 라우트다.
  /// 목록에서 수강 신청을 마치고 돌아오면 진도를 다시 읽는다.
  Future<void> _openCourseCatalog() async {
    await Navigator.of(context).pushNamed('/courses');
    if (mounted && widget.initialCourses == null) await _loadCourses();
  }

  @override
  Widget build(BuildContext context) {
    final count = _d1 ? _enrolled.length : _courses.length;
    return Scaffold(
      key: const ValueKey('student-runtime-screen'),
      backgroundColor: StudentDensityTokens.background,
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
                  active: StudentTopDestination.courses,
                ),
              ),
            ),
            Expanded(
              child: StudentDensityPage(
                child: RefreshIndicator(
                  onRefresh: widget.initialCourses != null
                      ? () async {}
                      : _loadCourses,
                  child: ListView.builder(
                    physics: const AlwaysScrollableScrollPhysics(),
                    itemCount:
                        1 + (_loading || _failed || count == 0 ? 1 : count),
                    itemBuilder: (context, i) {
                      if (i == 0)
                        return Padding(
                          padding: const EdgeInsets.only(bottom: 16),
                          child: Row(
                            children: [
                              const Expanded(
                                child: Text(
                                  '코스 학습',
                                  style: TextStyle(
                                    fontSize: 26,
                                    fontWeight: FontWeight.w900,
                                    letterSpacing: -1,
                                  ),
                                ),
                              ),
                              if (count > 0)
                                TextButton.icon(
                                  onPressed: _openCourseCatalog,
                                  icon: const Icon(Icons.add),
                                  label: const Text('코스 목록'),
                                ),
                              if (widget.initialCourses == null)
                                IconButton(
                                  tooltip: '새로고침',
                                  onPressed: _loading ? null : _loadCourses,
                                  icon: const Icon(Icons.refresh),
                                ),
                            ],
                          ),
                        );
                      if (_loading) return const LinearProgressIndicator();
                      if (_failed)
                        return Column(
                          children: [
                            const Text('수강 목록을 불러오지 못했어요.'),
                            TextButton(
                              onPressed: _loadCourses,
                              child: const Text('다시 시도'),
                            ),
                            TextButton(
                              onPressed: _openCourseCatalog,
                              child: const Text('코스 목록'),
                            ),
                          ],
                        );
                      if (count == 0)
                        return _EmptyRuntime(onOpenCatalog: _openCourseCatalog);
                      if (_d1) {
                        final entry = _enrolled[i - 1];
                        return _EnrolledCard(
                          key: ObjectKey(entry),
                          entry: entry,
                          onOpen: _openCourse,
                        );
                      }
                      final course = _courses[i - 1];
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 20),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            _CourseProgress(
                              title: course.title,
                              fraction: (course.overallProgress / 100).clamp(
                                0.0,
                                1.0,
                              ),
                            ),
                            _RuntimeModuleList(
                              course: course,
                              onOpen: (module) => _openModule(course, module),
                            ),
                          ],
                        ),
                      );
                    },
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

/// Load titles only for visible enrollments. A failed detail request does
/// not block access to another course or overwrite the server's progress.
class _EnrolledCard extends StatefulWidget {
  const _EnrolledCard({super.key, required this.entry, required this.onOpen});
  final RuntimeEnrollment entry;
  final ValueChanged<Course> onOpen;
  @override
  State<_EnrolledCard> createState() => _EnrolledCardState();
}

class _EnrolledCardState extends State<_EnrolledCard> {
  late Future<Course> _detail = CourseService.fetchCourse(widget.entry.id);
  @override
  Widget build(BuildContext context) {
    final entry = widget.entry;
    return Container(
      margin: const EdgeInsets.only(bottom: 14),
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: StudentDensityTokens.line),
      ),
      child: FutureBuilder<Course>(
        future: _detail,
        builder: (context, snapshot) {
          final course = snapshot.data;
          if (snapshot.hasError)
            return Column(
              children: [
                const Text('코스 정보를 불러오지 못했어요.'),
                TextButton(
                  onPressed: () => setState(
                    () => _detail = CourseService.fetchCourse(entry.id),
                  ),
                  child: const Text('다시 시도'),
                ),
              ],
            );
          if (course == null)
            return const SizedBox(
              height: 110,
              child: Center(child: CircularProgressIndicator()),
            );
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                '${entry.completed ? '학습 완료' : '수강 중'}  ·  ${entry.done}/${entry.total}단계 완료',
                style: const TextStyle(
                  fontWeight: FontWeight.w700,
                  color: StudentDensityTokens.muted,
                ),
              ),
              const SizedBox(height: 6),
              _CourseProgress(title: course.title, fraction: entry.fraction),
              FilledButton.icon(
                onPressed: () => widget.onOpen(
                  course.copyWith(
                    progress: entry.fraction,
                    status: entry.completed ? 'completed' : 'in_progress',
                  ),
                ),
                icon: Icon(
                  entry.completed
                      ? Icons.menu_book_outlined
                      : Icons.play_arrow_rounded,
                ),
                label: Text(
                  entry.completed
                      ? '완료한 코스 보기'
                      : entry.done == 0
                      ? '학습 시작'
                      : '이어서 학습',
                ),
                style: FilledButton.styleFrom(
                  minimumSize: const Size.fromHeight(48),
                  backgroundColor: entry.completed
                      ? StudentDensityTokens.ink
                      : _blue,
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(8),
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

class _CourseProgress extends StatelessWidget {
  const _CourseProgress({required this.title, required this.fraction});
  final String title;
  final double fraction;
  @override
  Widget build(BuildContext context) => Column(
    children: [
      Row(
        children: [
          Expanded(
            child: Text(
              title,
              style: const TextStyle(
                fontSize: 20,
                fontWeight: FontWeight.w900,
                height: 1.35,
              ),
            ),
          ),
          const SizedBox(width: 12),
          Text(
            '${(fraction * 100).round()}%',
            style: const TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.w900,
              color: _blue,
            ),
          ),
        ],
      ),
      const SizedBox(height: 12),
      LinearProgressIndicator(
        value: fraction,
        minHeight: 6,
        color: _blue,
        backgroundColor: const Color(0xffedf2ff),
        borderRadius: BorderRadius.circular(4),
      ),
      const SizedBox(height: 16),
    ],
  );
}

class _EmptyRuntime extends StatelessWidget {
  const _EmptyRuntime({required this.onOpenCatalog});

  final VoidCallback onOpenCatalog;

  /// 필요한 변수는 코스 탐색 이동 콜백이다.
  /// 작동 원리: 수강 데이터가 없는 경우에도 빈 목록 대신 다음 행동을 하나만 노출한다.
  @override
  Widget build(BuildContext context) => StudentDensitySurface(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          '아직 수강 중인 코스가 없습니다.',
          style: TextStyle(fontWeight: FontWeight.w900),
        ),
        const SizedBox(height: 8),
        const Text(
          '코스 탐색에서 내 학습 경로를 선택해 보세요.',
          style: TextStyle(color: StudentDensityTokens.muted),
        ),
        const SizedBox(height: 16),
        StudentDensityButton(
          label: '코스 탐색',
          primary: true,
          onPressed: onOpenCatalog,
        ),
      ],
    ),
  );
}

class _RuntimeModuleList extends StatelessWidget {
  const _RuntimeModuleList({required this.course, required this.onOpen});

  final RuntimeCourseModel course;
  final ValueChanged<RuntimeModuleModel> onOpen;

  /// 필요한 변수는 코스의 정렬된 모듈과 선택 콜백이다.
  /// 작동 원리: 모듈별 완료·진행·잠금 상태를 HTML의 세로 경로 카드로 유지하고 잠긴 모듈은 탭을 차단한다.
  @override
  Widget build(BuildContext context) => StudentDensitySurface(
    padding: EdgeInsets.zero,
    child: Column(
      children: [
        for (var index = 0; index < course.modules.length; index++) ...[
          _RuntimeModuleRow(
            index: index,
            module: course.modules[index],
            onTap: () => onOpen(course.modules[index]),
          ),
          if (index != course.modules.length - 1)
            const Divider(height: 1, color: StudentDensityTokens.line),
        ],
      ],
    ),
  );
}

class _RuntimeModuleRow extends StatelessWidget {
  const _RuntimeModuleRow({
    required this.index,
    required this.module,
    required this.onTap,
  });

  final int index;
  final RuntimeModuleModel module;
  final VoidCallback onTap;

  /// 필요한 변수는 순번·모듈 상태·선택 콜백이다.
  /// 작동 원리: 상태 색상 대신 흑백 번호 배지와 텍스트를 사용하고, 잠김 상태에는 열기 행동을 숨긴다.
  @override
  Widget build(BuildContext context) {
    final locked = module.status == 'locked';
    final completed = module.status == 'completed';
    return InkWell(
      onTap: locked ? null : onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 16),
        child: Row(
          children: [
            Container(
              width: 40,
              height: 40,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: completed
                    ? StudentDensityTokens.dark
                    : StudentDensityTokens.surfaceMuted,
                borderRadius: BorderRadius.zero,
              ),
              child: Icon(
                completed
                    ? Icons.check_rounded
                    : _moduleIcon(module.moduleType),
                size: 18,
                color: completed
                    ? Colors.white
                    : (locked
                          ? StudentDensityTokens.faint
                          : StudentDensityTokens.ink),
              ),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '${(index + 1).toString().padLeft(2, '0')} · ${module.title}',
                    style: TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w900,
                      color: locked
                          ? StudentDensityTokens.muted
                          : StudentDensityTokens.ink,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    '${_moduleLabel(module.moduleType)} · ${_statusLabel(module.status)}',
                    style: const TextStyle(
                      color: StudentDensityTokens.muted,
                      fontSize: 11,
                    ),
                  ),
                ],
              ),
            ),
            Text(
              _statusLabel(module.status),
              style: TextStyle(
                color: locked
                    ? StudentDensityTokens.faint
                    : StudentDensityTokens.ink,
                fontSize: 10,
                fontWeight: FontWeight.w900,
              ),
            ),
            const SizedBox(width: 8),
            Icon(
              locked ? Icons.lock_outline_rounded : Icons.chevron_right_rounded,
              color: locked
                  ? StudentDensityTokens.faint
                  : StudentDensityTokens.ink,
            ),
          ],
        ),
      ),
    );
  }
}

class _RuntimeModuleSheet extends StatelessWidget {
  const _RuntimeModuleSheet({
    required this.course,
    required this.module,
    required this.onStart,
  });

  final RuntimeCourseModel course;
  final RuntimeModuleModel module;
  final VoidCallback onStart;

  /// 필요한 변수는 선택 코스·모듈·시작 콜백이다.
  /// 작동 원리: HTML의 빠른 선택은 모달에서 확인하고 실제 시작 요청은 확인 버튼 하나로 제한한다.
  @override
  Widget build(BuildContext context) => SafeArea(
    top: false,
    child: Container(
      padding: const EdgeInsets.fromLTRB(24, 14, 24, 28),
      decoration: const BoxDecoration(
        color: StudentDensityTokens.surface,
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Center(
            child: Container(
              width: 42,
              height: 4,
              decoration: BoxDecoration(
                color: StudentDensityTokens.lineStrong,
                borderRadius: BorderRadius.zero,
              ),
            ),
          ),
          const SizedBox(height: 22),
          StudentDensityEyebrow(
            '${course.title} · ${_moduleLabel(module.moduleType)}',
          ),
          const SizedBox(height: 8),
          Text(
            module.title,
            style: const TextStyle(
              fontSize: 27,
              fontWeight: FontWeight.w900,
              letterSpacing: -1.4,
            ),
          ),
          const SizedBox(height: 8),
          const Text(
            '저장된 진도를 확인하고 다음 학습을 준비해요.',
            style: TextStyle(color: StudentDensityTokens.muted, fontSize: 13),
          ),
          const SizedBox(height: 22),
          SizedBox(
            width: double.infinity,
            child: StudentDensityButton(
              label: '학습 시작',
              primary: true,
              icon: Icons.play_arrow_rounded,
              onPressed: onStart,
            ),
          ),
        ],
      ),
    ),
  );
}

/// 필요한 변수는 런타임 모듈 종류다.
/// 작동 원리: 각 유형의 실제 진입 계약을 짧은 사용자 문구로 변환해 목록과 모달에서 일관되게 사용한다.
String _moduleLabel(RuntimeModuleType type) => switch (type) {
  RuntimeModuleType.textbookView => '교재 학습',
  RuntimeModuleType.problemSolve => '문제 풀이',
  RuntimeModuleType.examSolve => '시험 풀이',
  RuntimeModuleType.wrongAnswerReview => '오답 복습',
  RuntimeModuleType.challenge => '코스 챌린지',
  RuntimeModuleType.levelTest => '레벨 테스트',
};

/// 필요한 변수는 서버 런타임 상태 문자열이다.
/// 작동 원리: 서버의 영문 상태를 시안에 사용하는 짧은 한국어 상태로만 변환하며 상태 전이 자체는 변경하지 않는다.
String _statusLabel(String status) => switch (status) {
  'completed' => '완료',
  'available' => '학습 중',
  _ => '잠김',
};

/// 필요한 변수는 모듈 유형이다.
/// 작동 원리: 목록의 40px 아이콘은 유형별 콘텐츠를 구분하는 보조 표현이며 실제 라우팅 판단에는 사용하지 않는다.
IconData _moduleIcon(RuntimeModuleType type) => switch (type) {
  RuntimeModuleType.textbookView => Icons.menu_book_outlined,
  RuntimeModuleType.problemSolve => Icons.edit_note_rounded,
  RuntimeModuleType.examSolve => Icons.assignment_outlined,
  RuntimeModuleType.wrongAnswerReview => Icons.replay_rounded,
  RuntimeModuleType.challenge => Icons.emoji_events_outlined,
  RuntimeModuleType.levelTest => Icons.query_stats_rounded,
};
