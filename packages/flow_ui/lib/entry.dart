import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

const _ink = Color(0xff15243b);
const _accent = Color(0xff3159cd);

class FlowEntry extends StatelessWidget {
  const FlowEntry(
      {super.key, required this.teacher, required this.form, this.links});
  final bool teacher;
  final Widget form;
  final Widget? links;

  @override
  Widget build(BuildContext context) {
    final wide = MediaQuery.sizeOf(context).width >= 860;
    final inset = wide ? 32.0 : 16.0;
    return Scaffold(
      backgroundColor: const Color(0xffeff3f9),
      body: SafeArea(child: LayoutBuilder(builder: (context, box) {
        return SingleChildScrollView(
          keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
          padding: EdgeInsets.all(inset),
          child: ConstrainedBox(
            constraints: BoxConstraints(
                minHeight: math.max(0, box.maxHeight - inset * 2)),
            child: Center(
                child: Container(
              constraints: BoxConstraints(maxWidth: wide ? 1040 : 464),
              clipBehavior: Clip.antiAlias,
              decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(26),
                  boxShadow: const [
                    BoxShadow(
                        color: Color(0x14172e56),
                        blurRadius: 36,
                        offset: Offset(0, 12))
                  ]),
              child: IntrinsicHeight(
                  child: Row(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                    if (wide)
                      Expanded(
                          child: DecoratedBox(
                              decoration: const BoxDecoration(
                                  gradient: LinearGradient(
                                      begin: Alignment.topLeft,
                                      end: Alignment.bottomRight,
                                      colors: [
                                    Color(0xff132242),
                                    Color(0xff233f7e)
                                  ])),
                              child: Padding(
                                  padding: const EdgeInsets.all(40),
                                  child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      mainAxisAlignment:
                                          MainAxisAlignment.spaceBetween,
                                      children: [
                                        const _Brand(light: true),
                                        const SizedBox(height: 48),
                                        Text(
                                            teacher
                                                ? '수업 준비부터\n과제 관리까지'
                                                : '오늘의 문제부터\n다음 복습까지',
                                            style: const TextStyle(
                                                color: Colors.white,
                                                fontSize: 38,
                                                height: 1.3,
                                                letterSpacing: -1.5,
                                                fontWeight: FontWeight.w800)),
                                        const SizedBox(height: 14),
                                        Text(
                                            teacher
                                                ? '교재와 시험지를 만들고 학생별 학습 기록을 확인하세요.'
                                                : '문제를 풀고 필기를 남기세요. 학습 기록에서 다시 풀 문제를 고를 수 있어요.',
                                            style: const TextStyle(
                                                color: Color(0xffd5e3ff),
                                                height: 1.6,
                                                fontSize: 15)),
                                        const SizedBox(height: 24),
                                        const SizedBox(
                                            width: double.infinity,
                                            height: 144,
                                            child:
                                                CustomPaint(painter: _Plot())),
                                        if (links != null) ...[
                                          const SizedBox(height: 24),
                                          links!
                                        ],
                                      ])))),
                    Expanded(
                        child: Padding(
                            padding: EdgeInsets.all(wide ? 40 : 20),
                            child: Column(
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  if (!wide) ...[
                                    const _Brand(light: false),
                                    const SizedBox(height: 24)
                                  ],
                                  if (const bool.fromEnvironment(
                                      'AIFLOW_DUAL_WEB')) ...[
                                    Container(
                                        padding: const EdgeInsets.all(4),
                                        decoration: BoxDecoration(
                                            color: const Color(0xffedf1f8),
                                            borderRadius:
                                                BorderRadius.circular(15)),
                                        child: Row(children: [
                                          _role(false),
                                          _role(true)
                                        ])),
                                    const SizedBox(height: 24),
                                  ],
                                  Text(teacher ? '교사 로그인' : '학생 로그인',
                                      style: const TextStyle(
                                          fontSize: 27,
                                          letterSpacing: -1,
                                          color: _ink,
                                          fontWeight: FontWeight.w800)),
                                  const SizedBox(height: 6),
                                  Text(
                                      teacher
                                          ? '교사 계정으로 수업을 관리하세요.'
                                          : '지난 학습을 이어가세요.',
                                      style: const TextStyle(
                                          fontSize: 14,
                                          color: Color(0xff54637a))),
                                  AutofillGroup(child: form),
                                  if (!wide && links != null) ...[
                                    const SizedBox(height: 14),
                                    Center(child: links!)
                                  ],
                                ]))),
                  ])),
            )),
          ),
        );
      })),
    );
  }

  Widget _role(bool forTeacher) {
    final selected = teacher == forTeacher;
    final label = forTeacher ? '교사' : '학생';
    return Expanded(
        child: Semantics(
            selected: selected,
            child: Material(
              color: selected ? Colors.white : Colors.transparent,
              borderRadius: BorderRadius.circular(12),
              child: TextButton.icon(
                style: TextButton.styleFrom(
                    minimumSize: const Size(0, 46),
                    padding: const EdgeInsets.symmetric(horizontal: 4),
                    disabledForegroundColor: _accent,
                    foregroundColor: const Color(0xff52617a)),
                onPressed: selected
                    ? null
                    : () => launchUrl(
                        Uri.base.resolve(forTeacher ? '/teacher/' : '/'),
                        webOnlyWindowName: '_self'),
                icon: Icon(
                    forTeacher
                        ? Icons.school_outlined
                        : Icons.menu_book_rounded,
                    size: 19),
                label: Text(label,
                    style: const TextStyle(
                        fontWeight: FontWeight.w700, fontSize: 15)),
              ),
            )));
  }
}

class _Brand extends StatelessWidget {
  const _Brand({required this.light});
  final bool light;
  @override
  Widget build(BuildContext context) => Row(children: [
        DecoratedBox(
            decoration: BoxDecoration(
                color: light ? const Color(0xff96f0db) : _accent,
                borderRadius: BorderRadius.circular(11)),
            child: Padding(
                padding: const EdgeInsets.all(7),
                child: Icon(Icons.functions_rounded,
                    color: light ? _ink : Colors.white, size: 24))),
        const SizedBox(width: 10),
        Text('AIFlow',
            style: TextStyle(
                fontSize: 22,
                fontWeight: FontWeight.w800,
                color: light ? Colors.white : _ink)),
      ]);
}

class _Plot extends CustomPainter {
  const _Plot();
  @override
  void paint(Canvas c, Size s) {
    final paint = Paint()..color = Colors.white10;
    for (double x = 0; x < s.width; x += 24) {
      c.drawLine(Offset(x, 0), Offset(x, s.height), paint);
    }
    for (double y = 0; y <= s.height; y += 24) {
      c.drawLine(Offset(0, y), Offset(s.width, y), paint);
    }
    for (final reverse in [true, false]) {
      final path = Path();
      for (int i = 0; i <= 180; i++) {
        final t = i / 180;
        final y =
            72 + (reverse ? 32 : -50) * math.sin((t - .5) * math.pi * 1.55);
        if (i == 0) {
          path.moveTo(0, y);
        } else {
          path.lineTo(s.width * t, y);
        }
      }
      c.drawPath(
          path,
          paint
            ..style = PaintingStyle.stroke
            ..strokeWidth = 3
            ..color =
                reverse ? const Color(0xff849ffc) : const Color(0xff96f0db));
    }
    c.drawCircle(
        s.center(Offset.zero),
        14,
        paint
          ..style = PaintingStyle.fill
          ..color = Colors.white24);
    c.drawCircle(s.center(Offset.zero), 6, paint..color = Colors.white);
  }

  @override
  bool shouldRepaint(_Plot oldDelegate) => false;
}
