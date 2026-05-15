import "package:cached_network_image/cached_network_image.dart";
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'api_service.dart';
import 'book_detail_screen.dart';

const Color _primary = Color(0xFF000AC3);
const Color _slate900 = Color(0xFF0F172A);
const Color _slate500 = Color(0xFF64748B);
const Color _slate200 = Color(0xFFE2E8F0);
const Color _bgLight = Color(0xFFF8FAFC);

class AllContributionsScreen extends StatefulWidget {
  final String userId;
  const AllContributionsScreen({super.key, required this.userId});

  @override
  State<AllContributionsScreen> createState() => _AllContributionsScreenState();
}

class _AllContributionsScreenState extends State<AllContributionsScreen> {
  List<dynamic> _books = [];
  bool _isLoading = true;
  String _filter = 'all'; // all, approved, pending

  @override
  void initState() {
    super.initState();
    _loadBooks();
  }

  Future<void> _loadBooks() async {
    setState(() => _isLoading = true);
    try {
      final books = await ApiService.getUserContributions(widget.userId);
      if (mounted) {
        setState(() {
          _books = books;
          _isLoading = false;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  List<dynamic> get _filteredBooks {
    if (_filter == 'all') return _books;
    return _books.where((b) => b['status'] == _filter).toList();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final slate900 = isDark ? Colors.white : const Color(0xFF0F172A);
    final slate500 = isDark ? Colors.white70 : const Color(0xFF64748B);
    final slate200 = isDark ? Colors.white12 : const Color(0xFFE2E8F0);
    final cardBg = isDark ? const Color(0xFF1E293B) : Colors.white;

    final approved = _books.where((b) => b['status'] == 'approved').length;
    final pending = _books.where((b) => b['status'] == 'pending').length;

    return Scaffold(
      appBar: AppBar(
        elevation: 0,
        scrolledUnderElevation: 1,
        leading: IconButton(
          icon: Icon(Icons.arrow_back_ios_new, size: 18, color: slate900),
          onPressed: () => Navigator.pop(context),
        ),
        title: Text(
          'Your Contributions',
          style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.w700, color: slate900),
        ),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Container(height: 1, color: slate200.withValues(alpha: 0.5)),
        ),
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: _primary))
          : Column(
              children: [
                // Stats bar
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
                  color: isDark ? const Color(0xFF1E293B) : Colors.white,
                  child: Row(
                    children: [
                      _statChip('All', _books.length, _filter == 'all', () => setState(() => _filter = 'all')),
                      const SizedBox(width: 8),
                      _statChip('Approved', approved, _filter == 'approved', () => setState(() => _filter = 'approved')),
                      const SizedBox(width: 8),
                      _statChip('Pending', pending, _filter == 'pending', () => setState(() => _filter = 'pending')),
                    ],
                  ),
                ),

                // Books list
                Expanded(
                  child: _filteredBooks.isEmpty
                      ? Center(
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                      Icon(Icons.menu_book_rounded, size: 56, color: slate200),
                              const SizedBox(height: 12),
                              Text(
                                _filter == 'all' ? 'No contributions yet' : 'No $_filter books',
                        style: GoogleFonts.lexend(fontSize: 14, color: slate500),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                'Upload a book from the Books section to contribute!',
                        style: GoogleFonts.lexend(fontSize: 12, color: slate500.withValues(alpha: 0.7)),
                              ),
                            ],
                          ),
                        )
                      : RefreshIndicator(
                          onRefresh: _loadBooks,
                          color: _primary,
                          child: ListView.builder(
                            padding: const EdgeInsets.all(16),
                            itemCount: _filteredBooks.length,
                            itemBuilder: (context, i) => _buildBookCard(_filteredBooks[i]),
                          ),
                        ),
                ),
              ],
            ),
    );
  }

  Widget _statChip(String label, int count, bool active, VoidCallback onTap) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final slate500 = isDark ? Colors.white70 : const Color(0xFF64748B);
    final slate900 = isDark ? Colors.white : const Color(0xFF0F172A);
    final slate200 = isDark ? Colors.white12 : const Color(0xFFE2E8F0);

    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        decoration: BoxDecoration(
          color: active ? _primary : (isDark ? Colors.white.withValues(alpha: 0.05) : const Color(0xFFF1F5F9)),
          borderRadius: BorderRadius.circular(20),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(label, style: GoogleFonts.lexend(fontSize: 12, fontWeight: FontWeight.w600, color: active ? Colors.white : slate500)),
            const SizedBox(width: 6),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
              decoration: BoxDecoration(
                color: active ? Colors.white.withValues(alpha: 0.2) : slate200,
                borderRadius: BorderRadius.circular(10),
              ),
              child: Text('$count', style: GoogleFonts.lexend(fontSize: 10, fontWeight: FontWeight.w700, color: active ? Colors.white : slate900)),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildBookCard(dynamic book) {
    final title = book['title']?.toString() ?? 'Untitled';
    final author = book['author']?.toString() ?? '';
    final category = book['category']?.toString() ?? '';
    final status = book['status']?.toString() ?? 'pending';
    final coverUrl = book['coverUrl']?.toString();
    final downloads = book['downloads']?.toString() ?? '0';
    final isApproved = status == 'approved';

    final isDark = Theme.of(context).brightness == Brightness.dark;
    final slate900 = isDark ? Colors.white : const Color(0xFF0F172A);
    final slate500 = isDark ? Colors.white70 : const Color(0xFF64748B);
    final slate200 = isDark ? Colors.white12 : const Color(0xFFE2E8F0);
    final cardBg = isDark ? const Color(0xFF1E293B) : Colors.white;

    final coverColors = [
      const Color(0xFF1E3A8A), const Color(0xFF065F46),
      const Color(0xFF4C1D95), const Color(0xFF9A3412), const Color(0xFF991B1B),
    ];

    return GestureDetector(
      onTap: isApproved
          ? () => Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => BookDetailScreen(book: Map<String, dynamic>.from(book))),
              )
          : null,
      child: Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: cardBg,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: slate200.withValues(alpha: 0.7)),
          boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.03), blurRadius: 8, offset: const Offset(0, 2))],
        ),
        child: Row(
          children: [
            // Cover
            Container(
              width: 60,
              height: 80,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(10),
                boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.08), blurRadius: 6, offset: const Offset(0, 2))],
              ),
              clipBehavior: Clip.antiAlias,
              child: coverUrl != null && coverUrl.isNotEmpty
                  ? CachedNetworkImage(imageUrl: coverUrl, fit: BoxFit.cover,
                        errorWidget: (context, url, error) => Container(
                        color: coverColors[title.length % coverColors.length],
                        child: Center(child: Text(title.isNotEmpty ? title[0] : '?', style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.w800, color: Colors.white70))),
                      ))
                  : Container(
                      color: coverColors[title.length % coverColors.length],
                      child: Center(child: Text(title.isNotEmpty ? title[0] : '?', style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.w800, color: Colors.white70))),
                    ),
            ),
            const SizedBox(width: 14),

            // Details
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, maxLines: 2, overflow: TextOverflow.ellipsis,
                      style: GoogleFonts.lexend(fontSize: 14, fontWeight: FontWeight.w700, color: slate900, height: 1.2)),
                  const SizedBox(height: 3),
                  if (author.isNotEmpty)
                    Text(author, maxLines: 1, overflow: TextOverflow.ellipsis,
                        style: GoogleFonts.lexend(fontSize: 11, color: slate500)),
                  const SizedBox(height: 6),
                  Row(
                    children: [
                      // Status badge
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                        decoration: BoxDecoration(
                          color: isApproved ? const Color(0xFF22C55E).withValues(alpha: 0.1) : const Color(0xFFF59E0B).withValues(alpha: 0.1),
                          borderRadius: BorderRadius.circular(6),
                          border: Border.all(
                            color: isApproved ? const Color(0xFF22C55E).withValues(alpha: 0.3) : const Color(0xFFF59E0B).withValues(alpha: 0.3),
                          ),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              isApproved ? Icons.check_circle : Icons.pending,
                              size: 10,
                              color: isApproved ? const Color(0xFF22C55E) : const Color(0xFFF59E0B),
                            ),
                            const SizedBox(width: 4),
                            Text(
                              isApproved ? 'Approved' : 'Pending',
                              style: GoogleFonts.lexend(
                                fontSize: 10,
                                fontWeight: FontWeight.w600,
                                color: isApproved ? const Color(0xFF15803D) : const Color(0xFFD97706),
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 8),
                      if (category.isNotEmpty)
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: _primary.withValues(alpha: 0.06),
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: Text(category, style: GoogleFonts.lexend(fontSize: 10, fontWeight: FontWeight.w600, color: _primary)),
                        ),
                      const Spacer(),
                      if (isApproved) ...[
                        Icon(Icons.download_rounded, size: 12, color: slate500),
                        const SizedBox(width: 3),
                        Text(downloads, style: GoogleFonts.lexend(fontSize: 10, fontWeight: FontWeight.w600, color: slate500)),
                      ],
                    ],
                  ),
                ],
              ),
            ),

            if (isApproved)
              Padding(
                padding: const EdgeInsets.only(left: 8),
                child: Icon(Icons.arrow_forward_ios, size: 14, color: slate500),
              ),
          ],
        ),
      ),
    );
  }
}
