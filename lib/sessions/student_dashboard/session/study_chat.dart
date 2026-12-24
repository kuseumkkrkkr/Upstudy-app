import 'package:flutter/material.dart';
import 'package:s11/features/group_study/group_detail_page.dart';
import 'package:s11/sessions/friend/ui/student_direct_chat_page.dart';
import 'package:s11/shared/config/ai_features.dart';
import 'package:s11/shared/services/api/api_client.dart';

class StudyChat extends StatefulWidget {
  const StudyChat({super.key});
  @override
  State<StudyChat> createState() => _StudyChatState();
}

class _StudyChatState extends State<StudyChat> {
  final api = ApiClient.instance;
  late Future<List<DirectMessage>> threads;
  late Future<List<StudyGroup>> groups;
  bool shared = false;

  @override
  void initState() {
    super.initState();
    load();
    api
        .getMyProfile()
        .then((p) {
          if (mounted && p.username == 'admin') setState(() => shared = true);
        })
        .catchError((_) {});
  }

  void load() {
    threads = api.fetchConversationThreads(forceRefresh: true);
    groups = api.listMyStudyGroups();
  }

  Future<void> open(String route) async {
    await Navigator.of(context).pushNamed(route);
    if (mounted) setState(load);
  }

  Widget row(
    IconData icon,
    String label,
    String detail,
    VoidCallback tap, {
    bool blue = false,
  }) => ListTile(
    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
    tileColor: blue ? const Color(0xffedf3ff) : Colors.white,
    contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
    leading: Icon(icon, color: const Color(0xff204fe8)),
    title: Text(
      label,
      style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16),
      maxLines: 1,
      overflow: TextOverflow.ellipsis,
    ),
    subtitle: Text(detail, maxLines: 2, overflow: TextOverflow.ellipsis),
    trailing: const Icon(Icons.chevron_right, size: 20),
    onTap: tap,
  );
  Widget section<T>(
    String title,
    Future<List<T>> data,
    Widget Function(T) tile,
    Widget empty,
  ) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Padding(
        padding: const EdgeInsets.fromLTRB(4, 24, 0, 8),
        child: Text(
          title,
          style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
        ),
      ),
      FutureBuilder<List<T>>(
        future: data,
        builder: (context, s) {
          if (s.hasError)
            return row(
              Icons.refresh,
              '다시 불러오기',
              '연결 상태를 확인해 주세요.',
              () => setState(load),
            );
          if (!s.hasData) return const LinearProgressIndicator();
          if (s.data!.isEmpty) return empty;
          return Column(children: s.data!.map(tile).toList());
        },
      ),
    ],
  );
  @override
  Widget build(BuildContext context) => Align(
    alignment: Alignment.topCenter,
    child: ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 760),
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
        children: [
          Row(
            children: [
              const Expanded(
                child: Text(
                  '채팅',
                  style: TextStyle(fontWeight: FontWeight.w800, fontSize: 24),
                ),
              ),
              IconButton(
                tooltip: '새로고침',
                onPressed: () => setState(load),
                icon: const Icon(Icons.refresh),
              ),
              if (!shared)
                TextButton.icon(
                  onPressed: () => open('/social'),
                  icon: const Icon(Icons.edit_outlined, size: 18),
                  label: const Text('새 대화'),
                ),
            ],
          ),
          const SizedBox(height: 14),
          if (tutorEnabled)
            row(
              Icons.auto_awesome_outlined,
              'AI 튜터',
              '수학 질문과 풀이 힌트',
              () => open('/tools'),
              blue: true,
            ),
          if (shared)
            const Padding(
              padding: EdgeInsets.fromLTRB(4, 18, 4, 0),
              child: Text(
                '공용 체험 계정에서는 친구와 그룹에 메시지를 보낼 수 없어요. 개인 계정으로 로그인해 주세요.',
              ),
            ),
          section<DirectMessage>(
            '친구 대화',
            threads,
            (m) {
              final peer = m.isMine ? m.to : m.from;
              return row(Icons.person_outline, peer, m.text, () async {
                await Navigator.push(
                  context,
                  MaterialPageRoute(
                    builder: (_) => StudentDirectChatPage(peerUsername: peer),
                  ),
                );
                if (mounted) setState(load);
              });
            },
            row(
              Icons.person_add_alt_1_outlined,
              '친구 찾기',
              '친구가 되면 1:1 대화를 시작할 수 있어요.',
              () => open('/social'),
            ),
          ),
          section<StudyGroup>(
            '그룹 채팅',
            groups,
            (g) => row(
              Icons.forum_outlined,
              g.name,
              '${g.memberCount}명',
              () => openStudyChat(context, g),
            ),
            const Text('참여 중인 대화방이 없어요.'),
          ),
          row(
            Icons.group_add_outlined,
            '스터디 그룹',
            '그룹 찾기와 초대 코드 입력',
            () => open('/groups'),
          ),
        ],
      ),
    ),
  );
}
