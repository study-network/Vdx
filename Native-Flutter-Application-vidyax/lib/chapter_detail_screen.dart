import "package:cached_network_image/cached_network_image.dart";
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'api_service.dart';
import 'content_viewer_screen.dart';
import 'test_execution_screen.dart';

const Color _primaryColor = Color(0xFF000AC3);

class ChapterDetailScreen extends StatefulWidget {
  final String chapterId;
  final String topicSlug;
  final String chapterTitle;
  final String batchId;
  final String subjectId;
  final String subjectSlug;
  final String? appId;

  const ChapterDetailScreen({
    super.key,
    required this.chapterId,
    required this.topicSlug,
    required this.chapterTitle,
    required this.batchId,
    required this.subjectId,
    this.subjectSlug = '',
    this.appId,
  });

  @override
  State<ChapterDetailScreen> createState() => _ChapterDetailScreenState();
}

class _ChapterDetailScreenState extends State<ChapterDetailScreen> with SingleTickerProviderStateMixin {
  late TabController _tabController;
  late Future<List<dynamic>> _videosFuture;
  late Future<List<dynamic>> _notesFuture;
  late Future<List<dynamic>> _modulesFuture;
  late Future<List<dynamic>> _dppFuture;
  late Future<List<dynamic>> _dppQuizFuture;
  late Future<List<dynamic>> _dppPdfFuture;
  late Future<List<dynamic>> _dppVideoFuture;
  final TextEditingController _searchController = TextEditingController();
  String _searchQuery = '';

  bool get _isPW => widget.appId == '2bc0852a-9439-476d-80ef-6c1889e1f913';

  // Cache lectures for dRoomId → topic name mapping
  List<dynamic>? _lecturesCache;

  late SharedPreferences _prefs;
  bool _prefsLoaded = false;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: _isPW ? 3 : 4, vsync: this);
    _initPrefs();
    _loadContent();
  }

  Future<void> _initPrefs() async {
    _prefs = await SharedPreferences.getInstance();
    if (mounted) {
      setState(() {
        _prefsLoaded = true;
      });
    }
  }

  void _loadContent() {
    _videosFuture = _fetchChapterContent('videos');
    _notesFuture = _fetchChapterContent('notes');
    _modulesFuture = _fetchChapterContent('modules');
    if (_isPW) {
      _dppQuizFuture = _fetchChapterContent('dppQuiz');
      _dppPdfFuture = _fetchChapterContent('DppNotes');
      _dppVideoFuture = _fetchChapterContent('DppVideos');
      _dppFuture = Future.value([]);
    } else {
      _dppFuture = _fetchChapterContent('dpp');
      _dppQuizFuture = Future.value([]);
      _dppPdfFuture = Future.value([]);
      _dppVideoFuture = Future.value([]);
    }
  }

  Future<List<dynamic>> _fetchChapterContent(String contentType) async {
    if (widget.appId == null) return [];
    try {
      final routeKey = contentType == 'dppQuiz' ? 'dppQuiz' : 'chapterDetails';
      final data = await ApiService.proxyFetch(
        widget.appId!, 
        routeKey, 
        {
          'chapter_id': widget.chapterId,
          'topicSlug': widget.topicSlug,
          'subject_id': widget.subjectId,
          'subjectSlug': widget.subjectSlug,
          'batchId': widget.batchId,
          'batch_id': widget.batchId,
          'contentType': contentType,
          'page': '1',
        }
      );
      
      List<dynamic> items = [];
      if (data is List) {
        items = data;
      } else if (data is Map && data['data'] is List) {
        items = data['data'];
      } else {
        items = [data];
      }

      // For notes/DPP — resolve lecture names via dRoomId
      if ((contentType == 'notes' || contentType == 'dpp' || contentType == 'DppNotes') && items.isNotEmpty) {
        items = await _resolveNotesDppNames(items, contentType);
      }

      return items;
    } catch (_) {}
    return [];
  }

  /// Cross-reference notes/DPP with lectures by dRoomId to get lecture topic name
  Future<List<dynamic>> _resolveNotesDppNames(List<dynamic> items, String type) async {
    // Fetch lectures if not cached
    _lecturesCache ??= await _fetchRawContent('videos');

    if (_lecturesCache == null || _lecturesCache!.isEmpty) return items;

    // Build dRoomId → topic map from lectures
    final Map<String, String> dRoomToTopic = {};
    for (final lecture in _lecturesCache!) {
      final dRoomId = lecture['dRoomId']?.toString() ?? '';
      final topic = lecture['topic']?.toString() ?? '';
      if (dRoomId.isNotEmpty && topic.isNotEmpty) {
        dRoomToTopic[dRoomId] = topic;
      }
    }

    // Replace generic names with lecture topic names
    for (int i = 0; i < items.length; i++) {
      final item = items[i];
      final existingTopic = item['topic']?.toString() ?? '';
      final existingTitle = item['title']?.toString() ?? '';
      final dRoomId = item['dRoomId']?.toString() ?? '';

      // If item has no meaningful name, or has generic names like "Class 1"
      final hasGenericName = existingTopic.isEmpty && existingTitle.isEmpty;
      final matchedTopic = dRoomId.isNotEmpty ? dRoomToTopic[dRoomId] : null;

      if (matchedTopic != null && hasGenericName) {
        // Inject the matched lecture name into the item
        if (item is Map<String, dynamic>) {
          item['_resolvedName'] = matchedTopic;
        }
      }
    }
    return items;
  }

  /// Fetch raw content without name resolution (to avoid infinite recursion)
  Future<List<dynamic>?> _fetchRawContent(String contentType) async {
    if (widget.appId == null) return null;
    try {
      final routeKey = contentType == 'dppQuiz' ? 'dppQuiz' : 'chapterDetails';
      final data = await ApiService.proxyFetch(
        widget.appId!, 
        routeKey, 
        {
          'chapter_id': widget.chapterId,
          'topicSlug': widget.topicSlug,
          'subject_id': widget.subjectId,
          'subjectSlug': widget.subjectSlug,
          'batchId': widget.batchId,
          'batch_id': widget.batchId,
          'contentType': contentType,
          'page': '1',
        }
      );
      if (data is List) return data;
      if (data is Map && data['data'] is List) return data['data'];
      return [data];
    } catch (_) {}
    return null;
  }

  @override
  void dispose() {
    _tabController.dispose();
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        backgroundColor: _primaryColor,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new, color: Colors.white, size: 20),
          onPressed: () => Navigator.pop(context),
        ),
        title: Container(
          height: 40,
          decoration: BoxDecoration(
            color: Colors.white.withOpacity(0.15),
            borderRadius: BorderRadius.circular(10),
          ),
          child: TextField(
            controller: _searchController,
            onChanged: (v) => setState(() => _searchQuery = v.toLowerCase()),
            style: GoogleFonts.lexend(fontSize: 14, color: Colors.white),
            decoration: InputDecoration(
              hintText: 'Search in ${widget.chapterTitle}...',
              hintStyle: GoogleFonts.lexend(color: Colors.white60, fontSize: 13),
              prefixIcon: const Icon(Icons.search_rounded, color: Colors.white70, size: 18),
              border: InputBorder.none,
              contentPadding: const EdgeInsets.symmetric(vertical: 10),
            ),
          ),
        ),
        bottom: TabBar(
          controller: _tabController,
          indicatorColor: Colors.white,
          indicatorWeight: 3,
          labelColor: Colors.white,
          unselectedLabelColor: Colors.white.withOpacity(0.6),
          labelStyle: GoogleFonts.lexend(fontSize: 14, fontWeight: FontWeight.w600),
          unselectedLabelStyle: GoogleFonts.lexend(fontSize: 14, fontWeight: FontWeight.w500),
          tabs: [
            const Tab(text: 'Lectures'),
            const Tab(text: 'Notes'),
            const Tab(text: 'DPP'),
            if (!_isPW) const Tab(text: 'Modules'),
          ],
        ),
      ),
      body: TabBarView(
        controller: _tabController,
        children: [
          _isPW ? _buildLecturesTabContent() : _buildTabContent(_videosFuture, 'lecture'),
          _buildTabContent(_notesFuture, 'notes'),
          _isPW ? _buildDppTabContent() : _buildTabContent(_dppFuture, 'dpp'),
          if (!_isPW) _buildTabContent(_modulesFuture, 'modules'),
        ],
      ),
    );
  }

  Widget _buildLecturesTabContent() {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return DefaultTabController(
      length: 2,
      child: Column(
        children: [
          Container(
            color: isDark ? const Color(0xFF1E293B) : Colors.white,
            child: TabBar(
              indicatorColor: _primaryColor,
              labelColor: _primaryColor,
              unselectedLabelColor: isDark ? Colors.white60 : Colors.black54,
              labelStyle: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w600),
              unselectedLabelStyle: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w500),
              tabs: const [
                Tab(text: 'Lectures'),
                Tab(text: 'DPP Videos'),
              ],
            ),
          ),
          Expanded(
            child: TabBarView(
              children: [
                _buildTabContent(_videosFuture, 'lecture'),
                _buildTabContent(_dppVideoFuture, 'dpp_video'),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildDppTabContent() {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return DefaultTabController(
      length: 3,
      child: Column(
        children: [
          Container(
            color: isDark ? const Color(0xFF1E293B) : Colors.white,
            child: TabBar(
              indicatorColor: _primaryColor,
              labelColor: _primaryColor,
              unselectedLabelColor: isDark ? Colors.white60 : Colors.black54,
              labelStyle: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w600),
              unselectedLabelStyle: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w500),
              tabs: const [
                Tab(text: 'Quiz'),
                Tab(text: 'PDFs'),
                Tab(text: 'Modules'),
              ],
            ),
          ),
          Expanded(
            child: TabBarView(
              children: [
                _buildTabContent(_dppQuizFuture, 'dpp_quiz'),
                _buildTabContent(_dppPdfFuture, 'dpp_pdf'),
                _buildTabContent(_modulesFuture, 'modules'),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTabContent(Future<List<dynamic>> future, String type) {
    return FutureBuilder<List<dynamic>>(
      future: future,
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const Center(child: CircularProgressIndicator(color: _primaryColor));
        }
        
        final content = snapshot.data ?? [];
        final filtered = _searchQuery.isEmpty
            ? content
            : content.where((item) {
                final name = (item['topic'] ?? item['title'] ?? item['name'] ?? item['_resolvedName'] ?? '').toString().toLowerCase();
                return name.contains(_searchQuery);
              }).toList();

        return _buildContentList(filtered, type);
      },
    );
  }

  Widget _buildContentList(List<dynamic> items, String type) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final slate400 = isDark ? Colors.white38 : const Color(0xFF94A3B8);
    if (items.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              type == 'lecture' ? Icons.ondemand_video : type == 'notes' ? Icons.description_outlined : type == 'modules' ? Icons.book_outlined : Icons.quiz_outlined, 
              size: 64, 
              color: const Color(0xFFE2E8F0)
            ),
            const SizedBox(height: 16),
            Text(
              'No ${type == 'lecture' ? 'Lectures' : type == 'notes' ? 'Notes' : type == 'modules' ? 'Modules' : 'DPPs'} Found',
              style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.w600, color: const Color(0xFF64748B)),
            ),
            const SizedBox(height: 8),
            Text(
              'Content will be available soon.',
              style: GoogleFonts.lexend(fontSize: 14, color: const Color(0xFF94A3B8)),
            ),
          ],
        ),
      );
    }

    return ListView.builder(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      itemCount: items.length,
      itemBuilder: (context, index) {
        final item = items[index];
        final rawName = item['topic'] ?? item['title'] ?? item['name'] ?? item['_resolvedName'];
        final isPdf = type == 'notes' || type == 'dpp' || type == 'dpp_pdf' || type == 'modules';
        final isQuiz = type == 'dpp_quiz';
        String title;
        if (rawName != null && rawName.toString().isNotEmpty) {
          title = rawName.toString();
        } else {
          title = '${type == 'notes' ? 'Notes' : type.startsWith('dpp') ? 'DPP' : type == 'modules' ? 'Module' : 'Lecture'} ${index + 1}';
        }
        
        String duration = item['duration']?.toString() ?? '';
        String imageUrl = item['thumbnail']?.toString() ?? item['imageUrl']?.toString() ?? item['image']?.toString() ?? '';
        
        if (isQuiz && item['dppQuizDetails'] != null && item['dppQuizDetails']['test'] != null) {
          final details = item['dppQuizDetails']['test'];
          title = details['name'] ?? title;
          duration = details['maxDuration'] != null ? '${details['maxDuration']} mins' : duration;
        }
        
        if (item['videoDetails'] != null && item['videoDetails'] is Map) {
          if (duration.isEmpty) duration = item['videoDetails']['duration'] ?? '';
          if (imageUrl.isEmpty) imageUrl = item['videoDetails']['image'] ?? '';
        }
        
        if (item['data'] != null && item['data'] is Map) {
          if (imageUrl.isEmpty) imageUrl = item['data']['thumbnail']?.toString() ?? '';
          if (duration.isEmpty) duration = item['data']['duration']?.toString() ?? '';
        }

        if (duration.isNotEmpty && !duration.contains(':')) {
           try {
             final intSeconds = int.parse(duration);
             if (intSeconds > 0) {
               final m = intSeconds ~/ 60;
               final s = intSeconds % 60;
               duration = '${m.toString().padLeft(2, '0')}:${s.toString().padLeft(2, '0')}';
             }
           } catch (_) {}
        }

        String displayDate = '';
        if (item['date'] != null) {
          try {
            final dt = DateTime.parse(item['date']);
            displayDate = '${dt.day.toString().padLeft(2, '0')}/${dt.month.toString().padLeft(2, '0')}/${dt.year}';
          } catch (_) {}
        }
        
        final itemId = item['id']?.toString() ?? item['_id']?.toString() ?? '';
        final progressKey = 'progress_${widget.batchId}_$itemId';
        final isCompletedKey = 'completed_${widget.batchId}_$itemId';
        final progress = _prefsLoaded ? (_prefs.getDouble(progressKey) ?? 0.0) : 0.0;
        final isCompleted = _prefsLoaded ? (_prefs.getBool(isCompletedKey) ?? false) : false;

        return Container(
          margin: const EdgeInsets.only(bottom: 16),
          decoration: BoxDecoration(
            color: isDark ? const Color(0xFF1E293B) : Colors.white,
            borderRadius: BorderRadius.circular(16),
            boxShadow: [
              BoxShadow(color: Colors.black.withOpacity(0.03), blurRadius: 10, offset: const Offset(0, 4)),
              BoxShadow(color: Colors.black.withOpacity(0.01), blurRadius: 2, offset: const Offset(0, 1)),
            ],
          ),
          child: InkWell(
            borderRadius: BorderRadius.circular(16),
            onTap: () {
              Navigator.push(context, MaterialPageRoute(
                builder: (_) => ContentViewerScreen(
                  contentItem: {...item, 'type': type},
                  chapterTitle: widget.chapterTitle,
                  batchId: widget.batchId,
                  subjectId: widget.subjectId,
                  appId: widget.appId,
                ),
              ));
            },
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        width: (isPdf || isQuiz) ? 70 : 130,
                        height: (isPdf || isQuiz) ? 70 : 80,
                        decoration: BoxDecoration(
                          color: (isPdf || isQuiz) 
                              ? (type == 'notes' ? const Color(0xFF10B981).withOpacity(0.1) : type == 'modules' ? const Color(0xFF8B5CF6).withOpacity(0.1) : isQuiz ? const Color(0xFFEF4444).withOpacity(0.1) : const Color(0xFFF59E0B).withOpacity(0.1))
                              : const Color(0xFFF1F5F9),
                          borderRadius: BorderRadius.circular(12),
                          image: (!(isPdf || isQuiz) && imageUrl.isNotEmpty) 
                              ? DecorationImage(image: CachedNetworkImageProvider(imageUrl), fit: BoxFit.cover)
                              : null,
                        ),
                        child: Stack(
                          children: [
                            if (isPdf || isQuiz)
                              Center(
                                child: Icon(
                                  type == 'notes' ? Icons.description_rounded : type == 'modules' ? Icons.book_rounded : isQuiz ? Icons.quiz_rounded : Icons.assignment_rounded,
                                  color: type == 'notes' ? const Color(0xFF10B981) : type == 'modules' ? const Color(0xFF8B5CF6) : isQuiz ? const Color(0xFFEF4444) : const Color(0xFFF59E0B),
                                  size: 32,
                                ),
                              )
                            else if (imageUrl.isEmpty)
                              const Center(
                                child: Icon(Icons.play_circle_fill, color: Color(0xFFCBD5E1), size: 36),
                              ),
                            
                            if (!(isPdf || isQuiz) && imageUrl.isNotEmpty)
                              Container(
                                decoration: BoxDecoration(
                                  color: Colors.black.withOpacity(0.2),
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                child: const Center(
                                  child: Icon(Icons.play_circle_fill, color: Colors.white, size: 32),
                                ),
                              ),
                            
                            if (!(isPdf || isQuiz) && duration.isNotEmpty)
                              Positioned(
                                bottom: 6,
                                right: 6,
                                child: Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                  decoration: BoxDecoration(
                                    color: Colors.black.withOpacity(0.75),
                                    borderRadius: BorderRadius.circular(4),
                                  ),
                                  child: Text(
                                    duration,
                                    style: GoogleFonts.lexend(fontSize: 10, fontWeight: FontWeight.w600, color: Colors.white),
                                  ),
                                ),
                              ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    title,
                                    style: GoogleFonts.lexend(fontSize: 15, fontWeight: FontWeight.w700, color: isDark ? Colors.white : const Color(0xFF1E293B), height: 1.3),
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ),
                                if (isCompleted && type == 'lecture')
                                  const Icon(Icons.check_circle, color: Color(0xFF10B981), size: 18),
                              ],
                            ),
                            if (type == 'lecture' && progress > 0 && !isCompleted) ...[
                              const SizedBox(height: 6),
                              ClipRRect(
                                borderRadius: BorderRadius.circular(2),
                                child: LinearProgressIndicator(
                                  value: progress,
                                  minHeight: 3,
                                  backgroundColor: isDark ? Colors.white10 : const Color(0xFFF1F5F9),
                                  valueColor: const AlwaysStoppedAnimation(_primaryColor),
                                ),
                              ),
                            ],
                            const SizedBox(height: 8),
                            Wrap(
                              spacing: 8,
                              runSpacing: 6,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              children: [
                                if (displayDate.isNotEmpty)
                                  Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      const Icon(Icons.calendar_today_rounded, size: 12, color: Color(0xFF64748B)),
                                      const SizedBox(width: 4),
                                      Text(
                                        displayDate,
                                        style: GoogleFonts.lexend(fontSize: 12, fontWeight: FontWeight.w500, color: const Color(0xFF64748B)),
                                      ),
                                    ],
                                  ),
                                if (isQuiz && item['dppQuizDetails'] != null && item['dppQuizDetails']['test'] != null)
                                  Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      const Icon(Icons.format_list_numbered_rounded, size: 12, color: Color(0xFF64748B)),
                                      const SizedBox(width: 4),
                                      Text(
                                        '${item['dppQuizDetails']['test']['totalQuestions']} Qs',
                                        style: GoogleFonts.lexend(fontSize: 12, fontWeight: FontWeight.w500, color: const Color(0xFF64748B)),
                                      ),
                                    ],
                                  ),
                                if (isQuiz && duration.isNotEmpty)
                                  Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      const Icon(Icons.timer_outlined, size: 12, color: Color(0xFF64748B)),
                                      const SizedBox(width: 4),
                                      Text(
                                        duration,
                                        style: GoogleFonts.lexend(fontSize: 12, fontWeight: FontWeight.w500, color: const Color(0xFF64748B)),
                                      ),
                                    ],
                                  ),
                                if (item['isFree'] == true || item['is_free'] == true)
                                  Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                    decoration: BoxDecoration(
                                      gradient: const LinearGradient(colors: [Color(0xFF10B981), Color(0xFF059669)]),
                                      borderRadius: BorderRadius.circular(4),
                                    ),
                                    child: Text(
                                      'FREE',
                                      style: GoogleFonts.lexend(fontSize: 9, fontWeight: FontWeight.w800, color: Colors.white, letterSpacing: 0.5),
                                    ),
                                  ),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                  decoration: BoxDecoration(
                                    color: (isPdf || isQuiz) 
                                        ? (type == 'notes' ? const Color(0xFF10B981).withOpacity(0.1) : type == 'modules' ? const Color(0xFF8B5CF6).withOpacity(0.1) : isQuiz ? const Color(0xFFEF4444).withOpacity(0.1) : const Color(0xFFF59E0B).withOpacity(0.1))
                                        : const Color(0xFFE2E8F0).withOpacity(0.5),
                                    borderRadius: BorderRadius.circular(6),
                                  ),
                                  child: Text(
                                    isPdf ? (type == 'notes' ? 'PDF Note' : type == 'modules' ? 'Module' : 'DPP PDF') : isQuiz ? 'DPP Quiz' : 'Video',
                                    style: GoogleFonts.lexend(
                                      fontSize: 10,
                                      fontWeight: FontWeight.w600,
                                      color: (isPdf || isQuiz) 
                                          ? (type == 'notes' ? const Color(0xFF059669) : type == 'modules' ? const Color(0xFF7C3AED) : isQuiz ? const Color(0xFFEF4444) : const Color(0xFFD97706))
                                          : const Color(0xFF64748B),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  if (isQuiz && _prefsLoaded) ...[
                    const SizedBox(height: 12),
                    const Divider(height: 1),
                    const SizedBox(height: 12),
                    _buildQuizAttemptAction(item, title),
                  ],
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildQuizAttemptAction(dynamic item, String title) {
    String testId = '';
    String testName = title;
    int duration = 60;
    
    if (item['dppQuizDetails'] != null && item['dppQuizDetails']['test'] != null) {
      final details = item['dppQuizDetails']['test'];
      testId = details['_id']?.toString() ?? '';
      testName = details['name']?.toString() ?? title;
      duration = int.tryParse(details['maxDuration']?.toString() ?? '60') ?? 60;
    }
    
    if (testId.isEmpty) return const SizedBox.shrink();

    final bool isAttempted = _prefs.getBool('attempted_$testId') ?? false;
    final double score = _prefs.getDouble('score_$testId') ?? 0.0;
    final double maxScore = _prefs.getDouble('max_score_$testId') ?? 0.0;
    final String batchScheduleId = item['_id']?.toString() ?? '';

    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        if (isAttempted)
          Row(
            children: [
              const Icon(Icons.check_circle, color: Color(0xFF10B981), size: 16),
              const SizedBox(width: 4),
              Text(
                'Score: ${score.toStringAsFixed(1).replaceAll(RegExp(r'\.0$'), '')} / ${maxScore.toStringAsFixed(1).replaceAll(RegExp(r'\.0$'), '')}',
                style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w600, color: const Color(0xFF10B981)),
              ),
            ],
          )
        else
          Row(
            children: [
              const Icon(Icons.info_outline, color: Color(0xFF64748B), size: 16),
              const SizedBox(width: 4),
              Text(
                'Not Attempted',
                style: GoogleFonts.lexend(fontSize: 13, color: const Color(0xFF64748B)),
              ),
            ],
          ),
        
        ElevatedButton(
          onPressed: () async {
            await Navigator.push(
              context,
              MaterialPageRoute(
                builder: (context) => TestExecutionScreen(
                  testId: testId,
                  testName: testName,
                  batchId: widget.batchId,
                  appId: widget.appId,
                  maxDuration: duration,
                  source: 'dpp',
                  batchScheduleId: batchScheduleId,
                  subjectId: widget.subjectId,
                ),
              ),
            );
            // Refresh to update score if changed
            setState(() {});
          },
          style: ElevatedButton.styleFrom(
            backgroundColor: isAttempted
                ? (Theme.of(context).brightness == Brightness.dark ? const Color(0xFF1E293B) : Colors.white)
                : const Color(0xFF000AC3),
            foregroundColor: isAttempted ? const Color(0xFF000AC3) : Colors.white,
            side: isAttempted ? const BorderSide(color: Color(0xFF000AC3)) : BorderSide.none,
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 8),
            minimumSize: Size.zero,
            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
            elevation: isAttempted ? 0 : 1,
          ),
          child: Text(
            isAttempted ? 'Reattempt' : 'Attempt',
            style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w600),
          ),
        ),
      ],
    );
  }
}
