import "package:cached_network_image/cached_network_image.dart";
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';
import 'api_service.dart';
import 'widgets/app_toast.dart';
import 'widgets/skeleton.dart';
import 'exp_service.dart';
import 'services/download_service.dart';
import 'pdf_viewer_screen.dart';

const Color _primary = Color(0xFF000AC3);
const Color _slate900 = Color(0xFF0F172A);
const Color _slate700 = Color(0xFF334155);
const Color _slate500 = Color(0xFF64748B);
const Color _slate200 = Color(0xFFE2E8F0);
const Color _slate100 = Color(0xFFF1F5F9);
const Color _slate50 = Color(0xFFF8FAFC);

class BookDetailScreen extends StatefulWidget {
  final Map<String, dynamic> book;
  const BookDetailScreen({super.key, required this.book});

  @override
  State<BookDetailScreen> createState() => _BookDetailScreenState();
}

class _BookDetailScreenState extends State<BookDetailScreen> with SingleTickerProviderStateMixin {
  late AnimationController _animCtrl;
  List<dynamic> _reviews = [];
  List<dynamic> _similarBooks = [];
  int _likeCount = 0;
  int _dislikeCount = 0;
  String? _userLikeType;
  bool _isBookmarked = false;
  bool _alreadyDownloaded = false; // Is purchased/unlocked on server
  bool _isLocallyDownloaded = false; // Is file on device
  int _userTotalExp = 0;
  bool _loadingDownload = false;
  double _downloadProgress = 0.0;
  bool _loadingLike = false;
  bool _isExpLoading = true;
  String? _userId;
  String? _userName;
  String? _serverFileUrl; // Added to store the URL from server

  Map<String, dynamic> get book => widget.book;
  String get _bookId => book['id']?.toString() ?? '';
  String get _title => book['title']?.toString() ?? 'Untitled';
  String get _author => book['author']?.toString() ?? 'Unknown';
  String get _category => book['category']?.toString() ?? '';
  String get _bookType => book['bookType']?.toString() ?? 'New Edition';
  String get _rating => book['rating']?.toString() ?? '0';
  String get _downloads => book['downloads']?.toString() ?? '0';
  String? get _coverUrl => book['coverUrl']?.toString();
  String? get _description => book['description']?.toString();
  int get _expCost => _bookType == 'Old Edition' ? 20 : 25;

  @override
  void initState() {
    super.initState();
    _animCtrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 600))..forward();
    final user = FirebaseAuth.instance.currentUser;
    _userId = user?.uid;
    _userName = user?.displayName ?? 'Student';
    
    // Load all data including EXP from server (single source of truth)
    _loadAllData();
  }

  @override
  void dispose() {
    _animCtrl.dispose();
    super.dispose();
  }

   Future<void> _loadAllData() async {
    if (_userId == null) return;
    final futures = await Future.wait([
      ApiService.getBookReviews(_bookId),
      ApiService.getBookLikeStatus(_bookId, _userId!),
      ApiService.checkBookDownload(bookId: _bookId, userId: _userId!),
      ApiService.checkBookmark(bookId: _bookId, userId: _userId!),
      ApiService.getBooks(),
      ExpService.getUserXp(_userId!), // Single source of truth for EXP
    ]);
    if (!mounted) return;
    setState(() {
      _reviews = futures[0] as List<dynamic>;
      final likeData = futures[1] as Map<String, dynamic>;
      _likeCount = likeData['likeCount'] ?? 0;
      _dislikeCount = likeData['dislikeCount'] ?? 0;
      _userLikeType = likeData['userLikeType'];
      
      final dlData = futures[2] as Map<String, dynamic>;
      _alreadyDownloaded = dlData['alreadyDownloaded'] ?? false;
      if (dlData['fileUrl'] != null) {
        _serverFileUrl = dlData['fileUrl'].toString();
      }
      
      _isBookmarked = futures[3] as bool;
      
      final allBooks = futures[4] as List<dynamic>;
      _similarBooks = allBooks.where((b) =>
        b['id'] != _bookId && (b['category'] == _category || b['class'] == book['class'])
      ).take(10).toList();

      // Use server EXP directly — no local fallback needed
      final expData = futures[5] as Map<String, dynamic>;
      final serverExp = expData['totalXp'] ?? 0;
      _userTotalExp = serverExp is int ? serverExp : (int.tryParse(serverExp.toString()) ?? 0);
      _isExpLoading = false;
    });

    // Check if file is available locally
    final isLocallyAvailable = await DownloadService().isDownloaded(_bookId);
    if (mounted) {
      setState(() => _isLocallyDownloaded = isLocallyAvailable);
    }
  }

  void _toggleLike(String type) {
    if (_userId == null || _loadingLike) return;
    HapticFeedback.lightImpact();
    
    final originalType = _userLikeType;
    final originalLikes = _likeCount;
    final originalDislikes = _dislikeCount;
    
    // Optimistic UI update
    setState(() {
      _loadingLike = true;
      if (_userLikeType == type) {
        _userLikeType = null;
        if (type == 'like') _likeCount--;
        if (type == 'dislike') _dislikeCount--;
      } else {
        if (_userLikeType == 'like') _likeCount--;
        if (_userLikeType == 'dislike') _dislikeCount--;
        _userLikeType = type;
        if (type == 'like') _likeCount++;
        if (type == 'dislike') _dislikeCount++;
      }
    });

    // Background API call
    ApiService.toggleBookLike(bookId: _bookId, userId: _userId!, type: type).then((result) {
      if (!mounted) return;
      setState(() {
        _loadingLike = false;
        if (result.isNotEmpty) {
          _likeCount = result['likeCount'] ?? _likeCount;
          _dislikeCount = result['dislikeCount'] ?? _dislikeCount;
        } else {
          // Revert on failure
          _userLikeType = originalType;
          _likeCount = originalLikes;
          _dislikeCount = originalDislikes;
        }
      });
    });
  }

  void _toggleBookmark() {
    if (_userId == null) return;
    HapticFeedback.lightImpact();
    
    final originalState = _isBookmarked;
    
    // Optimistic UI update
    setState(() => _isBookmarked = !_isBookmarked);
    
    // Background API call
    ApiService.toggleBookmark(bookId: _bookId, userId: _userId!).then((success) {
      if (!mounted) return;
      if (!success) {
        // Revert on failure
        setState(() => _isBookmarked = originalState);
      }
    });
  }

  Future<void> _handleDownload() async {
    if (_userId == null) return;
    
    if (_isLocallyDownloaded) {
      final localPath = await DownloadService().getLocalPath(_bookId);
      if (localPath != null && mounted) {
        Navigator.push(context, MaterialPageRoute(builder: (_) => PdfViewerScreen(
          pdfSource: localPath, 
          title: _title,
          isLocal: true,
        )));
      } else {
        // File missing? Reset state
        if (mounted) setState(() => _isLocallyDownloaded = false);
        _startFileDownload();
      }
      return;
    }

    if (_alreadyDownloaded) {
      // If unlocked on server but not local, download it
      _startFileDownload();
      return;
    }
    _showDownloadDialog();
  }

  Future<void> _startFileDownload() async {
    final fileUrl = _serverFileUrl ?? book['fileUrl']?.toString();
    if (fileUrl == null || fileUrl.isEmpty) {
      AppToast.show(context, 'PDF URL not found', type: ToastType.error);
      return;
    }

    setState(() {
      _loadingDownload = true;
      _downloadProgress = 0.0;
    });

    final localPath = await DownloadService().downloadBook(
      bookId: _bookId,
      url: fileUrl,
      title: _title,
      author: _author,
      coverUrl: _coverUrl ?? '',
      onProgress: (progress) {
        if (mounted) setState(() => _downloadProgress = progress);
      },
    );

    if (mounted) {
      setState(() => _loadingDownload = false);
      if (localPath != null) {
        setState(() => _isLocallyDownloaded = true);
        AppToast.show(context, 'Book downloaded for offline use!', type: ToastType.success);
      } else {
        AppToast.show(context, 'Download failed', type: ToastType.error);
      }
    }
  }

  void _showDownloadDialog() {
    HapticFeedback.mediumImpact();
    
    // Auto-refresh EXP when dialog opens to ensure it's not 0
    if (_userId != null) {
      setState(() => _isExpLoading = true);
      ExpService.getUserXp(_userId!).then((val) {
        if (mounted) {
          setState(() {
            _userTotalExp = val['totalXp'] ?? _userTotalExp;
            _isExpLoading = false;
          });
        }
      });
    }
    
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      builder: (ctx) => StatefulBuilder(builder: (ctx, setSheetState) {
        // We no longer fetch XP inside the builder to avoid redundant calls and crashes
        // The fetch started above will update the parent state which rebuilds the sheet if needed
        // But we can also add a listener or just rely on the parent setState.
        
        final hasEnough = _userTotalExp >= _expCost;
        return Container(
        margin: const EdgeInsets.fromLTRB(16, 0, 16, 24),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(32),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.15),
              blurRadius: 30,
              offset: const Offset(0, 10),
            ),
          ],
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            // Header Gradient Area with Book Icon
            Container(
              height: 140,
              width: double.infinity,
              decoration: const BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [_primary, Color(0xFF4F46E5)],
                ),
                borderRadius: BorderRadius.vertical(top: Radius.circular(32)),
              ),
              child: Stack(
                alignment: Alignment.center,
                children: [
                  Positioned(
                    right: -30,
                    top: -30,
                    child: Icon(Icons.auto_stories_rounded, 
                      size: 150, color: Colors.white.withValues(alpha: 0.08)),
                  ),
                  Positioned(
                    left: -20,
                    bottom: -20,
                    child: Icon(Icons.bolt_rounded, 
                      size: 100, color: Colors.white.withValues(alpha: 0.05)),
                  ),
                  Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Container(
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.2),
                          shape: BoxShape.circle,
                          border: Border.all(color: Colors.white.withValues(alpha: 0.3), width: 2),
                        ),
                        child: const Icon(Icons.cloud_download_rounded, 
                          size: 36, color: Colors.white),
                      ),
                      const SizedBox(height: 12),
                      Text('Unlock Premium Book', 
                        style: GoogleFonts.lexend(
                          fontSize: 20, 
                          fontWeight: FontWeight.w800, 
                          color: Colors.white,
                          letterSpacing: -0.5
                        )),
                    ],
                  ),
                ],
              ),
            ),
            
            Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                children: [
                  Text(_title, 
                    textAlign: TextAlign.center,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: GoogleFonts.lexend(
                      fontSize: 22, 
                      fontWeight: FontWeight.w800, 
                      color: _slate900,
                      height: 1.2
                    )),
                  const SizedBox(height: 6),
                  Text('By $_author', 
                    style: GoogleFonts.lexend(
                      fontSize: 14, 
                      fontWeight: FontWeight.w500,
                      color: _slate500
                    )),
                  const SizedBox(height: 28),
                  
                  // EXP Info Card - Premium Layout
                  Container(
                    padding: const EdgeInsets.all(20),
                    decoration: BoxDecoration(
                      color: _slate50,
                      borderRadius: BorderRadius.circular(24),
                      border: Border.all(color: _slate100),
                    ),
                    child: Column(
                      children: [
                        _premiumExpRow(
                          Icons.bolt_rounded, 
                          'Unlock Cost', 
                          '$_expCost EXP', 
                          _slate900,
                          isCost: true
                        ),
                        const Padding(
                          padding: EdgeInsets.symmetric(vertical: 14),
                          child: Divider(height: 1, color: _slate200),
                        ),
                        _premiumExpRow(
                          Icons.account_balance_wallet_rounded, 
                          'Your Balance', 
                          _isExpLoading ? 'Syncing...' : '$_userTotalExp EXP', 
                          _isExpLoading 
                              ? _slate500 
                              : (hasEnough ? const Color(0xFF059669) : const Color(0xFFDC2626)),
                          showWarning: !hasEnough && !_isExpLoading,
                          isLoading: _isExpLoading,
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 24),
                  
                  if (!hasEnough && !_isExpLoading)
                    TweenAnimationBuilder<double>(
                      tween: Tween(begin: 0, end: 1),
                      duration: const Duration(milliseconds: 400),
                      builder: (context, value, child) => Opacity(
                        opacity: value,
                        child: Transform.translate(
                          offset: Offset(0, 10 * (1 - value)),
                          child: child,
                        ),
                      ),
                      child: Container(
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: const Color(0xFFFEF2F2),
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(color: const Color(0xFFFEE2E2)),
                        ),
                        child: Row(
                          children: [
                            const Icon(Icons.error_outline_rounded, 
                              color: Color(0xFFDC2626), size: 22),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Insufficient Balance',
                                    style: GoogleFonts.lexend(
                                      fontSize: 14, 
                                      color: const Color(0xFF991B1B),
                                      fontWeight: FontWeight.w700
                                    ),
                                  ),
                                  Text(
                                    'You need ${(_expCost - _userTotalExp)} more EXP to unlock.',
                                    style: GoogleFonts.lexend(
                                      fontSize: 12, 
                                      color: const Color(0xFFB91C1C),
                                      fontWeight: FontWeight.w500
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  
                  if (_isExpLoading)
                    Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: _slate50,
                        borderRadius: BorderRadius.circular(16),
                      ),
                      child: Row(
                        children: [
                          const SizedBox(
                            width: 20, height: 20,
                            child: CircularProgressIndicator(strokeWidth: 2, color: _primary),
                          ),
                          const SizedBox(width: 12),
                          Text(
                            'Checking server for your latest EXP...',
                            style: GoogleFonts.lexend(
                              fontSize: 13, 
                              color: _slate500,
                              fontWeight: FontWeight.w500
                            ),
                          ),
                        ],
                      ),
                    ),
                  
                  const SizedBox(height: 32),
                  
                  Row(
                    children: [
                      Expanded(
                        child: TextButton(
                          onPressed: () => Navigator.pop(ctx),
                          style: TextButton.styleFrom(
                            padding: const EdgeInsets.symmetric(vertical: 18),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(18),
                              side: const BorderSide(color: _slate200),
                            ),
                          ),
                          child: Text('Maybe Later', 
                            style: GoogleFonts.lexend(
                              fontSize: 15, 
                              fontWeight: FontWeight.w600, 
                              color: _slate500
                            )),
                        ),
                      ),
                      const SizedBox(width: 16),
                      Expanded(
                        child: Container(
                          height: 56,
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(18),
                            gradient: hasEnough ? const LinearGradient(
                              colors: [_primary, Color(0xFF4F46E5)],
                            ) : null,
                            boxShadow: hasEnough ? [
                              BoxShadow(
                                color: _primary.withValues(alpha: 0.35),
                                blurRadius: 15,
                                offset: const Offset(0, 6),
                              )
                            ] : null,
                          ),
                          child: ElevatedButton(
                            onPressed: hasEnough ? () async {
                              Navigator.pop(ctx);
                              setState(() => _loadingDownload = true);
                              final result = await ApiService.downloadBook(
                                bookId: _bookId, 
                                userId: _userId ?? ''
                              );
                              if (mounted) {
                                if (result['success'] == true) {
                                  final expSpent = result['data']?['expSpent'] ?? _expCost;
                                  final remainingExp = result['data']?['remainingExp'];
                                  setState(() {
                                    _alreadyDownloaded = true;
                                    // Capture the file URL if returned by server upon successful purchase
                                    if (result['data']?['fileUrl'] != null) {
                                      _serverFileUrl = result['data']['fileUrl'].toString();
                                    }
                                    
                                    // Use server's remaining EXP if available, else subtract locally
                                    if (remainingExp != null) {
                                      _userTotalExp = remainingExp is int ? remainingExp : (int.tryParse(remainingExp.toString()) ?? (_userTotalExp - (expSpent as int)));
                                    } else {
                                      _userTotalExp -= expSpent as int;
                                    }
                                  });
                                  
                                  // Immediately start the actual file download
                                  await _startFileDownload();
                                  
                                  if (mounted) {
                                    AppToast.show(context, 
                                      'Book Unlocked! Spent $expSpent EXP', 
                                      type: ToastType.success);
                                  }
                                } else {
                                  setState(() => _loadingDownload = false);
                                  AppToast.show(context, 
                                    result['error'] ?? 'Unlock failed', 
                                    type: ToastType.error);
                                }
                              }
                            } : null,
                            style: ElevatedButton.styleFrom(
                              backgroundColor: Colors.transparent,
                              foregroundColor: Colors.white,
                              shadowColor: Colors.transparent,
                              padding: EdgeInsets.zero,
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(18)
                              ),
                              elevation: 0,
                              disabledBackgroundColor: _slate200,
                            ),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                const Icon(Icons.bolt_rounded, size: 20),
                                const SizedBox(width: 8),
                                Text('Unlock Now', 
                                  style: GoogleFonts.lexend(
                                    fontSize: 15, 
                                    fontWeight: FontWeight.w700
                                  )),
                              ],
                            ),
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
      );
      }),
    );
  }

  Widget _premiumExpRow(IconData icon, String label, String value, Color valueColor, {bool isCost = false, bool showWarning = false, bool isLoading = false}) {
    return Row(
      children: [
        Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: isCost ? _primary.withValues(alpha: 0.1) : (showWarning ? Colors.red.withValues(alpha: 0.1) : Colors.green.withValues(alpha: 0.1)),
            borderRadius: BorderRadius.circular(10),
          ),
          child: Icon(icon, size: 18, color: isCost ? _primary : (showWarning ? Colors.red : Colors.green)),
        ),
        const SizedBox(width: 12),
        Text(label, style: GoogleFonts.lexend(fontSize: 14, fontWeight: FontWeight.w500, color: _slate500)),
        const Spacer(),
        if (isLoading)
          const Skeleton(height: 20, width: 80, borderRadius: 6)
        else
          Text(value, style: GoogleFonts.lexend(fontSize: 15, fontWeight: FontWeight.w700, color: valueColor)),
      ],
    );
  }

  void _showReviewSheet() {
    int selectedRating = 5;
    final reviewCtrl = TextEditingController();
    showModalBottomSheet(
      context: context, isScrollControlled: true, backgroundColor: Colors.transparent,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheet) => Container(
          margin: const EdgeInsets.fromLTRB(12, 0, 12, 12),
          padding: EdgeInsets.fromLTRB(24, 20, 24, MediaQuery.of(ctx).viewInsets.bottom + 24),
          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(28)),
          child: SingleChildScrollView(child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Center(child: Container(width: 40, height: 4, margin: const EdgeInsets.only(bottom: 20), decoration: BoxDecoration(color: _slate200, borderRadius: BorderRadius.circular(2)))),
            Text('Write a Review', style: GoogleFonts.lexend(fontSize: 20, fontWeight: FontWeight.w800, color: _slate900)),
            const SizedBox(height: 16),
            Row(mainAxisAlignment: MainAxisAlignment.center, children: List.generate(5, (i) =>
              GestureDetector(
                onTap: () => setSheet(() => selectedRating = i + 1),
                child: Padding(padding: const EdgeInsets.symmetric(horizontal: 4),
                  child: Icon(i < selectedRating ? Icons.star_rounded : Icons.star_outline_rounded, size: 36, color: const Color(0xFFFBBF24))),
              ),
            )),
            const SizedBox(height: 16),
            TextField(
              controller: reviewCtrl, maxLines: 3, maxLength: 500,
              style: GoogleFonts.lexend(fontSize: 14, color: _slate900),
              decoration: InputDecoration(hintText: 'Share your thoughts...', hintStyle: GoogleFonts.lexend(color: const Color(0xFF94A3B8)),
                filled: true, fillColor: _slate50, border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: _slate200)),
                enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: _slate200)),
                focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: _primary, width: 1.5))),
            ),
            const SizedBox(height: 16),
            ElevatedButton(
              onPressed: () async {
                if (_userId == null) return;
                Navigator.pop(ctx);
                final success = await ApiService.submitBookReview(
      bookId: _bookId, 
      userId: _userId ?? '', 
      rating: selectedRating, 
      review: reviewCtrl.text.trim(), 
      userName: _userName ?? 'Student'
    );
                if (mounted) {
                  if (success) {
                    _loadAllData();
                    AppToast.show(context, 'Review submitted!', type: ToastType.success);
                  } else {
                    AppToast.show(context, 'Failed to submit review', type: ToastType.error);
                  }
                }
              },
              style: ElevatedButton.styleFrom(backgroundColor: _primary, padding: const EdgeInsets.symmetric(vertical: 14), shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)), elevation: 0),
              child: Text('Submit Review', style: GoogleFonts.lexend(fontSize: 15, fontWeight: FontWeight.w700, color: Colors.white)),
            ),
          ])),
        ),
      ),
    );
  }

  void _shareBook() {
    final text = '📖 $_title by $_author\nCheck it out on VidyaX!';
    Clipboard.setData(ClipboardData(text: text));
    AppToast.show(context, 'Link copied to clipboard!', type: ToastType.success);
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final slate900 = isDark ? Colors.white : const Color(0xFF0F172A);
    final slate500 = isDark ? Colors.white70 : const Color(0xFF64748B);
    final slate100 = isDark ? Colors.white10 : const Color(0xFFF1F5F9);
    final slate50 = isDark ? const Color(0xFF0F172A) : const Color(0xFFF8FAFC);
    final cardBg = isDark ? const Color(0xFF1E293B) : Colors.white;

    return Scaffold(
      appBar: AppBar(
        surfaceTintColor: Colors.transparent,
        elevation: 0.5,
        leading: IconButton(
          icon: Icon(Icons.arrow_back_ios_new_rounded, size: 20, color: slate900),
          onPressed: () => Navigator.pop(context),
        ),
        title: RichText(text: TextSpan(children: [
          TextSpan(text: 'Vidya', style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.w800, color: _primary)),
          TextSpan(text: 'X', style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.w800, color: isDark ? Colors.white : Colors.black)),
          TextSpan(text: ' Store', style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.w800, color: _primary)),
        ])),
        centerTitle: false,
        actions: [
          IconButton(
            icon: const Icon(Icons.share_rounded, size: 22, color: _slate700),
            onPressed: _shareBook,
          ),
          const SizedBox(width: 4),
        ],
      ),
      body: CustomScrollView(slivers: [
        // ── Centered Cover Image ──
        SliverToBoxAdapter(child: Container(
          width: double.infinity,
          color: cardBg,
          padding: const EdgeInsets.symmetric(vertical: 24),
          child: Center(child: Container(
            height: 280,
            width: 200,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(12),
              boxShadow: [
                BoxShadow(color: Colors.black.withValues(alpha: 0.15), blurRadius: 20, offset: const Offset(0, 8)),
                BoxShadow(color: _primary.withValues(alpha: 0.08), blurRadius: 40, offset: const Offset(0, 16)),
              ],
            ),
            clipBehavior: Clip.antiAlias,
            child: _coverUrl != null && _coverUrl!.isNotEmpty
              ? CachedNetworkImage(imageUrl: _coverUrl!, fit: BoxFit.cover,   errorWidget: (context, url, error) => _buildCoverFallback())
              : _buildCoverFallback(),
          )),
        )),

        SliverToBoxAdapter(child: FadeTransition(opacity: CurvedAnimation(parent: _animCtrl, curve: Curves.easeOut), child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            // ── Title & Author Card ──
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                color: cardBg,
                borderRadius: BorderRadius.circular(24),
                boxShadow: [
                  BoxShadow(color: Colors.black.withValues(alpha: 0.03), blurRadius: 20, offset: const Offset(0, 10)),
                  BoxShadow(color: _primary.withValues(alpha: 0.02), blurRadius: 40, offset: const Offset(0, 20)),
                ],
              ),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                if (_bookType == 'Old Edition')
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    margin: const EdgeInsets.only(bottom: 12),
                    decoration: BoxDecoration(color: const Color(0xFFFEF3C7), borderRadius: BorderRadius.circular(8)),
                    child: Text('📚 Old Edition', style: GoogleFonts.lexend(fontSize: 11, fontWeight: FontWeight.w700, color: const Color(0xFFB45309))),
                  ),
                Text(_title, style: GoogleFonts.lexend(fontSize: 24, fontWeight: FontWeight.w800, color: slate900, height: 1.2, letterSpacing: -0.5)),
                const SizedBox(height: 8),
                Text('by $_author', style: GoogleFonts.lexend(fontSize: 16, fontWeight: FontWeight.w500, color: slate500)),
                if (_category.isNotEmpty) ...[
                  const SizedBox(height: 16),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                    decoration: BoxDecoration(color: const Color(0xFFE0E7FF), borderRadius: BorderRadius.circular(10)),
                    child: Text(_category.toUpperCase(), style: GoogleFonts.lexend(fontSize: 11, fontWeight: FontWeight.w700, color: _primary, letterSpacing: 0.5)),
                  ),
                ],
              ]),
            ),
            const SizedBox(height: 20),

            // ── Stats Row ──
            Row(children: [
              _statChip(Icons.star_rounded, (_rating == '0' || _rating == '0.0') ? 'Not Found' : _rating, const Color(0xFFFBBF24), 'Rating', cardBg, slate900, slate500, slate100),
              const SizedBox(width: 12),
              _statChip(Icons.download_rounded, _downloads, _primary, 'Downloads', cardBg, slate900, slate500, slate100),
              const SizedBox(width: 12),
              _statChip(Icons.thumb_up_rounded, '$_likeCount', const Color(0xFF059669), 'Likes', cardBg, slate900, slate500, slate100),
            ]),
            const SizedBox(height: 24),

            // ── Interaction & Action Card ──
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: cardBg,
                borderRadius: BorderRadius.circular(24),
                border: Border.all(color: slate100),
                boxShadow: [
                  BoxShadow(color: Colors.black.withValues(alpha: 0.02), blurRadius: 10, offset: const Offset(0, 4)),
                ],
              ),
              child: Column(children: [
                Row(children: [
                  _actionBtn(_isBookmarked ? Icons.bookmark_rounded : Icons.bookmark_outline_rounded, 'Save', _isBookmarked, _toggleBookmark, slate900, slate500, slate100, _slate200),
                  const SizedBox(width: 12),
                  _actionBtn(Icons.thumb_up_rounded, 'Like', _userLikeType == 'like', () => _toggleLike('like'), slate900, slate500, slate100, _slate200, isPrimary: true),
                  const SizedBox(width: 12),
                  _actionBtn(Icons.thumb_down_rounded, 'Dislike', _userLikeType == 'dislike', () => _toggleLike('dislike'), slate900, slate500, slate100, _slate200),
                ]),
                const SizedBox(height: 16),
                SizedBox(
                  width: double.infinity,
                  height: 60,
                  child: ElevatedButton(
                    onPressed: _loadingDownload ? null : _handleDownload,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: _isLocallyDownloaded ? const Color(0xFF059669) : _primary,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(horizontal: 20),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                      elevation: 0,
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        if (_loadingDownload)
                           SizedBox(
                            width: 24, height: 24,
                            child: CircularProgressIndicator(
                              value: _downloadProgress > 0 ? _downloadProgress : null,
                              strokeWidth: 3, 
                              color: Colors.white
                            ),
                          )
                        else
                          Icon(_isLocallyDownloaded ? Icons.menu_book_rounded : Icons.file_download_outlined, size: 22),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                _loadingDownload 
                                  ? 'Downloading... ${(_downloadProgress * 100).toInt()}%'
                                  : (_isLocallyDownloaded ? 'Start Reading' : (_alreadyDownloaded ? 'Download for Offline' : 'Unlock Now')), 
                                style: GoogleFonts.lexend(fontSize: 15, fontWeight: FontWeight.w700, height: 1.1)
                              ),
                              const SizedBox(height: 2),
                              Text(
                                _isLocallyDownloaded 
                                  ? 'Available offline' 
                                  : (_alreadyDownloaded ? 'Save to your device' : 'Requires $_expCost EXP'), 
                                style: GoogleFonts.lexend(fontSize: 11, fontWeight: FontWeight.w500, color: Colors.white70, height: 1.1)
                              ),
                            ],
                          ),
                        ),
                        const Icon(Icons.arrow_forward_rounded, size: 20, color: Colors.white54),
                      ],
                    ),
                  ),
                ),
              ]),
            ),
            const SizedBox(height: 24),

            // ── Description ──
            if (_description != null && _description!.isNotEmpty) ...[
              Text('About this book', style: GoogleFonts.lexend(fontSize: 16, fontWeight: FontWeight.w700, color: slate900)),
              const SizedBox(height: 8),
              Text(_description!, style: GoogleFonts.lexend(fontSize: 13, color: slate500, height: 1.6)),
              const SizedBox(height: 24),
            ],

            // ── Reviews ──
            Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
              Text('Reviews (${_reviews.length})', style: GoogleFonts.lexend(fontSize: 16, fontWeight: FontWeight.w700, color: slate900)),
              TextButton.icon(onPressed: _showReviewSheet, icon: const Icon(Icons.rate_review_rounded, size: 18), label: Text('Write', style: GoogleFonts.lexend(fontSize: 12, fontWeight: FontWeight.w600)),
                style: TextButton.styleFrom(foregroundColor: _primary)),
            ]),
            const SizedBox(height: 8),
            if (_reviews.isEmpty)
              Container(padding: const EdgeInsets.all(24), decoration: BoxDecoration(color: slate50, borderRadius: BorderRadius.circular(16)),
                child: Center(child: Text('No rating found. Be the first!', style: GoogleFonts.lexend(fontSize: 13, color: slate500))))
            else
              ...List.generate(_reviews.length > 5 ? 5 : _reviews.length, (i) => _buildReviewCard(_reviews[i], slate900, slate500, slate50)),
            const SizedBox(height: 24),

            // ── Similar Books ──
            if (_similarBooks.isNotEmpty) ...[
              Text('Similar Books', style: GoogleFonts.lexend(fontSize: 16, fontWeight: FontWeight.w700, color: slate900)),
              const SizedBox(height: 12),
              SizedBox(height: 200, child: ListView.builder(
                scrollDirection: Axis.horizontal, clipBehavior: Clip.none, itemCount: _similarBooks.length,
                itemBuilder: (_, i) => _buildSimilarBookCard(_similarBooks[i], slate900),
              )),
            ],
            const SizedBox(height: 40),
          ]),
        ))),
      ]),
    );
  }

  Widget _buildCoverFallback() {
    final colors = [const Color(0xFF1E3A8A), const Color(0xFF065F46), const Color(0xFF4C1D95), const Color(0xFF9A3412)];
    return Container(
      decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [colors[_title.length % colors.length], _slate900])),
      child: Center(child: Padding(padding: const EdgeInsets.all(32), child: Text(_title, textAlign: TextAlign.center,
        style: GoogleFonts.lexend(fontSize: 28, fontWeight: FontWeight.w800, color: Colors.white.withValues(alpha: 0.3))))),
    );
  }

  Widget _statChip(IconData icon, String value, Color color, String label, Color cardBg, Color slate900, Color slate500, Color slate100) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 12),
        decoration: BoxDecoration(
          color: cardBg,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: slate100),
        ),
        child: Column(children: [
          Icon(icon, size: 18, color: color),
          const SizedBox(height: 4),
          Text(value, style: GoogleFonts.lexend(fontSize: 14, fontWeight: FontWeight.w800, color: slate900)),
          Text(label, style: GoogleFonts.lexend(fontSize: 10, fontWeight: FontWeight.w500, color: slate500)),
        ]),
      ),
    );
  }

  Widget _actionBtn(IconData icon, String label, bool active, VoidCallback onTap, Color slate900, Color slate500, Color slate100, Color _slate200, {bool isPrimary = false}) {
    final activeColor = isPrimary ? _primary : slate900;
    return Expanded(
      child: Material(
        color: active ? (isPrimary ? _primary.withValues(alpha: 0.08) : slate100) : Colors.transparent,
        borderRadius: BorderRadius.circular(16),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(16),
          child: Container(
            padding: const EdgeInsets.symmetric(vertical: 10),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: active ? (isPrimary ? _primary.withValues(alpha: 0.2) : _slate200) : slate100),
            ),
            child: Column(children: [
              Icon(icon, size: 22, color: active ? activeColor : slate500),
              const SizedBox(height: 4),
              Text(label, style: GoogleFonts.lexend(fontSize: 11, fontWeight: active ? FontWeight.w700 : FontWeight.w500, color: active ? activeColor : slate500)),
            ]),
          ),
        ),
      ),
    );
  }

  Widget _buildReviewCard(dynamic review, Color slate900, Color slate500, Color slate50) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12), padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(color: slate50, borderRadius: BorderRadius.circular(14)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          CircleAvatar(radius: 16, backgroundColor: _primary.withValues(alpha: 0.1),
            child: Text((review['userName'] ?? 'S')[0].toUpperCase(), style: GoogleFonts.lexend(fontSize: 12, fontWeight: FontWeight.w700, color: _primary))),
          const SizedBox(width: 10),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(review['userName'] ?? 'Student', style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w600, color: slate900)),
            Row(children: List.generate(5, (i) => Icon(i < (review['rating'] ?? 0) ? Icons.star_rounded : Icons.star_outline_rounded, size: 14, color: const Color(0xFFFBBF24)))),
          ])),
        ]),
        if (review['review'] != null && review['review'].toString().isNotEmpty) ...[
          const SizedBox(height: 8),
          Text(review['review'], style: GoogleFonts.lexend(fontSize: 12, color: slate500, height: 1.5)),
        ],
      ]),
    );
  }

  Widget _buildSimilarBookCard(dynamic b, Color slate900) {
    final coverUrl = b['coverUrl']?.toString();
    final colors = [const Color(0xFF1E3A8A), const Color(0xFF065F46), const Color(0xFF4C1D95), const Color(0xFF9A3412), const Color(0xFF991B1B)];
    return GestureDetector(
      onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => BookDetailScreen(book: Map<String, dynamic>.from(b)))),
      child: Container(
        width: 120, margin: const EdgeInsets.only(right: 12),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Container(height: 150, width: 120,
            decoration: BoxDecoration(borderRadius: BorderRadius.circular(12), boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.08), blurRadius: 8, offset: const Offset(0, 4))]),
            clipBehavior: Clip.antiAlias,
            child: coverUrl != null && coverUrl.isNotEmpty
              ? CachedNetworkImage(imageUrl: coverUrl, fit: BoxFit.cover,   errorWidget: (context, url, error) => Container(color: colors[(b['title']?.toString().length ?? 0) % colors.length],
                  child: Center(child: Padding(padding: const EdgeInsets.all(8), child: Text(b['title'] ?? '', textAlign: TextAlign.center, style: GoogleFonts.lexend(fontSize: 10, fontWeight: FontWeight.w700, color: Colors.white70))))))
              : Container(color: colors[(b['title']?.toString().length ?? 0) % colors.length],
                  child: Center(child: Padding(padding: const EdgeInsets.all(8), child: Text(b['title'] ?? '', textAlign: TextAlign.center, style: GoogleFonts.lexend(fontSize: 10, fontWeight: FontWeight.w700, color: Colors.white70))))),
          ),
          const SizedBox(height: 8),
          Text(b['title'] ?? '', maxLines: 2, overflow: TextOverflow.ellipsis, style: GoogleFonts.lexend(fontSize: 11, fontWeight: FontWeight.w600, color: _slate900)),
        ]),
      ),
    );
  }
}
