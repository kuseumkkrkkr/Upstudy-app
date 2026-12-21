import 'package:aiflow_notebook/notebook.dart' as nb;
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import 'package:s11/sessions/auth/ui/pages/login_page.dart';
import 'package:s11/sessions/auth/ui/pages/signup_page.dart';
import 'package:s11/sessions/auth/ui/widgets/auth_design.dart';
import 'package:s11/sessions/landing/ui/pages/landing_about_page.dart';

class LandingPage extends StatelessWidget {
  static const routeName = '/';
  static const _contactEmail = 'aiflow683@gmail.com';

  const LandingPage({super.key});

  void _goToSignup(BuildContext context) {
    Navigator.of(
      context,
      rootNavigator: true,
    ).push(MaterialPageRoute(builder: (_) => const SignupPage()));
  }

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
    final mobile = isAuthMobile(context);
    final form = Padding(
      padding: EdgeInsets.all(mobile ? 18 : 36),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (!mobile) const nb.IndexRule('STUDENT', end: '학생용'),
          if (!mobile) const SizedBox(height: 18),
          const Text(
            '학생 로그인',
            style: TextStyle(
              fontSize: 28,
              fontWeight: FontWeight.w900,
              letterSpacing: -1.2,
            ),
          ),
          const SizedBox(height: 8),
          const Text(
            '지난 학습을 이어가거나 새 단원을 시작하세요.',
            style: TextStyle(color: nb.pencil, fontSize: 14),
          ),
          const LoginPage(embedded: true),
          if (!useInlineSignupEntry(context))
            TextButton(
              onPressed: () => _goToSignup(context),
              child: const Text('새 계정 만들기'),
            ),
          if (const bool.fromEnvironment('AIFLOW_DUAL_WEB')) ...[
            const Divider(height: 24),
            Wrap(
              alignment: WrapAlignment.spaceEvenly,
              children: [
                TextButton.icon(
                  onPressed: () => launchUrl(
                    Uri.base.resolve('/teacher/'),
                    webOnlyWindowName: '_self',
                  ),
                  icon: const Icon(Icons.school_outlined, size: 18),
                  label: const Text('교사용 앱으로 이동'),
                ),
                TextButton.icon(
                  onPressed: () => launchUrl(
                    Uri.base.resolve('/parent/'),
                    webOnlyWindowName: '_self',
                  ),
                  icon: const Icon(Icons.family_restroom_outlined, size: 18),
                  label: const Text('학부모'),
                ),
              ],
            ),
          ],
        ],
      ),
    );
    final footer = Wrap(
      spacing: 12,
      children: [
        TextButton(
          onPressed: () => _goToAbout(context),
          child: const Text('서비스 소개'),
        ),
        TextButton(
          onPressed: () => _contactByEmail(context),
          child: const Text('문의하기'),
        ),
      ],
    );
    final cover = nb.NotebookCover(
      title: '수학 학습 노트',
      role: '학생 노트',
      compact: mobile,
      footer: footer,
    );
    return Scaffold(
      backgroundColor: const Color(0xffefefed),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: EdgeInsets.all(mobile ? 12 : 30),
            child: Container(
              constraints: BoxConstraints(maxWidth: mobile ? 480 : 1020),
              decoration: BoxDecoration(
                color: Colors.white,
                border: Border.all(color: nb.ink),
                boxShadow: const [
                  BoxShadow(color: nb.rule, offset: Offset(4, 4)),
                ],
              ),
              child: mobile
                  ? Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [cover, form, footer],
                    )
                  : IntrinsicHeight(
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Expanded(child: cover),
                          Expanded(child: form),
                        ],
                      ),
                    ),
            ),
          ),
        ),
      ),
    );
  }
}
