import "package:cached_network_image/cached_network_image.dart";
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide User;
import 'package:flutter/foundation.dart' show kIsWeb;
import 'achievements_screen.dart';
import 'api_service.dart';
import 'home_screen.dart';
import 'settings_screen.dart';
import 'edit_profile_screen.dart';
import 'exp_service.dart';
import 'leaderboard_screen.dart';
import 'book_detail_screen.dart';
import 'all_contributions_screen.dart';
import 'pdf_viewer_screen.dart';
import 'services/download_service.dart';

import 'package:url_launcher/url_launcher.dart';
import 'widgets/telegram_footer.dart';
import 'app_detail_screen.dart';

const Color primaryColor = Color(0xFF000AC3);

class ProfileScreen extends StatefulWidget {
  final bool embedded; // true when inside AppDetailScreen (skip own AppBar)
  const ProfileScreen({super.key, this.embedded = false});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  Map<String, dynamic>? _userData;
  bool _isLoading = true;
  List<Map<String, dynamic>> _recentApps = [];
  List<dynamic> _bookmarkedBooks = [];
  int _totalApps = 0;
  int _totalXp = 0;
  List<dynamic> _perAppXp = [];
  List<dynamic> _globalBoard = [];
  Map<String, dynamic>? _globalRank;
  List<dynamic> _contributions = [];
  List<Map<String, dynamic>> _downloadedBooks = [];

  @override
  void initState() {
    super.initState();
    _fetchAllData();
  }

  Future<void> _fetchAllData() async {
    await Future.wait([
      _fetchUserData(),
      _fetchRecentApps(),
      _fetchExpData(),
      _fetchBookmarks(),
      _fetchContributions(),
      _fetchDownloadedBooks(),
    ]);
  }

  Future<void> _fetchUserData() async {
    try {
      final user = FirebaseAuth.instance.currentUser;
      if (user != null) {
        final doc = await Supabase.instance.client
            .from('users')
            .select()
            .eq('id', user.uid)
            .maybeSingle();
        if (doc != null && mounted) {
          setState(() {
            _userData = doc;
            _isLoading = false;
          });
        } else if (mounted) {
          setState(() {
            _isLoading = false;
          });
        }
      }
    } catch (e) {
      print("Error fetching profile: $e");
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<void> _fetchRecentApps() async {
    try {
      final recent = await RecentAppsService.getRecent();
      final apps = await ApiService.getApps();
      if (mounted) {
        setState(() {
          _recentApps = recent;
          _totalApps = apps.length;
        });
      }
    } catch (_) {}
  }

  Future<void> _fetchExpData() async {
    try {
      final userId = FirebaseAuth.instance.currentUser?.uid;
      if (userId == null) return;
      final xpData = await ExpService.getUserXp(userId);
      final boardData = await ExpService.getLeaderboard(
        userId: userId,
        limit: 5,
      );
      if (mounted) {
        setState(() {
          _totalXp = xpData['totalXp'] ?? 0;
          _perAppXp = xpData['perApp'] ?? [];
          _globalBoard = boardData['leaderboard'] ?? [];
          _globalRank = boardData['userRank'];
        });
      }
    } catch (_) {}
  }

  Future<void> _fetchBookmarks() async {
    try {
      final userId = FirebaseAuth.instance.currentUser?.uid;
      if (userId == null) return;
      final books = await ApiService.getBookmarks(userId);
      if (mounted) setState(() => _bookmarkedBooks = books);
    } catch (_) {}
  }

  Future<void> _fetchContributions() async {
    try {
      final userId = FirebaseAuth.instance.currentUser?.uid;
      if (userId == null) return;
      final books = await ApiService.getUserContributions(userId);
      if (mounted) setState(() => _contributions = books);
    } catch (_) {}
  }

  Future<void> _fetchDownloadedBooks() async {
    try {
      final books = await DownloadService().getDownloadedBooks();
      if (mounted) {
        setState(() {
          _downloadedBooks = books;
        });
      }
    } catch (e) {
      print("Error fetching downloaded books: $e");
    }
  }

  String _getInitials(String name) {
    if (name.isEmpty) return 'U';
    List<String> parts = name.trim().split(RegExp(r'\s+'));
    if (parts.isNotEmpty) {
      if (parts.length > 1) {
        return '${parts[0][0]}${parts[parts.length - 1][0]}'.toUpperCase();
      }
      return name[0].toUpperCase();
    }
    return 'U';
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final slate800 = isDark ? Colors.white : const Color(0xFF1E293B);
    final slate500 = isDark ? Colors.white70 : const Color(0xFF64748B);
    final cardBg = isDark ? const Color(0xFF1E293B) : Colors.white;
    final dividerColor = isDark ? Colors.white10 : const Color(0xFFF1F5F9);

    final body = SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(24, 32, 24, 100),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (_isLoading)
            _buildLoadingSkeleton()
          else ...[
            // Profile Header
            _buildProfileHeader(isDark, slate500),

            // Streak & Achievements Card
            _buildStreakCard(),

            // EXP Overview Card
            _buildExpCard(),

            // Global Leaderboard Preview
            _buildSectionHeader('🏆 Leaderboard', slate800, showViewAll: true),
            _buildLeaderboardPreview(isDark, slate800, slate500, cardBg),

            // Installed Apps → Recently Used Apps (from SharedPrefs)
            _buildSectionHeader('Recently Used Apps', slate800),
            _buildRecentAppsRow(slate500, cardBg),

            // Bookmarked Books
            if (_bookmarkedBooks.isNotEmpty) ...[
              _buildSectionHeader('📌 Bookmarked Books'),
              _buildBookmarkedBooksSection(),
            ],

            // Downloaded Books (Offline)
            if (_downloadedBooks.isNotEmpty) ...[
              _buildSectionHeader('📥 Downloaded (Offline)', slate800),
              _buildDownloadedBooksSection(slate800, slate500),
            ],

            // Your Contributions
            if (_contributions.isNotEmpty) ...[
              _buildContributionsSectionHeader(),
              _buildContributionsSection(),
            ],

            // App Stats
            _buildSectionHeader('Quick Stats'),
            _buildQuickStats(),

            const SizedBox(height: 24),
            Center(
              child: Text(
                'Created with ❤️ By Bhavishy Gurjar 🇮🇳',
                style: GoogleFonts.lexend(
                  fontSize: 12,
                  fontWeight: FontWeight.bold,
                  color: const Color(0xFF94A3B8), // slate-400
                ),
              ),
            ),
            const SizedBox(height: 16),

            // Telegram Footer at the very last
            const TelegramFooter(isSliver: false, padding: EdgeInsets.zero),
            const SizedBox(height: 24),
          ],
        ],
      ),
    );

    // When embedded inside AppDetailScreen, skip own Scaffold/AppBar
    if (widget.embedded) {
      return Container(color: backgroundLight, child: body);
    }

    return Scaffold(
      appBar: AppBar(
        elevation: 0,
        scrolledUnderElevation: 0,
        automaticallyImplyLeading: false,
        toolbarHeight: 70,
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1.0),
          child: Container(
            color: dividerColor.withValues(alpha: 0.5),
            height: 1.0,
          ),
        ),
        title: RichText(
          text: TextSpan(
            style: GoogleFonts.lexend(
              fontSize: 24,
              fontWeight: FontWeight.w800,
              letterSpacing: -0.5,
            ),
            children: const [
              TextSpan(
                text: 'Vidya',
                style: TextStyle(color: primaryColor),
              ),
              TextSpan(
                text: 'X',
                style: TextStyle(color: Colors.black),
              ),
            ],
          ),
        ),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 24.0),
            child: Row(
              children: [
                IconButton(
                  tooltip: 'Edit Profile',
                  icon: const Icon(Icons.edit, color: Color(0xFF475569)),
                  onPressed: () async {
                    final result = await Navigator.push(
                      context,
                      MaterialPageRoute(
                        builder: (_) => EditProfileScreen(userData: _userData),
                      ),
                    );
                    if (result == true) _fetchAllData();
                  },
                ),
                IconButton(
                  tooltip: 'Settings',
                  icon: const Icon(Icons.settings, color: Color(0xFF475569)),
                  onPressed: () {
                    Navigator.push(
                      context,
                      MaterialPageRoute(builder: (_) => const SettingsScreen()),
                    );
                  },
                ),
              ],
            ),
          ),
        ],
      ),
      body: body,
    );
  }

  /// Skeleton loader that fits within the visible area — no overflow
  Widget _buildLoadingSkeleton() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Profile header skeleton
        Row(
          children: [
            _shimmerBox(56, 56, radius: 28),
            const SizedBox(width: 14),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _shimmerBox(140, 16),
                const SizedBox(height: 8),
                _shimmerBox(100, 12),
              ],
            ),
          ],
        ),
        const SizedBox(height: 24),
        // Streak card skeleton
        _shimmerBox(double.infinity, 120, radius: 20),
        const SizedBox(height: 24),
        // XP card skeleton
        _shimmerBox(double.infinity, 80, radius: 16),
        const SizedBox(height: 24),
        // Section title
        _shimmerBox(120, 14),
        const SizedBox(height: 12),
        // List items skeleton
        _shimmerBox(double.infinity, 56, radius: 12),
        const SizedBox(height: 10),
        _shimmerBox(double.infinity, 56, radius: 12),
        const SizedBox(height: 10),
        _shimmerBox(double.infinity, 56, radius: 12),
      ],
    );
  }

  Widget _shimmerBox(double width, double height, {double radius = 8}) {
    return Container(
      width: width,
      height: height,
      decoration: BoxDecoration(
        color: const Color(0xFFE2E8F0),
        borderRadius: BorderRadius.circular(radius),
      ),
    );
  }

  Widget _buildStreakCard() {
    final userId = FirebaseAuth.instance.currentUser?.uid;
    return FutureBuilder<List<dynamic>>(
      future: Future.wait([
        userId != null
            ? StreakService.syncStreak(userId)
            : Future.value(<String, dynamic>{}),
        StreakService.getUnlocked(),
      ]),
      builder: (context, snapshot) {
        final streakData = snapshot.data?[0] as Map<String, dynamic>? ?? {};
        final streak = streakData['currentStreak'] as int? ?? 0;
        final longestStreak = streakData['longestStreak'] as int? ?? 0;
        final viewed = streakData['totalLecturesViewed'] as int? ?? 0;
        final studiedToday = streakData['studiedToday'] as bool? ?? false;
        final unlocked = (snapshot.data?[1] as List<String>?)?.length ?? 0;

        return GestureDetector(
          onTap: () => Navigator.push(
            context,
            MaterialPageRoute(builder: (_) => const AchievementsScreen()),
          ),
          child: Container(
            margin: const EdgeInsets.only(bottom: 24),
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [Color(0xFF4F46E5), Color(0xFF000AC3)],
              ),
              borderRadius: BorderRadius.circular(20),
              boxShadow: [
                BoxShadow(
                  color: primaryColor.withValues(alpha: 0.25),
                  blurRadius: 16,
                  offset: const Offset(0, 6),
                ),
              ],
            ),
            child: Row(
              children: [
                // Streak Count
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Icon(
                          Icons.local_fire_department,
                          color: Color(0xFFFBBF24),
                          size: 28,
                        ),
                        const SizedBox(width: 6),
                        Text(
                          '$streak',
                          style: GoogleFonts.lexend(
                            fontSize: 32,
                            fontWeight: FontWeight.w900,
                            color: Colors.white,
                          ),
                        ),
                      ],
                    ),
                    Text(
                      'Day Streak',
                      style: GoogleFonts.lexend(
                        fontSize: 12,
                        color: Colors.white70,
                      ),
                    ),
                    if (studiedToday)
                      Container(
                        margin: const EdgeInsets.only(top: 4),
                        padding: const EdgeInsets.symmetric(
                          horizontal: 6,
                          vertical: 2,
                        ),
                        decoration: BoxDecoration(
                          color: const Color(0xFF10B981).withValues(alpha: 0.3),
                          borderRadius: BorderRadius.circular(6),
                        ),
                        child: Text(
                          '✓ Today',
                          style: GoogleFonts.lexend(
                            fontSize: 9,
                            fontWeight: FontWeight.w700,
                            color: const Color(0xFF6EE7B7),
                          ),
                        ),
                      ),
                  ],
                ),
                const SizedBox(width: 16),
                Container(
                  width: 1,
                  height: 48,
                  color: Colors.white.withValues(alpha: 0.2),
                ),
                const SizedBox(width: 16),
                // Stats
                Flexible(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          const Icon(
                            Icons.play_circle,
                            size: 14,
                            color: Colors.white70,
                          ),
                          const SizedBox(width: 4),
                          Flexible(
                            child: Text(
                              '$viewed Lectures Viewed',
                              style: GoogleFonts.lexend(
                                fontSize: 12,
                                color: Colors.white70,
                              ),
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Row(
                        children: [
                          const Icon(
                            Icons.emoji_events,
                            size: 14,
                            color: Colors.white70,
                          ),
                          const SizedBox(width: 4),
                          Flexible(
                            child: Text(
                              '$unlocked/${achievementsList.length} Badges',
                              style: GoogleFonts.lexend(
                                fontSize: 12,
                                color: Colors.white70,
                              ),
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Row(
                        children: [
                          const Icon(
                            Icons.star_rounded,
                            size: 14,
                            color: Color(0xFFFBBF24),
                          ),
                          const SizedBox(width: 4),
                          Flexible(
                            child: Text(
                              'Best: $longestStreak days',
                              style: GoogleFonts.lexend(
                                fontSize: 12,
                                color: Colors.white70,
                              ),
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 12),
                Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: 0.15),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: const Icon(
                    Icons.arrow_forward_ios,
                    size: 14,
                    color: Colors.white,
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildExpCard() {
    final levelInfo = StreakService.getLevelInfo(_totalXp);
    final nextLevel = StreakService.getNextLevel(_totalXp);
    final progress = nextLevel != null
        ? ((_totalXp - (levelInfo['xp'] as int)) /
                  ((nextLevel['xp'] as int) - (levelInfo['xp'] as int)))
              .clamp(0.0, 1.0)
        : 1.0;

    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF0F172A), Color(0xFF1E293B)],
        ),
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.15),
            blurRadius: 16,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Text(
                levelInfo['icon'] ?? '🌱',
                style: const TextStyle(fontSize: 28),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Lvl ${levelInfo['level']} • ${levelInfo['title']}',
                      style: GoogleFonts.lexend(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: const Color(0xFFFBBF24),
                      ),
                    ),
                    Text(
                      '$_totalXp XP',
                      style: GoogleFonts.lexend(
                        fontSize: 28,
                        fontWeight: FontWeight.w900,
                        color: Colors.white,
                        height: 1.2,
                      ),
                    ),
                  ],
                ),
              ),
              if (_globalRank != null)
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 6,
                  ),
                  decoration: BoxDecoration(
                    color: const Color(0xFFFBBF24).withValues(alpha: 0.15),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    '#${_globalRank!['rank']}',
                    style: GoogleFonts.lexend(
                      fontSize: 16,
                      fontWeight: FontWeight.w900,
                      color: const Color(0xFFFBBF24),
                    ),
                  ),
                ),
            ],
          ),
          if (nextLevel != null) ...[
            const SizedBox(height: 12),
            ClipRRect(
              borderRadius: BorderRadius.circular(4),
              child: LinearProgressIndicator(
                value: progress,
                backgroundColor: Colors.white.withValues(alpha: 0.1),
                valueColor: const AlwaysStoppedAnimation(Color(0xFFFBBF24)),
                minHeight: 5,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              '${nextLevel['xp'] - _totalXp} XP to ${nextLevel['title']}',
              style: GoogleFonts.lexend(fontSize: 10, color: Colors.white54),
            ),
          ],
          if (_perAppXp.isNotEmpty) ...[
            const SizedBox(height: 14),
            const Divider(color: Color(0xFF334155)),
            const SizedBox(height: 8),
            Text(
              'Per App',
              style: GoogleFonts.lexend(
                fontSize: 11,
                fontWeight: FontWeight.w600,
                color: Colors.white54,
              ),
            ),
            const SizedBox(height: 8),
            ..._perAppXp.take(4).map((app) {
              final appXp = app['xp'] ?? 0;
              final maxXp = _perAppXp.isNotEmpty
                  ? (_perAppXp[0]['xp'] ?? 1)
                  : 1;
              return Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: Row(
                  children: [
                    SizedBox(
                      width: 80,
                      child: Text(
                        app['appId'] ?? '?',
                        style: GoogleFonts.lexend(
                          fontSize: 10,
                          color: Colors.white70,
                        ),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    Expanded(
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(3),
                        child: LinearProgressIndicator(
                          value: maxXp > 0
                              ? (appXp / maxXp).clamp(0.0, 1.0)
                              : 0,
                          backgroundColor: Colors.white.withValues(alpha: 0.08),
                          valueColor: const AlwaysStoppedAnimation(
                            Color(0xFF6366F1),
                          ),
                          minHeight: 4,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      '$appXp',
                      style: GoogleFonts.lexend(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        color: Colors.white,
                      ),
                    ),
                  ],
                ),
              );
            }),
          ],
        ],
      ),
    );
  }

  Widget _buildLeaderboardPreview(bool isDark, Color slate800, Color slate500, Color cardBg) {
    if (_globalBoard.isEmpty) {
      return Container(
        margin: const EdgeInsets.only(bottom: 16),
        padding: const EdgeInsets.all(24),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: const Color(0xFFF1F5F9)),
        ),
        child: Center(
          child: Text(
            'No data yet',
            style: GoogleFonts.lexend(
              fontSize: 13,
              color: const Color(0xFF94A3B8),
            ),
          ),
        ),
      );
    }

    final userId = FirebaseAuth.instance.currentUser?.uid;

    return GestureDetector(
      onTap: () => Navigator.push(
        context,
        MaterialPageRoute(builder: (_) => const LeaderboardScreen()),
      ),
      child: Container(
        margin: const EdgeInsets.only(bottom: 16),
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: cardBg,
          borderRadius: BorderRadius.circular(16),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.04),
              blurRadius: 12,
            ),
          ],
        ),
        child: Column(
          children: [
            ..._globalBoard.take(3).map((item) {
              final isMe = item['userId'] == userId;
              final rank = item['rank'] ?? 0;
              final medals = ['', '🥇', '🥈', '🥉'];
              return Padding(
                padding: const EdgeInsets.symmetric(vertical: 6),
                child: Row(
                  children: [
                    SizedBox(
                      width: 28,
                      child: Text(
                        rank <= 3 ? medals[rank] : '#$rank',
                        style: GoogleFonts.lexend(
                          fontSize: rank <= 3 ? 16 : 13,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    CircleAvatar(
                      radius: 16,
                      backgroundColor: isMe
                          ? primaryColor.withValues(alpha: 0.1)
                          : const Color(0xFFF1F5F9),
                      child: Text(
                        _getInitials(item['name'] ?? 'S'),
                        style: GoogleFonts.lexend(
                          fontSize: 10,
                          fontWeight: FontWeight.w700,
                          color: isMe ? primaryColor : const Color(0xFF64748B),
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        isMe ? 'You' : (item['name'] ?? 'Student'),
                        style: GoogleFonts.lexend(
                          fontSize: 13,
                          fontWeight: isMe ? FontWeight.w700 : FontWeight.w500,
                          color: isMe ? primaryColor : const Color(0xFF0F172A),
                        ),
                      ),
                    ),
                    Text(
                      '${item['xp']} XP',
                      style: GoogleFonts.lexend(
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                        color: primaryColor,
                      ),
                    ),
                  ],
                ),
              );
            }),
            if (_globalRank != null) ...[
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 4),
                child: Divider(height: 1, color: Color(0xFFF1F5F9)),
              ),
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 6),
                child: Row(
                  children: [
                    SizedBox(
                      width: 28,
                      child: Text(
                        '#${_globalRank!['rank']}',
                        style: GoogleFonts.lexend(
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                          color: primaryColor,
                        ),
                      ),
                    ),
                    CircleAvatar(
                      radius: 16,
                      backgroundColor: primaryColor.withValues(alpha: 0.1),
                      child: Text(
                        _getInitials(_userData?['name'] ?? 'You'),
                        style: GoogleFonts.lexend(
                          fontSize: 10,
                          fontWeight: FontWeight.w700,
                          color: primaryColor,
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        'You',
                        style: GoogleFonts.lexend(
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                          color: primaryColor,
                        ),
                      ),
                    ),
                    Text(
                      '$_totalXp XP',
                      style: GoogleFonts.lexend(
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                        color: primaryColor,
                      ),
                    ),
                  ],
                ),
              ),
            ],
            const SizedBox(height: 12),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Text(
                  'View Full Leaderboard',
                  style: GoogleFonts.lexend(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: primaryColor,
                  ),
                ),
                const SizedBox(width: 4),
                const Icon(
                  Icons.arrow_forward_ios,
                  size: 12,
                  color: primaryColor,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildProfileHeader(bool isDark, Color slate500) {
    final name = _userData?['name'] ?? 'Student';
    final targetClass = _userData?['class'] ?? 'Class';
    final studyField = _userData?['fieldOfStudy'] ?? 'Student';
    final photoUrl = _userData?['photoUrl'];

    return Container(
      margin: const EdgeInsets.only(bottom: 32),
      child: Column(
        children: [
          Stack(
            clipBehavior: Clip.none,
            children: [
              Container(
                width: 112,
                height: 112,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: isDark ? const Color(0xFF1E293B) : Colors.white,
                  border: Border.all(color: primaryColor, width: 3),
                ),
                child: Padding(
                  padding: const EdgeInsets.all(4.0),
                  child: Container(
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: isDark ? Colors.white10 : const Color(0xFFE2E8F0),
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: photoUrl != null
                        ? Image.network(
                            kIsWeb
                                ? 'https://corsproxy.io/?${Uri.encodeComponent(photoUrl)}'
                                : photoUrl,
                            fit: BoxFit.cover,
                            errorWidget: (context, error, stackTrace) {
                              return Center(
                                child: Text(
                                  _getInitials(name),
                                  style: GoogleFonts.lexend(
                                    fontSize: 32,
                                    fontWeight: FontWeight.bold,
                                    color: primaryColor,
                                  ),
                                ),
                              );
                            },
                          )
                        : Center(
                            child: Text(
                              _getInitials(name),
                              style: GoogleFonts.lexend(
                                fontSize: 32,
                                fontWeight: FontWeight.bold,
                                color: primaryColor,
                              ),
                            ),
                          ),
                  ),
                ),
              ),
              Positioned(
                bottom: 4,
                right: 4,
                child: Container(
                  width: 20,
                  height: 20,
                  decoration: BoxDecoration(
                    color: const Color(0xFF22C55E), // green-500
                    shape: BoxShape.circle,
                    border: Border.all(color: isDark ? const Color(0xFF1E293B) : Colors.white, width: 2),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Text(
            name,
            style: GoogleFonts.lexend(
              fontSize: 24,
              fontWeight: FontWeight.bold,
              color: isDark ? Colors.white : const Color(0xFF0F172A),
            ),
          ),
          const SizedBox(height: 4),
          Text(
            '${studyField.toString().toUpperCase()} Aspirant • $targetClass',
            style: GoogleFonts.lexend(
              fontSize: 14,
              fontWeight: FontWeight.w500,
              color: slate500,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSectionHeader(String title, {bool showViewAll = false}) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Text(
            title,
            style: GoogleFonts.lexend(
              fontSize: 18,
              fontWeight: FontWeight.bold,
              color: slate800,
            ),
          ),
          if (showViewAll)
            InkWell(
              onTap: () {
                if (title.contains('Leaderboard')) {
                  Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (_) => const LeaderboardScreen(),
                    ),
                  );
                }
              },
              child: Text(
                'View All',
                style: GoogleFonts.lexend(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: primaryColor,
                ),
              ),
            ),
        ],
      ),
    );
  }

  // ── Recently Used Apps (from SharedPreferences) ──
  Widget _buildRecentAppsRow(Color slate500, Color cardBg) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    if (_recentApps.isEmpty) {
      return Container(
        margin: const EdgeInsets.only(bottom: 32),
        padding: const EdgeInsets.all(24),
        decoration: BoxDecoration(
          color: cardBg,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: isDark ? Colors.white10 : const Color(0xFFF1F5F9)),
        ),
        child: Center(
          child: Text(
            'No apps opened yet. Explore apps from the home screen!',
            textAlign: TextAlign.center,
            style: GoogleFonts.lexend(fontSize: 13, color: slate500),
          ),
        ),
      );
    }
    return Container(
      margin: const EdgeInsets.only(bottom: 32),
      height: 120,
      child: ListView.builder(
        scrollDirection: Axis.horizontal,
        clipBehavior: Clip.none,
        itemCount: _recentApps.length,
        itemBuilder: (context, i) {
          final app = _recentApps[i];
          final title = app['title']?.toString() ?? 'App';
          final iconUrl = app['iconUrl']?.toString();
          final hasIcon = iconUrl != null && iconUrl.isNotEmpty;

          final gradients = [
            [const Color(0xFF6366F1), const Color(0xFF4F46E5)],
            [const Color(0xFF06B6D4), const Color(0xFF0891B2)],
            [const Color(0xFFF43F5E), const Color(0xFFE11D48)],
            [const Color(0xFF8B5CF6), const Color(0xFF7C3AED)],
            [const Color(0xFF10B981), const Color(0xFF059669)],
            [const Color(0xFFF97316), const Color(0xFFEA580C)],
          ];

          final grad = gradients[i % gradients.length];

          return _AnimatedRecentCard(
            app: app,
            title: title,
            iconUrl: iconUrl,
            hasIcon: hasIcon,
            grad: grad,
            cardBg: cardBg,
            onTap: () {
              Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (_) =>
                      AppDetailScreen(appId: app['id'], appName: title),
                ),
              ).then((_) => _fetchRecentApps());
            },
          );
        },
      ),
    );
  }

  Widget _buildAppIcon({
    required IconData icon,
    required Color color,
    required String title,
  }) {
    return Container(
      width: 80,
      margin: const EdgeInsets.only(right: 16),
      child: Column(
        children: [
          Container(
            width: 64,
            height: 64,
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: const Color(0xFFF1F5F9)),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.03),
                  blurRadius: 4,
                  offset: const Offset(0, 1),
                ),
              ],
            ),
            child: Center(child: Icon(icon, color: color, size: 32)),
          ),
          const SizedBox(height: 8),
          Text(
            title,
            textAlign: TextAlign.center,
            style: GoogleFonts.lexend(
              fontSize: 11,
              fontWeight: FontWeight.w500,
              color: const Color(0xFF475569),
            ),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
        ],
      ),
    );
  }

  // ── Quick Stats ──
  Widget _buildQuickStats(Color slate800, Color slate500) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      margin: const EdgeInsets.only(bottom: 32),
      child: Row(
        children: [
          Expanded(
            child: _statCard(
              icon: Icons.apps_rounded,
              iconColor: primaryColor,
              iconBg: isDark ? primaryColor.withValues(alpha: 0.2) : const Color(0xFFE2EDFD),
              value: '$_totalApps',
              label: 'Available Apps',
              slate800: slate800,
              slate500: slate500,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: _statCard(
              icon: Icons.history_rounded,
              iconColor: const Color(0xFFF59E0B),
              iconBg: isDark ? const Color(0xFFF59E0B).withValues(alpha: 0.2) : const Color(0xFFFEF3C7),
              value: '${_recentApps.length}',
              label: 'Apps Used',
              slate800: slate800,
              slate500: slate500,
            ),
          ),
        ],
      ),
    );
  }

  Widget _statCard({
    required IconData icon,
    required Color iconColor,
    required Color iconBg,
    required String value,
    required String label,
    required Color slate800,
    required Color slate500,
  }) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: isDark ? const Color(0xFF1E293B) : Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: isDark ? Colors.white10 : const Color(0xFFF1F5F9)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.02),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        children: [
          Container(
            width: 36,
            height: 36,
            decoration: BoxDecoration(
              color: iconBg,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Center(child: Icon(icon, color: iconColor, size: 20)),
          ),
          const SizedBox(height: 10),
          Text(
            value,
            style: GoogleFonts.lexend(
              fontSize: 20,
              fontWeight: FontWeight.w800,
              color: slate800,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            label,
            textAlign: TextAlign.center,
            style: GoogleFonts.lexend(
              fontSize: 10,
              fontWeight: FontWeight.w500,
              color: slate500,
            ),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
        ],
      ),
    );
  }

  // ── Bookmarked Books Section ──
  Widget _buildBookmarkedBooksSection() {
    final coverColors = [
      const Color(0xFF1E3A8A),
      const Color(0xFF065F46),
      const Color(0xFF4C1D95),
      const Color(0xFF9A3412),
      const Color(0xFF991B1B),
    ];

    return SizedBox(
      height: 320,

      child: ListView.builder(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 4),
        itemCount: _bookmarkedBooks.length,
        itemBuilder: (_, i) {
          final book = _bookmarkedBooks[i];
          final title = book['title']?.toString() ?? 'Untitled';
          final author = book['author']?.toString() ?? '';
          final coverUrl = book['coverUrl']?.toString();
          final rating = book['rating']?.toString() ?? '0';

          return GestureDetector(
            onTap: () => Navigator.push(
              context,
              MaterialPageRoute(
                builder: (_) =>
                    BookDetailScreen(book: Map<String, dynamic>.from(book)),
              ),
            ).then((_) => _fetchBookmarks()),
            child: Container(
              width: 130,
              margin: const EdgeInsets.only(right: 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Cover (9:16)
                  AspectRatio(
                    aspectRatio: 9 / 16,
                    child: Container(
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(14),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withValues(alpha: 0.1),
                            blurRadius: 10,
                            offset: const Offset(0, 4),
                          ),
                        ],
                      ),
                      clipBehavior: Clip.antiAlias,
                      child: Stack(
                        children: [
                          Positioned.fill(
                            child: coverUrl != null && coverUrl.isNotEmpty
                                ? Image.network(
                                    coverUrl,
                                    fit: BoxFit.cover,
                                    errorBuilder: (_, __, ___) => Container(
                                      color:
                                          coverColors[title.length %
                                              coverColors.length],
                                      child: Center(
                                        child: Padding(
                                          padding: const EdgeInsets.all(8),
                                          child: Text(
                                            title,
                                            textAlign: TextAlign.center,
                                            style: GoogleFonts.lexend(
                                              fontSize: 10,
                                              fontWeight: FontWeight.w700,
                                              color: Colors.white70,
                                            ),
                                          ),
                                        ),
                                      ),
                                    ),
                                  )
                                : Container(
                                    color:
                                        coverColors[title.length %
                                            coverColors.length],
                                    child: Center(
                                      child: Padding(
                                        padding: const EdgeInsets.all(8),
                                        child: Text(
                                          title,
                                          textAlign: TextAlign.center,
                                          style: GoogleFonts.lexend(
                                            fontSize: 10,
                                            fontWeight: FontWeight.w700,
                                            color: Colors.white70,
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),
                          ),
                          // Bookmark indicator
                          Positioned(
                            top: 6,
                            right: 6,
                            child: Container(
                              width: 24,
                              height: 24,
                              decoration: BoxDecoration(
                                color: primaryColor,
                                shape: BoxShape.circle,
                                boxShadow: [
                                  BoxShadow(
                                    color: Colors.black.withValues(alpha: 0.15),
                                    blurRadius: 4,
                                  ),
                                ],
                              ),
                              child: const Icon(
                                Icons.bookmark_rounded,
                                size: 13,
                                color: Colors.white,
                              ),
                            ),
                          ),
                          // Rating badge
                          Positioned(
                            bottom: 6,
                            left: 6,
                            child: Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 6,
                                vertical: 3,
                              ),
                              decoration: BoxDecoration(
                                color: Colors.black.withValues(alpha: 0.6),
                                borderRadius: BorderRadius.circular(6),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  const Icon(
                                    Icons.star_rounded,
                                    size: 10,
                                    color: Color(0xFFFBBF24),
                                  ),
                                  const SizedBox(width: 2),
                                  Text(
                                    rating,
                                    style: GoogleFonts.lexend(
                                      fontSize: 9,
                                      fontWeight: FontWeight.w700,
                                      color: Colors.white,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    title,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: GoogleFonts.lexend(
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      color: slate800,
                      height: 1.2,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    author,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: GoogleFonts.lexend(fontSize: 9, color: slate500),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  // ── Downloaded Books Section ──
  Widget _buildDownloadedBooksSection() {
    final coverColors = [
      const Color(0xFF1E3A8A),
      const Color(0xFF065F46),
      const Color(0xFF4C1D95),
      const Color(0xFF9A3412),
      const Color(0xFF991B1B),
    ];

    return SizedBox(
      height: 240,
      child: ListView.builder(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 4),
        itemCount: _downloadedBooks.length,
        itemBuilder: (_, i) {
          final book = _downloadedBooks[i];
          final title = book['title']?.toString() ?? 'Untitled';
          final author = book['author']?.toString() ?? '';
          final coverUrl = book['coverUrl']?.toString();
          final localPath = book['localPath']?.toString();

          return GestureDetector(
            onTap: () {
              if (localPath != null) {
                Navigator.push(
                  context,
                  MaterialPageRoute(
                    builder: (_) => PdfViewerScreen(
                      pdfSource: localPath,
                      title: title,
                      isLocal: true,
                    ),
                  ),
                ).then((_) => _fetchDownloadedBooks());
              }
            },
            child: Container(
              width: 120,
              margin: const EdgeInsets.only(right: 14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Compact Cover
                  AspectRatio(
                    aspectRatio: 3 / 4,
                    child: Container(
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(12),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withValues(alpha: 0.1),
                            blurRadius: 8,
                            offset: const Offset(0, 3),
                          ),
                        ],
                      ),
                      clipBehavior: Clip.antiAlias,
                      child: Stack(
                        children: [
                          Positioned.fill(
                            child: coverUrl != null && coverUrl.isNotEmpty
                                ? Image.network(
                                    coverUrl,
                                    fit: BoxFit.cover,
                                    errorBuilder: (_, __, ___) => Container(
                                      color:
                                          coverColors[title.length %
                                              coverColors.length],
                                      child: Center(
                                        child: Padding(
                                          padding: const EdgeInsets.all(8),
                                          child: Text(
                                            title.isNotEmpty ? title[0] : '?',
                                            style: GoogleFonts.lexend(
                                              fontSize: 24,
                                              fontWeight: FontWeight.w800,
                                              color: Colors.white70,
                                            ),
                                          ),
                                        ),
                                      ),
                                    ),
                                  )
                                : Container(
                                    color:
                                        coverColors[title.length %
                                            coverColors.length],
                                    child: Center(
                                      child: Padding(
                                        padding: const EdgeInsets.all(8),
                                        child: Text(
                                          title.isNotEmpty ? title[0] : '?',
                                          style: GoogleFonts.lexend(
                                            fontSize: 24,
                                            fontWeight: FontWeight.w800,
                                            color: Colors.white70,
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),
                          ),
                          // Offline badge
                          Positioned(
                            bottom: 6,
                            right: 6,
                            child: Container(
                              padding: const EdgeInsets.all(4),
                              decoration: const BoxDecoration(
                                color: Color(0xFF10B981),
                                shape: BoxShape.circle,
                              ),
                              child: const Icon(
                                Icons.download_done_rounded,
                                size: 10,
                                color: Colors.white,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    title,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: GoogleFonts.lexend(
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      color: slate800,
                      height: 1.2,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    author,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: GoogleFonts.lexend(fontSize: 9, color: slate500),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  // ── Contributions Section Header ──
  Widget _buildContributionsSectionHeader(Color slate800) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Text(
            '📚 Your Contributions',
            style: GoogleFonts.lexend(
              fontSize: 18,
              fontWeight: FontWeight.bold,
              color: slate800,
            ),
          ),
          if (_contributions.length > 5)
            InkWell(
              onTap: () {
                final userId = FirebaseAuth.instance.currentUser?.uid;
                if (userId != null) {
                  Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (_) => AllContributionsScreen(userId: userId),
                    ),
                  ).then((_) => _fetchContributions());
                }
              },
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    'Show All',
                    style: GoogleFonts.lexend(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: primaryColor,
                    ),
                  ),
                  const SizedBox(width: 3),
                  const Icon(
                    Icons.arrow_forward_ios,
                    size: 11,
                    color: primaryColor,
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }

  // ── Contributions Section ──
  Widget _buildContributionsSection(Color slate800, Color slate500, Color cardBg) {
    final displayBooks = _contributions.take(5).toList();
    final coverColors = [
      const Color(0xFF1E3A8A),
      const Color(0xFF065F46),
      const Color(0xFF4C1D95),
      const Color(0xFF9A3412),
      const Color(0xFF991B1B),
    ];

    return Container(
      margin: const EdgeInsets.only(bottom: 24),
      child: Column(
        children: displayBooks.map((book) {
          final title = book['title']?.toString() ?? 'Untitled';
          final author = book['author']?.toString() ?? '';
          final category = book['category']?.toString() ?? '';
          final status = book['status']?.toString() ?? 'pending';
          final coverUrl = book['coverUrl']?.toString();
          final isApproved = status == 'approved';

          return GestureDetector(
            onTap: isApproved
                ? () => Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (_) => BookDetailScreen(
                        book: Map<String, dynamic>.from(book),
                      ),
                    ),
                  )
                : null,
            child: Container(
              margin: const EdgeInsets.only(bottom: 10),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: cardBg,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: const Color(0xFFF1F5F9)),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withValues(alpha: 0.02),
                    blurRadius: 6,
                    offset: const Offset(0, 2),
                  ),
                ],
              ),
              child: Row(
                children: [
                  // Mini cover
                  Container(
                    width: 44,
                    height: 58,
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(8),
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: coverUrl != null && coverUrl.isNotEmpty
                        ? Image.network(
                            coverUrl,
                            fit: BoxFit.cover,
                            errorBuilder: (_, __, ___) => Container(
                              color:
                                  coverColors[title.length %
                                      coverColors.length],
                              child: Center(
                                child: Text(
                                  title.isNotEmpty ? title[0] : '?',
                                  style: GoogleFonts.lexend(
                                    fontSize: 14,
                                    fontWeight: FontWeight.w800,
                                    color: Colors.white70,
                                  ),
                                ),
                              ),
                            ),
                          )
                        : Container(
                            color:
                                coverColors[title.length % coverColors.length],
                            child: Center(
                              child: Text(
                                title.isNotEmpty ? title[0] : '?',
                                style: GoogleFonts.lexend(
                                  fontSize: 14,
                                  fontWeight: FontWeight.w800,
                                  color: Colors.white70,
                                ),
                              ),
                            ),
                          ),
                  ),
                  const SizedBox(width: 12),
                  // Info
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          title,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: GoogleFonts.lexend(
                            fontSize: 13,
                            fontWeight: FontWeight.w700,
                            color: slate800,
                          ),
                        ),
                        if (author.isNotEmpty)
                          Text(
                            author,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: GoogleFonts.lexend(
                              fontSize: 10,
                              color: slate500,
                            ),
                          ),
                        const SizedBox(height: 5),
                        Row(
                          children: [
                            // Status badge
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 7,
                                vertical: 2,
                              ),
                              decoration: BoxDecoration(
                                color: isApproved
                                    ? const Color(
                                        0xFF22C55E,
                                      ).withValues(alpha: 0.1)
                                    : const Color(
                                        0xFFF59E0B,
                                      ).withValues(alpha: 0.1),
                                borderRadius: BorderRadius.circular(5),
                                border: Border.all(
                                  color: isApproved
                                      ? const Color(
                                          0xFF22C55E,
                                        ).withValues(alpha: 0.3)
                                      : const Color(
                                          0xFFF59E0B,
                                        ).withValues(alpha: 0.3),
                                ),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(
                                    isApproved
                                        ? Icons.check_circle
                                        : Icons.pending,
                                    size: 9,
                                    color: isApproved
                                        ? const Color(0xFF22C55E)
                                        : const Color(0xFFF59E0B),
                                  ),
                                  const SizedBox(width: 3),
                                  Text(
                                    isApproved ? 'Approved' : 'Pending',
                                    style: GoogleFonts.lexend(
                                      fontSize: 9,
                                      fontWeight: FontWeight.w600,
                                      color: isApproved
                                          ? const Color(0xFF15803D)
                                          : const Color(0xFFD97706),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            if (category.isNotEmpty) ...[
                              const SizedBox(width: 6),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 6,
                                  vertical: 2,
                                ),
                                decoration: BoxDecoration(
                                  color: primaryColor.withValues(alpha: 0.06),
                                  borderRadius: BorderRadius.circular(5),
                                ),
                                child: Text(
                                  category,
                                  style: GoogleFonts.lexend(
                                    fontSize: 9,
                                    fontWeight: FontWeight.w600,
                                    color: primaryColor,
                                  ),
                                ),
                              ),
                            ],
                          ],
                        ),
                      ],
                    ),
                  ),
                  if (isApproved)
                    const Icon(
                      Icons.arrow_forward_ios,
                      size: 12,
                      color: slate500,
                    ),
                ],
              ),
            ),
          );
        }).toList(),
      ),
    );
  }
}

// ── Animated Recent Card Widget ──
class _AnimatedRecentCard extends StatefulWidget {
  final Map<String, dynamic> app;
  final String title;
  final String? iconUrl;
  final bool hasIcon;
  final List<Color> grad;
  final Color cardBg;
  final VoidCallback onTap;

  const _AnimatedRecentCard({
    required this.app,
    required this.title,
    required this.iconUrl,
    required this.hasIcon,
    required this.grad,
    required this.cardBg,
    required this.onTap,
  });

  @override
  State<_AnimatedRecentCard> createState() => _AnimatedRecentCardState();
}

class _AnimatedRecentCardState extends State<_AnimatedRecentCard> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return GestureDetector(
      onTapDown: (_) => setState(() => _pressed = true),
      onTapUp: (_) => setState(() => _pressed = false),
      onTapCancel: () => setState(() => _pressed = false),
      onTap: widget.onTap,
      child: AnimatedScale(
        scale: _pressed ? 0.95 : 1.0,
        duration: const Duration(milliseconds: 100),
        child: Container(
          width: 95,
          margin: const EdgeInsets.only(right: 16),
          decoration: BoxDecoration(
            color: widget.cardBg,
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: isDark ? Colors.white10 : const Color(0xFFF1F5F9)),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: _pressed ? 0.02 : 0.05),
                blurRadius: _pressed ? 4 : 12,
                offset: const Offset(0, 4),
              ),
            ],
          ),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Container(
                width: 52,
                height: 52,
                decoration: BoxDecoration(
                  gradient: !widget.hasIcon
                      ? LinearGradient(
                          colors: widget.grad,
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                        )
                      : null,
                  borderRadius: BorderRadius.circular(16),
                  boxShadow: [
                    BoxShadow(
                      color: (widget.hasIcon ? Colors.black : widget.grad[0])
                          .withValues(alpha: 0.15),
                      blurRadius: 8,
                      offset: const Offset(0, 3),
                    ),
                  ],
                ),
                clipBehavior: Clip.antiAlias,
                child: widget.hasIcon
                    ? Image.network(
                        widget.iconUrl!,
                        width: 52,
                        height: 52,
                        fit: BoxFit.cover,
                        errorBuilder: (_, __, ___) => Center(
                          child: Text(
                            widget.title.isNotEmpty
                                ? widget.title[0].toUpperCase()
                                : '?',
                            style: GoogleFonts.lexend(
                              fontSize: 20,
                              fontWeight: FontWeight.w800,
                              color: Colors.white,
                            ),
                          ),
                        ),
                      )
                    : Center(
                        child: Text(
                          widget.title.isNotEmpty
                              ? widget.title[0].toUpperCase()
                              : '?',
                          style: GoogleFonts.lexend(
                            fontSize: 20,
                            fontWeight: FontWeight.w800,
                            color: Colors.white,
                          ),
                        ),
                      ),
              ),
              const SizedBox(height: 10),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 8),
                child: Text(
                  widget.title,
                  textAlign: TextAlign.center,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: GoogleFonts.lexend(
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    color: const Color(0xFF1E293B),
                    height: 1.2,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
