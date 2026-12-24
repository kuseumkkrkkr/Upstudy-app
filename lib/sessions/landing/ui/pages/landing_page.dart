import 'package:s11/shared/theme/app_colors.dart';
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
    final form = ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 460),
      child: Container(
        decoration: BoxDecoration(
          color: Colors.white,
          border: mobile ? null : Border.all(color: AppColors.border),
          borderRadius: BorderRadius.circular(16),
        ),
        padding: EdgeInsets.symmetric(
          horizontal: mobile ? 20 : 28,
          vertical: 22,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const StudentSignInTitle(),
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
    final account = Column(
      mainAxisSize: MainAxisSize.min,
      children: [form, footer],
    );
    return Scaffold(
      backgroundColor: mobile ? Colors.white : AppColors.background,
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: EdgeInsets.symmetric(
              vertical: 12,
              horizontal: mobile ? 0 : 24,
            ),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 1020),
              child: mobile
                  ? account
                  : Row(
                      children: [
                        Expanded(
                          child: Container(
                            height: 520,
                            decoration: BoxDecoration(
                              color: AppColors.tint,
                              borderRadius: BorderRadius.circular(16),
                            ),
                            child: CustomPaint(
                              painter: const _Parabola(),
                              child: const Padding(
                                padding: EdgeInsets.all(32),
                                child: Text(
                                  '이차함수의 그래프',
                                  style: TextStyle(
                                    fontSize: 16,
                                    color: AppColors.primary,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 20),
                        Flexible(flex: 1, child: account),
                      ],
                    ),
            ),
          ),
        ),
      ),
    );
  }
}

/// The curve and its highlighted vertex share the same coordinate system.
class _Parabola extends CustomPainter {
  const _Parabola();
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final pen = Paint()..color = const Color(0xffb9c9f1);
    for (double x = 24; x < w - 12; x += 22) {
      for (double y = 88; y < h - 14; y += 22) {
        canvas.drawCircle(Offset(x, y), 1, pen);
      }
    }
    pen
      ..color = const Color(0xff7283a9)
      ..strokeWidth = 1.2;
    canvas.drawLine(Offset(w * .35, 96), Offset(w * .35, h - 30), pen);
    canvas.drawLine(Offset(20, h * .62), Offset(w - 20, h * .62), pen);
    final vertex = Offset(w * .55, h * .76);
    final path = Path()
      ..moveTo(w * .18, h * .28)
      ..quadraticBezierTo(vertex.dx, h * 1.24, w * .92, h * .28);
    pen
      ..color = AppColors.primary
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3;
    canvas.drawPath(path, pen);
    canvas.drawCircle(vertex, 6, pen..style = PaintingStyle.fill);
    final formula = TextPainter(
      text: const TextSpan(
        text: 'y = (x − 2)² − 1',
        style: TextStyle(
          color: AppColors.primary,
          fontSize: 20,
          fontWeight: FontWeight.w700,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    formula.paint(
      canvas,
      Offset(vertex.dx - formula.width / 2, vertex.dy + 18),
    );
  }

  @override
  bool shouldRepaint(_Parabola oldDelegate) => false;
}
