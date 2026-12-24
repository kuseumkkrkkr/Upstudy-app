import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';

/// 필요 변수: 메뉴명, 클릭 콜백, 선택 여부.
/// 작동 원리: 상단 바가 화면별 이동 기능을 잃지 않도록 표시 정보만 전달한다.
class Ios26NavItem {
  const Ios26NavItem({required this.label, this.onTap, this.active = false});

  final String label;
  final VoidCallback? onTap;
  final bool active;
}

/// 필요 변수: 아이콘, 접근성 문구, 클릭 콜백, 선택 여부.
/// 작동 원리: 화면별 액션을 공용 원형 버튼 모양으로 표현한다.
class Ios26ActionIcon {
  const Ios26ActionIcon({
    required this.icon,
    required this.label,
    this.onTap,
    this.active = false,
  });

  final IconData icon;
  final String label;
  final VoidCallback? onTap;
  final bool active;
}

/// 필요 변수: 제목, 메뉴/뒤로가기 콜백, 탐색 및 액션 목록.
/// 작동 원리: 기존 콜백은 그대로 호출하고 넓이에 따라 아이콘과 메뉴를 배치한다.
class Ios26TopBar extends StatelessWidget {
  const Ios26TopBar({
    super.key,
    required this.brandColor,
    this.title = 'AIFlow',
    this.onBack,
    this.onMenu,
    this.onTitleTap,
    this.items = const <Ios26NavItem>[],
    this.actionIcons = const <Ios26ActionIcon>[],
    this.trailingIcons = const <Ios26ActionIcon>[],
    this.leftInset,
  });

  final Color brandColor;
  final String title;
  final VoidCallback? onBack;
  final VoidCallback? onMenu;
  final VoidCallback? onTitleTap;
  final List<Ios26NavItem> items;
  final List<Ios26ActionIcon> actionIcons;
  final List<Ios26ActionIcon> trailingIcons;
  final double? leftInset;

  @override
  Widget build(BuildContext context) {
    final controls = trailingIcons.isNotEmpty ? trailingIcons : actionIcons;
    return LayoutBuilder(
      builder: (context, box) {
        final compact = box.maxWidth < 850;
        final maxIcons = box.maxWidth < 390
            ? 1
            : box.maxWidth < 600
            ? 2
            : 5;
        final overflow = controls.length > maxIcons;
        final visible = overflow ? maxIcons - 1 : controls.length;
        return Material(
          color: Colors.white,
          child: Container(
            height: 56,
            decoration: const BoxDecoration(
              border: Border(bottom: BorderSide(color: AppColors.border)),
            ),
            padding: EdgeInsets.only(
              left: leftInset ?? (compact ? 8 : 20),
              right: compact ? 8 : 20,
            ),
            child: Row(
              children: [
                if (onBack != null)
                  IconButton(
                    tooltip: '뒤로 가기',
                    onPressed: onBack,
                    icon: const Icon(Icons.arrow_back_rounded),
                  ),
                if (onMenu != null)
                  IconButton(
                    tooltip: '전체 메뉴',
                    onPressed: onMenu,
                    icon: const Icon(Icons.menu_rounded),
                  ),
                if (onBack != null || onMenu != null) const SizedBox(width: 4),
                Expanded(
                  child: InkWell(
                    onTap: onTitleTap,
                    borderRadius: BorderRadius.circular(10),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        if (title.startsWith('AIFlow')) ...[
                          Icon(
                            Icons.functions_rounded,
                            size: 23,
                            color: brandColor,
                          ),
                          const SizedBox(width: 5),
                        ],
                        Flexible(
                          child: Text(
                            title,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontWeight: FontWeight.w800,
                              fontSize: 19,
                              color: AppColors.ink,
                              letterSpacing: -.5,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                if (items.isNotEmpty && !compact)
                  Expanded(
                    flex: 3,
                    child: Align(
                      alignment: Alignment.centerRight,
                      child: SingleChildScrollView(
                        scrollDirection: Axis.horizontal,
                        child: Row(
                          children: [
                            for (final item in items)
                              Padding(
                                padding: const EdgeInsets.only(left: 8),
                                child: _NavChip(item: item),
                              ),
                          ],
                        ),
                      ),
                    ),
                  ),

                for (final item in controls.take(visible))
                  _ActionIcon(item: item),
                if (overflow)
                  PopupMenuButton<Ios26ActionIcon>(
                    tooltip: '도구 더보기',
                    icon: const Icon(Icons.more_horiz_rounded),
                    onSelected: (item) => item.onTap?.call(),
                    itemBuilder: (_) => [
                      for (final item in controls.skip(visible))
                        PopupMenuItem(
                          value: item,
                          enabled: item.onTap != null,
                          child: Row(
                            children: [
                              Icon(item.icon),
                              const SizedBox(width: 10),
                              Flexible(child: Text(item.label)),
                            ],
                          ),
                        ),
                    ],
                  ),
              ],
            ),
          ),
        );
      },
    );
  }
}

class _NavChip extends StatelessWidget {
  const _NavChip({required this.item});

  final Ios26NavItem item;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: const BorderRadius.all(Radius.circular(10)),
      onTap: item.onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
        decoration: BoxDecoration(
          color: item.active ? AppColors.surfaceMuted : Colors.white,
          borderRadius: const BorderRadius.all(Radius.circular(10)),
          border: Border.all(color: Colors.transparent),
        ),
        child: Text(
          item.label,
          style: TextStyle(
            color: item.active ? AppColors.primary : AppColors.ink,
            fontSize: 13,
            fontWeight: item.active ? FontWeight.w700 : FontWeight.w500,
          ),
        ),
      ),
    );
  }
}

class _ActionIcon extends StatelessWidget {
  const _ActionIcon({required this.item});

  final Ios26ActionIcon item;

  @override
  Widget build(BuildContext context) {
    return IconButton(
      onPressed: item.onTap,
      tooltip: item.label,
      style: IconButton.styleFrom(
        backgroundColor: item.active
            ? AppColors.surfaceMuted
            : Colors.transparent,
        foregroundColor: item.active ? AppColors.primary : AppColors.ink,
      ),
      icon: Icon(item.icon, size: 21),
    );
  }
}

/// 필요 변수: 자식 위젯, 내부 여백, 모서리 반경.
/// 공통 작업 영역 표면.
class Ios26FrostedCard extends StatelessWidget {
  const Ios26FrostedCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.radius = 24,
  });

  final Widget child;
  final EdgeInsetsGeometry padding;
  final double radius;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: padding,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(radius.clamp(0, 16).toDouble()),
        border: Border.all(color: AppColors.border),
      ),
      child: child,
    );
  }
}
