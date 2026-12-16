import 'dart:io' show Platform;
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_tts/flutter_tts.dart';
import 'api.dart';

bool _ready = false;
@pragma('vm:entry-point')
Future<void> _bg(RemoteMessage m) async {} // system shows the notification when the app is closed

/// Needs google-services.json (Android) / GoogleService-Info.plist (iOS). Without them the app still runs, just without push.
Future<void> initPush() async {
  try { await Firebase.initializeApp(); FirebaseMessaging.onBackgroundMessage(_bg); _ready = true; } catch (_) { _ready = false; }
}
Future<void> registerPush() async {
  if (!_ready) return;
  try {
    final fm = FirebaseMessaging.instance;
    await fm.requestPermission();
    final send = (String t) => dio.post('/devices', data: {'token': t, 'platform': Platform.isIOS ? 'ios' : 'android'});
    final t = await fm.getToken(); if (t != null) await send(t);
    fm.onTokenRefresh.listen(send);
    final tts = FlutterTts();
    FirebaseMessaging.onMessage.listen((m) => tts.speak(m.notification?.title ?? 'New visitor at the gate'));
  } catch (_) {}
}
Future<void> unregisterPush() async {
  if (!_ready) return;
  try { final t = await FirebaseMessaging.instance.getToken(); if (t != null) await dio.delete('/devices/$t'); await FirebaseMessaging.instance.deleteToken(); } catch (_) {}
}
