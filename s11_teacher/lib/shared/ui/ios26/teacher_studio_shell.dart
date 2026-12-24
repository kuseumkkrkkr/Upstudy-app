import 'package:s11_teacher/shared/config/ai_features.dart';

import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';
import 'ios26_chrome.dart';

/// 필요 변수: 액션명, 아이콘, 기존 기능 콜백, 강조 여부.
/// 작동 원리: 스튜디오의 핵심 기능을 화면 크기와 무관하게 같은 콜백으로 노출한다.
class TeacherStudioAction {
  const TeacherStudioAction({
    required this.label,
    required this.icon,
    required this.onTap,
    this.primary = false,
  });

  final String label;
  final IconData icon;
  final VoidCallback? onTap;
  final bool primary;
}

/// 필요 변수: 현재 DefaultTabController와 표시할 탭 이름.
/// 작동 원리: 각 탭에 동일한 가로 폭을 강제하고 기존 TabController로 화면 전환과 스와이프 상태를 동기화한다.
class TeacherStudioTabStrip extends StatelessWidget {
  const TeacherStudioTabStrip({super.key, required this.labels});

  final List<String> labels;

  @override
  Widget build(BuildContext context) {
    final controller = DefaultTabController.of(context);
    return AnimatedBuilder(
      animation: controller,
      builder: (context, _) => SizedBox(
        height: 48,
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            for (var index = 0; index < labels.length; index++)
              Expanded(
                child: InkWell(
                  onTap: () => controller.animateTo(index),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      Expanded(
                        child: Center(
                          child: Text(
                            labels[index],
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 13,
                              fontWeight: controller.index == index
                                  ? FontWeight.w800
                                  : FontWeight.w500,
                              color: controller.index == index
                                  ? AppColors.primary
                                  : const Color(0xff586475),
                            ),
                          ),
                        ),
                      ),
                      AnimatedContainer(
                        duration: const Duration(milliseconds: 180),
                        width: controller.index == index ? 28 : 0,
                        height: 3,
                        decoration: BoxDecoration(
                          color: AppColors.primary,
                          borderRadius: BorderRadius.circular(4),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// 필요 변수: 현재 경로, 화면 제목·설명, 기존 Drawer와 실제 작업 화면.
/// 작동 원리: PC에서는 고정 사이드바, 모바일에서는 하단 탐색을 사용하고
/// 실제 제작 기능은 전달받은 [child]와 [actions]의 기존 콜백을 그대로 실행한다.
class TeacherStudioShell extends StatelessWidget {
  const TeacherStudioShell({
    super.key,
    required this.currentRoute,
    required this.eyebrow,
    required this.title,
    required this.description,
    required this.child,
    this.endDrawer,
    this.actions = const <TeacherStudioAction>[],
    this.topItems = const <Ios26NavItem>[],
    this.trailingIcons = const <Ios26ActionIcon>[],
    this.onBack,
  });

  final String currentRoute;
  final String eyebrow;
  final String title;
  final String description;
  final Widget child;
  final Widget? endDrawer;
  final List<TeacherStudioAction> actions;
  final List<Ios26NavItem> topItems;
  final List<Ios26ActionIcon> trailingIcons;
  final VoidCallback? onBack;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      endDrawer: endDrawer,
      backgroundColor: AppColors.background,
      body: Builder(
        builder: (scaffoldContext) => SafeArea(
          child: LayoutBuilder(
            builder: (context, constraints) {
              final desktop = constraints.maxWidth >= 1080;
              final mobile = constraints.maxWidth < 720;
              final workspace = _buildWorkspace(
                context,
                scaffoldContext,
                desktop: desktop,
                mobile: mobile,
              );

              if (!desktop) return workspace;
              return _CollapsibleDesktopFrame(
                currentRoute: currentRoute,
                workspace: workspace,
              );
            },
          ),
        ),
      ),
    );
  }

  /// 필요 변수: Scaffold 문맥과 PC·모바일 판정값.
  /// 작동 원리: 공통 상단 바와 소개 영역 아래에 원본 작업 위젯을 배치한다.
  Widget _buildWorkspace(
    BuildContext context,
    BuildContext scaffoldContext, {
    required bool desktop,
    required bool mobile,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (MediaQuery.viewInsetsOf(context).bottom == 0)
          Ios26TopBar(
            brandColor: AppColors.primary,
            title: desktop ? '교사 작업실' : 'AIFlow 교사',
            onBack: onBack,
            onMenu: endDrawer == null
                ? null
                : () => Scaffold.of(scaffoldContext).openEndDrawer(),
            items: topItems,
            trailingIcons: trailingIcons,
          ),
        if (MediaQuery.viewInsetsOf(context).bottom == 0)
          _StudioHero(
            eyebrow: eyebrow,
            title: title,
            description: description,
            actions: actions,
            mobile: mobile,
          ),
        // Keep the focused editor mounted when the keyboard hides both bars.
        Expanded(key: const ValueKey('teacher-workspace'), child: child),
        if (!desktop &&
            MediaQuery.viewInsetsOf(context).bottom == 0 &&
            MediaQuery.sizeOf(context).height > 480)
          _StudioBottomNavigation(
            currentRoute: currentRoute,
            onMenu: () => Scaffold.of(scaffoldContext).openEndDrawer(),
          ),
      ],
    );
  }
}

/// 필요 변수: 현재 경로와 실제 페이지 작업공간.
/// 작동 원리: 데스크톱 사이드바의 열림 상태만 로컬로 관리해 넓은 작업 화면이 필요할 때 즉시 접는다.
class _CollapsibleDesktopFrame extends StatefulWidget {
  const _CollapsibleDesktopFrame({
    required this.currentRoute,
    required this.workspace,
  });

  final String currentRoute;
  final Widget workspace;

  @override
  State<_CollapsibleDesktopFrame> createState() =>
      _CollapsibleDesktopFrameState();
}

class _CollapsibleDesktopFrameState extends State<_CollapsibleDesktopFrame> {
  bool _expanded = true;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SizedBox(
          width: _expanded ? 224 : 82,
          child: _StudioSidebar(
            currentRoute: widget.currentRoute,
            expanded: _expanded,
            onToggle: () => setState(() => _expanded = !_expanded),
          ),
        ),
        Expanded(child: widget.workspace),
      ],
    );
  }
}

class _StudioHero extends StatelessWidget {
  const _StudioHero({
    required this.eyebrow,
    required this.title,
    required this.description,
    required this.actions,
    required this.mobile,
  });

  final String eyebrow;
  final String title;
  final String description;
  final List<TeacherStudioAction> actions;
  final bool mobile;

  /// 필요 변수: 소개 문구, 핵심 액션, 모바일 여부.
  /// 작동 원리: 설명은 짧게 유지하고 기존 기능 콜백을 큰 핵심 버튼으로 승격한다.
  @override
  Widget build(BuildContext context) {
    final low = MediaQuery.sizeOf(context).height < 480;
    final copy = Row(
      children: [
        Expanded(
          child: Semantics(
            header: true,
            child: Text(
              title,
              maxLines: low ? 1 : 2,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: low
                    ? 17
                    : mobile
                    ? 22
                    : 25,
                fontWeight: FontWeight.w800,
                letterSpacing: -.7,
                color: AppColors.ink,
              ),
            ),
          ),
        ),
        Tooltip(
          message: description,
          triggerMode: TooltipTriggerMode.tap,
          child: const Padding(
            padding: EdgeInsets.all(12),
            child: Icon(Icons.info_outline, size: 19),
          ),
        ),
      ],
    );
    // Keep the main task visible on phones even when optional tools are enabled.
    final ordered = [
      ...actions.where((action) => action.primary),
      ...actions.where((action) => !action.primary),
    ];
    final actionBar = LayoutBuilder(
      builder: (context, space) {
        final count =
            (space.maxWidth / (150 * MediaQuery.textScalerOf(context).scale(1)))
                .floor()
                .clamp(1, 4);
        final visible = ordered.length <= count
            ? ordered.length
            : ((space.maxWidth - 52) /
                      (150 * MediaQuery.textScalerOf(context).scale(1)))
                  .floor()
                  .clamp(1, count);
        return Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            for (final action in ordered.take(visible))
              Flexible(
                child: Padding(
                  padding: const EdgeInsets.only(right: 6),
                  child: _StudioActionButton(action: action),
                ),
              ),
            if (ordered.length > visible)
              PopupMenuButton<int>(
                tooltip: '작업 더보기',
                onSelected: (i) => ordered[i].onTap?.call(),
                itemBuilder: (_) => [
                  for (int i = visible; i < ordered.length; i++)
                    PopupMenuItem(
                      value: i,
                      enabled: ordered[i].onTap != null,
                      child: Row(
                        children: [
                          Icon(ordered[i].icon, size: 20),
                          const SizedBox(width: 12),
                          Flexible(child: Text(ordered[i].label)),
                        ],
                      ),
                    ),
                ],
                icon: const Icon(Icons.more_horiz_rounded),
              ),
          ],
        );
      },
    );

    return Padding(
      padding: EdgeInsets.fromLTRB(
        mobile ? 16 : 24,
        low
            ? 0
            : mobile
            ? 4
            : 14,
        mobile ? 16 : 24,
        low
            ? 4
            : mobile
            ? 10
            : 18,
      ),
      child: mobile && !low
          ? Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                copy,
                if (actions.isNotEmpty) ...[
                  const SizedBox(height: 4),
                  actionBar,
                ],
              ],
            )
          : Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Expanded(child: copy),
                const SizedBox(width: 24),
                Flexible(child: actionBar),
              ],
            ),
    );
  }
}

class _StudioActionButton extends StatelessWidget {
  const _StudioActionButton({required this.action});

  final TeacherStudioAction action;

  /// 필요 변수: 기존 액션 정의.
  /// 작동 원리: 강조 여부만 시각적으로 구분하며 탭 시 원본 콜백을 호출한다.
  @override
  Widget build(BuildContext context) {
    final icon = Icon(action.icon, size: 18);
    final text = Tooltip(
      message: action.label,
      child: Text(
        action.label,
        overflow: TextOverflow.ellipsis,
        maxLines: 2,
        textAlign: TextAlign.center,
      ),
    );
    return action.primary
        ? FilledButton.icon(onPressed: action.onTap, icon: icon, label: text)
        : OutlinedButton.icon(onPressed: action.onTap, icon: icon, label: text);
  }
}

class _StudioSidebar extends StatelessWidget {
  const _StudioSidebar({
    required this.currentRoute,
    required this.expanded,
    required this.onToggle,
  });

  final String currentRoute;
  final bool expanded;
  final VoidCallback onToggle;

  static const _items = <(String, IconData, String)>[
    ('/dashboard', Icons.home_rounded, '교사용 홈'),
    (
      '/problem-editor',
      Icons.diamond_outlined,
      aiflowAiEnabled ? '문항 제작' : '보유 문항',
    ),
    ('/exam-editor', Icons.view_column_outlined, '시험지 편집'),
    ('/course-builder', Icons.add_task_rounded, '코스 설계'),
    ('/course-list', Icons.grid_view_rounded, '코스 관리'),
    ('/teacher-documents', Icons.folder_outlined, '문서함'),
    ('/groups', Icons.groups_2_outlined, '그룹 관리'),
    ('/teacher-operations', Icons.calendar_month_outlined, '운영 관리'),
    ('/teacher-social', Icons.forum_outlined, '친구·채팅'),
    ('/teacher-store', Icons.storefront_outlined, '스토어'),
  ];

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: const BoxDecoration(
      color: Colors.white,
      border: Border(right: BorderSide(color: AppColors.border)),
    ),
    child: ListView(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 16),
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            if (expanded)
              const Expanded(
                child: Row(
                  children: [
                    SizedBox(width: 8),
                    Icon(Icons.functions_rounded, color: AppColors.primary),
                    SizedBox(width: 6),
                    Flexible(
                      child: Text(
                        'AIFlow',
                        style: TextStyle(
                          fontSize: 20,
                          fontWeight: FontWeight.w800,
                          color: AppColors.ink,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            IconButton(
              onPressed: onToggle,
              tooltip: expanded ? '메뉴 접기' : '메뉴 펼치기',
              icon: Icon(
                expanded
                    ? Icons.keyboard_double_arrow_left_rounded
                    : Icons.keyboard_double_arrow_right_rounded,
              ),
            ),
          ],
        ),
        const Divider(height: 28),
        for (final (route, icon, label) in _items)
          Padding(
            padding: const EdgeInsets.only(bottom: 5),
            child: Tooltip(
              message: label,
              child: Material(
                color: currentRoute == route
                    ? AppColors.surfaceMuted
                    : Colors.white,
                borderRadius: BorderRadius.circular(10),
                clipBehavior: Clip.antiAlias,
                child: InkWell(
                  onTap: currentRoute == route
                      ? null
                      : () => Navigator.of(context).pushNamed(route),
                  child: Semantics(
                    selected: currentRoute == route,
                    button: true,
                    child: Padding(
                      padding: const EdgeInsets.symmetric(
                        vertical: 14,
                        horizontal: 12,
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(
                            icon,
                            size: 21,
                            color: currentRoute == route
                                ? AppColors.primary
                                : AppColors.ink,
                          ),
                          if (expanded) ...[
                            const SizedBox(width: 12),
                            Expanded(
                              child: Text(
                                label,
                                style: TextStyle(
                                  fontWeight: currentRoute == route
                                      ? FontWeight.w800
                                      : FontWeight.w500,
                                  color: currentRoute == route
                                      ? AppColors.primary
                                      : AppColors.ink,
                                ),
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
      ],
    ),
  );
}

class _StudioBottomNavigation extends StatelessWidget {
  const _StudioBottomNavigation({
    required this.currentRoute,
    required this.onMenu,
  });
  final String currentRoute;
  final VoidCallback onMenu;
  static const destinations = [
    ('/dashboard', Icons.home_outlined, '홈'),
    ('/exam-editor', Icons.edit_note_outlined, '시험지'),
    ('/teacher-documents', Icons.folder_outlined, '문서함'),
    ('/groups', Icons.groups_outlined, '그룹'),
    ('', Icons.menu_rounded, '전체'),
  ];
  @override
  Widget build(BuildContext context) {
    final index = destinations.indexWhere((d) => d.$1 == currentRoute);
    return NavigationBar(
      height: 64,
      elevation: 0,
      selectedIndex: index == -1 ? destinations.length - 1 : index,
      destinations: [
        for (final item in destinations)
          NavigationDestination(icon: Icon(item.$2), label: item.$3),
      ],
      onDestinationSelected: (i) {
        if (destinations[i].$1.isEmpty) {
          onMenu();
          return;
        }
        if (i != index) Navigator.of(context).pushNamed(destinations[i].$1);
      },
    );
  }
}
