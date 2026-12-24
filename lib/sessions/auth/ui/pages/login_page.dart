import 'package:s11/shared/theme/app_colors.dart';
import 'package:s11/shared/services/math_lab.dart';
import "package:flutter/material.dart";

import 'package:s11/shared/services/api/api_client.dart';
import 'package:s11/shared/services/api/auth_service.dart';
import 'package:s11/shared/services/api/student_facing_api_error.dart';
import 'package:s11/shared/services/auth/kakao_login_service.dart';
import 'package:s11/sessions/student_dashboard/session/main_student_page.dart';
import 'package:s11/sessions/auth/ui/pages/signup_page.dart';
import 'package:s11/sessions/auth/ui/widgets/auth_design.dart';

class LoginPage extends StatefulWidget {
  static const routeName = '/login';
  const LoginPage({
    super.key,
    this.asDialog = false,
    this.embedded = false,
    this.initialUsername,
    this.initialPassword,
  });

  /// Dialog로 사용할 때 모달 형태로 렌더링합니다.
  final bool asDialog;

  /// 랜딩 화면 안에 로그인 폼만 직접 표시할 때 사용합니다.
  final bool embedded;
  final String? initialUsername;
  final String? initialPassword;

  @override
  State<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends State<LoginPage> {
  final _formKey = GlobalKey<FormState>();
  final _idController = TextEditingController();
  final _pwController = TextEditingController();
  final KakaoLoginService _kakaoLoginService = KakaoLoginService();
  bool _loading = false;
  bool _passwordObscured = true;
  String? _errorText;

  /// 필요한 변수는 미리보기용 아이디와 비밀번호다.
  /// 작동 원리는 초기값이 있을 때만 폼 컨트롤러에 넣어 네트워크 없이 시안 상태를 재현하는 것이다.
  @override
  void initState() {
    super.initState();
    _idController.text = widget.initialUsername ?? '';
    _pwController.text = widget.initialPassword ?? '';
  }

  @override
  void dispose() {
    _idController.dispose();
    _pwController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_loading || !_formKey.currentState!.validate()) return;
    setState(() {
      _loading = true;
      _errorText = null;
    });
    try {
      final token = await AuthService().login(
        username: _idController.text.trim(),
        password: _pwController.text,
      );
      await ApiClient.instance.setToken(
        token,
        username: _idController.text.trim(),
      );
      if (!mounted) return;
      final navigator = Navigator.of(context, rootNavigator: true);
      navigator.pushAndRemoveUntil(
        MaterialPageRoute(
          builder: (_) => MainStudentPage(username: _idController.text.trim()),
        ),
        (route) => false,
      );
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _errorText =
            error is ApiException &&
                const {400, 401, 422}.contains(error.statusCode)
            ? '아이디와 비밀번호를 다시 확인해 주세요.'
            : studentFacingApiError(error, fallback: '로그인을 완료하지 못했어요.');
      });
    } finally {
      if (mounted) {
        setState(() {
          _loading = false;
        });
      }
    }
  }

  Future<void> _loginWithKakao() async {
    setState(() {
      _loading = true;
      _errorText = null;
    });
    try {
      final result = await _kakaoLoginService.signIn();
      await ApiClient.instance.setToken(
        result.token,
        username: result.displayName,
      );
      if (!mounted) return;
      final navigator = Navigator.of(context, rootNavigator: true);
      navigator.pushAndRemoveUntil(
        MaterialPageRoute(
          builder: (_) => MainStudentPage(username: result.displayName),
        ),
        (route) => false,
      );
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _errorText = studentFacingApiError(
          error,
          fallback: '카카오 로그인을 완료하지 못했어요.',
        );
      });
    } finally {
      if (mounted) {
        setState(() {
          _loading = false;
        });
      }
    }
  }

  /// 필요한 변수는 현재 인증 화면 문맥, 비밀번호 표시 상태와 로딩 상태다.
  /// 작동 원리는 일반 로그인 화면처럼 입력·로그인·간편 로그인을 순서대로
  /// 제공하고, 비밀번호 표시 여부만 화면 내부 상태로 전환하는 것이다.
  Widget _buildFormContents(BuildContext context) {
    final showInlineSignup = !widget.embedded || useInlineSignupEntry(context);
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (_errorText != null) ...[
          Semantics(
            liveRegion: true,
            child: Padding(
              padding: const EdgeInsets.only(top: 12),
              child: Text(
                _errorText!,
                style: TextStyle(
                  color: Theme.of(context).colorScheme.error,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ),
          const SizedBox(height: 12),
        ],
        SizedBox(height: isAuthMobile(context) ? 16 : 28),
        TextFormField(
          controller: _idController,
          readOnly: _loading,
          autofillHints: const [AutofillHints.username],
          autocorrect: false,
          enableSuggestions: false,
          textInputAction: TextInputAction.next,
          decoration: _authInputDecoration('아이디 또는 이메일'),
          validator: (value) =>
              (value == null || value.trim().isEmpty) ? '아이디를 입력하세요' : null,
        ),
        SizedBox(height: isAuthMobile(context) ? 12 : 16),
        TextFormField(
          controller: _pwController,
          readOnly: _loading,
          autofillHints: const [AutofillHints.password],
          autocorrect: false,
          enableSuggestions: false,
          onFieldSubmitted: (_) {
            if (!_loading) _submit();
          },
          decoration: _authInputDecoration('비밀번호').copyWith(
            suffixIcon: IconButton(
              tooltip: _passwordObscured ? '비밀번호 표시' : '비밀번호 숨기기',
              onPressed: () => setState(() {
                _passwordObscured = !_passwordObscured;
              }),
              icon: Icon(
                _passwordObscured
                    ? Icons.visibility_outlined
                    : Icons.visibility_off_outlined,
              ),
            ),
          ),
          obscureText: _passwordObscured,
          validator: (value) =>
              (value == null || value.isEmpty) ? '비밀번호를 입력하세요' : null,
        ),
        SizedBox(height: isAuthMobile(context) ? 16 : 24),
        AuthPrimaryButton(label: '로그인', onPressed: _submit, loading: _loading),
        SizedBox(height: isAuthMobile(context) ? 12 : 18),
        const Row(
          children: [
            Expanded(child: Divider(color: Color(0xFFE5E5E7))),
            Padding(
              padding: EdgeInsets.symmetric(horizontal: 12),
              child: Text(
                '또는',
                style: TextStyle(fontSize: 11, color: AuthDesignTokens.muted),
              ),
            ),
            Expanded(child: Divider(color: Color(0xFFE5E5E7))),
          ],
        ),
        SizedBox(height: isAuthMobile(context) ? 12 : 18),
        if (!showMathLab &&
            (const String.fromEnvironment(
                  'KAKAO_JAVASCRIPT_APP_KEY',
                ).isNotEmpty ||
                const String.fromEnvironment(
                  'KAKAO_NATIVE_APP_KEY',
                ).isNotEmpty))
          ElevatedButton.icon(
            onPressed: _loading ? null : _loginWithKakao,
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.background,
              foregroundColor: Colors.black,
              padding: const EdgeInsets.symmetric(vertical: 14),
              elevation: 0,
              minimumSize: const Size(double.infinity, 50),
              shape: RoundedRectangleBorder(
                borderRadius: const BorderRadius.all(Radius.circular(10)),
              ),
            ),
            icon: _loading
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: Colors.black,
                    ),
                  )
                : const Icon(Icons.chat_bubble_outline),
            label: Text(_loading ? '' : '카카오로 계속하기'),
          ),
        if (showMathLab)
          OutlinedButton.icon(
            onPressed: _loading ? null : () => openMathLab(),
            icon: const Icon(Icons.auto_graph_rounded),
            label: const Text('로그인 없이 수학 실험실 체험하기'),
          ),
        if (showInlineSignup) ...[
          SizedBox(height: isAuthMobile(context) ? 10 : 12),
          TextButton(
            onPressed: _loading
                ? null
                : () {
                    Navigator.of(context, rootNavigator: true).push(
                      MaterialPageRoute(builder: (_) => const SignupPage()),
                    );
                  },
            style: TextButton.styleFrom(
              backgroundColor: Colors.white,
              foregroundColor: Colors.black,
              padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 16),
              shape: RoundedRectangleBorder(
                borderRadius: const BorderRadius.all(Radius.circular(10)),
                side: const BorderSide(color: AuthDesignTokens.line),
              ),
            ),
            child: const Text('처음 오셨나요? 회원가입'),
          ),
          SizedBox(height: isAuthMobile(context) ? 0 : 12),
        ],
      ],
    );
  }

  /// 필요한 변수는 필드 레이블이다.
  /// 작동 원리는 모든 인증 필드에 16px 모서리와 흑백 포커스 테두리를 공유하는 것이다.
  InputDecoration _authInputDecoration(String label) =>
      authInputDecoration(label);

  @override
  Widget build(BuildContext context) {
    final form = AutofillGroup(
      child: Form(key: _formKey, child: _buildFormContents(context)),
    );
    if (widget.embedded)
      return Material(color: Colors.transparent, child: form);
    final content = Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(16),
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxWidth: 460,
          maxHeight:
              MediaQuery.sizeOf(context).height * (widget.asDialog ? .88 : 1.0),
        ),
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: [const StudentSignInTitle(), form],
          ),
        ),
      ),
    );
    if (widget.asDialog) return content;
    return Scaffold(
      body: SafeArea(child: Center(child: content)),
    );
  }
}

class StudentSignInTitle extends StatelessWidget {
  const StudentSignInTitle({super.key});
  @override
  Widget build(BuildContext context) => const Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Row(
        children: [
          Icon(Icons.functions_rounded, size: 28, color: AppColors.primary),
          SizedBox(width: 6),
          Text(
            'AIFlow',
            style: TextStyle(
              fontSize: 23,
              fontWeight: FontWeight.w900,
              letterSpacing: -.6,
            ),
          ),
          Spacer(),
          DecoratedBox(
            decoration: BoxDecoration(
              color: AppColors.tint,
              borderRadius: BorderRadius.all(Radius.circular(6)),
            ),
            child: Padding(
              padding: EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              child: Text(
                '학생용',
                style: TextStyle(
                  fontSize: 13,
                  color: AppColors.primary,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ),
        ],
      ),
      SizedBox(height: 24),
      Text(
        '학생 로그인',
        style: TextStyle(
          fontSize: 28,
          fontWeight: FontWeight.w900,
          letterSpacing: -1,
        ),
      ),
      SizedBox(height: 6),
      Text(
        '지난 학습을 이어가세요.',
        style: TextStyle(color: AuthDesignTokens.muted, fontSize: 15),
      ),
    ],
  );
}
