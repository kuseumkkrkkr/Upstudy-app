import 'dart:convert';
import 'package:s11/shared/theme/app_colors.dart';
import 'package:s11/shared/services/api/api_client.dart';
import 'package:s11/shared/services/api/api_contract.dart';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:s11/shared/services/api/course_service.dart';
import 'package:s11/shared/services/math_lab.dart';

/// Shared catalog inside the existing textbook, problem set and course pickers.
class UnitLibrary extends StatefulWidget {
  const UnitLibrary({
    super.key,
    required this.kind,
    required this.child,
    this.editing = false,
  });
  final String kind;
  final Widget child;
  final bool editing;
  @override
  State<UnitLibrary> createState() => _UnitLibraryState();
}

class _UnitLibraryState extends State<UnitLibrary> {
  String filter = '전체';
  String query = '';
  final search = TextEditingController();

  @override
  void dispose() {
    search.dispose();
    super.dispose();
  }

  static String normalize(String text) =>
      text.toLowerCase().replaceAll(RegExp(r'\s+'), '');

  void resetSearch() {
    search.clear();
    setState(() {
      query = '';
      filter = '전체';
    });
  }

  String? opening;
  Future<List<Map<String, dynamic>>>? catalog;

  Future<List<Map<String, dynamic>>> load() async {
    final response = await http
        .get(Uri.base.resolve('/lab/library.json'))
        .timeout(const Duration(seconds: 12));
    if (response.statusCode != 200) throw const FormatException();
    return (jsonDecode(utf8.decode(response.bodyBytes)) as List)
        .cast<Map<String, dynamic>>();
  }

  Future<List<Map<String, dynamic>>> practiced() async {
    final books = await (catalog ??= load());
    final value = await ApiClient.instance.getUserStorage('math-lab.v1');
    final state = jsonDecode(value ?? '{}');
    final result = <Map<String, dynamic>>[];
    for (final b in books) {
      final key = (b['id'] as String).substring('lab-v1-'.length);
      if (state is! Map || state[key] is! Map) continue;
      final work = state[key]['work'];
      if (work is! Map || work.isEmpty) continue;
      final results = work.values.whereType<Map>();
      result.add({
        ...b,
        'correct': results.where((r) => r['ok'] == true).length,
        'retry': results.where((r) => r['ok'] == false).length,
      });
    }
    result.sort((a, b) => (b['retry'] as int).compareTo(a['retry'] as int));
    return result;
  }

  Future<List<Map<String, dynamic>>>? history;
  Future<void> open(Map<String, dynamic> book, {bool diagnose = false}) async {
    if (opening != null) return;
    final String id = book['id'];
    setState(() => opening = id);
    try {
      if (widget.kind == '코스') {
        final course = await CourseService.enroll(id);
        if (mounted) Navigator.pop(context, course);
      } else {
        final kind = widget.kind == '교재' ? 'textbook' : 'problem_book';
        final response = await ApiClient.instance.authedGet(
          ApiContract.uri('/catalog/$kind:$id'),
        );
        if (response.statusCode != 200) throw const FormatException();
        final entry = jsonDecode(utf8.decode(response.bodyBytes));
        final payload = entry['payload'];
        if (entry['kind'] != kind || payload['course_id'] != id)
          throw const FormatException();
        if (!mounted) return;
        await readUnit(
          context,
          id,
          payload['title'],
          diagnose
              ? 'diagnosis'
              : widget.kind == '교재'
              ? 'explore'
              : 'workbook',
        );
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('단원을 열지 못했어요. 다시 시도해 주세요.')),
        );
      }
    } finally {
      if (mounted)
        setState(() {
          opening = null;
          history = null;
        });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (!showMathLab || widget.editing) return widget.child;
    final own = '내 ${widget.kind}';
    final personal = filter == own && widget.kind == '문제집';
    return Material(
      color: Colors.white,
      child: Column(
        children: [
          if (filter != own || personal)
            Padding(
              padding: const EdgeInsets.fromLTRB(12, 6, 12, 6),
              child: TextField(
                controller: search,
                onChanged: (v) => setState(() => query = normalize(v)),
                decoration: InputDecoration(
                  suffixIcon: query.isEmpty
                      ? null
                      : IconButton(
                          tooltip: '검색어 지우기',
                          icon: const Icon(Icons.close),
                          onPressed: () {
                            search.clear();
                            setState(() => query = '');
                          },
                        ),
                  hintText: '단원명 또는 과목 검색',
                  prefixIcon: const Icon(
                    Icons.search,
                    color: Color(0xff444444),
                  ),
                  isDense: true,
                ),
              ),
            ),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: Row(
              children: [
                for (final name in ['전체', '수능 심화', '중학', '고등', own])
                  Padding(
                    padding: const EdgeInsets.only(right: 6),
                    child: ChoiceChip(
                      selectedColor: AppColors.primary,
                      showCheckmark: false,
                      labelStyle: TextStyle(
                        color: filter == name
                            ? Colors.white
                            : const Color(0xff191919),
                        fontWeight: FontWeight.bold,
                      ),
                      label: Text(name),
                      selected: filter == name,
                      onSelected: (_) {
                        if (filter == name) return;
                        FocusScope.of(context).unfocus();
                        setState(() {
                          if (name == own || filter == own) {
                            search.clear();
                            query = '';
                          }
                          filter = name;
                        });
                      },
                    ),
                  ),
              ],
            ),
          ),
          Expanded(
            child: filter == own && !personal
                ? widget.child
                : FutureBuilder<List<Map<String, dynamic>>>(
                    future: personal
                        ? (history ??= practiced())
                        : (catalog ??= load()),
                    builder: (context, snapshot) {
                      if (snapshot.hasError) {
                        return Center(
                          child: TextButton(
                            onPressed: () => setState(() {
                              catalog = null;
                              history = null;
                            }),
                            child: const Text('목록 다시 불러오기'),
                          ),
                        );
                      }
                      if (!snapshot.hasData) {
                        return const Center(child: CircularProgressIndicator());
                      }
                      final books = snapshot.data!.where((book) {
                        final String subject = book['subject'];
                        final group = subject.startsWith('중학교')
                            ? '중학'
                            : subject == '수능 심화'
                            ? subject
                            : '고등';
                        return (personal ||
                                filter == '전체' ||
                                filter == group) &&
                            normalize(
                              "$subject ${book['topic']}",
                            ).contains(query);
                      }).toList();
                      if (books.isEmpty) {
                        return Center(
                          child: SingleChildScrollView(
                            padding: const EdgeInsets.all(16),
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(
                                  personal && query.isEmpty
                                      ? '문제를 풀면 이곳에서 이어갈 수 있어요.'
                                      : '일치하는 단원이 없어요. 다른 검색어를 입력해 보세요.',
                                  textAlign: TextAlign.center,
                                ),
                                TextButton(
                                  onPressed: resetSearch,
                                  child: Text('전체 ${widget.kind} 보기'),
                                ),
                              ],
                            ),
                          ),
                        );
                      }
                      return ListView.separated(
                        keyboardDismissBehavior:
                            ScrollViewKeyboardDismissBehavior.onDrag,
                        key: ValueKey((filter, query)),
                        padding: const EdgeInsets.all(12),
                        itemCount: books.length,
                        separatorBuilder: (_, __) => const Divider(height: 1),
                        itemBuilder: (context, index) {
                          final item = books[index];
                          final hint = switch (widget.kind) {
                            '교재' => '개념 탐구',
                            '문제집' when personal =>
                              "${item['correct']} / ${item['count']} 정답　·　다시 풀기 ${item['retry']}문항",
                            '문제집' => '연습 ${item['count']}문항',
                            _ => '코스 시작',
                          };
                          final first =
                              index == 0 ||
                              books[index - 1]['subject'] != item['subject'];
                          return Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              if (first)
                                Container(
                                  color: AppColors.background,
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 14,
                                    vertical: 10,
                                  ),
                                  child: Text(
                                    item['subject'],
                                    style: const TextStyle(
                                      color: Color(0xff191919),
                                      fontWeight: FontWeight.w800,
                                      fontSize: 14,
                                    ),
                                  ),
                                ),
                              Material(
                                color: Colors.white,
                                borderRadius: BorderRadius.zero,
                                clipBehavior: Clip.antiAlias,
                                child: ListTile(
                                  contentPadding: const EdgeInsets.symmetric(
                                    horizontal: 14,
                                    vertical: 4,
                                  ),
                                  leading: Container(
                                    width: 36,
                                    height: 46,
                                    decoration: BoxDecoration(
                                      color: AppColors.tint,
                                      borderRadius: BorderRadius.circular(4),
                                    ),
                                    child: Icon(
                                      switch (widget.kind) {
                                        '교재' => Icons.auto_stories_outlined,
                                        '문제집' => Icons.edit_note_outlined,
                                        _ => Icons.route_outlined,
                                      },
                                      color: AppColors.primary,
                                      size: 21,
                                    ),
                                  ),
                                  title: Text(
                                    item['topic'],
                                    style: const TextStyle(
                                      fontSize: 16,
                                      fontWeight: FontWeight.w800,
                                      color: Color(0xff191919),
                                    ),
                                  ),
                                  subtitle: Text(
                                    hint,
                                    style: const TextStyle(
                                      fontSize: 13,
                                      color: Color(0xff565656),
                                    ),
                                  ),
                                  trailing: opening == item['id']
                                      ? const SizedBox.square(
                                          dimension: 20,
                                          child: CircularProgressIndicator(
                                            strokeWidth: 2,
                                          ),
                                        )
                                      : widget.kind == '교재'
                                      ? Tooltip(
                                          message: "${item['topic']} 선수 지식 진단",
                                          child: TextButton(
                                            style: TextButton.styleFrom(
                                              foregroundColor:
                                                  AppColors.primary,
                                              backgroundColor: AppColors.tint,
                                            ),
                                            onPressed: opening == null
                                                ? () =>
                                                      open(item, diagnose: true)
                                                : null,
                                            child: const Text('진단'),
                                          ),
                                        )
                                      : const Icon(
                                          Icons.chevron_right,
                                          color: Color(0xff444444),
                                        ),
                                  onTap: opening == null
                                      ? () => open(item)
                                      : null,
                                ),
                              ),
                            ],
                          );
                        },
                      );
                    },
                  ),
          ),
        ],
      ),
    );
  }
}
