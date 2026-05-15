import "package:cached_network_image/cached_network_image.dart";
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'api_service.dart';
import 'book_detail_screen.dart';
import 'widgets/skeleton.dart';

const Color primaryColor = Color(0xFF000AC3);
const Color slate900 = Color(0xFF0F172A);
const Color slate800 = Color(0xFF1E293B);
const Color slate500 = Color(0xFF64748B);
const Color slate200 = Color(0xFFE2E8F0);
const Color slate50 = Color(0xFFF8FAFC);

class ViewAllBooksScreen extends StatefulWidget {
  final String title;
  final String filterMode;
  final String userCategory;
  final String userClass;

  const ViewAllBooksScreen({
    super.key,
    required this.title,
    required this.filterMode,
    this.userCategory = '',
    this.userClass = '',
  });

  @override
  State<ViewAllBooksScreen> createState() => _ViewAllBooksScreenState();
}

class _ViewAllBooksScreenState extends State<ViewAllBooksScreen> {
  List<dynamic> _allBooks = [];
  List<dynamic> _filteredBooks = [];
  bool _isLoading = true;
  String _error = '';

  @override
  void initState() {
    super.initState();
    _loadBooks();
  }

  Future<void> _loadBooks() async {
    try {
      final books = await ApiService.getBooks(forceRefresh: true);
      
      // Apply local filtering based on filterMode
      List<dynamic> result = [];
      
      switch (widget.filterMode) {
        case 'forYou':
          result = books.where((b) {
            final bClass = b['class']?.toString().trim() ?? '';
            final bCategory = b['category']?.toString().trim() ?? '';
            final uClass = widget.userClass.trim();
            final uCategory = widget.userCategory.trim();
            final matchClass = uClass.isNotEmpty && bClass == uClass;
            final matchCategory = uCategory.isNotEmpty && bCategory == uCategory;
            return matchClass && matchCategory;
          }).toList();
          break;
        case 'popular':
          result = List.from(books)..sort((a, b) => (int.tryParse(b['downloads']?.toString() ?? '0') ?? 0)
              .compareTo(int.tryParse(a['downloads']?.toString() ?? '0') ?? 0));
          break;
        case 'newArrivals':
          result = books; // Assuming API returns them newest first
          break;
        case 'newEdition':
          result = books.where((b) => b['bookType'] == 'New Edition').toList();
          break;
        case 'oldEdition':
          result = books.where((b) => b['bookType'] == 'Old Edition').toList();
          break;
        case 'moreForClass':
          result = books.where((b) {
            return widget.userClass.isNotEmpty && b['class'] == widget.userClass && b['category'] != widget.userCategory;
          }).toList();
          break;
        default:
          result = books;
      }

      setState(() {
        _allBooks = books;
        _filteredBooks = result;
        _isLoading = false;
      });
    } catch (e) {
      setState(() {
        _error = e.toString();
        _isLoading = false;
      });
    }
  }

  Widget _buildGridCard(Map<String, dynamic> book, {bool isOld = false}) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = isDark ? slate800 : Colors.white;
    final cardBorder = isDark ? Colors.white10 : slate200;
    final subBg = isDark ? Colors.white.withValues(alpha: 0.05) : slate50;
    final text900 = isDark ? Colors.white : slate900;
    final text500 = isDark ? Colors.white70 : slate500;

    final title = book['title']?.toString() ?? 'Unknown';
    final author = book['author']?.toString() ?? 'Unknown';
    final coverUrl = book['coverUrl']?.toString() ?? '';
    final rating = double.tryParse(book['rating']?.toString() ?? '0') ?? 0.0;

    return GestureDetector(
      onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => BookDetailScreen(book: book))),
      child: Container(
        decoration: BoxDecoration(
          color: cardBg,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: cardBorder),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: Stack(
                children: [
                  Container(
                    width: double.infinity,
                    decoration: BoxDecoration(
                      color: subBg,
                      borderRadius: const BorderRadius.vertical(top: Radius.circular(15)),
                    ),
                    child: coverUrl.isNotEmpty
                        ? ClipRRect(
                            borderRadius: const BorderRadius.vertical(top: Radius.circular(15)),
                            child: CachedNetworkImage(imageUrl: coverUrl, fit: BoxFit.cover,
                                  errorWidget: (context, url, error) => Center(child: Icon(Icons.book, color: isDark ? Colors.white24 : slate200, size: 40))),
                          )
                        : Center(child: Icon(Icons.book, color: isDark ? Colors.white24 : slate200, size: 40)),
                  ),
                  Positioned(
                    top: 8,
                    right: 8,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
                      decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.9), borderRadius: BorderRadius.circular(8)),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(Icons.star_rounded, size: 12, color: Color(0xFFF59E0B)),
                          const SizedBox(width: 2),
                          Text(rating.toStringAsFixed(1), style: GoogleFonts.lexend(fontSize: 10, fontWeight: FontWeight.w700, color: slate900)),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, maxLines: 1, overflow: TextOverflow.ellipsis, style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w700, color: text900)),
                  const SizedBox(height: 2),
                  Text(author, maxLines: 1, overflow: TextOverflow.ellipsis, style: GoogleFonts.lexend(fontSize: 11, color: text500)),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bgColor = isDark ? slate900 : slate50;
    final appBarBg = isDark ? slate800 : Colors.white;
    final text900 = isDark ? Colors.white : slate900;
    final text500 = isDark ? Colors.white70 : slate500;
    final dividerColor = isDark ? Colors.white10 : slate200;

    return Scaffold(
      backgroundColor: bgColor,
      appBar: AppBar(
        backgroundColor: appBarBg,
        elevation: 0,
        centerTitle: true,
        iconTheme: IconThemeData(color: text900),
        title: Text(
          widget.title,
          style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.w700, color: text900),
        ),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Container(color: dividerColor, height: 1),
        ),
      ),
      body: _isLoading
          ? _buildSkeletonGrid()
          : _error.isNotEmpty
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(20),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const Icon(Icons.error_outline_rounded, color: Colors.red, size: 48),
                        const SizedBox(height: 16),
                        Text(_error, textAlign: TextAlign.center, style: GoogleFonts.lexend(color: slate500)),
                        const SizedBox(height: 16),
                        ElevatedButton(
                          onPressed: _loadBooks,
                          style: ElevatedButton.styleFrom(backgroundColor: primaryColor),
                          child: Text('Retry', style: GoogleFonts.lexend(color: Colors.white)),
                        ),
                      ],
                    ),
                  ),
                )
              : _filteredBooks.isEmpty
                  ? Center(
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(Icons.library_books_outlined, color: isDark ? Colors.white12 : slate200, size: 64),
                          const SizedBox(height: 16),
                          Text('No books found', style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.w600, color: text900)),
                          const SizedBox(height: 8),
                          Text('Check back later for new additions.', style: GoogleFonts.lexend(color: text500)),
                        ],
                      ),
                    )
                  : GridView.builder(
                      padding: const EdgeInsets.all(20),
                      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                        crossAxisCount: 2,
                        crossAxisSpacing: 16,
                        mainAxisSpacing: 16,
                        childAspectRatio: 0.65,
                      ),
                      itemCount: _filteredBooks.length,
                      itemBuilder: (context, index) {
                        return _buildGridCard(
                          _filteredBooks[index] as Map<String, dynamic>,
                          isOld: widget.filterMode == 'oldEdition',
                        );
                      },
                    ),
    );
  }

  Widget _buildSkeletonGrid() {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = isDark ? slate800 : Colors.white;
    final cardBorder = isDark ? Colors.white10 : slate200;

    return GridView.builder(
      padding: const EdgeInsets.all(20),
      physics: const NeverScrollableScrollPhysics(),
      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: 2,
        crossAxisSpacing: 16,
        mainAxisSpacing: 16,
        childAspectRatio: 0.65,
      ),
      itemCount: 6,
      itemBuilder: (context, index) {
        return Container(
          decoration: BoxDecoration(
            color: cardBg,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: cardBorder),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Expanded(
                child: Skeleton(
                  width: double.infinity,
                  height: double.infinity,
                  borderRadius: 16,
                ),
              ),
              Padding(
                padding: const EdgeInsets.all(10),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Skeleton(height: 14, width: double.infinity),
                    const SizedBox(height: 6),
                    const Skeleton(height: 10, width: 80),
                  ],
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}
