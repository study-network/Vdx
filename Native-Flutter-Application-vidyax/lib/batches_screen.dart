import "package:cached_network_image/cached_network_image.dart";
import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'api_service.dart';
import 'batch_detail_screen.dart';
import 'widgets/skeleton.dart';
import 'achievements_screen.dart' show StreakService;

const Color _primaryColor = Color(0xFF000AC3);

const List<String> _filterTags = [
  'All', 'JEE', 'NEET', 'UPSC', '11th', '12th', '10th', 'Foundation', '2026', '2025',
];

class BatchesScreen extends StatefulWidget {
  final String appId;
  final String appName;

  const BatchesScreen({super.key, required this.appId, required this.appName});

  @override
  State<BatchesScreen> createState() => _BatchesScreenState();
}

class _BatchesScreenState extends State<BatchesScreen> {
  List<dynamic> _allBatches = [];
  bool _isLoading = true;
  String? _errorMsg;
  final TextEditingController _searchController = TextEditingController();
  String _searchQuery = '';
  String _selectedTag = 'All';

  // Pagination state
  int _currentPage = 1;
  bool _hasMoreBatches = true;
  bool _isLoadingMore = false;
  final ScrollController _scrollController = ScrollController();
  Timer? _debounceTimer;

  // Cache config
  static const int _cacheTtlSeconds = 300; // 5 minutes TTL
  static DateTime? _lastFetchTime;
  static String? _lastFetchAppId;
  static List<dynamic>? _cachedBatches;

  @override
  void initState() {
    super.initState();
    // Force fresh data on every screen open
    _cachedBatches = null;
    _lastFetchTime = null;
    _lastFetchAppId = null;
    _clearDiskCache();

    _searchController.addListener(() {
      final query = _searchController.text.toLowerCase();
      if (_searchQuery != query) {
        setState(() => _searchQuery = query);
        if (_debounceTimer?.isActive ?? false) _debounceTimer!.cancel();
        _debounceTimer = Timer(const Duration(milliseconds: 500), () {
          _currentPage = 1;
          _hasMoreBatches = true;
          _loadBatches(forceRefresh: true);
        });
      }
    });
    _scrollController.addListener(() {
      if (_scrollController.position.pixels >= _scrollController.position.maxScrollExtent - 200 && 
          !_isLoadingMore && 
          _hasMoreBatches) {
        _loadMoreBatches();
      }
    });
    _loadBatches(forceRefresh: true);
  }

  @override
  void dispose() {
    _debounceTimer?.cancel();
    _searchController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  static bool _isBackgroundSyncing = false;
  double _firstTimeProgress = 0.0;

  Future<void> _loadBatches({bool forceRefresh = false}) async {
    bool hasCachedData = false;

    // 1. Try memory cache (only if not searching)
    if (_searchQuery.isEmpty) {
      if (_cachedBatches != null && _lastFetchAppId == widget.appId) {
        hasCachedData = true;
        if (mounted) {
          setState(() {
            _allBatches = _cachedBatches!;
            _isLoading = false;
          });
        }
      } else {
        // 2. Try disk cache
        final diskData = await _loadFromDisk();
        if (diskData != null && diskData.isNotEmpty) {
          hasCachedData = true;
          _cachedBatches = diskData;
          _lastFetchAppId = widget.appId;
          if (mounted) {
            setState(() {
              _allBatches = diskData;
              _isLoading = false;
            });
          }
        }
      }
    }

    // 3. Decide if we need network fetch
    bool needsFetch = forceRefresh || 
                      !hasCachedData || 
                      _searchQuery.isNotEmpty || // Always fetch if searching
                      _lastFetchTime == null || 
                      DateTime.now().difference(_lastFetchTime!).inSeconds > _cacheTtlSeconds;

    if (!needsFetch) return; // Cache is fresh
    if (_isBackgroundSyncing) return; // Already fetching

    _isBackgroundSyncing = true;
    if (!hasCachedData && mounted) {
      setState(() => _isLoading = true);
      _startFirstTimeProgress();
    }

    try {
      if (forceRefresh) {
        _currentPage = 1;
        _hasMoreBatches = true;
      }
      
      final batches = await ApiService.getBatches(widget.appId, page: _currentPage, search: _searchQuery);
      
      if (_searchQuery.isEmpty) {
        _cachedBatches = batches;
        _lastFetchTime = DateTime.now();
        _lastFetchAppId = widget.appId;
        _saveToDisk(batches);
      }

      if (mounted) {
        setState(() {
          _allBatches = batches;
          _isLoading = false;
          _errorMsg = null;
          if (batches.length < 20) _hasMoreBatches = false;
        });
      }
    } catch (e) {
      if (!hasCachedData && mounted) {
        setState(() {
          _errorMsg = e.toString();
          _isLoading = false;
        });
      } else if (forceRefresh && mounted) {
        setState(() => _isLoading = false);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Could not refresh: ${e.toString().replaceAll('Exception: ', '')}'),
            backgroundColor: Colors.redAccent,
            behavior: SnackBarBehavior.floating,
          ),
        );
      }
    } finally {
      _isBackgroundSyncing = false;
    }
  }

  Future<void> _loadMoreBatches() async {
    if (!mounted || _isLoadingMore || !_hasMoreBatches) return;
    setState(() => _isLoadingMore = true);
    
    try {
      final nextPage = _currentPage + 1;
      final newBatches = await ApiService.getBatches(widget.appId, page: nextPage, search: _searchQuery);
      
      if (mounted) {
        setState(() {
          if (newBatches.isEmpty || newBatches.length < 20) {
            _hasMoreBatches = false;
          }
          if (newBatches.isNotEmpty) {
            _allBatches.addAll(newBatches);
            _currentPage = nextPage;
            if (_searchQuery.isEmpty) _saveToDisk(_allBatches);
          }
          _isLoadingMore = false;
        });
      }
    } catch (e) {
      if (mounted) setState(() => _isLoadingMore = false);
    }
  }

  void _startFirstTimeProgress() {
    _firstTimeProgress = 0.0;
    Future.doWhile(() async {
      if (!_isLoading || !mounted) return false;
      await Future.delayed(const Duration(milliseconds: 100));
      if (_isLoading && mounted) {
        setState(() {
          // Reach 95% in 30 seconds (300 ticks) -> 0.95 / 300 = 0.00316
          _firstTimeProgress += 0.00316;
          if (_firstTimeProgress > 0.95) _firstTimeProgress = 0.95;
        });
      }
      return _isLoading;
    });
  }

  Future<void> _saveToDisk(List<dynamic> batches) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('batches_cache_${widget.appId}', json.encode(batches));
    } catch (_) {}
  }

  Future<List<dynamic>?> _loadFromDisk() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString('batches_cache_${widget.appId}');
      if (raw != null) {
        return json.decode(raw) as List<dynamic>;
      }
    } catch (_) {}
    return null;
  }

  Future<void> _clearDiskCache() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove('batches_cache_${widget.appId}');
    } catch (_) {}
  }

  List<dynamic> _filterBatches(List<dynamic> batches) {
    return batches.where((batch) {
      final title = (batch['title'] ?? '').toString().toLowerCase();
      final desc = (batch['description'] ?? '').toString().toLowerCase();
      final combined = '$title $desc';

      if (_searchQuery.isNotEmpty && !combined.contains(_searchQuery)) {
        return false;
      }
      if (_selectedTag != 'All' && !combined.contains(_selectedTag.toLowerCase())) {
        return false;
      }
      return true;
    }).toList();
  }

  List<dynamic> _getTopBatches(List<dynamic> batches) {
    final sorted = List<dynamic>.from(batches);
    sorted.sort((a, b) {
      final aCount = _getEnrollCount(a);
      final bCount = _getEnrollCount(b);
      return bCount.compareTo(aCount);
    });
    return sorted.take(5).toList();
  }

  int _getEnrollCount(dynamic batch) {
    if (batch is! Map) return 0;
    return (batch['enrollmentCount'] ?? batch['totalEnrollments'] ?? batch['enrolledUsers'] ?? 0) as int;
  }

  Widget _buildSearchAndFilter(bool isDark, Color cardBg, Color slate900, Color slate500) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Search Bar
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 20, 20, 0),
          child: Container(
            height: 54,
            decoration: BoxDecoration(
              color: isDark ? Colors.white12 : const Color(0xFFF1F5F9),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: Colors.transparent),
              boxShadow: [
                BoxShadow(color: Colors.black.withValues(alpha: 0.02), blurRadius: 10, offset: const Offset(0, 2)),
              ],
            ),
            child: TextField(
              controller: _searchController,
              style: GoogleFonts.lexend(fontSize: 15, color: slate900, fontWeight: FontWeight.w500),
              decoration: InputDecoration(
                hintText: 'Search batches, teachers...',
                hintStyle: GoogleFonts.lexend(color: const Color(0xFF94A3B8), fontSize: 15),
                prefixIcon: const Icon(Icons.search_rounded, color: Color(0xFF64748B), size: 22),
                suffixIcon: _searchController.text.isNotEmpty
                    ? IconButton(
                        icon: const Icon(Icons.close_rounded, color: Color(0xFF64748B), size: 20),
                        onPressed: () {
                          _searchController.clear();
                          FocusScope.of(context).unfocus();
                        },
                      )
                    : null,
                border: InputBorder.none,
                contentPadding: const EdgeInsets.symmetric(vertical: 16),
              ),
            ),
          ),
        ),
        
        const SizedBox(height: 12),
        if (!_isLoading && _allBatches.isNotEmpty) ...[
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 22.0),
            child: Text(
              'Showing ${ApiService.lastTotalItems > 0 ? ApiService.lastTotalItems : _allBatches.length} batches',
              style: GoogleFonts.lexend(
                color: slate500,
                fontSize: 13,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
          const SizedBox(height: 12),
        ],

        // Filter Tags
        SizedBox(
          height: 38,
          child: ListView.builder(
            padding: const EdgeInsets.symmetric(horizontal: 20),
            scrollDirection: Axis.horizontal,
            itemCount: _filterTags.length,
            itemBuilder: (context, index) {
              final tag = _filterTags[index];
              final isSelected = _selectedTag == tag;
              return Padding(
                padding: const EdgeInsets.only(right: 8),
                child: GestureDetector(
                  onTap: () => setState(() => _selectedTag = tag),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 200),
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    decoration: BoxDecoration(
                      color: isSelected ? _primaryColor : cardBg,
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(
                        color: isSelected ? _primaryColor : (isDark ? Colors.white24 : const Color(0xFFE2E8F0)),
                        width: 1.5,
                      ),
                      boxShadow: isSelected
                          ? [BoxShadow(color: _primaryColor.withValues(alpha: 0.25), blurRadius: 8, offset: const Offset(0, 2))]
                          : [],
                    ),
                    child: Center(
                      child: Text(
                        tag,
                        style: GoogleFonts.lexend(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: isSelected ? Colors.white : slate500,
                        ),
                      ),
                    ),
                  ),
                ),
              );
            },
          ),
        ),
        const SizedBox(height: 12),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = isDark ? const Color(0xFF1E293B) : Colors.white;
    final slate900 = isDark ? Colors.white : const Color(0xFF0F172A);
    final slate500 = isDark ? Colors.white70 : const Color(0xFF64748B);
    final dividerColor = isDark ? Colors.white10 : const Color(0xFFF1F5F9);

    return Scaffold(
      body: RefreshIndicator(
        color: _primaryColor,
        onRefresh: () => _loadBatches(forceRefresh: true),
        child: CustomScrollView(
          controller: _scrollController,
          slivers: [
            SliverAppBar(
              floating: true,
              snap: true,
              elevation: 0,
              automaticallyImplyLeading: false,
              toolbarHeight: 0,
              bottom: PreferredSize(
                preferredSize: Size.fromHeight((_isLoading || _allBatches.isEmpty) ? 142 : 175),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    _buildSearchAndFilter(isDark, cardBg, slate900, slate500),
                    Container(height: 1, color: dividerColor),
                  ],
                ),
              ),
            ),
            
            // Main Content
            if (_isLoading)
              SliverPadding(
                padding: const EdgeInsets.all(16),
                sliver: SliverList(
                  delegate: SliverChildBuilderDelegate(
                    (_, __) => _buildCardSkeleton(cardBg),
                    childCount: 4,
                  ),
                ),
              )
            else if (_errorMsg != null)
              SliverFillRemaining(
                child: _buildErrorState(_errorMsg!),
              )
            else if (_allBatches.isEmpty)
              SliverFillRemaining(
                child: _buildEmptyState(),
              )
            else
              _buildBatchContent(isDark, cardBg, slate900, slate500),
          ],
        ),
      ),
    );
  }

  Widget _buildBatchContent(bool isDark, Color cardBg, Color slate900, Color slate500) {
    final filtered = _filterBatches(_allBatches);
    if (filtered.isEmpty) {
      return SliverFillRemaining(
        child: _buildNoResultsState(),
      );
    }

    final topBatches = _getTopBatches(_allBatches);
    final showTrending = _selectedTag == 'All' && _searchQuery.isEmpty && topBatches.isNotEmpty;

    return SliverPadding(
      padding: const EdgeInsets.only(bottom: 24),
      sliver: SliverList(
        delegate: SliverChildBuilderDelegate(
          (context, index) {
            if (index == filtered.length) {
              return _isLoadingMore 
                  ? Padding(
                      padding: const EdgeInsets.only(top: 10.0),
                      child: Column(
                        children: [
                          _buildCardSkeleton(cardBg),
                          _buildCardSkeleton(cardBg),
                        ]
                      )
                    )
                  : const SizedBox(height: 20);
            }
            final batch = filtered[index];
            
            // Return trending or standard card
            if (index == 0 && showTrending) {
               return Column(
                 crossAxisAlignment: CrossAxisAlignment.start,
                 children: [
                   Padding(
                      padding: const EdgeInsets.fromLTRB(16, 16, 16, 12),
                      child: Row(
                        children: [
                          Container(
                            padding: const EdgeInsets.all(6),
                            decoration: BoxDecoration(
                              gradient: const LinearGradient(colors: [Color(0xFFFF6B35), Color(0xFFFF3D00)]),
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: const Icon(Icons.local_fire_department, color: Colors.white, size: 18),
                          ),
                          const SizedBox(width: 10),
                          Text('Trending Batches', style: GoogleFonts.lexend(fontSize: 17, fontWeight: FontWeight.w800, color: slate900)),
                          const Spacer(),
                          Text('Top ${topBatches.length}', style: GoogleFonts.lexend(fontSize: 12, fontWeight: FontWeight.w600, color: slate500)),
                        ],
                      ),
                    ),
                    SizedBox(
                      height: 170,
                      child: ListView.builder(
                        scrollDirection: Axis.horizontal,
                        padding: const EdgeInsets.symmetric(horizontal: 16),
                        itemCount: topBatches.length,
                        itemBuilder: (context, i) => _buildTrendingCard(topBatches[i], i),
                      ),
                    ),
                    const SizedBox(height: 8),
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      child: Row(
                        children: [
                          Container(width: 4, height: 20, decoration: BoxDecoration(color: _primaryColor, borderRadius: BorderRadius.circular(2))),
                          const SizedBox(width: 10),
                          Text('All Batches', style: GoogleFonts.lexend(fontSize: 17, fontWeight: FontWeight.w800, color: slate900)),
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      child: _buildBatchCard(batch as Map<String, dynamic>, cardBg, slate900, slate500),
                    )
                 ]
               );
            }
            
            return Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: _buildBatchCard(batch as Map<String, dynamic>, cardBg, slate900, slate500),
            );
          },
          childCount: filtered.length + 1,
        ),
      ),
    );
  }

  // ===== TRENDING HORIZONTAL CARD =====
  Widget _buildTrendingCard(Map<String, dynamic> batch, int rank) {
    final title = batch['title'] ?? 'Untitled';
    final bannerImage = batch['bannerImage']?.toString() ?? '';
    final batchId = batch['id']?.toString() ?? '';
    final instructor = (batch['instructor'] ?? '').toString().trim();
    final enrollCount = _getEnrollCount(batch);
    // 16:9 → width 280, height 157.5
    const double cardW = 280;
    const double cardH = cardW * 9 / 16;

    return GestureDetector(
      onTap: () {
        Navigator.push(context, MaterialPageRoute(
          builder: (_) => BatchDetailScreen(batchId: batchId, batchTitle: title, batchData: batch, appId: widget.appId),
        ));
      },
      child: Container(
        width: cardW,
        height: cardH,
        margin: const EdgeInsets.only(right: 14),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(16),
          boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.12), blurRadius: 20, offset: const Offset(0, 8))],
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(16),
          child: Stack(
            children: [
              Positioned.fill(
                child: bannerImage.isNotEmpty
                    ? CachedNetworkImage(imageUrl: bannerImage, fit: BoxFit.cover,   errorWidget: (context, url, error) => _trendingPlaceholder())
                    : _trendingPlaceholder(),
              ),
              // Gradient
              Positioned.fill(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topCenter, end: Alignment.bottomCenter,
                      stops: const [0.0, 0.35, 1.0],
                      colors: [Colors.black.withValues(alpha: 0.35), Colors.transparent, Colors.black.withValues(alpha: 0.85)],
                    ),
                  ),
                ),
              ),
              // Rank badge
              Positioned(top: 8, left: 8,
                child: Container(
                  width: 28, height: 28,
                  decoration: BoxDecoration(
                    gradient: const LinearGradient(colors: [Color(0xFFFF6B35), Color(0xFFFF3D00)]),
                    borderRadius: BorderRadius.circular(8),
                    boxShadow: [BoxShadow(color: const Color(0xFFFF3D00).withValues(alpha: 0.4), blurRadius: 6)],
                  ),
                  child: Center(child: Text('#${rank + 1}', style: GoogleFonts.lexend(fontSize: 11, fontWeight: FontWeight.w800, color: Colors.white))),
                ),
              ),
              // FREE badge
              Positioned(top: 8, right: 8,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(color: const Color(0xFF059669), borderRadius: BorderRadius.circular(10)),
                  child: Text('FREE', style: GoogleFonts.lexend(fontSize: 9, fontWeight: FontWeight.w800, color: Colors.white)),
                ),
              ),
              // Bottom content + enroll button
              Positioned(bottom: 10, left: 10, right: 10,
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
                        Text(title, style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w700, color: Colors.white, height: 1.25),
                          maxLines: 2, overflow: TextOverflow.ellipsis),
                        const SizedBox(height: 4),
                        Row(children: [
                          if (instructor.isNotEmpty) ...[
                            Icon(Icons.person, size: 11, color: Colors.white.withValues(alpha: 0.7)),
                            const SizedBox(width: 3),
                            Flexible(child: Text(instructor, style: GoogleFonts.lexend(fontSize: 10, color: Colors.white70),
                              maxLines: 1, overflow: TextOverflow.ellipsis)),
                            if (enrollCount > 0) const SizedBox(width: 6),
                          ],
                          if (enrollCount > 0) ...[
                            Icon(Icons.people_alt_rounded, size: 11, color: Colors.white.withValues(alpha: 0.7)),
                            const SizedBox(width: 3),
                            Text('${enrollCount > 999 ? '${(enrollCount / 1000).toStringAsFixed(1)}k' : enrollCount}',
                              style: GoogleFonts.lexend(fontSize: 10, fontWeight: FontWeight.w600, color: Colors.white70)),
                          ],
                        ]),
                      ]),
                    ),
                    const SizedBox(width: 8),
                    // Animated enroll plus button
                    _TrendingEnrollButton(
                      batchId: batchId,
                      batchTitle: title,
                      appId: widget.appId,
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _trendingPlaceholder() {
    return Container(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF4F46E5), Color(0xFF000AC3)],
        ),
      ),
      child: Center(child: Icon(Icons.play_lesson, color: Colors.white.withValues(alpha: 0.2), size: 48)),
    );
  }

  // ===== MAIN BATCH CARD =====
  Widget _buildBatchCard(Map<String, dynamic> batch, Color cardBg, Color slate900, Color slate500) {
    final title = batch['title'] ?? 'Untitled Batch';
    final description = batch['description'] ?? '';
    final instructor = (batch['instructor'] ?? '').toString().trim();
    final price = batch['price']?.toString() ?? '0';
    final bannerImage = batch['bannerImage']?.toString() ?? '';
    final batchId = batch['id']?.toString() ?? '';
    final hasInstructor = instructor.isNotEmpty;
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return GestureDetector(
      onTap: () {
        Navigator.push(
          context,
          MaterialPageRoute(
            builder: (context) => BatchDetailScreen(
              batchId: batchId,
              batchTitle: title,
              batchData: batch,
              appId: widget.appId,
            ),
          ),
        );
      },
      child: Container(
        margin: const EdgeInsets.only(bottom: 20),
        decoration: BoxDecoration(
          color: cardBg,
          borderRadius: BorderRadius.circular(20),
          boxShadow: [
            BoxShadow(color: Colors.black.withValues(alpha: 0.06), blurRadius: 20, offset: const Offset(0, 8)),
          ],
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Banner Image
              Stack(
                children: [
                  bannerImage.isNotEmpty
                      ? CachedNetworkImage(imageUrl:
                          bannerImage,
                          height: 160,
                          width: double.infinity,
                          fit: BoxFit.cover,
                          errorWidget: (ctx, err, stack) => _buildPlaceholderBanner(title),
                        )
                      : _buildPlaceholderBanner(title),
                  // Gradient overlay
                  Positioned(
                    bottom: 0, left: 0, right: 0,
                    child: Container(
                      height: 60,
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.topCenter,
                          end: Alignment.bottomCenter,
                          colors: [Colors.transparent, Colors.black.withValues(alpha: 0.5)],
                        ),
                      ),
                    ),
                  ),
                  // Price chip
                  Positioned(
                    bottom: 12,
                    right: 12,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                      decoration: BoxDecoration(
                        color: isDark ? const Color(0xFF1E293B) : Colors.white,
                        borderRadius: BorderRadius.circular(20),
                        boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.15), blurRadius: 8)],
                      ),
                      child: Text(
                        price == '0' ? 'FREE' : '₹$price',
                        style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w800, color: price == '0' ? const Color(0xFF059669) : _primaryColor),
                      ),
                    ),
                  ),
                ],
              ),
              // Content Section
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 14, 16, 16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: GoogleFonts.lexend(fontSize: 17, fontWeight: FontWeight.w800, color: slate900),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                    if (description.isNotEmpty) ...[
                      const SizedBox(height: 6),
                      Text(
                        description,
                        style: GoogleFonts.lexend(fontSize: 13, color: slate500, height: 1.4),
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                    const SizedBox(height: 12),
                    // Instructor Row OR "100% Free" Row
                    Row(
                      children: [
                        if (hasInstructor) ...[
                          Container(
                            width: 32,
                            height: 32,
                            decoration: BoxDecoration(
                              color: _primaryColor.withOpacity(0.1),
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: Center(
                              child: Text(
                                instructor[0].toUpperCase(),
                                style: GoogleFonts.lexend(fontSize: 14, fontWeight: FontWeight.w800, color: _primaryColor),
                              ),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(instructor, style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w600, color: isDark ? Colors.white : const Color(0xFF334155))),
                                Text('Instructor', style: GoogleFonts.lexend(fontSize: 11, color: slate500)),
                              ],
                            ),
                          ),
                        ] else ...[
                          // 100% Free badge
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                            decoration: BoxDecoration(
                              gradient: const LinearGradient(colors: [Color(0xFF059669), Color(0xFF10B981)]),
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                const Icon(Icons.verified, color: Colors.white, size: 16),
                                const SizedBox(width: 5),
                                Text('100% Free', style: GoogleFonts.lexend(fontSize: 12, fontWeight: FontWeight.w700, color: Colors.white)),
                              ],
                            ),
                          ),
                          const Spacer(),
                        ],
                        Container(
                          width: 36,
                          height: 36,
                          decoration: BoxDecoration(color: isDark ? Colors.white10 : const Color(0xFFF1F5F9), borderRadius: BorderRadius.circular(10)),
                          child: const Center(child: Icon(Icons.arrow_forward_ios, size: 14, color: Color(0xFF64748B))),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildPlaceholderBanner(String title) {
    return Container(
      height: 160,
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF4F46E5), Color(0xFF000AC3)],
        ),
      ),
      child: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.play_lesson, color: Colors.white38, size: 48),
            const SizedBox(height: 8),
            Text(
              title.length > 20 ? '${title.substring(0, 20)}...' : title,
              style: GoogleFonts.lexend(fontSize: 16, fontWeight: FontWeight.w700, color: Colors.white70),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildNoResultsState() {
    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      children: [
        SizedBox(
          height: MediaQuery.of(context).size.height * 0.4,
          child: Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.search_off, size: 56, color: Color(0xFFE2E8F0)),
                const SizedBox(height: 12),
                Text('No batches found', style: GoogleFonts.lexend(fontSize: 16, fontWeight: FontWeight.w600, color: const Color(0xFF94A3B8))),
                const SizedBox(height: 4),
                Text('Try a different search or filter', style: GoogleFonts.lexend(fontSize: 13, color: const Color(0xFFCBD5E1))),
                const SizedBox(height: 16),
                TextButton(
                  onPressed: () {
                    _searchController.clear();
                    setState(() => _selectedTag = 'All');
                  },
                  child: Text('Clear Filters', style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w700, color: _primaryColor)),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildEmptyState() {
    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      children: [
        SizedBox(
          height: MediaQuery.of(context).size.height * 0.5,
          child: Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.video_library_outlined, size: 64, color: Color(0xFFE2E8F0)),
                const SizedBox(height: 16),
                Text('No batches available yet', style: GoogleFonts.lexend(fontSize: 16, fontWeight: FontWeight.w600, color: const Color(0xFF94A3B8))),
                const SizedBox(height: 4),
                Text('Check back soon for new courses!', style: GoogleFonts.lexend(fontSize: 13, color: const Color(0xFFCBD5E1))),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildErrorState(String error) {
    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      children: [
        SizedBox(
          height: MediaQuery.of(context).size.height * 0.5,
          child: Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.error_outline, size: 48, color: Colors.redAccent),
                const SizedBox(height: 16),
                Text('Failed to load batches', style: GoogleFonts.lexend(fontSize: 16, fontWeight: FontWeight.w600, color: const Color(0xFF64748B))),
                const SizedBox(height: 8),
                Text(error, textAlign: TextAlign.center, style: GoogleFonts.lexend(fontSize: 12, color: const Color(0xFF94A3B8))),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildFirstTimeLoader() {
    return ListView(
      physics: const NeverScrollableScrollPhysics(),
      children: [
        SizedBox(
          height: MediaQuery.of(context).size.height * 0.5,
          child: Center(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 40),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Stack(
                    alignment: Alignment.center,
                    children: [
                      SizedBox(
                        width: 80,
                        height: 80,
                        child: CircularProgressIndicator(
                          value: _firstTimeProgress,
                          strokeWidth: 6,
                          backgroundColor: const Color(0xFFF1F5F9),
                          valueColor: const AlwaysStoppedAnimation<Color>(_primaryColor),
                        ),
                      ),
                      const Icon(Icons.cloud_sync, color: _primaryColor, size: 32),
                    ],
                  ),
                  const SizedBox(height: 24),
                  Text(
                    'Syncing Batches...',
                    style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.w700, color: const Color(0xFF0F172A)),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Fetching course details from the server.\nThis might take up to 30 seconds for the first time.',
                    textAlign: TextAlign.center,
                    style: GoogleFonts.lexend(fontSize: 13, color: const Color(0xFF64748B), height: 1.4),
                  ),
                  const SizedBox(height: 20),
                  Text(
                    '${(_firstTimeProgress * 100).toInt()}%',
                    style: GoogleFonts.lexend(fontSize: 14, fontWeight: FontWeight.w800, color: _primaryColor),
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildCardSkeleton(Color cardBg) {
    return Container(
      margin: const EdgeInsets.only(bottom: 20),
      decoration: BoxDecoration(
        color: cardBg,
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(color: Colors.black.withValues(alpha: 0.03), blurRadius: 10, offset: const Offset(0, 4)),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Banner skeleton
          Skeleton(
            width: double.infinity,
            height: 160,
            borderRadius: 20,
            margin: const EdgeInsets.only(bottom: 0),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Skeleton(width: 200, height: 16, borderRadius: 6),
                const SizedBox(height: 8),
                Skeleton(width: double.infinity, height: 12, borderRadius: 4),
                const SizedBox(height: 4),
                Skeleton(width: 160, height: 12, borderRadius: 4),
                const SizedBox(height: 14),
                Row(
                  children: [
                    Skeleton(width: 32, height: 32, borderRadius: 8),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Skeleton(width: 100, height: 12, borderRadius: 4),
                          const SizedBox(height: 4),
                          Skeleton(width: 60, height: 10, borderRadius: 4),
                        ],
                      ),
                    ),
                    Skeleton(width: 36, height: 36, borderRadius: 10),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

// ═══════════════════════════════════════════════════════════
// Animated enroll button for trending cards
// ═══════════════════════════════════════════════════════════
class _TrendingEnrollButton extends StatefulWidget {
  final String batchId;
  final String batchTitle;
  final String appId;
  const _TrendingEnrollButton({required this.batchId, required this.batchTitle, required this.appId});
  @override
  State<_TrendingEnrollButton> createState() => _TrendingEnrollButtonState();
}

class _TrendingEnrollButtonState extends State<_TrendingEnrollButton> with TickerProviderStateMixin {
  late final AnimationController _pulseCtrl;
  late final AnimationController _tapCtrl;
  bool _enrolled = false;
  bool _loading = false;

  @override
  void initState() {
    super.initState();
    _pulseCtrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 1200))..repeat(reverse: true);
    _tapCtrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 300));
    _checkStatus();
  }

  Future<void> _checkStatus() async {
    try {
      final user = FirebaseAuth.instance.currentUser;
      if (user == null) return;
      final enrolled = await ApiService.isEnrolled(user.uid, widget.batchId);
      if (mounted && enrolled) {
        setState(() => _enrolled = true);
        _pulseCtrl.stop();
        _tapCtrl.value = 1.0;
      }
    } catch (_) {}
  }

  Future<void> _enroll() async {
    if (_enrolled || _loading) return;
    final user = FirebaseAuth.instance.currentUser;
    if (user == null) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Please login to enroll', style: GoogleFonts.lexend()), backgroundColor: Colors.redAccent),
        );
      }
      return;
    }
    setState(() => _loading = true);
    try {
      await ApiService.enrollBatch(user.uid, widget.batchId, widget.appId);
      await StreakService.recordEnrollment();
      if (mounted) {
        setState(() { _enrolled = true; _loading = false; });
        _pulseCtrl.stop();
        _tapCtrl.forward();
      }
    } catch (e) {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  void dispose() { _pulseCtrl.dispose(); _tapCtrl.dispose(); super.dispose(); }

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: _enroll,
      child: AnimatedBuilder(
        animation: Listenable.merge([_pulseCtrl, _tapCtrl]),
        builder: (_, __) {
          final pulseScale = _enrolled ? 1.0 : 1.0 + (_pulseCtrl.value * 0.08);
          final rotation = _tapCtrl.value * 0.5; // half turn
          return Transform.scale(
            scale: pulseScale,
            child: Transform.rotate(
              angle: rotation * 3.14159,
              child: Container(
                width: 34, height: 34,
                decoration: BoxDecoration(
                  color: _enrolled
                      ? const Color(0xFF059669)
                      : Colors.white.withValues(alpha: 0.2),
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: Colors.white.withValues(alpha: _enrolled ? 0.0 : 0.5), width: 1.5),
                  boxShadow: _enrolled
                      ? [BoxShadow(color: const Color(0xFF059669).withValues(alpha: 0.4), blurRadius: 8)]
                      : [],
                ),
                child: Center(
                  child: _loading
                      ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                      : Icon(
                          _enrolled ? Icons.check_rounded : Icons.add_rounded,
                          size: 18,
                          color: Colors.white,
                        ),
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}
