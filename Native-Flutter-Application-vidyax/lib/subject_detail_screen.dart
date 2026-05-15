import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'api_service.dart';
import 'chapter_detail_screen.dart';

const Color _primaryColor = Color(0xFF000AC3);

class SubjectDetailScreen extends StatefulWidget {
  final String subjectId;
  final String subjectSlug;
  final String subjectTitle;
  final String batchId;
  final String? appId;

  const SubjectDetailScreen({
    super.key,
    required this.subjectId,
    this.subjectSlug = '',
    required this.subjectTitle,
    required this.batchId,
    this.appId,
  });

  @override
  State<SubjectDetailScreen> createState() => _SubjectDetailScreenState();
}

class _SubjectDetailScreenState extends State<SubjectDetailScreen> {
  final List<dynamic> _chapters = [];
  final TextEditingController _searchController = TextEditingController();
  String _searchQuery = '';
  bool _isLoading = true;
  bool _isLoadingMore = false;
  bool _hasMore = true;
  int _currentPage = 1;
  final ScrollController _scrollController = ScrollController();

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(_onScroll);
    _fetchChapters();
  }

  @override
  void dispose() {
    _scrollController.dispose();
    _searchController.dispose();
    super.dispose();
  }

  void _onScroll() {
    if (_scrollController.position.pixels >= _scrollController.position.maxScrollExtent - 200 && 
        !_isLoadingMore && 
        _hasMore) {
      _loadMoreChapters();
    }
  }

  Future<void> _fetchChapters() async {
    setState(() {
      _isLoading = true;
      _currentPage = 1;
      _chapters.clear();
      _hasMore = true;
    });

    final newChapters = await _fetchChaptersForPage(_currentPage);
    
    setState(() {
      _chapters.addAll(newChapters);
      _isLoading = false;
      // Next Toppers API returns all chapters at once and ignores page param.
      // Disable infinite scrolling to prevent duplicate fetching and infinite spinners.
      _hasMore = false;
    });
  }

  Future<void> _loadMoreChapters() async {
    setState(() {
      _isLoadingMore = true;
      _currentPage++;
    });

    final newChapters = await _fetchChaptersForPage(_currentPage);

    setState(() {
      _isLoadingMore = false;
      if (newChapters.isEmpty) {
        _hasMore = false;
      } else {
        _chapters.addAll(newChapters);
      }
    });
  }

  Future<List<dynamic>> _fetchChaptersForPage(int page) async {
    if (widget.appId == null) return [];

    // Try 'chapters' proxy route first
    try {
      final data = await ApiService.proxyFetch(
        widget.appId!, 
        'chapters', 
        {
          'batch_id': widget.batchId,
          'batchId': widget.batchId,
          'subject_id': widget.subjectId, 
          'subjectId': widget.subjectId,
          'subjectSlug': widget.subjectSlug,
          'page': page.toString(),
        }
      );
      
      if (data is List) return data;
      if (data is Map) {
        final topics = data['topics'] ?? data['chapters'] ?? data['data'] ?? [];
        if (topics is List) return topics;
      }
    } catch (_) {}

    // Fallback: try 'datacontent' or 'batchDetail' to get chapters for this subject
    try {
      final data = await ApiService.proxyFetch(
        widget.appId!,
        'datacontent',
        {
          'batchId': widget.batchId,
          'batch_id': widget.batchId,
          'subjectSlug': widget.subjectSlug,
          'subject_id': widget.subjectId,
          'subjectId': widget.subjectId,
          'page': page.toString(),
        }
      );
      if (data is List) return data;
      if (data is Map) {
        final topics = data['topics'] ?? data['chapters'] ?? data['data'] ?? [];
        if (topics is List) return topics;
      }
    } catch (_) {}

    return [];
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
              hintText: 'Search chapters...',
              hintStyle: GoogleFonts.lexend(color: Colors.white60, fontSize: 13),
              prefixIcon: const Icon(Icons.search_rounded, color: Colors.white70, size: 18),
              border: InputBorder.none,
              contentPadding: const EdgeInsets.symmetric(vertical: 10),
            ),
          ),
        ),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(60),
          child: Container(
            width: double.infinity,
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Chapters',
                  style: GoogleFonts.lexend(fontSize: 22, fontWeight: FontWeight.w800, color: Colors.white),
                ),
                Text(
                  'Select a chapter to access lectures & notes',
                  style: GoogleFonts.lexend(fontSize: 12, color: Colors.white.withOpacity(0.8)),
                ),
              ],
            ),
          ),
        ),
      ),
      body: _buildBody(),
    );
  }

  Widget _buildBody() {
    if (_isLoading && _chapters.isEmpty) {
      return const Center(child: CircularProgressIndicator(color: _primaryColor));
    }
    
    if (_chapters.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.menu_book, size: 64, color: Color(0xFFCBD5E1)),
            const SizedBox(height: 16),
            Text(
              'No chapters found',
              style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.w600, color: const Color(0xFF64748B)),
            ),
            const SizedBox(height: 8),
            Text(
              'Content is being updated...',
              style: GoogleFonts.lexend(fontSize: 14, color: const Color(0xFF94A3B8)),
            ),
          ],
        ),
      );
    }

    final isDark = Theme.of(context).brightness == Brightness.dark;
    final filtered = _searchQuery.isEmpty
        ? _chapters
        : _chapters.where((c) {
            final title = (c['name'] ?? c['chapter'] ?? c['topic'] ?? '').toString().toLowerCase();
            return title.contains(_searchQuery);
          }).toList();

    if (filtered.isEmpty && _searchQuery.isNotEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.search_off, size: 64, color: Color(0xFFCBD5E1)),
            const SizedBox(height: 16),
            Text('No chapters match "$_searchQuery"',
              style: GoogleFonts.lexend(fontSize: 16, color: const Color(0xFF64748B))),
          ],
        ),
      );
    }

    return ListView.builder(
      controller: _scrollController,
      padding: const EdgeInsets.all(16),
      itemCount: filtered.length + (_hasMore ? 1 : 0),
      itemBuilder: (context, index) {
        if (index == filtered.length) {
          return const Padding(
            padding: EdgeInsets.symmetric(vertical: 24),
            child: Center(child: CircularProgressIndicator(color: _primaryColor)),
          );
        }

        final chapter = filtered[index];
        if (chapter is! Map) return const SizedBox.shrink();
        
        final chapterId = chapter['_id'] ?? chapter['id'] ?? chapter['chapterId'] ?? '';
        final topicSlug = chapter['slug']?.toString() ?? chapter['topicSlug']?.toString() ?? chapter['chapterSlug']?.toString() ?? '';
        final title = chapter['name'] ?? chapter['chapter'] ?? chapter['topic'] ?? 'Chapter ${index + 1}';
        
        return Container(
          margin: const EdgeInsets.only(bottom: 12),
          decoration: BoxDecoration(
            color: isDark ? const Color(0xFF1E293B) : Colors.white,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: isDark ? Colors.white10 : const Color(0xFFF1F5F9)),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withOpacity(0.03),
                blurRadius: 8,
                offset: const Offset(0, 2),
              ),
            ],
          ),
          child: ListTile(
            contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            leading: Container(
              width: 48,
              height: 48,
              decoration: BoxDecoration(
                color: _primaryColor.withOpacity(0.08),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Center(
                child: Text(
                  '${index + 1}',
                  style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.w800, color: _primaryColor),
                ),
              ),
            ),
            title: Text(
              title.toString(),
              style: GoogleFonts.lexend(fontSize: 15, fontWeight: FontWeight.w700, color: isDark ? Colors.white : const Color(0xFF1E293B)),
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
            ),
            trailing: Container(
              width: 32,
              height: 32,
              decoration: BoxDecoration(
                color: isDark ? Colors.white10 : const Color(0xFFF8FAFC),
                borderRadius: BorderRadius.circular(8),
              ),
              child: const Center(
                child: Icon(Icons.arrow_forward_ios, size: 14, color: Color(0xFF94A3B8)),
              ),
            ),
            onTap: () {
              if (chapterId.toString().isNotEmpty || topicSlug.toString().isNotEmpty) {
                Navigator.push(
                  context,
                  MaterialPageRoute(
                    builder: (context) => ChapterDetailScreen(
                      chapterId: chapterId.toString(),
                      topicSlug: topicSlug.toString(),
                      chapterTitle: title.toString(),
                      batchId: widget.batchId,
                      subjectId: widget.subjectId,
                      subjectSlug: widget.subjectSlug,
                      appId: widget.appId,
                    ),
                  ),
                );
              }
            },
          ),
        );
      },
    );
  }
}
