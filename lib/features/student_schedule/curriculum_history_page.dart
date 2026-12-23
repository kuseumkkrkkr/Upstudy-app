import 'package:flutter/material.dart';

import 'package:s11/shared/data/models/content_block.dart';
import 'package:s11/shared/services/api/api_client.dart';
import 'package:s11/shared/ui/components/content_blocks_view.dart';
import 'package:s11/shared/ui/drawer/app_drawer.dart';
import 'package:s11/shared/ui/ios26/ios26_chrome.dart';
import 'package:s11/shared/ui/student_density/student_density.dart';
import 'package:s11/shared/ui/student_density/student_top_navigation.dart';

const _blue = Color(0xff1f50ed);
const _muted = Color(0xff565963);
const _ink = Color(0xff151619);

/// The authenticated solve endpoint returns attempts, including retries, newest first.
class CurriculumHistoryPage extends StatefulWidget {
  const CurriculumHistoryPage({super.key});

  static const routeName = '/schedule/history';

  @override
  State<CurriculumHistoryPage> createState() => _CurriculumHistoryPageState();
}

String _result(SolveHistoryItem item) {
  final data = item.data;
  final value = data?['is_correct'] ?? data?['correct'] ?? data?['pass'];
  if (value is bool) return value ? '정답' : '오답';
  return '풀이';
}

class _CurriculumHistoryPageState extends State<CurriculumHistoryPage> {
  static const _limit = 200;
  static const _days = 30;
  String _selectedFilter = '전체';
  late Future<List<SolveHistoryItem>> _history = _fetch();

  Future<List<SolveHistoryItem>> _fetch() async {
    final api = ApiClient.instance;
    await api.requireToken();
    await api.invalidateCachePath('/history/solve');
    return api
        .fetchSolveHistory(days: _days, limit: _limit)
        .timeout(const Duration(seconds: 20));
  }

  Future<void> _refresh() async {
    final next = _fetch();
    setState(() {
      _history = next;
    });
    try {
      await next;
    } catch (_) {
      // FutureBuilder renders the retry state.
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: StudentDensityTokens.background,
    drawer: const AppDrawer(),
    body: SafeArea(
      child: Column(
        children: [
          Builder(
            builder: (context) => Ios26TopBar(
              brandColor: StudentDensityTokens.dark,
              showLevelIndicator: false,
              showUtilityActions: true,
              showMenuWithBack: true,
              onBack: Navigator.canPop(context)
                  ? () => Navigator.maybePop(context)
                  : null,
              onMenu: () => toggleAppDrawer(context),
              onTitleTap: () => Navigator.of(
                context,
              ).pushNamedAndRemoveUntil('/student/dashboard', (route) => false),
              items: studentTopNavItems(
                context,
                active: StudentTopDestination.learning,
              ),
            ),
          ),
          Expanded(
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 800),
                child: FutureBuilder<List<SolveHistoryItem>>(
                  future: _history,
                  builder: _historyView,
                ),
              ),
            ),
          ),
        ],
      ),
    ),
  );

  Widget _historyView(
    BuildContext context,
    AsyncSnapshot<List<SolveHistoryItem>> snapshot,
  ) {
    final loading = snapshot.connectionState != ConnectionState.done;
    final all = snapshot.data ?? const <SolveHistoryItem>[];
    final filtered = _selectedFilter == '전체'
        ? all
        : all.where((item) => _result(item) == _selectedFilter).toList();
    return RefreshIndicator(
      onRefresh: _refresh,
      child: CustomScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        slivers: [
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      const Expanded(
                        child: Text(
                          '지난 학습',
                          style: TextStyle(
                            fontSize: 25,
                            fontWeight: FontWeight.w800,
                            color: _ink,
                          ),
                        ),
                      ),
                      IconButton(
                        tooltip: '새로고침',
                        onPressed: loading ? null : _refresh,
                        icon: const Icon(Icons.refresh),
                      ),
                    ],
                  ),
                  Text(
                    '최근 $_days일 · 최대 $_limit건 · 한국 시간',
                    style: const TextStyle(color: _muted, fontSize: 14),
                  ),
                  if (all.isNotEmpty) ...[
                    const SizedBox(height: 14),
                    Wrap(
                      spacing: 8,
                      runSpacing: 4,
                      children: [
                        for (final filter in const ['전체', '정답', '오답'])
                          _filterChip(filter, all),
                      ],
                    ),
                  ],
                  if (loading)
                    const Padding(
                      padding: EdgeInsets.only(top: 16),
                      child: LinearProgressIndicator(color: _blue),
                    ),
                  if (snapshot.hasError)
                    Padding(
                      padding: const EdgeInsets.only(top: 48),
                      child: Column(
                        children: [
                          const Text(
                            '학습 기록을 불러오지 못했어요.',
                            style: TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          TextButton(
                            onPressed: _refresh,
                            child: const Text('다시 시도'),
                          ),
                        ],
                      ),
                    )
                  else if (!loading && filtered.isEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 48),
                      child: Column(
                        children: [
                          const Icon(Icons.history, size: 40, color: _blue),
                          const SizedBox(height: 14),
                          Text(
                            all.isEmpty
                                ? '최근 $_days일 동안 풀이 기록이 없어요.'
                                : '$_selectedFilter 기록이 없어요.',
                            textAlign: TextAlign.center,
                            style: const TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          if (all.isNotEmpty)
                            TextButton(
                              onPressed: () =>
                                  setState(() => _selectedFilter = '전체'),
                              child: const Text('전체 보기'),
                            ),
                        ],
                      ),
                    ),
                ],
              ),
            ),
          ),
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
            sliver: SliverList.builder(
              itemCount: filtered.length,
              itemBuilder: (_, i) => _RecordCard(filtered[i]),
            ),
          ),
        ],
      ),
    );
  }

  Widget _filterChip(String filter, List<SolveHistoryItem> all) => ChoiceChip(
    key: ValueKey('curriculum-history-filter-$filter'),
    label: Text(
      '$filter ${filter == "전체" ? all.length : all.where((item) => _result(item) == filter).length}',
    ),
    showCheckmark: false,
    selected: filter == _selectedFilter,
    selectedColor: _blue,
    backgroundColor: Colors.white,
    labelStyle: TextStyle(
      color: filter == _selectedFilter ? Colors.white : _ink,
      fontWeight: FontWeight.w700,
    ),
    side: BorderSide(
      color: filter == _selectedFilter ? _blue : StudentDensityTokens.line,
    ),
    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
    onSelected: (_) => setState(() => _selectedFilter = filter),
  );
}

class _RecordCard extends StatelessWidget {
  const _RecordCard(this.item);
  final SolveHistoryItem item;

  String _timestamp() {
    final parsed = DateTime.tryParse(item.createdAt);
    if (parsed == null) return '시간 정보 없음';
    final kst = parsed.toUtc().add(const Duration(hours: 9));
    String two(int n) => n.toString().padLeft(2, '0');
    return '${kst.year}. ${two(kst.month)}. ${two(kst.day)}.  ${two(kst.hour)}:${two(kst.minute)}';
  }

  @override
  Widget build(BuildContext context) {
    final title = item.questTitleRaw?.trim();
    final result = _result(item);
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: StudentDensitySurface(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Wrap(
              spacing: 12,
              runSpacing: 4,
              alignment: WrapAlignment.spaceBetween,
              children: [
                Text(
                  _timestamp(),
                  style: const TextStyle(fontSize: 13, color: _muted),
                ),
                Text(
                  result,
                  style: TextStyle(
                    color: result == '정답' ? _blue : _ink,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            ContentBlocksView(
              blocks: parseContentBlocks(
                title == null || title.isEmpty ? '수학 문제' : title,
              ),
              textStyle: const TextStyle(
                fontSize: 16,
                color: _ink,
                height: 1.5,
                fontWeight: FontWeight.w600,
              ),
            ),
            if (item.hashTags.isNotEmpty) ...[
              const SizedBox(height: 8),
              Text(
                item.hashTags.join(' · '),
                style: const TextStyle(fontSize: 13, color: _muted),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
