import 'package:flutter_test/flutter_test.dart';
import 'package:s11/shared/business/repositories/textbook_store.dart';

void main() {
  test(
    'D1 uses an empty catalogue before loading and hides legacy sample IDs',
    () async {
      expect(TextbookStore.fallbackBooks, isEmpty);
      expect(TextbookStore.cachedBooks, isEmpty);
      for (final id in [
        'seed_textbook_math',
        'seed_textbook_korean',
        'seed_textbook_science',
      ]) {
        expect(await TextbookStore.getById(id), isNull);
      }
    },
    skip: !const bool.fromEnvironment('AIFLOW_D1_CLASSROOM'),
  );
}
