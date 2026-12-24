import 'dart:js_interop';

import 'package:flutter/widgets.dart';
import 'package:web/web.dart' as web;

@JS('window.aiFlowDisplayEnabled')
external JSBoolean? get _enabled;

Widget dashboardBanner(BuildContext context) {
  if (_enabled?.toDart != true || ModalRoute.isCurrentOf(context) != true) {
    return const SizedBox.shrink();
  }
  return const _Placement();
}

class _Placement extends StatefulWidget {
  const _Placement();

  @override
  State<_Placement> createState() => _PlacementState();
}

class _PlacementState extends State<_Placement> {
  double height = 1;

  @override
  Widget build(BuildContext context) => SizedBox(
    height: height,
    child: HtmlElementView.fromTagName(
      tagName: 'aiflow-display',
      onElementCreated: (element) {
        final slot = element as web.HTMLElement;
        slot.setAttribute('audience', 'teacher');
        slot.addEventListener(
          'display-size',
          ((web.Event event) {
            if (!mounted) return;
            final size = slot.getAttribute('data-size');
            final next = size == '728x90'
                ? 116.0
                : size == '320x50'
                ? 76.0
                : 1.0;
            if (height != next) setState(() => height = next);
          }).toJS,
        );
      },
    ),
  );
}
