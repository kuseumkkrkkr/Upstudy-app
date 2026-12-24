import '../widgets/dashboard_banner.dart';
import 'package:s11_teacher/shared/config/ai_features.dart';
import 'exam_paper_editor_page.dart';
import 'package:flutter/material.dart';

import '../services/api_client.dart';
import '../shared/theme/app_colors.dart';
import '../widgets/teacher_app_drawer.dart';
import '../shared/ui/ios26/teacher_studio_shell.dart';
import 'course_builder_page.dart';
import 'course_list_page.dart';
import 'exam_paper_builder_page.dart';
import 'group_study/group_study.dart';
import 'problem_editor_page.dart';
import 'teacher_document_center_page.dart';
import 'teacher_operations_page.dart';

class TeacherDashboardPage extends StatelessWidget {
  const TeacherDashboardPage({super.key});

  Future<void> _logout(BuildContext context) async {
    await ApiClient.instance.clearToken();
    if (!context.mounted) return;
    Navigator.of(context).pushNamedAndRemoveUntil('/login', (route) => false);
  }

  @override
  Widget build(BuildContext context) {
    return TeacherStudioShell(
      currentRoute: '/dashboard',
      eyebrow: '선생님 홈',
      title: '내 수업',
      description: '단계를 선택하거나 필요한 작업을 검색하세요.',
      endDrawer: TeacherAppDrawer(
        currentRoute: '/dashboard',
        onConfirmLogout: () => _logout(context),
      ),
      child: CustomScrollView(
        slivers: [
          if (const bool.fromEnvironment('AIFLOW_D1_CLASSROOM'))
            const SliverToBoxAdapter(
              child: Padding(
                padding: EdgeInsets.fromLTRB(20, 0, 20, 16),
                child: _SubmissionOverview(),
              ),
            ),
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 18),
            sliver: _ActionGrid(scaffoldContext: context),
          ),
          SliverToBoxAdapter(child: dashboardBanner(context)),
          const SliverToBoxAdapter(child: SizedBox(height: 28)),
        ],
      ),
    );
  }
}

class _ActionGrid extends StatelessWidget {
  const _ActionGrid({required this.scaffoldContext});

  final BuildContext scaffoldContext;

  /// 필요 변수: 교사용 화면의 Navigator 문맥.
  /// 작동 원리: 기능을 같은 크기의 카드로 나열하지 않고 실제 작업 순서인 제작·준비·
  /// 운영 단계로 묶어 다음 행동을 빠르게 판단하도록 한다. 각 항목은 기존 경로만 호출한다.
  @override
  Widget build(BuildContext context) {
    final phases = <_WorkflowPhase>[
      _WorkflowPhase(
        index: '01',
        title: '제작 시작',
        description: '수업에 필요한 핵심 콘텐츠를 먼저 만듭니다.',
        actions: [
          _WorkflowAction(
            icon: Icons.add_task_rounded,
            title: '코스 설계',
            detail: '교재와 이수 조건 구성',
            onTap: () => _push(const CourseBuilderPage()),
          ),
          _WorkflowAction(
            icon: Icons.assignment_rounded,
            title: '시험지 만들기',
            detail: '문항을 선택하고 시험지를 편집해요',
            onTap: () => _push(const ExamPaperEditorPage()),
          ),
          if (const bool.fromEnvironment('AIFLOW_D1_CLASSROOM'))
            _WorkflowAction(
              icon: Icons.auto_awesome_outlined,
              title: '문제 생성',
              detail: modalTextEnabled ? '유형별 생성 · AI 출제' : '단원별 새 문항과 풀이',
              onTap: () =>
                  _push(const ExamPaperEditorPage(openGenerator: true)),
            )
          else if (aiflowAiEnabled)
            _WorkflowAction(
              icon: Icons.auto_awesome_outlined,
              title: 'AI 출제',
              detail: '난이도와 문항 범위 설정',
              onTap: () => _push(const ExamPaperBuilderPage()),
            ),
          _WorkflowAction(
            icon: Icons.edit_note_rounded,
            title: aiflowAiEnabled ? '문항 제작' : '보유 문항',
            detail: aiflowAiEnabled ? '초안과 변형 문항 작성' : '기존 문항과 자료 검색',
            onTap: () => _push(const ProblemEditorPage()),
          ),
        ],
      ),
      _WorkflowPhase(
        index: '02',
        title: '수업 준비',
        description: '만든 자료를 찾아 수업 흐름에 연결합니다.',
        actions: [
          _WorkflowAction(
            icon: Icons.folder_open_rounded,
            title: '문서함 열기',
            detail: '보유 교재 확인 및 연결',
            onTap: () => _push(const TeacherDocumentCenterPage()),
          ),
          _WorkflowAction(
            icon: Icons.menu_book_rounded,
            title: '코스 관리',
            detail: '공개 상태와 구성 검토',
            onTap: () => _push(const CourseListPage()),
          ),
        ],
      ),
      _WorkflowPhase(
        index: '03',
        title: '운영 확인',
        description: '학생 배정과 수업 진행 상태를 점검합니다.',
        actions: [
          _WorkflowAction(
            icon: Icons.groups_rounded,
            title: '그룹 운영',
            detail: '학생·과제·공지와 학습 분석',
            onTap: () => Navigator.of(
              scaffoldContext,
            ).pushNamed(GroupListPage.routeName),
          ),
          _WorkflowAction(
            icon: Icons.account_balance_wallet_rounded,
            title: '운영 기록',
            detail: '일정과 회계 기록 관리',
            onTap: () => _push(const TeacherOperationsPage()),
          ),
        ],
      ),
    ];

    return SliverToBoxAdapter(child: _Planner(phases));
  }

  void _push(Widget page) {
    Navigator.of(scaffoldContext).push(MaterialPageRoute(builder: (_) => page));
  }
}

class _WorkflowPhase {
  const _WorkflowPhase({
    required this.index,
    required this.title,
    required this.description,
    required this.actions,
  });

  final String index;
  final String title;
  final String description;
  final List<_WorkflowAction> actions;
}

class _WorkflowAction {
  const _WorkflowAction({
    required this.icon,
    required this.title,
    required this.detail,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String detail;
  final VoidCallback onTap;
}

class _Planner extends StatefulWidget {
  const _Planner(this.phases);
  final List<_WorkflowPhase> phases;
  @override
  State<_Planner> createState() => _PlannerState();
}

class _PlannerState extends State<_Planner> {
  int selected = 0;
  final search = TextEditingController();
  @override
  void dispose() {
    search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final phases = widget.phases;
    final phase = phases[selected];
    final q = search.text.trim();
    final items = q.isEmpty
        ? phase.actions
        : phases
              .expand((p) => p.actions)
              .where((a) => a.title.contains(q) || a.detail.contains(q))
              .toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        TextField(
          controller: search,
          onChanged: (_) => setState(() {}),
          decoration: InputDecoration(
            hintText: '수업 도구 검색',
            prefixIcon: const Icon(Icons.search_rounded),
            suffixIcon: q.isEmpty
                ? null
                : IconButton(
                    tooltip: '검색 지우기',
                    onPressed: () => setState(search.clear),
                    icon: const Icon(Icons.close),
                  ),
          ),
        ),
        const SizedBox(height: 12),
        if (q.isEmpty) ...[
          Wrap(
            spacing: 8,
            runSpacing: 4,
            children: [
              for (final (i, p) in phases.indexed)
                ChoiceChip(
                  selectedColor: AppColors.primary,
                  backgroundColor: Colors.white,
                  showCheckmark: false,
                  label: Text(
                    p.title,
                    style: TextStyle(
                      color: i == selected ? Colors.white : AppColors.ink,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  selected: i == selected,
                  onSelected: (_) => setState(() => selected = i),
                ),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            phase.description,
            style: const TextStyle(color: Color(0xFF505F73)),
          ),
        ] else
          Text(
            items.isEmpty
                ? '일치하는 도구가 없습니다. 다른 검색어를 입력하세요.'
                : '검색 결과 ${items.length}개',
          ),
        const SizedBox(height: 14),
        LayoutBuilder(
          builder: (context, space) {
            final columns = space.maxWidth >= 940
                ? 3
                : space.maxWidth >= 610
                ? 2
                : 1;
            return Wrap(
              spacing: 12,
              runSpacing: 12,
              children: [
                for (final a in items)
                  SizedBox(
                    width: (space.maxWidth - 12 * (columns - 1)) / columns,
                    child: Card(
                      clipBehavior: Clip.antiAlias,
                      child: ListTile(
                        onTap: a.onTap,
                        contentPadding: const EdgeInsets.symmetric(
                          horizontal: 16,
                          vertical: 10,
                        ),
                        leading: Container(
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            color: AppColors.surfaceMuted,
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Icon(
                            a.icon,
                            color: AppColors.primary,
                            size: 22,
                          ),
                        ),
                        title: Text(
                          a.title,
                          style: const TextStyle(fontWeight: FontWeight.bold),
                        ),
                        subtitle: Text(a.detail),
                        trailing: const Icon(Icons.chevron_right, size: 20),
                      ),
                    ),
                  ),
              ],
            );
          },
        ),
      ],
    );
  }
}

class _SubmissionOverview extends StatefulWidget {
  const _SubmissionOverview();
  @override
  State<_SubmissionOverview> createState() => _SubmissionOverviewState();
}

class _SubmissionOverviewState extends State<_SubmissionOverview> {
  Future<Map<String, dynamic>> _fetch() => ApiClient.instance
      .classroom('/assignments')
      .timeout(const Duration(seconds: 15));
  late Future<Map<String, dynamic>> load = _fetch();
  @override
  Widget build(BuildContext context) => Card(
    child: FutureBuilder<Map<String, dynamic>>(
      future: load,
      builder: (context, snapshot) {
        final waiting = snapshot.connectionState != ConnectionState.done;
        final items = (snapshot.data?['items'] as List? ?? [])
            .whereType<Map>()
            .toList();
        final submitted = items.where((r) => r['submitted_at'] != null).length;
        return Padding(
          padding: const EdgeInsets.fromLTRB(18, 6, 14, 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  const Expanded(
                    child: Text(
                      '최근 과제 제출 현황',
                      style: TextStyle(
                        fontWeight: FontWeight.bold,
                        fontSize: 17,
                      ),
                    ),
                  ),
                  IconButton(
                    tooltip: '제출 현황 새로고침',
                    icon: const Icon(Icons.refresh),
                    onPressed: waiting
                        ? null
                        : () => setState(() => load = _fetch()),
                  ),
                ],
              ),
              if (waiting)
                const LinearProgressIndicator(semanticsLabel: '제출 현황 불러오는 중')
              else if (snapshot.hasError)
                const Text('제출 현황을 불러오지 못했습니다. 새로고침을 눌러 주세요.')
              else if (items.isEmpty)
                const Text('시험지를 학생에게 배정하면 제출 현황이 여기에 표시됩니다.')
              else ...[
                Text(
                  '제출 $submitted건   ·   미제출 ${items.length - submitted}건',
                  style: const TextStyle(
                    color: AppColors.primaryLight,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 10),
                LinearProgressIndicator(
                  value: submitted / items.length,
                  backgroundColor: AppColors.surfaceMuted,
                ),
                const SizedBox(height: 8),
                for (final row in items.take(1)) _assignment(row),
                if (items.length > 1)
                  TextButton(
                    onPressed: () => showModalBottomSheet<void>(
                      context: context,
                      useSafeArea: true,
                      builder: (context) => ListView.builder(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 18,
                          vertical: 8,
                        ),
                        itemCount: items.length,
                        itemBuilder: (_, i) => _assignment(items[i]),
                      ),
                    ),
                    child: Text('최근 ${items.length}건 보기'),
                  ),
              ],
            ],
          ),
        );
      },
    ),
  );
  Widget _assignment(Map row) {
    final done = row['submitted_at'] != null;
    final state = done
        ? '제출 완료 · ${row['correct']} / ${row['total']} 정답'
        : row['started_at'] == null
        ? '미시작'
        : '풀이 중';
    return ListTile(
      contentPadding: EdgeInsets.zero,
      leading: Icon(
        done ? Icons.task_alt : Icons.schedule,
        color: done ? AppColors.primary : Colors.black54,
      ),
      title: Text('${row['title']}'),
      subtitle: Text('${row['username']} · $state'),
    );
  }
}
