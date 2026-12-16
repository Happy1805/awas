import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'api.dart';

class GuestsScreen extends StatefulWidget { const GuestsScreen({super.key}); @override State<GuestsScreen> createState() => _Gu(); }
class _Gu extends State<GuestsScreen> {
  List items = []; String msg = '';
  @override void initState() { super.initState(); load(); }
  Future<void> load() async { try { final r = await dio.get('/guests'); if (mounted) setState(() => items = r.data); } catch (_) {} }
  Future<void> add() async {
    final t = TextEditingController(); int hours = 24;
    final ok = await showDialog<bool>(context: context, builder: (_) => StatefulBuilder(builder: (ctx, set) => AlertDialog(title: const Text('New guest code'), content: Column(mainAxisSize: MainAxisSize.min, children: [
      TextField(controller: t, decoration: const InputDecoration(labelText: 'Guest name')),
      DropdownButton<int>(value: hours, items: const [DropdownMenuItem(value: 6, child: Text('Valid 6 hours')), DropdownMenuItem(value: 24, child: Text('Valid 1 day')), DropdownMenuItem(value: 72, child: Text('Valid 3 days'))], onChanged: (v) => set(() => hours = v!))]),
      actions: [TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')), FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Create code'))])));
    if (ok != true) return;
    try { await dio.post('/guests', data: {'name': t.text, 'hours': hours}); setState(() => msg = ''); load(); } on DioException catch (x) { setState(() => msg = x.response?.data?['error'] ?? 'Failed'); } }
  String status(Map g) => g['usedAt'] != null ? 'Used' : DateTime.parse(g['validUntil']).isBefore(DateTime.now()) ? 'Expired' : 'Valid';
  @override Widget build(BuildContext c) => Scaffold(appBar: AppBar(title: const Text('Guest codes')), floatingActionButton: FloatingActionButton.extended(onPressed: add, icon: const Icon(Icons.add), label: const Text('New code')),
    body: ListView(padding: const EdgeInsets.all(16), children: [const Text('Share the code with your guest. The guard checks it at the gate.'), if (msg.isNotEmpty) Text(msg),
      ...items.map((g) => Card(child: ListTile(title: Text(g['code'], style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w900, letterSpacing: 4)), subtitle: Text('${g['name']}  ${status(g)}'),
        trailing: status(g) == 'Valid' ? IconButton(icon: const Icon(Icons.cancel), tooltip: 'Cancel', onPressed: () async { await dio.delete('/guests/${g['id']}'); load(); }) : null)))]));
}
class FacilitiesScreen extends StatefulWidget { const FacilitiesScreen({super.key}); @override State<FacilitiesScreen> createState() => _Fa(); }
class _Fa extends State<FacilitiesScreen> {
  List facs = [], slots = [], mine = []; int? fid; DateTime date = DateTime.now().toUtc().add(const Duration(hours: 5, minutes: 30)); String msg = '';
  String get ds => '${date.year}-${date.month.toString().padLeft(2, '0')}-${date.day.toString().padLeft(2, '0')}';
  @override void initState() { super.initState(); init(); }
  Future<void> init() async { try { facs = (await dio.get('/facilities')).data; if (facs.isNotEmpty) fid = facs.first['id']; await load(); } catch (_) {} if (mounted) setState(() {}); }
  Future<void> load() async { try { if (fid != null) slots = (await dio.get('/facilities/$fid/slots', queryParameters: {'date': ds})).data; mine = (await dio.get('/bookings')).data; if (mounted) setState(() {}); } catch (_) {} }
  Future<void> book(int h) async { try { await dio.post('/bookings', data: {'facilityId': fid, 'date': ds, 'hour': h}); msg = 'Booked'; } on DioException catch (x) { msg = x.response?.data?['error'] ?? 'Failed'; } await load(); }
  String hr(int h) => '${(h + 11) % 12 + 1} ${h % 24 < 12 ? 'AM' : 'PM'}';
  @override Widget build(BuildContext c) => Scaffold(appBar: AppBar(title: const Text('Facilities')), body: ListView(padding: const EdgeInsets.all(16), children: [
    if (facs.isEmpty) const Text('Your society has not added any facilities yet.') else ...[
      DropdownButton<int>(value: fid, isExpanded: true, items: facs.map<DropdownMenuItem<int>>((f) => DropdownMenuItem(value: f['id'], child: Text(f['name']))).toList(), onChanged: (v) { fid = v; load(); }),
      OutlinedButton.icon(icon: const Icon(Icons.calendar_today), label: Text(ds), onPressed: () async { final d = await showDatePicker(context: c, initialDate: date, firstDate: date, lastDate: date.add(const Duration(days: 60))); if (d != null) { date = d; load(); } }),
      if (msg.isNotEmpty) Padding(padding: const EdgeInsets.symmetric(vertical: 8), child: Text(msg)),
      Wrap(spacing: 8, runSpacing: 8, children: slots.map<Widget>((s) => ChoiceChip(label: Text('${hr(s['hour'])}${s['mine'] ? ' (yours)' : s['taken'] ? ' (taken)' : ''}'), selected: s['mine'] == true, onSelected: (s['taken'] == true || s['past'] == true) ? null : (_) => book(s['hour']))).toList())],
    const Divider(), const Text('Your bookings', style: TextStyle(fontWeight: FontWeight.bold)), if (mine.isEmpty) const Text('No upcoming bookings.'),
    ...mine.map((b) => ListTile(title: Text(b['facility']['name']), subtitle: Text('${b['date']}, ${hr(b['hour'])}'), trailing: IconButton(icon: const Icon(Icons.cancel), onPressed: () async { await dio.delete('/bookings/${b['id']}'); load(); })))]));
}

class ChangePasswordScreen extends StatefulWidget { const ChangePasswordScreen({super.key}); @override State<ChangePasswordScreen> createState() => _Cp(); }
class _Cp extends State<ChangePasswordScreen> {
  final cur = TextEditingController(), nw = TextEditingController(), again = TextEditingController(); String err = '';
  Future<void> go() async {
    if (nw.text != again.text) { setState(() => err = 'The new passwords do not match'); return; }
    try { final r = (await dio.post('/auth/change-password', data: {'current': cur.text, 'next': nw.text})).data; await saveSession(r); if (!mounted) return; context.go(routeFor(r['role'])); }
    on DioException catch (x) { setState(() => err = x.response?.data?['error'] ?? 'Could not change the password'); } }
  Widget f(TextEditingController c, String l) => Padding(padding: const EdgeInsets.only(bottom: 12), child: TextField(controller: c, obscureText: true, decoration: InputDecoration(labelText: l, border: const OutlineInputBorder())));
  @override Widget build(BuildContext c) => Scaffold(body: SafeArea(child: Padding(padding: const EdgeInsets.all(24), child: Column(mainAxisAlignment: MainAxisAlignment.center, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
    const Text('Set a new password', style: TextStyle(fontSize: 28, fontWeight: FontWeight.w900)), const SizedBox(height: 8), const Text('For your safety, choose your own password before you continue.'), const SizedBox(height: 20),
    f(cur, 'Current (temporary) password'), f(nw, 'New password (8 or more characters)'), f(again, 'Repeat new password'), FilledButton(onPressed: go, child: const Text('Save password')), Text(err, style: const TextStyle(color: Colors.red))]))));
}

class HouseholdScreen extends StatefulWidget { const HouseholdScreen({super.key}); @override State<HouseholdScreen> createState() => _Ho(); }
class _Ho extends State<HouseholdScreen> {
  List family = [], vehicles = []; String msg = '';
  @override void initState() { super.initState(); load(); }
  Future<void> load() async { try { family = (await dio.get('/family')).data; vehicles = (await dio.get('/vehicles')).data; if (mounted) setState(() {}); } catch (_) {} }
  Future<void> ask(String title, List<String> labels, Future<void> Function(List<String>) save) async {
    final cs = labels.map((_) => TextEditingController()).toList();
    final ok = await showDialog<bool>(context: context, builder: (_) => AlertDialog(title: Text(title), content: Column(mainAxisSize: MainAxisSize.min, children: [for (var i = 0; i < labels.length; i++) TextField(controller: cs[i], decoration: InputDecoration(labelText: labels[i]))]),
      actions: [TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Cancel')), FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('Add'))]));
    if (ok != true) return;
    try { await save(cs.map((c) => c.text).toList()); msg = ''; } on DioException catch (x) { msg = x.response?.data?['error'] ?? 'Failed'; } await load(); }
  @override Widget build(BuildContext c) => Scaffold(appBar: AppBar(title: const Text('My household')), body: ListView(padding: const EdgeInsets.all(16), children: [
    if (msg.isNotEmpty) Padding(padding: const EdgeInsets.only(bottom: 8), child: Text(msg, style: const TextStyle(color: Colors.red))),
    Row(children: [const Expanded(child: Text('Vehicles', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold))), TextButton.icon(icon: const Icon(Icons.add), label: const Text('Add'), onPressed: () => ask('Add vehicle', ['Vehicle number (MH12AB1234)'], (v) => dio.post('/vehicles', data: {'number': v[0], 'type': 'CAR'})))]),
    if (vehicles.isEmpty) const Text('No vehicles added.'),
    ...vehicles.map((v) => ListTile(leading: const Icon(Icons.directions_car), title: Text(v['number']), trailing: IconButton(icon: const Icon(Icons.delete_outline), onPressed: () async { await dio.delete('/vehicles/${v['id']}'); load(); }))),
    const Divider(),
    Row(children: [const Expanded(child: Text('Family members', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold))), TextButton.icon(icon: const Icon(Icons.add), label: const Text('Add'), onPressed: () => ask('Add family member', ['Name', 'Relation (Spouse, Son...)'], (v) => dio.post('/family', data: {'name': v[0], 'relation': v[1]})))]),
    if (family.isEmpty) const Text('No family members added.'),
    ...family.map((m) => ListTile(leading: const Icon(Icons.person), title: Text(m['name']), subtitle: Text(m['relation']), trailing: IconButton(icon: const Icon(Icons.delete_outline), onPressed: () async { await dio.delete('/family/${m['id']}'); load(); })))]));
}
