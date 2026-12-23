import 'dart:async';

import 'package:flutter/material.dart';

import 'package:s11/sessions/course/session/course_learning_page.dart';
import 'package:s11/sessions/course/ui/course_detail_page.dart';
import 'package:s11/shared/business/repositories/rating_store.dart';
import 'package:s11/shared/data/models/course.dart';
import 'package:s11/shared/services/api/course_service.dart';
import 'package:s11/shared/ui/drawer/app_drawer.dart';
import 'package:s11/shared/ui/ios26/ios26_chrome.dart';
import 'package:s11/shared/ui/student_density/student_density.dart';

enum CourseEntryTarget { learning, detail }

enum OpenDesignIconName {
  home,
  courses,
  market,
  more,
  back,
  search,
  bell,
  analytics,
  graph,
}

class OpenDesignIcon extends StatelessWidget {
  const OpenDesignIcon(this.name, {super.key, this.size = 20, this.color});

  final OpenDesignIconName name;
  final double size;
  final Color? color;

  @override
  Widget build(BuildContext context) => Icon(
    switch (name) {
      OpenDesignIconName.home => Icons.home_outlined,
      OpenDesignIconName.courses => Icons.menu_book_outlined,
      OpenDesignIconName.market => Icons.storefront_outlined,
      OpenDesignIconName.more => Icons.more_horiz,
      OpenDesignIconName.back => Icons.arrow_back,
      OpenDesignIconName.search => Icons.search,
      OpenDesignIconName.bell => Icons.notifications_none,
      OpenDesignIconName.analytics => Icons.bar_chart,
      OpenDesignIconName.graph => Icons.show_chart,
    },
    size: size,
    color: color,
  );
}

/// 필요한 변수는 선택 코스의 등록·완료 상태다.
/// 작동 원리: 진행 중 등록 코스만 학습으로 직행하고 완료·미등록 코스는 읽기 가능한 상세로 보낸다.
CourseEntryTarget courseEntryTarget(Course course) =>
    course.isEnrolled && !course.isCompleted
    ? CourseEntryTarget.learning
    : CourseEntryTarget.detail;

typedef CourseFeedLoader =
    Future<List<Course>> Function({required String keyword, double? recommend});

const double _ratingOvrDivider = 128;
const int _coursePageSize = 6;

class CourseCatalogPage extends StatefulWidget {
  const CourseCatalogPage({super.key, this.courseFeedLoader});

  final CourseFeedLoader? courseFeedLoader;

  @override
  State<CourseCatalogPage> createState() => _CourseCatalogPageState();
}

class _CourseCatalogPageState extends State<CourseCatalogPage> {
  static const _classroom = bool.fromEnvironment('AIFLOW_D1_CLASSROOM');
  static const _blue = Color(0xff1f50ed);
  String _query = '';

  // Fetch the D1 catalogue once. Filter locally so a tag in a later page
  // is as easy to find as the first recommended course.
  Future<List<Course>> _allCourses(double? recommend) async {
    final public = <String, Course>{};
    for (var offset = 0; offset <= 2000; offset += 200) {
      final page = await CourseService.fetchCourses(
        recommendOvr: recommend,
        limit: 200,
        offset: offset,
      );
      for (final c in page) {
        if (c.id.isNotEmpty) public[c.id] = c;
      }
      if (page.length < 200) break;
    }
    final mine = await CourseService.fetchMyCourses();
    return <String, Course>{
      for (final c in mine) c.id: c,
      for (final c in public.values)
        if (!mine.any((m) => m.id == c.id)) c.id: c,
    }.values.toList();
  }

  Widget _catalog(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      drawer: const AppDrawer(),
      body: SafeArea(
        child: Column(
          children: [
            Builder(
              builder: (ctx) => Ios26TopBar(
                brandColor: Colors.black,
                showLevelIndicator: false,
                onMenu: () => Scaffold.of(ctx).openDrawer(),
                onTitleTap: () => Navigator.pushNamedAndRemoveUntil(
                  context,
                  '/student/dashboard',
                  (_) => false,
                ),
              ),
            ),
            Expanded(
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 840),
                  child: FutureBuilder<List<Course>>(
                    future: _future,
                    builder: (context, snap) {
                      if (snap.hasError)
                        return Center(
                          child: _MobileCourseLoadErrorRow(onRetry: _load),
                        );
                      if (!snap.hasData)
                        return const Center(child: CircularProgressIndicator());
                      final courses = snap.data!;
                      final active = courses
                          .where((c) => c.isEnrolled && !c.isCompleted)
                          .toList();
                      final visible = courses
                          .where(
                            (c) =>
                                _matchesFilter(c, null) &&
                                (_query.isEmpty ||
                                    _matchesKeyword(c, _query) ||
                                    c.level.contains(_query)),
                          )
                          .toList();
                      return RefreshIndicator(
                        onRefresh: () async {
                          _load();
                          await _future;
                        },
                        child: ListView.builder(
                          physics: const AlwaysScrollableScrollPhysics(),
                          keyboardDismissBehavior:
                              ScrollViewKeyboardDismissBehavior.onDrag,
                          padding: const EdgeInsets.fromLTRB(18, 14, 18, 36),
                          itemCount: 1 + visible.length,
                          itemBuilder: (context, i) {
                            if (i == 0)
                              return Column(
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: [
                                  Row(
                                    children: [
                                      const Expanded(
                                        child: Text(
                                          '코스',
                                          style: TextStyle(
                                            fontWeight: FontWeight.w900,
                                            fontSize: 27,
                                          ),
                                        ),
                                      ),
                                      if (active.isNotEmpty)
                                        TextButton.icon(
                                          onPressed: () =>
                                              _showMobileCourseAnalysis(active),
                                          icon: const Icon(Icons.bar_chart),
                                          label: const Text('진도 보기'),
                                        ),
                                    ],
                                  ),
                                  const SizedBox(height: 12),
                                  TextField(
                                    controller: _searchController,
                                    onChanged: (v) =>
                                        setState(() => _query = v.trim()),
                                    decoration: InputDecoration(
                                      hintText: '단원, 과목, 난이도 검색',
                                      prefixIcon: const Icon(Icons.search),
                                      suffixIcon: _searchController.text.isEmpty
                                          ? null
                                          : IconButton(
                                              tooltip: '검색 지우기',
                                              icon: const Icon(Icons.clear),
                                              onPressed: () => setState(() {
                                                _searchController.clear();
                                                _query = '';
                                              }),
                                            ),
                                      filled: true,
                                      fillColor: const Color(0xfff5f6f8),
                                      border: OutlineInputBorder(
                                        borderRadius: BorderRadius.circular(10),
                                        borderSide: BorderSide.none,
                                      ),
                                    ),
                                  ),
                                  const SizedBox(height: 10),
                                  SingleChildScrollView(
                                    scrollDirection: Axis.horizontal,
                                    child: Row(
                                      children: [
                                        for (final name in [
                                          '전체',
                                          '수강 중',
                                          '완료 코스',
                                          '배정됨',
                                          '추천',
                                        ])
                                          Padding(
                                            padding: const EdgeInsets.only(
                                              right: 6,
                                            ),
                                            child: ChoiceChip(
                                              label: Text(name),
                                              selected: _filter == name,
                                              showCheckmark: false,
                                              selectedColor: _blue,
                                              labelStyle: TextStyle(
                                                color: _filter == name
                                                    ? Colors.white
                                                    : Colors.black,
                                                fontWeight: FontWeight.w600,
                                              ),
                                              onSelected: (_) => setState(
                                                () => _filter = name,
                                              ),
                                            ),
                                          ),
                                        if (courses.any(
                                          (c) => c.focusTags.isNotEmpty,
                                        ))
                                          PopupMenuButton<String>(
                                            tooltip: '태그로 찾기',
                                            icon: const Icon(Icons.tune),
                                            onSelected: (t) => setState(() {
                                              _query = t;
                                              _searchController.text = t;
                                            }),
                                            itemBuilder: (_) => [
                                              for (final t
                                                  in courses
                                                      .expand(
                                                        (c) => c.focusTags,
                                                      )
                                                      .toSet())
                                                PopupMenuItem(
                                                  value: t,
                                                  child: Text(t),
                                                ),
                                            ],
                                          ),
                                      ],
                                    ),
                                  ),
                                  const SizedBox(height: 14),
                                  Text(
                                    '$_filter · ${visible.length}개',
                                    style: const TextStyle(
                                      color: _blue,
                                      fontSize: 14,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                  if (visible.isEmpty)
                                    Padding(
                                      padding: const EdgeInsets.symmetric(
                                        vertical: 32,
                                      ),
                                      child: Column(
                                        children: [
                                          const Text('조건에 맞는 코스가 없어요.'),
                                          TextButton(
                                            onPressed: () => setState(() {
                                              _searchController.clear();
                                              _query = '';
                                              _filter = '전체';
                                              _tag = null;
                                              _subjectName = null;
                                            }),
                                            child: const Text('전체 코스 보기'),
                                          ),
                                        ],
                                      ),
                                    ),
                                ],
                              );
                            final c = visible[i - 1];
                            final percent = (c.progress.clamp(0, 1) * 100)
                                .round();
                            return Container(
                              decoration: const BoxDecoration(
                                border: Border(
                                  bottom: BorderSide(color: Color(0xffe8e8ec)),
                                ),
                              ),
                              child: InkWell(
                                onTap: () => _openCourse(c),
                                child: Padding(
                                  padding: const EdgeInsets.symmetric(
                                    vertical: 16,
                                  ),
                                  child: Row(
                                    children: [
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              c.title,
                                              style: const TextStyle(
                                                fontWeight: FontWeight.bold,
                                                fontSize: 18,
                                                height: 1.35,
                                              ),
                                            ),
                                            const SizedBox(height: 6),
                                            Text(
                                              [
                                                if (c.isCompleted)
                                                  '완료'
                                                else if (c.isEnrolled)
                                                  '수강 중 $percent%',
                                                if (c.level.isNotEmpty) c.level,
                                                if (c.units.isNotEmpty)
                                                  '${c.units.length}단계',
                                                if (c.duration.isNotEmpty)
                                                  c.duration,
                                              ].join(' · '),
                                              style: const TextStyle(
                                                color: Color(0xff50535b),
                                                fontSize: 14,
                                              ),
                                            ),
                                            if (c.isEnrolled &&
                                                !c.isCompleted) ...[
                                              const SizedBox(height: 10),
                                              // Progress is already announced in the row label.
                                              ExcludeSemantics(
                                                child: LinearProgressIndicator(
                                                  value: c.progress.clamp(
                                                    0.0,
                                                    1.0,
                                                  ),
                                                  color: _blue,
                                                  backgroundColor: const Color(
                                                    0xffedeff4,
                                                  ),
                                                ),
                                              ),
                                            ],
                                          ],
                                        ),
                                      ),
                                      const SizedBox(width: 14),
                                      Icon(
                                        c.isCompleted
                                            ? Icons.check_circle_outline
                                            : c.isEnrolled
                                            ? Icons.play_circle_fill
                                            : Icons.chevron_right,
                                        color: c.isEnrolled
                                            ? _blue
                                            : Colors.black54,
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            );
                          },
                        ),
                      );
                    },
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  final TextEditingController _searchController = TextEditingController();
  Future<List<Course>>? _future;
  Future<List<GenerationTagGroup>>? _tagGroupsFuture;
  double? _lastRecommend;
  String _filter = '전체';
  String? _subjectName;
  String? _tag;
  List<Course> _loadedCourses = const <Course>[];
  int _publicCourseOffset = 0;
  bool _hasMoreCourses = false;
  bool _loadingMoreCourses = false;

  @override
  void initState() {
    super.initState();
    RatingStore.notifier.addListener(_handleRatingChange);
    _tagGroupsFuture = !_classroom && widget.courseFeedLoader == null
        ? CourseService.fetchGenerationTagGroups().catchError(
            (_) => const <GenerationTagGroup>[],
          )
        : Future.value(const <GenerationTagGroup>[]);
    _load();
  }

  @override
  void dispose() {
    RatingStore.notifier.removeListener(_handleRatingChange);
    _searchController.dispose();
    super.dispose();
  }

  /// 필요한 변수는 최신 레이팅 OVR이다.
  /// 작동 원리: 추천 기준이 실제로 달라졌을 때만 코스 피드를 다시 요청한다.
  void _handleRatingChange() {
    final next = _currentRecommendOvr();
    if ((_lastRecommend ?? -1) != next) _load();
  }

  /// 필요한 변수는 현재 레이팅 저장소 값이다.
  /// 작동 원리: 서버 원시 레이팅을 추천 API가 받는 OVR 단위로 변환한다.
  double? _currentRecommendOvr() {
    final rating = RatingStore.notifier.value.ovr;
    if (rating <= 0) return null;
    return rating / _ratingOvrDivider;
  }

  /// 필요한 변수는 검색어와 추천 OVR이다.
  /// 작동 원리: 주입 로더 또는 실제 공개·내 코스 병합 로더를 한 번 실행해 FutureBuilder를 갱신한다.
  void _load() {
    final keyword = _searchController.text.trim();
    final recommend = _currentRecommendOvr();
    _lastRecommend = recommend;
    _publicCourseOffset = 0;
    _hasMoreCourses = false;
    setState(() {
      _future = _classroom && widget.courseFeedLoader == null
          ? _allCourses(recommend)
          : (widget.courseFeedLoader ?? _loadCourseFeed)(
              keyword: keyword,
              recommend: recommend,
            );
    });
  }

  /// 필요한 변수는 검색어·추천 OVR·공개 코스·내 코스다.
  /// 작동 원리: 두 응답을 ID 기준으로 합치고 검색어가 있으면 제목·설명·태그를 다시 검증한다.
  Future<List<Course>> _loadCourseFeed({
    required String keyword,
    required double? recommend,
  }) async {
    final publicCourses = await CourseService.fetchCourses(
      keyword: keyword.isEmpty ? null : keyword,
      recommendOvr: recommend,
      limit: _coursePageSize,
      offset: _publicCourseOffset,
    );
    final mine = await CourseService.fetchMyCourses().catchError(
      (_) => const <Course>[],
    );
    final byId = <String, Course>{};
    for (final course in [...publicCourses, ...mine]) {
      if (course.id.trim().isEmpty) continue;
      if (keyword.isNotEmpty && !_matchesKeyword(course, keyword)) continue;
      byId[course.id] = course;
    }
    final courses = byId.values.toList(growable: false);
    _loadedCourses = courses;
    _publicCourseOffset = publicCourses.length;
    _hasMoreCourses = publicCourses.length == _coursePageSize;
    return courses;
  }

  /// 필요한 변수는 현재 검색 조건·공개 코스 페이지 오프셋·이미 받은 목록이다.
  /// 작동 원리: 서버에 다음 6개만 요청하고 ID 중복을 제거해 기존 카드 뒤에 추가한다.
  Future<void> _loadMoreCourses() async {
    if (_loadingMoreCourses ||
        !_hasMoreCourses ||
        widget.courseFeedLoader != null) {
      return;
    }
    setState(() => _loadingMoreCourses = true);
    try {
      final nextCourses = await CourseService.fetchCourses(
        keyword: _searchController.text.trim().isEmpty
            ? null
            : _searchController.text.trim(),
        recommendOvr: _currentRecommendOvr(),
        limit: _coursePageSize,
        offset: _publicCourseOffset,
      );
      final byId = <String, Course>{
        for (final course in _loadedCourses) course.id: course,
        for (final course in nextCourses)
          if (course.id.trim().isNotEmpty) course.id: course,
      };
      _publicCourseOffset += nextCourses.length;
      _hasMoreCourses = nextCourses.length == _coursePageSize;
      _loadedCourses = byId.values.toList(growable: false);
      if (!mounted) return;
      setState(() => _future = Future.value(_loadedCourses));
    } finally {
      if (mounted) setState(() => _loadingMoreCourses = false);
    }
  }

  /// 필요한 변수는 코스 제목·설명·태그와 검색어다.
  /// 작동 원리: 대소문자를 제거한 뒤 세 필드 중 하나라도 포함하면 검색 결과에 유지한다.
  bool _matchesKeyword(Course course, String keyword) {
    final query = keyword.trim().toLowerCase();
    if (query.isEmpty) return true;
    return course.title.toLowerCase().contains(query) ||
        course.description.toLowerCase().contains(query) ||
        course.focusTags.any((tag) => tag.toLowerCase().contains(query));
  }

  /// 필요한 변수는 현재 필터와 코스 상태다.
  /// 작동 원리: HTML 필터 문구를 등록·추천·완료 상태에 대응시켜 화면 목록만 즉시 좁힌다.
  bool _matchesFilter(Course course, GenerationTagGroup? subject) {
    final courseTags = course.focusTags
        .map(_normalizedTag)
        .where((tag) => tag.isNotEmpty)
        .toSet();
    if (_tag != null && !courseTags.contains(_normalizedTag(_tag!))) {
      return false;
    }
    if (_tag == null &&
        subject != null &&
        !subject.tags.map(_normalizedTag).any(courseTags.contains)) {
      return false;
    }
    return switch (_filter) {
      '수강 중' => course.isEnrolled && !course.isCompleted,
      '추천' => !course.isCompleted,
      '배정됨' => course.status == 'assigned',
      '완료 코스' => course.isCompleted,
      _ => true,
    };
  }

  /// 필요한 변수는 태그 원문이다.
  /// 작동 원리: # 유무와 공백 차이를 제거해 코스 태그와 fix_gen.py 태그를 같은 기준으로 비교한다.
  String _normalizedTag(String tag) =>
      tag.trim().replaceFirst(RegExp(r'^#'), '').toLowerCase();

  /// 필요한 변수는 선택 과목·태그다.
  /// 작동 원리: 과목을 바꾸면 하위 태그 선택을 초기화하고, 서버 요청 없이 이미 받은 코스 목록을 즉시 필터링한다.
  void _selectTagFilter(String? subjectName, String? tag) {
    setState(() {
      _subjectName = subjectName;
      _tag = tag;
    });
  }

  Future<void> _showMobileCatalogSearch() async {
    final tagGroups =
        await (_tagGroupsFuture ?? Future.value(const <GenerationTagGroup>[]))
            .catchError((_) => const <GenerationTagGroup>[]);
    if (!mounted) return;
    var resultsFuture = _future ?? Future.value(const <Course>[]);
    await showModalBottomSheet<void>(
      context: context,
      useRootNavigator: true,
      useSafeArea: false,
      isScrollControlled: true,
      showDragHandle: false,
      backgroundColor: Colors.transparent,
      barrierColor: Colors.black.withValues(alpha: .38),
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
      builder: (sheetContext) => StatefulBuilder(
        builder: (context, setSheetState) {
          void refreshResults() {
            _load();
            setSheetState(() {
              resultsFuture = _future ?? Future.value(const <Course>[]);
            });
          }

          return SizedBox(
            height: 478,
            child: Column(
              children: [
                SizedBox(
                  height: 412,
                  child: Material(
                    key: const ValueKey('course-mobile-discovery-sheet'),
                    color: StudentDensityTokens.surface,
                    shape: const RoundedRectangleBorder(
                      side: BorderSide(color: StudentDensityTokens.lineStrong),
                      borderRadius: BorderRadius.zero,
                    ),
                    child: Column(
                      children: [
                        _MobileCourseSheetHeader(
                          key: const ValueKey('course-mobile-discovery-header'),
                          title: '새 코스 찾기',
                          height: 68,
                          closeKey: const ValueKey(
                            'course-mobile-discovery-close',
                          ),
                          onClose: () => Navigator.of(sheetContext).pop(),
                        ),
                        Expanded(
                          child: FutureBuilder<List<Course>>(
                            future: resultsFuture,
                            builder: (context, snapshot) {
                              final matchingSubjects = tagGroups
                                  .where((item) => item.name == _subjectName)
                                  .toList(growable: false);
                              final subject = matchingSubjects.isEmpty
                                  ? null
                                  : matchingSubjects.first;
                              final results =
                                  (snapshot.data ?? const <Course>[])
                                      .where(
                                        (course) =>
                                            _matchesFilter(course, subject),
                                      )
                                      .toList(growable: false);
                              return Column(
                                children: [
                                  SizedBox(
                                    height: 108,
                                    child: SingleChildScrollView(
                                      padding: const EdgeInsets.fromLTRB(
                                        12,
                                        8,
                                        12,
                                        4,
                                      ),
                                      child: _CourseSearchDock(
                                        controller: _searchController,
                                        filter: _filter,
                                        tagGroups: tagGroups,
                                        subjectName: _subjectName,
                                        tag: _tag,
                                        onFilter: (value) {
                                          setState(() => _filter = value);
                                          setSheetState(() {});
                                        },
                                        onTagFilter: (subjectName, tag) {
                                          _selectTagFilter(subjectName, tag);
                                          setSheetState(() {});
                                        },
                                        onSearch: refreshResults,
                                      ),
                                    ),
                                  ),
                                  const Divider(
                                    height: 1,
                                    color: StudentDensityTokens.line,
                                  ),
                                  Expanded(
                                    child:
                                        snapshot.connectionState ==
                                            ConnectionState.waiting
                                        ? const _MobileCourseLoadingRow()
                                        : snapshot.hasError
                                        ? _MobileCourseLoadErrorRow(
                                            onRetry: refreshResults,
                                          )
                                        : results.isEmpty
                                        ? const _MobileSearchEmptyRow()
                                        : SingleChildScrollView(
                                            padding: const EdgeInsets.symmetric(
                                              horizontal: 12,
                                            ),
                                            child: _MobileCourseList(
                                              courses: results,
                                              square: true,
                                              onOpen: (course) {
                                                Navigator.of(
                                                  sheetContext,
                                                ).pop();
                                                Future<void>.microtask(() {
                                                  if (mounted) {
                                                    _openCourse(course);
                                                  }
                                                });
                                              },
                                            ),
                                          ),
                                  ),
                                  Padding(
                                    padding: const EdgeInsets.fromLTRB(
                                      12,
                                      6,
                                      12,
                                      8,
                                    ),
                                    child: SizedBox(
                                      key: const ValueKey(
                                        'course-mobile-discovery-cta',
                                      ),
                                      width: double.infinity,
                                      height: 47,
                                      child: FilledButton(
                                        onPressed: _loadingMoreCourses
                                            ? null
                                            : _hasMoreCourses &&
                                                  !snapshot.hasError
                                            ? () async {
                                                await _loadMoreCourses();
                                                if (!mounted) return;
                                                setSheetState(() {
                                                  resultsFuture =
                                                      _future ??
                                                      Future.value(
                                                        const <Course>[],
                                                      );
                                                });
                                              }
                                            : refreshResults,
                                        style: FilledButton.styleFrom(
                                          backgroundColor:
                                              StudentDensityTokens.dark,
                                          foregroundColor: Colors.white,
                                          shape: const RoundedRectangleBorder(
                                            borderRadius: BorderRadius.zero,
                                          ),
                                        ),
                                        child: Text(
                                          _loadingMoreCourses
                                              ? '불러오는 중…'
                                              : _hasMoreCourses &&
                                                    !snapshot.hasError
                                              ? '코스 더보기'
                                              : '검색하기',
                                        ),
                                      ),
                                    ),
                                  ),
                                ],
                              );
                            },
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 66),
              ],
            ),
          );
        },
      ),
    );
  }

  Future<void> _showMobileCourseAnalysis(List<Course> courses) {
    return showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => _MobileCourseAnalysisSheet(courses: courses),
    );
  }

  /// 필요한 변수는 선택 코스의 등록·완료 상태다.
  /// 작동 원리: 수강 중 코스는 학습으로, 완료·미등록 코스는 상세로 이동한다.
  void _openCourse(Course course) {
    final page = courseEntryTarget(course) == CourseEntryTarget.learning
        ? CourseLearningPage(course: course)
        : CourseDetailPage(course: course);
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => page)).then((
      _,
    ) {
      if (_classroom && mounted) _load();
    });
  }

  /// 필요한 변수는 비동기 코스 목록·현재 필터·화면 폭이다.
  /// 작동 원리: HTML DOM 순서와 반응형 규칙을 그대로 따라 코스 탐색 화면을 구성한다.
  @override
  Widget build(BuildContext context) {
    if (_classroom) return _catalog(context);
    final mobile = isStudentDensityMobile(context);
    return Scaffold(
      backgroundColor: mobile
          ? StudentDensityTokens.surface
          : StudentDensityTokens.background,
      drawer: mobile ? null : const AppDrawer(),
      bottomNavigationBar: mobile
          ? const MobileStudentBottomAppBar(activeRoute: '/courses')
          : null,
      body: SafeArea(
        child: Column(
          children: [
            if (mobile) _MobileCourseTopBar(onSearch: _showMobileCatalogSearch),
            Expanded(
              child: FutureBuilder<List<Course>>(
                future: _future,
                builder: (context, snapshot) {
                  final active = (snapshot.data ?? const <Course>[])
                      .where(
                        (course) => course.isEnrolled && !course.isCompleted,
                      )
                      .toList(growable: false);
                  final loading =
                      snapshot.connectionState == ConnectionState.waiting;
                  void showAnalysis() => _showMobileCourseAnalysis(active);
                  if (!mobile) {
                    return _DesktopCourseShell(
                      active: active,
                      loading: loading,
                      hasError: snapshot.hasError,
                      onRetry: _load,
                      onDiscover: _showMobileCatalogSearch,
                      onAnalysis: showAnalysis,
                      onOpen: _openCourse,
                    );
                  }
                  return SingleChildScrollView(
                    key: const ValueKey('course-catalog-mobile'),
                    child: StudentDensityPage(
                      padding: EdgeInsets.zero,
                      child: _AtlasMobileCourseCatalog(
                        active: active,
                        loading: loading,
                        hasError: snapshot.hasError,
                        onRetry: _load,
                        onDiscover: _showMobileCatalogSearch,
                        onAnalysis: showAnalysis,
                        onOpen: _openCourse,
                      ),
                    ),
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _DesktopCourseShell extends StatelessWidget {
  const _DesktopCourseShell({
    required this.active,
    required this.loading,
    required this.hasError,
    required this.onRetry,
    required this.onDiscover,
    required this.onAnalysis,
    required this.onOpen,
  });

  final List<Course> active;
  final bool loading;
  final bool hasError;
  final VoidCallback onRetry;
  final VoidCallback onDiscover;
  final VoidCallback onAnalysis;
  final ValueChanged<Course> onOpen;

  @override
  Widget build(BuildContext context) => Row(
    key: const ValueKey('course-desktop-shell'),
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      const _DesktopCourseRail(),
      Expanded(
        child: Column(
          children: [
            _DesktopCourseToolbar(onSearch: onDiscover),
            Expanded(
              child: ColoredBox(
                color: StudentDensityTokens.background,
                child: SingleChildScrollView(
                  key: const ValueKey('course-catalog-desktop'),
                  padding: const EdgeInsets.fromLTRB(18, 22, 18, 48),
                  child: Align(
                    alignment: Alignment.topCenter,
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 760),
                      child: DecoratedBox(
                        key: const ValueKey('course-desktop-panel'),
                        decoration: const BoxDecoration(
                          color: StudentDensityTokens.surface,
                          border: Border(
                            top: BorderSide(color: StudentDensityTokens.ink),
                            right: BorderSide(color: StudentDensityTokens.ink),
                          ),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            _DesktopCourseGroup(
                              key: const ValueKey(
                                'course-desktop-section-active',
                              ),
                              number: '01',
                              title: '학습 중',
                              child: loading
                                  ? const _MobileCourseLoadingRow()
                                  : hasError
                                  ? _MobileCourseLoadErrorRow(onRetry: onRetry)
                                  : active.isEmpty
                                  ? _AtlasMobileCourseEmptyRow(
                                      onDiscover: onDiscover,
                                    )
                                  : _DesktopCourseList(
                                      courses: active,
                                      onOpen: onOpen,
                                    ),
                            ),
                            _DesktopCourseGroup(
                              key: const ValueKey(
                                'course-desktop-section-manage',
                              ),
                              number: '02',
                              title: '코스 관리',
                              child: Column(
                                children: [
                                  _DesktopCourseActionRow(
                                    key: const ValueKey(
                                      'course-desktop-discover',
                                    ),
                                    icon: OpenDesignIconName.search,
                                    title: '새 코스 찾기',
                                    detail: '자료실에서 내 학습에 맞는 코스 찾기',
                                    action: '찾기',
                                    onTap: onDiscover,
                                  ),
                                  _DesktopCourseActionRow(
                                    key: const ValueKey(
                                      'course-desktop-analysis',
                                    ),
                                    icon: OpenDesignIconName.analytics,
                                    title: '코스 진행 분석',
                                    detail: active.isEmpty
                                        ? '평균 진행 0% · 학습 중 0개'
                                        : '평균 진행 ${_averageProgress(active)}% · 학습 중 ${active.length}개',
                                    action: '보기',
                                    onTap: onAnalysis,
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    ],
  );
}

class _DesktopCourseRail extends StatelessWidget {
  const _DesktopCourseRail();

  @override
  Widget build(BuildContext context) => Container(
    key: const ValueKey('course-desktop-rail'),
    width: 76,
    decoration: const BoxDecoration(
      color: StudentDensityTokens.surface,
      border: Border(right: BorderSide(color: StudentDensityTokens.line)),
    ),
    child: Column(
      children: [
        SizedBox(
          height: 64,
          child: Center(
            child: Container(
              width: 34,
              height: 34,
              color: StudentDensityTokens.dark,
              alignment: Alignment.center,
              child: const Text(
                'A',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 15,
                  fontWeight: FontWeight.w900,
                ),
              ),
            ),
          ),
        ),
        const Spacer(),
        _DesktopCourseRailItem(
          icon: OpenDesignIconName.home,
          label: '홈',
          onTap: () => Navigator.of(context).pushNamed('/student/dashboard'),
        ),
        _DesktopCourseRailItem(
          icon: OpenDesignIconName.courses,
          label: '코스',
          active: true,
          onTap: () {},
        ),
        _DesktopCourseRailItem(
          icon: OpenDesignIconName.market,
          label: '자료실',
          onTap: () => Navigator.of(context).pushNamed('/marketplace'),
        ),
        _DesktopCourseRailItem(
          icon: OpenDesignIconName.more,
          label: '더보기',
          onTap: () => toggleAppDrawer(context),
        ),
        const Spacer(),
        Container(
          width: 34,
          height: 34,
          margin: const EdgeInsets.only(bottom: 18),
          color: StudentDensityTokens.dark,
          alignment: Alignment.center,
          child: const Text(
            '학',
            style: TextStyle(
              color: Colors.white,
              fontSize: 12,
              fontWeight: FontWeight.w900,
            ),
          ),
        ),
      ],
    ),
  );
}

class _DesktopCourseRailItem extends StatelessWidget {
  const _DesktopCourseRailItem({
    required this.icon,
    required this.label,
    required this.onTap,
    this.active = false,
  });

  final OpenDesignIconName icon;
  final String label;
  final VoidCallback onTap;
  final bool active;

  @override
  Widget build(BuildContext context) => SizedBox(
    width: 64,
    height: 56,
    child: Material(
      color: active ? StudentDensityTokens.dark : Colors.transparent,
      child: InkWell(
        onTap: onTap,
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            OpenDesignIcon(
              icon,
              size: 19,
              color: active ? Colors.white : StudentDensityTokens.ink,
            ),
            const SizedBox(height: 4),
            Text(
              label,
              style: TextStyle(
                color: active ? Colors.white : StudentDensityTokens.ink,
                fontSize: 9,
                fontWeight: FontWeight.w900,
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

class _DesktopCourseToolbar extends StatelessWidget {
  const _DesktopCourseToolbar({required this.onSearch});

  final VoidCallback onSearch;

  @override
  Widget build(BuildContext context) => Container(
    key: const ValueKey('course-desktop-toolbar'),
    height: 64,
    padding: const EdgeInsets.fromLTRB(22, 8, 18, 8),
    decoration: const BoxDecoration(
      color: StudentDensityTokens.surface,
      border: Border(bottom: BorderSide(color: StudentDensityTokens.line)),
    ),
    child: Row(
      children: [
        _DesktopCourseSquareButton(
          icon: OpenDesignIconName.back,
          tooltip: '뒤로',
          onTap: () => Navigator.of(context).maybePop(),
        ),
        const SizedBox(width: 12),
        const Text(
          '나의 코스',
          style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900),
        ),
        const Spacer(),
        _DesktopCourseSquareButton(
          icon: OpenDesignIconName.search,
          tooltip: '코스 검색',
          onTap: onSearch,
        ),
        const SizedBox(width: 8),
        _DesktopCourseSquareButton(
          icon: OpenDesignIconName.bell,
          tooltip: '알림',
          onTap: () => showStudentNotifications(context),
        ),
      ],
    ),
  );
}

class _DesktopCourseSquareButton extends StatelessWidget {
  const _DesktopCourseSquareButton({
    required this.icon,
    required this.tooltip,
    required this.onTap,
  });

  final OpenDesignIconName icon;
  final String tooltip;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Tooltip(
    message: tooltip,
    child: SizedBox(
      width: 44,
      height: 44,
      child: Material(
        color: StudentDensityTokens.surface,
        shape: const RoundedRectangleBorder(
          side: BorderSide(color: StudentDensityTokens.line),
        ),
        child: InkWell(
          onTap: onTap,
          child: Center(child: OpenDesignIcon(icon, size: 20)),
        ),
      ),
    ),
  );
}

class _DesktopCourseGroup extends StatelessWidget {
  const _DesktopCourseGroup({
    super.key,
    required this.number,
    required this.title,
    required this.child,
  });

  final String number;
  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.fromLTRB(34, 30, 34, 28),
    decoration: const BoxDecoration(
      border: Border(
        left: BorderSide(color: StudentDensityTokens.ink),
        bottom: BorderSide(color: StudentDensityTokens.ink),
      ),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.baseline,
          textBaseline: TextBaseline.alphabetic,
          children: [
            Text(
              number,
              style: const TextStyle(
                fontSize: 10,
                letterSpacing: 1.2,
                fontWeight: FontWeight.w900,
              ),
            ),
            const SizedBox(width: 16),
            Text(
              title,
              style: const TextStyle(
                fontSize: 24,
                letterSpacing: -1,
                fontWeight: FontWeight.w900,
              ),
            ),
          ],
        ),
        const SizedBox(height: 24),
        DecoratedBox(
          decoration: const BoxDecoration(
            border: Border(top: BorderSide(color: StudentDensityTokens.line)),
          ),
          child: child,
        ),
      ],
    ),
  );
}

class _DesktopCourseList extends StatelessWidget {
  const _DesktopCourseList({required this.courses, required this.onOpen});

  final List<Course> courses;
  final ValueChanged<Course> onOpen;

  @override
  Widget build(BuildContext context) => Column(
    children: [
      for (var index = 0; index < courses.length; index++)
        _DesktopOwnedCourseRow(
          key: ValueKey('course-desktop-row-${courses[index].id}'),
          course: courses[index],
          current: index == 0,
          onTap: () => onOpen(courses[index]),
        ),
    ],
  );
}

class _DesktopOwnedCourseRow extends StatelessWidget {
  const _DesktopOwnedCourseRow({
    super.key,
    required this.course,
    required this.current,
    required this.onTap,
  });

  final Course course;
  final bool current;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final progress = course.progress.clamp(0.0, 1.0);
    final meta = course.lastAction?.trim().isNotEmpty == true
        ? course.lastAction!.trim()
        : '${course.level} · ${course.duration}';
    return InkWell(
      onTap: onTap,
      child: Container(
        height: 82,
        padding: const EdgeInsets.symmetric(vertical: 14),
        decoration: const BoxDecoration(
          border: Border(bottom: BorderSide(color: StudentDensityTokens.line)),
        ),
        child: Row(
          children: [
            const SizedBox(
              width: 24,
              child: OpenDesignIcon(OpenDesignIconName.courses, size: 22),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Flexible(
                        child: Text(
                          course.title,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w900,
                          ),
                        ),
                      ),
                      if (current) ...[
                        const SizedBox(width: 8),
                        Container(
                          color: StudentDensityTokens.dark,
                          padding: const EdgeInsets.fromLTRB(5, 2, 5, 2),
                          child: const Text(
                            '현재',
                            style: TextStyle(
                              color: Colors.white,
                              fontSize: 7,
                              fontWeight: FontWeight.w900,
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 5),
                  Text(
                    meta,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: StudentDensityTokens.muted,
                      fontSize: 10,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 6),
                  SizedBox(
                    width: 240,
                    child: LinearProgressIndicator(
                      value: progress,
                      minHeight: 4,
                      color: StudentDensityTokens.dark,
                      backgroundColor: StudentDensityTokens.surfaceMuted,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 14),
            Text(
              '${(progress * 100).round()}%',
              style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w900),
            ),
            const SizedBox(width: 14),
            Text(
              current ? '이어하기' : '코스 보기',
              style: const TextStyle(
                color: StudentDensityTokens.muted,
                fontSize: 9,
                fontWeight: FontWeight.w900,
              ),
            ),
            const SizedBox(width: 14),
            const Text(
              '→',
              style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900),
            ),
          ],
        ),
      ),
    );
  }
}

class _DesktopCourseActionRow extends StatelessWidget {
  const _DesktopCourseActionRow({
    super.key,
    required this.icon,
    required this.title,
    required this.detail,
    required this.action,
    required this.onTap,
  });

  final OpenDesignIconName icon;
  final String title;
  final String detail;
  final String action;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => InkWell(
    onTap: onTap,
    child: Container(
      height: 82,
      decoration: const BoxDecoration(
        border: Border(bottom: BorderSide(color: StudentDensityTokens.line)),
      ),
      child: Row(
        children: [
          SizedBox(width: 24, child: OpenDesignIcon(icon, size: 22)),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w900,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  detail,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: StudentDensityTokens.muted,
                    fontSize: 10,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
          ),
          Text(
            action,
            style: const TextStyle(
              color: StudentDensityTokens.muted,
              fontSize: 9,
              fontWeight: FontWeight.w900,
            ),
          ),
          const SizedBox(width: 14),
          const Text(
            '→',
            style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900),
          ),
        ],
      ),
    ),
  );
}

class _MobileCourseSheetHeader extends StatelessWidget {
  const _MobileCourseSheetHeader({
    super.key,
    required this.title,
    required this.onClose,
    this.height = 58,
    this.closeKey,
  });

  final String title;
  final VoidCallback onClose;
  final double height;
  final Key? closeKey;

  @override
  Widget build(BuildContext context) => SizedBox(
    height: height,
    child: Row(
      children: [
        const SizedBox(width: 18),
        Expanded(
          child: Text(
            title,
            style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900),
          ),
        ),
        _MobileCourseTopAction(
          key: closeKey,
          tooltip: '닫기',
          icon: Icons.close,
          onPressed: onClose,
        ),
        const SizedBox(width: 6),
      ],
    ),
  );
}

class _MobileCourseTopBar extends StatelessWidget {
  const _MobileCourseTopBar({required this.onSearch});

  final VoidCallback onSearch;

  @override
  Widget build(BuildContext context) => Container(
    key: const ValueKey('course-mobile-top-bar'),
    height: 64,
    padding: const EdgeInsets.fromLTRB(12, 0, 12, 0),
    decoration: const BoxDecoration(
      color: StudentDensityTokens.surface,
      border: Border(bottom: BorderSide(color: Color(0xFFE1E1E4))),
    ),
    child: Row(
      children: [
        _MobileCourseTopAction(
          key: const ValueKey('course-mobile-back'),
          tooltip: '뒤로',
          icon: Icons.arrow_back_ios_new,
          size: 44,
          onPressed: () => Navigator.of(context).maybePop(),
        ),
        const SizedBox(width: 12),
        const Expanded(
          child: Text(
            '나의 코스',
            style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900),
          ),
        ),
        _MobileCourseTopAction(
          key: const ValueKey('course-mobile-search'),
          tooltip: '코스 검색',
          icon: Icons.search,
          onPressed: onSearch,
        ),
        const SizedBox(width: 7),
        _MobileCourseTopAction(
          tooltip: '알림',
          icon: Icons.notifications_none,
          onPressed: () => Navigator.of(context).pushNamed('/notifications'),
        ),
      ],
    ),
  );
}

class _MobileCourseTopAction extends StatelessWidget {
  const _MobileCourseTopAction({
    super.key,
    required this.tooltip,
    required this.icon,
    required this.onPressed,
    this.size = 48,
  });

  final String tooltip;
  final IconData icon;
  final VoidCallback onPressed;
  final double size;

  @override
  Widget build(BuildContext context) => SizedBox(
    width: size,
    height: size,
    child: IconButton(
      tooltip: tooltip,
      onPressed: onPressed,
      style: IconButton.styleFrom(
        shape: const RoundedRectangleBorder(),
        side: const BorderSide(color: Color(0xFFE1E1E4)),
      ),
      icon: Icon(icon, size: 20),
    ),
  );
}

class _AtlasMobileCourseCatalog extends StatelessWidget {
  const _AtlasMobileCourseCatalog({
    required this.active,
    required this.loading,
    required this.hasError,
    required this.onRetry,
    required this.onDiscover,
    required this.onAnalysis,
    required this.onOpen,
  });

  final List<Course> active;
  final bool loading;
  final bool hasError;
  final VoidCallback onRetry;
  final VoidCallback onDiscover;
  final VoidCallback onAnalysis;
  final ValueChanged<Course> onOpen;

  @override
  Widget build(BuildContext context) => Column(
    key: const ValueKey('course-catalog-mobile-redesign'),
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      _AtlasMobileCourseGroup(
        key: const ValueKey('course-mobile-group-active'),
        number: '01',
        title: '학습 중',
        child: loading
            ? const _MobileCourseLoadingRow()
            : hasError
            ? _MobileCourseLoadErrorRow(onRetry: onRetry)
            : active.isEmpty
            ? _AtlasMobileCourseEmptyRow(onDiscover: onDiscover)
            : _AtlasMobileCourseList(courses: active, onOpen: onOpen),
      ),
      _AtlasMobileCourseGroup(
        key: const ValueKey('course-mobile-group-manage'),
        number: '02',
        title: '코스 관리',
        child: Column(
          children: [
            _AtlasMobileCourseActionRow(
              key: const ValueKey('course-mobile-discover'),
              icon: Icons.search,
              title: '새 코스 찾기',
              detail: '자료실에서 내 학습에 맞는 코스 찾기',
              onTap: onDiscover,
            ),
            _AtlasMobileCourseActionRow(
              key: const ValueKey('course-mobile-analysis'),
              icon: Icons.bar_chart,
              title: '코스 진행 분석',
              detail: active.isEmpty
                  ? '평균 진행 0% · 학습 중 0개'
                  : '평균 진행 ${_averageProgress(active)}% · 학습 중 ${active.length}개',
              onTap: onAnalysis,
            ),
          ],
        ),
      ),
    ],
  );
}

int _averageProgress(List<Course> courses) {
  if (courses.isEmpty) return 0;
  final total = courses.fold<double>(
    0,
    (sum, course) => sum + course.progress.clamp(0, 1),
  );
  return (total / courses.length * 100).round();
}

class _MobileCourseAnalysisSheet extends StatelessWidget {
  const _MobileCourseAnalysisSheet({required this.courses});

  final List<Course> courses;

  @override
  Widget build(BuildContext context) => FractionallySizedBox(
    heightFactor: .72,
    child: Material(
      key: const ValueKey('course-mobile-analysis-sheet'),
      color: StudentDensityTokens.surface,
      shape: const RoundedRectangleBorder(),
      child: SafeArea(
        top: false,
        child: Column(
          children: [
            _MobileCourseSheetHeader(
              title: '코스 진행 분석',
              onClose: () => Navigator.of(context).pop(),
            ),
            Container(
              padding: const EdgeInsets.all(18),
              color: StudentDensityTokens.dark,
              child: Row(
                children: [
                  const Expanded(
                    child: Text(
                      '보유한 코스의 진행 상태를 비교합니다.',
                      style: TextStyle(color: Colors.white70, fontSize: 10),
                    ),
                  ),
                  Text(
                    '${_averageProgress(courses)}%',
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 34,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: courses.isEmpty
                  ? const Center(
                      child: Text(
                        '분석할 진행 중 코스가 없어요',
                        style: TextStyle(fontWeight: FontWeight.w800),
                      ),
                    )
                  : ListView(
                      padding: const EdgeInsets.symmetric(horizontal: 18),
                      children: [
                        for (final course in courses)
                          _MobileCourseAnalysisRow(course: course),
                      ],
                    ),
            ),
          ],
        ),
      ),
    ),
  );
}

class _MobileCourseAnalysisRow extends StatelessWidget {
  const _MobileCourseAnalysisRow({required this.course});

  final Course course;

  @override
  Widget build(BuildContext context) {
    final progress = course.progress.clamp(0.0, 1.0);
    return SizedBox(
      height: 60,
      child: Row(
        children: [
          Expanded(
            child: Text(
              course.title,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w900),
            ),
          ),
          SizedBox(
            width: 96,
            child: LinearProgressIndicator(
              value: progress,
              minHeight: 4,
              color: StudentDensityTokens.dark,
              backgroundColor: StudentDensityTokens.surfaceMuted,
            ),
          ),
          const SizedBox(width: 10),
          Text(
            '${(progress * 100).round()}%',
            style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w900),
          ),
        ],
      ),
    );
  }
}

class _AtlasMobileCourseGroup extends StatelessWidget {
  const _AtlasMobileCourseGroup({
    super.key,
    required this.number,
    required this.title,
    required this.child,
  });

  final String number;
  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.fromLTRB(18, 24, 18, 22),
    decoration: const BoxDecoration(
      color: StudentDensityTokens.surface,
      border: Border(bottom: BorderSide(color: Color(0xFFE1E1E4))),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SizedBox(
          height: 33,
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              SizedBox(
                width: 30,
                child: Text(
                  number,
                  style: const TextStyle(
                    fontSize: 10,
                    letterSpacing: 1.2,
                    fontWeight: FontWeight.w900,
                  ),
                ),
              ),
              Text(
                title,
                style: const TextStyle(
                  fontSize: 23,
                  letterSpacing: -1,
                  fontWeight: FontWeight.w900,
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 20),
        DecoratedBox(
          decoration: const BoxDecoration(
            border: Border(top: BorderSide(color: Color(0xFFE1E1E4))),
          ),
          child: child,
        ),
      ],
    ),
  );
}

class _AtlasMobileCourseList extends StatelessWidget {
  const _AtlasMobileCourseList({required this.courses, required this.onOpen});

  final List<Course> courses;
  final ValueChanged<Course> onOpen;

  @override
  Widget build(BuildContext context) => Column(
    children: [
      for (var index = 0; index < courses.length; index++)
        _AtlasMobileOwnedCourseRow(
          key: ValueKey('course-mobile-row-${courses[index].id}'),
          course: courses[index],
          current: index == 0,
          onTap: () => onOpen(courses[index]),
        ),
    ],
  );
}

class _AtlasMobileOwnedCourseRow extends StatelessWidget {
  const _AtlasMobileOwnedCourseRow({
    super.key,
    required this.course,
    required this.current,
    required this.onTap,
  });

  final Course course;
  final bool current;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final progress = course.progress.clamp(0.0, 1.0);
    final meta = course.lastAction?.trim().isNotEmpty == true
        ? course.lastAction!.trim()
        : '${course.level} · ${course.duration}';
    return InkWell(
      onTap: onTap,
      child: Container(
        height: 82,
        padding: const EdgeInsets.symmetric(vertical: 12),
        decoration: const BoxDecoration(
          border: Border(bottom: BorderSide(color: Color(0xFFE1E1E4))),
        ),
        child: Row(
          children: [
            const SizedBox(
              width: 24,
              child: Icon(Icons.bookmark_border, size: 21),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Flexible(
                        child: Text(
                          course.title,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w900,
                          ),
                        ),
                      ),
                      if (current) ...[
                        const SizedBox(width: 7),
                        Container(
                          color: StudentDensityTokens.dark,
                          padding: const EdgeInsets.fromLTRB(5, 2, 5, 2),
                          child: const Text(
                            '현재',
                            style: TextStyle(
                              color: Colors.white,
                              fontSize: 7,
                              fontWeight: FontWeight.w900,
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 5),
                  Text(
                    meta,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: StudentDensityTokens.muted,
                      fontSize: 9,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 7),
                  LinearProgressIndicator(
                    value: progress,
                    minHeight: 4,
                    color: StudentDensityTokens.dark,
                    backgroundColor: StudentDensityTokens.surfaceMuted,
                  ),
                ],
              ),
            ),
            const SizedBox(width: 10),
            SizedBox(
              width: 32,
              child: Text(
                '${(progress * 100).round()}%',
                textAlign: TextAlign.right,
                style: const TextStyle(
                  fontSize: 9,
                  fontWeight: FontWeight.w900,
                ),
              ),
            ),
            const SizedBox(width: 8),
            const Icon(Icons.arrow_forward, size: 16),
          ],
        ),
      ),
    );
  }
}

class _AtlasMobileCourseActionRow extends StatelessWidget {
  const _AtlasMobileCourseActionRow({
    super.key,
    required this.icon,
    required this.title,
    required this.detail,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String detail;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => InkWell(
    onTap: onTap,
    child: Container(
      height: 82,
      decoration: const BoxDecoration(
        border: Border(bottom: BorderSide(color: Color(0xFFE1E1E4))),
      ),
      child: Row(
        children: [
          SizedBox(width: 24, child: Icon(icon, size: 21)),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w900,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  detail,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: StudentDensityTokens.muted,
                    fontSize: 9,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 10),
          const Icon(Icons.arrow_forward, size: 16),
        ],
      ),
    ),
  );
}

class _AtlasMobileCourseEmptyRow extends StatelessWidget {
  const _AtlasMobileCourseEmptyRow({required this.onDiscover});

  final VoidCallback onDiscover;

  @override
  Widget build(BuildContext context) => InkWell(
    key: const ValueKey('course-mobile-empty-state'),
    onTap: onDiscover,
    child: Container(
      height: 82,
      decoration: const BoxDecoration(
        border: Border(bottom: BorderSide(color: Color(0xFFE1E1E4))),
      ),
      child: const Row(
        children: [
          SizedBox(width: 24, child: Icon(Icons.bookmark_border, size: 21)),
          SizedBox(width: 12),
          Expanded(
            child: Text(
              '진행 중인 코스가 없어요',
              style: TextStyle(fontSize: 13, fontWeight: FontWeight.w900),
            ),
          ),
          Text(
            '찾기',
            style: TextStyle(fontSize: 9, fontWeight: FontWeight.w900),
          ),
          SizedBox(width: 10),
          Icon(Icons.arrow_forward, size: 16),
        ],
      ),
    ),
  );
}

class _MobileCourseLoadingRow extends StatelessWidget {
  const _MobileCourseLoadingRow();

  @override
  Widget build(BuildContext context) => const SizedBox(
    key: ValueKey('course-mobile-loading'),
    height: 82,
    child: Center(
      child: SizedBox.square(
        dimension: 22,
        child: CircularProgressIndicator(strokeWidth: 2),
      ),
    ),
  );
}

class _MobileCourseLoadErrorRow extends StatelessWidget {
  const _MobileCourseLoadErrorRow({required this.onRetry});

  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => InkWell(
    onTap: onRetry,
    child: const SizedBox(
      key: ValueKey('course-mobile-load-error'),
      height: 82,
      child: Row(
        children: [
          SizedBox(width: 24, child: Icon(Icons.refresh, size: 21)),
          SizedBox(width: 12),
          Expanded(
            child: Text(
              '코스를 불러오지 못했어요',
              style: TextStyle(fontSize: 13, fontWeight: FontWeight.w900),
            ),
          ),
          Text(
            '다시 시도',
            style: TextStyle(fontSize: 9, fontWeight: FontWeight.w900),
          ),
          SizedBox(width: 10),
          Icon(Icons.arrow_forward, size: 16),
        ],
      ),
    ),
  );
}

class _MobileSearchEmptyRow extends StatelessWidget {
  const _MobileSearchEmptyRow();

  @override
  Widget build(BuildContext context) => const SizedBox(
    height: 82,
    child: Align(
      alignment: Alignment.centerLeft,
      child: Text(
        '조건에 맞는 코스가 없어요',
        style: TextStyle(fontSize: 13, fontWeight: FontWeight.w900),
      ),
    ),
  );
}

class _MobileCourseList extends StatelessWidget {
  const _MobileCourseList({
    required this.courses,
    required this.onOpen,
    this.square = false,
  });
  final List<Course> courses;
  final ValueChanged<Course> onOpen;
  final bool square;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(
      color: StudentDensityTokens.surface,
      borderRadius: square ? BorderRadius.zero : BorderRadius.zero,
      border: Border.all(color: StudentDensityTokens.line),
    ),
    child: Column(
      children: [
        for (var index = 0; index < courses.length; index++) ...[
          InkWell(
            onTap: () => onOpen(courses[index]),
            borderRadius: square
                ? BorderRadius.zero
                : index == 0
                ? const BorderRadius.vertical(top: Radius.zero)
                : index == courses.length - 1
                ? const BorderRadius.vertical(bottom: Radius.zero)
                : BorderRadius.zero,
            child: SizedBox(
              height: square ? 82 : null,
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 12,
                ),
                child: Row(
                  children: [
                    _MobileCourseStatusIcon(course: courses[index]),
                    const SizedBox(width: 13),
                    Expanded(child: _CourseRowCopy(course: courses[index])),
                    const SizedBox(width: 8),
                    const Icon(Icons.chevron_right_rounded, size: 20),
                  ],
                ),
              ),
            ),
          ),
          if (index != courses.length - 1)
            const Divider(height: 1, color: StudentDensityTokens.line),
        ],
      ],
    ),
  );
}

/// 필요한 변수: 코스 완료·수강 상태다.
/// 작동 원리: 상태를 작은 단색 아이콘으로 치환해 반복 상태 알약과 긴 텍스트를 제거한다.
class _MobileCourseStatusIcon extends StatelessWidget {
  const _MobileCourseStatusIcon({required this.course});
  final Course course;

  @override
  Widget build(BuildContext context) {
    final completed = course.isCompleted;
    final active = course.isEnrolled && !completed;
    return Container(
      width: 38,
      height: 38,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: active
            ? StudentDensityTokens.dark
            : StudentDensityTokens.surfaceMuted,
        borderRadius: BorderRadius.zero,
      ),
      child: Icon(
        completed
            ? Icons.check_rounded
            : active
            ? Icons.play_arrow_rounded
            : Icons.menu_book_outlined,
        size: 19,
        color: active ? Colors.white : StudentDensityTokens.ink,
      ),
    );
  }
}

class _CourseSearchDock extends StatelessWidget {
  const _CourseSearchDock({
    required this.controller,
    required this.filter,
    required this.tagGroups,
    required this.subjectName,
    required this.tag,
    required this.onFilter,
    required this.onTagFilter,
    required this.onSearch,
  });

  static const filters = ['전체', '수강 중', '추천', '배정됨', '완료 코스'];

  final TextEditingController controller;
  final String filter;
  final List<GenerationTagGroup> tagGroups;
  final String? subjectName;
  final String? tag;
  final ValueChanged<String> onFilter;
  final void Function(String? subjectName, String? tag) onTagFilter;
  final VoidCallback onSearch;

  /// 필요한 변수는 검색어·상태 필터·fix_gen.py 과목별 태그 목록이다.
  /// 작동 원리: 모바일은 무테 표면과 큰 입력·필터를 사용하고 PC는 기존 검색 도크를 유지한다.
  @override
  Widget build(BuildContext context) {
    final mobile = isStudentDensityMobile(context);
    if (mobile) {
      return Container(
        key: const ValueKey('course-mobile-search-dock'),
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: StudentDensityTokens.surface,
          borderRadius: BorderRadius.zero,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: _SearchInput(
                    controller: controller,
                    onSearch: onSearch,
                  ),
                ),
                const SizedBox(width: 8),
                SizedBox(
                  width: 50,
                  height: 50,
                  child: FilledButton(
                    key: const ValueKey('course-mobile-search-button'),
                    onPressed: onSearch,
                    style: FilledButton.styleFrom(
                      padding: EdgeInsets.zero,
                      backgroundColor: StudentDensityTokens.dark,
                      foregroundColor: Colors.white,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.zero,
                      ),
                    ),
                    child: const Icon(Icons.search_rounded, size: 22),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  for (final label in filters)
                    Padding(
                      padding: const EdgeInsets.only(right: 7),
                      child: _FilterChip(
                        label: label,
                        selected: label == filter,
                        onSelected: () => onFilter(label),
                      ),
                    ),
                  if (tagGroups.isNotEmpty) ...[
                    _FilterChip(
                      label: '전체 과목',
                      selected: subjectName == null,
                      onSelected: () => onTagFilter(null, null),
                    ),
                    for (final group in tagGroups)
                      Padding(
                        padding: const EdgeInsets.only(left: 7),
                        child: _FilterChip(
                          label: group.label,
                          selected: group.name == subjectName,
                          onSelected: () => onTagFilter(group.name, null),
                        ),
                      ),
                  ],
                ],
              ),
            ),
            if (tagGroups.isNotEmpty && subjectName != null) ...[
              const SizedBox(height: 8),
              Wrap(
                spacing: 7,
                runSpacing: 7,
                children: [
                  for (final group in tagGroups.where(
                    (item) => item.name == subjectName,
                  ))
                    for (final item in group.tags)
                      _FilterChip(
                        label: '#$item',
                        selected: item == tag,
                        onSelected: () =>
                            onTagFilter(group.name, item == tag ? null : item),
                      ),
                ],
              ),
            ],
          ],
        ),
      );
    }
    return StudentDensitySurface(
      radius: 20,
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          mobile
              ? Row(
                  children: [
                    Expanded(
                      child: _SearchInput(
                        controller: controller,
                        onSearch: onSearch,
                      ),
                    ),
                    IconButton(
                      tooltip: '코스 검색',
                      onPressed: onSearch,
                      icon: const Icon(Icons.search_rounded),
                    ),
                  ],
                )
              : Row(
                  children: [
                    Expanded(
                      child: _SearchInput(
                        controller: controller,
                        onSearch: onSearch,
                      ),
                    ),
                    const SizedBox(width: 8),
                    FilledButton(onPressed: onSearch, child: const Text('검색')),
                  ],
                ),
          const SizedBox(height: 8),
          mobile
              ? SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      for (final label in filters)
                        Padding(
                          padding: const EdgeInsets.only(right: 5),
                          child: _FilterChip(
                            label: label,
                            selected: label == filter,
                            onSelected: () => onFilter(label),
                          ),
                        ),
                      if (tagGroups.isNotEmpty) ...[
                        _FilterChip(
                          label: '전체 과목',
                          selected: subjectName == null,
                          onSelected: () => onTagFilter(null, null),
                        ),
                        for (final group in tagGroups)
                          Padding(
                            padding: const EdgeInsets.only(left: 5),
                            child: _FilterChip(
                              label: group.label,
                              selected: group.name == subjectName,
                              onSelected: () => onTagFilter(group.name, null),
                            ),
                          ),
                      ],
                    ],
                  ),
                )
              : Wrap(
                  spacing: 5,
                  runSpacing: 5,
                  children: [
                    for (final label in filters)
                      _FilterChip(
                        label: label,
                        selected: label == filter,
                        onSelected: () => onFilter(label),
                      ),
                    if (tagGroups.isNotEmpty) ...[
                      _FilterChip(
                        label: '전체 과목',
                        selected: subjectName == null,
                        onSelected: () => onTagFilter(null, null),
                      ),
                      for (final group in tagGroups)
                        _FilterChip(
                          label: group.label,
                          selected: group.name == subjectName,
                          onSelected: () => onTagFilter(group.name, null),
                        ),
                    ],
                  ],
                ),
          if (tagGroups.isNotEmpty) ...[
            if (subjectName != null) ...[
              const SizedBox(height: 8),
              Wrap(
                spacing: 5,
                runSpacing: 5,
                children: [
                  for (final group in tagGroups.where(
                    (item) => item.name == subjectName,
                  ))
                    for (final item in group.tags)
                      _FilterChip(
                        label: '#$item',
                        selected: item == tag,
                        onSelected: () =>
                            onTagFilter(group.name, item == tag ? null : item),
                      ),
                ],
              ),
            ],
          ],
        ],
      ),
    );
  }
}

class _FilterChip extends StatelessWidget {
  const _FilterChip({
    required this.label,
    required this.selected,
    required this.onSelected,
  });

  final String label;
  final bool selected;
  final VoidCallback onSelected;

  /// 필요한 변수는 라벨·선택 여부·선택 콜백이다.
  /// 작동 원리: 모바일은 큰 무테 칩으로 가독성과 터치 영역을 확보하고 PC 밀도는 유지한다.
  @override
  Widget build(BuildContext context) {
    final mobile = isStudentDensityMobile(context);
    return ChoiceChip(
      label: Text(label),
      selected: selected,
      onSelected: (_) => onSelected(),
      showCheckmark: false,
      side: BorderSide.none,
      backgroundColor: StudentDensityTokens.surfaceMuted,
      selectedColor: StudentDensityTokens.dark,
      labelStyle: TextStyle(
        color: selected ? Colors.white : StudentDensityTokens.muted,
        fontSize: mobile ? 13 : 10,
        fontWeight: FontWeight.w800,
      ),
      padding: EdgeInsets.symmetric(
        horizontal: mobile ? 11 : 7,
        vertical: mobile ? 8 : 0,
      ),
    );
  }
}

class _SearchInput extends StatelessWidget {
  const _SearchInput({required this.controller, required this.onSearch});

  final TextEditingController controller;
  final VoidCallback onSearch;

  /// 필요한 변수는 검색 컨트롤러와 제출 콜백이다.
  /// 작동 원리: 모바일은 큰 회색 입력면을 사용하고 PC는 기존 한 줄 입력 밀도를 유지한다.
  @override
  Widget build(BuildContext context) {
    final mobile = isStudentDensityMobile(context);
    return SizedBox(
      height: mobile ? 50 : null,
      child: TextField(
        controller: controller,
        onSubmitted: (_) => onSearch(),
        textAlignVertical: TextAlignVertical.center,
        decoration: InputDecoration(
          hintText: mobile ? '코스 검색' : '코스명, 설명, 태그로 검색',
          prefixIcon: const Icon(Icons.search_rounded, size: 20),
          filled: mobile,
          fillColor: StudentDensityTokens.surfaceMuted,
          border: InputBorder.none,
          enabledBorder: mobile
              ? OutlineInputBorder(
                  borderSide: BorderSide.none,
                  borderRadius: BorderRadius.zero,
                )
              : InputBorder.none,
          focusedBorder: mobile
              ? OutlineInputBorder(
                  borderSide: BorderSide.none,
                  borderRadius: BorderRadius.zero,
                )
              : InputBorder.none,
          contentPadding: const EdgeInsets.symmetric(horizontal: 14),
          isDense: true,
        ),
        style: TextStyle(fontSize: mobile ? 15 : 13),
      ),
    );
  }
}

class _CourseRowCopy extends StatelessWidget {
  const _CourseRowCopy({required this.course});

  final Course course;

  /// 필요한 변수는 코스 제목과 최근 학습 정보다.
  /// 작동 원리: 최근 행동이 없으면 코스 난이도·강의 수로 보조 문구를 만든다.
  @override
  Widget build(BuildContext context) {
    final meta = course.lastAction?.trim().isNotEmpty == true
        ? course.lastAction!.trim()
        : '${course.level} · ${course.lessons > 0 ? '${course.lessons}번째 모듈' : course.duration}';
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          course.title,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: const TextStyle(
            fontSize: 15,
            height: 1.1,
            fontWeight: FontWeight.w900,
          ),
        ),
        const SizedBox(height: 3),
        Text(
          meta,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: const TextStyle(
            color: StudentDensityTokens.muted,
            fontSize: 9,
            height: 1.1,
          ),
        ),
      ],
    );
  }
}

class _StatusPill extends StatelessWidget {
  const _StatusPill({required this.label});

  final String label;

  /// 필요한 변수는 코스 상태 문구다.
  /// 작동 원리: 카드 우측 상단에 HTML과 같은 작은 회색 상태 캡슐을 표시한다.
  @override
  Widget build(BuildContext context) {
    return Container(
      constraints: const BoxConstraints(minHeight: 28),
      padding: const EdgeInsets.symmetric(horizontal: 9),
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: StudentDensityTokens.surfaceMuted,
        borderRadius: BorderRadius.zero,
        border: Border.all(color: StudentDensityTokens.line),
      ),
      child: Text(
        label,
        style: const TextStyle(
          color: StudentDensityTokens.muted,
          fontSize: 9,
          fontWeight: FontWeight.w900,
        ),
      ),
    );
  }
}

class CourseCard extends StatelessWidget {
  const CourseCard({
    super.key,
    required this.course,
    required this.onTap,
    this.joinedMobileList = false,
  });

  final Course course;
  final VoidCallback onTap;
  final bool joinedMobileList;

  /// 필요한 변수는 코스 정보와 진입 콜백이다.
  /// 작동 원리: 추천 점수·상태·설명·메타·행동을 HTML 전체 코스 카드 순서로 배치한다.
  @override
  Widget build(BuildContext context) {
    final status = course.isCompleted
        ? '완료 · 미리보기'
        : course.isEnrolled
        ? '수강 중'
        : '공개';
    final score = course.targetOvr > 0 ? '${course.targetOvr}' : 'OVR 미설정';
    if (joinedMobileList) {
      return Material(
        color: StudentDensityTokens.surface,
        child: InkWell(
          onTap: onTap,
          child: SizedBox(
            height: 256,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(18, 20, 18, 17),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Container(
                        width: 42,
                        height: 42,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: StudentDensityTokens.surfaceMuted,
                          borderRadius: BorderRadius.zero,
                        ),
                        child: Text(
                          score,
                          style: const TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w900,
                          ),
                        ),
                      ),
                      _StatusPill(label: status),
                    ],
                  ),
                  const SizedBox(height: 28),
                  Text(
                    course.title,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 21,
                      height: 1.16,
                      fontWeight: FontWeight.w900,
                      letterSpacing: -0.8,
                    ),
                  ),
                  const SizedBox(height: 28),
                  Text(
                    course.description,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: StudentDensityTokens.muted,
                      fontSize: 11,
                      height: 1.55,
                    ),
                  ),
                  const Spacer(),
                  Row(
                    children: [
                      _CourseMetaPill(label: course.isCompleted ? '완료' : '공개'),
                      const SizedBox(width: 6),
                      _CourseMetaPill(
                        label: course.lessons > 0
                            ? '${course.lessons}강'
                            : course.level,
                      ),
                      const SizedBox(width: 6),
                      _CourseMetaPill(
                        label: course.isCompleted
                            ? '${(course.progress * 100).round()}%'
                            : course.duration,
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  Text(
                    course.isCompleted ? '미리보기 ›' : '코스 상세 ›',
                    style: const TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      );
    }
    return StudentDensitySurface(
      padding: EdgeInsets.zero,
      onTap: onTap,
      child: SizedBox(
        height: 230,
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    score,
                    style: const TextStyle(
                      fontSize: 28,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                  _StatusPill(label: status),
                ],
              ),
              const SizedBox(height: 20),
              Text(
                course.title,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w900,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                course.description,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  color: StudentDensityTokens.muted,
                  fontSize: 11,
                  height: 1.5,
                ),
              ),
              const Spacer(),
              Text(
                '${course.lessons > 0 ? '${course.lessons}강' : course.level} · ${course.duration}',
                style: const TextStyle(
                  color: StudentDensityTokens.muted,
                  fontSize: 10,
                ),
              ),
              const SizedBox(height: 12),
              Text(
                '$status ›',
                style: const TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w900,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _CourseMetaPill extends StatelessWidget {
  const _CourseMetaPill({required this.label});

  final String label;

  /// 필요한 변수는 코스 공개·분량·기간 메타 문구다.
  /// 작동 원리: HTML 모바일 카드의 9px 회색 캡슐을 같은 높이와 대비로 표시한다.
  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
      decoration: BoxDecoration(
        color: StudentDensityTokens.surfaceMuted,
        borderRadius: BorderRadius.zero,
      ),
      child: Text(
        label,
        style: const TextStyle(
          color: StudentDensityTokens.muted,
          fontSize: 9,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}
