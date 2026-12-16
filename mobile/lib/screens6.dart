import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'api.dart';

class RegisterScreen extends StatefulWidget { const RegisterScreen({super.key}); @override State<RegisterScreen> createState() => _Rg(); }
class _Rg extends State<RegisterScreen> {
  final code = TextEditingController(), name = TextEditingController(), email = TextEditingController(), flat = TextEditingController(), pw = TextEditingController(); String msg = ''; bool done = false, busy = false;
  Future<void> go() async {
    setState(() { busy = true; msg = ''; });
    try { await dio.post('/register', data: {'code': code.text, 'name': name.text, 'email': email.text, 'flat': flat.text, 'password': pw.text}); done = true; }
    on DioException catch (x) { msg = x.response?.data?['error'] ?? 'Could not reach the server'; }
    if (mounted) setState(() => busy = false); }
  Widget f(TextEditingController c, String l, {bool secret = false, TextInputType? type}) => Padding(padding: const EdgeInsets.only(bottom: 12), child: TextField(controller: c, obscureText: secret, keyboardType: type, decoration: InputDecoration(labelText: l, border: const OutlineInputBorder())));
  @override Widget build(BuildContext c) => Scaffold(appBar: AppBar(title: const Text('Resident registration')), body: ListView(padding: const EdgeInsets.all(24), children: done ? [
      const Text('Thank you. Your society admin will approve your account. You can log in once they do.', style: TextStyle(fontSize: 16)), const SizedBox(height: 16), FilledButton(onPressed: () => context.go('/login'), child: const Text('Back to login'))] : [
      const Text('Ask your society office for the society code.'), const SizedBox(height: 12),
      f(code, 'Society code'), f(name, 'Your name'), f(email, 'Email', type: TextInputType.emailAddress), f(flat, 'Flat number (A-101)'), f(pw, 'Password (8 or more characters)', secret: true),
      FilledButton(onPressed: busy ? null : go, child: Text(busy ? 'Sending...' : 'Register')), if (msg.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 8), child: Text(msg, style: const TextStyle(color: Colors.red)))]));
}

class ProfileScreen extends StatefulWidget { const ProfileScreen({super.key}); @override State<ProfileScreen> createState() => _Pr(); }
class _Pr extends State<ProfileScreen> {
  final name = TextEditingController(), phone = TextEditingController(); bool wa = false, loaded = false; String msg = '', info = '';
  @override void initState() { super.initState(); load(); }
  Future<void> load() async { try { final d = (await dio.get('/me')).data; name.text = d['name']; phone.text = d['phone'] ?? ''; wa = d['whatsapp'] == true; info = '${d['email']}${d['flat'] != null ? ', flat ${d['flat']}' : ''}'; } catch (_) {} if (mounted) setState(() => loaded = true); }
  Future<void> save() async { try { await dio.patch('/me', data: {'name': name.text, 'phone': phone.text, 'whatsapp': wa}); msg = 'Saved'; } on DioException catch (x) { msg = x.response?.data?['error'] ?? 'Failed'; } if (mounted) setState(() {}); }
  @override Widget build(BuildContext c) => Scaffold(appBar: AppBar(title: const Text('My profile')), body: !loaded ? const Center(child: CircularProgressIndicator()) : ListView(padding: const EdgeInsets.all(24), children: [
    Text(info), const SizedBox(height: 16), TextField(controller: name, decoration: const InputDecoration(labelText: 'Name', border: OutlineInputBorder())), const SizedBox(height: 12),
    TextField(controller: phone, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'Mobile number (10 digits)', border: OutlineInputBorder())),
    SwitchListTile(contentPadding: EdgeInsets.zero, title: const Text('Also send me alerts on WhatsApp'), value: wa, onChanged: (v) => setState(() => wa = v)),
    FilledButton(onPressed: save, child: const Text('Save')), if (msg.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 8), child: Text(msg)),
    const Divider(height: 32), OutlinedButton(onPressed: () => context.push('/change-password'), child: const Text('Change password'))]));
}
