import 'dart:math' as math;
import 'package:flutter/material.dart';

const ink = Color(0xff191919);
const rule = Color(0xffcececc);
const paper = Color(0xfffafaf9);
const pencil = Color(0xff575755);

ThemeData notebookTheme(ThemeData base) {
  const square = RoundedRectangleBorder();
  const side = BorderSide(color: rule);
  const field = OutlineInputBorder(
    borderRadius: BorderRadius.zero,
    borderSide: side,
  );
  const shape = WidgetStatePropertyAll<OutlinedBorder>(square);
  ButtonStyle button(ButtonStyle? style) => (style ?? const ButtonStyle())
      .copyWith(shape: shape, elevation: const WidgetStatePropertyAll(0));
  final colors =
      ColorScheme.fromSeed(
        seedColor: ink,
        dynamicSchemeVariant: DynamicSchemeVariant.monochrome,
      ).copyWith(
        primary: ink,
        secondary: ink,
        onPrimary: Colors.white,
        onSecondary: Colors.white,
        surface: Colors.white,
        surfaceTint: Colors.transparent,
        onSurface: ink,
        outline: pencil,
        outlineVariant: rule,
      );
  return base.copyWith(
    colorScheme: colors,
    scaffoldBackgroundColor: paper,
    dividerColor: rule,
    appBarTheme: base.appBarTheme.copyWith(
      backgroundColor: Colors.white,
      foregroundColor: ink,
      shape: const Border(bottom: side),
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
      titleTextStyle: base.textTheme.titleLarge?.copyWith(
        fontSize: 19,
        fontWeight: FontWeight.w800,
        color: ink,
      ),
    ),
    cardTheme: base.cardTheme.copyWith(
      shape: const RoundedRectangleBorder(side: side),
      elevation: 0,
      color: Colors.white,
    ),
    dialogTheme: base.dialogTheme.copyWith(
      shape: square,
      backgroundColor: Colors.white,
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      shape: square,
      backgroundColor: Colors.white,
    ),
    drawerTheme: const DrawerThemeData(
      shape: square,
      backgroundColor: Colors.white,
    ),
    inputDecorationTheme: base.inputDecorationTheme.copyWith(
      fillColor: Colors.white,
      filled: true,
      border: field,
      enabledBorder: field,
      focusedBorder: const OutlineInputBorder(
        borderRadius: BorderRadius.zero,
        borderSide: BorderSide(width: 2),
      ),
    ),
    chipTheme: base.chipTheme.copyWith(shape: square, side: side),
    filledButtonTheme: FilledButtonThemeData(
      style: button(base.filledButtonTheme.style),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: button(base.outlinedButtonTheme.style),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: button(base.elevatedButtonTheme.style),
    ),
    textButtonTheme: TextButtonThemeData(
      style: button(base.textButtonTheme.style),
    ),
    segmentedButtonTheme: const SegmentedButtonThemeData(
      style: ButtonStyle(shape: shape),
    ),
    navigationBarTheme: const NavigationBarThemeData(
      indicatorShape: square,
      backgroundColor: Colors.white,
      elevation: 0,
    ),
    progressIndicatorTheme: const ProgressIndicatorThemeData(
      color: ink,
      linearTrackColor: rule,
      borderRadius: BorderRadius.zero,
    ),
    tabBarTheme: base.tabBarTheme.copyWith(
      indicatorColor: ink,
      labelColor: ink,
      unselectedLabelColor: pencil,
      dividerColor: rule,
    ),
  );
}

/// Keep the binding outside the Navigator so it cannot obscure content or input.
class NotebookFrame extends StatelessWidget {
  const NotebookFrame({super.key, required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      final edge = box.maxWidth >= 1000 ? 24.0 : 0.0;
      if (edge == 0) return child;
      return ColoredBox(
        color: const Color(0xffeaeae8),
        child: Row(
          children: [
            SizedBox(
              width: edge,
              child: const CustomPaint(
                painter: _Binding(),
                child: SizedBox.expand(),
              ),
            ),
            Expanded(
              child: MediaQuery(
                data: MediaQuery.of(
                  context,
                ).copyWith(size: Size(box.maxWidth - edge, box.maxHeight)),
                child: child,
              ),
            ),
          ],
        ),
      );
    },
  );
}

class _Binding extends CustomPainter {
  const _Binding();
  @override
  void paint(Canvas c, Size s) {
    final p = Paint()..color = rule;
    c.drawLine(Offset(s.width - 1, 0), Offset(s.width - 1, s.height), p);
    for (double y = 28; y < s.height - 10; y += 40) {
      c.drawCircle(Offset(13, y), 4, p..color = const Color(0xffbdbdbb));
      c.drawCircle(Offset(13, y + 1), 3, p..color = Colors.white);
      c.drawLine(
        Offset(0, y),
        Offset(13, y),
        p
          ..color = pencil
          ..strokeWidth = 1.3,
      );
    }
  }

  @override
  bool shouldRepaint(_Binding old) => false;
}

class IndexRule extends StatelessWidget {
  const IndexRule(this.label, {super.key, this.end = ''});
  final String label, end;
  @override
  Widget build(BuildContext context) => DefaultTextStyle(
    style: const TextStyle(
      fontFamily: 'monospace',
      fontSize: 11,
      fontWeight: FontWeight.w700,
      color: pencil,
      letterSpacing: 1.3,
    ),
    maxLines: 1,
    overflow: TextOverflow.ellipsis,
    child: Row(
      children: [
        const SizedBox(width: 7, height: 11, child: ColoredBox(color: ink)),
        const SizedBox(width: 9),
        Flexible(flex: 3, child: Text(label)),
        const SizedBox(width: 12),
        const Expanded(child: Divider(color: rule)),
        if (end.isNotEmpty) ...[const SizedBox(width: 12), Text(end)],
      ],
    ),
  );
}

/// The cover doubles as a small visual index. Grid lines stop at the form edge.
class NotebookCover extends StatelessWidget {
  const NotebookCover({
    super.key,
    required this.title,
    required this.role,
    this.compact = false,
    this.footer,
  });
  final String title, role;
  final bool compact;
  final Widget? footer;
  @override
  Widget build(BuildContext context) => Container(
    decoration: BoxDecoration(
      color: paper,
      border: compact
          ? const Border(bottom: BorderSide(color: ink))
          : const Border(right: BorderSide(color: ink)),
    ),
    child: CustomPaint(
      painter: const GridPaper(),
      child: Padding(
        padding: EdgeInsets.all(compact ? 16 : 32),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisAlignment: MainAxisAlignment.center,
          mainAxisSize: MainAxisSize.min,
          children: [
            Row(
              children: [
                const Icon(Icons.menu_book_outlined, size: 26),
                const SizedBox(width: 9),
                const Text(
                  'AIFlow',
                  style: TextStyle(
                    fontSize: 21,
                    fontWeight: FontWeight.w900,
                    letterSpacing: -.7,
                    color: ink,
                  ),
                ),
                const Spacer(),
                Text(
                  role,
                  style: const TextStyle(
                    fontSize: 12,
                    letterSpacing: 1,
                    fontWeight: FontWeight.w700,
                    color: pencil,
                  ),
                ),
              ],
            ),
            if (!compact) ...[
              const SizedBox(height: 40),
              const IndexRule('MATHEMATICS', end: 'VOL. 01'),
              const SizedBox(height: 16),
              Text(
                title,
                style: const TextStyle(
                  color: ink,
                  fontWeight: FontWeight.w900,
                  fontSize: 38,
                  height: 1.25,
                  letterSpacing: -1.8,
                ),
              ),
              const SizedBox(height: 18),
              const SizedBox(
                height: 156,
                child: CustomPaint(painter: Construction()),
              ),
              if (footer != null) ...[const SizedBox(height: 20), footer!],
            ],
          ],
        ),
      ),
    ),
  );
}

class GridPaper extends CustomPainter {
  const GridPaper();
  @override
  void paint(Canvas c, Size s) {
    final p = Paint()
      ..color = const Color(0x0f111111)
      ..strokeWidth = .8;
    for (double x = 12; x < s.width; x += 22) {
      c.drawLine(Offset(x, 0), Offset(x, s.height), p);
    }
    for (double y = 12; y < s.height; y += 22) {
      c.drawLine(Offset(0, y), Offset(s.width, y), p);
    }
  }

  @override
  bool shouldRepaint(GridPaper old) => false;
}

class Construction extends CustomPainter {
  const Construction();
  @override
  void paint(Canvas c, Size s) {
    final r = math.min(s.height * .39, s.width * .23);
    final o = Offset(s.width * .48, s.height * .51);
    final p = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.1
      ..color = pencil;
    c.drawCircle(o, r, p);
    final a = o + Offset(-r, 0),
        b = o + Offset(r, 0),
        v = o + Offset(.6 * r, -.8 * r);
    c.drawLine(o - Offset(1.75 * r, 0), o + Offset(1.85 * r, 0), p);
    c.drawLine(o - Offset(0, r * 1.2), o + Offset(0, r * 1.2), p);
    c.drawPath(
      Path()
        ..moveTo(a.dx, a.dy)
        ..lineTo(v.dx, v.dy)
        ..lineTo(b.dx, b.dy)
        ..close(),
      p
        ..color = ink
        ..strokeWidth = 2,
    );
    c.drawLine(v, o, p..strokeWidth = 1);
    for (final point in [a, b, v, o]) {
      c.drawCircle(point, 3, p..style = PaintingStyle.fill);
    }
  }

  @override
  bool shouldRepaint(Construction old) => false;
}
