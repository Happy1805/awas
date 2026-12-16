import 'dart:math';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_tts/flutter_tts.dart';
import 'package:go_router/go_router.dart';
import 'screens.dart';
import 'push.dart';
import 'screens2.dart';
import 'screens3.dart';
import 'screens4.dart';
import 'screens5.dart';
import 'screens6.dart';
import 'api.dart';

const navy = Color(0xFF0B2A8C), blue = Color(0xFF1473E6), orange = Color(0xFFFF7A00), green = Color(0xFF2DB300);
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await initPush();
  runApp(const ProviderScope(child: App()));
}
// Every screen fades and slides in.
GoRoute _r(String path, Widget Function() w) => GoRoute(path: path, pageBuilder: (_, s) => CustomTransitionPage(key: s.pageKey, child: w(), transitionDuration: const Duration(milliseconds: 320),
  transitionsBuilder: (_, a, __, child) => FadeTransition(opacity: a, child: SlideTransition(position: Tween(begin: const Offset(.06, 0), end: Offset.zero).animate(CurvedAnimation(parent: a, curve: Curves.easeOutCubic)), child: child))));
final router = GoRouter(routes: [
  _r('/', () => const Splash()),
  _r('/register', () => const RegisterScreen()),
  _r('/profile', () => const ProfileScreen()),
  _r('/login', () => const Login()),
  _r('/guard', () => const GuardScreen()),
  _r('/change-password', () => const ChangePasswordScreen()),
  _r('/household', () => const HouseholdScreen()),
  _r('/accounts', () => const AccountantScreen()),
  _r('/facility', () => const FacilityScreen()),
  _r('/manage', () => const ManageScreen()),
  _r('/guests', () => const GuestsScreen()),
  _r('/facilities', () => const FacilitiesScreen()),
  _r('/parcels', () => const ParcelsScreen(guard: false)),
  _r('/guard/parcels', () => const ParcelsScreen(guard: true)),
  _r('/notices', () => const NoticesScreen()),
  _r('/complaints', () => const ComplaintsScreen()),
  _r('/bills', () => const BillsScreen()),
  _r('/resident', () => const ResidentScreen()),
  _r('/home', () => const Home()),
]);
class App extends StatelessWidget { const App({super.key});
  @override Widget build(BuildContext c) => MaterialApp.router(routerConfig: router, debugShowCheckedModeBanner: false,
    theme: ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: blue, secondary: orange), useMaterial3: true)); }

class Splash extends StatefulWidget { const Splash({super.key}); @override State<Splash> createState() => _S(); }
class _S extends State<Splash> with SingleTickerProviderStateMixin {
  late final ctl = AnimationController(vsync: this, duration: const Duration(seconds: 3))..forward();
  @override void initState() { super.initState();
    final tts = FlutterTts(); tts.setLanguage('en-IN'); tts.speak('Welcome to Awas Connect');
    Future.delayed(const Duration(milliseconds: 3600), () async { final role = await refreshSession(); if (!mounted) return; if (role != null) registerPush(); context.go(role == null ? '/login' : mustChange ? '/change-password' : routeFor(role)); }); }
  @override void dispose() { ctl.dispose(); super.dispose(); }
  @override Widget build(BuildContext c) => Scaffold(body: Center(child: AnimatedBuilder(animation: ctl, builder: (_, __) {
    final t = Curves.easeOutBack.transform(ctl.value);
    return Column(mainAxisSize: MainAxisSize.min, children: [
      Transform.rotate(angle: (1 - ctl.value) * -pi / 4, child: Opacity(opacity: ctl.value.clamp(0.0, 1.0).toDouble(), child: ClipOval(child: Image.asset('assets/logo.png', width: 230 * t, height: 230 * t)))),
      const SizedBox(height: 16),
      Opacity(opacity: ctl.value, child: const Text('Your society, connected.', style: TextStyle(fontSize: 16, color: navy))),
    ]); })));
}
class Home extends StatelessWidget { const Home({super.key});
  @override Widget build(BuildContext c) => Scaffold(appBar: AppBar(title: const Text('AwasConnect')), body: Center(child: Column(mainAxisSize: MainAxisSize.min, children: [const Padding(padding: EdgeInsets.all(24), child: Text('Super Admin works on the AwasConnect website. Please open it in your browser.', textAlign: TextAlign.center)), FilledButton(onPressed: () => doLogout(c), child: const Text('Log out'))])));
}
