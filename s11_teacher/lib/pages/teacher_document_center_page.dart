import 'package:flutter/material.dart';

import '../services/api_client.dart';
import '../shared/theme/app_colors.dart';
import '../shared/ui/ios26/ios26_chrome.dart';
import '../shared/ui/ios26/teacher_adaptive_panel.dart';
import '../shared/ui/ios26/teacher_studio_shell.dart';
import '../widgets/design_tokens.dart';
import '../widgets/teacher_app_drawer.dart';

class TeacherDocumentCenterPage extends StatefulWidget {
  const TeacherDocumentCenterPage({super.key});

  static const routeName = '/teacher-documents';

  @override
  State<TeacherDocumentCenterPage> createState() =>
      _TeacherDocumentCenterPageState();
}

class _TeacherDocumentCenterPageState extends State<TeacherDocumentCenterPage> {
  final _searchController = TextEditingController();

  List<Map<String, dynamic>> _documents = const [];
  String _selectedFolder = '전체';
  Map<String, dynamic>? _selectedDocument;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _searchController.addListener(() => setState(_syncSelection));
    _loadDocuments();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  void _syncSelection() {
    final visible = _filteredDocuments;
    final id = _documentId(_selectedDocument);
    _selectedDocument =
        visible.where((item) => _documentId(item) == id).firstOrNull ??
        visible.firstOrNull;
  }

  void _selectFolder(String folder) => setState(() {
    _selectedFolder = folder;
    _syncSelection();
  });

  int _request = 0;
  Future<void> _loadDocuments() async {
    final request = ++_request;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final items = await ApiClient.instance.listTeacherDocuments(
        type: 'textbook',
      );
      if (!mounted || request != _request) return;
      setState(() {
        _documents = items;
        if (!_folders.contains(_selectedFolder)) _selectedFolder = '전체';
        _syncSelection();
        _loading = false;
      });
    } catch (_) {
      if (!mounted || request != _request) return;
      setState(() {
        _error = '교재를 불러오지 못했습니다. 연결 상태를 확인한 뒤 다시 시도하세요.';
        _loading = false;
      });
    }
  }

  List<String> get _folders {
    final folders = <String>{'전체'};
    for (final document in _documents) {
      final folder = _text(document['category'], '미분류');
      if (folder.isNotEmpty) folders.add(folder);
    }
    return folders.toList()..sort((a, b) => a == '전체' ? -1 : a.compareTo(b));
  }

  List<Map<String, dynamic>> get _filteredDocuments {
    final query = _searchController.text.trim().toLowerCase();
    return _documents
        .where((document) {
          final folder = _text(document['category'], '미분류');
          if (_selectedFolder != '전체' && folder != _selectedFolder) {
            return false;
          }
          if (query.isEmpty) return true;
          final text = [
            document['title'],
            document['subtitle'],
            document['category'],
            document['tags'],
          ].map(_text).join(' ').toLowerCase();
          return text.contains(query);
        })
        .toList(growable: false);
  }

  String _text(dynamic value, [String fallback = '']) {
    if (value == null) return fallback;
    final text = value.toString().trim();
    return text.isEmpty ? fallback : text;
  }

  String _documentId(Map<String, dynamic>? document) {
    if (document == null) return '';
    return _text(
      document['textbook_id'],
      _text(document['document_id'], _text(document['id'])),
    );
  }

  Future<void> _selectDocument(
    Map<String, dynamic> document, {
    required bool inline,
  }) async {
    setState(() => _selectedDocument = document);
    if (inline) return;
    await showTeacherAdaptivePanel<void>(
      context: context,
      eyebrow: 'DOCUMENT INSPECTOR',
      title: '교재 정보',
      description: '수업에 연결하기 전에 문서 정보와 권한 상태를 확인합니다.',
      icon: Icons.description_outlined,
      maxWidth: 620,
      bodyBuilder: (_) => _DocumentDetail(document: document),
    );
  }

  @override
  Widget build(BuildContext context) {
    return TeacherStudioShell(
      currentRoute: TeacherDocumentCenterPage.routeName,
      eyebrow: 'TEACHING LIBRARY',
      title: '문서함',
      description: '수업에 연결할 교재를 분류하고 필요한 정보를 한 화면에서 확인합니다.',
      onBack: Navigator.of(context).canPop()
          ? () => Navigator.of(context).maybePop()
          : null,
      endDrawer: const TeacherAppDrawer(
        currentRoute: TeacherDocumentCenterPage.routeName,
      ),
      actions: [
        TeacherStudioAction(
          label: '새로고침',
          icon: Icons.refresh_rounded,
          onTap: _loadDocuments,
          primary: true,
        ),
      ],
      child: Padding(
        padding: const EdgeInsets.fromLTRB(18, 0, 18, 18),
        child: ClipRRect(
          borderRadius: const BorderRadius.all(Radius.circular(12)),
          child: ColoredBox(color: Colors.white, child: _buildBody()),
        ),
      ),
    );
  }

  /// 필요 변수: 로딩 상태, 폴더 목록, 검색어와 선택 교재.
  /// 작동 원리: PC는 분류·목록·상세 3열을 유지하고 모바일은 현재 분류와 문서 수를 보여주고 메뉴에서 분류를 바꾼다.
  Widget _buildBody() {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return _ErrorState(message: _error!, onRetry: _loadDocuments);
    }
    return LayoutBuilder(
      builder: (context, constraints) {
        final wide = constraints.maxWidth >= 1040;
        final compact = constraints.maxWidth < 720;
        if (compact) {
          return Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(12, 12, 12, 8),
                child: _DocumentSearchField(controller: _searchController),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(12, 0, 12, 8),
                child: Row(
                  children: [
                    Expanded(
                      child: PopupMenuButton<String>(
                        tooltip: '분류 선택',
                        initialValue: _selectedFolder,
                        onSelected: _selectFolder,
                        itemBuilder: (_) => [
                          for (final f in _folders)
                            PopupMenuItem(value: f, child: Text(f)),
                        ],
                        child: Container(
                          constraints: const BoxConstraints(minHeight: 46),
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 8,
                          ),
                          decoration: BoxDecoration(
                            color: AppColors.surfaceMuted,
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Row(
                            children: [
                              const Icon(
                                Icons.folder_outlined,
                                size: 19,
                                color: AppColors.primary,
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  _selectedFolder,
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w700,
                                    color: AppColors.primary,
                                  ),
                                ),
                              ),
                              const Icon(
                                Icons.expand_more_rounded,
                                color: AppColors.primary,
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Semantics(
                      liveRegion: true,
                      child: Text(
                        '교재 ${_filteredDocuments.length}개',
                        style: const TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(child: _buildDocumentList()),
            ],
          );
        }
        return Row(
          children: [
            SizedBox(
              width: wide ? 250 : 178,
              child: _FolderRail(
                folders: _folders,
                selectedFolder: _selectedFolder,
                onChanged: (folder) => _selectFolder(folder),
              ),
            ),
            Expanded(
              child: Column(
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 16, 16, 12),
                    child: _DocumentSearchField(controller: _searchController),
                  ),
                  Expanded(child: _buildDocumentList(inline: wide)),
                ],
              ),
            ),
            if (wide)
              SizedBox(
                width: 360,
                child: _RightPanel(document: _selectedDocument),
              ),
          ],
        );
      },
    );
  }

  Widget _buildDocumentList({bool inline = false}) {
    final documents = _filteredDocuments;
    if (documents.isEmpty) {
      return Center(
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(_documents.isEmpty ? '아직 등록한 교재가 없어요.' : '조건에 맞는 교재가 없어요.'),
              if (_documents.isNotEmpty)
                TextButton(
                  onPressed: () {
                    _searchController.clear();
                    _selectFolder('전체');
                  },
                  child: const Text('모든 교재 보기'),
                ),
            ],
          ),
        ),
      );
    }
    return ListView.separated(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 20),
      itemCount: documents.length,
      separatorBuilder: (_, __) => const SizedBox(height: 10),
      itemBuilder: (context, index) {
        final document = documents[index];
        return _DocumentTile(
          document: document,
          selected: _documentId(document) == _documentId(_selectedDocument),
          onTap: () => _selectDocument(document, inline: inline),
        );
      },
    );
  }
}

/// 필요 변수: 검색 컨트롤러.
/// 작동 원리: 모든 화면 폭에서 동일한 검색 상태를 사용하되 흑백 작업공간 입력 형태로 표시한다.
class _DocumentSearchField extends StatelessWidget {
  const _DocumentSearchField({required this.controller});

  final TextEditingController controller;

  @override
  Widget build(BuildContext context) {
    return TextField(
      controller: controller,
      textInputAction: TextInputAction.search,
      decoration: InputDecoration(
        suffixIcon: controller.text.isEmpty
            ? null
            : IconButton(
                tooltip: '검색 지우기',
                onPressed: controller.clear,
                icon: const Icon(Icons.clear_rounded),
              ),
        hintText: '교재명, 태그, 폴더 검색',
        prefixIcon: const Icon(Icons.search_rounded, color: Colors.black54),
        filled: true,
        fillColor: const Color(0xFFF4F4F6),
        border: OutlineInputBorder(
          borderRadius: const BorderRadius.all(Radius.circular(12)),
          borderSide: BorderSide.none,
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: const BorderRadius.all(Radius.circular(12)),
          borderSide: const BorderSide(color: Color(0xFFE2E2E6)),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: const BorderRadius.all(Radius.circular(12)),
          borderSide: const BorderSide(color: AppColors.primary, width: 1.5),
        ),
      ),
    );
  }
}

class _FolderRail extends StatelessWidget {
  const _FolderRail({
    required this.folders,
    required this.selectedFolder,
    required this.onChanged,
  });

  final List<String> folders;
  final String selectedFolder;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(14, 16, 10, 16),
      decoration: BoxDecoration(
        color: AppColors.surfaceMuted,
        border: const Border(right: BorderSide(color: AppColors.surfaceBorder)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Padding(
            padding: EdgeInsets.only(left: 8, bottom: 10),
            child: Text(
              '분류',
              style: TextStyle(
                color: kCourseGreen,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          Expanded(
            child: ListView.separated(
              itemCount: folders.length,
              separatorBuilder: (_, __) => const SizedBox(height: 6),
              itemBuilder: (context, index) {
                final folder = folders[index];
                final active = folder == selectedFolder;
                return InkWell(
                  borderRadius: const BorderRadius.all(Radius.circular(12)),
                  onTap: () => onChanged(folder),
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 11,
                    ),
                    decoration: BoxDecoration(
                      color: active ? AppColors.surfaceMuted : Colors.white,
                      borderRadius: const BorderRadius.all(Radius.circular(12)),
                      border: Border.all(
                        color: active
                            ? AppColors.border
                            : AppColors.surfaceBorder,
                      ),
                    ),
                    child: Row(
                      children: [
                        Icon(
                          folder == '전체'
                              ? Icons.inventory_2_outlined
                              : Icons.folder_outlined,
                          color: kCourseGreen,
                          size: 18,
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            folder,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              color: kCourseGreen,
                              fontWeight: active
                                  ? FontWeight.w700
                                  : FontWeight.w600,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

class _DocumentTile extends StatelessWidget {
  const _DocumentTile({
    required this.document,
    required this.selected,
    required this.onTap,
  });

  final Map<String, dynamic> document;
  final bool selected;
  final VoidCallback onTap;

  String _text(dynamic value, [String fallback = '']) {
    if (value == null) return fallback;
    final text = value.toString().trim();
    return text.isEmpty ? fallback : text;
  }

  int _int(dynamic value) {
    if (value is int) return value;
    if (value is num) return value.toInt();
    return int.tryParse(value?.toString() ?? '') ?? 0;
  }

  @override
  Widget build(BuildContext context) {
    final title = _text(document['title'], '제목 없음');
    final subtitle = _text(document['subtitle'], '설명 없음');
    final category = _text(document['category'], '미분류');

    final minutes = _int(
      document['duration_minutes'] ?? document['min_minutes'],
    );

    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: const BorderRadius.all(Radius.circular(12)),
        onTap: onTap,
        child: Ios26FrostedCard(
          radius: 22,
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              Container(
                width: 36,
                height: 36,
                decoration: BoxDecoration(
                  color: kCourseLightGreen.withValues(alpha: 0.16),
                  borderRadius: const BorderRadius.all(Radius.circular(12)),
                ),
                child: const Icon(
                  Icons.auto_stories_rounded,
                  color: kCourseGreen,
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            title,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              color: kCourseGreen,
                              fontSize: 16,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                        if (selected)
                          const Icon(
                            Icons.check_circle_rounded,
                            color: kCourseLightGreen,
                            size: 18,
                          ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      subtitle,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        color: const Color(0xff586475),
                        fontSize: 14,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: [
                        _MiniChip(label: category, icon: Icons.folder_outlined),
                        _MiniChip(
                          label: minutes > 0 ? '$minutes분' : '시간 미지정',
                          icon: Icons.timer_outlined,
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              const Icon(Icons.chevron_right_rounded, color: kCourseGreen),
            ],
          ),
        ),
      ),
    );
  }
}

class _MiniChip extends StatelessWidget {
  const _MiniChip({required this.label, required this.icon});

  final String label;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
      decoration: BoxDecoration(
        color: const Color(0xFFF2F2F4),
        borderRadius: const BorderRadius.all(Radius.circular(12)),
        border: Border.all(color: AppColors.surfaceBorder),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 12, color: kCourseGreen),
          const SizedBox(width: 4),
          Flexible(
            child: Text(
              label,
              style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
            ),
          ),
        ],
      ),
    );
  }
}

class _RightPanel extends StatelessWidget {
  const _RightPanel({required this.document});

  final Map<String, dynamic>? document;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(0, 16, 16, 16),
      child: Column(
        children: [
          const _HowToUsePanel(),
          const SizedBox(height: 12),
          Expanded(child: _DocumentDetail(document: document)),
        ],
      ),
    );
  }
}

class _HowToUsePanel extends StatelessWidget {
  const _HowToUsePanel();

  @override
  Widget build(BuildContext context) {
    return Ios26FrostedCard(
      radius: 24,
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: const [
          _PanelHeader(icon: Icons.help_outline_rounded, title: '문서함 사용방법'),
          SizedBox(height: 12),
          _GuideStep(number: '1', text: '교재를 선택해 ID와 분량을 확인합니다.'),
          _GuideStep(number: '2', text: '코스 생성에서 교재 보기 모듈을 추가합니다.'),
          _GuideStep(number: '3', text: '문서함 교재를 연결하고 페이지 범위와 최소 시간을 설정합니다.'),
          _GuideStep(number: '4', text: '학생은 코스 전용 리더에서만 해당 교재를 열람합니다.'),
        ],
      ),
    );
  }
}

class _GuideStep extends StatelessWidget {
  const _GuideStep({required this.number, required this.text});

  final String number;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CircleAvatar(
            radius: 11,
            backgroundColor: kCourseGreen,
            child: Text(
              number,
              style: const TextStyle(
                color: Colors.white,
                fontSize: 11,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              text,
              style: const TextStyle(fontSize: 14, height: 1.35),
            ),
          ),
        ],
      ),
    );
  }
}

class _DocumentDetail extends StatelessWidget {
  const _DocumentDetail({required this.document});

  final Map<String, dynamic>? document;

  String _text(dynamic value, [String fallback = '']) {
    if (value == null) return fallback;
    final text = value.toString().trim();
    return text.isEmpty ? fallback : text;
  }

  int _int(dynamic value) {
    if (value is int) return value;
    if (value is num) return value.toInt();
    return int.tryParse(value?.toString() ?? '') ?? 0;
  }

  @override
  Widget build(BuildContext context) {
    final item = document;
    if (item == null) {
      return const Ios26FrostedCard(
        radius: 24,
        child: Center(child: Text('교재를 선택하세요.')),
      );
    }
    final title = _text(item['title'], '제목 없음');
    final subtitle = _text(item['subtitle'], '설명 없음');
    final id = _text(
      item['textbook_id'],
      _text(item['document_id'], _text(item['id'], '-')),
    );
    final category = _text(item['category'], '미분류');
    final from = _int(item['page_from']);
    final to = _int(item['page_to']);
    final minMinutes = _int(item['min_minutes'] ?? item['duration_minutes']);
    final tags = item['tags'] is List
        ? (item['tags'] as List).map((e) => e.toString()).toList()
        : _text(item['tags'])
              .split(',')
              .map((tag) => tag.trim())
              .where((tag) => tag.isNotEmpty)
              .toList();

    return Ios26FrostedCard(
      radius: 24,
      padding: const EdgeInsets.all(18),
      child: ListView(
        children: [
          const _PanelHeader(icon: Icons.article_rounded, title: '교재 상세'),
          const SizedBox(height: 16),
          Text(
            title,
            style: const TextStyle(
              color: kCourseGreen,
              fontSize: 20,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            subtitle,
            style: TextStyle(
              color: Colors.black.withValues(alpha: 0.62),
              height: 1.4,
            ),
          ),
          const SizedBox(height: 18),
          _DetailRow(label: '교재 ID', value: id),
          _DetailRow(label: '분류', value: category),
          _DetailRow(
            label: '페이지',
            value: from > 0 && to > 0 ? '$from-$to' : '미지정',
          ),
          _DetailRow(
            label: '최소 시간',
            value: minMinutes > 0 ? '$minMinutes분' : '미지정',
          ),

          const SizedBox(height: 14),
          const Text('태그', style: TextStyle(fontWeight: FontWeight.w700)),
          const SizedBox(height: 8),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: tags.isEmpty
                ? const [Chip(label: Text('태그 없음'))]
                : tags.map((tag) => Chip(label: Text(tag))).toList(),
          ),
        ],
      ),
    );
  }
}

class _PanelHeader extends StatelessWidget {
  const _PanelHeader({required this.icon, required this.title});

  final IconData icon;
  final String title;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Icon(icon, color: kCourseGreen),
        const SizedBox(width: 8),
        Text(
          title,
          style: const TextStyle(
            color: kCourseGreen,
            fontSize: 16,
            fontWeight: FontWeight.w700,
          ),
        ),
      ],
    );
  }
}

class _DetailRow extends StatelessWidget {
  const _DetailRow({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Row(
        children: [
          Expanded(
            child: Text(
              label,
              style: TextStyle(
                color: Colors.black.withValues(alpha: 0.56),
                fontSize: 14,
              ),
            ),
          ),
          Flexible(
            child: Text(
              value,
              textAlign: TextAlign.right,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                color: kCourseGreen,
                fontWeight: FontWeight.w800,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ErrorState extends StatelessWidget {
  const _ErrorState({required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Ios26FrostedCard(
        radius: 24,
        padding: const EdgeInsets.all(20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.error_outline_rounded, color: Colors.red),
            const SizedBox(height: 10),
            Text(message, textAlign: TextAlign.center),
            const SizedBox(height: 14),
            FilledButton.icon(
              onPressed: onRetry,
              icon: const Icon(Icons.refresh_rounded),
              label: const Text('다시 시도'),
            ),
          ],
        ),
      ),
    );
  }
}
