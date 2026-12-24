import 'dart:async';

import 'package:flutter/material.dart';

import 'package:s11/shared/services/api/api_client.dart';
import 'package:s11/shared/services/api/course_service.dart';
import 'package:s11/shared/services/api/student_facing_api_error.dart';
import 'package:s11/shared/ui/drawer/app_drawer.dart';
import 'package:s11/shared/ui/ios26/ios26_chrome.dart';
import 'package:s11/shared/ui/student_density/student_density.dart';
import 'package:s11/shared/ui/student_density/student_top_navigation.dart';

class SchedulePage extends StatefulWidget {
  const SchedulePage({
    super.key,
    this.courseId,
    this.initialSchedule,
    this.initialDate,
  });

  static const routeName = '/schedule';
  final String? courseId;
  final List<Map<String, dynamic>>? initialSchedule;
  final DateTime? initialDate;

  @override
  State<SchedulePage> createState() => _SchedulePageState();
}

class _SchedulePageState extends State<SchedulePage> {
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _schedule = const [];
  List<StudentScheduleTask> _personalTasks = const [];
  bool _savingPersonalTask = false;
  bool _readingPersonal = false;
  bool _personalError = false;
  bool get _locked => _savingPersonalTask || _readingPersonal || _personalError;
  bool _daily = true;
  late DateTime _selectedDate;

  /// 필요한 변수는 선택 날짜와 선택적 초기 일정이다.
  /// 작동 원리는 미리보기 데이터가 있으면 즉시 렌더하고 실제 화면은 코스 런타임 일정을 한 번 조회하는 것이다.
  @override
  void initState() {
    super.initState();
    _selectedDate = DateUtils.dateOnly(widget.initialDate ?? DateTime.now());
    final initialSchedule = widget.initialSchedule;
    if (initialSchedule != null) {
      _schedule = initialSchedule;
      _loading = false;
    } else {
      unawaited(_loadRuntimeSchedule());
      unawaited(_loadPersonalSchedule());
    }
  }

  /// 필요한 변수는 로그인 학생의 개인 일정 API다.
  /// 전체 목록을 덮어쓰는 저장 API이므로 조회가 끝날 때까지 변경을 차단한다.
  Future<void> _loadPersonalSchedule() async {
    if (_savingPersonalTask || _readingPersonal) return;
    setState(() => _readingPersonal = true);
    try {
      final response = await ApiClient.instance.listMyStudentSchedule(
        forEditing: true,
      );
      if (response.data == null) throw const FormatException();
      if (!mounted) return;
      setState(() {
        _personalTasks = response.data!;
        _personalError = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _personalError = true);
    } finally {
      if (mounted) setState(() => _readingPersonal = false);
    }
  }

  /// 필요한 변수는 현재 개인 일정 전체와 새 제목·날짜다.
  /// 작동 원리: 서버의 전체 동기화 계약에 맞춰 기존 날짜별 제목을 보존한 뒤 새 일정 하나를 추가하고 화면 상태를 즉시 갱신한다.
  Future<void> _savePersonalSchedule(_PersonalScheduleDraft draft) async {
    if (_locked) return;
    final tasksByDate = <DateTime, List<StudentScheduleTask>>{};
    for (final task in _personalTasks) {
      final date = DateTime.tryParse(task.date);
      if (date == null || task.title.trim().isEmpty) continue;
      tasksByDate
          .putIfAbsent(DateUtils.dateOnly(date), () => <StudentScheduleTask>[])
          .add(task);
    }
    final selectedDate = DateUtils.dateOnly(draft.date);
    final tasks = tasksByDate.putIfAbsent(
      selectedDate,
      () => <StudentScheduleTask>[],
    );
    if (tasks.any(
      (task) => task.title == draft.title && task.startTime == draft.startTime,
    )) {
      _showScheduleMessage('같은 날짜와 시간에 이미 등록된 일정이에요.');
      return;
    }
    final newTask = StudentScheduleTask(
      taskId: 'local-${DateTime.now().microsecondsSinceEpoch}',
      date: _scheduleDateKey(selectedDate),
      title: draft.title,
      startTime: draft.startTime,
      endTime: draft.endTime,
    );
    tasks.add(newTask);

    setState(() => _savingPersonalTask = true);
    try {
      await ApiClient.instance.syncMyStudentSchedule(tasksByDate);
      if (!mounted) return;
      setState(() {
        _personalTasks = [..._personalTasks, newTask];
        _selectedDate = selectedDate;
      });
      _showScheduleMessage('개인 일정을 저장했어요.');
    } catch (error) {
      if (!mounted) return;
      _showScheduleMessage(
        studentFacingApiError(
          error,
          fallback: '개인 일정을 저장하지 못했어요.',
          unavailable: '일정 저장 연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.',
        ),
      );
    } finally {
      if (mounted) setState(() => _savingPersonalTask = false);
    }
  }

  Future<void> _deletePersonalSchedule(String taskId) async {
    if (_locked) return;
    final remaining = _personalTasks
        .where((task) => task.taskId != taskId)
        .toList(growable: false);
    if (remaining.length == _personalTasks.length) return;
    final tasksByDate = <DateTime, List<StudentScheduleTask>>{};
    for (final task in remaining) {
      final date = DateTime.tryParse(task.date);
      if (date == null || task.title.trim().isEmpty) continue;
      tasksByDate
          .putIfAbsent(DateUtils.dateOnly(date), () => <StudentScheduleTask>[])
          .add(task);
    }
    setState(() => _savingPersonalTask = true);
    try {
      await ApiClient.instance.syncMyStudentSchedule(tasksByDate);
      if (!mounted) return;
      setState(() => _personalTasks = remaining);
      _showScheduleMessage('개인 일정이 삭제됐어요.');
    } catch (error) {
      if (!mounted) return;
      _showScheduleMessage(
        studentFacingApiError(
          error,
          fallback: '개인 일정을 삭제하지 못했어요.',
          unavailable: '일정 저장 연결이 불안정해요. 잠시 후 다시 시도해 주세요.',
        ),
      );
    } finally {
      if (mounted) setState(() => _savingPersonalTask = false);
    }
  }

  /// 필요한 변수는 선택 날짜와 모바일 화면 문맥이다.
  /// 작동 원리: 레퍼런스형 둥근 바텀시트에서 제목·날짜를 검증하고 사용자가 저장을 확정한 경우에만 서버 동기화를 시작한다.
  Future<void> _openAddPersonalSchedule() async {
    final titleController = TextEditingController();
    final formKey = GlobalKey<FormState>();
    var draftDate = _selectedDate;
    var draftStart = const TimeOfDay(hour: 18, minute: 0);
    var draftEnd = const TimeOfDay(hour: 19, minute: 0);
    final draft = await showModalBottomSheet<_PersonalScheduleDraft>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      barrierColor: Colors.black.withValues(alpha: .52),
      builder: (sheetContext) => StatefulBuilder(
        builder: (context, setSheetState) => Padding(
          padding: EdgeInsets.only(
            bottom: MediaQuery.viewInsetsOf(context).bottom,
          ),
          child: Container(
            padding: const EdgeInsets.fromLTRB(22, 12, 22, 24),
            decoration: const BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.vertical(top: Radius.circular(30)),
            ),
            child: SafeArea(
              top: false,
              child: Form(
                key: formKey,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Center(
                      child: Container(
                        width: 42,
                        height: 5,
                        decoration: BoxDecoration(
                          color: const Color(0xFF4B4B54),
                          borderRadius: const BorderRadius.all(
                            Radius.circular(8),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 24),
                    const Text(
                      '개인 일정 추가',
                      style: TextStyle(
                        fontSize: 28,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 7),
                    const Text(
                      '날짜와 시작·종료 시간을 지정해 학습 계획에 추가하세요.',
                      style: TextStyle(
                        color: Colors.black54,
                        fontSize: 14,
                        height: 1.45,
                      ),
                    ),
                    const SizedBox(height: 22),
                    TextFormField(
                      key: const ValueKey('personal-schedule-title'),
                      controller: titleController,
                      autofocus: true,
                      textInputAction: TextInputAction.done,
                      maxLength: 60,
                      validator: (value) =>
                          value == null || value.trim().isEmpty
                          ? '일정 제목을 입력해 주세요.'
                          : null,
                      decoration: const InputDecoration(
                        labelText: '일정 제목',
                        hintText: '예: 이차함수 오답 복습',
                        prefixIcon: Icon(Icons.edit_calendar_rounded),
                      ),
                    ),
                    const SizedBox(height: 10),
                    OutlinedButton.icon(
                      key: const ValueKey('personal-schedule-date'),
                      onPressed: () async {
                        final selected = await showDatePicker(
                          context: context,
                          initialDate: draftDate,
                          firstDate: DateTime.now().subtract(
                            const Duration(days: 365),
                          ),
                          lastDate: DateTime.now().add(
                            const Duration(days: 730),
                          ),
                        );
                        if (selected == null) return;
                        setSheetState(
                          () => draftDate = DateUtils.dateOnly(selected),
                        );
                      },
                      icon: const Icon(Icons.calendar_month_rounded),
                      label: Text(_scheduleDateLabel(draftDate)),
                      style: OutlinedButton.styleFrom(
                        minimumSize: const Size.fromHeight(54),
                        alignment: Alignment.centerLeft,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        Expanded(
                          child: OutlinedButton.icon(
                            key: const ValueKey('personal-schedule-start'),
                            onPressed: () async {
                              final selected = await showTimePicker(
                                context: context,
                                initialTime: draftStart,
                              );
                              if (selected == null) return;
                              setSheetState(() {
                                draftStart = selected;
                                if (_minutesOf(draftEnd) <=
                                    _minutesOf(draftStart)) {
                                  draftEnd = selected.hour == 23
                                      ? const TimeOfDay(hour: 23, minute: 59)
                                      : TimeOfDay(
                                          hour: selected.hour + 1,
                                          minute: selected.minute,
                                        );
                                }
                              });
                            },
                            icon: const Icon(Icons.schedule_rounded),
                            label: Text('시작 ${_timeLabel(draftStart)}'),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: OutlinedButton.icon(
                            key: const ValueKey('personal-schedule-end'),
                            onPressed: () async {
                              final selected = await showTimePicker(
                                context: context,
                                initialTime: draftEnd,
                              );
                              if (selected == null) return;
                              if (!context.mounted) return;
                              if (_minutesOf(selected) <=
                                  _minutesOf(draftStart)) {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(
                                    content: Text('종료 시간은 시작 시간보다 늦어야 합니다.'),
                                  ),
                                );
                                return;
                              }
                              setSheetState(() => draftEnd = selected);
                            },
                            icon: const Icon(Icons.schedule_outlined),
                            label: Text('종료 ${_timeLabel(draftEnd)}'),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    FilledButton(
                      key: const ValueKey('personal-schedule-save'),
                      onPressed: () {
                        if (formKey.currentState?.validate() != true) return;
                        Navigator.of(sheetContext).pop(
                          _PersonalScheduleDraft(
                            title: titleController.text.trim(),
                            date: draftDate,
                            startTime: _timeValue(draftStart),
                            endTime: _timeValue(draftEnd),
                          ),
                        );
                      },
                      style: FilledButton.styleFrom(
                        backgroundColor: const Color(0xFF1f50ed),
                        minimumSize: const Size.fromHeight(56),
                        shape: RoundedRectangleBorder(
                          borderRadius: const BorderRadius.all(
                            Radius.circular(8),
                          ),
                        ),
                      ),
                      child: const Text(
                        '일정 저장',
                        style: TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
    // 바텀시트 역방향 애니메이션 동안 입력 위젯이 컨트롤러를 잠시 더 참조하므로
    // 전환이 끝난 뒤 해제해 dispose 이후 접근을 막는다.
    await Future<void>.delayed(const Duration(milliseconds: 320));
    titleController.dispose();
    if (draft == null || !mounted) return;
    await _savePersonalSchedule(draft);
  }

  /// 필요한 변수는 일정 저장 결과 문구다.
  /// 작동 원리: 이전 안내를 지우고 현재 저장 결과 하나만 화면 하단에 표시한다.
  void _showScheduleMessage(String message) {
    ScaffoldMessenger.of(context)
      ..clearSnackBars()
      ..showSnackBar(SnackBar(content: Text(message)));
  }

  /// 필요한 변수는 선택 코스 또는 첫 수강 코스다.
  /// 작동 원리는 코스 ID를 한 번 결정한 뒤 런타임의 curriculum.schedule만 화면 모델로 보관하는 것이다.
  Future<void> _loadRuntimeSchedule() async {
    String? courseId = widget.courseId;
    if (courseId == null || courseId.trim().isEmpty) {
      try {
        final myCourses = await CourseService.fetchMyCourses();
        if (myCourses.isNotEmpty) courseId = myCourses.first.id;
      } catch (_) {}
    }
    if (courseId == null || courseId.trim().isEmpty) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = '코스 ID가 없어 일정을 불러올 수 없습니다.';
      });
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final state = await CourseService.runtimeState(courseId);
      final curriculum = state['curriculum'] as Map? ?? const {};
      final schedule = curriculum['schedule'] as List? ?? const [];
      if (!mounted) return;
      setState(() {
        _schedule = schedule
            .whereType<Map>()
            .map((item) => Map<String, dynamic>.from(item))
            .toList(growable: false);
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = '일정을 불러오지 못했습니다.';
      });
    }
  }

  void _moveMonth(int delta) {
    final targetMonth = DateTime(
      _selectedDate.year,
      _selectedDate.month + delta,
    );
    final targetDay = _selectedDate.day.clamp(
      1,
      DateUtils.getDaysInMonth(targetMonth.year, targetMonth.month),
    );
    setState(
      () => _selectedDate = DateTime(
        targetMonth.year,
        targetMonth.month,
        targetDay,
      ),
    );
  }

  /// 필요한 변수는 현재 화면 문맥이다.
  /// 작동 원리는 모든 폭에서 공용 드로어를 햄버거로 열고, PC만 중앙 메뉴를 추가하는 것이다.
  Widget _buildHeader(BuildContext context) {
    return Ios26TopBar(
      brandColor: Colors.black,
      showLevelIndicator: false,
      showUtilityActions: true,
      onMenu: () => toggleAppDrawer(context),
      onTitleTap: () => Navigator.of(
        context,
      ).pushNamedAndRemoveUntil('/student/dashboard', (route) => false),
      items: studentTopNavItems(
        context,
        active: StudentTopDestination.learning,
      ),
    );
  }

  /// 필요한 변수는 화면 너비·주간/월간 상태·선택 날짜·런타임 일정이다.
  /// 작동 원리는 780px 이하에서는 일정과 요약을 세로로, PC에서는 시안 비율의 2열로 배치하는 것이다.
  @override
  Widget build(BuildContext context) {
    final mobile = isStudentDensityMobile(context);
    final personalSchedule = _personalTasks
        .map(
          (task) => <String, dynamic>{
            'task_id': task.taskId,
            'date': task.date,
            'title': task.title,
            'type': '개인',
            'detail': '내 학습 일정',
            'status': '예정',
            'time': _studentScheduleTimeLabel(task),
            'start_time': task.startTime,
            'end_time': task.endTime,
            'personal_task_id': task.taskId,
          },
        )
        .toList(growable: false);
    final visibleSchedule = <Map<String, dynamic>>[
      ..._schedule,
      ...personalSchedule,
    ];
    final selectedSchedule = visibleSchedule
        .where((item) => _scheduleMatchesDate(item, _selectedDate))
        .toList(growable: false);
    final scheduleCard = _loading
        ? const _ScheduleLoadingCard()
        : _error != null
        ? _EmptyScheduleCard(message: _error!)
        : _daily
        ? _DailyScheduleCard(
            selectedDate: _selectedDate,
            schedule: selectedSchedule,
          )
        : _MonthlyScheduleCard(
            selectedDate: _selectedDate,
            schedule: visibleSchedule,
            onSelectDate: (date) => setState(() => _selectedDate = date),
            onMoveMonth: _moveMonth,
          );
    final today = DateUtils.dateOnly(DateTime.now());
    final monday = DateTime(
      _selectedDate.year,
      _selectedDate.month,
      _selectedDate.day - _selectedDate.weekday + 1,
    );
    void select(DateTime d) => setState(() => _selectedDate = d);
    Widget weekButton(int offset) {
      final date = DateTime(monday.year, monday.month, monday.day + offset);
      final active = DateUtils.isSameDay(_selectedDate, date);
      final dot = visibleSchedule.any(
        (item) => _scheduleMatchesDate(item, date),
      );
      return Expanded(
        child: Semantics(
          selected: active,
          button: true,
          label: _scheduleDateLabel(date),
          child: InkWell(
            onTap: () => select(date),
            child: Container(
              margin: const EdgeInsets.all(2),
              padding: const EdgeInsets.symmetric(vertical: 8),
              decoration: BoxDecoration(
                color: active ? const Color(0xff1f50ed) : Colors.white,
                borderRadius: const BorderRadius.all(Radius.circular(8)),
              ),
              child: Column(
                children: [
                  Text(
                    '월화수목금토일'[offset],
                    style: TextStyle(
                      color: active ? Colors.white : Colors.black54,
                      fontSize: 13,
                    ),
                  ),
                  Text(
                    '${date.day}',
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.bold,
                      color: active ? Colors.white : Colors.black,
                    ),
                  ),
                  Container(
                    width: 5,
                    height: 5,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: dot
                          ? (active ? Colors.white : const Color(0xff1f50ed))
                          : Colors.transparent,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      );
    }

    final week = Column(
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                _monthLabel(_selectedDate),
                style: const TextStyle(
                  fontSize: 19,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
            TextButton(onPressed: () => select(today), child: const Text('오늘')),
            for (final n in [-7, 7])
              IconButton(
                tooltip: n < 0 ? '지난주' : '다음 주',
                icon: Icon(n < 0 ? Icons.chevron_left : Icons.chevron_right),
                onPressed: () => select(
                  DateTime(
                    _selectedDate.year,
                    _selectedDate.month,
                    _selectedDate.day + n,
                  ),
                ),
              ),
          ],
        ),
        Row(children: List.generate(7, weekButton)),
      ],
    );
    final summaryCard = _TodaySummaryCard(
      selectedDate: _selectedDate,
      schedule: selectedSchedule,
      savingPersonalTask: _savingPersonalTask,
      title: DateUtils.isSameDay(today, _selectedDate)
          ? '오늘 일정'
          : '${_selectedDate.month}월 ${_selectedDate.day}일',
      onAddPersonalSchedule: _locked ? null : _openAddPersonalSchedule,
      onDeletePersonalSchedule: _locked ? null : _deletePersonalSchedule,
    );

    return Scaffold(
      backgroundColor: Colors.white,
      drawer: const AppDrawer(),
      body: SafeArea(
        child: Column(
          children: [
            Builder(builder: _buildHeader),
            Expanded(
              child: RefreshIndicator(
                onRefresh: () async {
                  await Future.wait([
                    _loadRuntimeSchedule(),
                    _loadPersonalSchedule(),
                  ]);
                },
                child: ListView(
                  padding: EdgeInsets.zero,
                  children: [
                    StudentDensityPage(
                      padding: EdgeInsets.fromLTRB(
                        studentDensityHorizontalPadding(context),
                        studentDensityVerticalPadding(context),
                        studentDensityHorizontalPadding(context),
                        40,
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Wrap(
                            alignment: WrapAlignment.spaceBetween,
                            crossAxisAlignment: WrapCrossAlignment.center,
                            spacing: 12,
                            runSpacing: 12,
                            children: [
                              const Text(
                                '학습 일정',
                                style: TextStyle(
                                  fontSize: 24,
                                  fontWeight: FontWeight.w800,
                                  color: Color(0xff151922),
                                  letterSpacing: -.8,
                                ),
                              ),
                              _ScheduleModeSwitch(
                                daily: _daily,
                                onChanged: (value) =>
                                    setState(() => _daily = value),
                              ),
                            ],
                          ),
                          SizedBox(height: mobile ? 14 : 20),
                          if (_personalError)
                            ListTile(
                              title: const Text('개인 일정을 불러오지 못했어요.'),
                              trailing: TextButton(
                                onPressed: _loadPersonalSchedule,
                                child: const Text('다시 시도'),
                              ),
                            ),
                          if (const bool.fromEnvironment(
                            'AIFLOW_D1_CLASSROOM',
                          )) ...[
                            if (_daily && _error != null)
                              ListTile(
                                title: Text(_error!),
                                trailing: TextButton(
                                  onPressed: _loadRuntimeSchedule,
                                  child: const Text('다시 시도'),
                                ),
                              ),
                            if (_daily) week else scheduleCard,
                            const SizedBox(height: 12),
                            if (_readingPersonal || _loading)
                              const LinearProgressIndicator(),
                            if (!_loading && !_readingPersonal) summaryCard,
                            if (_daily &&
                                _error == null &&
                                selectedSchedule.isNotEmpty)
                              ExpansionTile(
                                title: const Text('시간별 일정 보기'),
                                children: [scheduleCard],
                              ),
                            ListTile(
                              title: const Text('지난 학습 보기'),
                              trailing: const Icon(Icons.chevron_right),
                              onTap: () => Navigator.pushNamed(
                                context,
                                '/schedule/history',
                              ),
                            ),
                          ] else if (mobile)
                            Column(
                              key: const ValueKey('schedule-mobile-layout'),
                              children: [
                                scheduleCard,
                                const SizedBox(height: 14),
                                summaryCard,
                              ],
                            )
                          else
                            Row(
                              key: const ValueKey('schedule-desktop-layout'),
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Expanded(flex: 155, child: scheduleCard),
                                const SizedBox(width: 14),
                                Expanded(flex: 65, child: summaryCard),
                              ],
                            ),
                        ],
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

class _ScheduleModeSwitch extends StatelessWidget {
  const _ScheduleModeSwitch({required this.daily, required this.onChanged});
  final bool daily;
  final ValueChanged<bool> onChanged;

  /// 필요한 변수는 주간 선택 여부다.
  /// 작동 원리는 두 동일 너비 버튼 중 활성 보기만 검은 캡슐로 표시하는 것이다.
  @override
  Widget build(BuildContext context) => SizedBox(
    width: MediaQuery.textScalerOf(context).scale(14) > 18 ? 218 : 168,
    child: Container(
      padding: const EdgeInsets.all(5),
      decoration: BoxDecoration(
        color: const Color(0xfff5f7fb),
        borderRadius: const BorderRadius.all(Radius.circular(8)),
        border: Border.all(color: const Color(0xffe5e9f1)),
      ),
      child: Row(
        children: [
          _ModeButton(
            label: '일간',
            selected: daily,
            onTap: () => onChanged(true),
          ),
          _ModeButton(
            label: '월간',
            selected: !daily,
            onTap: () => onChanged(false),
          ),
        ],
      ),
    ),
  );
}

class _ModeButton extends StatelessWidget {
  const _ModeButton({
    required this.label,
    required this.selected,
    required this.onTap,
  });
  final String label;
  final bool selected;
  final VoidCallback onTap;

  /// 필요한 변수는 레이블·선택 상태·전환 콜백이다.
  /// 작동 원리는 선택 상태에 따라 검정/투명 배경과 흰색/회색 글자를 전환하는 것이다.
  @override
  Widget build(BuildContext context) => Expanded(
    child: InkWell(
      borderRadius: const BorderRadius.all(Radius.circular(8)),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 12),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: selected ? const Color(0xFF1f50ed) : Colors.transparent,
          borderRadius: const BorderRadius.all(Radius.circular(8)),
        ),
        child: Text(
          label,
          style: TextStyle(
            color: selected ? Colors.white : const Color(0xff586475),
            fontWeight: FontWeight.w800,
          ),
        ),
      ),
    ),
  );
}

class _DailyScheduleCard extends StatelessWidget {
  const _DailyScheduleCard({
    required this.selectedDate,
    required this.schedule,
  });
  final DateTime selectedDate;
  final List<Map<String, dynamic>> schedule;

  /// 필요한 변수는 오늘 날짜와 일정 목록이다.
  /// 작동 원리는 0시부터 23시까지 시간축에 일정을 시작 시간순으로 배치한다.
  @override
  Widget build(BuildContext context) {
    final mobile = isStudentDensityMobile(context);
    final sorted = [...schedule]
      ..sort((a, b) => _scheduleStartTime(a).compareTo(_scheduleStartTime(b)));
    return Container(
      padding: EdgeInsets.fromLTRB(
        mobile ? 14 : 20,
        mobile ? 18 : 24,
        mobile ? 14 : 20,
        18,
      ),
      decoration: mobile
          ? BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: const Color(0xffe5e9f1)),
            )
          : _cardDecoration(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Expanded(
                child: Text(
                  bool.fromEnvironment('AIFLOW_D1_CLASSROOM')
                      ? '시간표'
                      : '오늘 시간표',
                  style: TextStyle(fontSize: 24, fontWeight: FontWeight.w800),
                ),
              ),
              Text(
                _scheduleDateLabel(selectedDate),
                style: const TextStyle(
                  color: Colors.black54,
                  fontSize: 12,
                  fontWeight: FontWeight.w800,
                ),
              ),
            ],
          ),
          const SizedBox(height: 18),
          for (var hour = 0; hour <= 23; hour++)
            _HourlyScheduleRow(
              hour: hour,
              items: sorted
                  .where((item) => _scheduleStartHour(item) == hour)
                  .toList(growable: false),
            ),
        ],
      ),
    );
  }
}

class _HourlyScheduleRow extends StatelessWidget {
  const _HourlyScheduleRow({required this.hour, required this.items});
  final int hour;
  final List<Map<String, dynamic>> items;

  @override
  Widget build(BuildContext context) {
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 52,
            child: Padding(
              padding: const EdgeInsets.only(top: 10),
              child: Text(
                '${hour.toString().padLeft(2, '0')}:00',
                style: const TextStyle(
                  color: Colors.black45,
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ),
          Container(width: 1, color: const Color(0xFFE1E1E3)),
          const SizedBox(width: 10),
          Expanded(
            child: Container(
              constraints: const BoxConstraints(minHeight: 48),
              padding: const EdgeInsets.only(bottom: 6),
              child: items.isEmpty
                  ? const SizedBox.shrink()
                  : Column(
                      children: [
                        for (final item in items) _TimelineItem(data: item),
                      ],
                    ),
            ),
          ),
        ],
      ),
    );
  }
}

class _MonthDayButton extends StatelessWidget {
  const _MonthDayButton({
    required this.date,
    required this.selected,
    required this.hasTask,
    required this.onTap,
  });
  final DateTime date;
  final bool selected;
  final bool hasTask;
  final ValueChanged<DateTime> onTap;

  /// 필요한 변수는 날짜·선택 상태·과제 존재 여부다.
  /// 작동 원리는 모바일의 미선택 날짜는 배경·외곽선을 없애고 선택일만 검은 면으로 강조하는 것이다.
  @override
  Widget build(BuildContext context) {
    return InkWell(
      key: ValueKey('schedule-month-day-${_scheduleDateKey(date)}'),
      borderRadius: const BorderRadius.all(Radius.circular(8)),
      onTap: () => onTap(date),
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: selected ? const Color(0xff1f50ed) : Colors.white,
          borderRadius: const BorderRadius.all(Radius.circular(8)),
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text(
              '${date.day}',
              style: TextStyle(color: selected ? Colors.white : Colors.black),
            ),
            const SizedBox(height: 3),
            if (hasTask)
              Container(
                width: 5,
                height: 5,
                decoration: BoxDecoration(
                  color: selected ? Colors.white : Colors.black,
                  shape: BoxShape.circle,
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _TimelineItem extends StatelessWidget {
  const _TimelineItem({required this.data});
  final Map<String, dynamic> data;

  /// 필요한 변수는 일정의 시간·종류·제목·상태다.
  /// 작동 원리는 시간축과 흰색 일정 행을 분리해 시안의 16:00/19:30/22:00 흐름으로 표시하는 것이다.
  @override
  Widget build(BuildContext context) {
    final time = data['time']?.toString() ?? _timeFromDueDate(data['due_date']);
    final title = data['title']?.toString() ?? '학습 일정';
    final type = data['type']?.toString() ?? '과제';
    final detail = data['detail']?.toString() ?? '오늘 학습';
    final status = data['status']?.toString() ?? '예정';
    final dDay = _scheduleDday(data);
    return Padding(
      padding: const EdgeInsets.only(bottom: 18),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 66,
            child: Padding(
              padding: const EdgeInsets.only(top: 16),
              child: Text(
                time,
                style: const TextStyle(fontSize: 10, color: Colors.black45),
              ),
            ),
          ),
          Expanded(
            child: Container(
              clipBehavior: Clip.antiAlias,
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: const BorderRadius.all(Radius.circular(8)),
                border: Border.all(color: const Color(0xFFE0E0E2)),
              ),
              child: Stack(
                children: [
                  const Positioned(
                    left: 0,
                    top: 0,
                    bottom: 0,
                    child: SizedBox(
                      width: 4,
                      child: ColoredBox(color: Colors.black),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.all(14),
                    child: Row(
                      children: [
                        Container(
                          width: 42,
                          height: 42,
                          alignment: Alignment.center,
                          decoration: BoxDecoration(
                            color: const Color(0xFFF7F7F8),
                            borderRadius: const BorderRadius.all(
                              Radius.circular(8),
                            ),
                          ),
                          child: Text(
                            type,
                            style: const TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                title,
                                style: const TextStyle(
                                  fontSize: 16,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                              const SizedBox(height: 3),
                              Text(
                                detail,
                                style: const TextStyle(
                                  fontSize: 11,
                                  color: Colors.black45,
                                ),
                              ),
                            ],
                          ),
                        ),
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            Text(
                              status,
                              style: const TextStyle(
                                fontSize: 9,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                            if (dDay != null) ...[
                              const SizedBox(height: 4),
                              Text(
                                dDay,
                                style: const TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                            ],
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _TodaySummaryCard extends StatelessWidget {
  const _TodaySummaryCard({
    required this.title,
    required this.selectedDate,
    required this.schedule,
    required this.savingPersonalTask,
    this.onAddPersonalSchedule,
    this.onDeletePersonalSchedule,
  });
  final String title;
  final DateTime selectedDate;
  final List<Map<String, dynamic>> schedule;
  final bool savingPersonalTask;
  final VoidCallback? onAddPersonalSchedule;
  final ValueChanged<String>? onDeletePersonalSchedule;

  static const _weekdays = ['월요일', '화요일', '수요일', '목요일', '금요일', '토요일', '일요일'];

  /// 필요한 변수는 선택 날짜와 해당 일정 목록이다.
  /// 작동 원리는 완료율·간단 일정 목록·개인 일정 버튼을 PC 우측 또는 모바일 하단 요약 카드에 표시하는 것이다.
  @override
  Widget build(BuildContext context) {
    final mobile = isStudentDensityMobile(context);
    final completed = schedule
        .where((item) => item['completed'] == true)
        .length;
    final total = schedule.length;
    final progress = total == 0 ? 0.0 : completed / total;
    final summaryItems = <Map<String, dynamic>>[
      ...schedule.where(
        (item) => (item['status']?.toString() ?? '').contains('진행'),
      ),
      ...schedule.where(
        (item) => !(item['status']?.toString() ?? '').contains('진행'),
      ),
    ];
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: mobile
          ? BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: const Color(0xffe5e9f1)),
            )
          : _cardDecoration(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  title,
                  style: const TextStyle(
                    fontSize: 22,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 11,
                  vertical: 8,
                ),
                decoration: BoxDecoration(
                  color: const Color(0xFFF7F7F8),
                  border: Border.all(color: const Color(0xFFE1E1E3)),
                  borderRadius: const BorderRadius.all(Radius.circular(8)),
                ),
                child: Text(
                  _weekdays[selectedDate.weekday - 1],
                  style: const TextStyle(
                    color: Colors.black54,
                    fontSize: 10,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 18),
          if (total > 0 &&
              schedule.any((item) => item.containsKey('completed')))
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: const Color(0xFFF7F7F8),
                borderRadius: const BorderRadius.all(Radius.circular(8)),
              ),
              child: Row(
                children: [
                  Text(
                    '${(progress * 100).round()}%',
                    style: const TextStyle(
                      fontSize: 30,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(width: 18),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '$completed개 완료',
                          style: const TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        const SizedBox(height: 8),
                        LinearProgressIndicator(
                          value: progress,
                          minHeight: 6,
                          color: const Color(0xff1f50ed),
                          backgroundColor: const Color(0xffe5e9f1),
                          borderRadius: const BorderRadius.all(
                            Radius.circular(8),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          const SizedBox(height: 14),
          if (schedule.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 12),
              child: Center(
                child: Text(
                  '선택한 날짜의 일정이 없습니다.',
                  style: TextStyle(color: Colors.black45, fontSize: 12),
                ),
              ),
            )
          else
            for (final item in summaryItems) ...[
              _SummaryTaskItem(
                data: item,
                onDelete: item['personal_task_id'] == null
                    ? null
                    : () => onDeletePersonalSchedule?.call(
                        item['personal_task_id'].toString(),
                      ),
              ),
              const SizedBox(height: 8),
            ],
          SizedBox(
            width: double.infinity,
            child: FilledButton.icon(
              onPressed: onAddPersonalSchedule,
              icon: const Icon(Icons.add_rounded, size: 17),
              label: Text(savingPersonalTask ? '저장 중…' : '개인 일정 추가'),
              style: FilledButton.styleFrom(
                minimumSize: const Size.fromHeight(46),
                backgroundColor: const Color(0xFF1f50ed),
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(
                  borderRadius: const BorderRadius.all(Radius.circular(8)),
                ),
                textStyle: const TextStyle(fontWeight: FontWeight.w800),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _PersonalScheduleDraft {
  const _PersonalScheduleDraft({
    required this.title,
    required this.date,
    required this.startTime,
    required this.endTime,
  });

  final String title;
  final DateTime date;
  final String startTime;
  final String endTime;
}

class _SummaryTaskItem extends StatelessWidget {
  const _SummaryTaskItem({required this.data, this.onDelete});
  final Map<String, dynamic> data;
  final VoidCallback? onDelete;

  /// 필요한 변수는 일정 종류·제목·상세·상태다.
  /// 작동 원리는 진행 중 일정은 검은 배경으로 강조하고 나머지는 얇은 테두리 행으로 요약한다.
  @override
  Widget build(BuildContext context) {
    final title = data['title']?.toString() ?? '학습 일정';
    final type = data['type']?.toString() ?? '과제';
    final time = data['time']?.toString().trim() ?? '';
    final detail = [
      if (time.isNotEmpty) time,
      if (data['personal_task_id'] == null && data['detail'] != null)
        data['detail'].toString(),
    ].join(' · ');
    final status = data['status']?.toString() ?? '예정';
    final dDay = _scheduleDday(data);
    final active = status.contains('진행');
    const foreground = Color(0xff151922);
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: active ? const Color(0xffeff4ff) : Colors.white,
        borderRadius: const BorderRadius.all(Radius.circular(8)),
        border: Border.all(
          color: active ? const Color(0xffcfdaff) : const Color(0xffe5e9f1),
        ),
      ),
      child: Row(
        children: [
          Container(
            width: 42,
            height: 42,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: active ? Colors.white : const Color(0xFFF7F7F8),
              borderRadius: const BorderRadius.all(Radius.circular(8)),
              border: Border.all(color: const Color(0xFFE2E2E4)),
            ),
            child: Text(
              type,
              textAlign: TextAlign.center,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800),
            ),
          ),
          const SizedBox(width: 11),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: foreground,
                    fontSize: 15,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  detail.isEmpty ? status : detail,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: const Color(0xff586475),
                    fontSize: 13,
                  ),
                ),
              ],
            ),
          ),
          if (dDay != null)
            Text(
              dDay,
              style: TextStyle(
                color: const Color(0xff586475),
                fontSize: 11,
                fontWeight: FontWeight.w800,
              ),
            ),
          if (onDelete != null)
            IconButton(
              key: ValueKey(
                'delete-personal-schedule-${data['personal_task_id']}',
              ),
              tooltip: '일정 삭제',
              onPressed: onDelete,
              icon: Icon(Icons.delete_outline_rounded, color: foreground),
            ),
        ],
      ),
    );
  }
}

class _MonthlyScheduleCard extends StatelessWidget {
  const _MonthlyScheduleCard({
    required this.selectedDate,
    required this.schedule,
    required this.onSelectDate,
    required this.onMoveMonth,
  });
  final DateTime selectedDate;
  final List<Map<String, dynamic>> schedule;
  final ValueChanged<DateTime> onSelectDate;
  final ValueChanged<int> onMoveMonth;

  /// 필요한 변수는 선택 월과 날짜 선택 콜백이다.
  /// 작동 원리는 월의 첫 요일과 일수를 계산해 7열 달력으로 표시하고 날짜를 누르면 주간 보기로 복귀하는 것이다.
  @override
  Widget build(BuildContext context) {
    final first = DateTime(selectedDate.year, selectedDate.month);
    final days = DateUtils.getDaysInMonth(
      selectedDate.year,
      selectedDate.month,
    );
    final leading = first.weekday - 1;
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: _cardDecoration(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  _monthLabel(selectedDate),
                  style: const TextStyle(
                    fontSize: 24,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
              _CircleAction(
                key: const ValueKey('schedule-previous-month'),
                icon: Icons.chevron_left,
                onTap: () => onMoveMonth(-1),
              ),
              const SizedBox(width: 8),
              _CircleAction(
                key: const ValueKey('schedule-next-month'),
                icon: Icons.chevron_right,
                onTap: () => onMoveMonth(1),
              ),
            ],
          ),
          const SizedBox(height: 18),
          Row(
            children: [
              for (final d in '월화수목금토일'.split(''))
                Expanded(child: Center(child: Text(d))),
            ],
          ),
          const SizedBox(height: 8),
          GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 7,
              mainAxisExtent: 44,
              mainAxisSpacing: 6,
              crossAxisSpacing: 6,
            ),
            itemCount: leading + days,
            itemBuilder: (context, index) {
              if (index < leading) return const SizedBox.shrink();
              final day = index - leading + 1;
              final date = DateTime(selectedDate.year, selectedDate.month, day);
              final selected = DateUtils.isSameDay(date, selectedDate);
              final hasSchedule = schedule.any((item) {
                final itemDate = _scheduleItemDate(item);
                return itemDate != null && DateUtils.isSameDay(itemDate, date);
              });
              return _MonthDayButton(
                date: date,
                selected: selected,
                hasTask: hasSchedule,
                onTap: onSelectDate,
              );
            },
          ),
        ],
      ),
    );
  }
}

class _CircleAction extends StatelessWidget {
  const _CircleAction({super.key, required this.icon, required this.onTap});
  final IconData icon;
  final VoidCallback onTap;

  /// 필요한 변수는 아이콘과 이동 콜백이다.
  /// 작동 원리는 40px 원형 테두리 버튼으로 주간 이전·다음 동작을 제공하는 것이다.
  @override
  Widget build(BuildContext context) => IconButton(
    tooltip: icon == Icons.chevron_left ? '지난달' : '다음 달',
    onPressed: onTap,
    icon: Icon(icon),
    style: IconButton.styleFrom(
      backgroundColor: Colors.white,
      side: const BorderSide(color: Color(0xFFE0E0E2)),
    ),
  );
}

class _EmptyScheduleCard extends StatelessWidget {
  const _EmptyScheduleCard({required this.message});
  final String message;

  /// 필요한 변수는 빈 상태 안내 문구다.
  /// 작동 원리는 일정 카드와 같은 표면 안에 오류·빈 상태를 중앙 정렬하는 것이다.
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(40),
    decoration: _cardDecoration(),
    child: Center(child: Text(message)),
  );
}

class _ScheduleLoadingCard extends StatelessWidget {
  const _ScheduleLoadingCard();

  /// 필요한 변수는 없다.
  /// 작동 원리는 데이터 조회 중에도 완성된 카드 영역을 유지해 PC 2열과 모바일 세로 배치의 흔들림을 줄이는 것이다.
  @override
  Widget build(BuildContext context) => Container(
    constraints: const BoxConstraints(minHeight: 260),
    decoration: _cardDecoration(),
    alignment: Alignment.center,
    child: const CircularProgressIndicator(color: Colors.black),
  );
}

/// 필요한 변수는 날짜다.
/// 작동 원리는 영문 월과 연도를 시안 상단 레이블 형식으로 변환하는 것이다.
String _monthLabel(DateTime date) => '${date.year}년 ${date.month}월';

/// 필요한 변수는 개인 일정 날짜다.
/// 작동 원리: API 동기화에 사용하는 로컬 시간대의 YYYY-MM-DD 키를 만든다.
String _scheduleDateKey(DateTime date) {
  return '${date.year}-${date.month.toString().padLeft(2, '0')}-${date.day.toString().padLeft(2, '0')}';
}

/// 필요한 변수는 개인 일정 날짜다.
/// 작동 원리: 모바일 날짜 선택 버튼에 연·월·일과 요일을 함께 표시한다.
String _scheduleDateLabel(DateTime date) {
  const weekdays = ['월', '화', '수', '목', '금', '토', '일'];
  return '${date.year}년 ${date.month}월 ${date.day}일 (${weekdays[date.weekday - 1]})';
}

int _minutesOf(TimeOfDay time) => time.hour * 60 + time.minute;

String _timeValue(TimeOfDay time) =>
    '${time.hour.toString().padLeft(2, '0')}:${time.minute.toString().padLeft(2, '0')}';

String _timeLabel(TimeOfDay time) => _timeValue(time);

String _studentScheduleTimeLabel(StudentScheduleTask task) {
  final start = task.startTime?.trim() ?? '';
  final end = task.endTime?.trim() ?? '';
  if (start.isEmpty) return '20:00';
  return end.isEmpty ? start : '$start–$end';
}

String _scheduleStartTime(Map<String, dynamic> item) {
  final start = item['start_time']?.toString().trim() ?? '';
  if (start.isNotEmpty) return start;
  final time = item['time']?.toString().trim() ?? '';
  final match = RegExp(r'\d{2}:\d{2}').firstMatch(time);
  return match?.group(0) ?? _timeFromDueDate(item['due_date']);
}

int _scheduleStartHour(Map<String, dynamic> item) {
  return int.tryParse(_scheduleStartTime(item).split(':').first) ?? 20;
}

DateTime? _scheduleItemDate(Map<String, dynamic> item) {
  final raw = item['date'] ?? item['due_date'];
  final parsed = DateTime.tryParse(raw?.toString() ?? '');
  if (parsed == null) return null;
  return DateUtils.dateOnly(parsed.isUtc ? parsed.toLocal() : parsed);
}

bool _scheduleMatchesDate(Map<String, dynamic> item, DateTime date) {
  final itemDate = _scheduleItemDate(item);
  return itemDate == null || DateUtils.isSameDay(itemDate, date);
}

String? _scheduleDday(Map<String, dynamic> item, [DateTime? now]) {
  final itemDate = _scheduleItemDate(item);
  if (itemDate == null) return null;
  final today = DateUtils.dateOnly(now ?? DateTime.now());
  final days = itemDate.difference(today).inDays;
  if (days == 0) return 'D-DAY';
  return days > 0 ? 'D-$days' : 'D+${days.abs()}';
}

/// 필요한 변수는 서버 due_date 값이다.
/// 작동 원리는 ISO 날짜에서 시·분을 추출하고 실패하면 기본 시간을 반환하는 것이다.
String _timeFromDueDate(dynamic value) {
  final parsed = DateTime.tryParse(value?.toString() ?? '');
  if (parsed == null) return '20:00';
  return '${parsed.hour.toString().padLeft(2, '0')}:${parsed.minute.toString().padLeft(2, '0')}';
}

/// 필요한 변수는 없다.
/// 작동 원리는 모든 일정 섹션에 동일한 흰색 표면·둥근 모서리·얕은 테두리를 제공하는 것이다.
BoxDecoration _cardDecoration() => BoxDecoration(
  color: Colors.white,
  borderRadius: const BorderRadius.all(Radius.circular(8)),
  border: Border.all(color: const Color(0xFFE1E1E3)),
);
