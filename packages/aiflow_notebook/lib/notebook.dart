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
        SizedBox(
          width: 7,
          height: 11,
          child: ColoredBox(color: Theme.of(context).colorScheme.primary),
        ),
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
  Widget build(BuildContext context) => ColoredBox(
    color: ink,
    child: CustomPaint(
      painter: const Construction(),
      child: Padding(
        padding: EdgeInsets.all(compact ? 20 : 34),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.auto_stories_outlined, color: Colors.white),
                const SizedBox(width: 9),
                const Text(
                  'AIFlow',
                  style: TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.w900,
                    fontSize: 22,
                  ),
                ),
                const Spacer(),
                Text(role, style: const TextStyle(color: Colors.white)),
              ],
            ),
            SizedBox(height: compact ? 60 : 188),
            Text(
              title,
              style: TextStyle(
                color: Colors.white,
                fontSize: compact ? 23 : 42,
                letterSpacing: -1.3,
                fontWeight: FontWeight.w900,
              ),
            ),
            if (!compact && footer != null)
              TextButtonTheme(
                data: TextButtonThemeData(
                  style: TextButton.styleFrom(foregroundColor: Colors.white),
                ),
                child: footer!,
              ),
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
    c.save();
    c.clipRect(Offset.zero & s);
    final p = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = .9;
    for (var i = 0; i < 34; i++) {
      final t = i / 33;
      final y = s.height * (.66 - .32 * t);
      c.drawPath(
        Path()
          ..moveTo(-10, y)
          ..cubicTo(
            s.width * .44,
            s.height * (.03 + .32 * t),
            s.width * .62,
            s.height * (1.15 - 1.45 * t),
            s.width + 12,
            s.height * (.11 + .52 * t),
          ),
        p..color = Color.lerp(Colors.white54, Colors.white, t)!,
      );
    }
    c.restore();
  }

  @override
  bool shouldRepaint(Construction old) => false;
}

/// A single reading column on phones and a margin for the index on wide screens.
class Spread extends StatelessWidget {
  const Spread({super.key, required this.index, required this.page});
  final Widget index, page;
  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, b) {
      if (b.maxWidth < 740)
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [index, const SizedBox(height: 20), page],
        );
      return Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(width: math.min(324, b.maxWidth * .32), child: index),
          const SizedBox(width: 32),
          Expanded(child: page),
        ],
      );
    },
  );
}

class Chapter extends StatelessWidget {
  const Chapter(
    this.title,
    this.subtitle,
    this.icon,
    this.open, {
    super.key,
    this.selected = false,
  });
  final String title, subtitle;
  final IconData icon;
  final VoidCallback open;
  final bool selected;
  @override
  Widget build(BuildContext context) {
    final accent = Theme.of(context).colorScheme.primary;
    final fg = selected ? Colors.white : ink;
    return Material(
      color: selected ? accent : Colors.white,
      child: InkWell(
        onTap: open,
        child: Container(
          decoration: const BoxDecoration(
            border: Border(bottom: BorderSide(color: rule)),
          ),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
          child: Row(
            children: [
              Icon(icon, color: selected ? fg : accent, size: 23),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: TextStyle(
                        color: fg,
                        fontWeight: FontWeight.w800,
                        fontSize: 17,
                        letterSpacing: -.5,
                      ),
                    ),
                    if (subtitle.isNotEmpty)
                      Text(
                        subtitle,
                        style: TextStyle(
                          color: selected ? Colors.white70 : pencil,
                          fontSize: 13,
                          height: 1.55,
                        ),
                      ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Icon(
                accent == ink ? Icons.north_east : Icons.chevron_right,
                size: 17,
                color: selected ? fg : accent,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
