import 'package:flutter/material.dart';

/// AIFlow 앱 전역 색상 상수.
///
/// 기존에 50+ 파일에 하드코딩되어 있던 색상들을 중앙 집중화합니다.
/// 변경 시 이 파일만 수정하면 전체 앱에 반영됩니다.
class AppColors {
  AppColors._();

  static const primary = Color(0xff2457eb);
  static const primaryLight = Color(0xff6087ff);
  static const tint = Color(0xffeef3ff);
  static const border = Color(0xffdce2ed);
  static const background = Color(0xfff7f9fd);
  static const headerGreen = primary;
  static const cardBg = Colors.white;

  /// 모달 오버레이 반투명 검정 (기존 Colors.black.withValues(alpha: 0.35))
  static Color get modalOverlay => Colors.black.withValues(alpha: 0.35);

  /// 에러/경고 색상
  static const Color error = Colors.red;

  /// 성공/확인 색상
  static const Color success = Colors.green;
}
