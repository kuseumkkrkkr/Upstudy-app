import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import 'package:s11/shared/services/math_lab.dart';
import 'package:s11/sessions/auth/ui/pages/login_page.dart';
import 'package:s11/sessions/auth/ui/pages/signup_page.dart';
import 'package:s11/sessions/auth/ui/widgets/auth_design.dart';
import 'package:s11/sessions/landing/ui/pages/landing_about_page.dart';

class LandingPage extends StatelessWidget {
  static const routeName = '/';
  static const _contactEmail = 'aiflow683@gmail.com';

  const LandingPage({super.key});

  void _goToLogin(BuildContext context) {
    showDialog<void>(
      context: context,
      useRootNavigator: true,
      barrierDismissible: true,
      barrierColor: Colors.black.withValues(alpha: .46),
      builder: (_) => const Dialog(
        backgroundColor: Colors.transparent,
        insetPadding: EdgeInsets.symmetric(horizontal: 14, vertical: 20),
        child: LoginPage(asDialog: true),
      ),
    );
  }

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
    final inlineSignup = useInlineSignupEntry(context);
    final story = _LandingStory(
      onAbout: () => _goToAbout(context),
      onContact: () => _contactByEmail(context),
    );
    final entry = _LandingEntry(
      onLogin: () => _goToLogin(context),
      onSignup: () => _goToSignup(context),
      showSignupButton: !inlineSignup,
    );

    final padding = mobile ? 16.0 : 28.0;
    return Scaffold(
      backgroundColor: AuthDesignTokens.canvas,
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            return SingleChildScrollView(
              padding: EdgeInsets.all(padding),
              child: ConstrainedBox(
                constraints: BoxConstraints(
                  minHeight: (constraints.maxHeight - 2 * padding).clamp(
                    0.0,
                    double.infinity,
                  ),
                ),
                child: Center(
                  child: Container(
                    constraints: BoxConstraints(
                      maxWidth: mobile ? 480 : AuthDesignTokens.contentMaxWidth,
                    ),
                    decoration: BoxDecoration(
                      color: AuthDesignTokens.surface,
                      borderRadius: BorderRadius.circular(28),
                      boxShadow: const [
                        BoxShadow(
                          color: Color(0x14000000),
                          blurRadius: 36,
                          offset: Offset(0, 14),
                        ),
                      ],
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: mobile
                        ? entry
                        : IntrinsicHeight(
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                Expanded(flex: 11, child: story),
                                Expanded(flex: 9, child: entry),
                              ],
                            ),
                          ),
                  ),
                ),
              ),
            );
          },
        ),
      ),
    );
  }
}

class _LandingStory extends StatelessWidget {
  const _LandingStory({required this.onAbout, required this.onContact});

  final VoidCallback onAbout;
  final VoidCallback onContact;

  @override
  Widget build(BuildContext context) {
    final wide = MediaQuery.sizeOf(context).width >= 1060;
    return ColoredBox(
      color: AuthDesignTokens.darkSurface,
      child: Padding(
        padding: EdgeInsets.all(wide ? 48 : 28),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            const _LandingBrand(light: true),
            const SizedBox(height: 48),
            Text(
              '오늘의 문제부터\n다음 복습까지',
              style: TextStyle(
                fontSize: wide ? 48 : 34,
                height: 1.24,
                letterSpacing: -1.8,
                color: Colors.white,
                fontWeight: FontWeight.w800,
              ),
            ),
            const SizedBox(height: 16),
            const Text(
              '문제를 풀고 필기를 남기면, 학습 기록을 보며 다시 풀 문제를 고를 수 있어요.',
              style: TextStyle(color: Colors.white70, height: 1.65),
            ),
            const SizedBox(height: 28),
            const SizedBox(
              height: 130,
              width: double.infinity,
              child: CustomPaint(painter: _GraphPainter()),
            ),
            const SizedBox(height: 32),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                _DarkLinkButton(label: 'AIFlow 알아보기', onPressed: onAbout),
                _DarkLinkButton(label: '도입 문의', onPressed: onContact),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _LandingEntry extends StatelessWidget {
  const _LandingEntry({
    required this.onLogin,
    required this.onSignup,
    required this.showSignupButton,
  });

  final VoidCallback onLogin;
  final VoidCallback onSignup;
  final bool showSignupButton;

  @override
  Widget build(BuildContext context) {
    final mobile = isAuthMobile(context);
    return Container(
      color: AuthDesignTokens.surface,
      padding: EdgeInsets.all(mobile ? 20 : 32),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          if (mobile) ...[
            const _LandingBrand(light: false),
            const SizedBox(height: 22),
          ],
          Text(
            '학생 로그인',
            style: TextStyle(
              color: AuthDesignTokens.ink,
              fontSize: mobile ? 27 : 32,
              letterSpacing: -1.4,
              fontWeight: FontWeight.w900,
            ),
          ),
          const SizedBox(height: 8),
          const Text(
            '교재로 개념을 익히고 코스에서 실력을 확인해요.',
            style: TextStyle(
              color: AuthDesignTokens.muted,
              fontSize: 14,
              height: 1.5,
            ),
          ),
          if (mobile)
            const LoginPage(embedded: true)
          else ...[
            const SizedBox(height: 32),
            AuthPrimaryButton(label: '로그인', onPressed: onLogin),
            if (showSignupButton) ...[
              const SizedBox(height: 10),
              OutlinedButton(
                onPressed: onSignup,
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(double.infinity, 50),
                  foregroundColor: AuthDesignTokens.ink,
                  side: const BorderSide(color: AuthDesignTokens.line),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(16),
                  ),
                  textStyle: Theme.of(
                    context,
                  ).textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w800),
                ),
                child: const Text('새 계정 만들기'),
              ),
            ],
          ],
          if (!mobile && showMathLab) ...[
            const SizedBox(height: 10),
            TextButton.icon(
              onPressed: () => openMathLab(),
              icon: const Icon(Icons.auto_graph_rounded),
              label: const Text('로그인 없이 수학 실험실 체험하기'),
              style: TextButton.styleFrom(
                foregroundColor: const Color(0xFF00684F),
              ),
            ),
          ],
          if (const bool.fromEnvironment('AIFLOW_DUAL_WEB')) ...[
            const SizedBox(height: 24),
            const Divider(color: AuthDesignTokens.line),
            TextButton.icon(
              onPressed: () => launchUrl(
                Uri.base.resolve('/teacher/'),
                webOnlyWindowName: '_self',
              ),
              icon: const Icon(Icons.school_outlined, size: 19),
              label: const Text('교사용 앱으로 이동'),
              style: TextButton.styleFrom(
                foregroundColor: AuthDesignTokens.ink,
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _LandingBrand extends StatelessWidget {
  const _LandingBrand({required this.light});

  final bool light;

  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      Container(
        width: 40,
        height: 40,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: light ? Colors.white : AuthDesignTokens.ink,
          borderRadius: BorderRadius.circular(14),
        ),
        child: Text(
          'A',
          style: TextStyle(
            color: light ? AuthDesignTokens.ink : Colors.white,
            fontWeight: FontWeight.w900,
          ),
        ),
      ),
      const SizedBox(width: 11),
      Text(
        'AIFlow',
        style: TextStyle(
          color: light ? Colors.white : AuthDesignTokens.ink,
          fontSize: 18,
          fontWeight: FontWeight.w900,
        ),
      ),
    ],
  );
}

class _DarkLinkButton extends StatelessWidget {
  const _DarkLinkButton({required this.label, required this.onPressed});

  final String label;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => OutlinedButton(
    onPressed: onPressed,
    style: OutlinedButton.styleFrom(
      minimumSize: const Size(0, 44),
      foregroundColor: Colors.white,
      side: const BorderSide(color: Colors.white24),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(999)),
    ),
    child: Text(label),
  );
}

class _GraphPainter extends CustomPainter {
  const _GraphPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final grid = Paint()..color = Colors.white10;
    for (double x = 0; x <= size.width; x += 24) {
      canvas.drawLine(Offset(x, 0), Offset(x, size.height), grid);
    }
    for (double y = 5; y < size.height; y += 24) {
      canvas.drawLine(Offset(0, y), Offset(size.width, y), grid);
    }
    final curve = Path()
      ..moveTo(0, 110)
      ..cubicTo(size.width * .3, 110, size.width * .7, 20, size.width, 20);
    final ink = Paint()
      ..color = const Color(0xFF9CE8CA)
      ..strokeWidth = 3;
    canvas.drawPath(curve, ink..style = PaintingStyle.stroke);
    canvas.drawCircle(
      size.center(Offset.zero),
      7,
      ink..style = PaintingStyle.fill,
    );
    canvas.drawCircle(
      size.center(Offset.zero),
      14,
      Paint()..color = const Color(0x339CE8CA),
    );
  }

  @override
  bool shouldRepaint(_GraphPainter oldDelegate) => false;
}
