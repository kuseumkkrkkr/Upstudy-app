/// Build-time switches for canary-only student demos.
abstract final class StudentFeatureFlags {
  /// 사전 개방 빌드에서 두 학습 기능만 노출한다.
  static const earlyAccess = bool.fromEnvironment(
    'LEARNINGMATE_EARLY_ACCESS',
    defaultValue: false,
  );
  static const servicesDemo = bool.fromEnvironment(
    'STUDENT_SERVICES_DEMO',
    defaultValue: false,
  );
  static const storeDemo = bool.fromEnvironment(
    'STUDENT_STORE_DEMO',
    defaultValue: false,
  );
}
