import 'package:aiflow_notebook/notebook.dart' as nb;
import 'package:flutter/material.dart';
import 'package:s11/sessions/course/ui/modals/course_mode.dart';
import 'package:s11/sessions/course/ui/modals/resume_mode.dart';
import 'package:s11/sessions/textbook/ui/modals/book_mode.dart';
import 'package:s11/sessions/student_dashboard/ui/modals/owned_marketplace_modal.dart';
import 'package:s11/features/wrong_answer/wrong_answer.dart';
import 'package:s11/shared/ui/ios26/ios26_modal.dart';

/// 필요한 변수는 학생 홈 context다.
/// 작동 원리는 학습 메뉴와 보유 세트 메뉴를 한 번에 하나씩 열고, 보유 세트에서
/// 뒤로가면 학습 메뉴를 다시 열어 겹친 다이얼로그와 불필요한 라우트 누적을 막는 것이다.
Future<T?> showStudyModeModal<T>({required BuildContext context}) async {
  while (context.mounted) {
    final mobile = MediaQuery.sizeOf(context).width <= 780;
    // 필요한 변수는 현재 화면 폭과 여섯 학습 목적지다.
    // 작동 원리: 모바일은 전체 화면 다이얼로그 대신 손가락 가까운 86% 하단 시트를,
    // PC는 기존 제한 크기 중앙 모달을 사용하며 선택 결과 계약은 동일하게 유지한다.
    final destination = mobile
        ? await showModalBottomSheet<_ModeDestination>(
            context: context,
            useSafeArea: true,
            isScrollControlled: true,
            showDragHandle: true,
            backgroundColor: const Color(0xFFF7F9FD),
            barrierColor: Colors.black.withValues(alpha: 0.38),
            shape: const RoundedRectangleBorder(
              borderRadius: BorderRadius.vertical(top: Radius.zero),
            ),
            builder: (_) => const FractionallySizedBox(
              heightFactor: 0.86,
              child: StudypageCopyWidget(mobileSheet: true),
            ),
          )
        : await showIos26Modal<_ModeDestination>(
            context: context,
            maxWidth: 980,
            maxHeight: 490,
            child: const StudypageCopyWidget(),
          );
    if (!context.mounted) return null;

    final kind = switch (destination) {
      _ModeDestination.ownedProblemSet => 'problem_set',
      _ModeDestination.ownedExam => 'exam',
      _ => null,
    };
    if (kind == null) return null;

    final result = await showOwnedMarketplaceModal(
      context: context,
      kind: kind,
    );
    if (!context.mounted || result == OwnedMarketplaceModalResult.itemOpened) {
      return null;
    }
  }
  return null;
}

class StudypageCopyWidget extends StatelessWidget {
  const StudypageCopyWidget({super.key, this.mobileSheet = false});

  final bool mobileSheet;

  @override
  Widget build(BuildContext context) => Material(
    color: nb.paper,
    child: SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(18, mobileSheet ? 0 : 20, 18, 24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const Expanded(child: nb.IndexRule('STUDY MODE')),
              IconButton(
                tooltip: '닫기',
                onPressed: () => Navigator.of(context).pop(),
                icon: const Icon(Icons.close),
              ),
            ],
          ),
          const Padding(
            padding: EdgeInsets.only(bottom: 20),
            child: Text(
              '학습하기',
              style: TextStyle(
                fontSize: 26,
                fontWeight: FontWeight.w900,
                letterSpacing: -1,
              ),
            ),
          ),
          LayoutBuilder(
            builder: (context, b) {
              final cols = b.maxWidth >= 870
                  ? 3
                  : b.maxWidth >= 552
                  ? 2
                  : 1;
              return Wrap(
                spacing: 12,
                runSpacing: 8,
                children: [
                  for (final mode in _kModes)
                    SizedBox(
                      width: (b.maxWidth - 12 * (cols - 1)) / cols,
                      child: nb.Chapter(
                        mode.label,
                        mode.description,
                        mode.icon,
                        _actionFor(context, mode.destination),
                        selected: mode.destination == _ModeDestination.resume,
                      ),
                    ),
                ],
              );
            },
          ),
        ],
      ),
    ),
  );

  /// 필요한 변수는 화면 context와 학습 목적지다.
  /// 작동 원리는 시각 행과 기존 코스·복습·마켓·교재 기능 사이의 콜백을 한곳에서 결정하는 것이다.
  VoidCallback _actionFor(BuildContext context, _ModeDestination destination) {
    return switch (destination) {
      _ModeDestination.resume => buildResumeAction(context),
      _ModeDestination.course => buildCourseAction(context),
      _ModeDestination.ownedProblemSet || _ModeDestination.ownedExam => () {
        Navigator.of(context).pop(destination);
      },
      _ModeDestination.book => buildBookAction(context),
      _ModeDestination.weaknessReview => () => showWrongAnswerReviewPreview(
        context: context,
      ),
    };
  }
}

const _kModes = [
  _StudyMode(
    icon: Icons.restart_alt_sharp,
    label: '이어하기',
    description: '마지막 학습 위치',
    destination: _ModeDestination.resume,
  ),
  _StudyMode(
    icon: Icons.crop_din_outlined,
    label: '코스보기',
    description: '코스 탐색과 상세',
    destination: _ModeDestination.course,
  ),
  _StudyMode(
    icon: Icons.done_outline,
    label: '복습',
    description: '오답과 약점 태그',
    destination: _ModeDestination.weaknessReview,
  ),
  _StudyMode(
    icon: Icons.inventory_2_outlined,
    label: '문제세트',
    description: '보유 문제세트 이어풀기',
    destination: _ModeDestination.ownedProblemSet,
  ),
  _StudyMode(
    icon: Icons.assignment_outlined,
    label: '시험지',
    description: '보유 시험지 이어풀기',
    destination: _ModeDestination.ownedExam,
  ),
  _StudyMode(
    icon: Icons.menu_book_outlined,
    label: '교재보기',
    description: '책가방에서 교재 선택',
    destination: _ModeDestination.book,
  ),
];

enum _ModeDestination {
  resume,
  course,
  weaknessReview,
  ownedProblemSet,
  ownedExam,
  book,
}

class _StudyMode {
  const _StudyMode({
    required this.icon,
    required this.label,
    required this.description,
    required this.destination,
  });

  final IconData icon;
  final String label;
  final String description;
  final _ModeDestination destination;
}
