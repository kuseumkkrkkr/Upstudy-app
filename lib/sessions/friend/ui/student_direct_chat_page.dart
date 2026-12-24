import 'dart:async';

import 'package:flutter/material.dart';

import 'package:s11/sessions/friend/shared/social_message_hub.dart';
import 'package:s11/shared/services/api/api_client.dart';
import 'package:s11/shared/ui/drawer/app_drawer.dart';
import 'package:s11/shared/ui/ios26/ios26_chrome.dart';
import 'package:s11/shared/ui/student_density/student_density.dart';

class StudentDirectChatPage extends StatefulWidget {
  const StudentDirectChatPage({
    super.key,
    required this.peerUsername,
    this.peerStatus = '상태 정보 없음',
    this.preview = false,
    this.onMessageSent,
    this.onThreadDeleted,
  });

  final String peerUsername;
  final String peerStatus;
  final bool preview;
  final ValueChanged<DirectMessage>? onMessageSent;
  final VoidCallback? onThreadDeleted;

  @override
  State<StudentDirectChatPage> createState() => _StudentDirectChatPageState();
}

class _StudentDirectChatPageState extends State<StudentDirectChatPage> {
  final _controller = TextEditingController();
  final _scrollController = ScrollController();
  List<DirectMessage> _messages = const [];
  bool _loading = true;
  bool _loadFailed = false;
  bool _sending = false;
  bool _polling = false;
  Timer? _pollTimer;

  /// 필요한 변수는 미리보기 여부와 상대 사용자명이다.
  /// 작동 원리는 미리보기는 고정 대화를, 실제 화면은 최근 30개 서버 메시지를 로드하고 실시간 허브를 구독하는 것이다.
  @override
  void initState() {
    super.initState();
    SocialMessageHub.addListener(_onIncomingMessage);
    if (widget.preview) {
      final now = DateTime.now();
      _messages = [
        DirectMessage(
          id: 'preview-1',
          from: widget.peerUsername,
          to: 'me',
          text: '오늘 일차함수 챌린지 같이 풀래?',
          createdAt: now.subtract(const Duration(minutes: 8)),
        ),
        DirectMessage(
          id: 'preview-2',
          from: 'me',
          to: widget.peerUsername,
          text: '좋아! 8시에 시작하자.',
          createdAt: now.subtract(const Duration(minutes: 6)),
          isMine: true,
        ),
        DirectMessage(
          id: 'preview-3',
          from: widget.peerUsername,
          to: 'me',
          text: '내 풀이 Flow도 공유할게.',
          createdAt: now.subtract(const Duration(minutes: 4)),
        ),
        DirectMessage(
          id: 'preview-4',
          from: 'me',
          to: widget.peerUsername,
          text: '확인했어. 기울기 설명 좋다!',
          createdAt: now.subtract(const Duration(minutes: 2)),
          isMine: true,
        ),
      ];
      _loading = false;
    } else {
      _loadMessages();
      _pollTimer = Timer.periodic(
        const Duration(seconds: 3),
        (_) => unawaited(_pollMessages()),
      );
    }
  }

  /// 필요한 변수는 텍스트·스크롤 컨트롤러와 실시간 구독이다.
  /// 작동 원리는 화면 종료 시 입력·스크롤 자원과 메시지 리스너를 모두 정리하는 것이다.
  @override
  void dispose() {
    _pollTimer?.cancel();
    SocialMessageHub.removeListener(_onIncomingMessage);
    _controller.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  /// 필요한 변수는 서버에서 수신한 DirectMessage다.
  /// 작동 원리는 현재 상대와 관련된 메시지만 최대 2,000개 목록에 추가하고 하단으로 이동하는 것이다.
  void _onIncomingMessage(DirectMessage message) {
    if (message.from != widget.peerUsername &&
        message.to != widget.peerUsername) {
      return;
    }
    if (!mounted) return;
    setState(() {
      final next = [..._messages, message];
      _messages = next.length > 2000 ? next.sublist(next.length - 2000) : next;
    });
    _scrollToBottom();
  }

  /// 필요한 변수는 상대 사용자명이다.
  /// 작동 원리는 최근 메시지를 시간순으로 정렬하고 서버 실패는 빈 대화 상태로 안전하게 표시하는 것이다.
  Future<void> _loadMessages({
    bool forceRefresh = false,
    bool silent = false,
  }) async {
    try {
      final messages = await ApiClient.instance.fetchDirectMessages(
        peerUsername: widget.peerUsername,
        limit: 30,
        forceRefresh: forceRefresh,
      );
      messages.sort((a, b) => a.createdAt.compareTo(b.createdAt));
      if (!mounted) return;
      final previousIds = _messages.map((message) => message.id).toSet();
      final hasNew = messages.any(
        (message) => !previousIds.contains(message.id),
      );
      setState(() {
        _loadFailed = false;
        _messages = messages;
        _loading = false;
      });
      if (!silent || hasNew) _scrollToBottom();
    } catch (_) {
      if (!mounted) return;
      if (!silent)
        setState(() {
          _loading = false;
          _loadFailed = true;
        });
    }
  }

  Future<void> _pollMessages() async {
    if (_polling || !mounted || ModalRoute.of(context)?.isCurrent != true) {
      return;
    }
    _polling = true;
    try {
      await _loadMessages(forceRefresh: true, silent: true);
    } finally {
      _polling = false;
    }
  }

  /// 필요한 변수는 현재 ScrollController다.
  /// 작동 원리는 새 메시지 렌더 다음 프레임에 대화 끝으로 부드럽게 이동하는 것이다.
  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!_scrollController.hasClients) return;
      _scrollController.animateTo(
        _scrollController.position.maxScrollExtent,
        duration: const Duration(milliseconds: 180),
        curve: Curves.easeOut,
      );
    });
  }

  /// 필요한 변수는 입력 문자열과 상대 사용자명이다.
  /// 작동 원리는 실제 화면은 서버로 전송하고 미리보기는 같은 메시지 모델을 로컬에 추가하는 것이다.
  Future<void> _sendMessage() async {
    final text = _controller.text.trim();
    if (text.isEmpty || _sending) return;
    setState(() => _sending = true);
    try {
      final sent = widget.preview
          ? DirectMessage(
              id: 'preview-${DateTime.now().microsecondsSinceEpoch}',
              from: 'me',
              to: widget.peerUsername,
              text: text,
              createdAt: DateTime.now(),
              isMine: true,
            )
          : await ApiClient.instance.sendDirectMessage(
              peerUsername: widget.peerUsername,
              text: text,
            );
      if (!mounted) return;
      if (_controller.text.trim() == text) _controller.clear();
      setState(() {
        if (!_messages.any((item) => item.id == sent.id))
          _messages = [..._messages, sent];
      });
      widget.onMessageSent?.call(sent);
      _scrollToBottom();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('메시지를 보내지 못했어요. 다시 시도해 주세요.')),
      );
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  /// 필요한 변수는 상대 사용자명과 삭제 콜백이다.
  /// 작동 원리는 확인 후 서버 대화를 삭제하고 소셜 목록이 해당 스레드를 제거하도록 알리는 것이다.
  Future<void> _deleteThread() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('대화 삭제'),
        content: const Text('이 대화를 목록에서 삭제할까요?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text('취소'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: const Text('삭제'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    if (!widget.preview) {
      try {
        await ApiClient.instance.deleteConversation(widget.peerUsername);
      } catch (_) {
        if (mounted)
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('삭제하지 못했어요. 잠시 후 다시 시도해 주세요.')),
          );
        return;
      }
    }
    widget.onThreadDeleted?.call();
    if (mounted) Navigator.of(context).maybePop();
  }

  /// 필요한 변수는 대화 메시지와 발신자 여부다.
  /// 작동 원리는 상대 메시지는 연회색 왼쪽, 내 메시지는 파란색 오른쪽 말풍선으로 배치하는 것이다.
  Widget _bubble(DirectMessage message) => Align(
    alignment: message.isMine ? Alignment.centerRight : Alignment.centerLeft,
    child: Container(
      constraints: BoxConstraints(
        maxWidth: (MediaQuery.sizeOf(context).width * .76)
            .clamp(120.0, 510.0)
            .toDouble(),
      ),
      margin: const EdgeInsets.symmetric(vertical: 6),
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
      decoration: BoxDecoration(
        color: message.isMine
            ? const Color(0xFF1F50ED)
            : const Color(0xfff0f3f9),
        borderRadius: BorderRadius.only(
          topLeft: const Radius.circular(18),
          topRight: const Radius.circular(18),
          bottomLeft: Radius.circular(message.isMine ? 18 : 5),
          bottomRight: Radius.circular(message.isMine ? 5 : 18),
        ),
      ),
      child: SelectableText(
        message.text,
        style: TextStyle(
          fontSize: 15,
          color: message.isMine ? Colors.white : Colors.black87,
          height: 1.4,
          fontWeight: FontWeight.w600,
        ),
      ),
    ),
  );

  Widget _messageList() {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_loadFailed && _messages.isEmpty) {
      return Center(
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text('대화를 불러오지 못했어요.'),
              TextButton.icon(
                onPressed: () {
                  setState(() => _loading = true);
                  _loadMessages(forceRefresh: true);
                },
                icon: const Icon(Icons.refresh_rounded),
                label: const Text('다시 시도'),
              ),
            ],
          ),
        ),
      );
    }
    if (_messages.isEmpty) {
      return const Center(
        child: Padding(
          padding: EdgeInsets.all(28),
          child: Text(
            '아직 대화가 없어요.\n첫 메시지를 보내보세요.',
            textAlign: TextAlign.center,
            style: TextStyle(color: const Color(0xff586475), height: 1.5),
          ),
        ),
      );
    }
    return ListView.builder(
      controller: _scrollController,
      padding: const EdgeInsets.fromLTRB(16, 18, 16, 18),
      itemCount: _messages.length,
      itemBuilder: (_, index) {
        final entry = _messages[index];
        final time = entry.createdAt.toLocal();
        final newDay =
            index == 0 ||
            !DateUtils.isSameDay(
              time,
              _messages[index - 1].createdAt.toLocal(),
            );
        final label =
            '${time.hour.toString().padLeft(2, '0')}:${time.minute.toString().padLeft(2, '0')}';
        return Column(
          crossAxisAlignment: entry.isMine
              ? CrossAxisAlignment.end
              : CrossAxisAlignment.start,
          children: [
            if (newDay)
              Center(
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 10),
                  child: Text(
                    '${time.year}년 ${time.month}월 ${time.day}일',
                    style: const TextStyle(
                      color: Color(0xff586475),
                      fontSize: 13,
                    ),
                  ),
                ),
              ),
            _bubble(entry),
            if (index == _messages.length - 1 ||
                _messages[index + 1].isMine != entry.isMine ||
                _messages[index + 1].createdAt.millisecondsSinceEpoch ~/
                        60000 !=
                    entry.createdAt.millisecondsSinceEpoch ~/ 60000)
              Text(
                label,
                style: const TextStyle(fontSize: 12, color: Color(0xff586475)),
              ),
          ],
        );
      },
    );
  }

  Widget _mobileComposer() => SafeArea(
    top: false,
    child: Container(
      padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
      decoration: const BoxDecoration(
        color: Colors.white,
        border: Border(top: BorderSide(color: Color(0xFFE1E1E3))),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Expanded(
            child: TextField(
              key: const ValueKey('mobile-chat-input'),
              controller: _controller,
              minLines: 1,
              maxLines: 4,
              textInputAction: TextInputAction.send,
              onSubmitted: (_) => _sendMessage(),
              decoration: InputDecoration(
                hintText: '메시지 입력',
                filled: true,
                fillColor: const Color(0xfff5f7fb),
                contentPadding: const EdgeInsets.symmetric(
                  horizontal: 15,
                  vertical: 12,
                ),
                border: OutlineInputBorder(
                  borderSide: BorderSide.none,
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
            ),
          ),
          const SizedBox(width: 8),
          IconButton.filled(
            key: const ValueKey('mobile-chat-send'),
            tooltip: '전송',
            onPressed: _sending ? null : _sendMessage,
            style: IconButton.styleFrom(
              backgroundColor: const Color(0xFF1f50ed),
              foregroundColor: Colors.white,
              minimumSize: const Size(46, 46),
            ),
            icon: _sending
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: Colors.white,
                    ),
                  )
                : const Icon(Icons.arrow_upward_rounded),
          ),
        ],
      ),
    ),
  );

  Widget _buildMobileChat() => Scaffold(
    key: const ValueKey('mobile-direct-chat'),
    backgroundColor: Colors.white,
    appBar: AppBar(
      backgroundColor: Colors.white,
      surfaceTintColor: Colors.transparent,
      titleSpacing: Navigator.canPop(context) ? 0 : 16,
      title: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            widget.peerUsername,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w900),
          ),
          if (widget.peerStatus.isNotEmpty && widget.peerStatus != '상태 정보 없음')
            Text(
              widget.peerStatus,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontSize: 11,
                color: const Color(0xff586475),
              ),
            ),
        ],
      ),
      actions: [
        IconButton(
          onPressed: _deleteThread,
          tooltip: '대화 삭제',
          icon: const Icon(Icons.delete_outline_rounded),
        ),
      ],
    ),
    body: Column(
      children: [
        Expanded(child: _messageList()),
        _mobileComposer(),
      ],
    ),
  );

  @override
  Widget build(BuildContext context) {
    if (isStudentDensityMobile(context)) return _buildMobileChat();
    return Scaffold(
      backgroundColor: const Color(0xfff5f7fb),
      drawer: const AppDrawer(),
      body: SafeArea(
        child: Column(
          children: [
            Builder(
              builder: (context) => Ios26TopBar(
                brandColor: Colors.black,
                showLevelIndicator: false,
                onMenu: () => toggleAppDrawer(context),
                onTitleTap: () => Navigator.of(context).pushNamedAndRemoveUntil(
                  '/student/dashboard',
                  (route) => false,
                ),
                items: const [],
              ),
            ),
            Expanded(
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 900),
                  child: Material(
                    color: Colors.white,
                    child: Column(
                      children: [
                        ListTile(
                          leading: const BackButton(),
                          title: Text(
                            widget.peerUsername,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontWeight: FontWeight.w800),
                          ),
                          subtitle: Text(
                            widget.peerStatus,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                          trailing: IconButton(
                            onPressed: _deleteThread,
                            tooltip: '대화 삭제',
                            icon: const Icon(Icons.delete_outline),
                          ),
                        ),
                        const Divider(height: 1),
                        Expanded(child: _messageList()),
                        _mobileComposer(),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
