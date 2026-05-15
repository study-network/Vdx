import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:http/http.dart' as http;
import 'api_service.dart';
import 'exp_service.dart';

const Color _primaryColor = Color(0xFF000AC3);

class Achievement {
  final String id;
  final String title;
  final String description;
  final IconData icon;
  final Color color;
  final int requiredCount;
  final String type; // 'lesson', 'streak', 'enroll', 'book'

  const Achievement({
    required this.id,
    required this.title,
    required this.description,
    required this.icon,
    required this.color,
    required this.requiredCount,
    this.type = 'lesson',
  });
}

const List<Achievement> achievementsList = [
  Achievement(id: 'first_lesson', title: 'First Step', description: 'Watch your first lecture', icon: Icons.play_circle, color: Color(0xFF3B82F6), requiredCount: 1),
  Achievement(id: 'five_lessons', title: 'Getting Started', description: 'Watch 5 lectures', icon: Icons.local_fire_department, color: Color(0xFFF59E0B), requiredCount: 5),
  Achievement(id: 'ten_lessons', title: 'Knowledge Seeker', description: 'Watch 10 lectures', icon: Icons.school, color: Color(0xFF8B5CF6), requiredCount: 10),
  Achievement(id: 'twenty_five_lessons', title: 'Dedicated Learner', description: 'Watch 25 lectures', icon: Icons.workspace_premium, color: Color(0xFF10B981), requiredCount: 25),
  Achievement(id: 'fifty_lessons', title: 'Master Scholar', description: 'Watch 50 lectures', icon: Icons.emoji_events, color: Color(0xFFEF4444), requiredCount: 50),
  Achievement(id: 'streak_3', title: 'Consistent', description: '3-day study streak', icon: Icons.bolt, color: Color(0xFFF97316), requiredCount: 3, type: 'streak'),
  Achievement(id: 'streak_7', title: 'Week Warrior', description: '7-day study streak', icon: Icons.military_tech, color: Color(0xFF6366F1), requiredCount: 7, type: 'streak'),
  Achievement(id: 'streak_30', title: 'Unstoppable', description: '30-day study streak', icon: Icons.diamond, color: Color(0xFFEC4899), requiredCount: 30, type: 'streak'),
  Achievement(id: 'first_enroll', title: 'Explorer', description: 'Open your first app', icon: Icons.explore, color: Color(0xFF14B8A6), requiredCount: 1, type: 'enroll'),
  Achievement(id: 'first_book', title: 'Bookworm', description: 'Upload your first book', icon: Icons.auto_stories, color: Color(0xFF0EA5E9), requiredCount: 1, type: 'book'),
];

class StreakService {
  static const _streakKey = 'study_streak';
  static const _lastStudyKey = 'last_study_date';
  static const _totalViewedKey = 'total_viewed_count';
  static const _unlockedKey = 'unlocked_achievements';
  static const _xpKey = 'total_xp';

  // ── XP Configuration ──
  static const int xpPerLecture = 15;
  static const int xpPerPdf = 5;
  static const int xpPerDailyStreak = 10;
  static const int xpPerAchievement = 25;
  static const int xpStreak7Bonus = 100;
  static const int xpStreak30Bonus = 500;

  // ── Level Thresholds ──
  static const List<Map<String, dynamic>> levels = [
    {'level': 1, 'title': 'Beginner', 'xp': 0, 'icon': '🌱'},
    {'level': 2, 'title': 'Learner', 'xp': 100, 'icon': '📖'},
    {'level': 3, 'title': 'Scholar', 'xp': 300, 'icon': '🎓'},
    {'level': 4, 'title': 'Expert', 'xp': 600, 'icon': '⭐'},
    {'level': 5, 'title': 'Master', 'xp': 1000, 'icon': '🏆'},
    {'level': 6, 'title': 'Genius', 'xp': 1800, 'icon': '💎'},
    {'level': 7, 'title': 'Legend', 'xp': 3000, 'icon': '👑'},
  ];

  static Map<String, dynamic> getLevelInfo(int xp) {
    Map<String, dynamic> current = levels[0];
    for (final lvl in levels) {
      if (xp >= (lvl['xp'] as int)) current = lvl;
    }
    return current;
  }

  static Map<String, dynamic>? getNextLevel(int xp) {
    for (final lvl in levels) {
      if (xp < (lvl['xp'] as int)) return lvl;
    }
    return null;
  }

  static Future<int> getXp() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getInt(_xpKey) ?? 0;
  }

  static Future<int> addXp(int amount) async {
    final prefs = await SharedPreferences.getInstance();
    int total = (prefs.getInt(_xpKey) ?? 0) + amount;
    await prefs.setInt(_xpKey, total);
    return total;
  }

  static Future<int> getStreak() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getInt(_streakKey) ?? 0;
  }

  static Future<int> getLongestStreak() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getInt('longest_streak') ?? 0;
  }

  static Future<int> getTotalViewed() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getInt(_totalViewedKey) ?? 0;
  }

  static Future<List<String>> getUnlocked() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getStringList(_unlockedKey) ?? [];
  }

  /// Sync streak data FROM server (GET). Caches locally for offline.
  static Future<Map<String, dynamic>> syncStreak(String userId) async {
    try {
      final res = await http.get(
        Uri.parse('${ApiService.baseUrl}/streak?userId=$userId'),
        headers: {
          if (ApiService.apiKey.isNotEmpty) 'x-api-key': ApiService.apiKey,
        },
      );
      if (res.statusCode == 200) {
        final data = jsonDecode(res.body)['data'] ?? {};
        // Cache to SharedPreferences
        final prefs = await SharedPreferences.getInstance();
        await prefs.setInt(_streakKey, data['currentStreak'] ?? 0);
        await prefs.setInt('longest_streak', data['longestStreak'] ?? 0);
        await prefs.setInt(_totalViewedKey, data['totalLecturesViewed'] ?? 0);
        if (data['lastStudyDate'] != null) {
          await prefs.setString(_lastStudyKey, data['lastStudyDate']);
        }
        return data;
      }
    } catch (_) {}
    // Fallback to local cache
    final prefs = await SharedPreferences.getInstance();
    return {
      'currentStreak': prefs.getInt(_streakKey) ?? 0,
      'longestStreak': prefs.getInt('longest_streak') ?? 0,
      'totalLecturesViewed': prefs.getInt(_totalViewedKey) ?? 0,
      'isStreakActive': false,
      'studiedToday': false,
    };
  }

  /// Records a study session on SERVER + locally. Returns { 'newUnlocks': [...] }
  static Future<Map<String, dynamic>> recordStudySession() async {
    final userId = FirebaseAuth.instance.currentUser?.uid;
    final prefs = await SharedPreferences.getInstance();

    // 1. Call server to record streak
    int streak = prefs.getInt(_streakKey) ?? 0;
    int totalViewed = (prefs.getInt(_totalViewedKey) ?? 0) + 1;

    if (userId != null) {
      try {
        final res = await http.post(
          Uri.parse('${ApiService.baseUrl}/streak'),
          headers: {
            'Content-Type': 'application/json',
            if (ApiService.apiKey.isNotEmpty) 'x-api-key': ApiService.apiKey,
          },
          body: jsonEncode({'userId': userId}),
        );
        if (res.statusCode == 200) {
          final data = jsonDecode(res.body)['data'] ?? {};
          streak = data['currentStreak'] ?? streak;
          totalViewed = data['totalLecturesViewed'] ?? totalViewed;
          // Cache server values locally
          await prefs.setInt(_streakKey, streak);
          await prefs.setInt('longest_streak', data['longestStreak'] ?? streak);
          await prefs.setInt(_totalViewedKey, totalViewed);
          if (data['studiedToday'] == true) {
            final today = DateTime.now().toUtc().toIso8601String().substring(0, 10);
            await prefs.setString(_lastStudyKey, today);
          }
        }
      } catch (_) {
        // Offline fallback: update locally
        await _updateStreakLocally(prefs);
        totalViewed = (prefs.getInt(_totalViewedKey) ?? 0) + 1;
        await prefs.setInt(_totalViewedKey, totalViewed);
        streak = prefs.getInt(_streakKey) ?? 0;
      }
    } else {
      // No user — local only
      await _updateStreakLocally(prefs);
      await prefs.setInt(_totalViewedKey, totalViewed);
      streak = prefs.getInt(_streakKey) ?? 0;
    }

    // 2. Check achievement unlocks (always local)
    List<String> unlocked = prefs.getStringList(_unlockedKey) ?? [];
    final newUnlocks = <String>[];

    if (totalViewed >= 1 && !unlocked.contains('first_lesson')) newUnlocks.add('first_lesson');
    if (totalViewed >= 5 && !unlocked.contains('five_lessons')) newUnlocks.add('five_lessons');
    if (totalViewed >= 10 && !unlocked.contains('ten_lessons')) newUnlocks.add('ten_lessons');
    if (totalViewed >= 25 && !unlocked.contains('twenty_five_lessons')) newUnlocks.add('twenty_five_lessons');
    if (totalViewed >= 50 && !unlocked.contains('fifty_lessons')) newUnlocks.add('fifty_lessons');
    if (streak >= 3 && !unlocked.contains('streak_3')) newUnlocks.add('streak_3');
    if (streak >= 7 && !unlocked.contains('streak_7')) newUnlocks.add('streak_7');
    if (streak >= 30 && !unlocked.contains('streak_30')) newUnlocks.add('streak_30');

    if (newUnlocks.isNotEmpty) {
      unlocked.addAll(newUnlocks);
      await prefs.setStringList(_unlockedKey, unlocked);
      // Give XP bonus for each achievement unlocked
      await addXp(newUnlocks.length * xpPerAchievement);
    }

    return {'newUnlocks': newUnlocks, 'streak': streak, 'totalViewed': totalViewed};
  }

  /// Local-only streak update (offline fallback)
  static Future<void> _updateStreakLocally(SharedPreferences prefs) async {
    final today = DateTime.now().toUtc().toIso8601String().substring(0, 10);
    final lastDate = prefs.getString(_lastStudyKey) ?? '';
    if (lastDate != today) {
      final yesterday = DateTime.now().toUtc().subtract(const Duration(days: 1)).toIso8601String().substring(0, 10);
      int streak = prefs.getInt(_streakKey) ?? 0;
      streak = (lastDate == yesterday) ? streak + 1 : 1;
      await prefs.setString(_lastStudyKey, today);
      await prefs.setInt(_streakKey, streak);
    }
  }

  static Future<List<String>> recordEnrollment() async {
    final prefs = await SharedPreferences.getInstance();
    int enrollCount = (prefs.getInt('enroll_count') ?? 0) + 1;
    await prefs.setInt('enroll_count', enrollCount);

    List<String> unlocked = prefs.getStringList(_unlockedKey) ?? [];
    final newUnlocks = <String>[];

    if (enrollCount >= 1 && !unlocked.contains('first_enroll')) {
      newUnlocks.add('first_enroll');
    }

    if (newUnlocks.isNotEmpty) {
      unlocked.addAll(newUnlocks);
      await prefs.setStringList(_unlockedKey, unlocked);
      await addXp(newUnlocks.length * xpPerAchievement);
    }
    return newUnlocks;
  }

  static Future<List<String>> recordBookUpload() async {
    final prefs = await SharedPreferences.getInstance();
    int bookCount = (prefs.getInt('book_upload_count') ?? 0) + 1;
    await prefs.setInt('book_upload_count', bookCount);

    List<String> unlocked = prefs.getStringList(_unlockedKey) ?? [];
    final newUnlocks = <String>[];

    if (bookCount >= 1 && !unlocked.contains('first_book')) {
      newUnlocks.add('first_book');
    }

    if (newUnlocks.isNotEmpty) {
      unlocked.addAll(newUnlocks);
      await prefs.setStringList(_unlockedKey, unlocked);
      await addXp(newUnlocks.length * xpPerAchievement);
    }
    return newUnlocks;
  }

  /// Get progress for a specific achievement (0.0 to 1.0)
  static Future<double> getProgress(Achievement a) async {
    final prefs = await SharedPreferences.getInstance();
    int current = 0;
    switch (a.type) {
      case 'lesson':
        current = prefs.getInt(_totalViewedKey) ?? 0;
        break;
      case 'streak':
        current = prefs.getInt(_streakKey) ?? 0;
        break;
      case 'enroll':
        current = prefs.getInt('enroll_count') ?? 0;
        break;
      case 'book':
        current = prefs.getInt('book_upload_count') ?? 0;
        break;
    }
    return (current / a.requiredCount).clamp(0.0, 1.0);
  }
}

// ══════════════════════════════════════════════════
// UI
// ══════════════════════════════════════════════════

class AchievementsScreen extends StatefulWidget {
  const AchievementsScreen({super.key});

  @override
  State<AchievementsScreen> createState() => _AchievementsScreenState();
}

class _AchievementsScreenState extends State<AchievementsScreen>
    with SingleTickerProviderStateMixin {
  int _streak = 0;
  int _totalViewed = 0;
  int _xp = 0;
  List<String> _unlocked = [];
  Map<String, double> _progress = {};
  bool _loading = true;

  late final AnimationController _enterCtrl;

  @override
  void initState() {
    super.initState();
    _enterCtrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 600));
    _loadData();
  }

  @override
  void dispose() {
    _enterCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadData() async {
    final userId = FirebaseAuth.instance.currentUser?.uid;

    // Sync streak from server (falls back to local)
    if (userId != null) {
      await StreakService.syncStreak(userId);
    }

    final streak = await StreakService.getStreak();
    final total = await StreakService.getTotalViewed();
    final unlocked = await StreakService.getUnlocked();

    // Get XP from server (authoritative)
    int xp = 0;
    if (userId != null) {
      final xpData = await ExpService.getUserXp(userId);
      xp = xpData['totalXp'] ?? 0;
    }
    if (xp == 0) xp = await StreakService.getXp(); // fallback

    final Map<String, double> progress = {};
    for (final a in achievementsList) {
      progress[a.id] = await StreakService.getProgress(a);
    }

    if (mounted) {
      setState(() {
        _streak = streak;
        _totalViewed = total;
        _xp = xp;
        _unlocked = unlocked;
        _progress = progress;
        _loading = false;
      });
      _enterCtrl.forward();
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final slate800 = isDark ? Colors.white : const Color(0xFF0F172A);
    final dividerColor = isDark ? Colors.white10 : const Color(0xFFF1F5F9);

    return Scaffold(
      appBar: AppBar(
        elevation: 0,
        scrolledUnderElevation: 0,
        leading: IconButton(
          icon: Icon(Icons.arrow_back_ios_new_rounded, size: 20, color: slate800),
          onPressed: () => Navigator.pop(context),
        ),
        title: Text('Achievements', style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.w700, color: slate800)),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Container(height: 1, color: dividerColor),
        ),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator(color: _primaryColor))
          : FadeTransition(
              opacity: CurvedAnimation(parent: _enterCtrl, curve: Curves.easeOut),
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // ── Streak Card ──
                    _buildStreakHeader(),
                    const SizedBox(height: 24),

                    // ── Section Title ──
                    Text('All Achievements',
                      style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.w800, color: slate800)),
                    const SizedBox(height: 4),
                    Text('${_unlocked.length} of ${achievementsList.length} unlocked',
                      style: GoogleFonts.lexend(fontSize: 12, color: isDark ? Colors.white70 : const Color(0xFF94A3B8))),
                    const SizedBox(height: 16),

                    // ── Achievement Cards ──
                    ...List.generate(achievementsList.length, (index) {
                      return _buildAchievementTile(achievementsList[index], index, isDark);
                    }),

                    const SizedBox(height: 32),
                  ],
                ),
              ),
            ),
    );
  }

  Widget _buildStreakHeader() {
    final levelInfo = StreakService.getLevelInfo(_xp);
    final nextLevel = StreakService.getNextLevel(_xp);
    final levelProgress = nextLevel != null
        ? ((_xp - (levelInfo['xp'] as int)) / ((nextLevel['xp'] as int) - (levelInfo['xp'] as int))).clamp(0.0, 1.0)
        : 1.0;

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF4F46E5), Color(0xFF000AC3)],
        ),
        borderRadius: BorderRadius.circular(20),
        boxShadow: [BoxShadow(color: _primaryColor.withValues(alpha: 0.3), blurRadius: 20, offset: const Offset(0, 8))],
      ),
      child: Column(
        children: [
          // Level badge
          Text(levelInfo['icon'] ?? '🌱', style: const TextStyle(fontSize: 36)),
          const SizedBox(height: 4),
          Text('Level ${levelInfo['level']} • ${levelInfo['title']}', style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w700, color: const Color(0xFFFBBF24))),
          const SizedBox(height: 4),
          Text('$_xp XP', style: GoogleFonts.lexend(fontSize: 36, fontWeight: FontWeight.w900, color: Colors.white, height: 1.1)),
          if (nextLevel != null) ...[
            const SizedBox(height: 8),
            ClipRRect(
              borderRadius: BorderRadius.circular(4),
              child: LinearProgressIndicator(
                value: levelProgress,
                backgroundColor: Colors.white.withValues(alpha: 0.15),
                valueColor: const AlwaysStoppedAnimation(Color(0xFFFBBF24)),
                minHeight: 6,
              ),
            ),
            const SizedBox(height: 4),
            Text('${nextLevel['xp'] - _xp} XP to ${nextLevel['title']}', style: GoogleFonts.lexend(fontSize: 11, color: Colors.white60)),
          ],
          const SizedBox(height: 16),
          Wrap(
            alignment: WrapAlignment.center,
            spacing: 10,
            runSpacing: 8,
            children: [
              _buildStatPill(Icons.local_fire_department, '$_streak', 'Streak'),
              _buildStatPill(Icons.visibility, '$_totalViewed', 'Viewed'),
              _buildStatPill(Icons.emoji_events, '${_unlocked.length}/${achievementsList.length}', 'Badges'),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildStatPill(IconData icon, String value, String label) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.15),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 15, color: Colors.white70),
          const SizedBox(width: 5),
          Text(value, style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w700, color: Colors.white)),
          const SizedBox(width: 4),
          Text(label, style: GoogleFonts.lexend(fontSize: 11, color: Colors.white60)),
        ],
      ),
    );
  }

  // ── List-style achievement tile (no overflow issues) ──
  Widget _buildAchievementTile(Achievement a, int index, bool isDark) {
    final isUnlocked = _unlocked.contains(a.id);
    final progress = _progress[a.id] ?? 0.0;
    final cardBg = isDark ? const Color(0xFF1E293B) : Colors.white;
    final titleColor = isUnlocked ? (isDark ? Colors.white : const Color(0xFF0F172A)) : (isDark ? Colors.white38 : const Color(0xFF94A3B8));
    final descColor = isUnlocked ? (isDark ? Colors.white70 : const Color(0xFF64748B)) : (isDark ? Colors.white24 : const Color(0xFFCBD5E1));

    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0.0, end: 1.0),
      duration: Duration(milliseconds: 400 + (index * 60)),
      curve: Curves.easeOutCubic,
      builder: (_, val, child) => Opacity(
        opacity: val,
        child: Transform.translate(offset: Offset(0, 20 * (1 - val)), child: child),
      ),
      child: Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: isUnlocked ? cardBg : (isDark ? Colors.white.withValues(alpha: 0.03) : const Color(0xFFF8FAFC)),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: isUnlocked ? a.color.withValues(alpha: 0.3) : (isDark ? Colors.white10 : const Color(0xFFE2E8F0)),
            width: isUnlocked ? 1.5 : 1,
          ),
          boxShadow: isUnlocked
              ? [BoxShadow(color: a.color.withValues(alpha: 0.1), blurRadius: 12, offset: const Offset(0, 4))]
              : [],
        ),
        child: Row(
          children: [
            // Icon
            Container(
              width: 48,
              height: 48,
              decoration: BoxDecoration(
                color: isUnlocked ? a.color.withValues(alpha: 0.1) : const Color(0xFFE2E8F0),
                borderRadius: BorderRadius.circular(14),
              ),
              child: Icon(a.icon, size: 24, color: isUnlocked ? a.color : const Color(0xFFCBD5E1)),
            ),
            const SizedBox(width: 14),
            // Text + progress
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(a.title,
                          style: GoogleFonts.lexend(
                            fontSize: 14, fontWeight: FontWeight.w700,
                            color: titleColor,
                          )),
                      ),
                      if (isUnlocked)
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: a.color.withValues(alpha: 0.1),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Text('✓ Unlocked',
                            style: GoogleFonts.lexend(fontSize: 9, fontWeight: FontWeight.w700, color: a.color)),
                        )
                      else
                        Icon(Icons.lock_outline_rounded, size: 16, color: const Color(0xFFCBD5E1)),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(a.description,
                    style: GoogleFonts.lexend(
                      fontSize: 11,
                      color: descColor,
                    )),
                  if (!isUnlocked) ...[
                    const SizedBox(height: 8),
                    // Progress bar
                    ClipRRect(
                      borderRadius: BorderRadius.circular(4),
                      child: LinearProgressIndicator(
                        value: progress,
                        backgroundColor: isDark ? Colors.white10 : const Color(0xFFE2E8F0),
                        valueColor: AlwaysStoppedAnimation(a.color.withValues(alpha: 0.5)),
                        minHeight: 4,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '${(progress * a.requiredCount).toInt()}/${a.requiredCount}',
                      style: GoogleFonts.lexend(fontSize: 10, color: const Color(0xFF94A3B8), fontWeight: FontWeight.w600),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
