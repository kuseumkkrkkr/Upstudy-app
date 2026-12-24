import 'dart:convert';
import 'package:crypto/crypto.dart';
import 'package:web/web.dart' as web;

// Use the same session boundary as the signed-in reader, never a shared
// fallback key. The scratchpad is private to this tab and login.
String? noteTabKey() {
  try {
    final local = web.window.localStorage;
    final raw =
        local.getItem('flutter.auth.jwt') ?? local.getItem('flutter.jwt_token');
    if (raw == null) return null;
    final token = jsonDecode(raw);
    if (token is! String || token.isEmpty) return null;
    return 'notes:1:${sha256.convert(utf8.encode(token))}';
  } catch (_) {
    return null;
  }
}

String? readNoteTab(String key) => web.window.sessionStorage.getItem(key);
void writeNoteTab(String key, String value) =>
    web.window.sessionStorage.setItem(key, value);
