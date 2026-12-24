import 'package:shared_preferences/shared_preferences.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import 'math_lab_frame_stub.dart'
    if (dart.library.js_interop) 'math_lab_frame_web.dart';

const showMathLab = kIsWeb && bool.fromEnvironment('AIFLOW_D1_CLASSROOM');

Future<void> openMathLab([String? course]) async {
  final target = Uri.base
      .resolve('/lab/')
      .replace(queryParameters: course == null ? null : {'course': course});
  await launchUrl(target, webOnlyWindowName: '_self');
}

Future<void> readUnit(
  BuildContext context,
  String id,
  String title,
  String view,
) async {
  final preferSingle = view == 'workbook';
  final quick =
      preferSingle &&
      MediaQuery.sizeOf(context).width <= 780 &&
      ((await SharedPreferences.getInstance()).getBool(
            'settings.mobile_quick_solve',
          ) ??
          false);
  if (!context.mounted) return;
  final url = Uri.base
      .resolve('/lab/')
      .replace(
        queryParameters: {
          'unit': id,
          'reader': '1',
          'view': view,
          if (preferSingle) 'single': '1',
          if (quick) 'quick': '1',
        },
      );
  final frame = mathLabFrame(url);
  await Navigator.of(context).push<void>(
    MaterialPageRoute<void>(
      builder: (_) => Scaffold(
        appBar: AppBar(title: Text(title)),
        body: SafeArea(top: false, child: frame),
      ),
    ),
  );
}

Widget studyWorkspace() => mathLabFrame(
  Uri.base
      .resolve('/lab/')
      .replace(
        queryParameters: const {'focus': '1', 'resume': '1', 'today': '1'},
      ),
);

Widget workbookReview() => mathLabFrame(
  Uri.base
      .resolve('/lab/')
      .replace(queryParameters: const {'focus': '1', 'review': '1'}),
);
