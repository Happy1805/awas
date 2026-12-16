import 'dart:async';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'api.dart';
import 'fx.dart';
import 'main.dart' show blue, orange, green, navy;
import 'screens.dart' show doLogout;

String rs(num p) => 'Rs ${(p / 100).toStringAsFixed(0)}';

class ManageScreen extends StatefulWidget { const ManageScreen({super.key}); @override State<ManageScreen> createState() => _M(); }
class _M extends State<ManageScreen> {
  int tab = 0; static const titles = ['Overview', 'People', 'Complaints', 'Notices'];
  @override Widget build(BuildContext c) => Scaffold(
    appBar: AppBar(title: Text(titles[tab]), actions: [IconButton(icon: const Icon(Icons.logout), tooltip: 'Log out', onPressed: () => doLogout(c))]),
    body: IndexedStack(index: tab, children: const [_Overview(), _People(), _Complaints(), _Notices()]),
    bottomNavigationBar: NavigationBar(selectedIndex: tab, onDestinationSelected: (i) => setState(() => tab = i), destinations: const [
      NavigationDestination(icon: Icon(Icons.dashboard_outlined), label: 'Overview'), NavigationDestination(icon: Icon(Icons.people_outline), label: 'People'),
      NavigationDestination(icon: Icon(Icons.report_problem_outlined), label: 'Complaints'), NavigationDestination(icon: Icon(Icons.campaign_outlined), label: 'Notices')]));
}

class _Overview extends StatefulWidget { const _Overview(); @override State<_Overview> createState() => _Ov(); }
class _Ov extends State<_Overview> {
  Map? d; Timer? t;
  @override void initState() { super.initState(); load(); t = Timer.periodic(const Duration(seconds: 10), (_) => load()); }
  @override void dispose() { t?.cancel(); super.dispose(); }
  Future<void> load() async { try { final r = await dio.get('/dashboard'); if (mounted) setState(() => d = r.data); } catch (_) {} }
  Widget card(String label, Object v, IconData i, Color c) => SizedBox(width: 160, child: Card(child: Padding(padding: const EdgeInsets.all(14), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
    Icon(i, color: c), const SizedBox(height: 8), CountUp(v), Text(label)]))));
  @override Widget build(BuildContext c) {
    if (d == null) return const Center(child: CircularProgressIndicator());
    final paid = (d!['paid']['amount'] as num), due = (d!['pending']['amount'] as num), total = paid + due;
    return RefreshIndicator(onRefresh: load, child: ListView(padding: const EdgeInsets.all(16), children: [
      Wrap(spacing: 8, runSpacing: 8, children: [card('Residents', d!['residents'], Icons.people, blue), card('Visitors today', d!['visitorsToday'], Icons.directions_walk, orange), card('Waiting at gate', d!['pendingVisitors'], Icons.hourglass_top, Colors.amber),
        card('Open complaints', d!['openComplaints'], Icons.report_problem, Colors.red), card('Parcels waiting', d!['parcelsWaiting'], Icons.inventory_2, green), card('Bookings today', d!['bookingsToday'], Icons.event, navy)]),
      const SizedBox(height: 20), Text('Maintenance for ${d!['month']}', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)), const SizedBox(height: 8),
      LinearProgressIndicator(value: total == 0 ? 0 : (paid / total).toDouble(), minHeight: 10, borderRadius: BorderRadius.circular(8)), const SizedBox(height: 6),
      Text('${rs(paid)} collected of ${rs(total)}  (${d!['paid']['count']} paid, ${d!['pending']['count']} due)')]));
  }
}

class _People extends StatefulWidget { const _People(); @override State<_People> createState() => _Pe(); }
class _Pe extends State<_People> {
  List all = []; String q = '';
  @override void initState() { super.initState(); load(); }
  Future<void> load() async { try { final r = await dio.get('/users'); if (mounted) setState(() => all = r.data); } catch (_) {} }
  @override Widget build(BuildContext c) {
    final shown = all.where((u) => '${u['name']} ${u['flat'] ?? ''} ${u['email']}'.toLowerCase().contains(q)).toList();
    return Column(children: [
      Padding(padding: const EdgeInsets.all(12), child: TextField(onChanged: (v) => setState(() => q = v.toLowerCase().trim()), decoration: const InputDecoration(prefixIcon: Icon(Icons.search), hintText: 'Search name, flat or email', border: OutlineInputBorder()))),
      Expanded(child: RefreshIndicator(onRefresh: load, child: ListView(children: shown.map((u) => ListTile(leading: CircleAvatar(child: Text((u['name'] as String)[0].toUpperCase())), title: Text(u['name']),
        subtitle: Text('${(u['role'] as String).toLowerCase()}${u['flat'] != null ? '  ${u['flat']}' : ''}\n${u['email']}'), isThreeLine: true, trailing: u['approved'] == false ? FilledButton(onPressed: () async { await dio.post('/users/${u['id']}/approve'); load(); }, child: const Text('Approve')) : null)).toList())))]);
  }
}

class _Complaints extends StatefulWidget { const _Complaints(); @override State<_Complaints> createState() => _Co(); }
class _Co extends State<_Complaints> {
  List items = []; Timer? t;
  @override void initState() { super.initState(); load(); t = Timer.periodic(const Duration(seconds: 10), (_) => load()); }
  @override void dispose() { t?.cancel(); super.dispose(); }
  Future<void> load() async { try { final r = await dio.get('/complaints'); if (mounted) setState(() => items = r.data); } catch (_) {} }
  Future<void> set(int id, String status) async { try { await dio.patch('/complaints/$id', data: {'status': status}); } catch (_) {} load(); }
  static const label = {'OPEN': 'Open', 'IN_PROGRESS': 'In progress', 'RESOLVED': 'Resolved'};
  @override Widget build(BuildContext c) => RefreshIndicator(onRefresh: load, child: ListView(padding: const EdgeInsets.all(12), children: [
    if (items.isEmpty) const Padding(padding: EdgeInsets.all(24), child: Text('No complaints. Good news.')),
    ...items.map((x) => Card(child: Padding(padding: const EdgeInsets.all(14), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Row(children: [Expanded(child: Text('${x['flat']}  ${x['title']}', style: const TextStyle(fontWeight: FontWeight.bold))), Chip(label: Text(label[x['status']] ?? x['status']))]),
      Text(x['body']), const SizedBox(height: 8),
      Row(children: [if (x['status'] == 'OPEN') TextButton(onPressed: () => set(x['id'], 'IN_PROGRESS'), child: const Text('Start work')), if (x['status'] != 'RESOLVED') FilledButton(onPressed: () => set(x['id'], 'RESOLVED'), child: const Text('Mark resolved'))])]))))]));
}

class _Notices extends StatefulWidget { const _Notices(); @override State<_Notices> createState() => _No(); }
class _No extends State<_Notices> {
  List items = []; String msg = '';
  @override void initState() { super.initState(); load(); }
  Future<void> load() async { try { final r = await dio.get('/notices'); if (mounted) setState(() => items = r.data); } catch (_) {} }
  Future<void> add() async {
    final t = TextEditingController(), b = TextEditingController();
    final ok = await showDialog<bool>(context: context, builder: (_) => AlertDialog(title: const Text('New notice'), content: Column(mainAxisSize: MainAxisSize.min, children: [
      TextField(controller: t, decoration: const InputDecoration(labelText: 'Title')), TextField(controller: b, maxLines: 4, decoration: const InputDecoration(labelText: 'Notice text'))]),
      actions: [TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Cancel')), FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('Post to all residents'))]));
    if (ok != true) return;
    try { await dio.post('/notices', data: {'title': t.text, 'body': b.text}); msg = 'Notice posted. Residents are being notified.'; } on DioException catch (x) { msg = x.response?.data?['error'] ?? 'Failed'; }
    if (mounted) setState(() {}); load(); }
  @override Widget build(BuildContext c) => Scaffold(floatingActionButton: FloatingActionButton.extended(onPressed: add, icon: const Icon(Icons.add), label: const Text('New notice')),
    body: RefreshIndicator(onRefresh: load, child: ListView(padding: const EdgeInsets.all(12), children: [if (msg.isNotEmpty) Padding(padding: const EdgeInsets.all(8), child: Text(msg)), if (items.isEmpty) const Padding(padding: EdgeInsets.all(24), child: Text('No notices yet.')),
      ...items.map((n) => Card(child: ListTile(title: Text(n['title']), subtitle: Text(n['body']), trailing: IconButton(icon: const Icon(Icons.delete_outline), tooltip: 'Delete', onPressed: () async { await dio.delete('/notices/${n['id']}'); load(); }))))])));
}

class AccountantScreen extends StatefulWidget { const AccountantScreen({super.key}); @override State<AccountantScreen> createState() => _Ac(); }
class _Ac extends State<AccountantScreen> {
  Map sum = {}; List bills = []; String msg = ''; Timer? t;
  @override void initState() { super.initState(); load(); t = Timer.periodic(const Duration(seconds: 10), (_) => load()); }
  @override void dispose() { t?.cancel(); super.dispose(); }
  Future<void> load() async { try { sum = (await dio.get('/bills/summary')).data; bills = (await dio.get('/bills')).data; if (mounted) setState(() {}); } catch (_) {} }
  Future<void> generate() async {
    final n = DateTime.now().toUtc().add(const Duration(hours: 5, minutes: 30)), month = '${n.year}-${n.month.toString().padLeft(2, '0')}';
    try { final r = (await dio.post('/bills/generate', data: {'month': month})).data; msg = '${r['created']} new bills for $month'; } on DioException catch (x) { msg = x.response?.data?['error'] ?? 'Failed'; }
    if (mounted) setState(() {}); load(); }
  @override Widget build(BuildContext c) {
    final paid = (sum['PAID']?['amount'] ?? 0) as num, due = (sum['PENDING']?['amount'] ?? 0) as num, total = paid + due;
    return Scaffold(appBar: AppBar(title: const Text('Accounts'), actions: [IconButton(icon: const Icon(Icons.logout), tooltip: 'Log out', onPressed: () => doLogout(c))]),
      body: RefreshIndicator(onRefresh: load, child: ListView(padding: const EdgeInsets.all(16), children: [
        Card(child: Padding(padding: const EdgeInsets.all(16), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('Collection', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)), const SizedBox(height: 8),
          LinearProgressIndicator(value: total == 0 ? 0 : (paid / total).toDouble(), minHeight: 10, borderRadius: BorderRadius.circular(8)), const SizedBox(height: 8),
          Text('Collected ${rs(paid)} (${sum['PAID']?['count'] ?? 0} flats)'), Text('Pending ${rs(due)} (${sum['PENDING']?['count'] ?? 0} flats)')]))),
        const SizedBox(height: 8), FilledButton.icon(icon: const Icon(Icons.receipt_long), label: const Text('Create bills for this month'), onPressed: generate), if (msg.isNotEmpty) Padding(padding: const EdgeInsets.all(8), child: Text(msg)),
        const Divider(), if (bills.isEmpty) const Text('No bills yet.'),
        ...bills.map((b) => ListTile(title: Text('${b['flat']}   ${b['month']}'), subtitle: Text(rs(b['amount'])), trailing: Chip(label: Text(b['status'] == 'PAID' ? 'Paid' : 'Due'), backgroundColor: b['status'] == 'PAID' ? Colors.green.shade100 : Colors.amber.shade100)))])));
  }
}
class FacilityScreen extends StatelessWidget { const FacilityScreen({super.key});
  @override Widget build(BuildContext c) => Scaffold(appBar: AppBar(title: const Text('Complaints'), actions: [IconButton(icon: const Icon(Icons.logout), tooltip: 'Log out', onPressed: () => doLogout(c))]), body: const _Complaints());
}
