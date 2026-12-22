import 'package:aiflow_notebook/notebook.dart' as nb;
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:s11/shared/services/api/api_client.dart';
import 'package:s11/shared/services/api/api_contract.dart';
import 'package:s11/shared/ui/components/content_blocks_view.dart';
import 'package:s11/shared/data/models/content_block.dart';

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
      final tasks = (snapshot.data!['items'] as List)
          .whereType<Map>()
          .where((task) => task['submitted_at'] == null);
      if (tasks.isEmpty) return const SizedBox.shrink();
      final task = tasks.firstWhere(
        (t) => t['started_at'] != null,
        orElse: () => tasks.first,
      );
      return Material(
        color: const Color(0xffeef3ff),
        child: ListTile(
          leading: const Icon(Icons.assignment_outlined, color: Color(0xff2457eb)),
          title: Text(task['title'] as String, maxLines: 1, overflow: TextOverflow.ellipsis),
          subtitle: Text(task['started_at'] == null ? '배정된 과제 시작' : '과제 이어 풀기'),
          trailing: const Icon(Icons.arrow_forward),
          onTap: () async {
            await Navigator.push(context, MaterialPageRoute(builder: (_) => _Solve(task)));
            if (mounted) setState(() => pending = _request('/assignments'));
          },
        ),
      );
    },
  );
}

class AssignedWork extends StatefulWidget {
  const AssignedWork({super.key});
  @override
  State<AssignedWork> createState() => _AssignedWorkState();
}

class _AssignedWorkState extends State<AssignedWork> {
  late Future<Map<String, dynamic>> list = _request('/assignments');
  void refresh() {
    final next = _request('/assignments');
    setState(() {
      list = next;
    });
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: const Text('배정된 과제'),
      actions: [
        IconButton(
          tooltip: '새로고침',
          onPressed: refresh,
          icon: const Icon(Icons.refresh),
        ),
      ],
    ),
    body: FutureBuilder(
      future: list,
      builder: (context, s) {
        if (s.hasError)
          return Center(
            child: TextButton(
              onPressed: refresh,
              child: const Text('불러오지 못했습니다. 다시 시도'),
            ),
          );
        if (!s.hasData) return const Center(child: CircularProgressIndicator());
        final items = s.data!['items'] as List;
        if (items.isEmpty) return const Center(child: Text('아직 배정된 과제가 없습니다.'));
        final submitted = items
            .where((t) => t['submitted_at'] != null)
            .toList();
        final waiting = items.where((t) => t['submitted_at'] == null).toList();
        return Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 820),
            child: ListView(
              padding: const EdgeInsets.all(20),
              children: [
                nb.IndexRule(
                  'ASSIGNMENTS',
                  end:
                      '제출 ${items.where((t) => t['submitted_at'] != null).length} / ${items.length}',
                ),
                const SizedBox(height: 16),
                LinearProgressIndicator(
                  value: submitted.length / items.length,
                  minHeight: 6,
                ),
                for (final (label, group) in [
                  ('제출할 과제', waiting),
                  ('채점 결과', submitted),
                ]) ...[
                  Padding(
                    padding: const EdgeInsets.only(top: 28, bottom: 10),
                    child: Text(
                      '$label  ${group.length}',
                      style: const TextStyle(
                        fontSize: 22,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                  ),
                  if (group.isEmpty)
                    Text(
                      group == waiting ? '남은 과제가 없어요.' : '제출하면 여기에 결과가 표시돼요.',
                    ),
                  for (final (i, task) in group.indexed)
                    Material(
                      color: Colors.white,
                      child: ListTile(
                        leading: Text(
                          (i + 1).toString().padLeft(2, '0'),
                          style: const TextStyle(fontFamily: 'monospace'),
                        ),
                        title: Text(task['title']),
                        subtitle: Text(
                          task['submitted_at'] != null
                              ? '제출 완료 · ${task['correct']} / ${task['total']}문항 정답'
                              : '${task['total']}문항 · ${task['started_at'] == null ? "수강 시작" : "이어 풀기"}',
                        ),
                        trailing: Icon(
                          task['submitted_at'] != null
                              ? Icons.check_circle_outline
                              : Icons.arrow_forward,
                        ),
                        onTap: task['submitted_at'] != null
                            ? null
                            : () async {
                                await Navigator.push(
                                  context,
                                  MaterialPageRoute(
                                    builder: (_) => _Solve(task),
                                  ),
                                );
                                if (mounted) refresh();
                              },
                      ),
                    ),
                ],
              ],
            ),
          ),
        );
      },
    ),
  );
}

class _Solve extends StatefulWidget {
  const _Solve(this.task);
  final Map task;
  @override
  State<_Solve> createState() => _SolveState();
}

class _SolveState extends State<_Solve> {
  final answers = <String, int>{};
  List? questions;
  String? attempt, error;
  bool busy = false;
  Future<Map<String, dynamic>> call(
    String action, [
    Map<String, dynamic> fields = const {},
  ]) => _request('/courses/v2/runtime/$action', {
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
        attempt = d['runtime_attempt']['attempt_id'];
        for (final a in d['answers']) {
          answers[a['quest_id']] = a['selected_index'];
        }
        error = null;
      });
    } catch (_) {
      if (mounted) setState(() => error = '과제를 열 수 없습니다.');
    }
  }

  Future<void> send(String? id, int? choice) async {
    if (busy) return;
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

  @override
  Widget build(BuildContext context) {
    final qs = questions;
    return Scaffold(
      appBar: AppBar(title: Text(widget.task['title'])),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 760),
            child: Column(
              children: [
                if (error != null)
                  TextButton(
                    onPressed: () => Navigator.pop(context),
                    child: Text(error!),
                  ),
                if (qs == null && error == null)
                  const CircularProgressIndicator(),
                if (qs != null) ...[
                  LinearProgressIndicator(value: answers.length / qs.length, color: const Color(0xff2457eb)),
                  Padding(
                    padding: const EdgeInsets.all(14),
                    child: Text(
                      '${answers.length} / ${qs.length}문항 · 선택한 답은 저장 후 변경할 수 없습니다.',
                    ),
                  ),
                  Expanded(
                    child: ListView.builder(
                      itemCount: qs.length,
                      itemBuilder: (context, i) {
                        final q = qs[i],
                            id = q['header']['quest_id'] as String,
                            data = q['data'],
                            options = data['quest_options'] as List;
                        return Card(
                          color: Colors.white,
                          elevation: 0,
                          margin: const EdgeInsets.all(12),
                          child: Padding(
                            padding: const EdgeInsets.all(16),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                Text(
                                  '문제 ${i + 1}',
                                  style: Theme.of(
                                    context,
                                  ).textTheme.titleMedium,
                                ),
                                ContentBlocksView(
                                  blocks: parseContentBlocks(
                                    data['quest_title'],
                                  ),
                                ),
                                for (var n = 0; n < options.length; n++)
                                  ListTile(
                                    tileColor: answers[id] == n ? const Color(0xffeef3ff) : null,
                                    leading: Icon(
                                      answers[id] == n
                                          ? Icons.radio_button_checked
                                          : Icons.radio_button_off,
                                    ),
                                    title: ContentBlocksView(
                                      blocks: parseContentBlocks(options[n]),
                                    ),
                                    onTap: busy || answers.containsKey(id)
                                        ? null
                                        : () => send(id, n),
                                  ),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.all(12),
                    child: FilledButton(
                      onPressed: busy || answers.length != qs.length
                          ? null
                          : () => send(null, null),
                      child: Text(busy ? '저장 중' : '과제 제출'),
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
