import 'package:s11/sessions/course/session/course_textbook_annotation_canvas.dart';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:s11/shared/services/api/api_client.dart';
import 'package:s11/shared/services/api/api_contract.dart';
import 'package:s11/shared/ui/components/content_blocks_view.dart';
import 'package:s11/shared/data/models/content_block.dart';

const _blue = Color(0xff1f50ed);
const _tint = Color(0xffedf2ff);
const _muted = Color(0xff555862);
const _border = Color(0xffe1e3e8);
const _ink = Color(0xff121316);
const _paper = Color(0xfff7f7f8);

typedef _Request =
    Future<Map<String, dynamic>> Function(
      String path, [
      Map<String, dynamic>? body,
    ]);

Future<Map<String, dynamic>> _request(
  String path, [
  Map<String, dynamic>? body,
]) async {
  final headers = {
    'Authorization': 'Bearer ${await ApiClient.instance.requireToken()}',
    'Content-Type': 'application/json',
  };
  final uri = ApiContract.uri(path);
  final r =
      await (body == null
              ? http.get(uri, headers: headers)
              : http.post(uri, headers: headers, body: jsonEncode(body)))
          .timeout(const Duration(seconds: 20));
  if (r.statusCode != 200) throw StateError('request ${r.statusCode}');
  final data = jsonDecode(utf8.decode(r.bodyBytes));
  return data['data'] ?? data;
}

// Only opens an attempt after the student explicitly selects it.
class PendingAssignment extends StatefulWidget {
  const PendingAssignment({super.key});
  @override
  State<PendingAssignment> createState() => _PendingAssignmentState();
}

class _PendingAssignmentState extends State<PendingAssignment> {
  late Future<Map<String, dynamic>> pending = _request('/assignments');

  @override
  Widget build(BuildContext context) => FutureBuilder<Map<String, dynamic>>(
    future: pending,
    builder: (context, snapshot) {
      if (!snapshot.hasData) return const SizedBox.shrink();
      final tasks = (snapshot.data!['items'] as List).whereType<Map>().where(
        (task) => task['submitted_at'] == null,
      );
      if (tasks.isEmpty) return const SizedBox.shrink();
      final task = tasks.firstWhere(
        (t) => t['started_at'] != null,
        orElse: () => tasks.first,
      );
      return Material(
        color: _tint,
        child: ListTile(
          leading: const Icon(Icons.assignment_outlined, color: _blue),
          title: Text(
            task['title'] as String,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
          subtitle: Text(
            "${task['total']}문항 · ${task['started_at'] == null ? '배정된 과제 시작' : '과제 이어 풀기'}",
            style: const TextStyle(color: _blue, fontWeight: FontWeight.w700),
          ),
          trailing: const Icon(Icons.arrow_forward),
          onTap: () async {
            await Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => _Solve(task)),
            );
            if (mounted) {
              final next = _request('/assignments');
              setState(() {
                pending = next;
              });
            }
          },
        ),
      );
    },
  );
}

class AssignedWork extends StatefulWidget {
  const AssignedWork({super.key, this.request = _request});
  final _Request request;
  @override
  State<AssignedWork> createState() => _AssignedWorkState();
}

class _AssignedWorkState extends State<AssignedWork> {
  late Future<Map<String, dynamic>> list = widget.request('/assignments');
  void refresh() {
    final next = widget.request('/assignments');
    setState(() {
      list = next;
    });
  }

  Future<void> openTask(Map task) async {
    await Navigator.push(
      context,
      MaterialPageRoute(builder: (_) => _Solve(task, request: widget.request)),
    );
    if (mounted) refresh();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: _paper,
    appBar: AppBar(
      backgroundColor: Colors.white,
      foregroundColor: _ink,
      title: const Text('배정된 과제'),
      actions: [
        IconButton(
          tooltip: '새로고침',
          onPressed: refresh,
          icon: const Icon(Icons.refresh),
        ),
      ],
    ),
    body: SafeArea(
      child: FutureBuilder(
        future: list,
        builder: (context, s) {
          if (s.hasError) {
            return Center(
              child: TextButton.icon(
                icon: const Icon(Icons.refresh),
                onPressed: refresh,
                label: const Text('과제를 불러오지 못했어요. 다시 시도'),
              ),
            );
          }
          if (!s.hasData)
            return const Center(child: CircularProgressIndicator(color: _blue));
          final items = (s.data!['items'] as List).whereType<Map>().toList();
          final waiting = items.where((t) => t['submitted_at'] == null);
          final groups = [
            (
              '풀고 있는 과제',
              waiting.where((t) => t['started_at'] != null).toList(),
            ),
            ('새 과제', waiting.where((t) => t['started_at'] == null).toList()),
            ('채점 결과', items.where((t) => t['submitted_at'] != null).toList()),
          ];
          final completed = groups.last.$2.length;

          return Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 760),
              child: RefreshIndicator(
                onRefresh: () async {
                  refresh();
                  try {
                    await list;
                  } catch (_) {
                    /* FutureBuilder shows the retry button. */
                  }
                },
                child: ListView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  padding: const EdgeInsets.fromLTRB(16, 20, 16, 32),
                  children: [
                    if (items.isEmpty)
                      const Padding(
                        padding: EdgeInsets.only(top: 64),
                        child: Column(
                          children: [
                            Icon(
                              Icons.assignment_outlined,
                              size: 40,
                              color: _blue,
                            ),
                            SizedBox(height: 16),
                            Text(
                              '아직 배정된 과제가 없습니다.',
                              style: TextStyle(
                                fontWeight: FontWeight.bold,
                                fontSize: 18,
                              ),
                            ),
                            SizedBox(height: 6),
                            Text(
                              '선생님이 보내면 여기에서 풀 수 있어요.',
                              style: TextStyle(color: _muted),
                            ),
                          ],
                        ),
                      )
                    else ...[
                      Text(
                        waiting.isEmpty
                            ? '모두 제출했어요'
                            : '제출할 과제 ${waiting.length}개',
                        style: const TextStyle(
                          color: _ink,
                          fontWeight: FontWeight.w800,
                          fontSize: 25,
                        ),
                      ),
                      const SizedBox(height: 12),
                      LinearProgressIndicator(
                        value: completed / items.length,
                        minHeight: 7,
                        backgroundColor: _border,
                        color: _blue,
                        semanticsLabel: '과제 제출률',
                      ),
                      const SizedBox(height: 8),
                      Text(
                        '전체 ${items.length}개 중 $completed개 제출',
                        style: const TextStyle(color: _muted),
                      ),
                      for (final (label, group) in groups)
                        if (group.isNotEmpty) ...[
                          Padding(
                            padding: const EdgeInsets.only(top: 24, bottom: 10),
                            child: Text(
                              '$label  ${group.length}',
                              style: const TextStyle(
                                fontSize: 18,
                                fontWeight: FontWeight.w700,
                                color: _ink,
                              ),
                            ),
                          ),
                          for (final task in group)
                            _TaskRow(
                              task: task,
                              onOpen: task['submitted_at'] == null
                                  ? () => openTask(task)
                                  : null,
                            ),
                        ],
                    ],
                  ],
                ),
              ),
            ),
          );
        },
      ),
    ),
  );
}

class _TaskRow extends StatelessWidget {
  const _TaskRow({required this.task, this.onOpen});
  final Map task;
  final VoidCallback? onOpen;
  @override
  Widget build(BuildContext context) {
    final done = task['submitted_at'] != null;
    final started = task['started_at'] != null;
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Material(
        color: Colors.white,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(10),
          side: const BorderSide(color: _border),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onOpen,
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        task['title'],
                        style: const TextStyle(
                          color: _ink,
                          fontSize: 17,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        done
                            ? '제출 완료 · ${task['correct']} / ${task['total']}문항 정답'
                            : '${task['total']}문항 · ${started ? "이어 풀기" : "시작하기"}',
                        style: TextStyle(
                          color: done ? _muted : _blue,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 10),
                Icon(
                  done
                      ? Icons.check_circle_outline
                      : Icons.arrow_forward_rounded,
                  color: done ? _muted : _blue,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _Solve extends StatefulWidget {
  const _Solve(this.task, {this.request = _request});
  final _Request request;
  final Map task;
  @override
  State<_Solve> createState() => _SolveState();
}

class _SolveState extends State<_Solve> {
  final answers = <String, int>{};
  List? questions;
  // Anchor once on load. Saving a choice must not move the student's screen.
  Key resumeKey = UniqueKey();
  int start = 0;
  String? attempt, error;
  bool busy = false;
  Future<Map<String, dynamic>> call(
    String action, [
    Map<String, dynamic> fields = const {},
  ]) => widget.request('/courses/v2/runtime/$action', {
    'course_id': widget.task['course_id'],
    'module_id': 'exam',
    if (attempt != null) 'attempt_id': attempt,
    ...fields,
  });
  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load() async {
    try {
      await call('next');
      final d = await call('problem-solve/load');
      if (!mounted) return;
      setState(() {
        questions = d['quests'];
        if (questions!.isEmpty) throw const FormatException();
        attempt = d['runtime_attempt']['attempt_id'];
        for (final a in d['answers']) {
          answers[a['quest_id']] = a['selected_index'];
        }
        final next = firstOpen;
        start = next < 0 ? 0 : next;
        error = null;
      });
    } catch (_) {
      if (mounted) setState(() => error = '과제를 열 수 없습니다.');
    }
  }

  Future<void> send(String? id, int? choice) async {
    if (busy || error != null) return;
    setState(() {
      busy = true;
      error = null;
    });
    try {
      if (id != null) {
        await call('problem-solve/grade', {
          'quest_id': id,
          'selected_index': choice,
        });
        if (mounted) setState(() => answers[id] = choice!);
      } else {
        await call('submit');
        if (mounted) Navigator.pop(context);
      }
    } catch (_) {
      if (mounted) setState(() => error = '저장 상태를 확인할 수 없습니다. 과제를 다시 열어 주세요.');
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  String questionId(int i) => questions![i]['header']['quest_id'];
  int get firstOpen => questions!.indexWhere(
    (q) => !answers.containsKey(q['header']['quest_id']),
  );

  // Only jump when requested. A successful save must not move the paper.
  void jumpTo(int i) {
    setState(() {
      start = i;
      fullInk = false;
      resumeKey = UniqueKey();
    });
  }

  Future<void> showIndex() async {
    final index = await showModalBottomSheet<int>(
      context: context,
      backgroundColor: Colors.white,
      showDragHandle: true,
      builder: (context) => SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(18, 0, 18, 20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                '문제 선택',
                style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 6),
              const Text('파란색은 답을 저장한 문제예요.', style: TextStyle(color: _muted)),
              const SizedBox(height: 16),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (var i = 0; i < questions!.length; i++)
                    Builder(
                      builder: (context) {
                        final saved = answers.containsKey(questionId(i));
                        return Semantics(
                          label: '문제 ${i + 1}, ${saved ? "저장 완료" : "미풀이"}',
                          child: OutlinedButton(
                            style: OutlinedButton.styleFrom(
                              minimumSize: const Size(48, 48),
                              padding: const EdgeInsets.symmetric(
                                horizontal: 8,
                              ),
                              backgroundColor: saved ? _tint : Colors.white,
                              foregroundColor: saved ? _blue : _ink,
                              side: BorderSide(color: saved ? _blue : _border),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(8),
                              ),
                            ),
                            onPressed: () => Navigator.pop(context, i),
                            child: Text('${i + 1}'),
                          ),
                        );
                      },
                    ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
    if (mounted && index != null) jumpTo(index);
  }

  Widget question(List qs, int i) {
    final id = questionId(i);
    final data = qs[i]['data'];
    final options = data['quest_options'] as List;
    final saved = answers[id];
    return Material(
      color: Colors.white,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 10, 16, 18),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                Text(
                  '문제 ${i + 1}',
                  style: const TextStyle(
                    color: _blue,
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                if (saved != null)
                  Text(
                    '${saved + 1}번 저장 완료',
                    style: const TextStyle(
                      color: _blue,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 14),
            ContentBlocksView(
              blocks: parseContentBlocks(data['quest_title']),
              textStyle: const TextStyle(
                fontSize: 18,
                height: 1.6,
                fontWeight: FontWeight.w500,
                color: _ink,
              ),
            ),
            const SizedBox(height: 20),
            for (var n = 0; n < options.length; n++)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Material(
                  color: saved == n ? _tint : Colors.white,
                  shape: RoundedRectangleBorder(
                    side: BorderSide(color: saved == n ? _blue : _border),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  clipBehavior: Clip.antiAlias,
                  child: Semantics(
                    selected: saved == n,
                    label: '${n + 1}번',
                    child: InkWell(
                      onTap: busy || error != null || saved != null
                          ? null
                          : () => send(id, n),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 14,
                        ),
                        child: Row(
                          children: [
                            Icon(
                              saved == n
                                  ? Icons.radio_button_checked
                                  : Icons.radio_button_off,
                              size: 22,
                              color: saved == n ? _blue : _muted,
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: ContentBlocksView(
                                blocks: parseContentBlocks(options[n]),
                                textStyle: TextStyle(
                                  fontSize: 17,
                                  height: 1.4,
                                  color: saved == n ? _blue : _ink,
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
            if (i + 1 < qs.length)
              const Padding(
                padding: EdgeInsets.only(top: 16),
                child: Divider(height: 1, color: _border),
              ),
          ],
        ),
      ),
    );
  }

  bool inkVisible = true;
  bool fullInk = false;

  Widget solvePane(List qs) {
    final key = 'assignment.$attempt.${questionId(start)}';
    return LayoutBuilder(
      builder: (context, box) {
        final wide =
            box.maxWidth >= 740 || (box.maxHeight < 350 && box.maxWidth >= 550);
        final task = SingleChildScrollView(
          key: resumeKey,
          child: question(qs, start),
        );
        final pad = CourseTextbookAnnotationCanvas(
          key: ValueKey(key),
          storageKey: key,
          startWithPen: true,
          child: const SizedBox.expand(
            child: CustomPaint(painter: _RulePaper()),
          ),
        );
        return Column(
          children: [
            Container(
              color: Colors.white,
              child: Row(
                children: [
                  IconButton(
                    tooltip: '이전 문제',
                    onPressed: start == 0 || busy
                        ? null
                        : () => jumpTo(start - 1),
                    icon: const Icon(Icons.chevron_left),
                  ),
                  Text(
                    '${start + 1} / ${qs.length}',
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  IconButton(
                    tooltip: '다음 문제',
                    onPressed: start == qs.length - 1 || busy
                        ? null
                        : () => jumpTo(start + 1),
                    icon: const Icon(Icons.chevron_right),
                  ),
                  Expanded(
                    child: Align(
                      alignment: Alignment.centerRight,
                      child: TextButton.icon(
                        onPressed: () => setState(() {
                          inkVisible = !inkVisible;
                          fullInk = false;
                        }),
                        icon: const Icon(Icons.draw_outlined, size: 18),
                        label: Text(
                          inkVisible ? '필기 접기' : '필기 열기',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    ),
                  ),
                  if (inkVisible)
                    IconButton(
                      tooltip: fullInk ? '문제와 함께 보기' : '필기장 확대',
                      onPressed: () => setState(() => fullInk = !fullInk),
                      icon: Icon(
                        fullInk ? Icons.close_fullscreen : Icons.open_in_full,
                      ),
                    ),
                ],
              ),
            ),
            Expanded(
              child: Flex(
                direction: wide ? Axis.horizontal : Axis.vertical,
                children: [
                  if (!fullInk) Expanded(flex: wide ? 44 : 52, child: task),
                  if (inkVisible && !fullInk)
                    SizedBox(
                      width: wide ? 1 : null,
                      height: wide ? null : 1,
                      child: const ColoredBox(color: _border),
                    ),
                  Expanded(
                    key: ValueKey(key),
                    flex: inkVisible ? (wide ? 56 : 48) : 0,
                    child: Offstage(
                      offstage: !inkVisible,
                      child: SizedBox(
                        width: box.maxWidth,
                        height: box.maxHeight,
                        child: pad,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final qs = questions;
    final open = qs == null ? -1 : firstOpen;
    return Scaffold(
      backgroundColor: _paper,
      appBar: AppBar(
        backgroundColor: Colors.white,
        foregroundColor: _ink,
        title: Text(
          widget.task['title'],
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
        actions: [
          if (qs != null && qs.isNotEmpty)
            IconButton(
              tooltip: '문제 선택',
              onPressed: busy ? null : showIndex,
              icon: const Icon(Icons.grid_view_rounded),
            ),
        ],
      ),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 1520),
            child: Column(
              children: [
                if (error != null)
                  Padding(
                    padding: const EdgeInsets.all(12),
                    child: TextButton.icon(
                      icon: const Icon(Icons.arrow_back),
                      onPressed: () => Navigator.pop(context),
                      label: Text('$error 목록으로 돌아가기'),
                    ),
                  ),
                if (qs == null && error == null)
                  const Expanded(
                    child: Center(
                      child: CircularProgressIndicator(color: _blue),
                    ),
                  ),
                if (qs != null && qs.isNotEmpty) ...[
                  Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 10,
                    ),
                    child: Wrap(
                      spacing: 12,
                      runSpacing: 4,
                      children: [
                        Text(
                          '${answers.length} / ${qs.length}문항',
                          style: const TextStyle(
                            color: _blue,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        const Text(
                          '선택 즉시 저장되며 답을 바꿀 수 없어요.',
                          style: TextStyle(color: _muted, fontSize: 13),
                        ),
                      ],
                    ),
                  ),
                  LinearProgressIndicator(
                    value: answers.length / qs.length,
                    color: _blue,
                    backgroundColor: _border,
                    semanticsLabel: '답안 저장률',
                  ),
                  Expanded(child: solvePane(qs)),
                  if (error == null)
                    Padding(
                      padding: const EdgeInsets.all(12),
                      child: SizedBox(
                        width: double.infinity,
                        child: FilledButton(
                          style: FilledButton.styleFrom(
                            minimumSize: const Size(0, 50),
                            backgroundColor: _blue,
                            foregroundColor: Colors.white,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(8),
                            ),
                          ),
                          onPressed: busy
                              ? null
                              : open < 0
                              ? () => send(null, null)
                              : () {
                                  if (open == start && inkVisible && !fullInk) {
                                    setState(() => inkVisible = false);
                                  } else {
                                    jumpTo(open);
                                  }
                                },
                          child: Text(
                            busy
                                ? '저장 중'
                                : open < 0
                                ? '과제 제출'
                                : open == start && inkVisible && !fullInk
                                ? '보기 전체 펼치기'
                                : '남은 문제 풀기 · ${open + 1}번',
                            style: const TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                      ),
                    ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _RulePaper extends CustomPainter {
  const _RulePaper();
  @override
  void paint(Canvas canvas, Size size) {
    canvas.drawRect(Offset.zero & size, Paint()..color = Colors.white);
    final pen = Paint()
      ..color = const Color(0xffe7ebf3)
      ..strokeWidth = 1;
    for (double y = 70; y < size.height; y += 28) {
      canvas.drawLine(Offset(12, y), Offset(size.width - 12, y), pen);
    }
  }

  @override
  bool shouldRepaint(_RulePaper oldDelegate) => false;
}
