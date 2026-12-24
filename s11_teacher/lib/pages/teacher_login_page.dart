import 'package:url_launcher/url_launcher.dart';
import 'package:flutter/material.dart';
import '../services/api_client.dart';
import '../shared/theme/app_colors.dart';

class TeacherLoginPage extends StatefulWidget {
  final String? message;
  const TeacherLoginPage({super.key, this.message});

  @override
  State<TeacherLoginPage> createState() => _TeacherLoginPageState();
}

class _TeacherLoginPageState extends State<TeacherLoginPage> {
  final _formKey = GlobalKey<FormState>();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  bool _isLoading = false;
  bool _obscurePassword = true;
  String? _errorMessage;

  static const Color _primary = AppColors.primary;
  static const Color _mutedText = Color(0xff586475);

  @override
  void initState() {
    super.initState();
    _errorMessage = widget.message;
  }

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  Future<void> _login() async {
    if (_isLoading || !_formKey.currentState!.validate()) return;

    FocusScope.of(context).unfocus();
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      await ApiClient.instance.loginTeacher(
        _emailController.text.trim(),
        _passwordController.text,
      );
      if (mounted) {
        Navigator.pushReplacementNamed(context, '/');
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _errorMessage = _getErrorMessage(e);
        });
      }
    } finally {
      if (mounted) {
        setState(() {
          _isLoading = false;
        });
      }
    }
  }

  String _getErrorMessage(Object error) {
    final message = error.toString().toLowerCase();
    if (message.contains('unauthorized') ||
        message.contains('invalid') ||
        message.contains('credential')) {
      return '이메일 또는 비밀번호가 올바르지 않습니다.';
    }
    if (message.contains('network') ||
        message.contains('connection') ||
        message.contains('socket')) {
      return '네트워크 연결을 확인한 뒤 다시 시도해주세요.';
    }
    if (message.contains('timeout')) {
      return '서버 응답이 지연되고 있습니다. 잠시 후 다시 시도해주세요.';
    }
    return '로그인 중 오류가 발생했습니다. 다시 시도해주세요.';
  }

  String? _validateEmail(String? value) {
    if (value == null || value.trim().isEmpty) {
      return '이메일을 입력해주세요';
    }
    final emailRegex = RegExp(r'^[\w.-]+@[\w.-]+\.\w+$');
    if (!emailRegex.hasMatch(value.trim())) {
      return '올바른 이메일 형식을 입력해주세요';
    }
    return null;
  }

  String? _validatePassword(String? value) {
    if (value == null || value.isEmpty) {
      return '비밀번호를 입력해주세요';
    }
    if (value.length < 6) {
      return '비밀번호는 6자 이상이어야 합니다';
    }
    return null;
  }

  InputDecoration _inputDecoration({
    required String labelText,
    required String hintText,
    required IconData prefixIcon,
    Widget? suffixIcon,
  }) {
    OutlineInputBorder outline(Color color, [double width = 1]) =>
        OutlineInputBorder(
          borderRadius: const BorderRadius.all(Radius.circular(12)),
          borderSide: BorderSide(color: color, width: width),
        );
    return InputDecoration(
      labelText: labelText,
      hintText: hintText,
      prefixIcon: Icon(prefixIcon, color: _primary, size: 20),
      suffixIcon: suffixIcon,
      filled: true,
      fillColor: const Color(0xfff5f7fb),
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 18),
      border: outline(AppColors.border),
      enabledBorder: outline(AppColors.border),
      focusedBorder: outline(_primary, 1.5),
      errorBorder: outline(Colors.red.shade300),
      focusedErrorBorder: outline(Colors.red.shade400, 2),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: MediaQuery.sizeOf(context).width < 540
          ? Colors.white
          : AppColors.background,
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            final isWide =
                constraints.maxWidth >= 820 &&
                MediaQuery.textScalerOf(context).scale(16) < 21;
            final horizontalPadding = constraints.maxWidth < 480 ? 16.0 : 24.0;
            final verticalPadding = constraints.maxHeight < 720 ? 24.0 : 40.0;

            return SingleChildScrollView(
              padding: EdgeInsets.symmetric(
                horizontal: horizontalPadding,
                vertical: verticalPadding,
              ),
              child: ConstrainedBox(
                constraints: BoxConstraints(
                  minHeight: (constraints.maxHeight - verticalPadding * 2)
                      .clamp(0.0, double.infinity),
                ),
                child: Center(
                  child: ConstrainedBox(
                    constraints: BoxConstraints(maxWidth: isWide ? 980 : 460),
                    child: _buildLoginShell(context, isWide),
                  ),
                ),
              ),
            );
          },
        ),
      ),
    );
  }

  Widget _buildLoginShell(BuildContext context, bool isWide) {
    final shell = isWide
        ? SizedBox(
            height: 610,
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Expanded(flex: 5, child: _BrandPanel(compact: false)),
                Expanded(
                  flex: 6,
                  child: _buildFormPanel(context, compact: false),
                ),
              ],
            ),
          )
        : Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              _BrandPanel(compact: true),
              _buildFormPanel(context, compact: true),
            ],
          );

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: const BorderRadius.all(Radius.circular(12)),
        border: MediaQuery.sizeOf(context).width < 540
            ? null
            : Border.all(color: AppColors.border),
      ),
      clipBehavior: Clip.antiAlias,
      child: AutofillGroup(child: shell),
    );
  }

  Widget _buildFormPanel(BuildContext context, {required bool compact}) {
    final theme = Theme.of(context);

    Widget buildFormFields() {
      return Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            '교사 로그인',
            style: theme.textTheme.headlineSmall?.copyWith(
              color: AppColors.ink,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            '수업 자료와 학생 기록을 열어보세요.',
            style: theme.textTheme.bodyMedium?.copyWith(
              color: _mutedText,
              height: 1.4,
            ),
          ),
          const SizedBox(height: 28),
          if (_errorMessage != null) ...[
            _ErrorBanner(message: _errorMessage!),
            const SizedBox(height: 16),
          ],
          TextFormField(
            controller: _emailController,
            autofillHints: const [AutofillHints.username],
            keyboardType: TextInputType.emailAddress,
            textInputAction: TextInputAction.next,
            enabled: !_isLoading,
            decoration: _inputDecoration(
              labelText: '이메일',
              hintText: '이메일을 입력하세요',
              prefixIcon: Icons.email_outlined,
            ),
            validator: _validateEmail,
          ),
          const SizedBox(height: 16),
          TextFormField(
            controller: _passwordController,
            autofillHints: const [AutofillHints.password],
            obscureText: _obscurePassword,
            textInputAction: TextInputAction.done,
            enabled: !_isLoading,
            decoration: _inputDecoration(
              labelText: '비밀번호',
              hintText: '비밀번호를 입력하세요',
              prefixIcon: Icons.lock_outlined,
              suffixIcon: IconButton(
                tooltip: _obscurePassword ? '비밀번호 보기' : '비밀번호 숨기기',
                icon: Icon(
                  _obscurePassword
                      ? Icons.visibility_outlined
                      : Icons.visibility_off_outlined,
                  color: _mutedText,
                ),
                onPressed: _isLoading
                    ? null
                    : () {
                        setState(() {
                          _obscurePassword = !_obscurePassword;
                        });
                      },
              ),
            ),
            validator: _validatePassword,
            onFieldSubmitted: (_) => _login(),
          ),
          const SizedBox(height: 18),
          _LoginAction(
            label: '로그인',
            icon: Icons.arrow_forward_rounded,
            onTap: _isLoading ? null : _login,
            child: _isLoading
                ? const SizedBox(
                    height: 20,
                    width: 20,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                    ),
                  )
                : null,
          ),
          const SizedBox(height: 24),
          Wrap(
            alignment: WrapAlignment.center,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Text(
                '아직 계정이 없으신가요?',
                style: theme.textTheme.bodyMedium?.copyWith(color: _mutedText),
              ),
              TextButton(
                onPressed: _isLoading
                    ? null
                    : () {
                        Navigator.pushNamed(context, '/register');
                      },
                style: TextButton.styleFrom(
                  foregroundColor: _primary,
                  visualDensity: VisualDensity.compact,
                ),
                child: const Text(
                  '회원가입',
                  style: TextStyle(fontWeight: FontWeight.w700),
                ),
              ),
            ],
          ),
          if (const bool.fromEnvironment('AIFLOW_DUAL_WEB')) ...[
            const Divider(color: AppColors.border),
            TextButton.icon(
              onPressed: _isLoading
                  ? null
                  : () => launchUrl(
                      Uri.base.resolve('/'),
                      webOnlyWindowName: '_self',
                    ),
              icon: const Icon(Icons.menu_book_outlined, size: 19),
              label: const Text('학생용 앱으로 이동'),
            ),
          ],
        ],
      );
    }

    return Container(
      color: Colors.white,
      padding: EdgeInsets.all(compact ? 12 : 40),
      child: Form(
        key: _formKey,
        child: LayoutBuilder(
          builder: (context, constraints) {
            final fields = buildFormFields();
            if (!compact && constraints.hasBoundedHeight) {
              return SingleChildScrollView(
                physics: const ClampingScrollPhysics(),
                child: fields,
              );
            }
            return fields;
          },
        ),
      ),
    );
  }
}

class _BrandPanel extends StatelessWidget {
  const _BrandPanel({required this.compact});
  final bool compact;
  @override
  Widget build(BuildContext context) => Container(
    padding: compact
        ? const EdgeInsets.fromLTRB(12, 0, 12, 24)
        : const EdgeInsets.all(32),
    color: compact ? Colors.white : AppColors.surfaceMuted,
    child: Column(
      mainAxisSize: MainAxisSize.min,
      mainAxisAlignment: MainAxisAlignment.center,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Row(
          children: [
            Icon(Icons.functions_rounded, color: AppColors.primary, size: 27),
            SizedBox(width: 7),
            Flexible(
              child: Text(
                'AIFlow',
                style: TextStyle(
                  fontSize: 23,
                  fontWeight: FontWeight.w800,
                  color: AppColors.ink,
                ),
              ),
            ),
          ],
        ),
        if (!compact) ...[
          const SizedBox(height: 28),
          const Text(
            '수업 준비부터\n학습 기록까지',
            style: TextStyle(
              fontWeight: FontWeight.w800,
              fontSize: 30,
              height: 1.35,
              color: AppColors.ink,
            ),
          ),
          const SizedBox(height: 14),
          const Text(
            '시험지를 만들고 학생별 제출 현황을 확인하세요.',
            style: TextStyle(height: 1.55),
          ),
        ],
      ],
    ),
  );
}

class _ErrorBanner extends StatelessWidget {
  const _ErrorBanner({required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.red.shade50,
        borderRadius: const BorderRadius.all(Radius.circular(12)),
        border: Border.all(color: Colors.red.shade200),
      ),
      child: Row(
        children: [
          Icon(Icons.error_outline, color: Colors.red.shade700, size: 22),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              message,
              style: TextStyle(
                color: Colors.red.shade700,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// 로그인 화면의 핵심 동작을 일관된 캡슐형 버튼으로 표시한다.
/// [onTap]이 null이면 비활성화하고 [child]가 있으면 진행 상태로 대체한다.
class _LoginAction extends StatelessWidget {
  const _LoginAction({
    required this.label,
    required this.icon,
    required this.onTap,
    this.child,
  });

  final String label;
  final IconData icon;
  final VoidCallback? onTap;
  final Widget? child;

  @override
  Widget build(BuildContext context) {
    return Opacity(
      opacity: onTap == null ? 0.48 : 1,
      child: Material(
        color: AppColors.primary,
        borderRadius: const BorderRadius.all(Radius.circular(12)),
        child: InkWell(
          onTap: onTap,
          borderRadius: const BorderRadius.all(Radius.circular(12)),
          child: Container(
            height: 56,
            padding: const EdgeInsets.symmetric(horizontal: 18),
            decoration: BoxDecoration(
              borderRadius: const BorderRadius.all(Radius.circular(12)),
            ),
            child:
                child ??
                Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(icon, size: 20, color: Colors.white),
                    const SizedBox(width: 10),
                    Text(
                      label,
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 15,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ],
                ),
          ),
        ),
      ),
    );
  }
}
