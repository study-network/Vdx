import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'api_service.dart';
import 'widgets/skeleton.dart';

const Color _kPrimary = Color(0xFF000AC3);
const Color _kBg = Color(0xFFF8FAFC);
const Color _kSlate800 = Color(0xFF1E293B);
const Color _kSlate500 = Color(0xFF64748B);

class NotificationScreen extends StatefulWidget {
  const NotificationScreen({super.key});
  @override
  State<NotificationScreen> createState() => _NotificationScreenState();
}

class _NotificationScreenState extends State<NotificationScreen>
    with SingleTickerProviderStateMixin {
  int _activeTab = 0; // 0 = VidyaX, 1 = Apps
  bool _loading = true;
  List<dynamic> _vidyaxNotifs = [];
  List<dynamic> _allApps = [];
  final Map<String, List<dynamic>> _appNotifs = {};

  // Entrance animation
  late final AnimationController _enterCtrl;
  late final Animation<double> _fadeIn;
  late final Animation<Offset> _slideIn;

  @override
  void initState() {
    super.initState();
    _enterCtrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 500));
    _fadeIn = CurvedAnimation(parent: _enterCtrl, curve: Curves.easeOut);
    _slideIn = Tween<Offset>(begin: const Offset(0, 0.08), end: Offset.zero)
        .animate(CurvedAnimation(parent: _enterCtrl, curve: Curves.easeOutCubic));
    _loadData();
  }

  Future<void> _loadData() async {
    try {
      final results = await Future.wait([
        ApiService.getVidyaXNotifications(),
        ApiService.getApps(),
      ]);
      _vidyaxNotifs = results[0];
      _allApps = results[1];

      // Load per-app notifications
      for (final app in _allApps) {
        final id = app['id']?.toString() ?? '';
        if (id.isNotEmpty) {
          try {
            _appNotifs[id] = await ApiService.getNotifications(id);
          } catch (_) {
            _appNotifs[id] = [];
          }
        }
      }
    } catch (_) {}

    if (mounted) {
      setState(() => _loading = false);
      _enterCtrl.forward();
    }
  }

  @override
  void dispose() {
    _enterCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final slate800 = isDark ? Colors.white : const Color(0xFF1E293B);
    final slate500 = isDark ? Colors.white70 : const Color(0xFF64748B);
    final cardBg = isDark ? const Color(0xFF1E293B) : Colors.white;
    final dividerColor = isDark ? Colors.white10 : const Color(0xFFF1F5F9);

    return Scaffold(
      appBar: AppBar(
        elevation: 0,
        scrolledUnderElevation: 0,
        toolbarHeight: 64,
        leading: IconButton(
          icon: Icon(Icons.arrow_back_ios_new_rounded, size: 20, color: slate800),
          onPressed: () => Navigator.pop(context),
        ),
        title: Text('Notifications', style: GoogleFonts.lexend(fontSize: 20, fontWeight: FontWeight.w800, color: slate800)),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Container(height: 1, color: dividerColor),
        ),
      ),
      body: Column(
        children: [
          const SizedBox(height: 16),
          // Tab switcher
          _buildTabSwitcher(isDark, cardBg, slate500, dividerColor),
          const SizedBox(height: 16),
          // Content
          Expanded(
            child: _loading
                ? _buildSkeletonLoader(cardBg, dividerColor)
                : FadeTransition(
                    opacity: _fadeIn,
                    child: SlideTransition(
                      position: _slideIn,
                      child: _activeTab == 0 ? _buildVidyaXTab(isDark, cardBg, slate800, slate500, dividerColor) : _buildAppsTab(isDark, cardBg, slate800, slate500, dividerColor),
                    ),
                  ),
          ),
        ],
      ),
    );
  }

  // ── Skeleton shimmer loader ──
  Widget _buildSkeletonLoader(Color cardBg, Color dividerColor) {
    return ListView.builder(
      padding: const EdgeInsets.symmetric(horizontal: 24),
      itemCount: 5,
      itemBuilder: (_, i) => Container(
        margin: const EdgeInsets.only(bottom: 16),
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: cardBg,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: dividerColor),
        ),
        child: Row(
          children: [
            const Skeleton(width: 44, height: 44, borderRadius: 12),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Skeleton(width: 120 + (i % 3) * 30, height: 14, borderRadius: 4),
                  const SizedBox(height: 8),
                  Skeleton(width: 180 + (i % 2) * 40, height: 10, borderRadius: 4),
                  const SizedBox(height: 6),
                  const Skeleton(width: 60, height: 10, borderRadius: 4),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  // ── iOS-style segmented tab switcher ──
  Widget _buildTabSwitcher(bool isDark, Color cardBg, Color slate500, Color dividerColor) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 24),
      child: Container(
        height: 48,
        decoration: BoxDecoration(
          color: dividerColor,
          borderRadius: BorderRadius.circular(14),
        ),
        child: LayoutBuilder(builder: (context, constraints) {
          final halfW = constraints.maxWidth / 2;
          return Stack(
            children: [
              // Sliding pill
              AnimatedPositioned(
                duration: const Duration(milliseconds: 300),
                curve: Curves.easeOutCubic,
                left: _activeTab == 0 ? 4 : halfW,
                top: 4,
                child: Container(
                  width: halfW - 4,
                  height: 40,
                  decoration: BoxDecoration(
                    color: cardBg,
                    borderRadius: BorderRadius.circular(11),
                    boxShadow: [
                      BoxShadow(color: Colors.black.withValues(alpha: 0.06), blurRadius: 8, offset: const Offset(0, 2)),
                    ],
                  ),
                ),
              ),
              // Tab labels
              Row(
                children: [
                  _tabLabel('VidyaX', 0, _vidyaxNotifs.length, slate500),
                  _tabLabel('Apps', 1, _appNotifs.values.fold<int>(0, (s, l) => s + l.length), slate500),
                ],
              ),
            ],
          );
        }),
      ),
    );
  }

  Widget _tabLabel(String text, int index, int count, Color slate500) {
    final active = _activeTab == index;
    return Expanded(
      child: GestureDetector(
        onTap: () {
          if (_activeTab != index) {
            setState(() => _activeTab = index);
            _enterCtrl.forward(from: 0);
          }
        },
        behavior: HitTestBehavior.opaque,
        child: SizedBox(
          height: 48,
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Text(
                text,
                style: GoogleFonts.lexend(
                  fontSize: 14,
                  fontWeight: active ? FontWeight.w800 : FontWeight.w600,
                  color: active ? _kPrimary : _kSlate500,
                ),
              ),
              if (count > 0) ...[
                const SizedBox(width: 6),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                  decoration: BoxDecoration(
                    color: active ? _kPrimary : const Color(0xFFCBD5E1),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(
                    '$count',
                    style: GoogleFonts.lexend(fontSize: 10, fontWeight: FontWeight.w800, color: Colors.white),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  // ── VidyaX Tab ──
  Widget _buildVidyaXTab(bool isDark, Color cardBg, Color slate800, Color slate500, Color dividerColor) {
    if (_vidyaxNotifs.isEmpty) return _buildEmpty('No VidyaX notifications yet', slate500);
    return ListView.builder(
      padding: const EdgeInsets.fromLTRB(24, 0, 24, 100),
      itemCount: _vidyaxNotifs.length,
      itemBuilder: (context, i) => _AnimatedNotifCard(
        notif: _vidyaxNotifs[i],
        index: i,
        isDark: isDark,
        cardBg: cardBg,
        slate800: slate800,
        slate500: slate500,
        dividerColor: dividerColor,
      ),
    );
  }

  // ── Apps Tab ──
  Widget _buildAppsTab(bool isDark, Color cardBg, Color slate800, Color slate500, Color dividerColor) {
    final appsWithNotifs = _allApps.where((a) {
      final id = a['id']?.toString() ?? '';
      return (_appNotifs[id]?.isNotEmpty ?? false);
    }).toList();

    if (appsWithNotifs.isEmpty) return _buildEmpty('No app notifications yet', slate500);

    return ListView.builder(
      padding: const EdgeInsets.fromLTRB(24, 0, 24, 100),
      itemCount: appsWithNotifs.length,
      itemBuilder: (context, i) {
        final app = appsWithNotifs[i];
        final id = app['id']?.toString() ?? '';
        final notifs = _appNotifs[id] ?? [];
        return _AppSection(
          app: app,
          notifs: notifs,
          index: i,
          isDark: isDark,
          cardBg: cardBg,
          slate800: slate800,
          slate500: slate500,
          dividerColor: dividerColor,
        );
      },
    );
  }

  Widget _buildEmpty(String msg, Color slate500) {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(Icons.notifications_off_outlined, size: 56, color: const Color(0xFFCBD5E1)),
          const SizedBox(height: 12),
          Text(msg, style: GoogleFonts.lexend(fontSize: 15, fontWeight: FontWeight.w600, color: _kSlate500)),
        ],
      ),
    );
  }
}

// ═════════════════════════════════════════════════════════════
// Animated Notification Card — staggered entrance
// ═════════════════════════════════════════════════════════════
class _AnimatedNotifCard extends StatefulWidget {
  final Map<String, dynamic> notif;
  final int index;
  final bool isDark;
  final Color cardBg;
  final Color slate800;
  final Color slate500;
  final Color dividerColor;

  const _AnimatedNotifCard({
    required this.notif,
    required this.index,
    required this.isDark,
    required this.cardBg,
    required this.slate800,
    required this.slate500,
    required this.dividerColor,
  });
  @override
  State<_AnimatedNotifCard> createState() => _AnimatedNotifCardState();
}

class _AnimatedNotifCardState extends State<_AnimatedNotifCard>
    with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl;
  late final Animation<double> _fade;
  late final Animation<Offset> _slide;

  @override
  void initState() {
    super.initState();
    final delay = (widget.index * 60).clamp(0, 400);
    _ctrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 400));
    _fade = CurvedAnimation(parent: _ctrl, curve: Curves.easeOut);
    _slide = Tween<Offset>(begin: const Offset(0, 0.15), end: Offset.zero)
        .animate(CurvedAnimation(parent: _ctrl, curve: Curves.easeOutCubic));
    Future.delayed(Duration(milliseconds: delay), () {
      if (mounted) _ctrl.forward();
    });
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return FadeTransition(
      opacity: _fade,
      child: SlideTransition(
        position: _slide,
        child: _NotifCard(
          notif: widget.notif,
          isDark: widget.isDark,
          cardBg: widget.cardBg,
          slate800: widget.slate800,
          slate500: widget.slate500,
          dividerColor: widget.dividerColor,
        ),
      ),
    );
  }
}

// ═════════════════════════════════════════════════════════════
// Notification Card UI
// ═════════════════════════════════════════════════════════════
class _NotifCard extends StatelessWidget {
  final Map<String, dynamic> notif;
  final bool isDark;
  final Color cardBg;
  final Color slate800;
  final Color slate500;
  final Color dividerColor;

  const _NotifCard({
    required this.notif,
    required this.isDark,
    required this.cardBg,
    required this.slate800,
    required this.slate500,
    required this.dividerColor,
  });

  @override
  Widget build(BuildContext context) {
    final type = notif['type']?.toString() ?? 'info';
    final config = _typeConfig(type, isDark);
    final title = notif['title']?.toString() ?? '';
    final message = notif['message']?.toString() ?? '';
    final createdAt = notif['createdAt']?.toString() ?? '';

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: cardBg,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: dividerColor),
        boxShadow: [
          BoxShadow(color: Colors.black.withValues(alpha: 0.03), blurRadius: 8, offset: const Offset(0, 2)),
        ],
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Type icon
          Container(
            width: 42,
            height: 42,
            decoration: BoxDecoration(
              color: config.bg,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(config.icon, color: config.fg, size: 22),
          ),
          const SizedBox(width: 14),
          // Content
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(title, maxLines: 1, overflow: TextOverflow.ellipsis,
                          style: GoogleFonts.lexend(fontSize: 14, fontWeight: FontWeight.w700, color: slate800)),
                    ),
                    if (createdAt.isNotEmpty)
                      Text(_timeAgo(createdAt),
                          style: GoogleFonts.lexend(fontSize: 11, color: const Color(0xFF94A3B8))),
                  ],
                ),
                const SizedBox(height: 4),
                Text(message, maxLines: 2, overflow: TextOverflow.ellipsis,
                    style: GoogleFonts.lexend(fontSize: 12, color: slate500, height: 1.4)),
              ],
            ),
          ),
          // Unread dot
          Container(
            width: 8, height: 8,
            margin: const EdgeInsets.only(top: 4, left: 8),
            decoration: const BoxDecoration(color: _kPrimary, shape: BoxShape.circle),
          ),
        ],
      ),
    );
  }
}

// ═════════════════════════════════════════════════════════════
// Collapsible App Section for Apps tab
// ═════════════════════════════════════════════════════════════
class _AppSection extends StatefulWidget {
  final Map<String, dynamic> app;
  final List<dynamic> notifs;
  final int index;
  final bool isDark;
  final Color cardBg;
  final Color slate800;
  final Color slate500;
  final Color dividerColor;

  const _AppSection({
    required this.app,
    required this.notifs,
    required this.index,
    required this.isDark,
    required this.cardBg,
    required this.slate800,
    required this.slate500,
    required this.dividerColor,
  });
  @override
  State<_AppSection> createState() => _AppSectionState();
}

class _AppSectionState extends State<_AppSection>
    with SingleTickerProviderStateMixin {
  bool _expanded = true;
  late final AnimationController _ctrl;
  late final Animation<double> _fade;

  @override
  void initState() {
    super.initState();
    final delay = (widget.index * 100).clamp(0, 400);
    _ctrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 400));
    _fade = CurvedAnimation(parent: _ctrl, curve: Curves.easeOut);
    Future.delayed(Duration(milliseconds: delay), () {
      if (mounted) _ctrl.forward();
    });
  }

  @override
  void dispose() { _ctrl.dispose(); super.dispose(); }

  @override
  Widget build(BuildContext context) {
    final name = widget.app['title']?.toString() ?? widget.app['name']?.toString() ?? 'App';
    return FadeTransition(
      opacity: _fade,
      child: Column(
        children: [
          // Header
          GestureDetector(
            onTap: () => setState(() => _expanded = !_expanded),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
              margin: const EdgeInsets.only(bottom: 8),
              decoration: BoxDecoration(
                color: widget.cardBg,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: widget.dividerColor),
              ),
              child: Row(
                children: [
                  Container(
                    width: 36, height: 36,
                    decoration: BoxDecoration(
                      color: _kPrimary.withValues(alpha: 0.08),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: const Icon(Icons.apps_rounded, color: _kPrimary, size: 20),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(name, style: GoogleFonts.lexend(fontSize: 14, fontWeight: FontWeight.w700, color: widget.slate800)),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: _kPrimary.withValues(alpha: 0.08),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Text('${widget.notifs.length}', style: GoogleFonts.lexend(fontSize: 11, fontWeight: FontWeight.w800, color: _kPrimary)),
                  ),
                  const SizedBox(width: 8),
                  AnimatedRotation(
                    turns: _expanded ? 0.5 : 0,
                    duration: const Duration(milliseconds: 200),
                    child: Icon(Icons.keyboard_arrow_down_rounded, color: widget.slate500, size: 22),
                  ),
                ],
              ),
            ),
          ),
          // Notifications
          AnimatedCrossFade(
            firstChild: Column(
              children: widget.notifs.asMap().entries.map((e) =>
                _AnimatedNotifCard(
                  notif: Map<String, dynamic>.from(e.value),
                  index: e.key,
                  isDark: widget.isDark,
                  cardBg: widget.cardBg,
                  slate800: widget.slate800,
                  slate500: widget.slate500,
                  dividerColor: widget.dividerColor,
                ),
              ).toList(),
            ),
            secondChild: const SizedBox.shrink(),
            crossFadeState: _expanded ? CrossFadeState.showFirst : CrossFadeState.showSecond,
            duration: const Duration(milliseconds: 250),
          ),
          const SizedBox(height: 8),
        ],
      ),
    );
  }
}

// ── Helpers ──
class _TypeConfig {
  final IconData icon;
  final Color bg, fg;
  const _TypeConfig(this.icon, this.bg, this.fg);
}

_TypeConfig _typeConfig(String type, bool isDark) {
  switch (type) {
    case 'update': return _TypeConfig(Icons.bolt_rounded, isDark ? const Color(0xFF065F46).withValues(alpha: 0.2) : const Color(0xFFD1FAE5), const Color(0xFF059669));
    case 'alert': return _TypeConfig(Icons.warning_amber_rounded, isDark ? const Color(0xFF92400E).withValues(alpha: 0.2) : const Color(0xFFFEF3C7), const Color(0xFFD97706));
    case 'promo': return _TypeConfig(Icons.campaign_rounded, isDark ? const Color(0xFF9D174D).withValues(alpha: 0.2) : const Color(0xFFFCE7F3), const Color(0xFFDB2777));
    default: return _TypeConfig(Icons.info_outline_rounded, isDark ? const Color(0xFF1E40AF).withValues(alpha: 0.2) : const Color(0xFFDBEAFE), const Color(0xFF2563EB));
  }
}

String _timeAgo(String dateStr) {
  try {
    final diff = DateTime.now().difference(DateTime.parse(dateStr));
    if (diff.inMinutes < 1) return 'Just now';
    if (diff.inMinutes < 60) return '${diff.inMinutes}m ago';
    if (diff.inHours < 24) return '${diff.inHours}h ago';
    if (diff.inDays < 7) return '${diff.inDays}d ago';
    return '${diff.inDays ~/ 7}w ago';
  } catch (_) { return ''; }
}
