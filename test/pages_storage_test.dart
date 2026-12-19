import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:s11/shared/services/api/api_client.dart';
import 'package:s11/shared/services/api/api_contract.dart';
import 'package:s11/shared/services/storage/local_db_web.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  late final client = ApiClient.instance;
  setUp(() => SharedPreferences.setMockInitialValues({}));
  tearDown(() async {
    await client.clearToken();
    client.setHttpClientForTest(http.Client());
  });
  test('web fallback stays within the same session', () async {
    final db = LocalDbWeb();
    client.setHttpClientForTest(
      MockClient((_) async => http.Response('{}', 503)),
    );
    await client.setToken('student-a');
    await db.setString('note', 'one');
    expect(await db.getString('note'), 'one');
    await client.setToken('student-b');
    expect(await db.getString('note'), isNull);
  });
  test('gateway path is applied once and storage reads are fresh', () async {
    await client.setToken('student');
    final uri = ApiContract.uri('/user/storage/note');
    var reads = 0;
    client.setHttpClientForTest(
      MockClient((request) async {
        expect(request.url.path, uri.path);
        return http.Response('{"value":"${++reads}"}', 200);
      }),
    );
    await client.authedGetJson(uri);
    expect(await client.getUserStorage('note'), '2');
    expect(await client.getUserStorage('note'), '3');
  });
}
