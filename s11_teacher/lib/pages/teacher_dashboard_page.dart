import 'package:aiflow_notebook/notebook.dart' as nb;
import 'package:s11_teacher/shared/config/ai_features.dart';
import 'exam_paper_editor_page.dart';
import 'package:flutter/material.dart';

import '../services/api_client.dart';
import '../shared/theme/app_colors.dart';
import '../shared/ui/ios26/ios26_chrome.dart';
import '../shared/ui/ios26/teacher_studio_shell.dart';
import '../widgets/design_tokens.dart';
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
      eyebrow: 'INDEX   /   01',
      title: '수업 노트',
      description: '단계를 선택하거나 필요한 작업을 검색하세요.',
      endDrawer: _IosDashboardDrawer(onLogout: () => _logout(context)),
      actions: [
        TeacherStudioAction(
          label: '코스 생성',
          icon: Icons.add_task_rounded,
          primary: true,
          onTap: () => _open(context, const CourseBuilderPage()),
        ),
        TeacherStudioAction(
          label: '문서함',
          icon: Icons.folder_open_rounded,
          onTap: () => _open(context, const TeacherDocumentCenterPage()),
        ),
      ],
      child: CustomScrollView(
        slivers: [
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 18),
            sliver: _ActionGrid(scaffoldContext: context),
          ),
          const SliverToBoxAdapter(child: SizedBox(height: 28)),
        ],
      ),
    );
  }

  void _open(BuildContext context, Widget page) {
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => page));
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
            detail: aiflowAiEnabled ? '난이도와 문항 범위 설정' : '문서를 골라 시험지 편집',
            onTap: () => aiflowAiEnabled
                ? _push(const ExamPaperBuilderPage())
                : _push(const ExamPaperEditorPage()),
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
    return nb.Spread(
      index: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          TextField(
            controller: search,
            onChanged: (_) => setState(() {}),
            decoration: InputDecoration(
              hintText: '작업 찾기',
              prefixIcon: const Icon(Icons.search),
              suffixIcon: q.isEmpty
                  ? null
                  : IconButton(
                      tooltip: '검색 지우기',
                      icon: const Icon(Icons.close),
                      onPressed: () => setState(search.clear),
                    ),
            ),
          ),
          const SizedBox(height: 16),
          LayoutBuilder(
            builder: (context, b) {
              final vertical = MediaQuery.sizeOf(context).width >= 1100;
              final buttons = [
                for (final p in phases)
                  Semantics(
                    selected: q.isEmpty && phase == p,
                    child: Material(
                      color: q.isEmpty && phase == p ? nb.ink : Colors.white,
                      child: InkWell(
                        onTap: () => setState(() {
                          search.clear();
                          selected = phases.indexOf(p);
                          FocusScope.of(context).unfocus();
                        }),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 4,
                            vertical: 15,
                          ),
                          child: Text(
                            p.title,
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              fontWeight: FontWeight.bold,
                              color: q.isEmpty && phase == p
                                  ? Colors.white
                                  : nb.ink,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
              ];
              return vertical
                  ? Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: buttons,
                    )
                  : Row(
                      children: [
                        for (final btn in buttons) Expanded(child: btn),
                      ],
                    );
            },
          ),
        ],
      ),
      page: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          nb.IndexRule(
            q.isEmpty ? 'STEP  ${phase.index}' : '검색 결과',
            end: '${items.length}개 작업',
          ),
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 18),
            child: Text(
              q.isEmpty
                  ? phase.description
                  : items.isEmpty
                  ? '다른 단어로 검색해 보세요.'
                  : '“$q” 관련 작업',
              style: const TextStyle(
                fontSize: 21,
                letterSpacing: -.7,
                fontWeight: FontWeight.w800,
              ),
            ),
          ),
          for (final a in items) nb.Chapter(a.title, a.detail, a.icon, a.onTap),
        ],
      ),
    );
  }
}

class _IosDashboardDrawer extends StatelessWidget {
  const _IosDashboardDrawer({required this.onLogout});

  final VoidCallback onLogout;

  @override
  Widget build(BuildContext context) {
    return Drawer(
      backgroundColor: Colors.white,
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            children: [
              Ios26FrostedCard(
                radius: 24,
                child: Row(
                  children: [
                    Container(
                      width: 44,
                      height: 44,
                      decoration: BoxDecoration(
                        color: AppColors.surfaceMuted,
                        borderRadius: BorderRadius.zero,
                      ),
                      child: const Icon(
                        Icons.person_rounded,
                        color: kCourseGreen,
                      ),
                    ),
                    const SizedBox(width: 12),
                    const Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '교사용 메뉴',
                            style: TextStyle(
                              color: kCourseGreen,
                              fontSize: 18,
                              fontWeight: FontWeight.w900,
                            ),
                          ),
                          SizedBox(height: 3),
                          Text('수업 운영 도구'),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
              Expanded(
                child: Ios26FrostedCard(
                  radius: 24,
                  padding: const EdgeInsets.symmetric(vertical: 8),
                  child: ListView(
                    children: [
                      _DrawerAction(
                        icon: Icons.home_rounded,
                        title: '홈',
                        onTap: () => Navigator.pop(context),
                      ),
                      _DrawerAction(
                        icon: Icons.add_task_rounded,
                        title: '코스 생성',
                        onTap: () => _push(context, const CourseBuilderPage()),
                      ),
                      _DrawerAction(
                        icon: Icons.folder_open_rounded,
                        title: '문서함',
                        onTap: () =>
                            _push(context, const TeacherDocumentCenterPage()),
                      ),
                      _DrawerAction(
                        icon: Icons.menu_book_rounded,
                        title: '코스 관리',
                        onTap: () => _push(context, const CourseListPage()),
                      ),
                      _DrawerAction(
                        icon: Icons.edit_note_rounded,
                        title: aiflowAiEnabled ? '문항 제작' : '보유 문항',
                        onTap: () => _push(context, const ProblemEditorPage()),
                      ),
                      _DrawerAction(
                        icon: Icons.groups_rounded,
                        title: '그룹 관리',
                        onTap: () => Navigator.of(
                          context,
                        ).pushNamed(GroupListPage.routeName),
                      ),
                      _DrawerAction(
                        icon: Icons.logout_rounded,
                        title: '로그아웃',
                        onTap: onLogout,
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _push(BuildContext context, Widget page) {
    Navigator.pop(context);
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => page));
  }
}

class _DrawerAction extends StatelessWidget {
  const _DrawerAction({
    required this.icon,
    required this.title,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return ListTile(
      leading: Icon(icon, color: kCourseGreen),
      title: Text(
        title,
        style: const TextStyle(
          color: kCourseGreen,
          fontWeight: FontWeight.w800,
        ),
      ),
      onTap: onTap,
    );
  }
}
