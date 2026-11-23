import 'package:flutter/material.dart';

import 'package:s11/sessions/auth/ui/pages/login_page.dart';
import 'package:s11/sessions/auth/ui/pages/profile_page.dart';
import 'package:s11/sessions/auth/ui/pages/signup_page.dart';
import 'package:s11/sessions/landing/ui/pages/student_tutorial_page.dart';
import 'package:s11/sessions/landing/ui/pages/landing_page.dart';
import 'package:s11/sessions/settings/ui/pages/settings_page.dart';
import 'package:s11/sessions/student_dashboard/session/main_student_page.dart';
import 'package:s11/sessions/student_dashboard/ui/pages/activity_history_page.dart';
import 'package:s11/sessions/student_dashboard/ui/pages/student_achievements_page.dart';
import 'package:s11/sessions/student_dashboard/ui/pages/restriction_mode_page.dart';
import 'package:s11/sessions/student_dashboard/ui/modals/rating_detail_modal.dart';
import 'package:s11/shared/services/api/api_client.dart';
import 'package:s11/sessions/tryout_solve/ui/pages/flow_view_page.dart';
import 'package:s11/sessions/tryout_solve/ui/pages/shared_flow_view_page.dart';
import 'package:s11/sessions/tryout_solve/legacy_entry/tryout.dart';
import 'package:s11/sessions/exam_paper/session/exam_paper_page.dart';

import 'package:s11/features/student_runtime/student_runtime.dart';
import 'package:s11/features/level_test/level_test.dart';
import 'package:s11/features/student_schedule/student_schedule.dart';
import 'package:s11/features/wrong_answer/wrong_answer.dart';
import 'package:s11/sessions/review_course/review_course.dart';
import 'package:s11/features/group_study/group_study.dart';
import 'package:s11/features/arena/arena_page.dart';
import 'package:s11/sessions/graph_tools/session/jsx_graph_page.dart';
import 'package:s11/sessions/learning_tools/ui/pages/server_chat_page.dart';
import 'package:s11/sessions/learning_tools/ui/pages/student_learning_tools_page.dart';
import 'package:s11/sessions/learning_tools/ui/pages/focus_mode_page.dart';
import 'package:s11/sessions/course/ui/course_catalog_page.dart';
import 'package:s11/sessions/friend/friend.dart';
import 'package:s11/sessions/marketplace/ui/pages/marketplace_page.dart';
import 'package:s11/sessions/textbook/ui/pages/docx_box.dart' as docx;
import 'package:s11/features/textbook/session/textbook_editor_page.dart'
    as textbook_editor;
import 'package:s11/features/student_services/student_services_demo_page.dart';
import 'package:s11/features/course_runtime/course_runtime_page.dart';
import 'package:s11/app/student_feature_flags.dart';
import 'package:s11/app/learningmate_early_access_page.dart';

/// Central route constants and route table for the AIFlow app.
class AppRoutes {
  AppRoutes._();

  // ─── Auth ───
  static const String login = LoginPage.routeName;
  static const String signup = SignupPage.routeName;
  static const String signupLegacy = '/signup/legacy';
  static const String profile = ProfilePage.routeName;
  static const String settingsPage = SettingsPage.routeName;

  // ─── Landing / Shell ───
  static const String landing = '/';
  static const String landingAbout = StudentTutorialPage.routeName;
  static const String app = '/app';
  static const String studentDashboard = '/student/dashboard';
  static const String activityHistory = '/activity-history';
  static const String achievements = '/achievements';
  static const String restrictionMode = '/study-mode';
  static const String ratingDetail = '/rating-detail';
  static const String courses = '/courses';
  static const String bookbag = '/bookbag';
  static const String social = '/social';
  static const String marketplace = '/marketplace';
  static const String arena = '/arena';
  static const String arenaResult = '/arena/result';
  static const String arenaReady = '/arena/ready';
  static const String arenaMatch = '/arena/match';
  static const String learningTools = '/learning-tools';
  static const String focus = '/focus';
  static const String graph = '/graph';
  static const String tools = '/tools';

  // ─── Learning ───
  static const String studentRuntime = StudentRuntimePage.routeName;
  static const String courseRuntime = '/course_runtime';
  static const String flowView = '/flow-view';
  static const String solveWorkspace = '/solve-workspace';
  static const String solutionView = '/solution-view';
  static const String sharedFlow = '/shared-flow';
  static const String examReport = '/exam-report';

  // ─── Level Test ───
  static const String levelTest = LevelTestHomePage.routeName;
  static const String levelTestResult = '/level_test/result';

  // ─── Schedule ───
  static const String schedule = SchedulePage.routeName;
  static const String scheduleHistory = CurriculumHistoryPage.routeName;

  // ─── Wrong Answers ───
  static const String wrongAnswers = WrongAnswerListPage.routeName;
  static const String wrongAnswerSolve = '/wrong_answer_solve';
  static const String reviewCourse = '/review-course';

  // ─── Group Study ───
  static const String groups = '/groups';
  static const String groupJoin = '/groups/join';
  static const String groupDetail = '/group/detail';
  static const String academyDashboard = '/academy/dashboard';
  static const String academyFind = '/student-services/academy';
  static const String academyProfile = '/student-services/academy/profile';
  static const String privateTutorFind = '/student-services/tutor';
  static const String privateTutorProfile = '/student-services/tutor/profile';
  static const String serviceRequests = '/student-services/requests';
  static const String schoolExamPrep = '/school-exam-prep';
  static const String store = '/store';
}

/// Static [routes] map for [MaterialApp.routes].
///
/// Only routes that do **not** require constructor arguments should be
/// registered here. Argument-bearing pages are handled by
/// [onGenerateAppRoute].
/// 필요한 변수는 현재 JWT 상태와 정적 학생 화면 빌더다.
/// 작동 원리: 모바일 드로어와 PC 상단 메뉴가 같은 명명 라우트를 공유하고, 학생 홈은 생성 시점의 인증 상태를 확인한다.
Map<String, WidgetBuilder> appRoutes() {
  /// 필요한 변수는 현재 API 클라이언트의 JWT 상태다.
  /// 작동 원리: 라우트 생성 시점의 세션을 확인해 로그인·로그아웃 결과를 오래된 시작 플래그 없이 즉시 반영한다.
  WidgetBuilder authedStudentDashboard() {
    return (_) {
      final hasSession = ApiClient.instance.hasAuthenticatedSession;
      return hasSession
          ? (StudentFeatureFlags.earlyAccess
                ? const LearningMateEarlyAccessPage()
                : const MainStudentPage())
          : const LandingPage();
    };
  }

  WidgetBuilder authedActivityHistory() {
    return (_) {
      final hasSession = ApiClient.instance.hasAuthenticatedSession;
      return hasSession
          ? const StudentActivityHistoryPage()
          : const LandingPage();
    };
  }

  WidgetBuilder authedStudentAchievements() {
    return (_) {
      final hasSession = ApiClient.instance.hasAuthenticatedSession;
      return hasSession ? const StudentAchievementsPage() : const LandingPage();
    };
  }

  final routes = <String, WidgetBuilder>{
    // Auth
    AppRoutes.login: (_) => const LoginPage(),
    AppRoutes.signup: (_) => const SignupPage(),
    // 필요한 변수는 과거 회원가입 경로다.
    // 작동 원리: 이전 링크도 정식 SignupPage로 연결해 가입 폼·검증·API가 분기되지 않게 한다.
    AppRoutes.signupLegacy: (_) => const SignupPage(),
    AppRoutes.profile: (_) => const ProfilePage(),
    AppRoutes.settingsPage: (_) => const SettingsPage(),

    // Landing / Shell
    AppRoutes.landing: (_) => const LandingPage(),
    // HTML의 about 화면은 학생용 5단계 튜토리얼이다. 기존 마케팅 소개
    // 위젯과 분리해 학생 메뉴·검색·직접 주소가 같은 화면을 연다.
    AppRoutes.landingAbout: (_) => const StudentTutorialPage(),
    AppRoutes.app: authedStudentDashboard(),
    AppRoutes.studentDashboard: authedStudentDashboard(),
    AppRoutes.activityHistory: authedActivityHistory(),
    AppRoutes.achievements: authedStudentAchievements(),
    AppRoutes.courses: (_) => const CourseCatalogPage(),
    AppRoutes.bookbag: (_) => const docx.BookWidget(),
    AppRoutes.social: (_) => const SoWidget(),
    AppRoutes.marketplace: (_) => const MarketplacePage(),
    AppRoutes.arena: (_) => const ArenaPage(),
    // 필요한 변수는 노트·타이머·집중 모드를 여는 도구 허브다.
    // 작동 원리: 학생 내비게이션의 학습 도구는 시안의 모달형 도구 목록으로 연결한다.
    AppRoutes.learningTools: (_) => const StudentLearningToolsPage(),
    // 허브 장면과 별도로 공유 가능한 집중 모드 딥링크를 제공한다.
    AppRoutes.focus: (_) => const FocusModePage(),
    // 필요한 변수는 독립적인 함수 그래프 작업 공간이다.
    // 작동 원리: 홈 카드 외에도 전체 메뉴에서 실제 그래프 도구로 도달하게 한다.
    AppRoutes.graph: (_) => const JsxGraphPage(),
    // 필요한 변수는 서버 AI 챗봇과 전체 화면 표시 여부다.
    // 작동 원리: 기존 /tools 딥링크는 AI 학습 튜터로 유지해 기존 공유 링크와 문제 풀이 동선을 끊지 않는다.
    AppRoutes.tools: (_) => const ServerChatPage(standalone: true),

    // Learning
    AppRoutes.studentRuntime: (_) => const StudentRuntimePage(),
    // 필요한 변수는 레거시 코스 런타임 경로다.
    // 작동 원리: 인자가 없는 과거 경로는 런타임 상태를 가진 CourseLearningPage를 직접 만들 수 없으므로,
    // 실제 학습 진입을 결정하는 코스 목록으로 연결해 개발 중 플레이스홀더를 노출하지 않는다.
    AppRoutes.courseRuntime: (_) => const CourseRuntimePage(),

    // Level Test
    AppRoutes.levelTest: (_) => const LevelTestHomePage(),

    // Schedule
    AppRoutes.restrictionMode: (_) => const RestrictionModePage(),
    AppRoutes.ratingDetail: (_) => const RatingDetailPage(),
    AppRoutes.schedule: (_) => const SchedulePage(),
    AppRoutes.scheduleHistory: (_) => const CurriculumHistoryPage(),

    // Wrong Answers
    AppRoutes.wrongAnswers: (_) => const WrongAnswerListPage(),

    // Group Study
    AppRoutes.groups: (_) => const GroupListPage(),
    AppRoutes.academyFind: (_) => _demoRoute(
      enabled: StudentFeatureFlags.servicesDemo,
      child: const StudentServicesDemoPage(),
    ),
    AppRoutes.privateTutorFind: (_) => _demoRoute(
      enabled: StudentFeatureFlags.servicesDemo,
      child: const StudentServicesDemoPage(kind: StudentServiceKind.tutor),
    ),
    AppRoutes.serviceRequests: (_) => _demoRoute(
      enabled: StudentFeatureFlags.servicesDemo,
      child: const StudentServiceRequestsPage(),
    ),
    AppRoutes.schoolExamPrep: (_) => const SchoolExamPrepPage(),
    AppRoutes.store: (_) => _demoRoute(
      enabled: StudentFeatureFlags.storeDemo,
      child: const StudentStoreDemoPage(),
    ),
  };
  if (!StudentFeatureFlags.earlyAccess) return routes;
  const allowed = {
    AppRoutes.landing,
    AppRoutes.login,
    AppRoutes.signup,
    AppRoutes.signupLegacy,
    AppRoutes.app,
    AppRoutes.studentDashboard,
  };
  return routes.map(
    (name, builder) => MapEntry(
      name,
      allowed.contains(name)
          ? builder
          : (_) => const _EarlyAccessUnavailablePage(),
    ),
  );
}

/// [onGenerateRoute] handler for pages that require constructor arguments.
///
/// Falls back to `null` for unknown routes so that [MaterialApp] can show
/// the default [_unknownRoute] builder or the user can handle it upstream.
Route<dynamic>? onGenerateAppRoute(RouteSettings settings) {
  final earlyPath = Uri.tryParse(settings.name ?? '')?.path;
  if (StudentFeatureFlags.earlyAccess &&
      !{
        AppRoutes.solveWorkspace,
        AppRoutes.flowView,
        AppRoutes.solutionView,
      }.contains(earlyPath)) {
    return MaterialPageRoute<void>(
      settings: settings,
      builder: (_) => const _EarlyAccessUnavailablePage(),
    );
  }
  if (Uri.tryParse(settings.name ?? '')?.path == AppRoutes.solveWorkspace) {
    final config = settings.arguments;
    if (config is! ProblemSolveConfig ||
        config.quests.isEmpty ||
        config.questionCount <= 0 ||
        config.questionCount > config.quests.length ||
        config.placementExam ||
        config.quests.any((quest) {
          final header = quest['header'];
          return header is! Map<String, dynamic> ||
              header['quest_id'] is! String ||
              (header['quest_id'] as String).trim().isEmpty;
        })) {
      return _badArgumentsRoute(
        settings,
        expected: 'ProblemSolveConfig with actual questions',
      );
    }
    return MaterialPageRoute<void>(
      settings: settings,
      builder: (_) =>
          BuildpageWidget(config: config.copyWith(mobileQuickSolve: true)),
    );
  }
  final name = settings.name;
  final uri = name == null ? null : Uri.tryParse(name);

  if (uri?.path == AppRoutes.examReport ||
      (uri?.path == AppRoutes.bookbag &&
          uri?.queryParameters['scene'] == 'exam-report')) {
    final args = settings.arguments;
    if (args is! ExamReportRouteArguments) {
      return _badArgumentsRoute(
        settings,
        expected: '시험 종료 후 생성된 실제 채점 결과(ExamReportRouteArguments)',
      );
    }
    return MaterialPageRoute<bool>(
      settings: settings,
      builder: (_) => ExamGradingReportPage(
        results: args.results,
        totalQuestions: args.totalQuestions,
        passRate: args.passRate,
        passed: args.passed,
        moduleSubmissionRequired: args.moduleSubmissionRequired,
        moduleSubmissionSucceeded: args.moduleSubmissionSucceeded,
        onRetryModuleSubmission: args.onRetryModuleSubmission,
        examId: args.examId,
      ),
    );
  }

  if (uri?.path == AppRoutes.flowView || uri?.path == AppRoutes.solutionView) {
    final args = settings.arguments;
    if (args is! FlowRouteArguments) {
      return _badArgumentsRoute(
        settings,
        expected: 'FlowRouteArguments(실제 문제·채점 데이터)',
      );
    }
    return MaterialPageRoute<void>(
      settings: settings,
      builder: (_) => FlowViewPage(
        quest: args.quest,
        stepCorrectness: args.stepCorrectness,
        problemIndex: args.problemIndex,
        problemCount: args.problemCount,
        scene: uri!.path == AppRoutes.flowView
            ? FlowViewScene.overview
            : FlowViewScene.solution,
      ),
    );
  }
  if (uri?.path == AppRoutes.sharedFlow) {
    final shareId =
        (settings.arguments is String
                ? settings.arguments as String
                : uri!.queryParameters['share_id'])
            ?.trim();
    if (shareId == null || shareId.isEmpty) {
      return _badArgumentsRoute(settings, expected: '실제 share_id');
    }
    return MaterialPageRoute<void>(
      settings: settings,
      builder: (_) => SharedFlowViewPage(shareId: shareId),
    );
  }

  if (name == AppRoutes.academyProfile ||
      name == AppRoutes.privateTutorProfile) {
    if (!StudentFeatureFlags.servicesDemo) {
      return _demoDisabledRoute(settings);
    }
    final args = settings.arguments;
    if (args is StudentServiceProvider) {
      return MaterialPageRoute(
        settings: settings,
        builder: (_) => StudentServiceProfilePage(
          kind: name == AppRoutes.academyProfile
              ? StudentServiceKind.academy
              : StudentServiceKind.tutor,
          provider: args,
        ),
      );
    }
    return _badArgumentsRoute(settings, expected: 'StudentServiceProvider');
  }

  if ([
    AppRoutes.arenaReady,
    AppRoutes.arenaMatch,
    AppRoutes.arenaResult,
  ].contains(uri?.path)) {
    final argument = settings.arguments;
    final matchId = argument is String
        ? argument
        : uri!.queryParameters['match_id'];
    if (matchId == null ||
        !RegExp(r'^[A-Za-z0-9_-]{1,128}$').hasMatch(matchId)) {
      return _badArgumentsRoute(settings, expected: '실제 경기 match_id');
    }
    return MaterialPageRoute<void>(
      settings: settings,
      builder: (_) {
        if (uri!.path == AppRoutes.arenaReady) {
          return ArenaReadyPage(matchId: matchId);
        }
        if (uri.path == AppRoutes.arenaMatch) {
          return ArenaMatchPage(matchId: matchId);
        }
        return ArenaResultPage(matchId: matchId);
      },
    );
  }

  if (uri != null && uri.path == AppRoutes.groupJoin) {
    final group = settings.arguments;
    if (group is StudyGroup) {
      return MaterialPageRoute<bool>(
        settings: settings,
        builder: (_) => GroupJoinPage.public(group: group),
      );
    }
    final code = uri.queryParameters['code'] ?? '';
    return MaterialPageRoute<bool>(
      settings: settings,
      builder: (_) => GroupJoinPage(inviteCode: code),
    );
  }

  // Search results can target a concrete scene inside the student dashboard.
  // The static route handles the plain dashboard path; query routes are
  // resolved here so the requested sheet opens after the first frame.
  if (uri != null && uri.path == AppRoutes.studentDashboard) {
    final scene = uri.queryParameters['scene']?.trim();
    if (scene != null && scene.isNotEmpty) {
      if (scene == 'study-mode' || scene == 'rating-detail') {
        return MaterialPageRoute<void>(
          settings: settings,
          builder: (_) => scene == 'study-mode'
              ? const RestrictionModePage()
              : const RatingDetailPage(),
        );
      }
      if (scene == 'activity-history') {
        final hasSession = ApiClient.instance.hasAuthenticatedSession;
        return MaterialPageRoute<void>(
          settings: settings,
          builder: (_) => hasSession
              ? const StudentActivityHistoryPage()
              : const LandingPage(),
        );
      }
      if (scene == 'achievements') {
        final hasSession = ApiClient.instance.hasAuthenticatedSession;
        return MaterialPageRoute<void>(
          settings: settings,
          builder: (_) => hasSession
              ? const StudentAchievementsPage()
              : const LandingPage(),
        );
      }
      return MaterialPageRoute<void>(
        settings: settings,
        builder: (_) => MainStudentPage(initialScene: scene),
      );
    }
  }

  // 그룹 찾기는 독립 페이지, 생성은 기존 목록의 내부 장면이다.
  if (uri != null && uri.path == AppRoutes.groups) {
    final scene = uri.queryParameters['scene'];
    if (scene == 'group-find') {
      final groups = settings.arguments;
      return MaterialPageRoute<bool>(
        settings: settings,
        builder: (_) => GroupFindPage(
          initialGroups: groups is List<StudyGroup> ? groups : null,
        ),
      );
    }
    if (scene == 'group-create') {
      final groups = settings.arguments;
      return MaterialPageRoute<bool>(
        settings: settings,
        builder: (_) => GroupCreatePage(
          initialGroups: groups is List<StudyGroup> ? groups : null,
        ),
      );
    }
  }

  // 자료실 내부 장면은 목록과 별도 상태로 열어야 한다.
  if (uri != null && uri.path == AppRoutes.marketplace) {
    final scene = uri.queryParameters['scene'];
    if (scene == 'market-filter') {
      return MaterialPageRoute<void>(
        settings: settings,
        builder: (_) => const MarketplacePage(initialScene: 'market-filter'),
      );
    }
    if (scene == 'market-preview') {
      return MaterialPageRoute<void>(
        settings: settings,
        builder: (_) => const MarketplacePage(initialScene: 'market-preview'),
      );
    }
  }

  if (uri != null && uri.path == AppRoutes.learningTools) {
    final scene = uri.queryParameters['scene'];
    if (scene == 'notepad' || scene == 'timer' || scene == 'focus') {
      return MaterialPageRoute<void>(
        settings: settings,
        builder: (_) => StudentLearningToolsScenePage(scene: scene!),
      );
    }
  }

  // 대결장 랭킹은 경기 식별자 없이도 실제 서버 랭킹을 조회할 수 있는 독립 장면이다.
  if (uri != null &&
      uri.path == AppRoutes.arena &&
      uri.queryParameters['scene'] == 'arena-ranking') {
    return MaterialPageRoute<void>(
      settings: settings,
      builder: (_) => const ArenaRankingPage(queueType: 'duel_exam'),
    );
  }

  if (uri != null && uri.path == AppRoutes.bookbag) {
    final scene = uri.queryParameters['scene'];
    if (scene == 'textbook-create') {
      return MaterialPageRoute<void>(
        settings: settings,
        builder: (_) => const textbook_editor.TextbookCreationPage(),
      );
    }
    if (scene == 'textbook-editor') {
      return MaterialPageRoute<void>(
        settings: settings,
        builder: (_) => const textbook_editor.TextbookEditorPage(),
      );
    }
    if (const {
      'book-library',
      'bookbag-detail',
      'book-reader',
      'bookmarks',
      'concept-tags',
      'exam-preview',
      'exam-paper',
      'exam-report',
    }.contains(scene)) {
      return MaterialPageRoute<void>(
        settings: settings,
        builder: (_) => docx.BookWidget(initialScene: scene),
      );
    }
  }

  // 소셜 하위 탭은 같은 페이지의 초기 선택 상태를 보존한다.
  if (uri != null && uri.path == AppRoutes.social) {
    final initialTab = uri.queryParameters['tab'] == 'friends' ? 1 : 0;
    final scene = uri.queryParameters['scene'];
    if (scene == 'friend-add' ||
        scene == 'friend-requests' ||
        scene == 'direct-chat') {
      return MaterialPageRoute<void>(
        settings: settings,
        builder: (_) => SoWidget(initialScene: scene),
      );
    }
    if (uri.queryParameters.containsKey('tab')) {
      return MaterialPageRoute<void>(
        settings: settings,
        builder: (_) => SoWidget(initialTab: initialTab),
      );
    }
  }

  // Level test result (needs correctCount, totalCount, passed)
  if (name == AppRoutes.levelTestResult) {
    final args = settings.arguments;
    if (args is Map<String, dynamic>) {
      final correctCount = args['correctCount'] as int? ?? 0;
      final totalCount = args['totalCount'] as int? ?? 0;
      final passed = args['passed'] as bool? ?? false;
      return MaterialPageRoute(
        settings: settings,
        builder: (_) => LevelTestResultPage(
          correctCount: correctCount,
          totalCount: totalCount,
          passed: passed,
        ),
      );
    }
    return _badArgumentsRoute(settings, expected: 'Map<String, dynamic>');
  }

  // Legacy wrong-answer solve deep link.
  //
  // Preserve the old path while entering the real review widget. The query
  // source is deliberately narrow because the widget only supports weakness
  // and habit-backed sessions; unknown values use the weakness flow.
  if (uri != null && uri.path == AppRoutes.wrongAnswerSolve) {
    final source = uri.queryParameters['source'] == 'habit'
        ? 'habit'
        : 'weakness';
    return MaterialPageRoute<void>(
      settings: settings,
      builder: (_) => WrongAnswerSolvePage(sourceType: source),
    );
  }

  if (uri != null && uri.path == AppRoutes.reviewCourse) {
    final courseId = uri.queryParameters['course_id']?.trim();
    final taskId = uri.queryParameters['task_id']?.trim();
    final manualQuery = uri.queryParameters['start_manual'];
    final startManual = manualQuery == '1';
    if ((courseId != null && courseId.isEmpty) ||
        (taskId != null && (taskId.isEmpty || courseId == null)) ||
        (manualQuery != null && manualQuery != '1') ||
        (startManual && (courseId != null || taskId != null))) {
      return _badArgumentsRoute(
        settings,
        expected:
            'non-empty course_id; task_id requires course_id; '
            'start_manual=1 cannot be combined with stored IDs',
      );
    }
    return MaterialPageRoute<void>(
      settings: settings,
      builder: (_) => ReviewCoursePage(
        initialCourseId: courseId,
        initialTaskId: taskId,
        startManualSelection: startManual,
      ),
    );
  }

  if (uri != null &&
      uri.path == AppRoutes.wrongAnswers &&
      uri.queryParameters['scene'] == 'weakness-review') {
    return MaterialPageRoute<void>(
      settings: settings,
      builder: (_) =>
          const WrongAnswerListPage(initialScene: 'weakness-review'),
    );
  }

  // Curriculum scenes require the same real course identifier as learning.
  if (uri != null &&
      uri.path == AppRoutes.courses &&
      uri.queryParameters['scene'] == 'course-curriculum') {
    final courseId =
        (uri.queryParameters['course_id'] ?? uri.queryParameters['courseId'])
            ?.trim();
    if (courseId == null ||
        courseId.isEmpty ||
        courseId.length > 128 ||
        RegExp(r'[/\\\x00-\x1f]').hasMatch(courseId)) {
      return _badArgumentsRoute(settings, expected: '실제 코스 course_id');
    }
    return MaterialPageRoute<void>(
      settings: settings,
      builder: (_) => CourseRuntimePage(
        courseId: courseId,
        initialScene: 'course-curriculum',
      ),
    );
  }

  // Course runtime deep links carry the real course identifier in the query.
  // An identifier is required before starting a learning session; without it
  // the static route above intentionally shows the catalog.
  if (uri != null && uri.path == AppRoutes.courseRuntime) {
    final courseId =
        (uri.queryParameters['courseId'] ?? uri.queryParameters['course_id'])
            ?.trim();
    if (courseId != null &&
        (courseId.isEmpty ||
            courseId.length > 128 ||
            RegExp(r'[/\\\x00-\x1f]').hasMatch(courseId))) {
      return _badArgumentsRoute(settings, expected: '실제 코스 course_id');
    }
    return MaterialPageRoute<void>(
      settings: settings,
      builder: (_) => CourseRuntimePage(courseId: courseId),
    );
  }

  // Group detail (needs groupId). Browser deep links may carry `id` or
  // `groupId` because they cannot populate RouteSettings.args.
  if (name == AppRoutes.groupDetail ||
      (uri != null && uri.path == AppRoutes.groupDetail)) {
    final args = settings.arguments;
    final groupId = args is String
        ? args
        : uri?.queryParameters['groupId'] ?? uri?.queryParameters['id'];
    if (groupId != null && groupId.trim().isNotEmpty) {
      final scene = uri?.queryParameters['scene'];
      return MaterialPageRoute(
        settings: settings,
        builder: (_) => GroupDetailPage(
          groupId: groupId,
          initialScene: scene == 'group-chat' || scene == 'group-share'
              ? scene
              : null,
        ),
      );
    }
    return _badArgumentsRoute(
      settings,
      expected: 'String (groupId) or ?id=...',
    );
  }

  // Academy dashboard (needs academyId). Deep links may carry `id` or
  // `academyId` because browser launches cannot populate RouteSettings.args.
  if (name == AppRoutes.academyDashboard ||
      (uri != null && uri.path == AppRoutes.academyDashboard)) {
    final args = settings.arguments;
    final academyId = args is String
        ? args
        : uri?.queryParameters['academyId'] ?? uri?.queryParameters['id'];
    if (academyId != null && academyId.trim().isNotEmpty) {
      return MaterialPageRoute(
        settings: settings,
        builder: (_) => StudentAcademyPage(academyId: academyId),
      );
    }
    return _badArgumentsRoute(
      settings,
      expected: 'String (academyId) or ?id=...',
    );
  }

  return null;
}

Widget _demoRoute({required bool enabled, required Widget child}) {
  return enabled ? child : const _DemoDisabledPage();
}

Route<dynamic> _demoDisabledRoute(RouteSettings settings) {
  return MaterialPageRoute(
    settings: settings,
    builder: (_) => const _DemoDisabledPage(),
  );
}

class _DemoDisabledPage extends StatelessWidget {
  const _DemoDisabledPage();

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('사용할 수 없는 기능')),
    body: const Center(
      child: Padding(
        padding: EdgeInsets.all(24),
        child: Text(
          '이 데모 기능은 현재 배포 설정에서 꺼져 있습니다.',
          textAlign: TextAlign.center,
        ),
      ),
    ),
  );
}

/// Existing quest/grade objects for an explicit Flow scene. No sample lookup.
class FlowRouteArguments {
  const FlowRouteArguments({
    required this.quest,
    this.stepCorrectness,
    this.problemIndex,
    this.problemCount,
  });
  final Map<String, dynamic> quest;
  final List<Map<String, dynamic>>? stepCorrectness;
  final int? problemIndex, problemCount;
}

/// In-memory grading snapshot; an exam ID alone cannot recreate this result.
class ExamReportRouteArguments {
  ExamReportRouteArguments({
    required List<ExamGradeResult> results,
    required this.totalQuestions,
    required this.passRate,
    required this.passed,
    required this.moduleSubmissionRequired,
    required this.moduleSubmissionSucceeded,
    this.onRetryModuleSubmission,
    this.examId,
  }) : results = List.unmodifiable(results);
  final List<ExamGradeResult> results;
  final int totalQuestions, passRate;
  final bool passed, moduleSubmissionRequired, moduleSubmissionSucceeded;
  final Future<bool> Function()? onRetryModuleSubmission;
  final String? examId;
}

/// Builds a fallback route when arguments are missing or of the wrong type.
Route<dynamic> _badArgumentsRoute(
  RouteSettings settings, {
  required String expected,
}) {
  return MaterialPageRoute(
    settings: settings,
    builder: (_) => Scaffold(
      appBar: AppBar(title: const Text('오류')),
      body: Center(
        child: Text(
          '잘못된 인수입니다.\n'
          '경로: ${settings.name}\n'
          '필요한 인수: $expected',
          textAlign: TextAlign.center,
        ),
      ),
    ),
  );
}

/// 사전 개방에 포함되지 않은 명명 경로를 안내한다.
class _EarlyAccessUnavailablePage extends StatelessWidget {
  const _EarlyAccessUnavailablePage();

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('LearningMate')),
    body: const Center(child: Text('이 기능은 준비 중입니다.')),
  );
}
