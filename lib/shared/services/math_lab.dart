import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import 'math_lab_frame_stub.dart'
    if (dart.library.js_interop) 'math_lab_frame_web.dart';

const showMathLab = kIsWeb && bool.fromEnvironment('AIFLOW_D1_CLASSROOM');

Future<void> openMathLab([String? course]) async {
  final target = Uri.base.resolve('/lab/').replace(
    queryParameters: course == null ? null : {'course': course},
  );
  await launchUrl(target, webOnlyWindowName: '_self');
}

enum LabSection {
  explore('체험 교재', Icons.auto_graph_rounded),
  diagnosis('선수 진단', Icons.account_tree_outlined),
  workbook('문제집', Icons.menu_book_rounded),
  course('코스', Icons.school_outlined);

  const LabSection(this.title, this.icon);
  final String title;
  final IconData icon;
}

/// The guest landing page still opens the standalone reader. Students keep
/// their dashboard mounted and can return without restarting Flutter.
Future<void> showStudentLab(
  BuildContext context, {
  LabSection? section,
  String? course,
}) async {
  final url = Uri.base.resolve('/lab/').replace(queryParameters: {
    if (course != null) 'course': course else 'resume': '1',
    if (section != null) 'view': section.name,
  });
  final frame = mathLabFrame(url);
  await Navigator.of(context).push<void>(
    MaterialPageRoute<void>(
      settings: const RouteSettings(name: '/student/math-lab'),
      builder: (context) => Scaffold(
        appBar: AppBar(
          title: const Text('수학 실험실'),
          actions: [
            IconButton(
              tooltip: '전체 화면으로 열기',
              icon: const Icon(Icons.open_in_full_rounded),
              onPressed: () => launchUrl(
                Uri.base.resolve('/lab/?resume=1'),
                webOnlyWindowName: '_self',
              ),
            ),
          ],
        ),
        body: SafeArea(top: false, child: frame),
      ),
    ),
  );
}
