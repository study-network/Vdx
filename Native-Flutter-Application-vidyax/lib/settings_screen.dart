import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'widgets/app_toast.dart';
import 'theme_service.dart';

const Color _primaryColor = Color(0xFF000AC3);

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  // ── Toggle states ──
  bool _notifications = true;
  bool _dailyReminder = true;
  bool _streakAlerts = true;
  bool _autoPlay = false;
  bool _downloadOverWifi = true;
  bool _darkMode = false;
  bool _hapticFeedback = true;
  bool _showXpAnimations = true;
  bool _compactMode = false;
  String _appVersion = '1.0.0';

  static const String _prefNotif = 'settings_notifications';
  static const String _prefReminder = 'settings_daily_reminder';
  static const String _prefStreak = 'settings_streak_alerts';
  static const String _prefAutoPlay = 'settings_auto_play';
  static const String _prefWifi = 'settings_wifi_download';
  static const String _prefDark = 'settings_dark_mode';
  static const String _prefHaptic = 'settings_haptic_feedback';
  static const String _prefXpAnim = 'settings_xp_animations';
  static const String _prefCompact = 'settings_compact_mode';

  @override
  void initState() {
    super.initState();
    _loadSettings();
  }

  Future<void> _loadSettings() async {
    final prefs = await SharedPreferences.getInstance();
    if (!mounted) return;
    setState(() {
      _notifications = prefs.getBool(_prefNotif) ?? true;
      _dailyReminder = prefs.getBool(_prefReminder) ?? true;
      _streakAlerts = prefs.getBool(_prefStreak) ?? true;
      _autoPlay = prefs.getBool(_prefAutoPlay) ?? false;
      _downloadOverWifi = prefs.getBool(_prefWifi) ?? true;
      _darkMode = prefs.getBool(_prefDark) ?? false;
      _hapticFeedback = prefs.getBool(_prefHaptic) ?? true;
      _showXpAnimations = prefs.getBool(_prefXpAnim) ?? true;
      _compactMode = prefs.getBool(_prefCompact) ?? false;
    });

    try {
      final packageInfo = await PackageInfo.fromPlatform();
      if (mounted) {
        setState(() {
          _appVersion = '${packageInfo.version}+${packageInfo.buildNumber}';
        });
      }
    } catch (e) {
      debugPrint('Error getting package info: $e');
    }
  }

  Future<void> _saveSetting(String key, bool value) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(key, value);
  }


  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final slate800 = isDark ? Colors.white : const Color(0xFF1E293B);
    final slate500 = isDark ? Colors.white70 : const Color(0xFF64748B);
    final cardColor = isDark ? const Color(0xFF1E293B) : Colors.white;
    final dividerColor = isDark ? Colors.white10 : const Color(0xFFF1F5F9);

    return Scaffold(
      appBar: AppBar(
        elevation: 0,
        scrolledUnderElevation: 0,
        leading: IconButton(
          icon: Icon(Icons.arrow_back_ios_new, size: 20, color: slate800),
          onPressed: () => Navigator.pop(context),
        ),
        title: Text('Settings', style: GoogleFonts.lexend(fontSize: 20, fontWeight: FontWeight.w700, color: slate800)),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Container(height: 1, color: dividerColor),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(20, 24, 20, 40),
        children: [
          // ── Notifications ──
          _sectionTitle('Notifications', Icons.notifications_active_rounded, slate800),
          _settingCard(cardColor, [
            _toggleTile(slate800: slate800, slate500: slate500,
              icon: Icons.notifications_rounded,
              iconColor: const Color(0xFF3B82F6),
              title: 'Push Notifications',
              subtitle: 'Receive app updates & alerts',
              value: _notifications,
              onChanged: (v) {
                setState(() => _notifications = v);
                _saveSetting(_prefNotif, v);
              },
            ),
            _divider(dividerColor),
            _toggleTile(slate800: slate800, slate500: slate500,
              icon: Icons.alarm_rounded,
              iconColor: const Color(0xFFF59E0B),
              title: 'Daily Study Reminder',
              subtitle: 'Get reminded to study every day',
              value: _dailyReminder,
              onChanged: (v) {
                setState(() => _dailyReminder = v);
                _saveSetting(_prefReminder, v);
              },
            ),
            _divider(dividerColor),
            _toggleTile(slate800: slate800, slate500: slate500,
              icon: Icons.local_fire_department_rounded,
              iconColor: const Color(0xFFEF4444),
              title: 'Streak Alerts',
              subtitle: 'Notify before streak breaks',
              value: _streakAlerts,
              onChanged: (v) {
                setState(() => _streakAlerts = v);
                _saveSetting(_prefStreak, v);
              },
            ),
          ]),

          const SizedBox(height: 24),

          // ── Playback & Downloads ──
          _sectionTitle('Playback & Downloads', Icons.play_circle_fill_rounded, slate800),
          _settingCard(cardColor, [
            _toggleTile(slate800: slate800, slate500: slate500,
              icon: Icons.play_arrow_rounded,
              iconColor: const Color(0xFF8B5CF6),
              title: 'Auto-Play Next Lecture',
              subtitle: 'Automatically play the next video',
              value: _autoPlay,
              onChanged: (v) {
                setState(() => _autoPlay = v);
                _saveSetting(_prefAutoPlay, v);
              },
            ),
            _divider(dividerColor),
            _toggleTile(slate800: slate800, slate500: slate500,
              icon: Icons.wifi_rounded,
              iconColor: const Color(0xFF06B6D4),
              title: 'Download Over Wi-Fi Only',
              subtitle: 'Save mobile data',
              value: _downloadOverWifi,
              onChanged: (v) {
                setState(() => _downloadOverWifi = v);
                _saveSetting(_prefWifi, v);
              },
            ),
          ]),

          const SizedBox(height: 24),

          // ── Appearance ──
          _sectionTitle('Appearance', Icons.palette_rounded, slate800),
          _settingCard(cardColor, [
            _toggleTile(slate800: slate800, slate500: slate500,
              icon: Icons.dark_mode_rounded,
              iconColor: const Color(0xFF6366F1),
              title: 'Dark Mode',
              subtitle: 'Toggle dark appearance',
              value: _darkMode,
              onChanged: (v) {
                setState(() => _darkMode = v);
                ThemeService().toggleTheme(v);
              },
            ),
            _divider(dividerColor),
            _toggleTile(slate800: slate800, slate500: slate500,
              icon: Icons.view_compact_rounded,
              iconColor: const Color(0xFF14B8A6),
              title: 'Compact Mode',
              subtitle: 'Show more content on screen',
              value: _compactMode,
              onChanged: (v) {
                setState(() => _compactMode = v);
                _saveSetting(_prefCompact, v);
              },
            ),
          ]),

          const SizedBox(height: 24),

          // ── Gamification ──
          _sectionTitle('Gamification', Icons.emoji_events_rounded, slate800),
          _settingCard(cardColor, [
            _toggleTile(slate800: slate800, slate500: slate500,
              icon: Icons.bolt_rounded,
              iconColor: const Color(0xFFFBBF24),
              title: 'XP Animations',
              subtitle: 'Show +XP popup after lectures',
              value: _showXpAnimations,
              onChanged: (v) {
                setState(() => _showXpAnimations = v);
                _saveSetting(_prefXpAnim, v);
              },
            ),
            _divider(dividerColor),
            _toggleTile(slate800: slate800, slate500: slate500,
              icon: Icons.vibration_rounded,
              iconColor: const Color(0xFFEC4899),
              title: 'Haptic Feedback',
              subtitle: 'Vibration on interactions',
              value: _hapticFeedback,
              onChanged: (v) {
                setState(() => _hapticFeedback = v);
                _saveSetting(_prefHaptic, v);
              },
            ),
          ]),

          const SizedBox(height: 24),

          // ── Account ──
          _sectionTitle('Account', Icons.person_rounded, slate800),
          _settingCard(cardColor, [
            _actionTile(
              icon: Icons.info_outline_rounded,
              iconColor: const Color(0xFF64748B),
              title: 'App Version',
              trailing: Text(_appVersion, style: GoogleFonts.lexend(fontSize: 13, color: slate500, fontWeight: FontWeight.w600)),
            ),
            _divider(dividerColor),
            _actionTile(
              icon: Icons.delete_outline_rounded,
              iconColor: const Color(0xFFEF4444),
              title: 'Clear Cache',
              onTap: () async {
                final prefs = await SharedPreferences.getInstance();
                // Only clear cache-related keys, not settings
                final keys = prefs.getKeys().where((k) => k.startsWith('progress_') || k.startsWith('recent_'));
                for (final k in keys) {
                  await prefs.remove(k);
                }
                if (mounted) {
                  AppToast.show(context, 'Cache cleared!', type: ToastType.success);
                }
              },
            ),
            _divider(dividerColor),
            _actionTile(
              icon: Icons.logout_rounded,
              iconColor: const Color(0xFFDC2626),
              title: 'Sign Out',
              titleColor: const Color(0xFFDC2626),
              onTap: () => _showLogoutDialog(slate500),
            ),
          ]),

          const SizedBox(height: 32),

          // Footer
          Center(
            child: Column(
              children: [
                Text('VidyaX', style: GoogleFonts.lexend(fontSize: 16, fontWeight: FontWeight.w800, color: _primaryColor)),
                const SizedBox(height: 4),
                Text('Made with ❤️ in India', style: GoogleFonts.lexend(fontSize: 11, color: slate500)),
              ],
            ),
          ),
        ],
      ),
    );
  }

  // ── Section Title ──
  Widget _sectionTitle(String title, IconData icon, Color textColor) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(
        children: [
          Icon(icon, size: 18, color: _primaryColor),
          const SizedBox(width: 8),
          Text(title, style: GoogleFonts.lexend(fontSize: 14, fontWeight: FontWeight.w700, color: textColor)),
        ],
      ),
    );
  }

  // ── Card Wrapper ──
  Widget _settingCard(Color bgColor, List<Widget> children) {
    return Container(
      decoration: BoxDecoration(
        color: bgColor,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: Theme.of(context).brightness == Brightness.dark ? Colors.white10 : const Color(0xFFF1F5F9)),
        boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.02), blurRadius: 8, offset: const Offset(0, 2))],
      ),
      child: Column(children: children),
    );
  }

  Widget _divider(Color color) => Divider(height: 1, indent: 68, color: color);

  // ── Toggle Tile ──
  Widget _toggleTile({
    required IconData icon,
    required Color iconColor,
    required String title,
    required String subtitle,
    required bool value,
    required ValueChanged<bool> onChanged,
    required Color slate800,
    required Color slate500,
  }) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
      child: Row(
        children: [
          Container(
            width: 40, height: 40,
            decoration: BoxDecoration(
              color: iconColor.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(icon, size: 20, color: iconColor),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: GoogleFonts.lexend(fontSize: 14, fontWeight: FontWeight.w600, color: slate800)),
                Text(subtitle, style: GoogleFonts.lexend(fontSize: 11, color: slate500)),
              ],
            ),
          ),
          Switch.adaptive(
            value: value,
            onChanged: onChanged,
            activeColor: _primaryColor,
          ),
        ],
      ),
    );
  }

  // ── Action Tile ──
  Widget _actionTile({
    required IconData icon,
    required Color iconColor,
    required String title,
    Color? titleColor,
    Widget? trailing,
    VoidCallback? onTap,
    Color? slate800,
    Color? slate500,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        child: Row(
          children: [
            Container(
              width: 40, height: 40,
              decoration: BoxDecoration(
                color: iconColor.withValues(alpha: 0.1),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(icon, size: 20, color: iconColor),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(title, style: GoogleFonts.lexend(fontSize: 14, fontWeight: FontWeight.w600, color: titleColor ?? slate800 ?? _primaryColor)),
            ),
            if (trailing != null) trailing,
            if (onTap != null && trailing == null)
              Icon(Icons.chevron_right_rounded, size: 20, color: slate500 ?? _primaryColor),
          ],
        ),
      ),
    );
  }

  // ── Logout Dialog ──
  void _showLogoutDialog(Color slate500) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Row(
          children: [
            const Icon(Icons.logout_rounded, color: Color(0xFFDC2626), size: 22),
            const SizedBox(width: 10),
            Text('Sign Out', style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.w700)),
          ],
        ),
        content: Text(
          'Are you sure you want to sign out? You will need to login again to access your account.',
          style: GoogleFonts.lexend(fontSize: 13, color: slate500, height: 1.5),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: Text('Cancel', style: GoogleFonts.lexend(fontWeight: FontWeight.w600, color: slate500)),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFFDC2626),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
            ),
            onPressed: () async {
              Navigator.pop(ctx);
              await FirebaseAuth.instance.signOut();
              if (mounted) {
                Navigator.of(context).pushNamedAndRemoveUntil('/', (route) => false);
              }
            },
            child: Text('Sign Out', style: GoogleFonts.lexend(fontWeight: FontWeight.w600, color: Colors.white)),
          ),
        ],
      ),
    );
  }
}
