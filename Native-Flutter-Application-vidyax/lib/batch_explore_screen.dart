import "package:cached_network_image/cached_network_image.dart";
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'api_service.dart';
import 'content_viewer_screen.dart';
import 'subject_detail_screen.dart';
import 'widgets/tests_list_tab.dart' as import_tests;

const Color _primaryColor = Color(0xFF000AC3);

class BatchExploreScreen extends StatefulWidget {
  final String batchId;
  final String batchTitle;
  final String? appId;

  const BatchExploreScreen({
    super.key,
    required this.batchId,
    required this.batchTitle,
    this.appId,
  });

  @override
  State<BatchExploreScreen> createState() => _BatchExploreScreenState();
}

class _BatchExploreScreenState extends State<BatchExploreScreen> {
  late Future<List<dynamic>> _subjectsFuture;
  late Future<List<dynamic>> _liveClassesFuture;
  bool _isCollapsed = false;
  late ScrollController _scrollController;
  int _selectedTabIndex = 0;

  bool get _hasTabs => widget.appId == '2bc0852a-9439-476d-80ef-6c1889e1f913' || widget.appId == '50673b36-e9ed-405c-aee0-0bcf6b2970af';
  bool get _isPW => widget.appId == '2bc0852a-9439-476d-80ef-6c1889e1f913';

  @override
  void initState() {
    super.initState();
    _scrollController = ScrollController()..addListener(() {
      bool isNowCollapsed = _scrollController.offset > 60; // 120 - 56 = 64
      if (isNowCollapsed != _isCollapsed) {
        setState(() => _isCollapsed = isNowCollapsed);
      }
    });
    _subjectsFuture = ApiService.getBatchSubjects(widget.batchId, appId: widget.appId);
    _liveClassesFuture = _fetchLiveClasses();
  }

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  Future<List<dynamic>> _fetchLiveClasses() async {
    if (widget.appId == null) return [];
    try {
      final data = await ApiService.proxyFetch(widget.appId!, 'liveClasses', {'batch_id': widget.batchId});
      if (data is List) return data;
    } catch (_) {}
    return [];
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: CustomScrollView(
        controller: _scrollController,
        slivers: [
          // ===== APP BAR with VidyaX branding =====
          SliverAppBar(
            expandedHeight: 120,
            pinned: true,
            backgroundColor: _primaryColor,
            leading: IconButton(
              icon: Container(
                padding: const EdgeInsets.all(6),
                decoration: BoxDecoration(color: Colors.black.withValues(alpha: 0.3), shape: BoxShape.circle),
                child: const Icon(Icons.arrow_back, color: Colors.white, size: 20),
              ),
              onPressed: () => Navigator.pop(context),
            ),
            title: AnimatedCrossFade(
              firstChild: Text(widget.batchTitle, style: GoogleFonts.lexend(fontSize: 16, fontWeight: FontWeight.w700, color: Colors.white), maxLines: 1, overflow: TextOverflow.ellipsis),
              secondChild: RichText(
                text: TextSpan(
                  children: [
                    TextSpan(text: 'Vidya', style: GoogleFonts.lexend(fontSize: 20, fontWeight: FontWeight.w800, color: Colors.white)),
                    TextSpan(text: 'X', style: GoogleFonts.lexend(fontSize: 20, fontWeight: FontWeight.w900, color: const Color(0xFF0F172A))),
                  ],
                ),
              ),
              crossFadeState: _isCollapsed ? CrossFadeState.showSecond : CrossFadeState.showFirst,
              duration: const Duration(milliseconds: 250),
            ),
            flexibleSpace: FlexibleSpaceBar(
              background: Container(
                decoration: const BoxDecoration(
                  gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFF4F46E5), _primaryColor]),
                ),
                child: SafeArea(
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(56, 12, 16, 16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisAlignment: MainAxisAlignment.end,
                      children: [
                        Text(widget.batchTitle, style: GoogleFonts.lexend(fontSize: 17, fontWeight: FontWeight.w800, color: Colors.white), maxLines: 1, overflow: TextOverflow.ellipsis),
                        const SizedBox(height: 4),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                          decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.2), borderRadius: BorderRadius.circular(8)),
                          child: Text('📚 Explore Content', style: GoogleFonts.lexend(fontSize: 11, fontWeight: FontWeight.w600, color: Colors.white70)),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),

          // ===== LIVE CLASSES SECTION =====
          SliverToBoxAdapter(
            child: FutureBuilder<List<dynamic>>(
              future: _liveClassesFuture,
              builder: (context, snapshot) {
                if (snapshot.connectionState == ConnectionState.waiting) {
                  return _buildLiveClassesSkeleton();
                }
                final liveClasses = snapshot.data ?? [];
                if (liveClasses.isEmpty) return const SizedBox.shrink();
                return _buildLiveClassesSection(liveClasses);
              },
            ),
          ),

          // ===== SUBJECTS / TESTS TABS HEADER =====
          if (_hasTabs)
            SliverPersistentHeader(
              pinned: true,
              delegate: _BatchTabHeaderDelegate(
                selectedIndex: _selectedTabIndex,
                onTabSelected: (index) {
                  setState(() => _selectedTabIndex = index);
                },
              ),
            )
          else
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 20, 16, 12),
                child: Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(6),
                      decoration: BoxDecoration(
                        gradient: const LinearGradient(colors: [Color(0xFF4F46E5), Color(0xFF000AC3)]),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: const Icon(Icons.menu_book, color: Colors.white, size: 18),
                    ),
                    const SizedBox(width: 10),
                    Text('Subjects', style: GoogleFonts.lexend(fontSize: 17, fontWeight: FontWeight.w800, color: const Color(0xFF0F172A))),
                  ],
                ),
              ),
            ),

          if (!_hasTabs || _selectedTabIndex == 0)
            SliverToBoxAdapter(
              child: FutureBuilder<List<dynamic>>(
                future: _subjectsFuture,
                builder: (context, snapshot) {
                  if (snapshot.connectionState == ConnectionState.waiting) {
                    return _buildSubjectsSkeleton();
                  } else if (snapshot.hasError) {
                    return Padding(
                      padding: const EdgeInsets.all(32),
                      child: Center(child: Text('Failed to load subjects', style: GoogleFonts.lexend(color: const Color(0xFF94A3B8)))),
                    );
                  } else if (!snapshot.hasData || snapshot.data!.isEmpty) {
                    return _buildEmptyContent();
                  }
                  
                  var subjects = snapshot.data!;
                  if (widget.appId == '50673b36-e9ed-405c-aee0-0bcf6b2970af') {
                     subjects = subjects.where((s) {
                       final title = (s is Map ? (s['title'] ?? s['subject'] ?? s['name']) : '').toString().toLowerCase();
                       return title != 'test';
                     }).toList();
                  }
                  return _buildSubjectsGrid(subjects);
                },
              ),
            )
          else
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.only(top: 16.0),
                child: _isPW 
                    ? import_tests.TestsListTab(batchId: widget.batchId, appId: widget.appId)
                    : FutureBuilder<List<dynamic>>(
                        future: _subjectsFuture,
                        builder: (context, snapshot) {
                          if (!snapshot.hasData) return const SizedBox.shrink();
                          final testSubjects = snapshot.data!.where((s) {
                             final title = (s is Map ? (s['title'] ?? s['subject'] ?? s['name']) : '').toString().toLowerCase();
                             return title == 'test';
                          }).toList();
                          if (testSubjects.isEmpty) {
                            return Padding(
                              padding: const EdgeInsets.all(32),
                              child: Center(child: Text('No tests available', style: GoogleFonts.lexend(color: const Color(0xFF94A3B8)))),
                            );
                          }
                          return _buildSubjectsGrid(testSubjects);
                        }
                      ),
              ),
            ),

          const SliverToBoxAdapter(child: SizedBox(height: 40)),
        ],
      ),
    );
  }

  // ============ SUBJECTS GRID ============
  Widget _buildSubjectsGrid(List<dynamic> subjects) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Column(
        children: subjects.map<Widget>((subject) {
          if (subject is! Map) return const SizedBox.shrink();
          final title = subject['title'] ?? subject['subject'] ?? subject['name'] ?? 'Subject';
          final icon = subject['icon']?.toString() ?? '';
          final lectureCount = subject['lectureCount'] ?? subject['lecture_count'] ?? 0;
          final subjectId = subject['id'] ?? subject['_id'] ?? subject['subjectId'] ?? '';
          final subjectSlug = subject['slug']?.toString() ?? subject['subjectSlug']?.toString() ?? '';

          return GestureDetector(
            onTap: () {
              if (subjectId.isNotEmpty || subjectSlug.isNotEmpty) {
                Navigator.push(context, MaterialPageRoute(
                  builder: (context) => SubjectDetailScreen(
                    subjectId: subjectId,
                    subjectSlug: subjectSlug,
                    subjectTitle: title.toString(),
                    batchId: widget.batchId,
                    appId: widget.appId,
                  ),
                ));
              }
            },
            child: Container(
              margin: const EdgeInsets.only(bottom: 10),
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
              decoration: BoxDecoration(
                color: isDark ? const Color(0xFF1E293B) : Colors.white,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: isDark ? Colors.white10 : const Color(0xFFF1F5F9)),
                boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.03), blurRadius: 8, offset: const Offset(0, 2))],
              ),
              child: Row(
                children: [
                  // Subject Icon
                  Container(
                    width: 48, height: 48,
                    decoration: BoxDecoration(
                      color: _primaryColor.withOpacity(0.06),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: icon.isNotEmpty
                        ? ClipRRect(
                            borderRadius: BorderRadius.circular(12),
                            child: CachedNetworkImage(imageUrl: icon, width: 48, height: 48, fit: BoxFit.cover,
                                  errorWidget: (context, url, error) => _buildSubjectPlaceholder(title)),
                          )
                        : _buildSubjectPlaceholder(title),
                  ),
                  const SizedBox(width: 14),
                  // Title + Lecture count
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          title.toString(),
                          style: GoogleFonts.lexend(fontSize: 14, fontWeight: FontWeight.w700, color: isDark ? Colors.white : const Color(0xFF1E293B)),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                        const SizedBox(height: 3),
                        Row(
                          children: [
                            Icon(Icons.play_circle_outline, size: 14, color: _primaryColor.withOpacity(0.6)),
                            const SizedBox(width: 4),
                            Text(
                              '$lectureCount Lectures',
                              style: GoogleFonts.lexend(fontSize: 12, fontWeight: FontWeight.w500, color: const Color(0xFF94A3B8)),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  // Arrow
                  Container(
                    width: 32, height: 32,
                    decoration: BoxDecoration(color: isDark ? Colors.white10 : const Color(0xFFF1F5F9), borderRadius: BorderRadius.circular(8)),
                    child: const Center(child: Icon(Icons.arrow_forward_ios, size: 14, color: Color(0xFF94A3B8))),
                  ),
                ],
              ),
            ),
          );
        }).toList(),
      ),
    );
  }

  Widget _buildSubjectPlaceholder(String title) {
    return Center(
      child: Text(
        title.toString().isNotEmpty ? title.toString()[0].toUpperCase() : '?',
        style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.w800, color: _primaryColor),
      ),
    );
  }

  // ============ LIVE CLASSES SECTION ============
  Widget _buildLiveClassesSection(List<dynamic> rawClasses) {
    final liveClasses = rawClasses.where((c) {
      if (c is! Map) return false;
      final topic = (c['topic'] ?? '').toString();
      if (topic.contains('Only PDF') && c['isVideoLecture'] != true) return false;
      return true;
    }).toList();

    liveClasses.sort((a, b) {
      final aTime = DateTime.tryParse(a['startTime']?.toString() ?? '') ?? DateTime(2000);
      final bTime = DateTime.tryParse(b['startTime']?.toString() ?? '') ?? DateTime(2000);
      return bTime.compareTo(aTime);
    });

    if (liveClasses.isEmpty) return const SizedBox.shrink();

    final videoClasses = liveClasses.where((c) => c['isVideoLecture'] == true).toList();
    final otherClasses = liveClasses.where((c) => c['isVideoLecture'] != true).toList();

    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (videoClasses.isNotEmpty) ...[
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 20, 16, 12),
            child: Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(6),
                  decoration: BoxDecoration(
                    gradient: const LinearGradient(colors: [Color(0xFFEF4444), Color(0xFFDC2626)]),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: const Icon(Icons.live_tv, color: Colors.white, size: 18),
                ),
                const SizedBox(width: 10),
                Expanded(child: Text("Today's Classes", style: GoogleFonts.lexend(fontSize: 17, fontWeight: FontWeight.w800, color: isDark ? Colors.white : const Color(0xFF0F172A)))),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(color: const Color(0xFFEF4444).withOpacity(0.1), borderRadius: BorderRadius.circular(8)),
                  child: Text('${videoClasses.length}', style: GoogleFonts.lexend(fontSize: 11, fontWeight: FontWeight.w700, color: const Color(0xFFEF4444))),
                ),
              ],
            ),
          ),
          SizedBox(
            height: 228,
            child: ListView.builder(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              itemCount: videoClasses.length,
              itemBuilder: (context, index) => _buildVideoClassCard(videoClasses[index] as Map<String, dynamic>),
            ),
          ),
        ],
        if (otherClasses.isNotEmpty) ...[
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 10),
            child: Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(6),
                  decoration: BoxDecoration(
                    gradient: const LinearGradient(colors: [Color(0xFFF59E0B), Color(0xFFEAB308)]),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: const Icon(Icons.sticky_note_2, color: Colors.white, size: 18),
                ),
                const SizedBox(width: 10),
                Text('Notices & Resources', style: GoogleFonts.lexend(fontSize: 15, fontWeight: FontWeight.w700, color: const Color(0xFF0F172A))),
              ],
            ),
          ),
          ...otherClasses.take(5).map((c) => _buildNoticeItem(c as Map<String, dynamic>)),
        ],
      ],
    );
  }

  Widget _buildVideoClassCard(Map<String, dynamic> liveClass) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final topic = liveClass['topic']?.toString() ?? 'Live Class';
    final videoDetails = liveClass['videoDetails'] as Map<String, dynamic>?;
    final thumbnail = videoDetails?['image']?.toString() ?? '';
    final duration = videoDetails?['duration']?.toString() ?? '';
    final subjectData = liveClass['subjectId'];
    final subjectName = subjectData is Map ? (subjectData['name']?.toString() ?? '') : '';
    final status = liveClass['status']?.toString() ?? '';
    final tag = liveClass['tag']?.toString() ?? '';
    final startTime = DateTime.tryParse(liveClass['startTime']?.toString() ?? '');
    final homeworkCount = (liveClass['homeworkIds'] as List?)?.length ?? 0;
    final exerciseCount = (liveClass['exerciseIds'] as List?)?.length ?? 0;
    final isCompleted = status == 'COMPLETED';
    final isLive = tag.toLowerCase() == 'live' || status.toLowerCase() == 'live';

    String timeText = '';
    if (startTime != null) {
      final lt = startTime.toLocal();
      final h = lt.hour == 0 ? 12 : (lt.hour > 12 ? lt.hour - 12 : lt.hour);
      final amPm = lt.hour >= 12 ? 'PM' : 'AM';
      timeText = '$h:${lt.minute.toString().padLeft(2, '0')} $amPm';
    }

    return GestureDetector(
      onTap: () {
        if (isCompleted && videoDetails != null) {
          // Use videoDetails._id (video content ID) first, then schedule _id as fallback
          // The video resolution API needs the video content ID, not the schedule/lecture ID
          final videoChildId = videoDetails['_id']?.toString() ?? liveClass['_id']?.toString() ?? liveClass['id']?.toString() ?? '';
          final subjectIdValue = subjectData is Map ? (subjectData['_id']?.toString() ?? subjectData['id']?.toString() ?? '') : '';
          debugPrint('[LiveClass] Opening video: childId=$videoChildId, scheduleId=${liveClass['_id']}, subjectId=$subjectIdValue');
          Navigator.push(context, MaterialPageRoute(
            builder: (context) => ContentViewerScreen(
              contentItem: {
                'title': topic,
                '_id': videoChildId,
                'url': videoDetails['videoUrl'] ?? '',
                'type': 'lecture',
                'videoDetails': videoDetails,
              },
              chapterTitle: subjectName,
              batchId: widget.batchId,
              subjectId: subjectIdValue,
              appId: widget.appId,
            ),
          ));
        }
      },
      child: Container(
        width: 280,
        margin: const EdgeInsets.only(right: 14),
        decoration: BoxDecoration(
          color: isDark ? const Color(0xFF1E293B) : Colors.white,
          borderRadius: BorderRadius.circular(16),
          boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.06), blurRadius: 14, offset: const Offset(0, 4))],
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Thumbnail
              Stack(
                children: [
                  thumbnail.isNotEmpty
                      ? CachedNetworkImage(imageUrl: thumbnail, height: 115, width: 280, fit: BoxFit.cover,   errorWidget: (context, url, error) => _buildLivePlaceholder())
                      : _buildLivePlaceholder(),
                  Positioned(bottom: 0, left: 0, right: 0, child: Container(height: 36, decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Colors.transparent, Colors.black.withValues(alpha: 0.5)])))),
                  // Status badge
                  Positioned(
                    top: 8, left: 8,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(
                        color: isLive ? const Color(0xFFEF4444) : isCompleted ? const Color(0xFF059669) : const Color(0xFF64748B),
                        borderRadius: BorderRadius.circular(6),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          if (isLive) ...[Container(width: 5, height: 5, decoration: const BoxDecoration(color: Colors.white, shape: BoxShape.circle)), const SizedBox(width: 4)],
                          Text(isLive ? 'LIVE' : isCompleted ? 'Recorded' : tag, style: GoogleFonts.lexend(fontSize: 9, fontWeight: FontWeight.w800, color: Colors.white)),
                        ],
                      ),
                    ),
                  ),
                  if (duration.isNotEmpty)
                    Positioned(
                      bottom: 8, right: 8,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                        decoration: BoxDecoration(color: Colors.black.withValues(alpha: 0.7), borderRadius: BorderRadius.circular(4)),
                        child: Text(duration, style: GoogleFonts.lexend(fontSize: 10, fontWeight: FontWeight.w600, color: Colors.white)),
                      ),
                    ),
                  if (isCompleted)
                    Positioned.fill(child: Center(
                      child: Container(width: 38, height: 38, decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.9), shape: BoxShape.circle, boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.15), blurRadius: 6)]),
                        child: const Icon(Icons.play_arrow, color: Color(0xFFEF4444), size: 22)),
                    )),
                ],
              ),
              // Info
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(12, 8, 12, 8),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Flexible(child: Text(topic, style: GoogleFonts.lexend(fontSize: 12, fontWeight: FontWeight.w700, color: isDark ? Colors.white : const Color(0xFF1E293B)), maxLines: 2, overflow: TextOverflow.ellipsis)),
                      const SizedBox(height: 4),
                      Row(
                        children: [
                          if (subjectName.isNotEmpty) ...[
                            Icon(Icons.book_outlined, size: 11, color: _primaryColor.withOpacity(0.5)),
                            const SizedBox(width: 3),
                            Flexible(child: Text(subjectName, style: GoogleFonts.lexend(fontSize: 10, color: const Color(0xFF94A3B8)), maxLines: 1, overflow: TextOverflow.ellipsis)),
                          ],
                          const Spacer(),
                          if (timeText.isNotEmpty) ...[
                            const Icon(Icons.schedule, size: 11, color: Color(0xFF94A3B8)),
                            const SizedBox(width: 2),
                            Text(timeText, style: GoogleFonts.lexend(fontSize: 10, fontWeight: FontWeight.w600, color: const Color(0xFF64748B))),
                          ],
                        ],
                      ),
                      const SizedBox(height: 4),
                      Row(
                        children: [
                          if (homeworkCount > 0) _buildMiniChip(Icons.description_outlined, '$homeworkCount Notes', const Color(0xFF10B981)),
                          if (exerciseCount > 0) ...[const SizedBox(width: 6), _buildMiniChip(Icons.quiz_outlined, 'DPP', const Color(0xFFF59E0B))],
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildMiniChip(IconData icon, String label, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 2),
      decoration: BoxDecoration(color: color.withOpacity(0.1), borderRadius: BorderRadius.circular(4)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 10, color: color),
          const SizedBox(width: 2),
          Text(label, style: GoogleFonts.lexend(fontSize: 9, fontWeight: FontWeight.w600, color: color)),
        ],
      ),
    );
  }

  Widget _buildNoticeItem(Map<String, dynamic> item) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final topic = item['topic']?.toString() ?? 'Notice';
    final subjectData = item['subjectId'];
    final subjectName = subjectData is Map ? (subjectData['name']?.toString() ?? '') : '';
    final homeworks = item['homeworkIds'] as List? ?? [];

    return Container(
      margin: const EdgeInsets.fromLTRB(16, 0, 16, 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: isDark ? const Color(0xFF1E293B) : Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: isDark ? Colors.white10 : const Color(0xFFF1F5F9))
      ),
      child: Row(
        children: [
          Container(
            width: 36, height: 36,
            decoration: BoxDecoration(color: const Color(0xFFF59E0B).withOpacity(0.1), borderRadius: BorderRadius.circular(8)),
            child: Icon(homeworks.isNotEmpty ? Icons.picture_as_pdf : Icons.info_outline, size: 16, color: const Color(0xFFF59E0B)),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(topic, style: GoogleFonts.lexend(fontSize: 12, fontWeight: FontWeight.w600, color: isDark ? Colors.white : const Color(0xFF1E293B)), maxLines: 2, overflow: TextOverflow.ellipsis),
                if (subjectName.isNotEmpty)
                  Text(subjectName, style: GoogleFonts.lexend(fontSize: 10, color: const Color(0xFF94A3B8))),
              ],
            ),
          ),
          if (homeworks.isNotEmpty)
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(color: const Color(0xFF10B981).withOpacity(0.1), borderRadius: BorderRadius.circular(6)),
              child: Text('PDF', style: GoogleFonts.lexend(fontSize: 10, fontWeight: FontWeight.w700, color: const Color(0xFF10B981))),
            ),
        ],
      ),
    );
  }

  Widget _buildLivePlaceholder() {
    return Container(
      height: 115, width: 280,
      decoration: const BoxDecoration(gradient: LinearGradient(colors: [Color(0xFF4F46E5), Color(0xFF000AC3)])),
      child: Center(child: Icon(Icons.live_tv, size: 36, color: Colors.white.withValues(alpha: 0.3))),
    );
  }

  // ============ SKELETON LOADERS ============
  Widget _buildLiveClassesSkeleton() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 20, 16, 12),
          child: Row(
            children: [
              Container(width: 30, height: 30, decoration: BoxDecoration(color: const Color(0xFFF1F5F9), borderRadius: BorderRadius.circular(8))),
              const SizedBox(width: 10),
              Container(width: 150, height: 18, decoration: BoxDecoration(color: const Color(0xFFF1F5F9), borderRadius: BorderRadius.circular(4))),
            ],
          ),
        ),
        SizedBox(
          height: 228,
          child: ListView.builder(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            itemCount: 3,
            itemBuilder: (context, index) {
              return Container(
                width: 280,
                margin: const EdgeInsets.only(right: 14),
                decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16)),
                child: Column(
                  children: [
                    Container(height: 115, decoration: const BoxDecoration(color: Color(0xFFF1F5F9), borderRadius: BorderRadius.vertical(top: Radius.circular(16)))),
                    Padding(
                      padding: const EdgeInsets.all(12),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Container(width: 200, height: 13, decoration: BoxDecoration(color: const Color(0xFFF1F5F9), borderRadius: BorderRadius.circular(4))),
                          const SizedBox(height: 8),
                          Container(width: 120, height: 10, decoration: BoxDecoration(color: const Color(0xFFF1F5F9), borderRadius: BorderRadius.circular(4))),
                        ],
                      ),
                    ),
                  ],
                ),
              );
            },
          ),
        ),
      ],
    );
  }

  Widget _buildSubjectsSkeleton() {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Column(
        children: List.generate(5, (i) => Container(
          margin: const EdgeInsets.only(bottom: 10),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(14)),
          child: Row(
            children: [
              Container(width: 48, height: 48, decoration: BoxDecoration(color: const Color(0xFFF1F5F9), borderRadius: BorderRadius.circular(12))),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(width: 140 - (i * 10), height: 14, decoration: BoxDecoration(color: const Color(0xFFF1F5F9), borderRadius: BorderRadius.circular(4))),
                    const SizedBox(height: 8),
                    Container(width: 90, height: 10, decoration: BoxDecoration(color: const Color(0xFFF1F5F9), borderRadius: BorderRadius.circular(4))),
                  ],
                ),
              ),
              Container(width: 32, height: 32, decoration: BoxDecoration(color: const Color(0xFFF1F5F9), borderRadius: BorderRadius.circular(8))),
            ],
          ),
        )),
      ),
    );
  }

  Widget _buildEmptyContent() {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 40),
      child: Center(
        child: Column(children: [
          const Icon(Icons.school_outlined, size: 56, color: Color(0xFFE2E8F0)),
          const SizedBox(height: 12),
          Text('Content coming soon!', style: GoogleFonts.lexend(fontSize: 15, fontWeight: FontWeight.w600, color: const Color(0xFF94A3B8))),
          const SizedBox(height: 4),
          Text('Subjects and lectures will appear here.', style: GoogleFonts.lexend(fontSize: 12, color: const Color(0xFFCBD5E1))),
        ]),
      ),
    );
  }
}

class _BatchTabHeaderDelegate extends SliverPersistentHeaderDelegate {
  final int selectedIndex;
  final ValueChanged<int> onTabSelected;

  _BatchTabHeaderDelegate({required this.selectedIndex, required this.onTabSelected});

  @override
  Widget build(BuildContext context, double shrinkOffset, bool overlapsContent) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
      child: Container(
        decoration: BoxDecoration(
          color: isDark ? const Color(0xFF1E293B) : Colors.white,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: isDark ? Colors.white10 : Colors.grey.shade200),
          boxShadow: [
            BoxShadow(color: Colors.black.withValues(alpha: 0.02), blurRadius: 4, offset: const Offset(0, 2))
          ],
        ),
        child: Row(
          children: [
            Expanded(
              child: GestureDetector(
                onTap: () => onTabSelected(0),
                child: Container(
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  decoration: BoxDecoration(
                    color: selectedIndex == 0 ? const Color(0xFF000AC3).withValues(alpha: 0.1) : Colors.transparent,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Center(
                    child: Text(
                      'Subjects',
                      style: GoogleFonts.lexend(
                        fontWeight: selectedIndex == 0 ? FontWeight.w700 : FontWeight.w500,
                        color: selectedIndex == 0 ? const Color(0xFF000AC3) : Colors.grey.shade600,
                      ),
                    ),
                  ),
                ),
              ),
            ),
            Expanded(
              child: GestureDetector(
                onTap: () => onTabSelected(1),
                child: Container(
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  decoration: BoxDecoration(
                    color: selectedIndex == 1 ? const Color(0xFF000AC3).withValues(alpha: 0.1) : Colors.transparent,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Center(
                    child: Text(
                      'Tests',
                      style: GoogleFonts.lexend(
                        fontWeight: selectedIndex == 1 ? FontWeight.w700 : FontWeight.w500,
                        color: selectedIndex == 1 ? const Color(0xFF000AC3) : Colors.grey.shade600,
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  double get maxExtent => 74.0;

  @override
  double get minExtent => 74.0;

  @override
  bool shouldRebuild(covariant _BatchTabHeaderDelegate oldDelegate) {
    return oldDelegate.selectedIndex != selectedIndex;
  }
}

