part of 'package:s11/sessions/exam_paper/session/exam_paper_page.dart';

class _MiniChooser extends StatelessWidget {
  const _MiniChooser({required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.white,
      elevation: 4,
      borderRadius: const BorderRadius.all(Radius.circular(12)),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        child: SizedBox(
          height: 44,
          child: Center(
            widthFactor: 1,
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children:
                  children.expand((w) => [w, const SizedBox(width: 6)]).toList()
                    ..removeLast(),
            ),
          ),
        ),
      ),
    );
  }
}

class _MiniChoice extends StatelessWidget {
  const _MiniChoice({
    required this.onTap,
    required this.child,
    required this.label,
    required this.selected,
  });
  final String label;
  final bool selected;

  final VoidCallback onTap;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      selected: selected,
      button: true,
      child: Tooltip(
        message: label,
        child: InkWell(
          onTap: onTap,
          borderRadius: const BorderRadius.all(Radius.circular(12)),
          child: Ink(
            height: 44,
            width: 44,
            decoration: BoxDecoration(
              color: selected ? const Color(0xffedf2ff) : Colors.transparent,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Center(child: child),
          ),
        ),
      ),
    );
  }
}
