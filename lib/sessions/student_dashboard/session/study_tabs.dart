part of 'main_student_page.dart';

const _textInk = Color(0xff151922);
const _hintInk = Color(0xff586475);
const _quiet = Color(0xfff5f7fb);
const _hairline = Color(0xffe5e9f1);
const _titleStyle = TextStyle(
  color: _textInk,
  fontSize: 24,
  height: 1.3,
  fontWeight: FontWeight.w800,
  letterSpacing: -.8,
);
const _rowStyle = TextStyle(
  color: _textInk,
  fontSize: 16,
  height: 1.4,
  fontWeight: FontWeight.w700,
  letterSpacing: -.35,
);
const _detailStyle = TextStyle(
  color: _hintInk,
  fontSize: 14,
  height: 1.45,
  letterSpacing: -.2,
);

/// A single reading order on phones. Split by purpose when both columns fit.
class _StudyColumns extends StatelessWidget {
  const _StudyColumns(this.primary, this.secondary);
  final Widget primary, secondary;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      if (box.maxWidth < 670 ||
          MediaQuery.textScalerOf(context).scale(14) > 20) {
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [primary, const SizedBox(height: 24), secondary],
        );
      }
      return Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(flex: 11, child: primary),
          const SizedBox(width: 24),
          Expanded(flex: 10, child: secondary),
        ],
      );
    },
  );
}

class _StudyGroup extends StatelessWidget {
  const _StudyGroup(this.rows);
  final List<Widget> rows;
  @override
  Widget build(BuildContext context) => Material(
    color: Colors.white,
    shape: RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(15),
      side: const BorderSide(color: _hairline),
    ),
    clipBehavior: Clip.antiAlias,
    child: Column(
      children: [
        for (int i = 0; i < rows.length; i++) ...[
          if (i > 0)
            const Divider(
              height: 1,
              thickness: 1,
              indent: 54,
              endIndent: 16,
              color: _hairline,
            ),
          rows[i],
        ],
      ],
    ),
  );
}

class _StudyLink extends StatelessWidget {
  const _StudyLink(this.icon, this.title, this.open, {this.hint, this.value});
  final IconData icon;
  final String title;
  final String? hint, value;
  final VoidCallback open;
  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    child: InkWell(
      onTap: open,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 15),
        child: Row(
          children: [
            Icon(icon, size: 22, color: AppColors.primary),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: _rowStyle),
                  if (hint != null) ...[
                    const SizedBox(height: 3),
                    Text(hint!, style: _detailStyle),
                  ],
                ],
              ),
            ),
            if (value != null) ...[
              const SizedBox(width: 8),
              Flexible(
                fit: FlexFit.loose,
                child: Text(
                  value!,
                  textAlign: TextAlign.end,
                  style: _detailStyle,
                ),
              ),
            ],
            const SizedBox(width: 6),
            const Icon(Icons.chevron_right_rounded, size: 20, color: _hintInk),
          ],
        ),
      ),
    ),
  );
}

/// Render both counts from the same answers used by the embedded workbook.
/// A request that failed must not be reported as a clean review queue.
class _NotebookLinks extends StatefulWidget {
  const _NotebookLinks(this.write);
  final VoidCallback write;
  @override
  State<_NotebookLinks> createState() => _NotebookLinksState();
}

class _NotebookLinksState extends State<_NotebookLinks> {
  Future<int> _remaining() async {
    final raw = await ApiClient.instance.getUserStorage('math-lab.v1');
    if (raw == null || raw.isEmpty) return 0;
    final state = jsonDecode(raw) as Map;
    var missed = 0;
    for (final unit in state.values.whereType<Map>()) {
      final answers = unit['work'];
      if (answers is! Map) continue;
      for (int i = 0; i < 6; i++) {
        final response = answers['$i'];
        if (response is Map && response['ok'] == false) missed++;
      }
    }
    return missed;
  }

  late Future<int> _pending = _remaining();

  Future<void> _review() async {
    await Navigator.pushNamed(context, AppRoutes.wrongAnswers);
    if (mounted) setState(() => _pending = _remaining());
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Material(
        color: const Color(0xffeff4ff),
        borderRadius: BorderRadius.circular(16),
        clipBehavior: Clip.antiAlias,
        child: Semantics(
          button: true,
          child: InkWell(
            onTap: widget.write,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(18, 18, 14, 18),
              child: Row(
                children: [
                  const Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '노트패드',
                          style: TextStyle(
                            fontSize: 19,
                            fontWeight: FontWeight.w800,
                            color: _textInk,
                          ),
                        ),
                        SizedBox(height: 4),
                        Text('풀이와 생각을 자유롭게 적어요.', style: _detailStyle),
                        SizedBox(height: 14),
                        Row(
                          children: [
                            Text(
                              '필기하기',
                              style: TextStyle(
                                color: AppColors.primary,
                                fontWeight: FontWeight.w700,
                                fontSize: 15,
                              ),
                            ),
                            SizedBox(width: 5),
                            Icon(
                              Icons.arrow_forward_rounded,
                              color: AppColors.primary,
                              size: 18,
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  if (MediaQuery.sizeOf(context).width >= 340 &&
                      MediaQuery.textScalerOf(context).scale(14) < 21)
                    const ExcludeSemantics(
                      child: CustomPaint(
                        size: Size(82, 90),
                        painter: _NotebookMark(),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
      ),
      const SizedBox(height: 12),
      _StudyGroup([
        FutureBuilder<int>(
          future: _pending,
          builder: (context, snapshot) {
            final count = snapshot.data;
            return _StudyLink(
              Icons.history_edu_rounded,
              '오답 노트',
              _review,
              hint: snapshot.hasError
                  ? '오답과 풀이 기록 열기'
                  : snapshot.connectionState != ConnectionState.done
                  ? '오답을 확인하고 있어요'
                  : count == 0
                  ? '문제집 오답이 없어요 · 풀이 기록 보기'
                  : '문제집에서 다시 풀 문제 $count개',
            );
          },
        ),
      ]),
    ],
  );
}

class _NotebookMark extends CustomPainter {
  const _NotebookMark();
  @override
  void paint(Canvas canvas, Size size) {
    canvas.save();
    canvas.translate(41, 45);
    canvas.rotate(.13);
    final pen = Paint()..strokeCap = StrokeCap.round;
    RRect rect(double x, double y, double w, double h) =>
        RRect.fromRectAndRadius(
          Rect.fromLTWH(x, y, w, h),
          const Radius.circular(6),
        );
    canvas.drawRRect(rect(-26, -32, 55, 70), pen..color = AppColors.primary);
    canvas.drawRRect(rect(-28, -35, 54, 68), pen..color = Colors.white);
    for (int i = 0; i < 5; i++) {
      final y = -24 + i * 11.0;
      canvas.drawLine(
        Offset(-32, y),
        Offset(-24, y),
        pen
          ..color = const Color(0xff7295ef)
          ..strokeWidth = 3,
      );
      canvas.drawLine(
        Offset(-15, y + 3),
        Offset(16, y + 3),
        pen
          ..color = const Color(0xffdbe5ff)
          ..strokeWidth = 1.3,
      );
    }
    canvas.drawPath(
      Path()
        ..moveTo(-15, 8)
        ..quadraticBezierTo(-5, -28, 3, -1)
        ..quadraticBezierTo(10, 18, 17, -6),
      pen
        ..color = AppColors.primary
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2,
    );
    canvas.restore();
  }

  @override
  bool shouldRepaint(_NotebookMark oldDelegate) => false;
}

class _WeekStrip extends StatelessWidget {
  const _WeekStrip(this.activity);
  final ActivitySnapshot activity;
  @override
  Widget build(BuildContext context) {
    final recent = ActivityStore.recentDays(activity, 7);
    final days = recent.where((d) => d.score > 0).length;
    return Material(
      color: _quiet,
      borderRadius: BorderRadius.circular(14),
      clipBehavior: Clip.antiAlias,
      child: Semantics(
        button: true,
        child: InkWell(
          onTap: () => showActivityHistoryDetail(context),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(12, 14, 12, 16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    const SizedBox(width: 4),
                    Expanded(
                      child: Text(
                        showMathLab ? '최근 7일' : '최근 7일 중 $days일 학습',
                        style: _rowStyle,
                      ),
                    ),
                    if (showMathLab && days > 0)
                      Text(
                        '$days일 학습',
                        style: _detailStyle.copyWith(
                          color: AppColors.primary,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    const SizedBox(width: 12),
                    const Icon(
                      Icons.calendar_month_outlined,
                      color: _hintInk,
                      size: 19,
                    ),
                    const Icon(
                      Icons.chevron_right_rounded,
                      color: _hintInk,
                      size: 18,
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                Row(
                  children: [
                    for (final d in recent)
                      Expanded(child: _day(context, d, d == recent.last)),
                  ],
                ),
                if (days == 0)
                  const Padding(
                    padding: EdgeInsets.fromLTRB(4, 12, 4, 0),
                    child: Text('활동 기록이 있는 날에 체크가 표시돼요.', style: _detailStyle),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _day(BuildContext context, ActivityDayRecord d, bool today) {
    final date = DateTime.parse(d.dateKey);
    final done = d.score > 0;
    return Semantics(
      label: '${date.month}월 ${date.day}일 ${done ? "학습함" : "활동 기록 없음"}',
      excludeSemantics: true,
      child: Column(
        children: [
          Text(
            '월화수목금토일'[date.weekday - 1],
            style: _detailStyle.copyWith(fontSize: 12),
          ),
          const SizedBox(height: 5),
          FittedBox(
            fit: BoxFit.scaleDown,
            child: Container(
              width: 32,
              height: 32,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: done ? AppColors.primary : Colors.white,
                border: today
                    ? Border.all(color: AppColors.primary, width: 1.5)
                    : null,
              ),
              child: done
                  ? const Icon(
                      Icons.check_rounded,
                      size: 18,
                      color: Colors.white,
                    )
                  : Text(
                      '${date.day}',
                      style: _detailStyle.copyWith(
                        fontSize: 13,
                        fontWeight: today ? FontWeight.w800 : FontWeight.w500,
                        color: today ? AppColors.primary : _hintInk,
                      ),
                    ),
            ),
          ),
        ],
      ),
    );
  }
}

class _StudentNotes extends StatelessWidget {
  const _StudentNotes({required this.write, required this.ratingTap});
  final VoidCallback write;
  final ValueChanged<bool> ratingTap;
  @override
  Widget build(BuildContext context) =>
      ValueListenableBuilder<ActivitySnapshot>(
        valueListenable: ActivityStore.notifier,
        builder: (context, activity, _) => _StudyColumns(
          showMathLab
              ? _NotebookLinks(write)
              : _StudyGroup([
                  _StudyLink(
                    Icons.history_edu_rounded,
                    '오답 노트',
                    () => Navigator.pushNamed(context, AppRoutes.wrongAnswers),
                  ),
                ]),
          Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _WeekStrip(activity),
              const SizedBox(height: 14),
              _StudyGroup([
                ValueListenableBuilder<RatingSnapshot>(
                  valueListenable: RatingStore.notifier,
                  builder: (context, rating, _) => _StudyLink(
                    Icons.insights_outlined,
                    '레이팅',
                    () => ratingTap(rating.placementCompleted),
                    value: !rating.isLoaded
                        ? '확인하기'
                        : rating.placementCompleted
                        ? 'OVR ${_formatRatingOvr(rating.ovr)}'
                        : '레벨 테스트',
                  ),
                ),
                ValueListenableBuilder<AccountSummary?>(
                  valueListenable: ActivityStore.accountSummaryNotifier,
                  builder: (context, account, _) {
                    final badges = ActivityBadgeCatalog.evaluate(
                      activity,
                      accountLevel: account?.level ?? 0,
                    );
                    final earned = badges.where((b) => b.isEarned).length;
                    return _StudyLink(
                      Icons.emoji_events_outlined,
                      '업적',
                      () => showActivityBadgeDialog(
                        context: context,
                        snapshot: activity,
                        accountLevel: account?.level ?? 0,
                      ),
                      value: '$earned개 달성',
                    );
                  },
                ),
                _StudyLink(
                  Icons.campaign_outlined,
                  '공지',
                  () => showStudentNotifications(context),
                ),
                if (!isStudentDensityMobile(context))
                  _StudyLink(
                    Icons.sports_esports_outlined,
                    '수학 대결장',
                    () => showArena(context),
                  ),
              ]),
            ],
          ),
        ),
      );
}
