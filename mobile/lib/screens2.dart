import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'api.dart';
import 'screens3.dart' show uploadPhoto;

class NoticesScreen extends StatefulWidget { const NoticesScreen({super.key}); @override State<NoticesScreen> createState() => _N(); }
class _N extends State<NoticesScreen> {
  List items = []; bool loaded = false;
  @override void initState() { super.initState(); dio.get('/notices').then((r) { if (mounted) setState(() { items = r.data; loaded = true; }); }).catchError((_) { if (mounted) setState(() => loaded = true); }); }
  @override Widget build(BuildContext c) => Scaffold(appBar: AppBar(title: const Text('Notices')), body: !loaded ? const Center(child: CircularProgressIndicator()) : items.isEmpty ? const Center(child: Text('No notices yet.')) :
    ListView(padding: const EdgeInsets.all(16), children: items.map((n) => Card(child: ListTile(title: Text(n['title']), subtitle: Text(n['body'])))).toList()));
}
class ComplaintsScreen extends StatefulWidget { const ComplaintsScreen({super.key}); @override State<ComplaintsScreen> createState() => _C(); }
class _C extends State<ComplaintsScreen> {
  List items = []; String msg = '';
  @override void initState() { super.initState(); load(); }
  Future<void> load() async { try { final r = await dio.get('/complaints'); if (mounted) setState(() => items = r.data); } catch (_) {} }
  Future<void> add() async {
    final t = TextEditingController(), b = TextEditingController(); XFile? pic;
    Future<XFile?> pick(ImageSource src) => ImagePicker().pickImage(source: src, maxWidth: 1280, imageQuality: 80);
    final ok = await showDialog<bool>(context: context, builder: (_) => StatefulBuilder(builder: (ctx, set) => AlertDialog(title: const Text('New complaint'), content: Column(mainAxisSize: MainAxisSize.min, children: [
      TextField(controller: t, decoration: const InputDecoration(labelText: 'What is the problem?')), TextField(controller: b, maxLines: 3, decoration: const InputDecoration(labelText: 'Describe it')), const SizedBox(height: 12),
      Row(children: [IconButton(icon: const Icon(Icons.photo_camera), tooltip: 'Take photo', onPressed: () async { final p = await pick(ImageSource.camera); if (p != null) set(() => pic = p); }),
        IconButton(icon: const Icon(Icons.photo_library), tooltip: 'Choose photo', onPressed: () async { final p = await pick(ImageSource.gallery); if (p != null) set(() => pic = p); }), if (pic != null) const Text('Photo added')])]),
      actions: [TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')), FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Send complaint'))])));
    if (ok != true) return; msg = '';
    try { String? key; if (pic != null) { try { key = await uploadPhoto(pic!); } on DioException { msg = 'Photo skipped (upload is not set up). '; } }
      await dio.post('/complaints', data: {'title': t.text, 'body': b.text, if (key != null) 'photoKey': key}); setState(() => msg += 'Complaint sent'); load();
    } on DioException catch (x) { setState(() => msg = x.response?.data?['error'] ?? 'Failed'); } }
  static const label = {'OPEN': 'Open', 'IN_PROGRESS': 'In progress', 'RESOLVED': 'Resolved'};
  @override Widget build(BuildContext c) => Scaffold(appBar: AppBar(title: const Text('Complaints')), floatingActionButton: FloatingActionButton.extended(onPressed: add, icon: const Icon(Icons.add), label: const Text('New complaint')),
    body: ListView(padding: const EdgeInsets.all(16), children: [if (msg.isNotEmpty) Text(msg), if (items.isEmpty) const Text('No complaints yet.'),
      ...items.map((x) => Card(child: ListTile(leading: x['photoUrl'] != null ? ClipRRect(borderRadius: BorderRadius.circular(8), child: Image.network(x['photoUrl'], width: 48, height: 48, fit: BoxFit.cover)) : null, title: Text(x['title']), subtitle: Text('${label[x['status']]}${x['note'] != null ? '\nReply: ${x['note']}' : ''}'))))]));
}
