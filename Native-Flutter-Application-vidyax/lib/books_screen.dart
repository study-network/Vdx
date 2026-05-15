import "package:cached_network_image/cached_network_image.dart";
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:file_picker/file_picker.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'api_service.dart';
import 'exp_service.dart';
import 'achievements_screen.dart';
import 'book_detail_screen.dart';
import 'view_all_books_screen.dart';
import 'widgets/app_toast.dart';
import 'widgets/skeleton.dart';
import 'widgets/telegram_footer.dart';

const Color primaryColor = Color(0xFF000AC3);
const Color slate900 = Color(0xFF0F172A);
const Color slate800 = Color(0xFF1E293B);
const Color slate500 = Color(0xFF64748B);
const Color slate200 = Color(0xFFE2E8F0);
const Color slate50 = Color(0xFFF8FAFC);

class BooksScreen extends StatefulWidget {
  const BooksScreen({super.key});
  @override
  State<BooksScreen> createState() => _BooksScreenState();
}

class _BooksScreenState extends State<BooksScreen> with TickerProviderStateMixin {
  bool _isLoading = true;
  bool _isFabExpanded = true;
  String _selectedCategory = 'All';
  String _searchQuery = '';
  final TextEditingController _searchCtrl = TextEditingController();
  final ScrollController _scrollCtrl = ScrollController();

  List<dynamic> _forYou = [];
  List<dynamic> _popular = [];
  List<dynamic> _newEdition = [];
  List<dynamic> _oldEdition = [];
  List<dynamic> _newArrivals = [];
  List<dynamic> _moreForClass = [];
  String _userCategory = '';
  String _userClass = '';
  int _userXp = 0;
  final Set<String> _bookmarkedIds = {};

  List<dynamic> _contributors = [];
  Map<String, dynamic>? _userRankData;
  bool _isLoadingContributors = true;

  List<String> categories = ['All'];

  @override
  void initState() {
    super.initState();
    _scrollCtrl.addListener(() {
      final expanded = _scrollCtrl.offset < 100;
      if (expanded != _isFabExpanded) setState(() => _isFabExpanded = expanded);
    });
    _loadData();
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    _scrollCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadData() async {
    setState(() {
      _isLoading = true;
      _isLoadingContributors = true;
    });
    try {
      final userId = FirebaseAuth.instance.currentUser?.uid ?? '';
      final results = await Future.wait([
        ApiService.getBookRecommendations(userId),
        ExpService.getUserXp(userId),
        ApiService.getContributors(userId: userId),
        ApiService.getCategories(),
      ]);
      final data = results[0] as Map<String, dynamic>;
      final expData = results[1] as Map<String, dynamic>;
      final serverXp = expData['totalXp'] ?? 0;
      final contributorsData = results[2] as Map<String, dynamic>;
      final dynamicCategories = results[3] as List<String>;
      // Load bookmarks in parallel
      final bookmarks = await ApiService.getBookmarks(userId);
      if (mounted) {
        setState(() {
          _forYou = (data['forYou'] as List?) ?? [];
          _popular = (data['popular'] as List?) ?? [];
          _newEdition = (data['newEdition'] as List?) ?? [];
          _oldEdition = (data['oldEdition'] as List?) ?? [];
          _newArrivals = (data['newArrivals'] as List?) ?? [];
          _moreForClass = (data['moreForClass'] as List?) ?? [];
          _userCategory = data['userCategory']?.toString() ?? '';
          _userClass = data['userClass']?.toString() ?? '';
          _userXp = serverXp is int ? serverXp : (int.tryParse(serverXp.toString()) ?? 0);
          categories = ['All', ...dynamicCategories];
          _bookmarkedIds.clear();
          for (final b in bookmarks) {
            final id = b['id']?.toString();
            if (id != null) _bookmarkedIds.add(id);
          }
          _contributors = (contributorsData['data'] as List?) ?? [];
          _userRankData = contributorsData['userRank'] as Map<String, dynamic>?;
          _isLoading = false;
          _isLoadingContributors = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _isLoading = false;
          _isLoadingContributors = false;
        });
      }
    }
  }

  List<dynamic> _filterByCategory(List<dynamic> books) {
    if (_selectedCategory == 'All') return books;
    return books.where((b) => b['category']?.toString() == _selectedCategory).toList();
  }

  List<dynamic> _filterBySearch(List<dynamic> books) {
    if (_searchQuery.isEmpty) return books;
    final q = _searchQuery.toLowerCase();
    return books.where((b) {
      final title = b['title']?.toString().toLowerCase() ?? '';
      final author = b['author']?.toString().toLowerCase() ?? '';
      return title.contains(q) || author.contains(q);
    }).toList();
  }

  void _toggleBookmark(String bookId) async {
    final userId = FirebaseAuth.instance.currentUser?.uid ?? '';
    if (userId.isEmpty) return;
    HapticFeedback.lightImpact();
    // Optimistic UI update
    setState(() {
      if (_bookmarkedIds.contains(bookId)) {
        _bookmarkedIds.remove(bookId);
      } else {
        _bookmarkedIds.add(bookId);
      }
    });
    final result = await ApiService.toggleBookmark(bookId: bookId, userId: userId);
    if (mounted) {
      setState(() {
        if (result) {
          _bookmarkedIds.add(bookId);
        } else {
          _bookmarkedIds.remove(bookId);
        }
      });
    }
  }

  Future<void> _launchUrl(String url) async {
    final Uri uri = Uri.parse(url);
    if (!await launchUrl(uri, mode: LaunchMode.externalApplication)) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Could not launch Telegram')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final slate900 = isDark ? Colors.white : const Color(0xFF0F172A);
    final slate500 = isDark ? Colors.white70 : const Color(0xFF64748B);
    final slate200 = isDark ? Colors.white12 : const Color(0xFFE2E8F0);
    final slate50 = isDark ? const Color(0xFF1E293B) : const Color(0xFFF8FAFC);
    final cardBg = isDark ? const Color(0xFF1E293B) : Colors.white;

    return Scaffold(
      body: RefreshIndicator(
        onRefresh: _loadData,
        color: primaryColor,
        child: CustomScrollView(
          controller: _scrollCtrl,
          slivers: [
            // ── Collapsing Header + Flipkart-style Categories ──
            SliverAppBar(
              floating: true, snap: true, pinned: false,
              surfaceTintColor: Colors.transparent,
              toolbarHeight: 64, automaticallyImplyLeading: false,
              title: Row(children: [
                RichText(
                  text: TextSpan(
                    style: GoogleFonts.lexend(
                      fontSize: 20,
                      fontWeight: FontWeight.w800,
                    ),
                    children: [
                      const TextSpan(text: 'Vidya', style: TextStyle(color: primaryColor)),
                      TextSpan(text: 'X', style: TextStyle(color: isDark ? Colors.white : Colors.black)),
                      const TextSpan(text: ' Store', style: TextStyle(color: primaryColor)),
                    ],
                  ),
                ),
                const Spacer(),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  decoration: BoxDecoration(
                    gradient: const LinearGradient(colors: [Color(0xFF4F46E5), Color(0xFF000AC3)]),
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(Icons.bolt_rounded, size: 16, color: Color(0xFFFBBF24)),
                      const SizedBox(width: 4),
                      Text(
                        '$_userXp XP',
                        style: GoogleFonts.lexend(fontSize: 12, fontWeight: FontWeight.w700, color: Colors.white),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                GestureDetector(
                  onTap: _showUploadBookDialog,
                  child: Container(
                    width: 36, height: 36,
                    decoration: BoxDecoration(
                      gradient: const LinearGradient(colors: [Color(0xFF1A2DD8), Color(0xFF000AC3)]),
                      borderRadius: BorderRadius.circular(12),
                      boxShadow: [BoxShadow(color: primaryColor.withValues(alpha: 0.25), blurRadius: 8, offset: const Offset(0, 2))],
                    ),
                    child: const Icon(Icons.add_rounded, color: Colors.white, size: 22),
                  ),
                ),
              ]),
              bottom: PreferredSize(preferredSize: const Size.fromHeight(1), child: Container(height: 1, color: const Color(0xFFF1F5F9))),
            ),

            // ── Search Bar ──
            SliverToBoxAdapter(child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 12, 20, 8),
              child: Container(
                decoration: BoxDecoration(color: slate50, borderRadius: BorderRadius.circular(16), border: Border.all(color: slate200)),
                child: TextField(
                  controller: _searchCtrl,
                  onChanged: (v) => setState(() => _searchQuery = v),
                  style: GoogleFonts.lexend(fontSize: 14, color: slate900),
                  decoration: InputDecoration(
                    hintText: 'Search books, authors...', hintStyle: GoogleFonts.lexend(color: const Color(0xFF94A3B8)),
                    prefixIcon: const Icon(Icons.search_rounded, color: Color(0xFF94A3B8), size: 22),
                    suffixIcon: _searchQuery.isNotEmpty ? IconButton(icon: const Icon(Icons.close, size: 20), onPressed: () { _searchCtrl.clear(); setState(() => _searchQuery = ''); }) : null,
                    border: InputBorder.none, contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                  ),
                ),
              ),
            )),

            // ── Flipkart-style Category Bar (pins on scroll) ──
            SliverPersistentHeader(
              pinned: true,
              delegate: _CategoryBarDelegate(
                selectedCategory: _selectedCategory,
                onCategorySelected: (c) => setState(() => _selectedCategory = c),
              ),
            ),

            if (_isLoading)
              _buildSliversSkeleton()
            else ...[
              // ── For You — Premium Promo Cards ──
              if (_forYou.isNotEmpty && _selectedCategory == 'All' && _searchQuery.isEmpty)
                SliverToBoxAdapter(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Padding(padding: const EdgeInsets.fromLTRB(20, 20, 20, 14), child: Row(children: [
                    Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        gradient: const LinearGradient(colors: [Color(0xFF4F46E5), Color(0xFF000AC3)]),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: const Icon(Icons.local_fire_department_rounded, size: 18, color: Colors.white),
                    ),
                    const SizedBox(width: 10),
                    Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text('Picked For You', style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.w800, color: slate900)),
                      Text(_userCategory.isNotEmpty ? 'Based on your $_userCategory prep' : 'Personalized picks', style: GoogleFonts.lexend(fontSize: 12, color: slate500)),
                    ])),
                    GestureDetector(
                      onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => ViewAllBooksScreen(title: 'Picked For You', filterMode: 'forYou', userCategory: _userCategory, userClass: _userClass))),
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                        decoration: BoxDecoration(color: isDark ? primaryColor.withValues(alpha: 0.2) : const Color(0xFFE0E7FF), borderRadius: BorderRadius.circular(20)),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text('View All', style: GoogleFonts.lexend(fontSize: 11, fontWeight: FontWeight.w700, color: primaryColor)),
                            const SizedBox(width: 2),
                            const Icon(Icons.chevron_right_rounded, size: 14, color: primaryColor),
                          ],
                        ),
                      ),
                    ),
                  ])),
                  SizedBox(
                    height: 305,
                    child: ListView.builder(
                      scrollDirection: Axis.horizontal, padding: const EdgeInsets.symmetric(horizontal: 20), clipBehavior: Clip.none,
                      itemCount: _forYou.length > 8 ? 8 : _forYou.length,
                      itemBuilder: (_, i) => _buildPromoCard(_forYou[i], i, cardBg, slate900, slate500),
                    ),
                  ),
                ])),

              // ── Popular ──
              if (_filterBySearch(_filterByCategory(_popular)).isNotEmpty)
                _buildSection(Icons.trending_up_rounded, 'Popular', 'Most downloaded books', _filterBySearch(_filterByCategory(_popular)), const Color(0xFFDC2626), slate900, slate500, onShowAll: () {
                  Navigator.push(context, MaterialPageRoute(builder: (_) => const ViewAllBooksScreen(title: 'Popular Books', filterMode: 'popular')));
                }),

              // ── Top Contributors ──
              if (_selectedCategory == 'All' && _searchQuery.isEmpty)
                _buildTopUploadersSection(cardBg, slate900, slate500, slate200),

              // ── New Arrivals ──
              if (_filterBySearch(_filterByCategory(_newArrivals)).isNotEmpty && _searchQuery.isEmpty)
                _buildSection(Icons.new_releases_rounded, 'New Arrivals', 'Recently added', _filterBySearch(_filterByCategory(_newArrivals)), const Color(0xFF059669), slate900, slate500, onShowAll: () {
                  Navigator.push(context, MaterialPageRoute(builder: (_) => const ViewAllBooksScreen(title: 'New Arrivals', filterMode: 'newArrivals')));
                }),

              // ── New Edition Grid ──
              if (_filterBySearch(_filterByCategory(_newEdition)).isNotEmpty)
                _buildGridSection('New Edition', '25 EXP each', _filterBySearch(_filterByCategory(_newEdition)), slate900, slate500, cardBg, onShowAll: () {
                  Navigator.push(context, MaterialPageRoute(builder: (_) => const ViewAllBooksScreen(title: 'New Edition', filterMode: 'newEdition')));
                }),

              // ── Old Edition Grid ──
              if (_filterBySearch(_filterByCategory(_oldEdition)).isNotEmpty)
                _buildGridSection('Old Edition Gems', '20 EXP each', _filterBySearch(_filterByCategory(_oldEdition)), slate900, slate500, cardBg, isOld: true, onShowAll: () {
                  Navigator.push(context, MaterialPageRoute(builder: (_) => const ViewAllBooksScreen(title: 'Old Edition Gems', filterMode: 'oldEdition')));
                }),

              // ── More For Class ──
              if (_moreForClass.isNotEmpty && _selectedCategory == 'All' && _searchQuery.isEmpty)
                _buildSection(Icons.library_books_rounded, 'More for $_userClass', 'Explore other categories', _moreForClass, const Color(0xFF7C3AED), slate900, slate500),

              const SliverToBoxAdapter(child: SizedBox(height: 40)),
              
              // ── Premium Telegram Footer ──
              const TelegramFooter(),
              const SliverToBoxAdapter(child: SizedBox(height: 120)),
            ],
          ],
        ),
      ),
    );
  }

  // ── Skeleton Slivers ──
  Widget _buildSliversSkeleton() {
    return SliverList(
      delegate: SliverChildListDelegate([
        const SizedBox(height: 20),
        // For You Skeleton
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 20),
          child: Row(children: [
            const Skeleton(height: 32, width: 32, borderRadius: 10),
            const SizedBox(width: 12),
            Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Skeleton(height: 20, width: 140),
              const SizedBox(height: 6),
              const Skeleton(height: 14, width: 100),
            ]),
          ]),
        ),
        const SizedBox(height: 20),
        SizedBox(
          height: 305,
          child: ListView.builder(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 20),
            itemCount: 4,
            itemBuilder: (_, __) => Container(
              width: 130,
              margin: const EdgeInsets.only(right: 14),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: const Color(0xFFF1F5F9)),
              ),
              child: Column(children: [
                const Skeleton(height: 195, width: double.infinity, borderRadius: 18), // Cover ratio
                Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    const Skeleton(height: 14, width: 100),
                    const SizedBox(height: 6),
                    const Skeleton(height: 10, width: 60),
                    const SizedBox(height: 12),
                    Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                      const Skeleton(height: 20, width: 40),
                      const Skeleton(height: 20, width: 50),
                    ]),
                  ]),
                ),
              ]),
            ),
          ),
        ),
        const SizedBox(height: 30),
        // Popular Section Skeleton
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 20),
          child: Row(children: [
            const Skeleton(height: 32, width: 32, borderRadius: 10),
            const SizedBox(width: 12),
            const Skeleton(height: 20, width: 120),
          ]),
        ),
        const SizedBox(height: 20),
        SizedBox(
          height: 200,
          child: ListView.builder(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 20),
            itemCount: 4,
            itemBuilder: (_, __) => Container(
              width: 140,
              margin: const EdgeInsets.only(right: 14),
              child: const Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Skeleton(height: 150, width: 140, borderRadius: 12),
                SizedBox(height: 8),
                Skeleton(height: 14, width: 100),
              ]),
            ),
          ),
        ),
      ]),
    );
  }

  // ── Vertical Promo Card (For You section) ──
  Widget _buildPromoCard(dynamic book, int index, Color cardBg, Color slate900, Color slate500) {
    final title = book['title']?.toString() ?? 'Untitled';
    final author = book['author']?.toString() ?? '';
    final rating = double.tryParse(book['rating']?.toString() ?? '0') ?? 0;
    final coverUrl = book['coverUrl']?.toString();
    final bookId = book['id']?.toString() ?? '';
    final isBookmarked = _bookmarkedIds.contains(bookId);
    final likeCount = int.tryParse(book['likeCount']?.toString() ?? '0') ?? 0;
    final dislikeCount = int.tryParse(book['dislikeCount']?.toString() ?? '0') ?? 0;
    final totalVotes = likeCount + dislikeCount;
    final likePercent = totalVotes > 0 ? ((likeCount / totalVotes) * 100).round() : 100;
    final colors = [const Color(0xFF1E3A8A), const Color(0xFF065F46), const Color(0xFF4C1D95), const Color(0xFF9A3412), const Color(0xFF991B1B)];

    final isDark = Theme.of(context).brightness == Brightness.dark;
    return GestureDetector(
      onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => BookDetailScreen(book: Map<String, dynamic>.from(book)))).then((_) => _loadData()),
      child: TweenAnimationBuilder<double>(
        tween: Tween(begin: 0, end: 1), duration: Duration(milliseconds: 400 + index * 100), curve: Curves.easeOutCubic,
        builder: (_, v, child) => Opacity(opacity: v, child: Transform.translate(offset: Offset(30 * (1 - v), 0), child: child)),
        child: Container(
          width: 130, margin: const EdgeInsets.only(right: 14),
          decoration: BoxDecoration(
            color: cardBg, borderRadius: BorderRadius.circular(18),
            border: Border.all(color: isDark ? Colors.white10 : const Color(0xFFE0E7FF)),
            boxShadow: [BoxShadow(color: primaryColor.withValues(alpha: 0.06), blurRadius: 16, offset: const Offset(0, 4))],
          ),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            // ── Cover Image (2:3 ratio) ──
            Stack(children: [
              AspectRatio(
                aspectRatio: 2 / 3,
                child: Container(
                  width: double.infinity,
                  decoration: const BoxDecoration(borderRadius: BorderRadius.vertical(top: Radius.circular(18))),
                  clipBehavior: Clip.antiAlias,
                  child: coverUrl != null && coverUrl.isNotEmpty
                    ? CachedNetworkImage(imageUrl: coverUrl, fit: BoxFit.cover,   errorWidget: (context, url, error) => _coverFallback(title, colors))
                    : _coverFallback(title, colors),
                ),
              ),
              // Bookmark button
              Positioned(top: 8, right: 8, child: GestureDetector(
                onTap: () => _toggleBookmark(bookId),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 200),
                  width: 30, height: 30,
                  decoration: BoxDecoration(
                    color: isBookmarked ? primaryColor : Colors.white.withValues(alpha: 0.92),
                    shape: BoxShape.circle,
                    boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.08), blurRadius: 6)]),
                  child: Icon(
                    isBookmarked ? Icons.bookmark_rounded : Icons.bookmark_border_rounded,
                    size: 16, color: isBookmarked ? Colors.white : const Color(0xFF94A3B8),
                  ),
                ),
              )),
              // Like badge
              Positioned(bottom: 8, left: 8, child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(color: Colors.black.withValues(alpha: 0.6), borderRadius: BorderRadius.circular(8)),
                child: Row(mainAxisSize: MainAxisSize.min, children: [
                  const Icon(Icons.thumb_up_rounded, size: 10, color: Color(0xFF4ADE80)),
                  const SizedBox(width: 3),
                  Text('$likePercent%', style: GoogleFonts.lexend(fontSize: 9, fontWeight: FontWeight.w700, color: Colors.white)),
                ]),
              )),
            ]),
            // ── Info Section ──
            Expanded(child: Padding(
              padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                // Title + Author
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(title, maxLines: 2, overflow: TextOverflow.ellipsis, style: GoogleFonts.lexend(fontSize: 12, fontWeight: FontWeight.w700, color: slate900, height: 1.25)),
                  const SizedBox(height: 2),
                  Text(author, maxLines: 1, overflow: TextOverflow.ellipsis, style: GoogleFonts.lexend(fontSize: 10, color: slate500)),
                ]),
                // Rating + View
                Row(children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 3),
                    decoration: BoxDecoration(color: const Color(0xFFFEF3C7), borderRadius: BorderRadius.circular(6)),
                    child: Row(mainAxisSize: MainAxisSize.min, children: [
                      const Icon(Icons.star_rounded, size: 12, color: Color(0xFFF59E0B)),
                      const SizedBox(width: 2),
                      Text(rating == 0 ? 'N/A' : rating.toStringAsFixed(1), style: GoogleFonts.lexend(fontSize: 10, fontWeight: FontWeight.w700, color: const Color(0xFFB45309))),
                    ]),
                  ),
                  const Spacer(),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
                    decoration: BoxDecoration(color: primaryColor, borderRadius: BorderRadius.circular(8)),
                    child: Text('View', style: GoogleFonts.lexend(fontSize: 10, fontWeight: FontWeight.w700, color: Colors.white)),
                  ),
                ]),
              ]),
            )),
          ]),
        ),
      ),
    );
  }

  Widget _coverFallback(String title, List<Color> colors) {
    return Container(
      color: colors[title.length % colors.length],
      child: Center(child: Padding(padding: const EdgeInsets.all(8),
        child: Text(title, textAlign: TextAlign.center, style: GoogleFonts.lexend(fontSize: 10, fontWeight: FontWeight.w700, color: Colors.white70)))),
    );
  }

  // ── Top Contributors Section ──
  Widget _buildTopUploadersSection(Color cardBg, Color slate900, Color slate500, Color slate200) {
    if (_isLoadingContributors) {
      return const SliverToBoxAdapter(
        child: Padding(
          padding: EdgeInsets.all(40),
          child: Center(child: CircularProgressIndicator(color: primaryColor)),
        ),
      );
    }
    
    if (_contributors.isEmpty) {
      return const SliverToBoxAdapter(child: SizedBox.shrink());
    }

    return SliverToBoxAdapter(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 24, 20, 16),
            child: Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF59E0B).withValues(alpha: 0.15),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: const Icon(Icons.emoji_events_rounded, size: 18, color: Color(0xFFF59E0B)),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Top Contributors', style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.w800, color: slate900)),
                      Text('Leaderboard of top book uploaders', style: GoogleFonts.lexend(fontSize: 12, color: slate500)),
                    ],
                  ),
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20),
            child: Column(
              children: [
                ..._contributors.map((u) {
                  final isTop3 = (u['rank'] as int) <= 3;
                  final rankColors = [
                    const Color(0xFFFFB800), // Gold
                    const Color(0xFF94A3B8), // Silver
                    const Color(0xFFCD7F32), // Bronze
                  ];
                  final rankColor = isTop3 ? rankColors[(u['rank'] as int) - 1] : slate200;

                  return Container(
                    margin: const EdgeInsets.only(bottom: 12),
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                    decoration: BoxDecoration(
                      color: cardBg,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: isTop3 ? rankColor.withValues(alpha: 0.5) : (Theme.of(context).brightness == Brightness.dark ? Colors.white10 : const Color(0xFFF1F5F9))),
                      boxShadow: [
                        BoxShadow(
                          color: (isTop3 ? rankColor : slate900).withValues(alpha: 0.04),
                          blurRadius: 10,
                          offset: const Offset(0, 2),
                        )
                      ],
                    ),
                    child: Row(
                      children: [
                        // Rank Number or Trophy
                        SizedBox(
                          width: 32,
                          child: Center(
                            child: (u['rank'] as int) == 1
                                ? const Icon(Icons.workspace_premium_rounded, color: Color(0xFFFFB800), size: 28)
                                : Text(
                                    '#${u['rank']}',
                                    style: GoogleFonts.lexend(
                                      fontSize: 16,
                                      fontWeight: FontWeight.w800,
                                      color: isTop3 ? rankColor : const Color(0xFF94A3B8),
                                    ),
                                  ),
                          ),
                        ),
                        const SizedBox(width: 12),
                        // Avatar
                        CircleAvatar(
                          radius: 20,
                          backgroundColor: isTop3 ? rankColor.withValues(alpha: 0.1) : const Color(0xFFF8FAFC),
                          backgroundImage: u['profilePicture'] != null && u['profilePicture'].toString().isNotEmpty 
                              ? CachedNetworkImageProvider(u['profilePicture'])
                              : null,
                          child: u['profilePicture'] == null || u['profilePicture'].toString().isEmpty
                            ? Text(
                                (u['name'] as String).isNotEmpty ? (u['name'] as String).substring(0, 1).toUpperCase() : '?',
                                style: GoogleFonts.lexend(
                                  fontSize: 16,
                                  fontWeight: FontWeight.bold,
                                  color: isTop3 ? rankColor : slate900,
                                ),
                              )
                            : null,
                        ),
                        const SizedBox(width: 16),
                        // Name
                        Expanded(
                          child: Text(
                            u['name'] as String,
                            style: GoogleFonts.lexend(
                              fontSize: 14,
                              fontWeight: FontWeight.w700,
                              color: slate900,
                            ),
                          ),
                        ),
                        // Score/Books
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                          decoration: BoxDecoration(
                            color: isTop3 ? rankColor.withValues(alpha: 0.1) : const Color(0xFFF1F5F9),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(Icons.library_books_rounded, size: 12, color: isTop3 ? rankColor : slate500),
                              const SizedBox(width: 4),
                              Text(
                                '${u['books']}',
                                style: GoogleFonts.lexend(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w800,
                                  color: isTop3 ? rankColor : slate900,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  );
                }),

                // ── User's Own Rank Section ──
                Container(
                  margin: const EdgeInsets.only(top: 8, bottom: 20),
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    gradient: const LinearGradient(colors: [Color(0xFF4F46E5), Color(0xFF000AC3)]),
                    borderRadius: BorderRadius.circular(16),
                    boxShadow: [
                      BoxShadow(color: primaryColor.withValues(alpha: 0.25), blurRadius: 12, offset: const Offset(0, 4)),
                    ],
                  ),
                  child: Column(
                    children: [
                      Row(
                        children: [
                          Container(
                            padding: const EdgeInsets.all(10),
                            decoration: BoxDecoration(
                              color: Colors.white.withValues(alpha: 0.15),
                              shape: BoxShape.circle,
                            ),
                            child: const Icon(Icons.person_rounded, color: Colors.white, size: 20),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  _userRankData != null && _userRankData!['rank'] != null 
                                      ? 'Your Rank: #${_userRankData!['rank']}'
                                      : 'You are unranked',
                                  style: GoogleFonts.lexend(fontSize: 15, fontWeight: FontWeight.w800, color: Colors.white)
                                ),
                                Text(
                                  'You have uploaded ${_userRankData?['books'] ?? 0} books',
                                  style: GoogleFonts.lexend(fontSize: 11, color: Colors.white70)
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 16),
                      SizedBox(
                        width: double.infinity,
                        height: 44,
                        child: ElevatedButton.icon(
                          onPressed: _showUploadBookDialog,
                          style: ElevatedButton.styleFrom(
                            backgroundColor: Theme.of(context).brightness == Brightness.dark ? const Color(0xFF1E293B) : Colors.white,
                            foregroundColor: primaryColor,
                            elevation: 0,
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                          ),
                          icon: const Icon(Icons.cloud_upload_rounded, size: 18),
                          label: Text('Upload Book Now!', style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w800)),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  // ── Horizontal scroll section (with icon header) ──
  SliverToBoxAdapter _buildSection(IconData icon, String title, String subtitle, List<dynamic> books, Color accentColor, Color slate900, Color slate500, {VoidCallback? onShowAll}) {
    return SliverToBoxAdapter(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Padding(padding: const EdgeInsets.fromLTRB(20, 24, 20, 12), child: Row(children: [
        Container(
          padding: const EdgeInsets.all(7),
          decoration: BoxDecoration(color: accentColor.withValues(alpha: 0.1), borderRadius: BorderRadius.circular(10)),
          child: Icon(icon, size: 18, color: accentColor),
        ),
        const SizedBox(width: 10),
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(title, style: GoogleFonts.lexend(fontSize: 17, fontWeight: FontWeight.w800, color: slate900)),
          if (subtitle.trim().isNotEmpty) Text(subtitle, style: GoogleFonts.lexend(fontSize: 11, color: slate500)),
        ])),
        if (onShowAll != null)
          GestureDetector(
            onTap: onShowAll,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(
                color: Theme.of(context).brightness == Brightness.dark ? Colors.white10 : const Color(0xFFF1F5F9),
                borderRadius: BorderRadius.circular(20),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text('Show All', style: GoogleFonts.lexend(fontSize: 11, fontWeight: FontWeight.w700, color: slate500)),
                  const SizedBox(width: 2),
                  Icon(Icons.chevron_right_rounded, size: 14, color: slate500),
                ],
              ),
            ),
          ),
      ])),
      SizedBox(
        height: 300,
        child: ListView.builder(
          scrollDirection: Axis.horizontal, padding: const EdgeInsets.symmetric(horizontal: 20), clipBehavior: Clip.none,
          itemCount: books.length > 10 ? 10 : books.length,
          itemBuilder: (_, i) => _buildBookCard(books[i], index: i),
        ),
      ),
    ]));
  }

  // ── Grid section for editions ──
  SliverToBoxAdapter _buildGridSection(String title, String subtitle, List<dynamic> books, Color slate900, Color slate500, Color cardBg, {bool isOld = false, VoidCallback? onShowAll}) {
    return SliverToBoxAdapter(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Padding(padding: const EdgeInsets.fromLTRB(20, 24, 20, 12), child: Row(children: [
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(title, style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.w800, color: slate900)),
          Text(subtitle, style: GoogleFonts.lexend(fontSize: 12, color: slate500)),
        ])),
        if (onShowAll != null)
          GestureDetector(
            onTap: onShowAll,
            child: Container(
              margin: const EdgeInsets.only(right: 8),
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(
                color: Theme.of(context).brightness == Brightness.dark ? Colors.white10 : const Color(0xFFF1F5F9),
                borderRadius: BorderRadius.circular(20),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text('Show All', style: GoogleFonts.lexend(fontSize: 11, fontWeight: FontWeight.w700, color: slate500)),
                  const SizedBox(width: 2),
                  Icon(Icons.chevron_right_rounded, size: 14, color: slate500),
                ],
              ),
            ),
          ),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
          decoration: BoxDecoration(color: isOld ? const Color(0xFFFEF3C7) : const Color(0xFFE0E7FF), borderRadius: BorderRadius.circular(8)),
          child: Text(isOld ? '20 ⚡' : '25 ⚡', style: GoogleFonts.lexend(fontSize: 11, fontWeight: FontWeight.w700, color: isOld ? const Color(0xFFD97706) : primaryColor)),
        ),
      ])),
      Padding(
        padding: const EdgeInsets.symmetric(horizontal: 20),
        child: GridView.builder(
          shrinkWrap: true, physics: const NeverScrollableScrollPhysics(),
          gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(crossAxisCount: 2, crossAxisSpacing: 12, mainAxisSpacing: 12, childAspectRatio: 0.60),
          itemCount: books.length > 6 ? 6 : books.length,
          itemBuilder: (_, i) => _buildGridCard(books[i], cardBg, slate900, slate500, isOld: isOld),
        ),
      ),
    ]));
  }

  // ── Horizontal book card ──
  Widget _buildBookCard(dynamic book, {int index = 0}) {
    final title = book['title']?.toString() ?? 'Untitled';
    final author = book['author']?.toString() ?? '';
    final ratingVal = double.tryParse(book['rating']?.toString() ?? '0') ?? 0;
    final rating = ratingVal == 0 ? 'N/A' : ratingVal.toStringAsFixed(1);
    final coverUrl = book['coverUrl']?.toString();
    final colors = [const Color(0xFF1E3A8A), const Color(0xFF065F46), const Color(0xFF4C1D95), const Color(0xFF9A3412), const Color(0xFF991B1B), const Color(0xFF1D4ED8)];

    return GestureDetector(
      onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => BookDetailScreen(book: Map<String, dynamic>.from(book)))).then((_) => _loadData()),
      child: TweenAnimationBuilder<double>(
        tween: Tween(begin: 0, end: 1), duration: Duration(milliseconds: 400 + index * 80), curve: Curves.easeOutCubic,
        builder: (_, v, child) => Opacity(opacity: v, child: Transform.translate(offset: Offset(20 * (1 - v), 0), child: child)),
        child: Container(
          width: 120, margin: const EdgeInsets.only(right: 14),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            // Cover (9:16 ratio)
            AspectRatio(
              aspectRatio: 9 / 16,
              child: Container(
                decoration: BoxDecoration(borderRadius: BorderRadius.circular(14),
                  boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.1), blurRadius: 12, offset: const Offset(0, 6))]),
                clipBehavior: Clip.antiAlias,
                child: Stack(children: [
                Positioned.fill(
                  child: coverUrl != null && coverUrl.isNotEmpty
                    ? CachedNetworkImage(imageUrl: coverUrl, fit: BoxFit.cover,   errorWidget: (context, url, error) => Container(color: colors[title.length % colors.length],
                        child: Center(child: Padding(padding: const EdgeInsets.all(12), child: Text(title, textAlign: TextAlign.center, style: GoogleFonts.lexend(fontSize: 11, fontWeight: FontWeight.w700, color: Colors.white70))))))
                    : Container(color: colors[title.length % colors.length],
                        child: Center(child: Padding(padding: const EdgeInsets.all(12), child: Text(title, textAlign: TextAlign.center, style: GoogleFonts.lexend(fontSize: 11, fontWeight: FontWeight.w700, color: Colors.white70))))),
                ),
                // Rank badge for first 3 in popular
                if (index < 3)
                  Positioned(top: 8, left: 8, child: Container(
                    width: 28, height: 28,
                    decoration: BoxDecoration(color: [const Color(0xFFFBBF24), const Color(0xFFC0C0C0), const Color(0xFFCD7F32)][index], shape: BoxShape.circle),
                    child: Center(child: Text('#${index + 1}', style: GoogleFonts.lexend(fontSize: 10, fontWeight: FontWeight.w800, color: Colors.white))),
                  )),
              ]),
              ),
            ),
            const SizedBox(height: 8),
            Text(title, maxLines: 2, overflow: TextOverflow.ellipsis, style: GoogleFonts.lexend(fontSize: 12, fontWeight: FontWeight.w700, color: slate900, height: 1.2)),
            const SizedBox(height: 2),
            Text(author, maxLines: 1, overflow: TextOverflow.ellipsis, style: GoogleFonts.lexend(fontSize: 10, color: slate500)),
            Row(children: [
              const Icon(Icons.star_rounded, size: 14, color: Color(0xFFFBBF24)),
              const SizedBox(width: 2),
              Text(rating, style: GoogleFonts.lexend(fontSize: 11, fontWeight: FontWeight.w700, color: slate800)),
            ]),
          ]),
        ),
      ),
    );
  }

  // ── Grid card ──
  Widget _buildGridCard(dynamic book, Color cardBg, Color slate900, Color slate500, {bool isOld = false}) {
    final title = book['title']?.toString() ?? 'Untitled';
    final author = book['author']?.toString() ?? '';
    final ratingVal = double.tryParse(book['rating']?.toString() ?? '0') ?? 0;
    final rating = ratingVal == 0 ? 'N/A' : ratingVal.toStringAsFixed(1);
    final coverUrl = book['coverUrl']?.toString();
    final colors = [const Color(0xFF1E3A8A), const Color(0xFF065F46), const Color(0xFF4C1D95), const Color(0xFF9A3412), const Color(0xFF991B1B)];

    final isDark = Theme.of(context).brightness == Brightness.dark;
    return GestureDetector(
      onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => BookDetailScreen(book: Map<String, dynamic>.from(book)))).then((_) => _loadData()),
      child: Container(
        decoration: BoxDecoration(color: cardBg, borderRadius: BorderRadius.circular(16),
          border: Border.all(color: isOld ? const Color(0xFFFDE68A) : (isDark ? Colors.white10 : const Color(0xFFE0E7FF))),
          boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.04), blurRadius: 8, offset: const Offset(0, 2))]),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Expanded(
            flex: 3,
            child: Container(
              width: double.infinity,
              decoration: BoxDecoration(borderRadius: const BorderRadius.vertical(top: Radius.circular(16))),
              clipBehavior: Clip.antiAlias,
              child: Stack(children: [
                Positioned.fill(
                  child: coverUrl != null && coverUrl.isNotEmpty
                    ? CachedNetworkImage(imageUrl: coverUrl, fit: BoxFit.cover,   errorWidget: (context, url, error) => Container(color: colors[title.length % colors.length],
                        child: Center(child: Padding(padding: const EdgeInsets.all(8), child: Text(title, textAlign: TextAlign.center, style: GoogleFonts.lexend(fontSize: 10, fontWeight: FontWeight.w700, color: Colors.white70))))))
                    : Container(color: colors[title.length % colors.length],
                        child: Center(child: Padding(padding: const EdgeInsets.all(8), child: Text(title, textAlign: TextAlign.center, style: GoogleFonts.lexend(fontSize: 10, fontWeight: FontWeight.w700, color: Colors.white70))))),
                ),
                if (isOld)
                  Positioned(top: 6, right: 6, child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                    decoration: BoxDecoration(color: const Color(0xFFFBBF24).withValues(alpha: 0.9), borderRadius: BorderRadius.circular(6)),
                    child: Text('OLD', style: GoogleFonts.lexend(fontSize: 8, fontWeight: FontWeight.w800, color: Colors.white)),
                  )),
              ]),
            ),
          ),
          Expanded(
            flex: 2,
            child: Padding(padding: const EdgeInsets.all(10), child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
              Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(title, maxLines: 2, overflow: TextOverflow.ellipsis, style: GoogleFonts.lexend(fontSize: 12, fontWeight: FontWeight.w700, color: slate900, height: 1.2)),
                const SizedBox(height: 2),
                Text(author, maxLines: 1, overflow: TextOverflow.ellipsis, style: GoogleFonts.lexend(fontSize: 10, color: slate500)),
              ]),
              Row(children: [
                const Icon(Icons.star_rounded, size: 14, color: Color(0xFFFBBF24)),
                const SizedBox(width: 2),
                Text(rating, style: GoogleFonts.lexend(fontSize: 11, fontWeight: FontWeight.w700, color: slate800)),
                const Spacer(),
                Text(isOld ? '20⚡' : '25⚡', style: GoogleFonts.lexend(fontSize: 10, fontWeight: FontWeight.w700, color: primaryColor)),
              ]),
            ])),
          ),
        ]),
      ),
    );
  }

  void _showUploadBookDialog() {
    final titleCtrl = TextEditingController();
    final authorCtrl = TextEditingController();
    String category = 'JEE';
    String bookType = 'New Edition';
    String bookType2 = 'Study';
    String bookClass = '11th';
    PlatformFile? pickedPdf;
    PlatformFile? pickedCover;
    bool isUploading = false;

    final isDark = Theme.of(context).brightness == Brightness.dark;
    final sheetBg = isDark ? const Color(0xFF1E293B) : Colors.white;
    final slate800 = isDark ? Colors.white : const Color(0xFF1E293B);
    final slate500 = isDark ? Colors.white70 : const Color(0xFF64748B);
    final slate200 = isDark ? Colors.white10 : const Color(0xFFE2E8F0);
    final slate50 = isDark ? Colors.black.withValues(alpha: 0.2) : const Color(0xFFF8FAFC);

    showModalBottomSheet(
      context: context, isScrollControlled: true, backgroundColor: Colors.transparent,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheet) => Container(
          margin: const EdgeInsets.fromLTRB(12, 0, 12, 12),
          padding: EdgeInsets.fromLTRB(24, 20, 24, MediaQuery.of(ctx).viewInsets.bottom + 24),
          decoration: BoxDecoration(color: sheetBg, borderRadius: BorderRadius.circular(28)),
          child: SingleChildScrollView(child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Center(child: Container(width: 40, height: 4, margin: const EdgeInsets.only(bottom: 20), decoration: BoxDecoration(color: slate200, borderRadius: BorderRadius.circular(2)))),
            // Header
            Row(children: [
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(colors: [Color(0xFF4F46E5), Color(0xFF000AC3)]),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Icon(Icons.upload_file_rounded, color: Colors.white, size: 22),
              ),
              const SizedBox(width: 12),
              Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('Upload Book', style: GoogleFonts.lexend(fontSize: 20, fontWeight: FontWeight.w800, color: slate800)),
                Text('Submit for admin approval', style: GoogleFonts.lexend(fontSize: 12, color: slate500)),
              ]),
            ]),
            const SizedBox(height: 16),
            // 25 EXP Reward Banner
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: const Color(0xFFFEF3C7),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: const Color(0xFFFBBF24).withValues(alpha: 0.6)),
              ),
              child: Row(children: [
                const Icon(Icons.bolt_rounded, color: Color(0xFFD97706), size: 20),
                const SizedBox(width: 10),
                Expanded(child: RichText(text: TextSpan(
                  style: GoogleFonts.lexend(fontSize: 12, color: const Color(0xFF92400E)),
                  children: const [
                    TextSpan(text: 'Earn ', style: TextStyle(fontWeight: FontWeight.w500)),
                    TextSpan(text: '+25 EXP', style: TextStyle(fontWeight: FontWeight.w800)),
                    TextSpan(text: ' when admin approves your book!', style: TextStyle(fontWeight: FontWeight.w500)),
                  ],
                ))),
              ]),
            ),
            const SizedBox(height: 20),
            _sheetField('Book Title', 'e.g. Concepts of Physics', titleCtrl, Icons.book_outlined),
            const SizedBox(height: 14),
            _sheetField('Author', 'e.g. H.C. Verma', authorCtrl, Icons.person_outline),
            const SizedBox(height: 14),
            // PDF Picker
            Row(children: [
              Text('PDF File *', style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w600, color: slate800)),
              const Spacer(),
              Text('Max 50 MB', style: GoogleFonts.lexend(fontSize: 11, fontWeight: FontWeight.w500, color: const Color(0xFF94A3B8))),
            ]),
            const SizedBox(height: 8),
            GestureDetector(
              onTap: () async {
                final result = await FilePicker.pickFiles(
                  type: FileType.custom,
                  allowedExtensions: ['pdf'],
                  withData: false,
                  withReadStream: true,
                );
                if (result != null) {
                  final file = result.files.first;
                  final sizeMB = (file.size / (1024 * 1024));
                  if (sizeMB > 50) {
                    if (mounted) AppToast.show(context, 'PDF file is too large (${sizeMB.toStringAsFixed(1)} MB). Maximum allowed size is 50 MB.', type: ToastType.error);
                    return;
                  }
                  setSheet(() => pickedPdf = file);
                }
              },
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 200),
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                decoration: BoxDecoration(
                  color: pickedPdf != null ? const Color(0xFFF0FDF4) : slate50,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: pickedPdf != null ? const Color(0xFF059669) : slate200, width: pickedPdf != null ? 1.5 : 1),
                ),
                child: Row(children: [
                  Icon(pickedPdf != null ? Icons.picture_as_pdf_rounded : Icons.upload_file_rounded, size: 20, color: pickedPdf != null ? const Color(0xFF059669) : slate500),
                  const SizedBox(width: 12),
                  Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
                    Text(
                      pickedPdf != null ? pickedPdf!.name : 'Tap to select PDF file',
                      style: GoogleFonts.lexend(fontSize: 13, color: pickedPdf != null ? const Color(0xFF059669) : slate500, fontWeight: pickedPdf != null ? FontWeight.w600 : FontWeight.w400),
                      overflow: TextOverflow.ellipsis,
                    ),
                    if (pickedPdf != null)
                      Text('${(pickedPdf!.size / (1024 * 1024)).toStringAsFixed(1)} MB', style: GoogleFonts.lexend(fontSize: 10, color: const Color(0xFF059669))),
                  ])),
                  if (pickedPdf != null)
                    GestureDetector(onTap: () => setSheet(() => pickedPdf = null), child: const Icon(Icons.close_rounded, size: 18, color: Color(0xFF059669))),
                ]),
              ),
            ),
            const SizedBox(height: 14),
            // Cover Image Picker
            Row(children: [
              Text('Cover Image (optional)', style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w600, color: slate800)),
              const Spacer(),
              Text('Max 15 MB', style: GoogleFonts.lexend(fontSize: 11, fontWeight: FontWeight.w500, color: const Color(0xFF94A3B8))),
            ]),
            const SizedBox(height: 8),
            GestureDetector(
              onTap: () async {
                final result = await FilePicker.pickFiles(type: FileType.image, withData: false, withReadStream: true);
                if (result != null) {
                  final file = result.files.first;
                  final sizeMB = (file.size / (1024 * 1024));
                  if (sizeMB > 15) {
                    if (mounted) AppToast.show(context, 'Cover image is too large (${sizeMB.toStringAsFixed(1)} MB). Maximum allowed size is 15 MB.', type: ToastType.error);
                    return;
                  }
                  setSheet(() => pickedCover = file);
                }
              },
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 200),
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                decoration: BoxDecoration(
                  color: pickedCover != null ? const Color(0xFFEFF6FF) : slate50,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: pickedCover != null ? primaryColor : slate200, width: pickedCover != null ? 1.5 : 1),
                ),
                child: Row(children: [
                  Icon(pickedCover != null ? Icons.image_rounded : Icons.add_photo_alternate_outlined, size: 20, color: pickedCover != null ? primaryColor : slate500),
                  const SizedBox(width: 12),
                  Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
                    Text(
                      pickedCover != null ? pickedCover!.name : 'Tap to select cover image',
                      style: GoogleFonts.lexend(fontSize: 13, color: pickedCover != null ? primaryColor : slate500, fontWeight: pickedCover != null ? FontWeight.w600 : FontWeight.w400),
                      overflow: TextOverflow.ellipsis,
                    ),
                    if (pickedCover != null)
                      Text('${(pickedCover!.size / (1024 * 1024)).toStringAsFixed(1)} MB', style: GoogleFonts.lexend(fontSize: 10, color: primaryColor)),
                  ])),
                  if (pickedCover != null)
                    GestureDetector(onTap: () => setSheet(() => pickedCover = null), child: Icon(Icons.close_rounded, size: 18, color: primaryColor)),
                ]),
              ),
            ),
            const SizedBox(height: 14),
            // Category chips
            Text('Category', style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w600, color: slate800)),
            const SizedBox(height: 8),
            Wrap(spacing: 8, runSpacing: 8, children: categories.where((c) => c != 'All').map((c) {
              final sel = category == c;
              return GestureDetector(
                onTap: () => setSheet(() => category = c),
                child: AnimatedContainer(duration: const Duration(milliseconds: 200),
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                  decoration: BoxDecoration(color: sel ? primaryColor : Colors.white, borderRadius: BorderRadius.circular(20), border: Border.all(color: sel ? primaryColor : slate200)),
                  child: Text(c, style: GoogleFonts.lexend(fontSize: 12, fontWeight: FontWeight.w600, color: sel ? Colors.white : slate500)),
                ),
              );
            }).toList()),
            const SizedBox(height: 14),
            // Edition
            Text('Edition', style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w600, color: slate800)),
            const SizedBox(height: 8),
            Row(children: ['New Edition', 'Old Edition'].map((v) {
              final sel = bookType == v;
              return Padding(
                padding: const EdgeInsets.only(right: 8),
                child: GestureDetector(
                  onTap: () => setSheet(() => bookType = v),
                  child: AnimatedContainer(duration: const Duration(milliseconds: 200),
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 9),
                    decoration: BoxDecoration(
                      color: sel ? primaryColor : Colors.white,
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(color: sel ? primaryColor : slate200, width: sel ? 1.5 : 1),
                    ),
                    child: Row(mainAxisSize: MainAxisSize.min, children: [
                      Icon(sel ? Icons.check_circle_rounded : (v == 'New Edition' ? Icons.auto_awesome_rounded : Icons.history_rounded), size: 14, color: sel ? Colors.white : slate500),
                      const SizedBox(width: 6),
                      Text(v, style: GoogleFonts.lexend(fontSize: 12, fontWeight: FontWeight.w600, color: sel ? Colors.white : slate500)),
                    ]),
                  ),
                ),
              );
            }).toList()),
            const SizedBox(height: 14),
            // Sub Type
            Text('Sub Type', style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w600, color: slate800)),
            const SizedBox(height: 8),
            Wrap(spacing: 8, runSpacing: 8, children: ['Study', 'Entertainment', 'Comic', 'Notes', 'Other'].map((v) {
              final sel = bookType2 == v;
              final icons = {'Study': Icons.menu_book_rounded, 'Entertainment': Icons.movie_filter_rounded, 'Comic': Icons.auto_stories_rounded, 'Notes': Icons.note_alt_rounded, 'Other': Icons.more_horiz_rounded};
              return GestureDetector(
                onTap: () => setSheet(() => bookType2 = v),
                child: AnimatedContainer(duration: const Duration(milliseconds: 200),
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                  decoration: BoxDecoration(
                    color: sel ? primaryColor : Colors.white,
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: sel ? primaryColor : slate200, width: sel ? 1.5 : 1),
                  ),
                  child: Row(mainAxisSize: MainAxisSize.min, children: [
                    Icon(icons[v] ?? Icons.category_rounded, size: 14, color: sel ? Colors.white : slate500),
                    const SizedBox(width: 6),
                    Text(v, style: GoogleFonts.lexend(fontSize: 12, fontWeight: FontWeight.w600, color: sel ? Colors.white : slate500)),
                  ]),
                ),
              );
            }).toList()),
            const SizedBox(height: 14),
            // Class
            Text('Class', style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w600, color: slate800)),
            const SizedBox(height: 8),
            Wrap(spacing: 8, runSpacing: 8, children: ['6th', '7th', '8th', '9th', '10th', '11th', '12th', 'Dropper'].map((c) {
              final sel = bookClass == c;
              return GestureDetector(
                onTap: () => setSheet(() => bookClass = c),
                child: AnimatedContainer(duration: const Duration(milliseconds: 200),
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                  decoration: BoxDecoration(color: sel ? primaryColor : Colors.white, borderRadius: BorderRadius.circular(20), border: Border.all(color: sel ? primaryColor : slate200, width: sel ? 1.5 : 1)),
                  child: Text(c, style: GoogleFonts.lexend(fontSize: 12, fontWeight: FontWeight.w600, color: sel ? Colors.white : slate500)),
                ),
              );
            }).toList()),
            const SizedBox(height: 24),
            SizedBox(height: 52, child: ElevatedButton(
              onPressed: isUploading ? null : () async {
                if (titleCtrl.text.trim().isEmpty || authorCtrl.text.trim().isEmpty) {
                  AppToast.show(context, 'Title and Author are required', type: ToastType.warning);
                  return;
                }
                if (pickedPdf == null) {
                  AppToast.show(context, 'Please select a PDF file', type: ToastType.warning);
                  return;
                }
                setSheet(() => isUploading = true);
                try {
                  String fileUrl = '';
                  String? coverUrl;
                  final supabase = Supabase.instance.client;
                  final userId = FirebaseAuth.instance.currentUser?.uid ?? 'anonymous';
                  final timestamp = DateTime.now().millisecondsSinceEpoch;
                  final pdfPath = '$userId/$timestamp.pdf';
                  final pdfBytes = await pickedPdf!.readStream!.fold<List<int>>([], (prev, chunk) => prev..addAll(chunk));
                  // Validate PDF size (50 MB max)
                  final pdfSizeMB = pdfBytes.length / (1024 * 1024);
                  if (pdfSizeMB > 50) {
                    setSheet(() => isUploading = false);
                    if (mounted) AppToast.show(context, 'PDF file exceeds 50 MB limit (${pdfSizeMB.toStringAsFixed(1)} MB)', type: ToastType.error);
                    return;
                  }
                  await supabase.storage.from('books').uploadBinary(
                    pdfPath, Uint8List.fromList(pdfBytes),
                    fileOptions: const FileOptions(contentType: 'application/pdf', upsert: true),
                  );
                  fileUrl = supabase.storage.from('books').getPublicUrl(pdfPath);
                  if (pickedCover != null) {
                    final ext = pickedCover!.name.split('.').last.toLowerCase();
                    final coverPath = '$userId/$timestamp.$ext';
                    final coverBytes = await pickedCover!.readStream!.fold<List<int>>([], (prev, chunk) => prev..addAll(chunk));
                    // Validate cover size (15 MB max)
                    final coverSizeMB = coverBytes.length / (1024 * 1024);
                    if (coverSizeMB > 15) {
                      setSheet(() => isUploading = false);
                      if (mounted) AppToast.show(context, 'Cover image exceeds 15 MB limit (${coverSizeMB.toStringAsFixed(1)} MB)', type: ToastType.error);
                      return;
                    }
                    final mimeType = const {'jpg': 'image/jpeg', 'jpeg': 'image/jpeg', 'png': 'image/png', 'webp': 'image/webp', 'gif': 'image/gif'}[ext] ?? 'image/$ext';
                    await supabase.storage.from('cover_image').uploadBinary(
                      coverPath, Uint8List.fromList(coverBytes),
                      fileOptions: FileOptions(contentType: mimeType, upsert: true),
                    );
                    coverUrl = supabase.storage.from('cover_image').getPublicUrl(coverPath);
                  }
                  final currentUserId = FirebaseAuth.instance.currentUser?.uid ?? '';
                  await ApiService.createBook({'title': titleCtrl.text.trim(), 'author': authorCtrl.text.trim(), 'category': category, 'bookType': bookType, 'bookType2': bookType2, 'class': bookClass, 'fileUrl': fileUrl, 'coverUrl': coverUrl ?? '', 'rating': '5.0', 'downloads': '0', 'source': 'user', 'uploadedBy': currentUserId});
                  if (!ctx.mounted) return;
                  Navigator.pop(ctx);
                  if (mounted) {
                    ApiService.clearCache(); _loadData(); StreakService.recordBookUpload();
                    AppToast.show(context, 'Book submitted! You will earn 25 EXP after admin approval.', type: ToastType.success);
                  }
                } on StorageException catch (e) {
                  setSheet(() => isUploading = false);
                  String msg = 'Upload failed';
                  if (e.statusCode == '404' || e.message.contains('not found')) {
                    msg = 'Storage bucket not found. Please contact support.';
                  } else if (e.statusCode == '413' || e.message.contains('too large') || e.message.contains('size')) {
                    msg = 'File is too large. PDF max: 50 MB, Cover max: 15 MB.';
                  } else if (e.statusCode == '403') {
                    msg = 'Permission denied. Please login and try again.';
                  } else {
                    msg = 'Upload failed: ${e.message}';
                  }
                  if (mounted) AppToast.show(context, msg, type: ToastType.error);
                } catch (e) {
                  setSheet(() => isUploading = false);
                  String msg = e.toString();
                  if (msg.contains('SocketException') || msg.contains('Connection')) {
                    msg = 'No internet connection. Please check your network and try again.';
                  } else if (msg.length > 100) {
                    msg = 'Upload failed. Please try again later.';
                  } else {
                    msg = 'Upload failed: $msg';
                  }
                  if (mounted) AppToast.show(context, msg, type: ToastType.error);
                }
              },
              style: ElevatedButton.styleFrom(backgroundColor: primaryColor, disabledBackgroundColor: slate200, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)), elevation: 0),
              child: isUploading
                ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white))
                : Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                    const Icon(Icons.upload_rounded, color: Colors.white, size: 20),
                    const SizedBox(width: 8),
                    Text('Submit Book', style: GoogleFonts.lexend(fontSize: 15, fontWeight: FontWeight.w700, color: Colors.white)),
                  ]),
            )),
          ])),
        ),
      ),
    );
  }

  Widget _sheetField(String label, String hint, TextEditingController ctrl, IconData icon) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final slate800 = isDark ? Colors.white : const Color(0xFF1E293B);
    final slate500 = isDark ? Colors.white70 : const Color(0xFF64748B);
    final slate200 = isDark ? Colors.white10 : const Color(0xFFE2E8F0);
    final slate50 = isDark ? Colors.black.withValues(alpha: 0.2) : const Color(0xFFF8FAFC);

    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text(label, style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w600, color: slate800)),
      const SizedBox(height: 6),
      TextField(controller: ctrl, style: GoogleFonts.lexend(fontSize: 14, color: slate800),
        decoration: InputDecoration(hintText: hint, hintStyle: GoogleFonts.lexend(color: const Color(0xFF94A3B8)),
          prefixIcon: Icon(icon, size: 20, color: slate500), filled: true, fillColor: slate50,
          border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: slate200)),
          enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: slate200)),
          focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: primaryColor, width: 1.5)),
          contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14))),
    ]);
  }
}

// ══════════════════════════════════════════════════
// Flipkart-style Persistent Category Bar Delegate
// ══════════════════════════════════════════════════
class _CategoryBarDelegate extends SliverPersistentHeaderDelegate {
  final String selectedCategory;
  final ValueChanged<String> onCategorySelected;

  _CategoryBarDelegate({required this.selectedCategory, required this.onCategorySelected});

  static const _categories = [
    {'name': 'All',         'icon': Icons.auto_awesome_rounded,    'color': Color(0xFF4F46E5)},
    {'name': 'JEE',         'icon': Icons.science_rounded,          'color': Color(0xFF0891B2)},
    {'name': 'NEET',        'icon': Icons.biotech_rounded,          'color': Color(0xFF059669)},
    {'name': 'Boards',      'icon': Icons.school_rounded,           'color': Color(0xFFD97706)},
    {'name': 'Class 11-12', 'icon': Icons.class_rounded,            'color': Color(0xFF7C3AED)},
    {'name': 'Class 9-10',  'icon': Icons.menu_book_rounded,        'color': Color(0xFFDB2777)},
    {'name': 'Foundation',  'icon': Icons.foundation_rounded,       'color': Color(0xFF0E7490)},
  ];

  @override
  double get maxExtent => 88;
  @override
  double get minExtent => 88;

  @override
  Widget build(BuildContext context, double shrinkOffset, bool overlapsContent) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bgColor = isDark ? const Color(0xFF1E293B) : Colors.white;
    final itemBg = isDark ? Colors.white.withValues(alpha: 0.05) : const Color(0xFFF8FAFC);
    final borderColor = isDark ? Colors.white10 : const Color(0xFFE2E8F0);
    final dividerColor = isDark ? Colors.white10 : const Color(0xFFF1F5F9);
    final unselectedLabel = isDark ? Colors.white38 : const Color(0xFF64748B);

    return Container(
      color: bgColor,
      child: Column(children: [
        Expanded(
          child: SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 8),
            child: Row(
              children: _categories.map((cat) {
                final name = cat['name'] as String;
                final icon = cat['icon'] as IconData;
                final color = cat['color'] as Color;
                final sel = name == selectedCategory;
                return GestureDetector(
                  onTap: () => onCategorySelected(name),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 200),
                    width: 72,
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                      AnimatedContainer(
                        duration: const Duration(milliseconds: 200),
                        width: 44, height: 44,
                        decoration: BoxDecoration(
                          color: sel ? color.withValues(alpha: 0.12) : itemBg,
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: sel ? color : borderColor, width: sel ? 1.5 : 1),
                        ),
                        child: Icon(icon, size: 22, color: sel ? color : const Color(0xFF94A3B8)),
                      ),
                      const SizedBox(height: 4),
                      Text(name, style: GoogleFonts.lexend(
                        fontSize: 9, fontWeight: sel ? FontWeight.w700 : FontWeight.w500,
                        color: sel ? color : unselectedLabel,
                      ), maxLines: 1, overflow: TextOverflow.ellipsis),
                      // Selection indicator
                      AnimatedContainer(
                        duration: const Duration(milliseconds: 200),
                        margin: const EdgeInsets.only(top: 2),
                        height: 2.5, width: sel ? 20 : 0,
                        decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(2)),
                      ),
                    ]),
                  ),
                );
              }).toList(),
            ),
          ),
        ),
        Container(height: 1, color: dividerColor),
      ]),
    );
  }

  @override
  bool shouldRebuild(covariant _CategoryBarDelegate oldDelegate) =>
      selectedCategory != oldDelegate.selectedCategory;
}
