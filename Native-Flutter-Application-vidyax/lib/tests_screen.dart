import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

const Color _kPrimary = Color(0xFF000AC3);

class TestsScreen extends StatelessWidget {
  const TestsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Scaffold(
      appBar: AppBar(
        elevation: 0,
        scrolledUnderElevation: 0,
        automaticallyImplyLeading: false,
        toolbarHeight: 70,
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1.0),
          child: Container(color: isDark ? Colors.white10 : const Color(0xFFF1F5F9), height: 1.0),
        ),
        title: RichText(
          text: TextSpan(
            style: GoogleFonts.lexend(fontSize: 24, fontWeight: FontWeight.w800, letterSpacing: -0.5),
            children: [
              const TextSpan(text: 'Vidya', style: TextStyle(color: _kPrimary)),
              TextSpan(text: 'X', style: TextStyle(color: isDark ? Colors.white : Colors.black)),
            ],
          ),
        ),
      ),
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.quiz_rounded, size: 48, color: _kPrimary.withValues(alpha: 0.3)),
            const SizedBox(height: 16),
            Text(
              'Test Series',
              style: GoogleFonts.lexend(fontSize: 20, fontWeight: FontWeight.w700, color: isDark ? Colors.white : const Color(0xFF1E293B)),
            ),
            const SizedBox(height: 4),
            Text(
              'Coming Soon',
              style: GoogleFonts.lexend(fontSize: 14, fontWeight: FontWeight.w600, color: _kPrimary),
            ),
          ],
        ),
      ),
    );
  }
}
