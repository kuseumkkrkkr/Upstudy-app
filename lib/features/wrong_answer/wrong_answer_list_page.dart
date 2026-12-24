import 'dart:async';

import 'package:flutter/material.dart';
import 'package:s11/sessions/review_course/business/review_replay.dart';
import 'package:s11/sessions/tryout_solve/legacy_entry/tryout.dart';
import 'package:s11/shared/services/api/api_client.dart';
import 'package:s11/shared/services/api/student_facing_api_error.dart';
import 'package:s11/shared/services/math_lab.dart';
import 'package:s11/shared/theme/app_colors.dart';
import 'package:s11/shared/ui/drawer/app_drawer.dart';
import 'package:s11/shared/ui/ios26/ios26_chrome.dart';
import 'package:s11/shared/ui/student_density/student_density.dart';
import 'package:s11/shared/ui/student_density/student_top_navigation.dart';

/// Open the same notebook from the study mode picker without a second summary.
Future<T?> showWrongAnswerReviewPreview<T>({required BuildContext context}) {
  final navigator = Navigator.of(context, rootNavigator: true);
  navigator.pop();
  return navigator.pushNamed<T>(WrongAnswerListPage.routeName);
}

class WrongAnswerListPage extends StatefulWidget {
  const WrongAnswerListPage({super.key});
  static const routeName = '/wrong_answers';

  @override
  State<WrongAnswerListPage> createState() => _WrongAnswerListPageState();
}

enum _Period {
  recent('최근 30일'),
  today('오늘'),
  week('이번 주'),
  month('이번 달'),
  custom('기간 선택');

  const _Period(this.label);
  final String label;
}

bool? _correct(SolveHistoryItem item) {
  final data = item.data ?? const {};
  final value =
      data['is_correct'] ??
      data['correct'] ??
      data['raw_correct'] ??
      data['pass'];
  if (value is bool) return value;
  return switch ((data['status'] ?? data['result'] ?? '')
      .toString()
      .toLowerCase()) {
    'incorrect' || 'wrong' || 'fail' => false,
    'correct' || 'pass' => true,
    _ => null,
  };
}

class _Record {
  _Record(this.latest);
  final SolveHistoryItem latest;
  int mistakes = 0;
  bool get pending => _correct(latest) == false;
  String get title {
    final title = latest.questTitleRaw?.trim();
    return title?.isNotEmpty == true ? title! : '복습 문제';
  }
}

class _WrongAnswerListPageState extends State<WrongAnswerListPage>
    with SingleTickerProviderStateMixin {
  late final TabController _tabs = TabController(length: 2, vsync: this);

  @override
  void dispose() {
    if (showMathLab) _tabs.dispose();
    super.dispose();
  }

  bool _workbook = showMathLab;
  int _revision = 0;
  bool _loading = false;
  bool _starting = false;
  String? _error;
  List<SolveHistoryItem> _history = const [];
  _Period _period = _Period.recent;
  DateTimeRange? _range;
  String _filter = '전체';
  bool _latest = true;

  @override
  void initState() {
    super.initState();
    if (!_workbook) unawaited(_load());
  }

  Future<void> _load() async {
    if (_loading || _starting) return;
    if (_workbook) {
      setState(() => _revision++);
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final api = ApiClient.instance;
      await api.invalidateCachePath('/history/solve');
      // Include the entire first day of a 31-day calendar month.
      final items = await api
          .fetchSolveHistory(days: 31, limit: 500, kind: 'problem')
          .timeout(const Duration(seconds: 15));
      if (mounted) setState(() => _history = items);
    } catch (e) {
      if (mounted)
        setState(
          () =>
              _error = studentFacingApiError(e, fallback: '풀이 기록을 불러오지 못했어요.'),
        );
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  DateTime get _today => DateUtils.dateOnly(DateTime.now());
  String _date(DateTime value) => '${value.month}월 ${value.day}일';

  Future<void> _choose(_Period period) async {
    if (period == _Period.custom) {
      final today = _today;
      final range = await showDateRangePicker(
        context: context,
        firstDate: DateUtils.addDaysToDate(today, -30),
        lastDate: today,
        initialDateRange: _range,
        helpText: '복습할 기간을 선택하세요',
        saveText: '적용',
        cancelText: '취소',
        initialEntryMode: DatePickerEntryMode.calendarOnly,
      );
      if (!mounted || range == null) return;
      _range = range;
    }
    setState(() {
      _period = period;
      _filter = '전체';
    });
  }

  List<_Record> _records() {
    final today = _today;
    final from = switch (_period) {
      _Period.today => today,
      _Period.week => DateUtils.addDaysToDate(today, 1 - today.weekday),
      _Period.month => DateTime(today.year, today.month),
      _Period.custom => _range!.start,
      _Period.recent => DateUtils.addDaysToDate(today, -29),
    };
    final until = DateUtils.addDaysToDate(
      _period == _Period.custom ? _range!.end : today,
      1,
    );
    final grouped = <String, _Record>{};
    // The endpoint returns newest first, including a tie-break for equal dates.
    for (final item in _history) {
      final date = DateTime.tryParse(item.createdAt)?.toLocal();
      if (date == null ||
          date.isBefore(from) ||
          !date.isBefore(until) ||
          _correct(item) == null)
        continue;
      final id = item.questId?.trim();
      if ((id == null || id.isEmpty) &&
          (item.codebaseId == null || item.seed == null))
        continue;
      final key = id != null && id.isNotEmpty
          ? id
          : 'seed:${item.codebaseId}:${item.seed}';
      final record = grouped.putIfAbsent(key, () => _Record(item));
      if (_correct(item) == false) record.mistakes++;
    }
    return (_latest ? grouped.values : grouped.values.toList().reversed)
        .toList();
  }

  Future<void> _start(List<_Record> selected) async {
    if (_starting || selected.isEmpty) return;
    setState(() => _starting = true);
    try {
      final config = await loadReviewReplay(
        selected.map((r) => r.latest).toList(),
        hosted: const bool.fromEnvironment('AIFLOW_D1_CLASSROOM'),
      ).timeout(const Duration(seconds: 25));
      if (!mounted || ModalRoute.of(context)?.isCurrent == false || _workbook)
        return;
      await Navigator.push(
        context,
        MaterialPageRoute(builder: (_) => BuildpageWidget(config: config)),
      );
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: const Text('복습 문제를 열지 못했어요.'),
            action: SnackBarAction(
              label: '다시 시도',
              onPressed: () => _start(selected),
            ),
          ),
        );
      }
      return;
    } finally {
      if (mounted) setState(() => _starting = false);
    }
    if (mounted) await _load();
  }

  Widget _notice(
    IconData icon,
    String title,
    String detail, {
    Widget? action,
  }) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 44, horizontal: 16),
    child: Column(
      children: [
        Icon(icon, color: AppColors.primary, size: 32),
        const SizedBox(height: 16),
        Text(
          title,
          textAlign: TextAlign.center,
          style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 8),
        Text(
          detail,
          textAlign: TextAlign.center,
          style: const TextStyle(
            color: StudentDensityTokens.muted,
            height: 1.5,
          ),
        ),
        if (action != null) ...[const SizedBox(height: 12), action],
      ],
    ),
  );

  Widget _historyView(BuildContext context) {
    final records = _records();
    final visible = records
        .where(
          (r) => switch (_filter) {
            '최근 오답' => r.pending,
            '반복 오답' => r.pending && r.mistakes > 1,
            '완료' => !r.pending,
            _ => true,
          },
        )
        .toList();
    final pending = visible.where((r) => r.pending).toList();
    final batch = pending.take(6).toList();
    final tags = <String, int>{};
    for (final r in pending) {
      for (final tag in r.latest.hashTags.where((t) => t.trim().isNotEmpty)) {
        tags[tag] = (tags[tag] ?? 0) + r.mistakes;
      }
    }
    final frequent = tags.keys.toList()
      ..sort((a, b) => tags[b]!.compareTo(tags[a]!));
    final period = _period == _Period.custom
        ? '${_date(_range!.start)} – ${_date(_range!.end)}'
        : _period.label;
    final controls = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Wrap(
          alignment: WrapAlignment.spaceBetween,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            const Text(
              '복습 계획',
              style: TextStyle(fontWeight: FontWeight.w800, fontSize: 20),
            ),
            PopupMenuButton<_Period>(
              enabled: !_starting,
              tooltip: '복습 기간',
              initialValue: _period,
              onSelected: _choose,
              itemBuilder: (_) => [
                for (final p in _Period.values)
                  PopupMenuItem(value: p, child: Text(p.label)),
              ],
              child: Container(
                constraints: const BoxConstraints(minHeight: 48),
                padding: const EdgeInsets.symmetric(horizontal: 6),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.calendar_today_outlined, size: 17),
                    const SizedBox(width: 8),
                    Flexible(
                      child: Text(
                        period,
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                    ),
                    const Icon(Icons.expand_more, size: 18),
                  ],
                ),
              ),
            ),
          ],
        ),
        if (_loading)
          const Padding(
            padding: EdgeInsets.only(top: 24),
            child: LinearProgressIndicator(semanticsLabel: '풀이 기록 불러오는 중'),
          )
        else if (_error != null)
          _notice(
            Icons.cloud_off_outlined,
            '기록을 불러올 수 없어요',
            _error!,
            action: OutlinedButton(
              onPressed: _load,
              child: const Text('다시 시도'),
            ),
          )
        else if (records.isEmpty)
          _notice(
            Icons.history_rounded,
            '이 기간에 풀이 기록이 없어요',
            '코스 평가를 마치면 여기에 기록돼요.',
            action: _period == _Period.recent
                ? FilledButton(
                    onPressed: () async {
                      await Navigator.of(context).pushNamed('/courses');
                      if (mounted) await _load();
                    },
                    style: FilledButton.styleFrom(
                      minimumSize: const Size(108, 46),
                      backgroundColor: AppColors.primary,
                      foregroundColor: Colors.white,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    child: const Text('코스 보기'),
                  )
                : TextButton(
                    onPressed: () => _choose(_Period.recent),
                    child: const Text('최근 30일 보기'),
                  ),
          )
        else ...[
          if (pending.isNotEmpty)
            Container(
              decoration: BoxDecoration(
                color: AppColors.tint,
                borderRadius: BorderRadius.circular(12),
              ),
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '다시 풀 문제 ${pending.length}개',
                    style: const TextStyle(
                      fontSize: 19,
                      fontWeight: FontWeight.w800,
                      color: StudentDensityTokens.ink,
                    ),
                  ),
                  if (frequent.isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 6),
                      child: Text(
                        frequent.take(3).join(' · '),
                        style: const TextStyle(
                          color: StudentDensityTokens.muted,
                        ),
                      ),
                    ),
                  if (batch.length > 1) ...[
                    const SizedBox(height: 14),
                    FilledButton.icon(
                      onPressed: _starting ? null : () => _start(batch),
                      icon: const Icon(Icons.play_arrow_rounded),
                      label: Text('${batch.length}문제 이어 풀기'),
                    ),
                  ],
                ],
              ),
            )
          else if (_filter == '전체')
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 16),
              child: Text(
                '이 기간에 다시 풀 오답이 없어요.',
                style: TextStyle(
                  color: AppColors.primary,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          const SizedBox(height: 14),
          if (_starting)
            const LinearProgressIndicator(semanticsLabel: '복습 문제 준비 중'),
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              PopupMenuButton<String>(
                tooltip: '기록 필터',
                enabled: !_starting,
                initialValue: _filter,
                itemBuilder: (_) => [
                  for (final f in const ['전체', '최근 오답', '반복 오답', '완료'])
                    PopupMenuItem(value: f, child: Text(f)),
                ],
                onSelected: (value) => setState(() => _filter = value),
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 13),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        '$_filter ${visible.length}개',
                        style: const TextStyle(
                          fontWeight: FontWeight.w800,
                          fontSize: 16,
                        ),
                      ),
                      const Icon(Icons.expand_more, size: 20),
                    ],
                  ),
                ),
              ),
              TextButton.icon(
                onPressed: _starting
                    ? null
                    : () => setState(() => _latest = !_latest),
                icon: const Icon(Icons.swap_vert_rounded, size: 18),
                label: Text(_latest ? '최신순' : '오래된순'),
              ),
            ],
          ),
          if (visible.isEmpty)
            _notice(
              Icons.filter_alt_off_outlined,
              '해당하는 문제가 없어요',
              '다른 상태의 문제도 확인할 수 있어요.',
              action: TextButton(
                onPressed: () => setState(() => _filter = '전체'),
                child: const Text('전체 보기'),
              ),
            ),
          const Divider(height: 1),
        ],
      ],
    );
    return Align(
      alignment: Alignment.topCenter,
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 820),
        child: ListView.builder(
          padding: EdgeInsets.fromLTRB(
            isStudentDensityMobile(context) ? 18 : 28,
            16,
            isStudentDensityMobile(context) ? 18 : 28,
            32,
          ),
          itemCount: _loading || _error != null ? 1 : visible.length + 1,
          itemBuilder: (_, index) {
            if (index == 0) return controls;
            final item = visible[index - 1];
            final date = _date(DateTime.parse(item.latest.createdAt).toLocal());
            final state = item.pending
                ? '${item.mistakes}회 틀림'
                : item.mistakes > 0
                ? '복습 완료'
                : '정답';
            return Container(
              padding: const EdgeInsets.symmetric(vertical: 16),
              decoration: const BoxDecoration(
                border: Border(bottom: BorderSide(color: AppColors.border)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '$date  ·  $state',
                    style: TextStyle(
                      color: item.pending
                          ? AppColors.primary
                          : StudentDensityTokens.muted,
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    item.title,
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w600,
                      height: 1.5,
                    ),
                  ),
                  if (item.pending)
                    Padding(
                      padding: const EdgeInsets.only(top: 8),
                      child: OutlinedButton.icon(
                        onPressed: _starting ? null : () => _start([item]),
                        icon: const Icon(Icons.replay_rounded, size: 18),
                        label: const Text('다시 풀기'),
                      ),
                    ),
                ],
              ),
            );
          },
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final refresh = IconButton(
      tooltip: '새로고침',
      onPressed: _loading || _starting ? null : _load,
      icon: const Icon(Icons.refresh_rounded),
    );
    return Scaffold(
      key: const ValueKey('wrong-answers-screen'),
      backgroundColor: Colors.white,
      drawer: showMathLab ? null : const AppDrawer(),
      appBar: !showMathLab
          ? null
          : AppBar(
              leading: BackButton(
                onPressed: () {
                  final nav = Navigator.of(context);
                  if (nav.canPop()) {
                    nav.pop();
                  } else {
                    nav.pushReplacementNamed('/student/dashboard');
                  }
                },
              ),
              title: const Text(
                '오답 노트',
                style: TextStyle(
                  fontWeight: FontWeight.w800,
                  fontSize: 22,
                  color: StudentDensityTokens.ink,
                ),
              ),
              actions: [refresh],
              bottom: TabBar(
                controller: _tabs,
                labelColor: AppColors.primary,
                indicatorColor: AppColors.primary,
                tabs: const [
                  Tab(text: '문제집 오답'),
                  Tab(text: '풀이 기록'),
                ],
                onTap: (index) {
                  if (_workbook == (index == 0)) return;
                  setState(() => _workbook = index == 0);
                  if (!_workbook) unawaited(_load());
                },
              ),
            ),
      body: SafeArea(
        top: !showMathLab,
        child: Column(
          children: [
            if (!showMathLab) ...[
              Builder(
                builder: (context) => Ios26TopBar(
                  brandColor: StudentDensityTokens.dark,
                  onMenu: () => toggleAppDrawer(context),
                  onTitleTap: () =>
                      Navigator.of(context).pushNamedAndRemoveUntil(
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
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 18),
                child: Row(
                  children: [
                    const Expanded(
                      child: Text(
                        '오답 노트',
                        style: TextStyle(
                          fontWeight: FontWeight.w800,
                          fontSize: 22,
                        ),
                      ),
                    ),
                    refresh,
                  ],
                ),
              ),
            ],
            Expanded(
              child: _workbook
                  ? KeyedSubtree(
                      key: ValueKey(_revision),
                      child: workbookReview(),
                    )
                  : _historyView(context),
            ),
          ],
        ),
      ),
    );
  }
}
