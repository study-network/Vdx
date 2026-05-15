import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../api_service.dart';
import 'test_syllabus_bottom_sheet.dart';

class TestsListTab extends StatefulWidget {
  final String batchId;
  final String? appId;

  const TestsListTab({
    super.key,
    required this.batchId,
    this.appId,
  });

  @override
  State<TestsListTab> createState() => _TestsListTabState();
}

class _TestsListTabState extends State<TestsListTab> {
  bool _isLoading = true;
  String? _error;
  List<dynamic> _filters = [];
  List<dynamic> _tests = [];
  String? _selectedCategoryId;
  String? _selectedCategorySectionId;
  
  @override
  void initState() {
    super.initState();
    _loadFiltersAndTests();
  }

  Future<void> _loadFiltersAndTests() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      if (widget.appId == null) throw Exception('App ID missing');
      
      // 1. Fetch filters
      final filtersRes = await ApiService.proxyFetch(widget.appId!, 'testsFilter', {
        'batchId': widget.batchId
      });
      
      if (filtersRes != null && filtersRes is Map && filtersRes['attemptStatus'] is List) {
        _filters = filtersRes['attemptStatus'];
      }

      // Hardcode the category ID based on the user's curl (PW often uses this)
      _selectedCategoryId = '698b0cfff511980dd47b0dea'; 
      _selectedCategorySectionId = 'Other_Tests';
      
      // In a real app we might parse the actual category from the filter API if it provided it
      // But the PW filter API response provided earlier only gave "attemptStatus" array
      
      await _fetchTests();
      
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<void> _fetchTests() async {
    setState(() => _isLoading = true);
    try {
      final testsRes = await ApiService.proxyFetch(widget.appId!, 'testsList', {
        'batchId': widget.batchId,
        'categoryId': _selectedCategoryId ?? '',
        'categorySectionId': _selectedCategorySectionId ?? ''
      });
      
      if (testsRes is List) {
        _tests = testsRes;
      } else if (testsRes is Map && testsRes['data'] is List) {
        _tests = testsRes['data'];
      } else {
        _tests = [];
      }
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  void _showSyllabus(Map<String, dynamic> testInfo) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => TestSyllabusBottomSheet(
        testId: testInfo['_id']?.toString() ?? '',
        testName: testInfo['name']?.toString() ?? 'Test',
        batchId: widget.batchId,
        appId: widget.appId,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading && _tests.isEmpty) {
      return const Padding(
        padding: EdgeInsets.all(40.0),
        child: Center(child: CircularProgressIndicator()),
      );
    }

    if (_error != null) {
      return Padding(
        padding: const EdgeInsets.all(40.0),
        child: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.error_outline, color: Colors.red, size: 48),
              const SizedBox(height: 12),
              Text('Failed to load tests', style: GoogleFonts.lexend(color: Colors.red)),
              TextButton(onPressed: _loadFiltersAndTests, child: const Text('Retry'))
            ],
          ),
        ),
      );
    }

    if (_tests.isEmpty) {
      return Padding(
        padding: const EdgeInsets.all(40.0),
        child: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.quiz_outlined, size: 56, color: Colors.grey.shade400),
              const SizedBox(height: 12),
              Text('No tests available yet', style: GoogleFonts.lexend(fontSize: 16, color: Colors.grey.shade600)),
            ],
          ),
        ),
      );
    }

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16.0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: _tests.map((test) => _buildTestCard(test)).toList(),
      ),
    );
  }

  Widget _buildTestCard(dynamic testData) {
    if (testData is! Map) return const SizedBox.shrink();
    
    final name = testData['name']?.toString() ?? 'Unknown Test';
    final totalQuestions = testData['totalQuestions'] ?? 0;
    final totalMarks = testData['totalMarks'] ?? 0;
    
    // Parse duration. Sometimes it's in instructions, but if not, default to something.
    final durationMins = testData['duration'] ?? 60; // fallback
    
    // Parse times
    final startTimeStr = testData['startTime']?.toString() ?? '';
    final endTimeStr = testData['endTime']?.toString() ?? '';
    
    String timeDisplay = 'Available Now';
    if (startTimeStr.isNotEmpty) {
      try {
        final st = DateTime.parse(startTimeStr).toLocal();
        timeDisplay = 'Starts: ${st.day}/${st.month}/${st.year} ${st.hour}:${st.minute.toString().padLeft(2, '0')}';
      } catch (_) {}
    }

    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = isDark ? const Color(0xFF1E293B) : Colors.white;
    final slate800 = isDark ? Colors.white : const Color(0xFF1E293B);
    final slate500 = isDark ? Colors.white70 : const Color(0xFF64748B);
    final slate200 = isDark ? Colors.white10 : const Color(0xFFE2E8F0);
    final slate50 = isDark ? Colors.white.withValues(alpha: 0.03) : const Color(0xFFF8FAFC);

    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      decoration: BoxDecoration(
        color: cardBg,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: slate200),
        boxShadow: [
          BoxShadow(color: Colors.black.withValues(alpha: 0.03), blurRadius: 10, offset: const Offset(0, 4)),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header
          Padding(
            padding: const EdgeInsets.all(16.0),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: const Color(0xFF000AC3).withValues(alpha: 0.08),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Icon(Icons.assignment_outlined, color: Color(0xFF000AC3), size: 24),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(name, style: GoogleFonts.lexend(fontSize: 16, fontWeight: FontWeight.w700, color: slate800)),
                      const SizedBox(height: 6),
                      Row(
                        children: [
                          const Icon(Icons.schedule, size: 14, color: Colors.grey),
                          const SizedBox(width: 4),
                          Text(timeDisplay, style: GoogleFonts.lexend(fontSize: 12, color: slate500)),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          
          // Divider
          Divider(height: 1, color: Colors.grey.shade100),
          
          // Stats row
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 12.0),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _buildStatItem(context, 'Questions', '$totalQuestions'),
                _buildStatItem(context, 'Marks', '$totalMarks'),
                _buildStatItem(context, 'Duration', '$durationMins mins'),
              ],
            ),
          ),
          
          // Actions
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: slate50,
              borderRadius: const BorderRadius.only(bottomLeft: Radius.circular(16), bottomRight: Radius.circular(16)),
            ),
            child: Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: () => _showSyllabus(testData as Map<String, dynamic>),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: const Color(0xFF000AC3),
                      side: const BorderSide(color: Color(0xFF000AC3)),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                      padding: const EdgeInsets.symmetric(vertical: 12),
                    ),
                    child: Text('View Syllabus', style: GoogleFonts.lexend(fontWeight: FontWeight.w600)),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: ElevatedButton(
                    onPressed: () {
                      // Will start test directly, but usually Syllabus screen has the "Start Test" too.
                      // For convenience, doing it here too.
                      _showSyllabus(testData as Map<String, dynamic>);
                    },
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFF000AC3),
                      foregroundColor: Colors.white,
                      elevation: 0,
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                      padding: const EdgeInsets.symmetric(vertical: 12),
                    ),
                    child: Text('Start Test', style: GoogleFonts.lexend(fontWeight: FontWeight.w600)),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildStatItem(BuildContext context, String label, String value) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final slate800 = isDark ? Colors.white : const Color(0xFF1E293B);
    final slate500 = isDark ? Colors.white70 : const Color(0xFF64748B);

    return Column(
      children: [
        Text(value, style: GoogleFonts.lexend(fontSize: 16, fontWeight: FontWeight.w700, color: slate800)),
        const SizedBox(height: 2),
        Text(label, style: GoogleFonts.lexend(fontSize: 11, color: slate500)),
      ],
    );
  }
}
