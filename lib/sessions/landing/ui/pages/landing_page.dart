import 'package:flow_ui/entry.dart';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import 'package:s11/sessions/auth/ui/pages/login_page.dart';
import 'package:s11/sessions/landing/ui/pages/landing_about_page.dart';

class LandingPage extends StatelessWidget {
  static const routeName = '/';
  static const _contactEmail = 'aiflow683@gmail.com';

  const LandingPage({super.key});

  void _goToAbout(BuildContext context) {
    Navigator.of(
      context,
    ).push(MaterialPageRoute(builder: (_) => const LandingAboutPage()));
  }

  Future<void> _contactByEmail(BuildContext context) async {
    final uri = Uri(
      scheme: 'mailto',
      path: LandingPage._contactEmail,
      queryParameters: const {
        'subject': 'AIFlow 문의',
        'body': '안녕하세요. AIFlow 도입 문의드립니다.',
      },
    );
    final opened = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (opened || !context.mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('메일 앱을 열 수 없습니다. aiflow683@gmail.com 으로 문의해주세요.'),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final wide = MediaQuery.sizeOf(context).width >= 860;
    final style = TextButton.styleFrom(
      foregroundColor: wide ? Colors.white : const Color(0xff415478),
      minimumSize: const Size(0, 44),
    );
    return FlowEntry(
      teacher: false,
      form: const LoginPage(embedded: true),
      links: Wrap(
        spacing: 8,
        children: [
          TextButton(
            style: style,
            onPressed: () => _goToAbout(context),
            child: const Text('AIFlow 알아보기'),
          ),
          TextButton(
            style: style,
            onPressed: () => _contactByEmail(context),
            child: const Text('도입 문의'),
          ),
        ],
      ),
    );
  }
}
