import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../api_service.dart';
import 'package:flutter_widget_from_html/flutter_widget_from_html.dart';
import '../test_execution_screen.dart';

class TestSyllabusBottomSheet extends StatefulWidget {
  final String testId;
  final String testName;
  final String batchId;
  final String? appId;

  const TestSyllabusBottomSheet({
    super.key,
    required this.testId,
    required this.testName,
    required this.batchId,
    this.appId,
  });

  @override
  State<TestSyllabusBottomSheet> createState() => _TestSyllabusBottomSheetState();
}

class _TestSyllabusBottomSheetState extends State<TestSyllabusBottomSheet> {
  bool _isLoading = true;
  String? _error;
  Map<String, dynamic>? _instructions;

  @override
  void initState() {
    super.initState();
    _fetchInstructions();
  }

  Future<void> _fetchInstructions() async {
    try {
      if (widget.appId == null) throw Exception('App ID missing');
      final res = await ApiService.proxyFetch(widget.appId!, 'testInstructions', {
        'testId': widget.testId
      });
      if (res is Map) {
        final data = res['data'];
        if (data is Map) {
          _instructions = Map<String, dynamic>.from(data);
        } else {
          _instructions = Map<String, dynamic>.from(res);
        }
      }
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bgColor = isDark ? const Color(0xFF1E293B) : Colors.white;
    final slate800 = isDark ? Colors.white : const Color(0xFF1E293B);
    final slate500 = isDark ? Colors.white70 : const Color(0xFF64748B);
    final slate200 = isDark ? Colors.white12 : const Color(0xFFE2E8F0);

    return Container(
      decoration: BoxDecoration(
        color: bgColor,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
      ),
      constraints: BoxConstraints(
        maxHeight: MediaQuery.of(context).size.height * 0.9,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Drag handle
          Center(
            child: Container(
              margin: const EdgeInsets.only(top: 12, bottom: 16),
              width: 40,
              height: 5,
              decoration: BoxDecoration(
                color: isDark ? Colors.white10 : Colors.grey.shade300,
                borderRadius: BorderRadius.circular(10),
              ),
            ),
          ),
          
          // Title
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 24.0),
            child: Text(
              widget.testName,
              style: GoogleFonts.lexend(fontSize: 20, fontWeight: FontWeight.bold, color: slate800),
            ),
          ),
          const SizedBox(height: 16),
          
          // Content
          Expanded(
            child: _isLoading
                ? const Center(child: CircularProgressIndicator())
                : _error != null
                    ? Center(child: Text(_error!, style: const TextStyle(color: Colors.red)))
                    : SingleChildScrollView(
                        padding: const EdgeInsets.symmetric(horizontal: 24.0),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            _buildInfoGrid(),
                            const SizedBox(height: 24),
                            Text('Instructions', style: GoogleFonts.lexend(fontSize: 16, fontWeight: FontWeight.bold, color: slate800)),
                            const SizedBox(height: 12),
                            HtmlWidget(
                              _instructions?['multiGeneralInstructions']?['en'] ?? 
                              _instructions?['generalInstructions'] ?? 
                              'No instructions provided.',
                              textStyle: GoogleFonts.lexend(fontSize: 14, color: isDark ? Colors.white70 : Colors.grey.shade800),
                            ),
                            const SizedBox(height: 24),
                            if (_instructions?['sections'] != null)
                               ..._buildSectionsList(context, _instructions!['sections']),
                            const SizedBox(height: 100), // padding for bottom button
                          ],
                        ),
                      ),
          ),
          
          // Start Test Button (Pinned to bottom)
          if (!_isLoading && _error == null)
            Container(
              padding: const EdgeInsets.fromLTRB(24, 16, 24, 24),
              decoration: BoxDecoration(
                color: isDark ? const Color(0xFF0F172A) : Colors.white,
                boxShadow: [
                  BoxShadow(color: Colors.black.withValues(alpha: 0.05), blurRadius: 10, offset: const Offset(0, -5))
                ],
              ),
              child: ElevatedButton(
                onPressed: () {
                  Navigator.pop(context);
                  final maxDuration = _instructions?['maxDuration'] ?? 60;
                  Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (context) => TestExecutionScreen(
                        testId: widget.testId,
                        testName: widget.testName,
                        batchId: widget.batchId,
                        appId: widget.appId,
                        maxDuration: maxDuration,
                      ),
                    ),
                  );
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF000AC3),
                  padding: const EdgeInsets.symmetric(vertical: 16),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                ),
                child: Text('AGREE & START TEST', style: GoogleFonts.lexend(fontSize: 16, fontWeight: FontWeight.bold, color: Colors.white)),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildInfoGrid() {
    final maxDuration = _instructions?['maxDuration'] ?? 0;
    final totalMarks = _instructions?['totalMarks'] ?? 0;
    final totalQuestions = _instructions?['totalQuestions'] ?? 0;
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: isDark ? Colors.white.withValues(alpha: 0.05) : const Color(0xFFF8FAFC),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: isDark ? Colors.white10 : Colors.grey.shade200),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceAround,
        children: [
          _buildInfoItem(Icons.timer_outlined, '$maxDuration', 'Mins'),
          _buildInfoItem(Icons.help_outline, '$totalQuestions', 'Questions'),
          _buildInfoItem(Icons.stars_outlined, '$totalMarks', 'Marks'),
        ],
      ),
    );
  }

  Widget _buildInfoItem(IconData icon, String value, String label) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Column(
      children: [
        Icon(icon, color: const Color(0xFF000AC3), size: 24),
        const SizedBox(height: 8),
        Text(value, style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.bold, color: isDark ? Colors.white : const Color(0xFF1E293B))),
        Text(label, style: GoogleFonts.lexend(fontSize: 12, color: isDark ? Colors.white38 : Colors.grey.shade600)),
      ],
    );
  }
  
  List<Widget> _buildSectionsList(BuildContext context, List<dynamic> sections) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final slate800 = isDark ? Colors.white : const Color(0xFF1E293B);
    final cardBg = isDark ? Colors.white.withValues(alpha: 0.05) : Colors.white;

    return [
      Text('Sections', style: GoogleFonts.lexend(fontSize: 16, fontWeight: FontWeight.bold, color: slate800)),
      const SizedBox(height: 12),
      ...sections.map((sec) {
        if (sec is! Map) return const SizedBox.shrink();
        final name = sec['name'] ?? 'Section';
        final qCount = sec['questionsCount'] ?? 0;
        final type = sec['type'] ?? 'Normal';
        return Container(
          margin: const EdgeInsets.only(bottom: 8),
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: cardBg,
            borderRadius: BorderRadius.circular(8),
            border: Border.all(color: isDark ? Colors.white10 : Colors.grey.shade200),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(name, style: GoogleFonts.lexend(fontWeight: FontWeight.w600, color: slate800)),
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                    decoration: BoxDecoration(
                      color: Colors.blue.withValues(alpha: 0.1),
                      borderRadius: BorderRadius.circular(4),
                    ),
                    child: Text(type, style: GoogleFonts.lexend(fontSize: 10, color: Colors.blue.shade700)),
                  ),
                  const SizedBox(width: 12),
                  Text('$qCount Qs', style: GoogleFonts.lexend(fontSize: 12, color: isDark ? Colors.white38 : Colors.grey.shade600)),
                ],
              )
            ],
          ),
        );
      }),
    ];
  }
}
