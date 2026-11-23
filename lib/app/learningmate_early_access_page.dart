import 'package:flutter/material.dart';

import 'package:s11/shared/services/api/api_client.dart';
import 'package:s11/sessions/marketplace/ui/pages/learningmate_question_library_page.dart';
import 'package:s11/sessions/marketplace/ui/pages/public_textbooks_page.dart';

/// 사전 개방 중인 두 학습 기능만 연결하는 학생 시작 화면이다.
class LearningMateEarlyAccessPage extends StatelessWidget {
  const LearningMateEarlyAccessPage({super.key});

  /// 현재 세션을 지운 뒤 로그인 시작 화면으로 돌아간다.
  Future<void> _signOut(BuildContext context) async {
    await ApiClient.instance.clearToken();
    if (!context.mounted) return;
    Navigator.of(context).pushNamedAndRemoveUntil('/', (_) => false);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('LearningMate'),
        actions: [
          TextButton(
            onPressed: () => _signOut(context),
            child: const Text('로그아웃'),
          ),
        ],
      ),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 800),
          child: ListView(
            padding: const EdgeInsets.all(24),
            children: [
              Text(
                '수학을 직접 풀고 탐구해 보세요',
                style: Theme.of(context).textTheme.headlineMedium,
              ),
              const SizedBox(height: 8),
              const Text('사전 개방 중입니다. 다른 학습 기능은 준비하고 있어요.'),
              const SizedBox(height: 24),
              Card(
                child: ListTile(
                  leading: const Icon(Icons.quiz_outlined),
                  title: const Text('수학 문제은행'),
                  subtitle: const Text('태그를 골라 문제를 풀어보세요.'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) => const LearningMateQuestionLibraryPage(),
                    ),
                  ),
                ),
              ),
              Card(
                child: ListTile(
                  leading: const Icon(Icons.menu_book_outlined),
                  title: const Text('체험형 교재 자료실'),
                  subtitle: const Text('공개된 교재를 열고 직접 탐구해 보세요.'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) => const PublicTextbooksPage(),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
