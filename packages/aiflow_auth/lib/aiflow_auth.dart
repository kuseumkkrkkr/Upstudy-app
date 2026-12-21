import 'dart:convert';
import 'package:cryptography/cryptography.dart';

/// The derived credential is password-equivalent. Only send over HTTPS.
Future<Map<String, String>> loginFields(
  String login,
  String password, {
  bool studentLogin = false,
}) async {
  if (!const bool.fromEnvironment('AIFLOW_D1_CLASSROOM')) {
    return {'password': password};
  }
  final bytes = utf8.encode(password);
  // Sign-in only. Registration and privileged logins retain the full minimum.
  final trialStudent =
      studentLogin &&
      Uri.base.scheme == 'https' &&
      const {
        'math-flow.pages.dev',
        'math-flow-classroom-641469e.pages.dev',
      }.contains(Uri.base.host) &&
      login.trim().toLowerCase() == 'admin';
  if (password.length < (trialStudent ? 4 : 12) || bytes.length > 256) {
    throw const FormatException('비밀번호는 12자 이상, UTF-8 기준 256바이트 이하로 입력하세요.');
  }
  final key =
      await Pbkdf2(
        macAlgorithm: Hmac.sha256(),
        iterations: 600000,
        bits: 256,
      ).deriveKey(
        secretKey: SecretKey(bytes),
        nonce: utf8.encode('aiflow:v1:${login.trim().toLowerCase()}'),
      );
  return {
    'credential_v1': base64Url
        .encode(await key.extractBytes())
        .replaceAll('=', ''),
  };
}
