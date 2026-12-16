import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

const baseUrl = String.fromEnvironment('API', defaultValue: 'http://10.0.2.2:4000'); // Android emulator -> host
const store = FlutterSecureStorage();
final roleProvider = StateProvider<String?>((_) => null);
final _plain = Dio(BaseOptions(baseUrl: baseUrl)); // no interceptor, used only for auth calls
String? _access;
bool mustChange = false; // true until the person replaces a temporary password
Future<String?>? _inflight;

String routeFor(String role) => role == 'GUARD' ? '/guard' : role == 'RESIDENT' ? '/resident' : role == 'ADMIN' ? '/manage' : role == 'ACCOUNTANT' ? '/accounts' : role == 'FACILITY' ? '/facility' : '/home';

Future<void> saveSession(Map d) => _save(d);
Future<void> _save(Map d) async { mustChange = d['mustChange'] == true; _access = d['token']; await store.write(key: 'refresh', value: d['refreshToken']); }
Future<String> login(String email, String pass) async { final r = await _plain.post('/auth/login', data: {'email': email, 'password': pass}); await _save(r.data); return r.data['role']; }

/// Returns the role if the saved session is still good, else null. Parallel calls share one request.
Future<String?> refreshSession() => _inflight ??= () async {
  try { final rt = await store.read(key: 'refresh'); if (rt == null) return null;
    final r = await _plain.post('/auth/refresh', data: {'refreshToken': rt}); await _save(r.data); return r.data['role'] as String;
  } on DioException catch (e) { if (e.response?.statusCode == 401) await store.delete(key: 'refresh'); _access = null; return null; }
  finally { _inflight = null; } }();

Future<void> logout() async {
  try { final rt = await store.read(key: 'refresh'); if (rt != null) await _plain.post('/auth/logout', data: {'refreshToken': rt}); } catch (_) {}
  await store.delete(key: 'refresh'); _access = null; }

final dio = Dio(BaseOptions(baseUrl: baseUrl))..interceptors.add(InterceptorsWrapper(
  onRequest: (o, h) { if (_access != null) o.headers['Authorization'] = 'Bearer $_access'; h.next(o); },
  onError: (e, h) async {
    if (e.response?.statusCode == 401 && e.requestOptions.extra['retried'] != true && await refreshSession() != null) {
      final o = e.requestOptions..extra['retried'] = true..headers['Authorization'] = 'Bearer $_access';
      try { return h.resolve(await dio.fetch(o)); } on DioException catch (x) { return h.next(x); } }
    h.next(e); }));
