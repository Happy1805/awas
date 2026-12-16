import 'dart:async';
import 'dart:io';
import 'package:dio/dio.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_tts/flutter_tts.dart';
import 'package:razorpay_flutter/razorpay_flutter.dart';
import 'package:go_router/go_router.dart';
import 'api.dart';
import 'push.dart';
import 'main.dart' show navy, orange;

class Login extends ConsumerStatefulWidget { const Login({super.key}); @override ConsumerState<Login> createState() => _L(); }
class _L extends ConsumerState<Login> {
  final e = TextEditingController(), p = TextEditingController(); String err = '';
  Future<void> go() async {
    try { final role = await login(e.text.trim(), p.text); registerPush();
      if (!mounted) return;
      context.go(mustChange ? '/change-password' : routeFor(role));
    } on DioException catch (x) { setState(() => err = x.response?.data?['error'] ?? 'Cannot reach the server'); } }
  @override Widget build(BuildContext c) => Scaffold(body: SafeArea(child: Padding(padding: const EdgeInsets.all(24), child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
    const Text('Log in', style: TextStyle(fontSize: 32, fontWeight: FontWeight.w900, color: navy)), const SizedBox(height: 20),
    TextField(controller: e, decoration: const InputDecoration(labelText: 'Email', border: OutlineInputBorder())), const SizedBox(height: 12),
    TextField(controller: p, obscureText: true, decoration: const InputDecoration(labelText: 'Password', border: OutlineInputBorder())), const SizedBox(height: 16),
    FilledButton(onPressed: go, child: const Text('Log in')), Text(err, style: const TextStyle(color: Colors.red)), TextButton(onPressed: () => context.push('/register'), child: const Text('New resident? Register here')),
    const Text('Forgot your password? Open the AwasConnect website and tap "Forgot password".', textAlign: TextAlign.center, style: TextStyle(fontSize: 12))]))));
}
Future<void> doLogout(BuildContext c) async { await unregisterPush(); await logout(); if (c.mounted) c.go('/login'); }
mixin Poll<T extends StatefulWidget> on State<T> {
  List list = []; Timer? t;
  void onData(List d) {}
  @override void initState() { super.initState(); load(); t = Timer.periodic(const Duration(seconds: 3), (_) => load()); }
  Future<void> load() async { try { final d = (await dio.get('/visitors')).data as List; onData(d); if (mounted) setState(() => list = d); } catch (_) {} }
  @override void dispose() { t?.cancel(); super.dispose(); }
}
class GuardScreen extends StatefulWidget { const GuardScreen({super.key}); @override State<GuardScreen> createState() => _G(); }
class _G extends State<GuardScreen> with Poll {
  final flat = TextEditingController(), name = TextEditingController(); String msg = '';
  Future<void> add() async { try { await dio.post('/visitors', data: {'flat': flat.text, 'name': name.text}); name.clear(); setState(() => msg = 'Request sent to ${flat.text}'); load(); }
    on DioException catch (x) { setState(() => msg = x.response?.data?['error'] ?? 'Failed'); } }
  Future<void> verify() async {
    final t = TextEditingController();
    final ok = await showDialog<bool>(context: context, builder: (_) => AlertDialog(title: const Text('Guest code'), content: TextField(controller: t, keyboardType: TextInputType.number, maxLength: 6, decoration: const InputDecoration(labelText: '6-digit code')),
      actions: [TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Cancel')), FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('Verify'))]));
    if (ok != true) return;
    try { final r = (await dio.post('/guests/verify', data: {'code': t.text})).data; setState(() => msg = '${r['name']} for ${r['flat']}: allow entry'); load(); }
    on DioException catch (x) { setState(() => msg = x.response?.data?['error'] ?? 'Failed'); } }
  Future<void> vehicle() async {
    final t = TextEditingController();
    final ok = await showDialog<bool>(context: context, builder: (_) => AlertDialog(title: const Text('Check vehicle'), content: TextField(controller: t, textCapitalization: TextCapitalization.characters, decoration: const InputDecoration(labelText: 'Vehicle number')),
      actions: [TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Cancel')), FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('Check'))]));
    if (ok != true) return;
    try { final r = (await dio.get('/vehicles/lookup', queryParameters: {'number': t.text})).data; setState(() => msg = r['found'] == true ? 'Resident vehicle: flat ${r['flat']}. Allow.' : 'Not registered. Treat as a visitor.'); }
    on DioException catch (x) { setState(() => msg = x.response?.data?['error'] ?? 'Failed'); } }
  @override Widget build(BuildContext c) => Scaffold(appBar: AppBar(title: const Text('Gate'), actions: [IconButton(icon: const Icon(Icons.inventory_2), tooltip: 'Parcels', onPressed: () => c.push('/guard/parcels')), IconButton(icon: const Icon(Icons.logout), tooltip: 'Log out', onPressed: () => doLogout(c))]), body: ListView(padding: const EdgeInsets.all(16), children: [
    TextField(controller: flat, decoration: const InputDecoration(labelText: 'Flat (A-101)', border: OutlineInputBorder())), const SizedBox(height: 10),
    TextField(controller: name, decoration: const InputDecoration(labelText: 'Visitor name', border: OutlineInputBorder())), const SizedBox(height: 10),
    FilledButton(style: FilledButton.styleFrom(backgroundColor: orange), onPressed: add, child: const Text('Ask resident')), const SizedBox(height: 8), Wrap(spacing: 8, children: [OutlinedButton.icon(icon: const Icon(Icons.pin), label: const Text('Verify guest code'), onPressed: verify), OutlinedButton.icon(icon: const Icon(Icons.directions_car), label: const Text('Check vehicle'), onPressed: vehicle)]), Text(msg),
    const Divider(), ...list.map((v) => ListTile(title: Text('${v['name']} to ${v['flat']}'), subtitle: Text(v['status']),
      trailing: v['status'] == 'APPROVED' ? TextButton(onPressed: () async { await dio.post('/visitors/${v['id']}/checkout'); load(); }, child: const Text('Check out')) : null))]));
}
class ResidentScreen extends StatefulWidget { const ResidentScreen({super.key}); @override State<ResidentScreen> createState() => _R(); }
class _R extends State<ResidentScreen> with Poll {
  final seen = <int>{}; bool first = true; final tts = FlutterTts();
  @override void onData(List d) { for (final v in d) { if (v['status'] == 'PENDING' && !seen.contains(v['id']) && !first) tts.speak('${v['name']} is at the gate'); seen.add(v['id']); } first = false; }
  Future<void> act(int id, bool ok) async { await dio.patch('/visitors/$id', data: {'approve': ok}); load(); }
  @override Widget build(BuildContext c) { final pend = list.where((v) => v['status'] == 'PENDING').toList();
    return Scaffold(appBar: AppBar(title: const Text('At the gate'), actions: [PopupMenuButton<String>(onSelected: (v) => v == 'out' ? doLogout(c) : c.push(v), itemBuilder: (_) => const [PopupMenuItem(value: '/profile', child: Text('My profile')), PopupMenuItem(value: '/household', child: Text('Vehicles and family')), PopupMenuItem(value: '/guests', child: Text('Guest codes')), PopupMenuItem(value: '/facilities', child: Text('Facilities')), PopupMenuItem(value: '/parcels', child: Text('Parcels')), PopupMenuItem(value: '/notices', child: Text('Notices')), PopupMenuItem(value: '/complaints', child: Text('Complaints')), PopupMenuItem(value: '/bills', child: Text('Bills')), PopupMenuItem(value: 'out', child: Text('Log out'))])]), body: ListView(padding: const EdgeInsets.all(16), children: [
      if (pend.isEmpty) const Text('Nobody is waiting. You will hear an alert when a visitor arrives.'),
      ...pend.map((v) => Card(child: ListTile(title: Text(v['name']), trailing: Row(mainAxisSize: MainAxisSize.min, children: [
        IconButton(icon: const Icon(Icons.check_circle, color: Colors.green), onPressed: () => act(v['id'], true)),
        IconButton(icon: const Icon(Icons.cancel, color: Colors.red), onPressed: () => act(v['id'], false))])))),
      const Divider(), ...list.where((v) => v['status'] != 'PENDING').map((v) => ListTile(title: Text(v['name']), subtitle: Text(v['status'])))])); }
}

class BillsScreen extends StatefulWidget { const BillsScreen({super.key}); @override State<BillsScreen> createState() => _B(); }
class _B extends State<BillsScreen> {
  List bills = []; String msg = ''; final rz = Razorpay(); final tts = FlutterTts();
  @override void initState() { super.initState(); load();
    rz.on(Razorpay.EVENT_PAYMENT_SUCCESS, (PaymentSuccessResponse r) async {
      try { await dio.post('/payments/verify', data: {'razorpay_order_id': r.orderId, 'razorpay_payment_id': r.paymentId, 'razorpay_signature': r.signature}); tts.speak('Payment received. Thank you.'); setState(() => msg = 'Payment received'); }
      on DioException catch (x) { setState(() => msg = x.response?.data?['error'] ?? 'Could not confirm payment. If money was deducted, it will update shortly.'); } load(); });
    rz.on(Razorpay.EVENT_PAYMENT_ERROR, (PaymentFailureResponse r) => setState(() => msg = 'Payment not completed')); }
  @override void dispose() { rz.clear(); super.dispose(); }
  Future<void> load() async { try { final d = (await dio.get('/bills')).data as List; if (mounted) setState(() => bills = d); } catch (_) {} }
  Future<void> receipt(Map b) async {
    try { final r = await dio.get<List<int>>('/bills/${b['id']}/receipt', options: Options(responseType: ResponseType.bytes)); final dir = await getTemporaryDirectory();
      final f = File('${dir.path}/receipt-${b['month']}.pdf'); await f.writeAsBytes(r.data!); await Share.shareXFiles([XFile(f.path)]); }
    on DioException catch (_) { setState(() => msg = 'Could not get the receipt'); } }
  Future<void> pay(Map b) async { try { final o = (await dio.post('/bills/${b['id']}/pay')).data;
      rz.open({'key': o['keyId'], 'order_id': o['orderId'], 'amount': o['amount'], 'name': 'AwasConnect', 'description': 'Maintenance ${b['month']}', 'theme': {'color': '#1473E6'}}); }
    on DioException catch (x) { setState(() => msg = x.response?.data?['error'] ?? 'Failed'); } }
  @override Widget build(BuildContext c) => Scaffold(appBar: AppBar(title: const Text('Maintenance bills')), body: ListView(padding: const EdgeInsets.all(16), children: [
    if (msg.isNotEmpty) Text(msg), if (bills.isEmpty) const Text('No bills yet. They appear on the 1st of each month.'),
    ...bills.map((b) => Card(child: ListTile(title: Text('${b['month']}  Rs ${(b['amount'] / 100).toStringAsFixed(0)}'), subtitle: Text(b['status'] == 'PAID' ? 'Paid' : 'Due'),
      trailing: b['status'] == 'PENDING' ? FilledButton(style: FilledButton.styleFrom(backgroundColor: orange), onPressed: () => pay(b), child: const Text('Pay now')) : IconButton(icon: const Icon(Icons.picture_as_pdf, color: Colors.green), tooltip: 'Receipt (PDF)', onPressed: () => receipt(b)))))]));
}
