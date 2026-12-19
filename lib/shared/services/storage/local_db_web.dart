import 'dart:convert';

import 'package:crypto/crypto.dart';
import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:s11/shared/services/api/api_client.dart';
import 'local_db.dart';

class LocalDbWeb implements LocalDb {
  LocalDbWeb();

  final ApiClient _api = ApiClient.instance;
  // Never reuse an unscoped fallback from another account on shared devices.
  Future<String> _cacheKey(String key) async {
    try {
      final token = await _api.requireToken();
      return 'web_db::${sha256.convert(utf8.encode(token))}::$key';
    } on ApiException {
      return 'web_db::guest::$key';
    }
  }

  @override
  Future<String?> getString(String key) async {
    final cacheKey = await _cacheKey(key);
    try {
      final remote = await _api.getUserStorage(key);
      if (remote != null) return remote;
    } on ApiException catch (error) {
      // Missing keys are expected on first load; treat as cache miss.
      if (kDebugMode && error.statusCode != 404) {
        debugPrint('LocalDbWeb.getString failed: $error');
      }
    } catch (error) {
      if (kDebugMode) {
        debugPrint('LocalDbWeb.getString failed: $error');
      }
    }
    return (await SharedPreferences.getInstance()).getString(cacheKey);
  }

  @override
  Future<void> setString(String key, String value) async {
    final cacheKey = await _cacheKey(key);
    try {
      await _api.setUserStorage(key, value);
    } catch (error) {
      if (kDebugMode) {
        debugPrint('LocalDbWeb.setString failed: $error');
      }
    }
    await (await SharedPreferences.getInstance()).setString(cacheKey, value);
  }

  @override
  Future<void> delete(String key) async {
    final cacheKey = await _cacheKey(key);
    try {
      await _api.deleteUserStorage(key);
    } catch (error) {
      if (kDebugMode) {
        debugPrint('LocalDbWeb.delete failed: $error');
      }
    }
    await (await SharedPreferences.getInstance()).remove(cacheKey);
  }
}

LocalDb createLocalDbImpl() => LocalDbWeb();
