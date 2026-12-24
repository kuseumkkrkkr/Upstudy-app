import 'package:flutter/material.dart';
import 'package:s11/shared/ui/drawer/app_drawer.dart';
import 'package:s11/shared/ui/ios26/ios26_chrome.dart';

/// Keep navigation and the tab strip stationary when switching social routes.
class StudyTogetherHeader extends StatelessWidget {
  const StudyTogetherHeader({
    super.key,
    required this.index,
    required this.onChange,
    required this.action,
    this.requests = 0,
    this.unread = 0,
  });
  final int index;
  final ValueChanged<int> onChange;
  final Widget action;
  final int requests, unread;
  @override
  Widget build(BuildContext context) {
    final groups = index == 2;
    const tabs = ['대화', '친구', '그룹'];
    const blue = Color(0xff1f50ed);
    return Column(
      children: [
        Ios26TopBar(
          brandColor: blue,
          showLevelIndicator: false,
          onMenu: () => toggleAppDrawer(context),
          onTitleTap: () => Navigator.of(
            context,
          ).pushNamedAndRemoveUntil('/student/dashboard', (_) => false),
          items: const [],
        ),
        Padding(
          key: ValueKey(
            groups ? 'groups-mobile-topbar' : 'mobile-social-topbar',
          ),
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
          child: Row(
            children: [
              const Expanded(
                child: Text(
                  '함께 공부',
                  style: TextStyle(
                    fontSize: 24,
                    fontWeight: FontWeight.w800,
                    color: Color(0xff151922),
                    letterSpacing: -.8,
                  ),
                ),
              ),
              Flexible(fit: FlexFit.loose, child: action),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 48),
            key: ValueKey(groups ? 'groups-mobile-tabs' : 'mobile-social-tabs'),
            child: Material(
              color: const Color(0xfff5f7fb),
              borderRadius: BorderRadius.circular(14),
              child: Padding(
                padding: const EdgeInsets.all(3),
                child: Row(
                  children: [
                    for (int i = 0; i < tabs.length; i++)
                      Expanded(
                        child: Semantics(
                          button: true,
                          selected: i == index,
                          child: Material(
                            color: i == index
                                ? Colors.white
                                : Colors.transparent,
                            borderRadius: BorderRadius.circular(11),
                            child: InkWell(
                              key: ValueKey(
                                groups
                                    ? 'groups-mobile-tab-${tabs[i]}'
                                    : 'mobile-social-tab-$i',
                              ),
                              borderRadius: BorderRadius.circular(11),
                              onTap: i == index ? null : () => onChange(i),
                              child: Container(
                                constraints: const BoxConstraints(
                                  minHeight: 44,
                                ),
                                alignment: Alignment.center,
                                child: Badge(
                                  isLabelVisible: i == 0
                                      ? unread > 0
                                      : i == 1 && requests > 0,
                                  backgroundColor: blue,
                                  child: Text(
                                    tabs[i],
                                    style: TextStyle(
                                      fontSize: 15,
                                      fontWeight: i == index
                                          ? FontWeight.w800
                                          : FontWeight.w600,
                                      color: i == index
                                          ? blue
                                          : const Color(0xff586475),
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}
