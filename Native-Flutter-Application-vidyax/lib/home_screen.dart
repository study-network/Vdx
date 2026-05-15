import "package:cached_network_image/cached_network_image.dart";
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'widgets/skeleton.dart';
import 'widgets/telegram_footer.dart';
import 'app_detail_screen.dart';
import 'api_service.dart';
import 'achievements_screen.dart';
import 'notification_screen.dart';

const Color _kPrimary = Color(0xFF000AC3);

// Beautiful gradient palette for app icons
const List<List<Color>> _kGradients = [
  [Color(0xFF6366F1), Color(0xFF4F46E5)], // Indigo
  [Color(0xFF06B6D4), Color(0xFF0891B2)], // Cyan
  [Color(0xFFF43F5E), Color(0xFFE11D48)], // Rose
  [Color(0xFF8B5CF6), Color(0xFF7C3AED)], // Violet
  [Color(0xFF10B981), Color(0xFF059669)], // Emerald
  [Color(0xFFF97316), Color(0xFFEA580C)], // Orange
];

/// Service to track recently opened apps locally
class RecentAppsService {
  static const _key = 'recently_opened_apps';
  static const _maxRecent = 6;

  /// Record an app as recently opened
  static Future<void> markOpened(Map<String, dynamic> app) async {
    final prefs = await SharedPreferences.getInstance();
    final existing = prefs.getStringList(_key) ?? [];

    // Build a minimal record to store
    final record = json.encode({
      'id': app['id']?.toString() ?? '',
      'title': app['title']?.toString() ?? 'App',
      'iconUrl': app['iconUrl']?.toString() ?? '',
      'status': app['status']?.toString() ?? '',
      'openedAt': DateTime.now().toIso8601String(),
    });

    // Remove duplicates of the same app id
    final appId = app['id']?.toString() ?? '';
    existing.removeWhere((e) {
      try {
        final parsed = json.decode(e);
        return parsed['id'] == appId;
      } catch (_) {
        return false;
      }
    });

    // Add to front
    existing.insert(0, record);

    // Trim to max
    if (existing.length > _maxRecent) {
      existing.removeRange(_maxRecent, existing.length);
    }

    await prefs.setStringList(_key, existing);

    // Track achievement
    StreakService.recordEnrollment();
  }

  /// Get recently opened apps
  static Future<List<Map<String, dynamic>>> getRecent() async {
    final prefs = await SharedPreferences.getInstance();
    final stored = prefs.getStringList(_key) ?? [];
    return stored.map((e) {
      try {
        return Map<String, dynamic>.from(json.decode(e));
      } catch (_) {
        return <String, dynamic>{};
      }
    }).where((m) => m.isNotEmpty).toList();
  }
}

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});
  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> with TickerProviderStateMixin {
  late final AnimationController _headerCtrl;
  late final AnimationController _listCtrl;
  List<dynamic>? _apps;
  List<dynamic>? _filteredApps;
  List<Map<String, dynamic>> _recentApps = [];
  bool _loading = true;
  String _error = '';

  @override
  void initState() {
    super.initState();
    _headerCtrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 600));
    _listCtrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 500));
    _loadData();
    _headerCtrl.forward();
  }

  Future<void> _loadData() async {
    try {
      // Load both in parallel
      final results = await Future.wait([
        ApiService.getApps(),
        RecentAppsService.getRecent(),
      ]);
      if (mounted) {
        setState(() {
          _apps = results[0];
          _filteredApps = _apps;
          _recentApps = List<Map<String, dynamic>>.from(results[1]);
          _loading = false;
        });
      }
      _listCtrl.forward();
    } catch (e) {
      if (mounted) setState(() { _error = e.toString(); _loading = false; });
    }
  }

  void _openApp(Map<String, dynamic> app) {
    final appId = app['id']?.toString() ?? '';
    final title = app['title']?.toString() ?? 'App';

    // Track as recently opened
    RecentAppsService.markOpened(app);

    Navigator.push(context, MaterialPageRoute(
      builder: (_) => AppDetailScreen(appId: appId, appName: title),
    )).then((_) {
      // Refresh recent apps when coming back
      RecentAppsService.getRecent().then((recent) {
        if (mounted) setState(() => _recentApps = recent);
      });
    });
  }

  @override
  void dispose() {
    _headerCtrl.dispose();
    _listCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final kSlate800 = isDark ? Colors.white : const Color(0xFF1E293B);
    final kSlate400 = isDark ? Colors.white70 : const Color(0xFF64748B);
    final kSlate100 = isDark ? Colors.white10 : const Color(0xFFF1F5F9);

    return Scaffold(
      appBar: _buildAppBar(isDark, kSlate800, kSlate100),
      body: RefreshIndicator(
        color: _kPrimary,
        onRefresh: () async {
          setState(() { _loading = true; _error = ''; });
          ApiService.clearCache();
          await _loadData();
        },
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(24, 20, 24, 100),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // ── Greeting ──
              _AnimatedEntrance(
                controller: _headerCtrl,
                delay: 0.0,
                child: _buildGreeting(kSlate800, kSlate400),
              ),
              const SizedBox(height: 24),

              // ── Search Bar ──
              _AnimatedEntrance(
                controller: _headerCtrl,
                delay: 0.15,
                child: _buildSearchBar(kSlate800, kSlate400, kSlate100),
              ),
              const SizedBox(height: 28),

              // ── Recently Used (only if user has opened any app) ──
              if (_recentApps.isNotEmpty || _loading) ...[
                _AnimatedEntrance(
                  controller: _headerCtrl,
                  delay: 0.3,
                  child: _buildSectionHeader('Recently Used', Icons.history_rounded, kSlate800),
                ),
                const SizedBox(height: 14),
                _AnimatedEntrance(
                  controller: _headerCtrl,
                  delay: 0.4,
                  child: _buildRecentApps(kSlate400, kSlate800, kSlate100),
                ),
                const SizedBox(height: 28),
              ],

              // ── Available Apps ──
              _AnimatedEntrance(
                controller: _headerCtrl,
                delay: 0.5,
                child: _buildSectionHeader('Available Apps', Icons.apps_rounded, kSlate800),
              ),
              const SizedBox(height: 14),

              // ── Apps Grid ──
              _buildAppsGrid(kSlate800, kSlate400, kSlate100),

              const SizedBox(height: 40),

              // ── Premium Telegram Footer ──
              const TelegramFooter(isSliver: false, padding: EdgeInsets.zero),

              const SizedBox(height: 40),
            ],
          ),
        ),
      ),
    );
  }

  // ── AppBar — clean, only notification bell ──
  AppBar _buildAppBar(bool isDark, Color kSlate800, Color kSlate100) {
    return AppBar(
      elevation: 0,
      scrolledUnderElevation: 0.5,
      automaticallyImplyLeading: false,
      toolbarHeight: 64,
      title: RichText(
        text: TextSpan(
          style: GoogleFonts.lexend(fontSize: 24, fontWeight: FontWeight.w800, letterSpacing: -0.5),
          children: [
            const TextSpan(text: 'Vidya', style: TextStyle(color: _kPrimary)),
            TextSpan(text: 'X', style: TextStyle(color: isDark ? Colors.white : Colors.black)),
          ],
        ),
      ),
      actions: [
        Padding(
          padding: const EdgeInsets.only(right: 20),
          child: Container(
            width: 40, height: 40,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: kSlate100,
            ),
            child: Stack(
              alignment: Alignment.center,
              children: [
                Material(
                  color: Colors.transparent,
                  child: InkWell(
                    borderRadius: BorderRadius.circular(20),
                    onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const NotificationScreen())),
                    child: Center(child: Icon(Icons.notifications_outlined, color: kSlate800, size: 22)),
                  ),
                ),
                Positioned(
                  top: 9, right: 10,
                  child: Container(
                    width: 8, height: 8,
                    decoration: BoxDecoration(
                      color: const Color(0xFFEF4444),
                      shape: BoxShape.circle,
                      border: Border.all(color: isDark ? const Color(0xFF1E293B) : Colors.white, width: 1.5),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  // ── Greeting section ──
  Widget _buildGreeting(Color kSlate800, Color kSlate400) {
    final hour = DateTime.now().hour;
    final greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(greeting,
          style: GoogleFonts.lexend(fontSize: 14, fontWeight: FontWeight.w500, color: kSlate400)),
        const SizedBox(height: 2),
        Text('Ready to learn? 🚀',
          style: GoogleFonts.lexend(fontSize: 22, fontWeight: FontWeight.w800, color: kSlate800)),
      ],
    );
  }

  // ── Search Bar ──
  Widget _buildSearchBar(Color kSlate800, Color kSlate400, Color kSlate100) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      decoration: BoxDecoration(
        color: isDark ? const Color(0xFF1E293B) : Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: kSlate100),
        boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.03), blurRadius: 8, offset: const Offset(0, 2))],
      ),
      child: TextField(
        onChanged: _filterApps,
        style: GoogleFonts.lexend(fontSize: 14, color: kSlate800),
        decoration: InputDecoration(
          hintText: 'Search apps...',
          hintStyle: GoogleFonts.lexend(color: kSlate400, fontWeight: FontWeight.w400),
          prefixIcon: Padding(
            padding: const EdgeInsets.only(left: 14, right: 8),
            child: Icon(Icons.search_rounded, color: kSlate400, size: 22),
          ),
          prefixIconConstraints: const BoxConstraints(minWidth: 44),
          border: InputBorder.none,
          contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        ),
      ),
    );
  }

  void _filterApps(String query) {
    if (_apps == null) return;
    setState(() {
      if (query.isEmpty) {
        _filteredApps = _apps;
      } else {
        _filteredApps = _apps!.where((app) {
          final title = (app['title'] ?? '').toString().toLowerCase();
          return title.contains(query.toLowerCase());
        }).toList();
      }
    });
  }

  // ── Section header ──
  Widget _buildSectionHeader(String text, IconData icon, Color kSlate800) {
    return Row(
      children: [
        Container(
          width: 32, height: 32,
          decoration: BoxDecoration(
            color: _kPrimary.withValues(alpha: 0.08),
            borderRadius: BorderRadius.circular(9),
          ),
          child: Icon(icon, color: _kPrimary, size: 18),
        ),
        const SizedBox(width: 10),
        Text(text, style: GoogleFonts.lexend(fontSize: 17, fontWeight: FontWeight.w800, color: kSlate800)),
      ],
    );
  }

  // ── Recently Used Apps (horizontal scroll) — from SharedPreferences ──
  Widget _buildRecentApps(Color kSlate400, Color kSlate800, Color kSlate100) {
    if (_loading) {
      return SizedBox(
        height: 110,
        child: ListView.separated(
          scrollDirection: Axis.horizontal,
          itemCount: 4,
          separatorBuilder: (_, __) => const SizedBox(width: 14),
          itemBuilder: (_, __) => _RecentSkeleton(kSlate100: kSlate100),
        ),
      );
    }

    if (_recentApps.isEmpty) {
      return Container(
        height: 90,
        alignment: Alignment.center,
        child: Text('Open an app to see it here', style: GoogleFonts.lexend(color: kSlate400, fontSize: 13)),
      );
    }

    return SizedBox(
      height: 110,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        clipBehavior: Clip.none,
        itemCount: _recentApps.length,
        separatorBuilder: (_, __) => const SizedBox(width: 14),
        itemBuilder: (context, i) {
          final app = _recentApps[i];
          return _RecentAppCard(
            app: app,
            index: i,
            gradientIndex: i,
            onTap: () => _openApp(app),
            kSlate800: kSlate800,
            kSlate100: kSlate100,
          );
        },
      ),
    );
  }

  // ── Available Apps Grid ──
  Widget _buildAppsGrid(Color kSlate800, Color kSlate400, Color kSlate100) {
    if (_loading) {
      return GridView.builder(
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
          crossAxisCount: 2, crossAxisSpacing: 14, mainAxisSpacing: 14, childAspectRatio: 0.72),
        itemCount: 4,
        itemBuilder: (_, __) => _GridSkeleton(kSlate100: kSlate100),
      );
    }

    if (_error.isNotEmpty) {
      return _buildErrorState(kSlate800, kSlate400);
    }

    // Filter out draft apps — only show published/live apps to users
    final apps = (_filteredApps ?? []).where((a) {
      final status = (a['status'] ?? '').toString().toLowerCase();
      return status != 'draft';
    }).toList();
    if (apps.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(40),
          child: Column(
            children: [
              Icon(Icons.apps_outage_rounded, size: 48, color: kSlate400.withValues(alpha: 0.5)),
              const SizedBox(height: 12),
              Text('No apps published yet', style: GoogleFonts.lexend(color: kSlate400, fontSize: 14)),
            ],
          ),
        ),
      );
    }

    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: 2, crossAxisSpacing: 14, mainAxisSpacing: 14, childAspectRatio: 0.72),
      itemCount: apps.length,
      itemBuilder: (context, i) => _AvailableAppCard(
        app: apps[i],
        index: i,
        gradientIndex: i,
        onTap: () => _openApp(Map<String, dynamic>.from(apps[i])),
        kSlate800: kSlate800,
        kSlate400: kSlate400,
        kSlate100: kSlate100,
      ),
    );
  }

  Widget _buildErrorState(Color kSlate800, Color kSlate400) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.wifi_off_rounded, color: kSlate400, size: 44),
            const SizedBox(height: 12),
            Text('Failed to load apps', style: GoogleFonts.lexend(fontWeight: FontWeight.w700, color: kSlate800, fontSize: 15)),
            const SizedBox(height: 4),
            Text('Check your connection and pull down to refresh',
              textAlign: TextAlign.center, style: GoogleFonts.lexend(color: kSlate400, fontSize: 12)),
          ],
        ),
      ),
    );
  }
}

// ═════════════════════════════════════════════════════════════
// Staggered entrance wrapper (reusable)
// ═════════════════════════════════════════════════════════════
class _AnimatedEntrance extends StatelessWidget {
  final AnimationController controller;
  final double delay;
  final Widget child;
  const _AnimatedEntrance({required this.controller, required this.delay, required this.child});

  @override
  Widget build(BuildContext context) {
    final curved = CurvedAnimation(
      parent: controller,
      curve: Interval(delay, (delay + 0.4).clamp(0, 1), curve: Curves.easeOutCubic),
    );
    return FadeTransition(
      opacity: curved,
      child: SlideTransition(
        position: Tween<Offset>(begin: const Offset(0, 0.06), end: Offset.zero).animate(curved),
        child: child,
      ),
    );
  }
}

// ═════════════════════════════════════════════════════════════
// Recent App Card — compact horizontal
// ═════════════════════════════════════════════════════════════
class _RecentAppCard extends StatefulWidget {
  final Map<String, dynamic> app;
  final int index;
  final int gradientIndex;
  final VoidCallback onTap;
  final Color kSlate800;
  final Color kSlate100;
  const _RecentAppCard({required this.app, required this.index, required this.gradientIndex, required this.onTap, required this.kSlate800, required this.kSlate100});
  @override
  State<_RecentAppCard> createState() => _RecentAppCardState();
}

class _RecentAppCardState extends State<_RecentAppCard> with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl;

  @override
  void initState() {
    super.initState();
    _ctrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 400));
    Future.delayed(Duration(milliseconds: widget.index * 80), () {
      if (mounted) _ctrl.forward();
    });
  }

  @override
  void dispose() { _ctrl.dispose(); super.dispose(); }

  @override
  Widget build(BuildContext context) {
    final title = widget.app['title']?.toString() ?? 'App';
    final initials = title.isNotEmpty ? title[0].toUpperCase() : '?';
    final iconUrl = widget.app['iconUrl']?.toString();
    final hasIcon = iconUrl != null && iconUrl.isNotEmpty;
    final grad = _kGradients[widget.gradientIndex % _kGradients.length];

    final isDark = Theme.of(context).brightness == Brightness.dark;
    return FadeTransition(
      opacity: CurvedAnimation(parent: _ctrl, curve: Curves.easeOut),
      child: SlideTransition(
        position: Tween<Offset>(begin: const Offset(0.15, 0), end: Offset.zero)
            .animate(CurvedAnimation(parent: _ctrl, curve: Curves.easeOutCubic)),
        child: GestureDetector(
          onTap: widget.onTap,
          child: Container(
            width: 90,
            decoration: BoxDecoration(
              color: isDark ? const Color(0xFF1E293B) : Colors.white,
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: widget.kSlate100),
              boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.04), blurRadius: 10, offset: const Offset(0, 3))],
            ),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Container(
                  width: 48, height: 48,
                  decoration: BoxDecoration(
                    gradient: !hasIcon ? LinearGradient(colors: grad, begin: Alignment.topLeft, end: Alignment.bottomRight) : null,
                    borderRadius: BorderRadius.circular(14),
                    boxShadow: [BoxShadow(color: (hasIcon ? Colors.black : grad[0]).withValues(alpha: 0.2), blurRadius: 8, offset: const Offset(0, 3))],
                  ),
                  clipBehavior: Clip.antiAlias,
                  child: hasIcon
                      ? CachedNetworkImage(
                          imageUrl: iconUrl!,
                          width: 48,
                          height: 48,
                          fit: BoxFit.cover,

                            errorWidget: (context, url, error) => Center(child: Text(initials, style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.w800, color: Colors.white))),
                        )
                      : Center(child: Text(initials, style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.w800, color: Colors.white))),
                ),
                const SizedBox(height: 10),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 6),
                  child: Text(title, textAlign: TextAlign.center, maxLines: 2, overflow: TextOverflow.ellipsis,
                    style: GoogleFonts.lexend(fontSize: 11, fontWeight: FontWeight.w600, color: widget.kSlate800, height: 1.2)),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

// ═════════════════════════════════════════════════════════════
// Available App Grid Card — premium
// ═════════════════════════════════════════════════════════════
class _AvailableAppCard extends StatefulWidget {
  final Map<String, dynamic> app;
  final int index;
  final int gradientIndex;
  final VoidCallback onTap;
  final Color kSlate800;
  final Color kSlate400;
  final Color kSlate100;
  const _AvailableAppCard({required this.app, required this.index, required this.gradientIndex, required this.onTap, required this.kSlate800, required this.kSlate400, required this.kSlate100});
  @override
  State<_AvailableAppCard> createState() => _AvailableAppCardState();
}

class _AvailableAppCardState extends State<_AvailableAppCard> with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl;
  bool _pressed = false;

  @override
  void initState() {
    super.initState();
    _ctrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 400));
    Future.delayed(Duration(milliseconds: 100 + widget.index * 80), () {
      if (mounted) _ctrl.forward();
    });
  }

  @override
  void dispose() { _ctrl.dispose(); super.dispose(); }

  @override
  Widget build(BuildContext context) {
    final title = widget.app['title']?.toString() ?? 'App';
    final status = widget.app['status']?.toString() ?? 'Draft';
    final initials = title.isNotEmpty ? title[0].toUpperCase() : '?';
    final iconUrl = widget.app['iconUrl']?.toString();
    final hasIcon = iconUrl != null && iconUrl.isNotEmpty;
    final grad = _kGradients[widget.gradientIndex % _kGradients.length];
    final isLive = status.toUpperCase() == 'LIVE';

    final isDark = Theme.of(context).brightness == Brightness.dark;
    return FadeTransition(
      opacity: CurvedAnimation(parent: _ctrl, curve: Curves.easeOut),
      child: SlideTransition(
        position: Tween<Offset>(begin: const Offset(0, 0.12), end: Offset.zero)
            .animate(CurvedAnimation(parent: _ctrl, curve: Curves.easeOutCubic)),
        child: GestureDetector(
          onTapDown: (_) => setState(() => _pressed = true),
          onTapUp: (_) { setState(() => _pressed = false); widget.onTap(); },
          onTapCancel: () => setState(() => _pressed = false),
          child: AnimatedScale(
            scale: _pressed ? 0.94 : 1.0,
            duration: const Duration(milliseconds: 150),
            curve: Curves.easeOut,
            child: Container(
              decoration: BoxDecoration(
                color: isDark ? const Color(0xFF1E293B) : Colors.white,
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: widget.kSlate100),
                boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.04), blurRadius: 12, offset: const Offset(0, 4))],
              ),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  // Icon
                  Container(
                    width: 54, height: 54,
                    decoration: BoxDecoration(
                      gradient: !hasIcon ? LinearGradient(colors: grad, begin: Alignment.topLeft, end: Alignment.bottomRight) : null,
                      borderRadius: BorderRadius.circular(16),
                      boxShadow: [BoxShadow(color: (hasIcon ? Colors.black : grad[0]).withValues(alpha: 0.15), blurRadius: 8, offset: const Offset(0, 3))],
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: hasIcon
                        ? CachedNetworkImage(
                          imageUrl: iconUrl!,
                            width: 54,
                            height: 54,
                            fit: BoxFit.cover,

                              errorWidget: (context, url, error) => Center(child: Text(initials, style: GoogleFonts.lexend(fontSize: 20, fontWeight: FontWeight.w800, color: Colors.white))),
                          )
                        : Center(child: Text(initials, style: GoogleFonts.lexend(fontSize: 20, fontWeight: FontWeight.w800, color: Colors.white))),
                  ),
                  const SizedBox(height: 12),
                  // Title
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 10),
                    child: Text(title, textAlign: TextAlign.center, maxLines: 2, overflow: TextOverflow.ellipsis,
                      style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w700, color: widget.kSlate800, height: 1.2)),
                  ),
                  const SizedBox(height: 6),
                  // Simple status dot + text
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Container(width: 6, height: 6,
                        decoration: BoxDecoration(shape: BoxShape.circle, color: isLive ? const Color(0xFF10B981) : widget.kSlate400)),
                      const SizedBox(width: 5),
                      Text(status, style: GoogleFonts.lexend(fontSize: 10, fontWeight: FontWeight.w600,
                        color: isLive ? const Color(0xFF059669) : widget.kSlate400)),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

// ── Skeletons ──
class _RecentSkeleton extends StatelessWidget {
  final Color kSlate100;
  const _RecentSkeleton({required this.kSlate100});
  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      width: 90,
      decoration: BoxDecoration(color: isDark ? const Color(0xFF1E293B) : Colors.white, borderRadius: BorderRadius.circular(18), border: Border.all(color: kSlate100)),
      child: const Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [Skeleton(width: 48, height: 48, borderRadius: 14), SizedBox(height: 10), Skeleton(width: 60, height: 10, borderRadius: 4)],
      ),
    );
  }
}

class _GridSkeleton extends StatelessWidget {
  final Color kSlate100;
  const _GridSkeleton({required this.kSlate100});
  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      decoration: BoxDecoration(color: isDark ? const Color(0xFF1E293B) : Colors.white, borderRadius: BorderRadius.circular(20), border: Border.all(color: kSlate100)),
      child: const Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [Skeleton(width: 56, height: 56, borderRadius: 16), SizedBox(height: 14), Skeleton(width: 80, height: 14, borderRadius: 4), SizedBox(height: 8), Skeleton(width: 50, height: 10, borderRadius: 4)],
      ),
    );
  }
}
