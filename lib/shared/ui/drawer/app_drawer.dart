import 'package:s11/shared/services/math_lab.dart' show showMathLab;
import 'package:s11/sessions/student_dashboard/session/assigned_work.dart';
import 'package:s11/sessions/student_dashboard/ui/modals/owned_marketplace_modal.dart';
import 'package:s11/sessions/textbook/ui/pages/book_page.dart';
import 'package:s11/shared/config/ai_features.dart';
import 'package:flutter/material.dart';
import 'package:s11/shared/theme/app_colors.dart';

import 'package:s11/sessions/learning_tools/ui/pages/notepad_page.dart';
import 'package:s11/sessions/learning_tools/ui/pages/timer_page.dart';
import 'package:s11/sessions/student_dashboard/ui/modals/rating_detail_modal.dart';
import 'package:s11/sessions/student_dashboard/ui/modals/study_mode_modal.dart';
import 'package:s11/shared/services/auth/auth_storage.dart';
import 'package:s11/shared/services/api/api_client.dart';
import 'package:s11/shared/ui/ios26/ios26_chrome.dart';

class AppDrawer extends StatefulWidget {
  const AppDrawer({super.key, this.onHome});
  // On the study screen the index is an ordinary tab, not a drawer route.
  final VoidCallback? onHome;

  @override
  State<AppDrawer> createState() => _AppDrawerState();
}

/// 필요한 변수는 현재 학생 라우트와 하단 목적지 목록이다.
/// 작동 원리는 모바일에서 넓은 측면 드로어 대신 자주 쓰는 홈·코스·마켓을 고정하고,
/// 나머지 메뉴만 바텀시트로 축약해 화면 전환 중에도 탐색 동선을 유지하는 것이다.
class MobileStudentBottomAppBar extends StatelessWidget {
  const MobileStudentBottomAppBar({super.key, this.activeRoute});

  final String? activeRoute;

  static const _primaryItems = <_DrawerDestination>[
    _DrawerDestination(
      icon: Icons.home_outlined,
      label: '홈',
      route: '/student/dashboard',
      activeRoutes: ['/student/dashboard', '/app'],
    ),
    _DrawerDestination(
      icon: Icons.route_outlined,
      label: '코스',
      route: '/courses',
      activeRoutes: ['/courses', '/course_runtime'],
    ),
    _DrawerDestination(
      icon: Icons.storefront_outlined,
      label: '마켓',
      route: '/marketplace',
      activeRoutes: ['/marketplace'],
    ),
  ];

  /// 필요한 변수는 현재 Navigator와 드로어 전체 메뉴다.
  /// 작동 원리는 레퍼런스와 같은 320px 사각 시트를 하단 탭 위에 올리고,
  /// 학습·도구·내 메뉴를 같은 그리드에서 전환하게 하는 것이다.
  static Future<void> openMore(BuildContext context) {
    return showGeneralDialog<void>(
      context: context,
      barrierDismissible: false,
      barrierColor: Colors.transparent,
      barrierLabel: '더보기 닫기',
      transitionDuration: const Duration(milliseconds: 180),
      pageBuilder: (sheetContext, animation, secondaryAnimation) =>
          _MobileMoreOverlay(
            onClose: () => Navigator.of(sheetContext).pop(),
            onEntrySelected: (entry) =>
                _handleMobileMoreEntry(context, sheetContext, entry),
          ),
      transitionBuilder: (context, animation, secondaryAnimation, child) {
        final curved = CurvedAnimation(
          parent: animation,
          curve: Curves.easeOutCubic,
        );
        return SlideTransition(
          position: Tween<Offset>(
            begin: const Offset(0, 1),
            end: Offset.zero,
          ).animate(curved),
          child: child,
        );
      },
    );
  }

  /// 필요한 변수는 레퍼런스 메뉴 항목과 실제 앱 동작이다.
  /// 작동 원리는 지원되는 화면은 기존 라우트·모달을 재사용하고, 아직 연결되지 않은
  /// 시안 전용 기능은 가짜 화면 대신 사용자에게 연결 상태를 알리는 것이다.
  static Future<void> _handleMobileMoreEntry(
    BuildContext pageContext,
    BuildContext sheetContext,
    _MobileMoreEntry entry,
  ) async {
    Navigator.of(sheetContext).pop();
    switch (entry.action) {
      case _MobileMoreAction.route:
        _goToRoute(pageContext, entry.route!);
      case _MobileMoreAction.graph:
        _goToRoute(pageContext, '/graph');
      case _MobileMoreAction.timer:
        Navigator.of(
          pageContext,
        ).push(MaterialPageRoute(builder: (_) => const TimerPage()));
      case _MobileMoreAction.notepad:
        Navigator.of(
          pageContext,
        ).push(MaterialPageRoute(builder: (_) => const NotepadPage()));
      case _MobileMoreAction.studyMode:
        await showStudyModeModal(context: pageContext);
      case _MobileMoreAction.ratingDetail:
        await showRatingDetailModal(context: pageContext);
      case _MobileMoreAction.search:
        showStudentQuickSearch(pageContext);
      case _MobileMoreAction.notifications:
        showStudentNotifications(pageContext);
      case _MobileMoreAction.unavailable:
        if (!pageContext.mounted) return;
        ScaffoldMessenger.of(pageContext)
          ..clearSnackBars()
          ..showSnackBar(
            SnackBar(content: Text('${entry.label} 기능은 준비 중입니다.')),
          );
      case _MobileMoreAction.logout:
        await ApiClient.instance.clearToken();
        if (!pageContext.mounted) return;
        Navigator.of(
          pageContext,
          rootNavigator: true,
        ).pushNamedAndRemoveUntil('/', (route) => false);
    }
  }

  /// 필요한 변수는 선택한 명명 라우트다.
  /// 작동 원리는 중복 탭에서는 현재 화면을 보존하고 다른 탭은 루트 위에 한 번만 쌓아
  /// 모바일 하단 탭을 반복해도 뒤로가기 스택이 길어지지 않게 하는 것이다.
  static void _goToRoute(BuildContext context, String route) {
    final current = ModalRoute.of(context)?.settings.name;
    if (current == route) return;
    Navigator.of(context).pushNamedAndRemoveUntil(
      route,
      (entry) =>
          entry.settings.name == '/student/dashboard' ||
          entry.settings.name == '/app' ||
          entry.isFirst,
    );
  }

  bool _isActive(_DrawerDestination item, String route) {
    return item.activeRoutes.any(
      (candidate) => route == candidate || route.startsWith('$candidate/'),
    );
  }

  /// 필요한 변수는 현재 라우트와 고정 탭 목록이다.
  /// 작동 원리는 보조 화면에서는 더보기를 선택 상태로 표시하고 주요 화면은 해당 탭만 강조한다.
  @override
  Widget build(BuildContext context) {
    final route = activeRoute ?? ModalRoute.of(context)?.settings.name ?? '';
    final moreActive =
        route.isNotEmpty &&
        !_primaryItems.any((item) => _isActive(item, route));
    return SafeArea(
      top: false,
      child: DecoratedBox(
        decoration: const BoxDecoration(
          color: Colors.white,
          border: Border(top: BorderSide(color: Color(0x1409090B))),
        ),
        child: SizedBox(
          height: 68,
          child: Row(
            children: [
              for (final item in _primaryItems)
                Expanded(
                  child: _MobileBottomDestination(
                    item: item,
                    active: _isActive(item, route),
                    onTap: () => _goToRoute(context, item.route),
                  ),
                ),
              Expanded(
                child: _MobileBottomDestination(
                  item: const _DrawerDestination(
                    icon: Icons.more_horiz_rounded,
                    label: '더보기',
                    route: '',
                  ),
                  active: moreActive,
                  onTap: () => openMore(context),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _MobileBottomDestination extends StatelessWidget {
  const _MobileBottomDestination({
    required this.item,
    required this.active,
    required this.onTap,
  });

  final _DrawerDestination item;
  final bool active;
  final VoidCallback onTap;

  /// 필요한 변수는 탭 아이콘·라벨, 선택 여부와 탭 콜백이다.
  /// 작동 원리는 선택 탭에 짙은 캡슐과 흰색 콘텐츠를 적용해 작은 모바일 영역에서도 대비를 확보한다.
  @override
  Widget build(BuildContext context) {
    final color = active ? Colors.white : const Color(0xFF626269);
    return InkWell(
      onTap: onTap,
      child: Center(
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          curve: Curves.easeOut,
          margin: const EdgeInsets.symmetric(horizontal: 4, vertical: 7),
          padding: const EdgeInsets.symmetric(horizontal: 9),
          decoration: BoxDecoration(
            color: active ? const Color(0xFF101012) : Colors.transparent,
            borderRadius: BorderRadius.circular(12),
          ),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(item.icon, color: color, size: 24),
              const SizedBox(height: 3),
              Text(
                item.label,
                maxLines: 1,
                style: TextStyle(
                  color: color,
                  fontSize: 12,
                  fontWeight: active ? FontWeight.w900 : FontWeight.w700,
                  letterSpacing: -0.2,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// 필요한 변수는 시트의 표시 영역과 탭·선택 콜백이다.
/// 작동 원리는 하단 탭 위에만 시트를 배치해 레퍼런스의 body/nav 경계를 보존하는 것이다.
class _MobileMoreOverlay extends StatelessWidget {
  const _MobileMoreOverlay({
    required this.onClose,
    required this.onEntrySelected,
  });

  final VoidCallback onClose;
  final ValueChanged<_MobileMoreEntry> onEntrySelected;

  @override
  Widget build(BuildContext context) {
    final navHeight = 68 + MediaQuery.paddingOf(context).bottom;
    final available =
        MediaQuery.sizeOf(context).height -
        navHeight -
        MediaQuery.paddingOf(context).top;
    return Stack(
      fit: StackFit.expand,
      children: [
        Positioned.fill(
          bottom: navHeight,
          child: GestureDetector(
            key: const ValueKey('mobile-more-scrim'),
            behavior: HitTestBehavior.opaque,
            onTap: onClose,
            child: const ColoredBox(color: Color(0x66000000)),
          ),
        ),
        Positioned(
          left: 0,
          right: 0,
          bottom: navHeight,
          height: available.clamp(0.0, 320.0).toDouble(),
          child: _MobileMoreSheet(onEntrySelected: onEntrySelected),
        ),
      ],
    );
  }
}

class _MobileMoreSheet extends StatefulWidget {
  const _MobileMoreSheet({required this.onEntrySelected});

  final ValueChanged<_MobileMoreEntry> onEntrySelected;

  @override
  State<_MobileMoreSheet> createState() => _MobileMoreSheetState();
}

class _MobileMoreSheetState extends State<_MobileMoreSheet> {
  _MobileMoreTab _selectedTab = _MobileMoreTab.learning;

  List<_MobileMoreEntry> get _entries => switch (_selectedTab) {
    _MobileMoreTab.learning => _mobileLearningEntries,
    _MobileMoreTab.tools => _mobileToolEntries,
    _MobileMoreTab.myMenu => _mobileMyMenuEntries,
  };

  @override
  Widget build(BuildContext context) {
    return Material(
      key: const ValueKey('mobile-more-sheet'),
      borderRadius: const BorderRadius.vertical(top: Radius.circular(14)),
      clipBehavior: Clip.antiAlias,
      color: Colors.white,
      child: Column(
        children: [
          const SizedBox(
            height: 16,
            child: Center(
              child: SizedBox(
                width: 44,
                height: 4,
                child: ColoredBox(color: Color(0xFF1f50ed)),
              ),
            ),
          ),
          SizedBox(
            height: 56,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14),
              child: Row(
                children: [
                  const Expanded(
                    child: Text(
                      '더보기',
                      style: TextStyle(
                        color: Color(0xFF09090B),
                        fontSize: 22,
                        fontWeight: FontWeight.w900,
                        letterSpacing: -0.7,
                      ),
                    ),
                  ),
                  InkWell(
                    key: const ValueKey('mobile-more-close'),
                    onTap: () => Navigator.of(context).pop(),
                    child: const SizedBox(
                      width: 48,
                      height: 48,
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          border: Border.fromBorderSide(
                            BorderSide(color: Color(0x1A09090B)),
                          ),
                        ),
                        child: Center(
                          child: Icon(
                            Icons.close,
                            color: Color(0xFF09090B),
                            size: 20,
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          SizedBox(
            height: 49,
            child: Row(
              children: [
                for (final tab in _MobileMoreTab.values)
                  Expanded(child: _buildTab(tab)),
              ],
            ),
          ),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.only(top: 13, bottom: 18),
              child: GridView.builder(
                key: const ValueKey('mobile-more-menu-list'),
                padding: const EdgeInsets.symmetric(horizontal: 14),
                physics: const BouncingScrollPhysics(),
                gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount:
                      (MediaQuery.sizeOf(context).width /
                              (181 * MediaQuery.textScalerOf(context).scale(1)))
                          .floor()
                          .clamp(1, 4),
                  crossAxisSpacing: 8,
                  mainAxisSpacing: 8,
                  mainAxisExtent: 56,
                ),
                itemCount: _entries.length,
                itemBuilder: (context, index) {
                  final entry = _entries[index];
                  return _MobileMoreDestination(
                    entry: entry,
                    onTap: () => widget.onEntrySelected(entry),
                  );
                },
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTab(_MobileMoreTab tab) {
    final selected = tab == _selectedTab;
    return InkWell(
      key: ValueKey('mobile-more-tab-${tab.label}'),
      onTap: () => setState(() => _selectedTab = tab),
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: selected ? const Color(0xFFeef2ff) : Colors.white,
          border: Border(
            bottom: BorderSide(
              color: selected ? const Color(0xFF1f50ed) : Colors.transparent,
              width: 2,
            ),
          ),
        ),
        child: Center(
          child: Text(
            tab.label,
            style: TextStyle(
              color: selected
                  ? const Color(0xFF1f50ed)
                  : const Color(0xFF77777F),
              fontSize: 13,
              fontWeight: FontWeight.w800,
            ),
          ),
        ),
      ),
    );
  }
}

class _MobileMoreDestination extends StatelessWidget {
  const _MobileMoreDestination({required this.entry, required this.onTap});

  final _MobileMoreEntry entry;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      key: ValueKey('mobile-more-${entry.keyPart}'),
      onTap: onTap,
      child: Container(
        decoration: BoxDecoration(
          color: AppColors.background,
          borderRadius: BorderRadius.circular(10),
        ),
        padding: const EdgeInsets.symmetric(horizontal: 8),
        child: Row(
          children: [
            SizedBox(
              width: 28,
              child: Icon(entry.icon, color: const Color(0xFF1f50ed), size: 20),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                entry.label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  color: Color(0xFF18181B),
                  fontSize: 13,
                  fontWeight: FontWeight.w800,
                  letterSpacing: -0.2,
                ),
              ),
            ),
            const Icon(Icons.arrow_forward, color: Color(0xFF77777F), size: 17),
          ],
        ),
      ),
    );
  }
}

enum _MobileMoreTab {
  learning('학습'),
  tools('도구'),
  myMenu('내 메뉴');

  const _MobileMoreTab(this.label);

  final String label;
}

enum _MobileMoreAction {
  route,
  graph,
  timer,
  notepad,
  studyMode,
  ratingDetail,
  search,
  notifications,
  unavailable,
  logout,
}

class _MobileMoreEntry {
  const _MobileMoreEntry({
    required this.label,
    required this.icon,
    this.route,
    this.action = _MobileMoreAction.route,
  });

  final String label;
  final IconData icon;
  final String? route;
  final _MobileMoreAction action;

  String get keyPart => route ?? label;
}

const _mobileLearningEntries = <_MobileMoreEntry>[
  _MobileMoreEntry(
    label: '현재 코스',
    icon: Icons.route_outlined,
    route: '/courses',
  ),
  _MobileMoreEntry(
    label: '레벨 테스트',
    icon: Icons.speed_outlined,
    route: '/level_test',
  ),
  _MobileMoreEntry(
    label: '제한 모드',
    icon: Icons.lock_outline,
    action: _MobileMoreAction.studyMode,
  ),
  if (tutorEnabled)
    _MobileMoreEntry(
      label: 'AI 튜터',
      icon: Icons.auto_awesome_outlined,
      route: '/tools',
    ),
  _MobileMoreEntry(
    label: '내신 대비',
    icon: Icons.assignment_outlined,
    action: _MobileMoreAction.unavailable,
  ),
  _MobileMoreEntry(
    label: '학습 지표',
    icon: Icons.insights_outlined,
    action: _MobileMoreAction.ratingDetail,
  ),
];

const _mobileToolEntries = <_MobileMoreEntry>[
  _MobileMoreEntry(
    label: '그래프',
    icon: Icons.account_tree_outlined,
    action: _MobileMoreAction.graph,
  ),
  _MobileMoreEntry(
    label: '노트패드',
    icon: Icons.note_alt_outlined,
    action: _MobileMoreAction.notepad,
  ),
  _MobileMoreEntry(
    label: '타이머',
    icon: Icons.timer_outlined,
    action: _MobileMoreAction.timer,
  ),
];

const _mobileMyMenuEntries = <_MobileMoreEntry>[
  _MobileMoreEntry(
    label: '검색',
    icon: Icons.search_rounded,
    action: _MobileMoreAction.search,
  ),
  _MobileMoreEntry(
    label: '알림',
    icon: Icons.notifications_none_rounded,
    action: _MobileMoreAction.notifications,
  ),
  _MobileMoreEntry(
    label: '자료실',
    icon: Icons.menu_book_outlined,
    route: '/bookbag',
  ),
  _MobileMoreEntry(
    label: '일정',
    icon: Icons.calendar_today_outlined,
    route: '/schedule',
  ),
  _MobileMoreEntry(label: '프로필', icon: Icons.person_outline, route: '/profile'),
  _MobileMoreEntry(
    label: '친구·그룹',
    icon: Icons.chat_bubble_outline,
    route: '/social',
  ),
  _MobileMoreEntry(
    label: 'AIFlow 학원 찾기',
    icon: Icons.school_outlined,
    action: _MobileMoreAction.unavailable,
  ),
  _MobileMoreEntry(
    label: '과외 찾기',
    icon: Icons.person_search_outlined,
    action: _MobileMoreAction.unavailable,
  ),
  _MobileMoreEntry(
    label: '대결장',
    icon: Icons.emoji_events_outlined,
    route: '/arena',
  ),
  _MobileMoreEntry(
    label: '설정',
    icon: Icons.settings_outlined,
    route: '/settings',
  ),
  _MobileMoreEntry(
    label: '튜토리얼',
    icon: Icons.auto_awesome_outlined,
    route: '/landing/about',
  ),
  _MobileMoreEntry(
    label: '로그아웃',
    icon: Icons.logout_outlined,
    action: _MobileMoreAction.logout,
  ),
];

class _AppDrawerState extends State<AppDrawer> {
  final _filter = TextEditingController();
  String _query = '';
  late final _name = AuthStorage.instance.readUsername().catchError(
    (_) => null,
  );

  @override
  void dispose() {
    _filter.dispose();
    super.dispose();
  }

  void _open(String route) {
    FocusScope.of(context).unfocus();
    if (widget.onHome != null && route == '/student/dashboard') {
      widget.onHome!();
      return;
    }
    final active = ModalRoute.of(context)?.settings.name;
    final nav = Navigator.of(context);
    // A drawer may unmount as soon as it closes. Open the library from its page.
    final page = Scaffold.maybeOf(context)?.context ?? context;
    if (widget.onHome == null) nav.pop();
    if (showMathLab) {
      switch (route) {
        case 'library:books':
          showBookLibraryModal(context: page);
          return;
        case 'library:practice':
          showOwnedMarketplaceModal(context: page, kind: 'problem_set');
          return;
        case 'library:work':
          nav.push(MaterialPageRoute(builder: (_) => const AssignedWork()));
          return;
      }
    }
    if (active != route) nav.pushNamed(route);
  }

  static String _normalize(String text) =>
      text.replaceAll(RegExp(r'\s+'), '').toLowerCase();

  void _clear() {
    _filter.clear();
    setState(() => _query = '');
  }

  @override
  Widget build(BuildContext context) {
    final tab = widget.onHome != null;
    final active = tab ? null : ModalRoute.of(context)?.settings.name;
    final groups = [
      for (final group in _navigationGroups)
        _DrawerNavigationGroup(
          label: group.label,
          items: [
            for (final item in group.items)
              if (_normalize(
                '${group.label} ${item.label} ${item.detail}',
              ).contains(_query))
                item,
          ],
        ),
    ].where((g) => g.items.isNotEmpty).toList();
    final count = groups.fold(0, (sum, g) => sum + g.items.length);
    final panel = Material(
      color: Colors.white,
      child: SafeArea(
        top: !tab,
        bottom: !tab,
        child: LayoutBuilder(
          builder: (context, bounds) {
            final inset = bounds.maxWidth >= 900
                ? 32.0
                : bounds.maxWidth >= 560
                ? 24.0
                : 16.0;
            final width = bounds.maxWidth - inset * 2;
            final scale = MediaQuery.textScalerOf(context).scale(17) / 17;
            final horizontal = width >= 600 * scale;
            final parallel = width >= 900 * scale && groups.length > 1;
            final title = Row(
              children: [
                Expanded(
                  child: Semantics(
                    header: true,
                    child: const Text(
                      '전체 메뉴',
                      style: TextStyle(
                        fontSize: 24,
                        fontWeight: FontWeight.w800,
                        letterSpacing: -0.7,
                        color: Color(0xff111318),
                      ),
                    ),
                  ),
                ),
                if (!tab)
                  IconButton(
                    tooltip: '닫기',
                    onPressed: () => Navigator.pop(context),
                    icon: const Icon(Icons.close),
                  ),
              ],
            );
            final border = OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: const BorderSide(color: AppColors.border),
            );
            final search = TextField(
              controller: _filter,
              textInputAction: TextInputAction.search,
              onChanged: (text) => setState(() => _query = _normalize(text)),
              onSubmitted: (_) {
                if (count == 1) _open(groups.single.items.single.route);
              },
              decoration: InputDecoration(
                hintText: '메뉴 찾기',
                isDense: true,
                filled: true,
                fillColor: AppColors.background,
                prefixIcon: const Icon(
                  Icons.search_rounded,
                  color: Color(0xff535f73),
                ),
                contentPadding: const EdgeInsets.symmetric(
                  vertical: 15,
                  horizontal: 12,
                ),
                border: border,
                enabledBorder: border,
                focusedBorder: border.copyWith(
                  borderSide: const BorderSide(
                    color: AppColors.primary,
                    width: 1.5,
                  ),
                ),
                suffixIcon: _filter.text.isEmpty
                    ? null
                    : IconButton(
                        tooltip: '검색 지우기',
                        onPressed: _clear,
                        icon: const Icon(Icons.close),
                      ),
              ),
            );
            return ListView(
              keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
              padding: EdgeInsets.fromLTRB(inset, tab ? 22 : 8, inset, 26),
              children: [
                if (horizontal)
                  Row(
                    children: [
                      Expanded(child: title),
                      Flexible(
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(maxWidth: 430),
                          child: search,
                        ),
                      ),
                    ],
                  )
                else ...[
                  title,
                  const SizedBox(height: 12),
                  search,
                ],
                if (_query.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 16),
                    child: Semantics(
                      liveRegion: true,
                      child: Text(
                        count == 0 ? '일치하는 메뉴가 없어요.' : '검색 결과 $count개',
                        style: const TextStyle(
                          color: Color(0xff4A5568),
                          fontSize: 15,
                        ),
                      ),
                    ),
                  ),
                if (count == 0)
                  Align(
                    alignment: Alignment.centerLeft,
                    child: TextButton.icon(
                      onPressed: _clear,
                      icon: const Icon(Icons.refresh),
                      label: const Text('전체 메뉴 보기'),
                    ),
                  ),
                if (parallel)
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      for (final (index, group) in groups.indexed) ...[
                        if (index > 0) const SizedBox(width: 18),
                        Expanded(child: _section(group, active, stacked: true)),
                      ],
                    ],
                  )
                else
                  for (final group in groups)
                    _section(group, active, stacked: false),
              ],
            );
          },
        ),
      ),
    );
    if (tab) return panel;
    return Drawer(
      width: MediaQuery.sizeOf(context).width.clamp(0.0, 480.0).toDouble(),
      shape: const RoundedRectangleBorder(),
      child: panel,
    );
  }

  Widget _section(
    _DrawerNavigationGroup group,
    String? active, {
    required bool stacked,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(0, 22, 0, 10),
          child: Semantics(
            header: true,
            child: Text(
              group.label,
              style: const TextStyle(
                color: AppColors.primary,
                fontSize: 15,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ),
        LayoutBuilder(
          builder: (context, space) {
            final scale = MediaQuery.textScalerOf(context).scale(17) / 17;
            final columns = stacked
                ? 1
                : space.maxWidth >= 560 * scale
                ? (space.maxWidth / (266 * scale)).floor().clamp(1, 4)
                : ((space.maxWidth + 10) / (176 * scale)).floor().clamp(1, 2);
            final width = (space.maxWidth - (columns - 1) * 10) / columns;
            final roomy = width >= 245 * scale;
            return Wrap(
              spacing: 10,
              runSpacing: 10,
              children: [
                for (final item in group.items)
                  SizedBox(
                    width: width,
                    child: _entry(item, active, roomy: roomy),
                  ),
              ],
            );
          },
        ),
      ],
    );
  }

  Widget _entry(
    _DrawerDestination item,
    String? active, {
    required bool roomy,
  }) {
    final selected =
        active != null &&
        (item.route == active || item.activeRoutes.contains(active));
    final subtitle = Text(
      item.detail,
      style: const TextStyle(
        color: Color(0xff545F72),
        height: 1.35,
        fontSize: 14,
      ),
    );
    return Semantics(
      selected: selected,
      button: true,
      child: Material(
        color: selected ? AppColors.tint : Colors.white,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
          side: BorderSide(
            color: selected ? AppColors.primary : AppColors.border,
          ),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => _open(item.route),
          child: Container(
            constraints: BoxConstraints(minHeight: roomy ? 78 : 56),
            padding: EdgeInsets.symmetric(
              horizontal: roomy ? 14 : 10,
              vertical: roomy ? 12 : 9,
            ),
            child: Row(
              children: [
                Icon(item.icon, size: 22, color: AppColors.primary),
                SizedBox(width: roomy ? 12 : 8),
                Expanded(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        item.label,
                        style: TextStyle(
                          fontSize: 17,
                          fontWeight: FontWeight.w700,
                          letterSpacing: -.45,
                          color: selected
                              ? AppColors.primary
                              : const Color(0xff111318),
                        ),
                      ),
                      if (roomy) ...[
                        const SizedBox(height: 3),
                        if (item.route == '/profile')
                          FutureBuilder<String?>(
                            future: _name,
                            builder: (_, name) =>
                                name.data?.trim().isNotEmpty == true
                                ? Text(
                                    name.data!,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: subtitle.style,
                                  )
                                : subtitle,
                          )
                        else
                          subtitle,
                      ],
                    ],
                  ),
                ),
                if (roomy)
                  Icon(
                    selected
                        ? Icons.check_rounded
                        : Icons.chevron_right_rounded,
                    color: selected
                        ? AppColors.primary
                        : const Color(0xff677387),
                    size: 19,
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _DrawerNavigationGroup {
  const _DrawerNavigationGroup({required this.label, required this.items});

  final String label;
  final List<_DrawerDestination> items;
}

class _DrawerDestination {
  const _DrawerDestination({
    required this.icon,
    required this.label,
    required this.route,
    this.detail = '',
    this.activeRoutes = const <String>[],
  });

  final IconData icon;
  final String label;
  final String route;
  final String detail;
  final List<String> activeRoutes;
}

const _navigationGroups = <_DrawerNavigationGroup>[
  _DrawerNavigationGroup(
    label: '내 학습',
    items: [
      _DrawerDestination(
        icon: Icons.route_outlined,
        label: '코스',
        detail: '단원별 수강과 진도 확인',
        route: '/courses',
        activeRoutes: ['/course_runtime'],
      ),
      if (showMathLab) ...[
        _DrawerDestination(
          icon: Icons.auto_stories_outlined,
          label: '교재',
          detail: '보유한 교재 펼쳐 보기',
          route: 'library:books',
        ),
        _DrawerDestination(
          icon: Icons.edit_note_outlined,
          label: '문제집',
          detail: '보유한 문제 세트 풀기',
          route: 'library:practice',
        ),
        _DrawerDestination(
          icon: Icons.assignment_outlined,
          label: '배정된 과제',
          detail: '선생님이 보낸 과제 확인',
          route: 'library:work',
        ),
      ],
      _DrawerDestination(
        icon: Icons.replay_rounded,
        label: '오답 노트',
        detail: '틀린 문제 다시 풀기',
        route: '/wrong_answers',
        activeRoutes: ['/wrong_answer_solve'],
      ),
      _DrawerDestination(
        icon: Icons.speed_outlined,
        label: '레벨 테스트',
        detail: '현재 실력 진단하기',
        route: '/level_test',
      ),
    ],
  ),
  _DrawerNavigationGroup(
    label: '학습 관리',
    items: [
      _DrawerDestination(
        icon: Icons.home_outlined,
        label: '홈',
        detail: '오늘의 학습으로 돌아가기',
        route: '/student/dashboard',
        activeRoutes: ['/app'],
      ),
      _DrawerDestination(
        icon: Icons.calendar_today_outlined,
        label: '일정',
        detail: '달력에서 할 일 확인',
        route: '/schedule',
      ),
      _DrawerDestination(
        icon: Icons.menu_book_outlined,
        label: '자료실',
        detail: '학습 자료 찾아보기',
        route: '/bookbag',
      ),
      _DrawerDestination(
        icon: Icons.grid_view_outlined,
        label: '학습 도구',
        detail: '빠른 노트와 집중 타이머',
        route: '/learning-tools',
      ),
      if (tutorEnabled)
        _DrawerDestination(
          icon: Icons.auto_awesome_outlined,
          label: 'AI 튜터',
          detail: '개념 질문과 풀이 힌트',
          route: '/tools',
        ),
      _DrawerDestination(
        icon: Icons.account_circle_outlined,
        label: '내 프로필',
        detail: '내 계정 정보 확인',
        route: '/profile',
      ),
      _DrawerDestination(
        icon: Icons.settings_outlined,
        label: '설정',
        detail: '앱 사용 환경 관리',
        route: '/settings',
      ),
    ],
  ),
  _DrawerNavigationGroup(
    label: '함께 공부하기',
    items: [
      _DrawerDestination(
        icon: Icons.people_outline_rounded,
        label: '친구/소셜',
        detail: '친구 찾기와 채팅',
        route: '/social',
      ),
      _DrawerDestination(
        icon: Icons.groups_outlined,
        label: '스터디 그룹',
        detail: '그룹에 참여하고 소식 확인',
        route: '/groups',
        activeRoutes: ['/group'],
      ),
      _DrawerDestination(
        icon: Icons.emoji_events_outlined,
        label: '대결',
        detail: '다른 학생과 실력 겨루기',
        route: '/arena',
      ),
      _DrawerDestination(
        icon: Icons.storefront_outlined,
        label: '마켓플레이스',
        detail: '새 학습 자료 둘러보기',
        route: '/marketplace',
      ),
    ],
  ),
];

/// 필요한 변수는 드로어를 포함한 현재 Scaffold 문맥이다.
/// 열림 상태면 닫고 닫힘 상태면 열어 공용 햄버거 버튼의 동작을 한곳에서 처리한다.
void toggleAppDrawer(BuildContext context) {
  final scaffoldState = Scaffold.maybeOf(context);
  if (scaffoldState == null) {
    return;
  }
  if (scaffoldState.isDrawerOpen) {
    Navigator.of(context).pop();
  } else {
    scaffoldState.openDrawer();
  }
}
