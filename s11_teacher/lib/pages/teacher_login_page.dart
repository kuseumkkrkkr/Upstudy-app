import 'package:flow_ui/entry.dart';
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

  static const Color _mutedText = Color(0xFF71717A);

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
    if (error is TeacherLoginFailure) {
      return switch (error.status) {
        400 || 401 || 403 => '이메일 또는 비밀번호를 확인해 주세요.',
        429 => '요청이 많아요. 잠시 후 다시 시도해 주세요.',
        _ => '교사 로그인 서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.',
      };
    }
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
    final emailRegex = RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$');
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
          borderRadius: BorderRadius.circular(16),
          borderSide: BorderSide(color: color, width: width),
        );
    return InputDecoration(
      labelText: labelText,
      hintText: hintText,
      prefixIcon: Icon(prefixIcon, color: _primary, size: 20),
      suffixIcon: suffixIcon,
      filled: true,
      fillColor: const Color(0xFFF6F6F7),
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
    final theme = Theme.of(context);
    return FlowEntry(
      teacher: true,
      form: Form(
        key: _formKey,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const SizedBox(height: 20),
            if (_errorMessage != null) ...[
              _ErrorBanner(message: _errorMessage!),
              const SizedBox(height: 16),
            ],
            TextFormField(
              controller: _emailController,
              autocorrect: false,
              enableSuggestions: false,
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
              autocorrect: false,
              enableSuggestions: false,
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
                  style: theme.textTheme.bodyMedium?.copyWith(
                    color: _mutedText,
                  ),
                ),
                TextButton(
                  onPressed: _isLoading
                      ? null
                      : () {
                          Navigator.pushNamed(context, '/register');
                        },
                  style: TextButton.styleFrom(
                    foregroundColor: _primary,
                    minimumSize: const Size(0, 48),
                  ),
                  child: const Text(
                    '회원가입',
                    style: TextStyle(fontWeight: FontWeight.w700),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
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
        borderRadius: BorderRadius.circular(8),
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
        color: const Color(0xFF111113),
        borderRadius: BorderRadius.circular(18),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(18),
          child: Container(
            height: 56,
            padding: const EdgeInsets.symmetric(horizontal: 18),
            decoration: BoxDecoration(borderRadius: BorderRadius.circular(18)),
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
