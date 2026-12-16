import 'package:flutter/material.dart';

/// Number that counts up when it appears or changes.
class CountUp extends StatelessWidget {
  final Object value; const CountUp(this.value, {super.key});
  @override Widget build(BuildContext c) => TweenAnimationBuilder<double>(tween: Tween(begin: 0, end: (value as num).toDouble()), duration: const Duration(milliseconds: 900), curve: Curves.easeOutCubic,
    builder: (_, v, __) => Text(v.round().toString(), style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w900)));
}
