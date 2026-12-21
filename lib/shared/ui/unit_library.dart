import 'dart:convert';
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

  Future<void> open(Map<String, dynamic> book) async {
    if (opening != null) return;
    final String id = book['id'];
    setState(() => opening = id);
    try {
      if (widget.kind == '코스') {
        final course = await CourseService.enroll(id);
        if (mounted) Navigator.pop(context, course);
      } else {
        await readUnit(
          context,
          id,
          book['topic'],
          widget.kind == '교재' ? 'explore' : 'workbook',
        );
      }
    } catch (_) {
      if (mounted)
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('단원을 열지 못했어요. 다시 시도해 주세요.')),
        );
    } finally {
      if (mounted) setState(() => opening = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (!showMathLab || widget.editing) return widget.child;
    final own = '내 ${widget.kind}';
    return Material(
      color: Colors.transparent,
      child: Column(
        children: [
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: Row(
              children: [
                for (final name in ['전체', '수능 심화', '중학', '고등', own])
                  Padding(
                    padding: const EdgeInsets.only(right: 6),
                    child: ChoiceChip(
                      selectedColor: const Color(0xff224fc4),
                      showCheckmark: false,
                      labelStyle: TextStyle(
                        color: filter == name
                            ? Colors.white
                            : const Color(0xff183050),
                        fontWeight: FontWeight.bold,
                      ),
                      label: Text(name),
                      selected: filter == name,
                      onSelected: (_) => setState(() => filter = name),
                    ),
                  ),
              ],
            ),
          ),
          Expanded(
            child: filter == own
                ? widget.child
                : FutureBuilder<List<Map<String, dynamic>>>(
                    future: catalog ??= load(),
                    builder: (context, snapshot) {
                      if (snapshot.hasError)
                        return Center(
                          child: TextButton(
                            onPressed: () => setState(() => catalog = null),
                            child: const Text('목록 다시 불러오기'),
                          ),
                        );
                      if (!snapshot.hasData)
                        return const Center(child: CircularProgressIndicator());
                      final books = snapshot.data!.where((book) {
                        final String subject = book['subject'];
                        final group = subject.startsWith('중학교')
                            ? '중학'
                            : subject == '수능 심화'
                            ? subject
                            : '고등';
                        return filter == '전체' || filter == group;
                      }).toList();
                      return ListView.separated(
                        key: ValueKey(filter),
                        padding: const EdgeInsets.all(12),
                        itemCount: books.length,
                        separatorBuilder: (_, __) => const SizedBox(height: 8),
                        itemBuilder: (context, index) {
                          final item = books[index];
                          final hard = item['subject'] == '수능 심화';
                          final color = hard
                              ? const Color(0xff6834ac)
                              : const Color(0xff2055c8);
                          final hint = switch (widget.kind) {
                            '교재' => '개념 탐구',
                            '문제집' => '연습 ${item['count']}문항',
                            _ => '코스 시작',
                          };
                          return Material(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(16),
                            clipBehavior: Clip.antiAlias,
                            child: ListTile(
                              contentPadding: const EdgeInsets.symmetric(
                                horizontal: 14,
                                vertical: 4,
                              ),
                              leading: CircleAvatar(
                                radius: 18,
                                backgroundColor: color.withValues(alpha: .09),
                                child: Icon(
                                  hard
                                      ? Icons.bolt_rounded
                                      : Icons.functions_rounded,
                                  color: color,
                                ),
                              ),
                              title: Text(
                                item['topic'],
                                style: const TextStyle(
                                  fontSize: 16,
                                  fontWeight: FontWeight.w800,
                                  color: Color(0xff14284b),
                                ),
                              ),
                              subtitle: Text(
                                "${item['subject']}  ·  $hint",
                                style: const TextStyle(
                                  fontSize: 12,
                                  color: Color(0xff526582),
                                ),
                              ),
                              trailing: opening == item['id']
                                  ? const SizedBox.square(
                                      dimension: 20,
                                      child: CircularProgressIndicator(
                                        strokeWidth: 2,
                                      ),
                                    )
                                  : const Icon(Icons.chevron_right),
                              onTap: () => open(item),
                            ),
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
