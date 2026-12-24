import 'dart:async';
import 'note_tab.dart' if (dart.library.js_interop) 'note_tab_web.dart';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import 'package:s11/shared/services/storage/local_db.dart';
import 'package:s11/shared/theme/app_colors.dart';
import 'package:s11/shared/ui/student_density/student_density.dart';

class NotepadPage extends StatefulWidget {
  const NotepadPage({super.key, this.persistenceEnabled = true});

  /// 테스트나 임시 세션에서 로컬 DB 입출력을 끌 수 있으며 기본 제품 동작은 저장을 유지한다.
  final bool persistenceEnabled;

  @override
  State<NotepadPage> createState() => _NotepadPageState();
}

class _NotepadPageState extends State<NotepadPage> {
  static const _storageKey = 'notepad_strokes_v2';
  static const _textStorageKey = 'notepad_text_v1';
  static const _baseHeight = 1400.0;
  static const _extendHeight = 1200.0;
  static const _maxHeight = 50000.0;
  static const _minPointDistance = 0.6;
  static const _eraserRadius = 26.0;
  static const _lineGap = 28.0;

  // 색상 팔레트 (빨/파/검 3색만)
  static const List<Color> _penColors = [
    Color(0xFF000000), // 검정
    Color(0xFF1E88E5), // 파랑
    Color(0xFFE53935), // 빨강
  ];

  static const List<double> _penWidths = [1, 3, 5, 8];

  final ScrollController _scrollController = ScrollController();
  final TextEditingController _textController = TextEditingController();
  final ValueNotifier<int> _paintVersion = ValueNotifier<int>(0);
  final List<_Stroke> _strokes = <_Stroke>[];
  final List<_UndoAction> _undoStack = <_UndoAction>[];
  final List<_Stroke> _pendingEraseRemoved = <_Stroke>[];

  double _canvasHeight = _baseHeight;
  _Stroke? _currentStroke;
  _ToolMode _toolMode = _ToolMode.pen;
  _MobileInputMode _mobileInputMode = _MobileInputMode.pen;
  int _nextStrokeOrder = 0;
  Offset? _lastFilteredPoint;
  Offset? _lastPoint;
  Offset? _eraserPosition;
  Timer? _saveTimer;

  bool _showLines = true;
  Color _penColor = Colors.black;
  double _penWidth = 3;
  bool _isHighlighter = false; // 형광펜 모드

  int? _drawingPointer;

  String? _tabKey;
  bool _saveFailed = false;
  bool get _canPersist =>
      widget.persistenceEnabled && (!kIsWeb || _tabKey != null);

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(_handleScroll);
    if (kIsWeb && widget.persistenceEnabled) _tabKey = noteTabKey();
    unawaited(_loadStrokes());
  }

  @override
  void dispose() {
    if (_saveTimer?.isActive ?? false) {
      unawaited(_persistStrokes());
    }
    _scrollController.dispose();
    _textController.dispose();
    _paintVersion.dispose();
    _saveTimer?.cancel();
    super.dispose();
  }

  void _handleScroll() {
    if (!_scrollController.hasClients) return;
    final position = _scrollController.position;
    if (position.pixels > position.maxScrollExtent - 320 &&
        _canvasHeight < _maxHeight) {
      setState(
        () => _canvasHeight = (_canvasHeight + _extendHeight).clamp(
          _baseHeight,
          _maxHeight,
        ),
      );
    }
  }

  Future<void> _loadStrokes() async {
    if (!_canPersist) return;
    String? raw, savedText;
    if (kIsWeb) {
      try {
        final data = readNoteTab(_tabKey!);
        if (data == null) return;
        final entry = jsonDecode(data) as Map;
        raw = entry['ink'] as String?;
        savedText = entry['text'] as String?;
      } catch (_) {
        _tabKey = null;
        return;
      }
    } else {
      raw = await LocalDb.instance.getString(_storageKey);
      savedText = await LocalDb.instance.getString(_textStorageKey);
    }
    if (!mounted) return;
    if (savedText != null) {
      _textController.text = savedText;
    }
    if (raw == null || raw.isEmpty) return;
    try {
      final decoded = jsonDecode(raw);
      if (decoded is! List) return;
      final loaded = <_Stroke>[];
      for (final item in decoded) {
        if (item is Map) {
          loaded.add(_Stroke.fromJson(Map<String, dynamic>.from(item)));
        }
      }
      if (!mounted) return;
      setState(() {
        _strokes
          ..clear()
          ..addAll(loaded..sort((a, b) => a.order.compareTo(b.order)));
        if (loaded.isNotEmpty) _nextStrokeOrder = loaded.last.order + 1;
        _canvasHeight = _estimateHeight(loaded);
      });
      _paintVersion.value += 1;
    } catch (_) {
      // ignore
    }
  }

  double _estimateHeight(List<_Stroke> strokes) {
    var maxY = _baseHeight;
    for (final stroke in strokes) {
      for (final point in stroke.points) {
        if (point.position.dy + 320 > maxY) {
          maxY = point.position.dy + 320;
        }
      }
    }
    return maxY.clamp(_baseHeight, _maxHeight);
  }

  void _scheduleSave() {
    if (!_canPersist) return;
    _saveTimer?.cancel();
    _saveTimer = Timer(const Duration(milliseconds: 500), _persistStrokes);
  }

  Future<void> _persistStrokes() async {
    if (!_canPersist) return;
    final payload = jsonEncode(_strokes.map((e) => e.toJson()).toList());
    final text = _textController.text;
    if (kIsWeb) {
      bool failed = false;
      try {
        writeNoteTab(_tabKey!, jsonEncode({'ink': payload, 'text': text}));
      } catch (_) {
        failed = true;
      }
      if (mounted &&
          _saveFailed != failed &&
          !(_saveTimer?.isActive ?? false)) {
        setState(() => _saveFailed = failed);
      }
      return;
    }
    await LocalDb.instance.setString(_storageKey, payload);
    await LocalDb.instance.setString(_textStorageKey, text);
  }

  void _startStroke(Offset position, double pressure) {
    final stroke = _Stroke(
      color: _penColor,
      baseWidth: _penWidth,
      order: _nextStrokeOrder++,
      isHighlighter: _isHighlighter,
    );
    stroke.addPoint(position, _normalizePressure(pressure));
    _currentStroke = stroke;
    _lastPoint = position;
    _lastFilteredPoint = null;
    _paintVersion.value += 1;
  }

  void _updateStroke(Offset position, double pressure) {
    final last = _lastPoint;
    if (last != null && (position - last).distance < _minPointDistance) {
      return;
    }
    final filtered = _filterPoint(position);
    _currentStroke?.addPoint(filtered, _normalizePressure(pressure));
    _lastPoint = position;
    _paintVersion.value += 1;
  }

  /// 필요한 변수는 현재 작성 중인 획과 실행 취소 스택이다.
  /// 작동 원리는 완성된 획을 저장한 뒤 화면 전체를 갱신해 도구막대의 되돌리기 버튼도 즉시 활성화한다.
  void _endStroke() {
    final stroke = _currentStroke;
    final hasCompletedStroke = stroke != null && stroke.points.isNotEmpty;
    if (stroke != null && stroke.points.isNotEmpty) {
      _strokes.add(stroke);
      _undoStack.add(_AddAction(stroke));
      _scheduleSave();
    }
    _currentStroke = null;
    _lastPoint = null;
    _lastFilteredPoint = null;
    _eraserPosition = null;
    _paintVersion.value += 1;
    if (hasCompletedStroke && mounted) {
      setState(() {});
    }
  }

  void _startEraser(Offset position) {
    _pendingEraseRemoved.clear();
    _eraseAt(position);
    _eraserPosition = position;
    _paintVersion.value += 1;
  }

  void _updateEraser(Offset position) {
    _eraseAt(position);
    _eraserPosition = position;
    _paintVersion.value += 1;
  }

  /// 필요한 변수는 이번 지우개 동작에서 제거한 획 목록이다.
  /// 작동 원리는 제거 묶음을 하나의 실행 취소 항목으로 저장하고 도구 활성 상태를 다시 그린다.
  void _finishEraser() {
    final hasRemovedStroke = _pendingEraseRemoved.isNotEmpty;
    if (hasRemovedStroke) {
      _undoStack.add(_RemoveAction(List<_Stroke>.from(_pendingEraseRemoved)));
      _pendingEraseRemoved.clear();
      _scheduleSave();
    }
    _eraserPosition = null;
    _paintVersion.value += 1;
    if (hasRemovedStroke && mounted) {
      setState(() {});
    }
  }

  void _eraseAt(Offset position) {
    if (_strokes.isEmpty) return;
    final removed = <_Stroke>[];
    for (final stroke in _strokes) {
      if (stroke.hitTestCircle(position, _eraserRadius)) {
        removed.add(stroke);
      }
    }
    if (removed.isEmpty) return;
    _strokes.removeWhere(removed.contains);
    _pendingEraseRemoved.addAll(removed);
  }

  /// 필요한 변수는 마지막 실행 취소 항목과 현재 획 목록이다.
  /// 작동 원리는 추가·삭제 동작을 반대로 적용하고 버튼 활성 상태까지 같은 프레임에 갱신한다.
  void _undo() {
    if (_undoStack.isEmpty) return;
    setState(() {
      final action = _undoStack.removeLast();
      if (action is _AddAction) {
        _strokes.remove(action.stroke);
      } else if (action is _RemoveAction) {
        _strokes.addAll(action.strokes);
        _strokes.sort((a, b) => a.order.compareTo(b.order));
      }
    });
    _paintVersion.value += 1;
    _scheduleSave();
  }

  Future<void> _showMobileToolsSheet() async {
    FocusScope.of(context).unfocus();
    await showModalBottomSheet<void>(
      useSafeArea: true,
      constraints: const BoxConstraints(maxWidth: 480),
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (sheetContext) {
        return StatefulBuilder(
          builder: (context, setSheetState) {
            void updateSheet(VoidCallback update) {
              setState(update);
              setSheetState(() {});
            }

            return SafeArea(
              top: false,
              child: SingleChildScrollView(
                child: Container(
                  margin: const EdgeInsets.fromLTRB(8, 0, 8, 8),
                  padding: const EdgeInsets.fromLTRB(20, 10, 20, 22),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: const BorderRadius.all(Radius.circular(10)),
                    boxShadow: const [
                      BoxShadow(
                        color: Color(0x26000000),
                        blurRadius: 36,
                        offset: Offset(0, -8),
                      ),
                    ],
                  ),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Center(
                        child: Container(
                          width: 42,
                          height: 5,
                          decoration: BoxDecoration(
                            color: const Color(0xFFD6D6D8),
                            borderRadius: const BorderRadius.all(
                              Radius.circular(10),
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 18),
                      const Text(
                        '필기 도구',
                        style: TextStyle(
                          color: StudentDensityTokens.ink,
                          fontSize: 22,
                          fontWeight: FontWeight.w700,
                          letterSpacing: -1,
                        ),
                      ),
                      const SizedBox(height: 5),
                      const Text(
                        '펜 설정을 바꾸면 다음 획부터 적용돼요.',
                        style: TextStyle(
                          color: Color(0xFF68686E),
                          fontSize: 15,
                          height: 1.4,
                        ),
                      ),
                      const SizedBox(height: 22),
                      const Text(
                        '펜 색상',
                        style: TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      const SizedBox(height: 12),
                      Row(
                        children: [
                          for (final color in _penColors) ...[
                            _MobileColorChoice(
                              color: color,
                              selected: _penColor == color,
                              onTap: () => updateSheet(() {
                                _mobileInputMode = _MobileInputMode.pen;
                                _penColor = color;
                                _toolMode = _ToolMode.pen;
                              }),
                            ),
                            const SizedBox(width: 12),
                          ],
                        ],
                      ),
                      const SizedBox(height: 22),
                      const Text(
                        '펜 굵기',
                        style: TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      const SizedBox(height: 12),
                      Row(
                        children: [
                          for (final width in _penWidths)
                            Expanded(
                              child: Padding(
                                padding: const EdgeInsets.only(right: 8),
                                child: _MobileWidthChoice(
                                  width: width,
                                  selected: _penWidth == width,
                                  onTap: () =>
                                      updateSheet(() => _penWidth = width),
                                ),
                              ),
                            ),
                        ],
                      ),
                      const SizedBox(height: 16),
                      _MobileToolSettingRow(
                        icon: Icons.brush_rounded,
                        title: '형광펜',
                        subtitle: '반투명한 펜으로 중요한 부분을 표시합니다.',
                        value: _isHighlighter,
                        onChanged: (value) => updateSheet(() {
                          _isHighlighter = value;
                          if (value) {
                            _mobileInputMode = _MobileInputMode.pen;
                            _toolMode = _ToolMode.pen;
                          }
                        }),
                      ),
                      const SizedBox(height: 10),
                      _MobileToolSettingRow(
                        icon: Icons.grid_on_rounded,
                        title: '노트 줄',
                        subtitle: '필기 간격을 맞추는 가이드 줄을 표시합니다.',
                        value: _showLines,
                        onChanged: (value) =>
                            updateSheet(() => _showLines = value),
                      ),
                      const SizedBox(height: 14),
                      SizedBox(
                        width: double.infinity,
                        height: 54,
                        child: OutlinedButton.icon(
                          onPressed: _strokes.isEmpty
                              ? null
                              : () {
                                  Navigator.of(sheetContext).pop();
                                  Future<void>.delayed(
                                    const Duration(milliseconds: 220),
                                    () {
                                      if (mounted) {
                                        _clearAll();
                                      }
                                    },
                                  );
                                },
                          style: OutlinedButton.styleFrom(
                            foregroundColor: const Color(0xFFB42318),
                            side: const BorderSide(color: Color(0xFFF0C8C4)),
                            shape: RoundedRectangleBorder(
                              borderRadius: const BorderRadius.all(
                                Radius.circular(10),
                              ),
                            ),
                          ),
                          icon: const Icon(Icons.delete_outline_rounded),
                          label: const Text(
                            '모든 필기 지우기',
                            style: TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            );
          },
        );
      },
    );
  }

  void _clearAll() {
    if (_strokes.isEmpty) return;
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(
          borderRadius: const BorderRadius.all(Radius.circular(10)),
        ),
        title: const Text('모두 지우기'),
        content: const Text('손글씨만 모두 지울까요? 타이핑한 내용은 남아요.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('취소'),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(ctx);
              setState(() {
                if (_strokes.isNotEmpty) {
                  _undoStack.add(_RemoveAction(List<_Stroke>.from(_strokes)));
                  _strokes.clear();
                }
                _currentStroke = null;
              });
              _paintVersion.value += 1;
              _scheduleSave();
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFF1f50ed),
              foregroundColor: Colors.white,
            ),
            child: const Text('삭제'),
          ),
        ],
      ),
    );
  }

  Offset _filterPoint(Offset next) {
    const smoothing = 0.55;
    final last = _lastFilteredPoint;
    if (last == null) {
      _lastFilteredPoint = next;
      return next;
    }
    final filtered = Offset(
      last.dx + (next.dx - last.dx) * smoothing,
      last.dy + (next.dy - last.dy) * smoothing,
    );
    _lastFilteredPoint = filtered;
    return filtered;
  }

  double _normalizePressure(double pressure) {
    if (pressure.isNaN || pressure.isInfinite) return 1.0;
    return pressure.clamp(0.0, 1.0);
  }

  void _finishPointer(PointerEvent event) {
    if (_drawingPointer != event.pointer) return;
    _drawingPointer = null;
    if (_toolMode == _ToolMode.pen) {
      _endStroke();
    } else {
      _finishEraser();
    }
  }

  Widget _paper() {
    if (_mobileInputMode == _MobileInputMode.typing) {
      return TextField(
        key: const ValueKey('notepad-text-editor'),
        controller: _textController,
        autofocus: true,
        expands: true,
        maxLines: null,
        minLines: null,
        keyboardType: TextInputType.multiline,
        textAlignVertical: TextAlignVertical.top,
        cursorColor: AppColors.primary,
        style: const TextStyle(
          color: StudentDensityTokens.ink,
          fontSize: 17,
          height: 1.65,
        ),
        onChanged: (_) => _scheduleSave(),
        decoration: const InputDecoration(
          hintText: '내용을 입력하세요',
          filled: false,
          border: InputBorder.none,
          enabledBorder: InputBorder.none,
          focusedBorder: InputBorder.none,
          contentPadding: EdgeInsets.all(20),
        ),
      );
    }
    final moving = _mobileInputMode == _MobileInputMode.move;
    return Scrollbar(
      controller: _scrollController,
      thumbVisibility: moving,
      interactive: moving,
      child: SingleChildScrollView(
        controller: _scrollController,
        physics: moving
            ? const BouncingScrollPhysics()
            : const NeverScrollableScrollPhysics(),
        child: IgnorePointer(
          ignoring: moving,
          child: Listener(
            key: const ValueKey('notepad-canvas'),
            behavior: HitTestBehavior.opaque,
            onPointerDown: (event) {
              // 펜을 대고 있는 동안 다른 손의 터치가 획에 섞이지 않게 한다.
              if (_drawingPointer != null || event.buttons != 1) return;
              _drawingPointer = event.pointer;
              if (_toolMode == _ToolMode.pen) {
                _startStroke(event.localPosition, event.pressure);
              } else {
                _startEraser(event.localPosition);
              }
            },
            onPointerMove: (event) {
              if (_drawingPointer != event.pointer) return;
              if (_toolMode == _ToolMode.pen) {
                _updateStroke(event.localPosition, event.pressure);
              } else {
                _updateEraser(event.localPosition);
              }
            },
            onPointerUp: _finishPointer,
            onPointerCancel: _finishPointer,
            child: RepaintBoundary(
              child: CustomPaint(
                size: Size(double.infinity, _canvasHeight),
                painter: _NotepadPainter(
                  strokes: _strokes,
                  current: () => _currentStroke,
                  toolMode: _toolMode,
                  eraserRadius: _eraserRadius,
                  eraserPosition: () => _eraserPosition,
                  showLines: _showLines,
                  repaint: _paintVersion,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            final mobile =
                constraints.maxWidth <= StudentDensityTokens.mobileBreakpoint;
            final short = constraints.maxHeight < 300;
            final toolbar = _MobileNotepadToolbar(
              key: const ValueKey('notepad-mobile-toolbar'),
              compact: short,
              onHighlighter: mobile
                  ? null
                  : () => setState(() {
                      _mobileInputMode = _MobileInputMode.pen;
                      _toolMode = _ToolMode.pen;
                      _isHighlighter = true;
                    }),
              inputMode: _mobileInputMode,
              toolMode: _toolMode,
              penColor: _penColor,
              isHighlighter: _isHighlighter,
              canUndo: _undoStack.isNotEmpty,
              onTyping: () =>
                  setState(() => _mobileInputMode = _MobileInputMode.typing),
              onMove: () {
                FocusScope.of(context).unfocus();
                setState(() => _mobileInputMode = _MobileInputMode.move);
              },
              onPen: () => setState(() {
                _mobileInputMode = _MobileInputMode.pen;
                _toolMode = _ToolMode.pen;
                _isHighlighter = false;
              }),
              onEraser: () => setState(() {
                _mobileInputMode = _MobileInputMode.pen;
                _toolMode = _ToolMode.eraser;
              }),
              onUndo: _undo,
              onTools: _showMobileToolsSheet,
            );
            return Column(
              children: [
                if (!short || !mobile)
                  _NotepadHeader(
                    toolbar: mobile ? null : toolbar,
                    canPersist: _canPersist,
                    saveFailed: _saveFailed,
                    onClose: () => Navigator.maybePop(context),
                  ),
                Expanded(child: _paper()),
                if (mobile)
                  DecoratedBox(
                    decoration: const BoxDecoration(
                      border: Border(top: BorderSide(color: AppColors.border)),
                    ),
                    child: Row(
                      children: [
                        Expanded(child: toolbar),
                        if (short)
                          IconButton(
                            tooltip: '노트 닫기',
                            onPressed: () => Navigator.maybePop(context),
                            icon: const Icon(Icons.close_rounded),
                          ),
                      ],
                    ),
                  ),
              ],
            );
          },
        ),
      ),
    );
  }
}

class _MobileNotepadToolbar extends StatelessWidget {
  const _MobileNotepadToolbar({
    super.key,
    required this.compact,
    required this.inputMode,
    required this.toolMode,
    required this.penColor,
    required this.isHighlighter,
    required this.canUndo,
    required this.onTyping,
    required this.onMove,
    required this.onPen,
    required this.onHighlighter,
    required this.onEraser,
    required this.onUndo,
    required this.onTools,
  });

  final bool compact;
  final _MobileInputMode inputMode;
  final _ToolMode toolMode;
  final Color penColor;
  final bool isHighlighter;
  final bool canUndo;
  final VoidCallback onTyping;
  final VoidCallback onMove;
  final VoidCallback onPen;
  final VoidCallback? onHighlighter;
  final VoidCallback onEraser;
  final VoidCallback onUndo;
  final VoidCallback onTools;

  @override
  Widget build(BuildContext context) {
    final marker = isHighlighter && toolMode == _ToolMode.pen;
    final sharedPen = marker && onHighlighter == null;
    return Material(
      color: Colors.white,
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 4),
          child: Row(
            children: [
              Expanded(
                child: _MobileNotepadAction(
                  compact: compact,
                  tooltip: '타이핑 모드',
                  label: '타이핑',
                  icon: Icons.keyboard_rounded,
                  selected: inputMode == _MobileInputMode.typing,
                  onTap: onTyping,
                ),
              ),
              Expanded(
                child: _MobileNotepadAction(
                  compact: compact,
                  tooltip: '페이지 이동 모드',
                  label: '이동',
                  icon: Icons.pan_tool_alt_outlined,
                  selected: inputMode == _MobileInputMode.move,
                  onTap: onMove,
                ),
              ),
              Expanded(
                child: _MobileNotepadAction(
                  compact: compact,
                  tooltip: '펜',
                  label: sharedPen ? '형광펜' : '펜',
                  icon: sharedPen ? Icons.brush_rounded : Icons.edit_rounded,
                  selected:
                      inputMode == _MobileInputMode.pen &&
                      toolMode == _ToolMode.pen &&
                      (!marker || sharedPen),
                  indicatorColor: penColor,
                  onTap: onPen,
                ),
              ),
              if (onHighlighter != null)
                Expanded(
                  child: _MobileNotepadAction(
                    compact: compact,
                    tooltip: '형광펜',
                    label: '형광펜',
                    icon: Icons.brush_rounded,
                    selected: inputMode == _MobileInputMode.pen && marker,
                    onTap: onHighlighter,
                  ),
                ),
              Expanded(
                child: _MobileNotepadAction(
                  compact: compact,
                  tooltip: '지우개',
                  label: '지우개',
                  icon: Icons.auto_fix_high_rounded,
                  selected:
                      inputMode == _MobileInputMode.pen &&
                      toolMode == _ToolMode.eraser,
                  onTap: onEraser,
                ),
              ),
              Expanded(
                child: _MobileNotepadAction(
                  compact: compact,
                  tooltip: '실행 취소',
                  label: '되돌리기',
                  icon: Icons.undo_rounded,
                  enabled: canUndo,
                  onTap: canUndo ? onUndo : null,
                ),
              ),
              Expanded(
                child: _MobileNotepadAction(
                  compact: compact,
                  tooltip: '필기 도구',
                  label: '도구',
                  icon: Icons.tune_rounded,
                  onTap: onTools,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// 필요한 변수는 도구 아이콘·레이블·선택 및 활성 상태다.
/// 작동 원리는 48px 이상 터치 영역과 텍스트 레이블을 함께 제공해 아이콘 의미를 분명히 한다.
class _MobileNotepadAction extends StatelessWidget {
  const _MobileNotepadAction({
    required this.compact,
    required this.tooltip,
    required this.label,
    required this.icon,
    required this.onTap,
    this.selected = false,
    this.enabled = true,
    this.indicatorColor,
  });

  final bool compact;
  final String tooltip;
  final String label;
  final IconData icon;
  final VoidCallback? onTap;
  final bool selected;
  final bool enabled;
  final Color? indicatorColor;

  @override
  Widget build(BuildContext context) {
    final effectiveEnabled = enabled && onTap != null;
    final foreground = !effectiveEnabled
        ? const Color(0xFFB8B8BA)
        : selected
        ? AppColors.primary
        : const Color(0xff42506a);
    return Tooltip(
      message: tooltip,
      child: Semantics(
        button: true,
        enabled: effectiveEnabled,
        selected: selected,
        label: tooltip,
        child: InkWell(
          onTap: effectiveEnabled ? onTap : null,
          borderRadius: const BorderRadius.all(Radius.circular(10)),
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 160),
            constraints: const BoxConstraints(minHeight: 48),
            margin: const EdgeInsets.symmetric(horizontal: 1),
            decoration: BoxDecoration(
              color: selected ? AppColors.tint : Colors.transparent,
              borderRadius: const BorderRadius.all(Radius.circular(10)),
            ),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Stack(
                  clipBehavior: Clip.none,
                  children: [
                    Icon(icon, color: foreground, size: 22),
                    if (indicatorColor != null)
                      Positioned(
                        right: -4,
                        bottom: -3,
                        child: Container(
                          width: 9,
                          height: 9,
                          decoration: BoxDecoration(
                            color: indicatorColor,
                            shape: BoxShape.circle,
                            border: Border.all(color: Colors.white),
                          ),
                        ),
                      ),
                  ],
                ),
                if (!compact) ...[
                  const SizedBox(height: 2),
                  FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Text(
                      label,
                      maxLines: 1,
                      style: TextStyle(
                        color: foreground,
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// 필요한 변수는 선택할 색상과 현재 선택 여부다.
/// 작동 원리는 큰 원형 색상 버튼과 체크 표시로 모바일에서도 현재 펜 색상을 즉시 구분하게 한다.
class _MobileColorChoice extends StatelessWidget {
  const _MobileColorChoice({
    required this.color,
    required this.selected,
    required this.onTap,
  });

  final Color color;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      customBorder: const CircleBorder(),
      child: Container(
        width: 50,
        height: 50,
        decoration: BoxDecoration(
          color: color,
          shape: BoxShape.circle,
          border: Border.all(
            color: selected ? const Color(0xFF1f50ed) : Colors.transparent,
            width: 3,
            strokeAlign: BorderSide.strokeAlignOutside,
          ),
        ),
        child: selected
            ? const Icon(Icons.check_rounded, color: Colors.white, size: 25)
            : null,
      ),
    );
  }
}

/// 필요한 변수는 후보 굵기와 선택 여부다.
/// 작동 원리는 실제 굵기의 선 미리보기를 큰 선택 카드에 그려 숫자 없이도 결과를 예상하게 한다.
class _MobileWidthChoice extends StatelessWidget {
  const _MobileWidthChoice({
    required this.width,
    required this.selected,
    required this.onTap,
  });

  final double width;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: const BorderRadius.all(Radius.circular(10)),
      child: Container(
        height: 48,
        decoration: BoxDecoration(
          color: selected ? const Color(0xFF1f50ed) : const Color(0xFFeef2ff),
          borderRadius: const BorderRadius.all(Radius.circular(10)),
        ),
        alignment: Alignment.center,
        child: Container(
          width: 28,
          height: width.clamp(2, 9),
          decoration: BoxDecoration(
            color: selected ? Colors.white : const Color(0xFF414145),
            borderRadius: const BorderRadius.all(Radius.circular(10)),
          ),
        ),
      ),
    );
  }
}

/// 필요한 변수는 설정 아이콘·제목·설명·스위치 값이다.
/// 작동 원리는 60px 이상의 행 전체를 눌러도 값이 바뀌는 모바일 설정 카드로 세부 도구를 제공한다.
class _MobileToolSettingRow extends StatelessWidget {
  const _MobileToolSettingRow({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.value,
    required this.onChanged,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final bool value;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: const Color(0xFFf7f7f7),
      borderRadius: const BorderRadius.all(Radius.circular(10)),
      child: InkWell(
        onTap: () => onChanged(!value),
        borderRadius: const BorderRadius.all(Radius.circular(10)),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(14, 12, 8, 12),
          child: Row(
            children: [
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: const BorderRadius.all(Radius.circular(10)),
                ),
                child: Icon(icon, color: const Color(0xFF202022)),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      style: const TextStyle(
                        color: Color(0xFF717176),
                        fontSize: 12.5,
                        height: 1.3,
                      ),
                    ),
                  ],
                ),
              ),
              Switch(
                value: value,
                activeTrackColor: AppColors.primary,
                onChanged: onChanged,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _NotepadHeader extends StatelessWidget {
  const _NotepadHeader({
    required this.toolbar,
    required this.canPersist,
    required this.saveFailed,
    required this.onClose,
  });

  final Widget? toolbar;
  final bool canPersist, saveFailed;
  final VoidCallback onClose;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(18, 4, 6, 4),
      decoration: const BoxDecoration(
        border: Border(bottom: BorderSide(color: AppColors.border)),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  toolbar == null ? '필기 노트' : '노트패드',
                  style: const TextStyle(
                    color: StudentDensityTokens.ink,
                    fontWeight: FontWeight.w700,
                    fontSize: 22,
                    height: 1.35,
                  ),
                ),
                Text(
                  saveFailed
                      ? '저장 공간 부족 · 닫기 전 확인하세요'
                      : canPersist
                      ? (kIsWeb ? '이 탭에서만 보관' : '이 기기에 자동 저장')
                      : '닫으면 필기가 사라져요',
                  style: const TextStyle(
                    fontSize: 13,
                    color: Color(0xff505c71),
                  ),
                ),
              ],
            ),
          ),
          if (toolbar != null) Expanded(flex: 2, child: toolbar!),
          IconButton(
            tooltip: '노트 닫기',
            onPressed: onClose,
            color: StudentDensityTokens.ink,
            icon: const Icon(Icons.close_rounded),
          ),
        ],
      ),
    );
  }
}

class _Stroke {
  _Stroke({
    required this.color,
    required this.baseWidth,
    required this.order,
    this.isHighlighter = false,
  });

  final Color color;
  final double baseWidth;
  final int order;
  final bool isHighlighter;
  final List<_StrokePoint> points = <_StrokePoint>[];
  Rect? bounds;

  void addPoint(Offset position, double pressure) {
    points.add(_StrokePoint(position, pressure));
    final radius = baseWidth / 2;
    final pointRect = Rect.fromCircle(center: position, radius: radius);
    bounds = bounds == null ? pointRect : bounds!.expandToInclude(pointRect);
  }

  bool hitTestCircle(Offset center, double radius) {
    final currentBounds = bounds;
    if (currentBounds == null) return false;
    if (!currentBounds.inflate(radius).contains(center)) return false;
    if (points.length == 1) {
      return (points.first.position - center).distance <= radius;
    }
    for (var i = 0; i < points.length - 1; i++) {
      final a = points[i].position;
      final b = points[i + 1].position;
      if (_distanceToSegment(center, a, b) <= radius) {
        return true;
      }
    }
    return false;
  }

  double _distanceToSegment(Offset p, Offset a, Offset b) {
    final ab = b - a;
    final ap = p - a;
    final abLen2 = ab.dx * ab.dx + ab.dy * ab.dy;
    if (abLen2 == 0) return (p - a).distance;
    final t = (ap.dx * ab.dx + ap.dy * ab.dy) / abLen2;
    final clamped = t.clamp(0.0, 1.0);
    final closest = Offset(a.dx + ab.dx * clamped, a.dy + ab.dy * clamped);
    return (p - closest).distance;
  }

  Map<String, dynamic> toJson() {
    return {
      'color': color.toARGB32(),
      'baseWidth': baseWidth,
      'order': order,
      'isHighlighter': isHighlighter,
      'points': points
          .map((e) => {'x': e.position.dx, 'y': e.position.dy, 'p': e.pressure})
          .toList(),
    };
  }

  factory _Stroke.fromJson(Map<String, dynamic> json) {
    final rawPoints = json['points'];
    final points = <_StrokePoint>[];
    if (rawPoints is List) {
      for (final item in rawPoints) {
        if (item is Map) {
          final dx = (item['x'] as num?)?.toDouble() ?? 0.0;
          final dy = (item['y'] as num?)?.toDouble() ?? 0.0;
          final p = (item['p'] as num?)?.toDouble() ?? 1.0;
          points.add(_StrokePoint(Offset(dx, dy), p));
        }
      }
    }
    final stroke = _Stroke(
      color: Color((json['color'] as num?)?.toInt() ?? Colors.black.toARGB32()),
      baseWidth: (json['baseWidth'] as num?)?.toDouble() ?? 3.0,
      order: (json['order'] as num?)?.toInt() ?? 0,
      isHighlighter: (json['isHighlighter'] as bool?) ?? false,
    );
    for (final point in points) {
      stroke.addPoint(point.position, point.pressure);
    }
    return stroke;
  }
}

class _NotepadPainter extends CustomPainter {
  _NotepadPainter({
    required this.strokes,
    required this.current,
    required this.toolMode,
    required this.eraserRadius,
    required this.eraserPosition,
    required this.showLines,
    super.repaint,
  });

  final List<_Stroke> strokes;
  final _Stroke? Function() current;
  final _ToolMode toolMode;
  final double eraserRadius;
  final Offset? Function() eraserPosition;
  final bool showLines;

  @override
  void paint(Canvas canvas, Size size) {
    // 미세 줄무늬 배경
    if (showLines) {
      final linePaint = Paint()
        ..color = const Color(0xffe1e7f0)
        ..strokeWidth = 0.8;
      for (
        var y = _NotepadPageState._lineGap;
        y < size.height;
        y += _NotepadPageState._lineGap
      ) {
        canvas.drawLine(Offset(0, y), Offset(size.width, y), linePaint);
      }
    }

    _StrokePainter.drawStrokes(canvas, strokes, currentStroke: current());

    // 지우개 시각화
    final center = eraserPosition();
    if (toolMode == _ToolMode.eraser && center != null) {
      final fill = Paint()
        ..color = AppColors.primary.withValues(alpha: 0.06)
        ..style = PaintingStyle.fill;
      final border = Paint()
        ..color = AppColors.primary.withValues(alpha: 0.25)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.2;
      canvas.drawCircle(center, eraserRadius, fill);
      canvas.drawCircle(center, eraserRadius, border);
      final centerDot = Paint()
        ..color = AppColors.primary.withValues(alpha: 0.4)
        ..style = PaintingStyle.fill;
      canvas.drawCircle(center, 3, centerDot);
    }
  }

  @override
  bool shouldRepaint(covariant _NotepadPainter oldDelegate) {
    return oldDelegate.strokes.length != strokes.length ||
        oldDelegate.current != current ||
        oldDelegate.showLines != showLines ||
        oldDelegate.toolMode != toolMode ||
        oldDelegate.eraserPosition != eraserPosition;
  }
}

class _StrokePoint {
  const _StrokePoint(this.position, this.pressure);

  final Offset position;
  final double pressure;
}

class _StrokePainter extends CustomPainter {
  static const double _pressureMinFactor = 0.35;

  _StrokePainter({required this.strokes, required this.currentStroke});

  final List<_Stroke> strokes;
  final _Stroke? currentStroke;

  static void drawStrokes(
    Canvas canvas,
    List<_Stroke> strokes, {
    _Stroke? currentStroke,
  }) {
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..isAntiAlias = true;

    double pressureWidth(double baseWidth, double pressure) {
      final factor =
          _pressureMinFactor +
          (1 - _pressureMinFactor) * pressure.clamp(0.0, 1.0);
      return baseWidth * factor;
    }

    void drawOne(_Stroke stroke) {
      if (stroke.points.isEmpty) return;
      paint.color = stroke.color;
      if (stroke.isHighlighter) {
        // 형광펜: 투명도 40%, 더 두껍게
        paint.color = stroke.color.withValues(alpha: 0.4);
        paint.strokeWidth = stroke.baseWidth * 2.5;
        paint.strokeCap = StrokeCap.square;
      } else {
        paint.strokeCap = StrokeCap.round;
      }
      if (stroke.points.length == 1) {
        final point = stroke.points.first;
        final width = stroke.isHighlighter
            ? stroke.baseWidth * 2.5
            : pressureWidth(stroke.baseWidth, point.pressure);
        canvas.drawCircle(
          point.position,
          width / 2,
          paint..style = PaintingStyle.fill,
        );
        paint.style = PaintingStyle.stroke;
        return;
      }
      for (var i = 0; i < stroke.points.length - 1; i++) {
        final p1 = stroke.points[i];
        final p2 = stroke.points[i + 1];
        if (stroke.isHighlighter) {
          paint.strokeWidth = stroke.baseWidth * 2.5;
        } else {
          paint.strokeWidth = pressureWidth(
            stroke.baseWidth,
            (p1.pressure + p2.pressure) * 0.5,
          );
        }
        canvas.drawLine(p1.position, p2.position, paint);
      }
    }

    // 불러오기와 실행 취소 시 이미 정렬된 목록을 매 프레임 그대로 사용한다.
    for (final stroke in strokes) {
      drawOne(stroke);
    }
    if (currentStroke != null) {
      drawOne(currentStroke);
    }
  }

  @override
  void paint(Canvas canvas, Size size) {
    drawStrokes(canvas, strokes, currentStroke: currentStroke);
  }

  @override
  bool shouldRepaint(covariant _StrokePainter oldDelegate) {
    return oldDelegate.strokes.length != strokes.length ||
        oldDelegate.currentStroke != currentStroke;
  }
}

enum _ToolMode { pen, eraser }

enum _MobileInputMode { typing, move, pen }

abstract class _UndoAction {
  const _UndoAction();
}

class _AddAction extends _UndoAction {
  const _AddAction(this.stroke);

  final _Stroke stroke;
}

class _RemoveAction extends _UndoAction {
  const _RemoveAction(this.strokes);

  final List<_Stroke> strokes;
}
