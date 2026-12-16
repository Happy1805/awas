import 'dart:io';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'api.dart';

/// Shrinks (done by image_picker), signs, and uploads straight to the bucket. Returns the key, or null if photo upload is not set up.
Future<String?> uploadPhoto(XFile f) async {
  final bytes = await f.readAsBytes(); final type = f.path.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
  final s = (await dio.post('/uploads/sign', data: {'type': type, 'size': bytes.length})).data;
  await Dio().put(s['url'], data: Stream.fromIterable([bytes]), options: Options(headers: {'Content-Type': type, 'Content-Length': bytes.length}));
  return s['key']; }

class ParcelsScreen extends StatefulWidget { final bool guard; const ParcelsScreen({super.key, required this.guard}); @override State<ParcelsScreen> createState() => _P(); }
class _P extends State<ParcelsScreen> {
  List items = []; String msg = ''; bool busy = false;
  @override void initState() { super.initState(); load(); }
  Future<void> load() async { try { final r = await dio.get('/parcels'); if (mounted) setState(() => items = r.data); } catch (_) {} }
  Future<void> add() async {
    final flat = TextEditingController(), courier = TextEditingController(); XFile? pic;
    final ok = await showDialog<bool>(context: context, builder: (_) => StatefulBuilder(builder: (ctx, set) => AlertDialog(title: const Text('Log parcel'), content: Column(mainAxisSize: MainAxisSize.min, children: [
      TextField(controller: flat, decoration: const InputDecoration(labelText: 'Flat (A-101)')), TextField(controller: courier, decoration: const InputDecoration(labelText: 'Courier (Amazon)')), const SizedBox(height: 12),
      OutlinedButton.icon(icon: const Icon(Icons.photo_camera), label: Text(pic == null ? 'Add photo' : 'Photo added'), onPressed: () async { final p = await ImagePicker().pickImage(source: ImageSource.camera, maxWidth: 1280, imageQuality: 80); set(() => pic = p); })]),
      actions: [TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')), FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Log parcel'))])));
    if (ok != true) return; setState(() { busy = true; msg = ''; });
    try { String? key; if (pic != null) { try { key = await uploadPhoto(pic!); } on DioException { msg = 'Photo skipped (upload is not set up). '; } }
      await dio.post('/parcels', data: {'flat': flat.text, 'courier': courier.text, if (key != null) 'photoKey': key}); setState(() => msg += 'Parcel logged'); load();
    } on DioException catch (x) { setState(() => msg = x.response?.data?['error'] ?? 'Failed'); }
    setState(() => busy = false); }
  @override Widget build(BuildContext c) => Scaffold(appBar: AppBar(title: const Text('Parcels')),
    floatingActionButton: widget.guard ? FloatingActionButton.extended(onPressed: busy ? null : add, icon: const Icon(Icons.add), label: const Text('Log parcel')) : null,
    body: ListView(padding: const EdgeInsets.all(16), children: [if (msg.isNotEmpty) Text(msg), if (items.isEmpty) const Text('No parcels.'),
      ...items.map((p) => Card(child: ListTile(
        leading: p['photoUrl'] != null ? ClipRRect(borderRadius: BorderRadius.circular(8), child: Image.network(p['photoUrl'], width: 48, height: 48, fit: BoxFit.cover)) : const Icon(Icons.inventory_2),
        title: Text('${p['courier']}${widget.guard ? '  ${p['flat']}' : ''}'), subtitle: Text(p['status'] == 'RECEIVED' ? 'Waiting at gate' : 'Collected'),
        trailing: widget.guard && p['status'] == 'RECEIVED' ? TextButton(onPressed: () async { await dio.post('/parcels/${p['id']}/collect'); load(); }, child: const Text('Handed over')) : null)))]));
}
