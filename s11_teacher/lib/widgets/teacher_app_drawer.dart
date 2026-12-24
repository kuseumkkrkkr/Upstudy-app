import '../pages/exam_paper_editor_page.dart';
import 'package:s11_teacher/shared/config/ai_features.dart';
import 'package:flutter/material.dart';
import 'package:s11_teacher/pages/course_list_page.dart';
import 'package:s11_teacher/pages/group_study/group_study.dart';
import 'package:s11_teacher/pages/problem_editor_page.dart';
import 'package:s11_teacher/pages/teacher_social_page.dart';
import 'package:s11_teacher/pages/teacher_store_page.dart';
import 'package:s11_teacher/services/api_client.dart';
import 'package:s11_teacher/shared/theme/app_colors.dart';
import 'package:s11_teacher/widgets/design_tokens.dart';
import 'package:s11_teacher/shared/ui/ios26/ios26_chrome.dart';

class TeacherAppDrawer extends StatelessWidget {
  const TeacherAppDrawer({
    super.key,
    this.currentRoute,
    this.onOpenProfile,
    this.onOpenSettings,
    this.onConfirmLogout,
  });

  final String? currentRoute;
  final VoidCallback? onOpenProfile;
  final VoidCallback? onOpenSettings;
  final Future<void> Function()? onConfirmLogout;

  /// 필요 변수: 현재 라우트와 선택적 프로필/설정/로그아웃 콜백.
  /// 작동 원리: 상단 프로필은 고정하고, 메뉴 목록은 남은 높이에서 스크롤해
  /// 작은 화면이나 메뉴 항목 증가 시에도 Drawer 하단 오버플로우를 방지한다.
  @override
  Widget build(BuildContext context) {
    return Drawer(
      backgroundColor: Colors.white,
      child: SafeArea(
        child: FutureBuilder<UserProfile>(
          future: ApiClient.instance.getMyProfile(),
          builder: (context, snapshot) {
            final profile = snapshot.data;
            final isLoading =
                snapshot.connectionState == ConnectionState.waiting;
            return Column(
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(20, 20, 20, 12),
                  child: Ios26FrostedCard(
                    radius: 28,
                    padding: const EdgeInsets.all(12),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Container(
                          width: 48,
                          height: 48,
                          decoration: BoxDecoration(
                            color: AppColors.surfaceMuted,
                            borderRadius: const BorderRadius.all(
                              Radius.circular(10),
                            ),
                          ),
                          child: const Icon(
                            Icons.person_rounded,
                            color: kCourseGreen,
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                '교사용 메뉴',
                                style: TextStyle(
                                  fontSize: 18,
                                  fontWeight: FontWeight.w800,
                                  color: kCourseGreen,
                                ),
                              ),
                              const SizedBox(height: 6),
                              Text(
                                isLoading
                                    ? '프로필을 불러오는 중입니다.'
                                    : profile == null
                                    ? '프로필을 불러오지 못했습니다.'
                                    : '${profile.username} · ${profile.name}',
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  fontSize: 13,
                                  color: const Color(0xff586475),
                                  height: 1.35,
                                ),
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          tooltip: "메뉴 닫기",
                          icon: const Icon(Icons.close_rounded),
                          onPressed: () => Navigator.pop(context),
                        ),
                      ],
                    ),
                  ),
                ),
                Expanded(
                  child: Scrollbar(
                    child: ListView(
                      padding: const EdgeInsets.fromLTRB(20, 4, 20, 20),
                      children: [
                        _TeacherDrawerNavAction(
                          icon: Icons.dashboard_customize_outlined,
                          title: '내 수업',
                          subtitle: '수업 준비와 과제 제출 현황',
                          selected: currentRoute == '/dashboard',
                          onTap: () {
                            Navigator.pop(context);
                            if (currentRoute == '/dashboard') return;
                            Navigator.of(context).pushNamed('/dashboard');
                          },
                        ),
                        const SizedBox(height: 4),
                        if (const bool.fromEnvironment('AIFLOW_D1_CLASSROOM') &&
                            currentRoute != '/exam-editor')
                          _TeacherDrawerNavAction(
                            icon: Icons.auto_awesome_outlined,
                            title: '문제 생성',
                            subtitle: modalTextEnabled
                                ? '유형별 생성 · AI 출제'
                                : '단원별 새 문항 만들기',
                            selected: false,
                            onTap: () {
                              final nav = Navigator.of(context);
                              nav.pop();
                              nav.push(
                                MaterialPageRoute(
                                  builder: (_) => const ExamPaperEditorPage(
                                    openGenerator: true,
                                  ),
                                ),
                              );
                            },
                          ),
                        for (final (route, icon, label, hint) in const [
                          (
                            '/exam-editor',
                            Icons.edit_note_outlined,
                            '시험지 편집',
                            '문항 선택과 시험지 저장',
                          ),
                          (
                            '/teacher-documents',
                            Icons.folder_open_outlined,
                            '문서함',
                            '보유 교재 검색과 상세 정보',
                          ),
                          (
                            '/course-builder',
                            Icons.add_task_outlined,
                            '코스 설계',
                            '교재 연결과 이수 조건 설정',
                          ),
                          (
                            '/teacher-operations',
                            Icons.calendar_today_outlined,
                            '운영 관리',
                            '일정과 회계 기록',
                          ),
                        ]) ...[
                          _TeacherDrawerNavAction(
                            icon: icon,
                            title: label,
                            subtitle: hint,
                            selected: currentRoute == route,
                            onTap: () {
                              final navigator = Navigator.of(context);
                              navigator.pop();
                              if (currentRoute != route) {
                                navigator.pushNamed(route);
                              }
                            },
                          ),
                          const SizedBox(height: 4),
                        ],
                        _TeacherDrawerNavAction(
                          icon: Icons.groups_rounded,
                          title: '그룹스터디',
                          subtitle: '그룹 만들기와 학생 관리',
                          selected: currentRoute == GroupListPage.routeName,
                          onTap: () {
                            Navigator.pop(context);
                            if (currentRoute == GroupListPage.routeName) return;
                            Navigator.of(
                              context,
                            ).pushNamed(GroupListPage.routeName);
                          },
                        ),
                        const SizedBox(height: 4),
                        _TeacherDrawerNavAction(
                          icon: Icons.menu_book_outlined,
                          title: '코스 관리',
                          subtitle: '교재와 코스 구성 확인',
                          selected: currentRoute == CourseListPage.routeName,
                          onTap: () {
                            Navigator.pop(context);
                            if (currentRoute == CourseListPage.routeName) {
                              return;
                            }
                            Navigator.of(
                              context,
                            ).pushNamed(CourseListPage.routeName);
                          },
                        ),
                        const SizedBox(height: 4),
                        _TeacherDrawerNavAction(
                          icon: Icons.forum_outlined,
                          title: '친구/채팅',
                          subtitle: '교사용 친구 목록과 1:1 채팅으로 이동합니다.',
                          selected: currentRoute == TeacherSocialPage.routeName,
                          onTap: () {
                            Navigator.pop(context);
                            if (currentRoute == TeacherSocialPage.routeName) {
                              return;
                            }
                            Navigator.of(
                              context,
                            ).pushNamed(TeacherSocialPage.routeName);
                          },
                        ),
                        const SizedBox(height: 4),
                        _TeacherDrawerNavAction(
                          icon: Icons.edit_note_rounded,
                          title: aiflowAiEnabled ? '문항 제작' : '보유 문항',
                          subtitle: aiflowAiEnabled
                              ? '문항 초안과 변형 화면으로 이동합니다.'
                              : '보유한 문항과 자료를 검색합니다.',
                          selected: currentRoute == '/problem-editor',
                          onTap: () {
                            Navigator.pop(context);
                            Navigator.of(context).push(
                              MaterialPageRoute(
                                builder: (_) => const ProblemEditorPage(),
                              ),
                            );
                          },
                        ),
                        const SizedBox(height: 4),
                        _TeacherDrawerNavAction(
                          icon: Icons.storefront_rounded,
                          title: '스토어',
                          subtitle: '문제, 교재, 시험지 DB와 포인트를 관리합니다.',
                          selected: currentRoute == TeacherStorePage.routeName,
                          onTap: () {
                            Navigator.pop(context);
                            if (currentRoute == TeacherStorePage.routeName) {
                              return;
                            }
                            Navigator.of(
                              context,
                            ).pushNamed(TeacherStorePage.routeName);
                          },
                        ),
                        const SizedBox(height: 4),
                        if (onOpenProfile != null) ...[
                          _TeacherDrawerNavAction(
                            icon: Icons.person_outline,
                            title: '프로필',
                            subtitle: '회원 정보와 계정 상태를 수정합니다.',
                            onTap: () {
                              Navigator.pop(context);
                              onOpenProfile?.call();
                            },
                          ),
                          const SizedBox(height: 4),
                        ],
                        if (onOpenSettings != null) ...[
                          _TeacherDrawerNavAction(
                            icon: Icons.settings_outlined,
                            title: '설정',
                            subtitle: '앱 환경과 계정 옵션을 조정합니다.',
                            onTap: () {
                              Navigator.pop(context);
                              onOpenSettings?.call();
                            },
                          ),
                          const SizedBox(height: 4),
                        ],
                        _TeacherDrawerNavAction(
                          icon: Icons.logout_rounded,
                          title: '로그아웃',
                          subtitle: '현재 계정에서 안전하게 로그아웃합니다.',
                          onTap: () async {
                            final navigator = Navigator.of(context);
                            navigator.pop();
                            if (onConfirmLogout != null) {
                              await onConfirmLogout!.call();
                              return;
                            }
                            await ApiClient.instance.clearToken();
                            if (!navigator.mounted) return;
                            navigator.pushNamedAndRemoveUntil(
                              '/login',
                              (route) => false,
                            );
                          },
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

class _TeacherDrawerNavAction extends StatelessWidget {
  const _TeacherDrawerNavAction({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
    this.selected = false,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;
  final bool selected;

  /// 필요 변수: 메뉴 아이콘, 제목, 설명, 선택 상태와 탭 콜백.
  /// 작동 원리: 선택 상태에 맞춰 색상과 테두리를 정하고 하나의 탐색 카드를 그린다.
  @override
  Widget build(BuildContext context) {
    final bgColor = selected ? AppColors.surfaceMuted : Colors.white;
    final borderColor = selected ? AppColors.border : Colors.transparent;
    return Material(
      color: bgColor,
      borderRadius: const BorderRadius.all(Radius.circular(10)),
      child: InkWell(
        borderRadius: const BorderRadius.all(Radius.circular(10)),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            borderRadius: const BorderRadius.all(Radius.circular(10)),
            border: Border.all(color: borderColor),
          ),
          child: Row(
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: AppColors.surfaceMuted,
                  borderRadius: const BorderRadius.all(Radius.circular(10)),
                ),
                child: Icon(icon, color: AppColors.primary),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w800,
                        color: kCourseGreen,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      subtitle,
                      style: TextStyle(
                        fontSize: 13,
                        color: const Color(0xff586475),
                        height: 1.35,
                      ),
                    ),
                  ],
                ),
              ),
              const Icon(Icons.chevron_right_rounded, color: kCourseGreen),
            ],
          ),
        ),
      ),
    );
  }
}
