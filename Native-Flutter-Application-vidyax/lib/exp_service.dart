import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'api_service.dart';

/// Centralized EXP service — talks to Supabase via our API
class ExpService {
  /// Daily XP cap from video watching
  static const int dailyXpCap = 200;

  /// Award XP for watching a video
  /// Returns actual XP awarded (0 if duplicate or capped)
  static Future<int> awardVideoXp({
    required String userId,
    required String appId,
    required String videoId,
    required int xp,
    required int watchMinutes,
    int bonusXp = 0,
  }) async {
    try {
      final res = await http.post(
        Uri.parse('${ApiService.baseUrl}/exp'),
        headers: {
          'Content-Type': 'application/json',
          if (ApiService.apiKey.isNotEmpty) 'x-api-key': ApiService.apiKey,
        },
        body: jsonEncode({
          'userId': userId,
          'appId': appId,
          'videoId': videoId,
          'xp': xp,
          'watchMinutes': watchMinutes,
          'bonusXp': bonusXp,
        }),
      );

      if (res.statusCode == 200) {
        final data = jsonDecode(res.body);
        final awarded = data['data']?['xpAwarded'] ?? 0;
        if (awarded > 0) {
          await _trackDailyXp(awarded);
        }
        return awarded;
      }
    } catch (e) {
      // Silent fail — XP will sync on next successful call
    }
    return 0;
  }

  /// Get user's total XP and per-app breakdown
  static Future<Map<String, dynamic>> getUserXp(String userId) async {
    try {
      final res = await http.get(
        Uri.parse('${ApiService.baseUrl}/exp?userId=$userId'),
        headers: {
          if (ApiService.apiKey.isNotEmpty) 'x-api-key': ApiService.apiKey,
        },
      );

      if (res.statusCode == 200) {
        final data = jsonDecode(res.body);
        return data['data'] ?? {'totalXp': 0, 'perApp': []};
      }
    } catch (e) {
      // Silent fail
    }
    return {'totalXp': 0, 'perApp': []};
  }

  /// Get leaderboard (per-app or global)
  static Future<Map<String, dynamic>> getLeaderboard({
    String? appId,
    required String userId,
    int limit = 50,
  }) async {
    try {
      String url = '${ApiService.baseUrl}/exp/leaderboard?userId=$userId&limit=$limit';
      if (appId != null && appId.isNotEmpty) {
        url += '&appId=$appId';
      }

      final res = await http.get(
        Uri.parse(url),
        headers: {
          if (ApiService.apiKey.isNotEmpty) 'x-api-key': ApiService.apiKey,
        },
      );

      if (res.statusCode == 200) {
        final data = jsonDecode(res.body);
        return data['data'] ?? {'leaderboard': [], 'userRank': null};
      }
    } catch (e) {
      // Silent fail
    }
    return {'leaderboard': [], 'userRank': null};
  }

  // ── Daily XP Cap Tracking ──

  static String _todayKey() {
    final today = DateTime.now().toUtc().toIso8601String().substring(0, 10);
    return 'daily_xp_$today';
  }

  /// Get how much XP has been earned today from video watching
  static Future<int> getDailyXpEarned() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getInt(_todayKey()) ?? 0;
  }

  /// Check if the daily XP cap has been reached
  static Future<bool> isDailyCapReached() async {
    final earned = await getDailyXpEarned();
    return earned >= dailyXpCap;
  }

  /// Track XP earned today (internal helper)
  static Future<void> _trackDailyXp(int amount) async {
    final prefs = await SharedPreferences.getInstance();
    final key = _todayKey();
    final current = prefs.getInt(key) ?? 0;
    await prefs.setInt(key, current + amount);
  }

  /// Get remaining XP allowed today
  static Future<int> getRemainingDailyXp() async {
    final earned = await getDailyXpEarned();
    return (dailyXpCap - earned).clamp(0, dailyXpCap);
  }
}
