import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'test_review_screen.dart';

class TestResultScreen extends StatelessWidget {
  final List<dynamic> sections;
  final Map<String, String> selectedOptions;
  final int correctCount;
  final int incorrectCount;
  final int unattemptedCount;
  final double totalScore;
  final double maxScore;
  final String testName;

  const TestResultScreen({
    super.key,
    required this.sections,
    required this.selectedOptions,
    required this.correctCount,
    required this.incorrectCount,
    required this.unattemptedCount,
    required this.totalScore,
    required this.maxScore,
    required this.testName,
  });

  @override
  Widget build(BuildContext context) {
    final int totalQuestions = correctCount + incorrectCount + unattemptedCount;
    final double accuracy = totalQuestions > 0 ? (correctCount / (correctCount + incorrectCount)) * 100 : 0.0;
    
    // Fallback if NaN
    final String accuracyStr = accuracy.isNaN ? "0" : accuracy.toStringAsFixed(1);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bgColor = isDark ? const Color(0xFF0F172A) : const Color(0xFFF5F7FA);
    final cardBg = isDark ? const Color(0xFF1E293B) : Colors.white;
    final slate900 = isDark ? Colors.white : const Color(0xFF0F172A);

    return Scaffold(
      backgroundColor: bgColor,
      appBar: AppBar(
        title: Text('Test Result', style: GoogleFonts.lexend(fontWeight: FontWeight.bold, color: slate900)),
        backgroundColor: isDark ? const Color(0xFF1E293B) : Colors.white,
        elevation: 0,
        centerTitle: true,
        automaticallyImplyLeading: false, // Prevents back button from appearing here to force user to use actions
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(24.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // Header
            Text(
              testName,
              style: GoogleFonts.lexend(fontSize: 24, fontWeight: FontWeight.bold, color: const Color(0xFF000AC3)),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 32),
            
            // Score Card
            Container(
              padding: const EdgeInsets.all(32),
              decoration: BoxDecoration(
                color: cardBg,
                borderRadius: BorderRadius.circular(20),
                boxShadow: [
                  BoxShadow(color: Colors.black.withValues(alpha: 0.05), blurRadius: 10, offset: const Offset(0, 5))
                ],
              ),
              child: Column(
                children: [
                  Text('Your Score', style: GoogleFonts.lexend(fontSize: 16, color: isDark ? Colors.white70 : Colors.grey.shade600)),
                  const SizedBox(height: 8),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    crossAxisAlignment: CrossAxisAlignment.baseline,
                    textBaseline: TextBaseline.alphabetic,
                    children: [
                      Text(
                        totalScore.toStringAsFixed(1).replaceAll(RegExp(r'\.0$'), ''),
                        style: GoogleFonts.lexend(fontSize: 48, fontWeight: FontWeight.bold, color: const Color(0xFF000AC3)),
                      ),
                      Text(
                        ' / ${maxScore.toStringAsFixed(1).replaceAll(RegExp(r'\.0$'), '')}',
                        style: GoogleFonts.lexend(fontSize: 20, fontWeight: FontWeight.bold, color: isDark ? Colors.white38 : Colors.grey.shade500),
                      ),
                    ],
                  ),
                  const SizedBox(height: 24),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                    children: [
                      _buildStatColumn(context, 'Accuracy', '$accuracyStr%', Icons.track_changes, Colors.blue),
                      Container(height: 40, width: 1, color: isDark ? Colors.white10 : Colors.grey.shade200),
                      _buildStatColumn(context, 'Attempted', '${correctCount + incorrectCount}', Icons.edit_note, Colors.orange),
                    ],
                  )
                ],
              ),
            ),
            const SizedBox(height: 24),
            
            // Detailed Stats
            Row(
              children: [
                Expanded(child: _buildDetailCard(context, 'Correct', correctCount.toString(), Colors.green, Icons.check_circle_outline)),
                const SizedBox(width: 16),
                Expanded(child: _buildDetailCard(context, 'Incorrect', incorrectCount.toString(), Colors.red, Icons.cancel_outlined)),
                const SizedBox(width: 16),
                Expanded(child: _buildDetailCard(context, 'Unattempted', unattemptedCount.toString(), Colors.grey, Icons.remove_circle_outline)),
              ],
            ),
            
            const SizedBox(height: 48),
            
            // Actions
            ElevatedButton(
              onPressed: () {
                Navigator.push(
                  context,
                  MaterialPageRoute(
                    builder: (context) => TestReviewScreen(
                      sections: sections,
                      selectedOptions: selectedOptions,
                      testName: testName,
                    ),
                  ),
                );
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF000AC3),
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 16),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
              ),
              child: Text('Review Test', style: GoogleFonts.lexend(fontSize: 16, fontWeight: FontWeight.bold)),
            ),
            const SizedBox(height: 16),
            OutlinedButton(
              onPressed: () {
                Navigator.pop(context); // Go back to course
              },
              style: OutlinedButton.styleFrom(
                foregroundColor: const Color(0xFF000AC3),
                side: const BorderSide(color: Color(0xFF000AC3)),
                padding: const EdgeInsets.symmetric(vertical: 16),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
              ),
              child: Text('Back to Course', style: GoogleFonts.lexend(fontSize: 16, fontWeight: FontWeight.bold)),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStatColumn(BuildContext context, String label, String value, IconData icon, Color color) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Column(
      children: [
        Icon(icon, color: color, size: 28),
        const SizedBox(height: 8),
        Text(value, style: GoogleFonts.lexend(fontSize: 20, fontWeight: FontWeight.bold, color: isDark ? Colors.white : Colors.black87)),
        Text(label, style: GoogleFonts.lexend(fontSize: 12, color: isDark ? Colors.white70 : Colors.grey.shade600)),
      ],
    );
  }

  Widget _buildDetailCard(BuildContext context, String title, String value, Color color, IconData icon) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: isDark ? const Color(0xFF1E293B) : Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: color.withValues(alpha: 0.3)),
        boxShadow: [
          BoxShadow(color: color.withValues(alpha: 0.05), blurRadius: 8, offset: const Offset(0, 2))
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: color),
          const SizedBox(height: 12),
          Text(value, style: GoogleFonts.lexend(fontSize: 24, fontWeight: FontWeight.bold, color: color)),
          Text(title, style: GoogleFonts.lexend(fontSize: 14, color: isDark ? Colors.white70 : Colors.grey.shade700)),
        ],
      ),
    );
  }
}
