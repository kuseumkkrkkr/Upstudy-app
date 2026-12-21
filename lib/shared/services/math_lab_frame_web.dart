import 'package:flutter/widgets.dart';
import 'package:web/web.dart' as web;

Widget mathLabFrame(Uri url) => HtmlElementView.fromTagName(
  tagName: 'iframe',
  onElementCreated: (Object element) {
    final frame = element as web.HTMLIFrameElement;
    frame.title = '수학 실험실';
    frame.style.cssText = 'border:0;width:100%;height:100%;display:block';
    frame.src = url.toString();
  },
);
