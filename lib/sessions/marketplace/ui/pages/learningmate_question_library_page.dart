import 'package:flutter/material.dart';

import 'package:s11/shared/data/models/content_block.dart';
import 'package:s11/shared/services/api/api_client.dart';
import 'package:s11/shared/ui/components/content_blocks_view.dart';
import 'package:s11/sessions/tryout_solve/legacy_entry/tryout.dart';

/// 스냅샷 문제를 태그와 페이지로 탐색하는 사전 개방 화면이다.
class LearningMateQuestionLibraryPage extends StatefulWidget {
  const LearningMateQuestionLibraryPage({
    super.key,
    this.loadTags,
    this.loadPage,
    this.loadQuestion,
  });

  final Future<List<Map<String, dynamic>>> Function()? loadTags;
  final Future<Map<String, dynamic>> Function(String tag, int offset)? loadPage;
  final Future<List<Map<String, dynamic>>> Function(String id)? loadQuestion;

  @override
  State<LearningMateQuestionLibraryPage> createState() =>
      _LearningMateQuestionLibraryPageState();
}

class _LearningMateQuestionLibraryPageState
    extends State<LearningMateQuestionLibraryPage> {
  List<Map<String, dynamic>> _tags = [];
  List<Map<String, dynamic>> _items = [];
  String _tag = '';
  String? _error;
  String? _opening;
  int _offset = 0;
  int _total = 0;
  int? _nextOffset;
  int _request = 0;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _loadTags();
    _loadPage();
  }

  /// 현재 세션에서 사용 가능한 태그를 조회한다.
  Future<void> _loadTags() async {
    try {
      final tags =
          await (widget.loadTags?.call() ??
              ApiClient.instance.listQuestionLibraryTags());
      if (mounted) setState(() => _tags = tags);
    } catch (_) {
      if (mounted) setState(() => _error = '문제 태그를 불러오지 못했습니다.');
    }
  }

  /// 태그나 페이지가 바뀌면 이전 요청의 늦은 결과를 무시한다.
  Future<void> _loadPage() async {
    final request = ++_request;
    final tag = _tag;
    final offset = _offset;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final page =
          await (widget.loadPage?.call(tag, offset) ??
              ApiClient.instance.listQuestionLibrary(tag: tag, offset: offset));
      if (!mounted || request != _request) return;
      final raw = page['items'];
      setState(() {
        _items = raw is List
            ? raw
                  .whereType<Map>()
                  .map((e) => Map<String, dynamic>.from(e))
                  .toList()
            : [];
        _total = (page['total'] as num?)?.toInt() ?? 0;
        _nextOffset = (page['next_offset'] as num?)?.toInt();
      });
    } catch (_) {
      if (mounted && request == _request) {
        setState(() => _error = '문제 목록을 불러오지 못했습니다.');
      }
    } finally {
      if (mounted && request == _request) setState(() => _loading = false);
    }
  }

  /// 선택한 실제 문항을 가져와 기존 문제 풀이 화면을 연다.
  Future<void> _openQuestion(String id) async {
    if (_opening != null) return;
    setState(() => _opening = id);
    try {
      final questions =
          await (widget.loadQuestion?.call(id) ??
              ApiClient.instance.getQuestionLibraryItem(id).then((item) => [item]));
      if (!mounted) return;
      if (questions.length != 1 ||
          questions.first['header'] is! Map ||
          (questions.first['header'] as Map)['quest_id'] != id) {
        throw StateError('question_not_found');
      }
      await Navigator.of(context).push<void>(
        MaterialPageRoute(
          builder: (_) => BuildpageWidget(
            config: ProblemSolveConfig(
              questionCount: 1,
              quests: questions,
              ratingEnabled: false,
              mobileQuickSolve: true,
            ),
          ),
        ),
      );
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('문제를 열지 못했습니다. 다시 시도해 주세요.')),
        );
      }
    } finally {
      if (mounted) setState(() => _opening = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('수학 문제은행')),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 800),
          child: ListView(
            padding: const EdgeInsets.all(20),
            children: [
              const Text(
                '태그별 문제를 골라 풀어보세요.',
                style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                initialValue: _tag,
                isExpanded: true,
                decoration: const InputDecoration(labelText: '문제 태그'),
                items: [
                  const DropdownMenuItem(value: '', child: Text('전체 태그')),
                  for (final item in _tags)
                    DropdownMenuItem(
                      value: item['tag'].toString(),
                      child: Text('${item['tag']} · ${item['count']}문항'),
                    ),
                ],
                onChanged: (value) {
                  setState(() {
                    _tag = value ?? '';
                    _offset = 0;
                  });
                  _loadPage();
                },
              ),
              const SizedBox(height: 12),
              Text('총 $_total문항'),
              if (_error != null) ...[
                Text(_error!, semanticsLabel: _error),
                TextButton(
                  onPressed: () {
                    _loadTags();
                    _loadPage();
                  },
                  child: const Text('다시 시도'),
                ),
              ],
              if (_loading) const Center(child: CircularProgressIndicator()),
              if (!_loading && _error == null && _items.isEmpty)
                const Padding(
                  padding: EdgeInsets.all(24),
                  child: Text('해당 태그의 문제가 없습니다.'),
                ),
              if (!_loading)
                for (final item in _items)
                  Card(
                    child: ListTile(
                      title: ContentBlocksView(
                        blocks: parseContentBlocks(item['title']),
                      ),
                      subtitle: Text((item['tags'] as List? ?? []).join(' · ')),
                      trailing: _opening == item['quest_id']
                          ? const CircularProgressIndicator()
                          : const Icon(Icons.chevron_right),
                      enabled: _opening == null,
                      onTap: () => _openQuestion(item['quest_id'].toString()),
                    ),
                  ),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  TextButton(
                    onPressed: _loading || _offset == 0
                        ? null
                        : () {
                            setState(
                              () => _offset = (_offset - 20).clamp(0, _total),
                            );
                            _loadPage();
                          },
                    child: const Text('이전'),
                  ),
                  TextButton(
                    onPressed: _loading || _nextOffset == null
                        ? null
                        : () {
                            setState(() => _offset = _nextOffset!);
                            _loadPage();
                          },
                    child: const Text('다음'),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
