import 'dart:async';

import 'package:flutter/material.dart';

import 'package:s11/shared/services/api/api_client.dart';
import 'package:s11/shared/services/api/course_service.dart';
import 'package:s11/shared/ui/drawer/app_drawer.dart';
import 'package:s11/shared/ui/ios26/ios26_chrome.dart';
import 'package:s11/shared/ui/student_density/student_density.dart';
import 'package:s11/shared/ui/student_density/student_top_navigation.dart';
import 'package:s11/features/group_study/student_academy_details_dialog.dart';

class StudentAcademyPage extends StatefulWidget {
  const StudentAcademyPage({
    super.key,
    required this.academyId,
    this.initialAcademy,
    this.initialTasks,
    this.initialSchedule,
    this.initialAttendancePresent,
  });

  final String academyId;
  final Map<String, dynamic>? initialAcademy;
  final List<Map<String, dynamic>>? initialTasks;
  final List<Map<String, dynamic>>? initialSchedule;
  final bool? initialAttendancePresent;

  @override
  State<StudentAcademyPage> createState() => _StudentAcademyPageState();
}

class _StudentAcademyPageState extends State<StudentAcademyPage> {
  _AcademyView? _academy;
  List<_AcademyTask> _tasks = const [];
  List<Map<String, dynamic>> _schedule = const [];
  bool _attendancePresent = false;
  bool _loading = true;
  String? _error;

  /// 필요한 변수는 선택적 학원·과제·시간표·출석 초기값이다.
  /// 작동 원리는 모든 초기값이 있으면 즉시 렌더하고 실제 진입은 서버 데이터를 병렬 조회하는 것이다.
  @override
  void initState() {
    super.initState();
    if (widget.initialAcademy != null) {
      _academy = _AcademyView.fromMap(widget.initialAcademy!);
      _tasks = (widget.initialTasks ?? const [])
          .map(_AcademyTask.fromMap)
          .toList(growable: false);
      _schedule = widget.initialSchedule ?? const [];
      _attendancePresent = widget.initialAttendancePresent ?? false;
      _loading = false;
    } else {
      unawaited(_load());
    }
  }

  /// 필요한 변수는 학원 ID·현재 사용자·첫 수강 코스다.
  /// 작동 원리는 학원·과제·출석·코스를 병렬 조회하고 첫 코스 일정만 후속 1회 조회해 학생 작업 화면을 만든다.
  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      // Student D1 access is scoped to memberships and their own assignments.
      if (const bool.fromEnvironment('AIFLOW_D1_CLASSROOM')) {
        final api = ApiClient.instance;
        final groups =
            (await api.listAcademyGroups(
              academyId: widget.academyId,
            )).data?.where((g) => g.academyId == widget.academyId).toList() ??
            [];
        if (groups.isEmpty) {
          if (mounted) {
            setState(() {
              _loading = false;
              _error = '연결된 학원 그룹이 없습니다.';
            });
          }
          return;
        }
        final ids = groups.map((g) => g.groupId).toSet();
        final assignments = (await api.listMyAssignments()).data ?? [];
        if (!mounted) return;
        setState(() {
          _academy = _AcademyView(
            name: groups.map((g) => g.name).join(' · '),
            subtitle: '',
            teacher: '',
          );
          _tasks = assignments
              .where((a) => ids.contains(a.assignment.groupId))
              .map(_AcademyTask.fromServer)
              .toList();
          _loading = false;
        });
        return;
      }
      final profile = await ApiClient.instance.getMyProfile();
      final today = _dateKey(DateTime.now());
      final responses = await Future.wait<dynamic>([
        ApiClient.instance.getAcademy(widget.academyId),
        ApiClient.instance.listMyAssignments(),
        ApiClient.instance.listAttendance(userId: profile.userId, date: today),
        CourseService.fetchMyCourses(),
      ]);
      final academyResponse = responses[0] as ApiResponse<Academy>;
      final assignmentResponse =
          responses[1] as ApiResponse<List<StudentAssignmentTask>>;
      final attendanceResponse =
          responses[2] as ApiResponse<List<AttendanceLog>>;
      final courses = responses[3] as List;
      var schedule = const <Map<String, dynamic>>[];
      if (courses.isNotEmpty) {
        final state = await CourseService.runtimeState(
          courses.first.id.toString(),
        );
        final curriculum = state['curriculum'] as Map? ?? const {};
        schedule = (curriculum['schedule'] as List? ?? const [])
            .whereType<Map>()
            .map((item) => Map<String, dynamic>.from(item))
            .toList(growable: false);
      }
      if (!mounted) return;
      setState(() {
        final academy = academyResponse.data;
        _academy = academy == null
            ? null
            : _AcademyView(
                name: academy.name,
                subtitle: academy.address ?? '',
                teacher: '',
              );
        _tasks = (assignmentResponse.data ?? const [])
            .map(_AcademyTask.fromServer)
            .toList(growable: false);
        _attendancePresent = (attendanceResponse.data ?? const []).any(
          (log) => log.status == 'present',
        );
        _schedule = schedule;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = '학원 정보를 불러오지 못했습니다.';
        _loading = false;
      });
    }
  }

  /// 필요한 변수는 날짜다.
  /// 작동 원리는 서버 조회 계약과 같은 YYYY-MM-DD 문자열로 변환하는 것이다.
  String _dateKey(DateTime date) =>
      '${date.year}-${date.month.toString().padLeft(2, '0')}-${date.day.toString().padLeft(2, '0')}';

  /// 필요한 변수는 현재 학원·시간표·미리보기 여부다.
  /// 작동 원리는 HTML에 정의된 학원 정보·출석·시간표·제출·보고서·스냅샷·그룹을 한 모달의 7개 탭으로 연다.
  Future<void> _openAcademyDetails() async {
    final academy = _academy;
    if (academy == null) return;
    await showDialog<void>(
      context: context,
      builder: (_) => StudentAcademyDetailsDialog(
        academyId: widget.academyId,
        academyName: academy.name,
        subtitle: academy.subtitle,
        teacher: academy.teacher,
        fallbackSchedule: _schedule,
        preview: widget.initialAcademy != null,
      ),
    );
  }

  /// 필요한 변수는 현재 학원·과제·출석·시간표 상태다.
  /// 작동 원리는 HTML의 학원 정보, 오늘 할 일, 이번 주 수업 순서로 한 개 학생 작업 스크롤을 구성하는 것이다.
  @override
  Widget build(BuildContext context) {
    final scoped =
        const bool.fromEnvironment('AIFLOW_D1_CLASSROOM') &&
        widget.initialAcademy == null;
    final academy = _academy;
    final mobile = isStudentDensityMobile(context);
    return Scaffold(
      backgroundColor: const Color(0xFFf7f7f7),
      drawer: const AppDrawer(),
      body: SafeArea(
        child: Column(
          children: [
            Builder(
              builder: (context) => Ios26TopBar(
                brandColor: Colors.black,
                showLevelIndicator: false,
                onTitleTap: () => Navigator.of(context).pushNamedAndRemoveUntil(
                  '/student/dashboard',
                  (route) => false,
                ),
                onMenu: () => toggleAppDrawer(context),
                items: studentTopNavItems(
                  context,
                  active: StudentTopDestination.social,
                ),
              ),
            ),
            Expanded(
              child: _loading
                  ? const Center(child: CircularProgressIndicator())
                  : _error != null
                  ? Center(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(_error!),
                          const SizedBox(height: 12),
                          FilledButton(
                            onPressed: _load,
                            child: const Text('다시 불러오기'),
                          ),
                        ],
                      ),
                    )
                  : RefreshIndicator(
                      onRefresh: _load,
                      child: ListView(
                        physics: const AlwaysScrollableScrollPhysics(),
                        padding: EdgeInsets.fromLTRB(
                          studentDensityHorizontalPadding(context),
                          studentDensityVerticalPadding(context),
                          studentDensityHorizontalPadding(context),
                          40,
                        ),
                        children: [
                          Center(
                            child: ConstrainedBox(
                              constraints: const BoxConstraints(maxWidth: 1280),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  StudentDensityPageHeader(
                                    eyebrow: '',
                                    title: '학원',
                                    description: '오늘 수업과 과제를 한곳에서 확인합니다.',
                                    action: OutlinedButton(
                                      onPressed: _openAcademyDetails,
                                      child: const Text('학원 정보'),
                                    ),
                                  ),
                                  const SizedBox(height: 16),
                                  _AcademyInfoCard(
                                    academy: academy,
                                    attendancePresent: _attendancePresent,
                                    remainingTasks: _tasks
                                        .where((task) => !task.completed)
                                        .length,
                                    nextClass: scoped
                                        ? null
                                        : _schedule.isEmpty
                                        ? '미등록'
                                        : _schedule.first['time']?.toString() ??
                                              '시간 미정',
                                  ),
                                  const SizedBox(height: 12),
                                  if (scoped) ...[
                                    _TodayAcademyCard(tasks: _tasks),
                                    const SizedBox(height: 12),
                                    ListTile(
                                      tileColor: Colors.white,
                                      title: const Text('시간표와 제출 기록'),
                                      trailing: const Icon(Icons.chevron_right),
                                      onTap: _openAcademyDetails,
                                    ),
                                  ] else if (mobile)
                                    _TodayAcademyCard(tasks: _tasks)
                                  else
                                    Row(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Expanded(
                                          flex: 13,
                                          child: _TodayAcademyCard(
                                            tasks: _tasks,
                                          ),
                                        ),
                                        const SizedBox(width: 12),
                                        Expanded(
                                          flex: 7,
                                          child: _AcademyTimetableCard(
                                            schedule: _schedule,
                                          ),
                                        ),
                                      ],
                                    ),
                                  if (mobile && !scoped) ...[
                                    const SizedBox(height: 12),
                                    _AcademyTimetableCard(schedule: _schedule),
                                  ],
                                ],
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
            ),
          ],
        ),
      ),
    );
  }
}

class _AcademyInfoCard extends StatelessWidget {
  const _AcademyInfoCard({
    required this.academy,
    required this.attendancePresent,
    required this.remainingTasks,
    required this.nextClass,
  });
  final _AcademyView? academy;
  final bool attendancePresent;
  final int remainingTasks;
  final String? nextClass;

  /// 필요한 변수는 학원 메타·출석·다음 수업·남은 과제다.
  /// 작동 원리는 학원 로고와 세 핵심 상태를 HTML 상단 카드의 3열 통계로 표시하는 것이다.
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(18),
    decoration: _academyCardDecoration(),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'ACADEMY',
          style: TextStyle(
            fontSize: 13,
            letterSpacing: 1.6,
            color: Colors.black54,
            fontWeight: FontWeight.w900,
          ),
        ),
        const SizedBox(height: 14),
        Row(
          children: [
            Container(
              width: 46,
              height: 46,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: const Color(0xFF202022),
                borderRadius: BorderRadius.circular(12),
              ),
              child: const Text(
                'A',
                style: TextStyle(
                  color: Colors.white,
                  fontWeight: FontWeight.w900,
                ),
              ),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    academy?.name ?? '학원',
                    style: const TextStyle(
                      fontSize: 24,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                  if (academy != null &&
                      (academy!.subtitle.isNotEmpty ||
                          academy!.teacher.isNotEmpty))
                    Text(
                      [
                        academy!.subtitle,
                        academy!.teacher,
                      ].where((e) => e.isNotEmpty).join(' · '),
                      style: const TextStyle(
                        fontSize: 14,
                        color: Colors.black54,
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
        const Divider(height: 32, color: Color(0xFFE0E0E2)),
        Row(
          children: [
            if (nextClass != null)
              _AcademyMetric(
                label: '오늘 출석',
                value: attendancePresent ? '출석 완료' : '확인 전',
              ),
            if (nextClass != null)
              _AcademyMetric(label: '첫 일정', value: nextClass!),
            _AcademyMetric(label: '남은 과제', value: '$remainingTasks개'),
          ],
        ),
      ],
    ),
  );
}

class _AcademyMetric extends StatelessWidget {
  const _AcademyMetric({required this.label, required this.value});
  final String label;
  final String value;

  /// 필요한 변수는 상태 레이블과 값이다.
  /// 작동 원리는 세 통계를 동일 너비로 정렬해 빠르게 비교하게 하는 것이다.
  @override
  Widget build(BuildContext context) => Expanded(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: const TextStyle(fontSize: 13, color: Colors.black54),
        ),
        const SizedBox(height: 5),
        Text(
          value,
          style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w900),
        ),
      ],
    ),
  );
}

class _TodayAcademyCard extends StatelessWidget {
  const _TodayAcademyCard({required this.tasks});
  final List<_AcademyTask> tasks;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(18),
    decoration: _academyCardDecoration(),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            const Expanded(
              child: Text(
                '오늘 할 일',
                style: TextStyle(fontWeight: FontWeight.w900, fontSize: 20),
              ),
            ),
            _SmallBadge(
              label: '${tasks.where((task) => !task.completed).length}개 남음',
            ),
          ],
        ),
        const SizedBox(height: 14),
        if (tasks.isEmpty) const Text('배정된 과제가 없습니다.'),
        for (final task in [
          ...tasks.where((t) => !t.completed),
          ...tasks.where((t) => t.completed),
        ])
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: Icon(
              task.completed ? Icons.check_circle : Icons.assignment_outlined,
              color: const Color(0xff1f50ed),
            ),
            title: Text(
              task.title,
              style: const TextStyle(fontWeight: FontWeight.w800),
            ),
            subtitle: Text(
              [
                task.time,
                task.detail,
                task.action,
              ].where((v) => v.isNotEmpty).join(' · '),
            ),
          ),
      ],
    ),
  );
}

class _AcademyTimetableCard extends StatelessWidget {
  const _AcademyTimetableCard({required this.schedule});
  final List<Map<String, dynamic>> schedule;

  /// 필요한 변수는 코스 런타임 시간표다.
  /// 작동 원리는 이번 주 수업 제목과 첫 세 일정을 시안의 회색 수업 행으로 표시하는 것이다.
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(18),
    decoration: _academyCardDecoration(),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          '코스 시간표',
          style: TextStyle(
            fontSize: 13,
            letterSpacing: 1.6,
            color: Colors.black54,
            fontWeight: FontWeight.w900,
          ),
        ),
        const SizedBox(height: 8),
        const Text(
          '이번 주 수업',
          style: TextStyle(fontSize: 25, fontWeight: FontWeight.w900),
        ),
        const SizedBox(height: 20),
        if (schedule.isEmpty) const Text('등록된 코스 일정이 없습니다.'),
        for (final item in schedule)
          Container(
            margin: const EdgeInsets.only(bottom: 8),
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: const Color(0xFFF7F7F8),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Row(
              children: [
                const CircleAvatar(
                  backgroundColor: Colors.white,
                  child: Text('학'),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    item['title']?.toString() ?? '수업',
                    style: const TextStyle(fontWeight: FontWeight.w900),
                  ),
                ),
                Text(
                  item['time']?.toString() ?? '시간 미정',
                  style: const TextStyle(fontSize: 13, color: Colors.black45),
                ),
              ],
            ),
          ),
      ],
    ),
  );
}

class _SmallBadge extends StatelessWidget {
  const _SmallBadge({required this.label});
  final String label;

  /// 필요한 변수는 짧은 상태 문구다.
  /// 작동 원리는 회색 캡슐로 남은 과제 수를 제목 옆에 표시하는 것이다.
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
    decoration: BoxDecoration(
      color: const Color(0xFFEAF0FF),
      borderRadius: BorderRadius.circular(12),
      border: Border.all(color: const Color(0xFFE0E0E2)),
    ),
    child: Text(
      label,
      style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w800),
    ),
  );
}

class _AcademyView {
  const _AcademyView({
    required this.name,
    required this.subtitle,
    required this.teacher,
  });
  final String name;
  final String subtitle;
  final String teacher;

  /// 필요한 변수는 미리보기 학원 맵이다.
  /// 작동 원리는 이름·반·담당자 값을 안전하게 화면 모델로 변환하는 것이다.
  factory _AcademyView.fromMap(Map<String, dynamic> map) => _AcademyView(
    name: map['name']?.toString() ?? '학원',
    subtitle: map['subtitle']?.toString() ?? '',
    teacher: map['teacher']?.toString() ?? '',
  );
}

class _AcademyTask {
  const _AcademyTask({
    required this.title,
    required this.detail,
    required this.time,
    required this.action,
    required this.completed,
  });
  final String title;
  final String detail;
  final String time;
  final String action;
  final bool completed;

  /// 필요한 변수는 미리보기 과제 맵이다.
  /// 작동 원리는 화면에 필요한 다섯 필드를 기본값과 함께 읽는 것이다.
  factory _AcademyTask.fromMap(Map<String, dynamic> map) => _AcademyTask(
    title: map['title']?.toString() ?? '학원 과제',
    detail: map['detail']?.toString() ?? '',
    time: map['time']?.toString() ?? '',
    action: map['action']?.toString() ?? '',
    completed: map['completed'] == true,
  );

  /// 필요한 변수는 서버 과제·제출 상태다.
  /// 작동 원리는 과제 제목·메시지·마감일과 제출 여부를 학생 작업 행으로 변환하는 것이다.
  factory _AcademyTask.fromServer(StudentAssignmentTask task) => _AcademyTask(
    title: task.assignment.title ?? '학원 과제',
    detail: task.assignment.message ?? '',
    time: task.assignment.dueDate ?? '',
    action: {'graded', 'submitted'}.contains(task.submission.status)
        ? '제출 완료'
        : '미제출',
    completed: {'graded', 'submitted'}.contains(task.submission.status),
  );
}

/// 필요한 변수는 없다.
/// 작동 원리는 학원 섹션에 동일한 흰 표면·모서리·테두리를 적용하는 것이다.
BoxDecoration _academyCardDecoration() => BoxDecoration(
  color: Colors.white,
  borderRadius: BorderRadius.circular(12),
  border: Border.all(color: const Color(0xFFE0E0E2)),
);
