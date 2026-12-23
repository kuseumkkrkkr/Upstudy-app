import 'package:s11/shared/theme/app_colors.dart';
import 'package:flutter/material.dart';
import 'package:kakao_flutter_sdk_user/kakao_flutter_sdk_user.dart';

import 'package:s11/app/router.dart';
import 'package:s11/shared/services/api/api_client.dart';
import 'package:s11/shared/services/auth/auth_storage.dart';
import 'package:s11/shared/ui/student_density/student_density.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  _initKakaoSdk();

  final session = await _restoreStartupSession();

  runApp(
    AIFlowApp(initialToken: session.token, initialUsername: session.username),
  );
}

Future<_StartupSession> _restoreStartupSession() async {
  final storedToken = (await AuthStorage.instance.readToken())?.trim() ?? '';
  final storedUsername = (await AuthStorage.instance.readUsername())?.trim();
  if (storedToken.isEmpty) return const _StartupSession.signedOut();

  await ApiClient.instance.setToken(storedToken, username: storedUsername);
  try {
    final profile = await ApiClient.instance.getMyProfile().timeout(
      const Duration(seconds: 5),
    );
    final profileUsername = profile.username.trim();
    final displayName = profile.name.trim();
    final username = displayName.isNotEmpty
        ? displayName
        : profileUsername.isNotEmpty
        ? profileUsername
        : storedUsername;
    if (username != null && username.isNotEmpty) {
      await AuthStorage.instance.saveUsername(username);
    }
    return _StartupSession(token: storedToken, username: username);
  } on ApiException catch (error) {
    if (error.statusCode == 401 || error.statusCode == 403) {
      await ApiClient.instance.clearToken();
      return const _StartupSession.signedOut();
    }
    debugPrint('JWT validation failed without auth rejection: $error');
    return _StartupSession(token: storedToken, username: storedUsername);
  } catch (error) {
    debugPrint('JWT validation skipped: $error');
    return _StartupSession(token: storedToken, username: storedUsername);
  }
}

class _StartupSession {
  const _StartupSession({required this.token, this.username});

  const _StartupSession.signedOut() : token = '', username = null;

  final String token;
  final String? username;
}

void _initKakaoSdk() {
  const nativeAppKey = String.fromEnvironment(
    'KAKAO_NATIVE_APP_KEY',
    defaultValue: '',
  );
  const jsAppKey = String.fromEnvironment(
    'KAKAO_JAVASCRIPT_APP_KEY',
    defaultValue: '',
  );

  if (nativeAppKey.isEmpty && jsAppKey.isEmpty) {
    debugPrint(
      'Kakao login disabled: set KAKAO_NATIVE_APP_KEY or KAKAO_JAVASCRIPT_APP_KEY.',
    );
    return;
  }

  KakaoSdk.init(
    nativeAppKey: nativeAppKey.isNotEmpty ? nativeAppKey : jsAppKey,
    javaScriptAppKey: jsAppKey.isNotEmpty ? jsAppKey : nativeAppKey,
  );
}

class AIFlowApp extends StatelessWidget {
  const AIFlowApp({super.key, this.initialToken = '', this.initialUsername});

  final String initialToken;
  final String? initialUsername;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      debugShowCheckedModeBanner: false,
      title: 'AIFlow',
      theme: studentTheme(),
      initialRoute: initialToken.isNotEmpty
          ? AppRoutes.studentDashboard
          : AppRoutes.landing,
      routes: appRoutes(),
      onGenerateRoute: onGenerateAppRoute,
    );
  }
}

/// Every route and overlay inherits the same controls, including nested navigators.
ThemeData studentTheme() {
  const blue = AppColors.primary;
  const ink = StudentDensityTokens.ink;
  const line = BorderSide(color: AppColors.border);
  const corners = BorderRadius.all(Radius.circular(8));
  const control = RoundedRectangleBorder(borderRadius: corners);
  const panel = RoundedRectangleBorder(
    borderRadius: BorderRadius.all(Radius.circular(16)),
  );
  const field = OutlineInputBorder(borderRadius: corners, borderSide: line);
  final scheme = ColorScheme.fromSeed(seedColor: blue).copyWith(
    primary: blue,
    secondary: blue,
    onPrimary: Colors.white,
    onSecondary: Colors.white,
    onSurface: ink,
    surface: Colors.white,
    surfaceTint: Colors.transparent,
    primaryContainer: AppColors.tint,
    secondaryContainer: AppColors.tint,
    onPrimaryContainer: blue,
    onSecondaryContainer: blue,
    surfaceContainerLow: AppColors.background,
    surfaceContainerHighest: AppColors.background,
    surfaceContainer: AppColors.background,
    surfaceContainerHigh: const Color(0xffefefef),
    onSurfaceVariant: StudentDensityTokens.muted,
    outline: const Color(0xff767676),
    outlineVariant: AppColors.border,
  );
  const label = TextStyle(fontFamily: 'Noto Sans KR', fontWeight: FontWeight.w700, fontSize: 15);
  return ThemeData(
    useMaterial3: true,
    fontFamily: 'Noto Sans KR',
    colorScheme: scheme,
    scaffoldBackgroundColor: Colors.white,
    dividerColor: AppColors.border,
    appBarTheme: const AppBarTheme(
      backgroundColor: Colors.white,
      foregroundColor: ink,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
      titleTextStyle: TextStyle(
        fontFamily: 'Noto Sans KR',
        fontSize: 19,
        fontWeight: FontWeight.w800,
        color: ink,
      ),
      actionsIconTheme: IconThemeData(color: ink),
      shape: Border(bottom: line),
    ),
    cardTheme: const CardThemeData(
      margin: EdgeInsets.zero,
      color: Colors.white,
      elevation: 0,
      shape: RoundedRectangleBorder(borderRadius: corners, side: line),
    ),
    dialogTheme: const DialogThemeData(
      backgroundColor: Colors.white,
      shape: panel,
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: Colors.white,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
      ),
    ),
    inputDecorationTheme: const InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      contentPadding: EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      border: field,
      enabledBorder: field,
      focusedBorder: OutlineInputBorder(
        borderRadius: corners,
        borderSide: BorderSide(color: blue, width: 1.6),
      ),
    ),
    chipTheme: const ChipThemeData(
      backgroundColor: Colors.white,
      selectedColor: AppColors.tint,
      shape: control,
      side: line,
      checkmarkColor: blue,
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size(48, 50),
        shape: control,
        textStyle: label,
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        elevation: 0,
        backgroundColor: blue,
        foregroundColor: Colors.white,
        shape: control,
        textStyle: label,
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(shape: control, side: line, foregroundColor: ink, minimumSize: const Size(44, 46)),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(shape: control, foregroundColor: ink, minimumSize: const Size(44, 44)),
    ),
    tabBarTheme: const TabBarThemeData(
      labelColor: blue,
      indicatorColor: blue,
      unselectedLabelColor: StudentDensityTokens.muted,
    ),
    navigationBarTheme: const NavigationBarThemeData(
      backgroundColor: Colors.white,
      indicatorColor: AppColors.tint,
    ),
    listTileTheme: const ListTileThemeData(
      selectedColor: blue,
      selectedTileColor: AppColors.tint,
    ),
    progressIndicatorTheme: const ProgressIndicatorThemeData(
      color: blue,
      linearTrackColor: AppColors.tint,
    ),
  );
}
