import 'package:flutter/foundation.dart';
import 'package:url_launcher/url_launcher.dart';

const showMathLab = kIsWeb && bool.fromEnvironment('AIFLOW_D1_CLASSROOM');

Future<void> openMathLab([String? course]) async {
  final target = Uri.base.resolve('/lab/').replace(
    queryParameters: course == null ? null : {'course': course},
  );
  await launchUrl(target, webOnlyWindowName: '_self');
}
