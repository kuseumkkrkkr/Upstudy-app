import 'package:s11/shared/config/ai_features.dart';
import 'package:flutter/material.dart';

import 'package:s11/sessions/learning_tools/ui/pages/focus_mode_page.dart';
import 'package:s11/sessions/learning_tools/ui/pages/notepad_page.dart';
import 'package:s11/sessions/learning_tools/ui/pages/server_chat_page.dart';
import 'package:s11/sessions/learning_tools/ui/pages/timer_page.dart';
import 'package:s11/shared/ui/drawer/app_drawer.dart';
import 'package:s11/shared/ui/ios26/ios26_chrome.dart';
import 'package:s11/shared/ui/student_density/student_density.dart';
import 'package:s11/shared/ui/student_density/student_top_navigation.dart';

/// 필요한 변수는 현재 Navigator 문맥과 노트·타이머·집중 화면이다.
/// 작동 원리: 모바일은 HTML 액션 패널처럼 전체 화면, PC는 최대 940px 모달로 도구를 연다.
Future<void> showStudentToolModal(BuildContext context, Widget page) {
  final size = MediaQuery.sizeOf(context);
  final mobile = size.width <= StudentDensityTokens.mobileBreakpoint;
  return showDialog<void>(
    context: context,
    barrierColor: Colors.black.withValues(alpha: .42),
    builder: (_) => Dialog(
      insetPadding: mobile
          ? EdgeInsets.zero
          : const EdgeInsets.symmetric(horizontal: 40, vertical: 36),
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(
        borderRadius: const BorderRadius.all(Radius.circular(16)),
      ),
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxWidth: mobile ? size.width : 940,
          maxHeight: mobile ? size.height : 900,
        ),
        child: page,
      ),
    ),
  );
}

class StudentLearningToolsPage extends StatelessWidget {
  const StudentLearningToolsPage({super.key});

  /// 필요한 변수는 현재 Navigator와 학생 홈 명명 라우트다.
  /// 작동 원리: 도구 화면까지 쌓인 경로를 제거하고 인증된 학생 홈을 새 루트로 열어 뒤로가기와 인증 분기를 안정화한다.
  void _goHome(BuildContext context) {
    Navigator.of(
      context,
    ).pushNamedAndRemoveUntil('/student/dashboard', (route) => false);
  }

  /// 필요한 변수는 현재 Navigator와 도구 화면이다.
  /// 작동 원리는 원래 페이지 기능을 유지하면서 모바일은 거의 전체 높이, PC는 940px 폭 모달로 연다.
  Future<void> _openTool(BuildContext context, Widget page) {
    return showStudentToolModal(context, page);
  }

  /// 필요한 변수는 화면 폭과 세 도구의 모달 콜백이다.
  /// 설명이 길어져도 각 도구에 필요한 높이를 확보한다.
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: StudentDensityTokens.background,
      drawer: const AppDrawer(),
      body: SafeArea(
        child: Column(
          children: [
            Builder(
              builder: (context) => Ios26TopBar(
                brandColor: Colors.black,
                showLevelIndicator: false,
                onMenu: () => toggleAppDrawer(context),
                onTitleTap: () => Navigator.of(context).pushNamedAndRemoveUntil(
                  '/student/dashboard',
                  (route) => false,
                ),
                items: studentTopNavItems(
                  context,
                  active: StudentTopDestination.learning,
                ),
              ),
            ),
            Expanded(
              child: SingleChildScrollView(
                physics: const BouncingScrollPhysics(),
                child: StudentDensityPage(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const StudentDensityPageHeader(
                        eyebrow: '',
                        title: '학습 도구',
                      ),
                      const SizedBox(height: 18),
                      LayoutBuilder(
                        builder: (context, constraints) {
                          final width = constraints.maxWidth;
                          final wide = width >= 920;
                          final cards = [
                            _ToolLaunchCard(
                              key: const ValueKey('learning-tools-notepad'),
                              icon: Icons.edit_outlined,
                              title: '빠른 노트',
                              subtitle: '풀이를 손으로 써 보세요',
                              onTap: () =>
                                  _openTool(context, const NotepadPage()),
                            ),
                            _ToolLaunchCard(
                              key: const ValueKey('learning-tools-timer'),
                              icon: Icons.schedule_outlined,
                              title: '집중 타이머',
                              subtitle: '문제마다 걸린 시간 재기',
                              onTap: () =>
                                  _openTool(context, const TimerPage()),
                            ),
                            _ToolLaunchCard(
                              key: const ValueKey('learning-tools-focus'),
                              icon: Icons.radio_button_checked,
                              title: '집중 모드',
                              subtitle: '30분부터 집중 시간 정하기',
                              onTap: () =>
                                  _openTool(context, const FocusModePage()),
                            ),
                          ];
                          return Wrap(
                            spacing: 12,
                            runSpacing: 12,
                            children: [
                              for (final card in cards)
                                SizedBox(
                                  width: wide ? (width - 24) / 3 : width,
                                  child: card,
                                ),
                            ],
                          );
                        },
                      ),
                      const SizedBox(height: 12),
                      if (tutorEnabled)
                        _TutorShortcut(
                          onTap: () => Navigator.of(context).push(
                            MaterialPageRoute(
                              builder: (_) =>
                                  const ServerChatPage(standalone: true),
                            ),
                          ),
                        ),
                      const SizedBox(height: 14),
                      Align(
                        alignment: Alignment.centerLeft,
                        child: TextButton.icon(
                          icon: const Icon(Icons.arrow_back_rounded, size: 18),
                          onPressed: () => _goHome(context),
                          label: const Text('홈으로 돌아가기'),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ToolLaunchCard extends StatelessWidget {
  const _ToolLaunchCard({
    super.key,
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  /// 필요한 변수는 도구 아이콘·문구·모달 콜백이다.
  /// 작동 원리는 아이콘과 설명을 같은 터치 영역으로 만든다.
  @override
  Widget build(BuildContext context) => StudentDensitySurface(
    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 22),
    onTap: onTap,
    child: Row(
      children: [
        Container(
          width: 48,
          height: 48,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: const Color(0xffedf2ff),
            borderRadius: BorderRadius.circular(10),
          ),
          child: Icon(icon, color: const Color(0xff1f50ed)),
        ),
        const SizedBox(width: 16),
        Expanded(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: const TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w900,
                ),
              ),
              const SizedBox(height: 5),
              Text(
                subtitle,
                style: const TextStyle(
                  fontSize: 14,
                  color: StudentDensityTokens.muted,
                ),
              ),
            ],
          ),
        ),
        const Icon(Icons.chevron_right, color: StudentDensityTokens.muted),
      ],
    ),
  );
}

class _TutorShortcut extends StatelessWidget {
  const _TutorShortcut({required this.onTap});

  final VoidCallback onTap;

  /// 필요한 변수는 기존 AI 튜터 전용 페이지의 진입 콜백이다.
  /// 작동 원리는 도구 허브를 복구해도 기존 /tools 대화 기능을 별도 카드로 보존하는 것이다.
  @override
  Widget build(BuildContext context) => StudentDensitySurface(
    padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
    color: StudentDensityTokens.surfaceMuted,
    onTap: onTap,
    child: Row(
      children: [
        const Icon(Icons.auto_awesome_outlined, size: 22),
        const SizedBox(width: 11),
        const Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('AI 학습 튜터', style: TextStyle(fontWeight: FontWeight.w900)),
              SizedBox(height: 3),
              Text(
                '막힌 개념이나 풀이 힌트를 물어보세요.',
                style: TextStyle(
                  fontSize: 14,
                  color: StudentDensityTokens.muted,
                ),
              ),
            ],
          ),
        ),
        TextButton(
          key: const ValueKey('learning-tools-tutor'),
          onPressed: onTap,
          child: const Text('열기'),
        ),
      ],
    ),
  );
}
