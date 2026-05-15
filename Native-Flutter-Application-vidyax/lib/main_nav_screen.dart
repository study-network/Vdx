import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart' show ScrollDirection;
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';
import 'home_screen.dart';
import 'books_screen.dart';
import 'tests_screen.dart';
import 'profile_screen.dart';
import 'version_service.dart';
import 'api_service.dart';

const Color _kPrimary = Color(0xFF000AC3);
const Color _kInactiveGrey = Color(0xFF9CA3AF);
const double _kBarHeight = 62;
const double _kHMargin = 24;
const double _kBMargin = 14;
const double _kRadius = 24;
const int _kTabCount = 4;

// ═════════════════════════════════════════════════════════════
// Main Navigation Scaffold
// ═════════════════════════════════════════════════════════════
class MainNavScreen extends StatefulWidget {
  final VersionInfo? versionInfo;
  const MainNavScreen({super.key, this.versionInfo});
  @override
  State<MainNavScreen> createState() => _MainNavScreenState();
}

class _MainNavScreenState extends State<MainNavScreen>
    with SingleTickerProviderStateMixin {
  int _currentIndex = 0;
  bool _isCompact = false;
  bool _shownUpdatePopup = false;

  // Single controller for compact/expand (scroll-aware)
  late final AnimationController _compactCtrl;

  final _screens = const [
    HomeScreen(),
    BooksScreen(),
    TestsScreen(),
    ProfileScreen(),
  ];

  static const _items = [
    _NavItem(Icons.space_dashboard_outlined, Icons.space_dashboard_rounded, 'Apps'),
    _NavItem(Icons.menu_book_outlined, Icons.menu_book_rounded, 'Books'),
    _NavItem(Icons.assignment_outlined, Icons.assignment_rounded, 'Tests'),
    _NavItem(Icons.person_outline_rounded, Icons.person_rounded, 'Profile'),
  ];

  @override
  void initState() {
    super.initState();
    _compactCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 300),
    );
    // Report app version to analytics (non-blocking)
    ApiService.reportVersion();
    // Show optional update popup after screen renders
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final v = widget.versionInfo;
      if (!_shownUpdatePopup && v != null && v.hasUpdate && !v.forceUpdate) {
        _shownUpdatePopup = true;
        VersionService.showUpdateSheet(context, v);
      }
    });
  }

  @override
  void dispose() {
    _compactCtrl.dispose();
    super.dispose();
  }

  void _onTap(int i) {
    if (i == _currentIndex) return;
    HapticFeedback.lightImpact();
    setState(() => _currentIndex = i);
  }

  bool _onScroll(ScrollNotification n) {
    if (n is UserScrollNotification) {
      if (n.direction == ScrollDirection.reverse && !_isCompact) {
        _isCompact = true;
        _compactCtrl.forward();
      } else if (n.direction == ScrollDirection.forward && _isCompact) {
        _isCompact = false;
        _compactCtrl.reverse();
      }
    }
    return false;
  }

  @override
  Widget build(BuildContext context) {
    return NotificationListener<ScrollNotification>(
      onNotification: _onScroll,
      child: Scaffold(
        extendBody: true,
        body: IndexedStack(index: _currentIndex, children: _screens),
        bottomNavigationBar: RepaintBoundary(
          child: _LiquidGlassBar(
            currentIndex: _currentIndex,
            items: _items,
            compactCtrl: _compactCtrl,
            onTap: _onTap,
          ),
        ),
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────
class _NavItem {
  final IconData icon, activeIcon;
  final String label;
  const _NavItem(this.icon, this.activeIcon, this.label);
}

// ═════════════════════════════════════════════════════════════
// iOS 26 Liquid Glass Bar — with hover/drag navigation
// ═════════════════════════════════════════════════════════════
class _LiquidGlassBar extends StatefulWidget {
  final int currentIndex;
  final List<_NavItem> items;
  final AnimationController compactCtrl;
  final ValueChanged<int> onTap;

  const _LiquidGlassBar({
    required this.currentIndex,
    required this.items,
    required this.compactCtrl,
    required this.onTap,
  });

  @override
  State<_LiquidGlassBar> createState() => _LiquidGlassBarState();
}

class _LiquidGlassBarState extends State<_LiquidGlassBar>
    with SingleTickerProviderStateMixin {
  // Hover/drag tracking
  int? _hoverIndex;
  bool _isDragging = false;

  // Pill position animation (animated double = tab index as double)
  late final AnimationController _pillCtrl;
  late Animation<double> _pillAnim;
  double _pillPosition = 0; // current animated position (0..3)

  @override
  void initState() {
    super.initState();
    _pillPosition = widget.currentIndex.toDouble();
    _pillCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 400),
    );
    _pillAnim = AlwaysStoppedAnimation(_pillPosition);
  }

  @override
  void didUpdateWidget(covariant _LiquidGlassBar old) {
    super.didUpdateWidget(old);
    if (old.currentIndex != widget.currentIndex) {
      _animatePillTo(widget.currentIndex.toDouble());
    }
  }

  void _animatePillTo(double target) {
    _pillAnim = Tween<double>(begin: _pillPosition, end: target).animate(
      CurvedAnimation(parent: _pillCtrl, curve: Curves.easeOutCubic),
    );
    _pillCtrl.forward(from: 0).then((_) {
      if (mounted) _pillPosition = target;
    });
  }

  @override
  void dispose() {
    _pillCtrl.dispose();
    super.dispose();
  }

  int _indexFromDx(double dx, double barWidth) {
    final itemW = barWidth / _kTabCount;
    return (dx / itemW).floor().clamp(0, _kTabCount - 1);
  }

  @override
  Widget build(BuildContext context) {
    final bottomPad = MediaQuery.of(context).padding.bottom;

    return AnimatedBuilder(
      animation: Listenable.merge([widget.compactCtrl, _pillCtrl]),
      builder: (context, _) {
        final cp = CurvedAnimation(
          parent: widget.compactCtrl,
          curve: Curves.easeOutCubic,
        ).value;

        final h = lerpDouble(_kBarHeight, 50, cp)!;
        final hm = lerpDouble(_kHMargin, 48, cp)!;
        final bm = lerpDouble(_kBMargin, 10, cp)! + bottomPad;
        final r = lerpDouble(_kRadius, 20, cp)!;

        // Pill animation value
        final pillIdx = _pillAnim.value;

        final isDark = Theme.of(context).brightness == Brightness.dark;
        return GestureDetector(
          // ── Drag/slide to navigate ──
          onHorizontalDragStart: (_) => _isDragging = true,
          onHorizontalDragUpdate: (d) {
            if (!_isDragging) return;
            final box = context.findRenderObject() as RenderBox?;
            if (box == null) return;
            final localPos = box.globalToLocal(d.globalPosition);
            final barW = box.size.width;
            final idx = _indexFromDx(localPos.dx, barW);
            if (idx != _hoverIndex) {
              setState(() => _hoverIndex = idx);
              HapticFeedback.selectionClick();
            }
          },
          onHorizontalDragEnd: (_) {
            _isDragging = false;
            if (_hoverIndex != null && _hoverIndex != widget.currentIndex) {
              widget.onTap(_hoverIndex!);
            }
            setState(() => _hoverIndex = null);
          },
          onHorizontalDragCancel: () {
            _isDragging = false;
            setState(() => _hoverIndex = null);
          },
          child: Container(
            height: h,
            margin: EdgeInsets.fromLTRB(hm, 0, hm, bm),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(r),
              child: BackdropFilter(
                filter: ImageFilter.blur(sigmaX: 24, sigmaY: 24),
                child: Container(
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(r),
                    gradient: LinearGradient(
                      begin: Alignment.topCenter,
                      end: Alignment.bottomCenter,
                      colors: [
                        (isDark ? const Color(0xFF1E293B) : Colors.white).withValues(alpha: 0.78),
                        (isDark ? const Color(0xFF1E293B) : Colors.white).withValues(alpha: 0.58),
                      ],
                    ),
                    border: Border.all(
                      color: (isDark ? Colors.white : Colors.white).withValues(alpha: 0.15),
                      width: 0.5,
                    ),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: 0.07),
                        blurRadius: 16,
                        offset: const Offset(0, 4),
                      ),
                    ],
                  ),
                  child: LayoutBuilder(
                    builder: (context, constraints) {
                      final barW = constraints.maxWidth;
                      final itemW = barW / _kTabCount;

                      return Stack(
                        children: [
                          // ── Sliding active pill ──
                          _buildActivePill(pillIdx, itemW, h, cp),

                          // ── Hover highlight ──
                          if (_hoverIndex != null && _hoverIndex != widget.currentIndex)
                            _buildHoverHighlight(_hoverIndex!, itemW, h),

                          // ── Tab icons ──
                          Row(
                            children: List.generate(_kTabCount, (i) {
                              final active = widget.currentIndex == i;
                              final hovering = _hoverIndex == i && !active;
                              return Expanded(
                                child: _TabIcon(
                                  item: widget.items[i],
                                  isActive: active,
                                  isHovered: hovering,
                                  isCompact: cp > 0.5,
                                  onTap: () => widget.onTap(i),
                                ),
                              );
                            }),
                          ),
                        ],
                      );
                    },
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );
  }

  // Active pill — tinted background behind active icon
  Widget _buildActivePill(double position, double itemW, double barH, double compact) {
    final pillW = (itemW * 0.82).roundToDouble();
    final pillH = (barH - 14).roundToDouble();
    final leftOffset = (position * itemW + (itemW - pillW) / 2).roundToDouble();

    return Positioned(
      left: leftOffset,
      top: ((barH - pillH) / 2).roundToDouble(),
      child: Container(
        width: pillW,
        height: pillH,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(16),
          color: _kPrimary.withValues(alpha: 0.09),
        ),
      ),
    );
  }

  // Hover highlight — subtle glow when finger hovers over inactive tab
  Widget _buildHoverHighlight(int index, double itemW, double barH) {
    final pillW = (itemW * 0.6).roundToDouble();
    final pillH = (barH - 20).roundToDouble();
    final leftOffset = (index * itemW + (itemW - pillW) / 2).roundToDouble();

    return Positioned(
      left: leftOffset,
      top: ((barH - pillH) / 2).roundToDouble(),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 150),
        width: pillW,
        height: pillH,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(14),
          color: Colors.grey.withValues(alpha: 0.08),
        ),
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────
// Single Tab Icon — optimized with RepaintBoundary
// ─────────────────────────────────────────────────────────────
class _TabIcon extends StatelessWidget {
  final _NavItem item;
  final bool isActive;
  final bool isHovered;
  final bool isCompact;
  final VoidCallback onTap;

  const _TabIcon({
    required this.item,
    required this.isActive,
    required this.isHovered,
    required this.isCompact,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      behavior: HitTestBehavior.opaque,
      child: SizedBox.expand(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            // ── Icon with smooth transition ──
            TweenAnimationBuilder<double>(
              tween: Tween(end: isActive ? 1.0 : 0.0),
              duration: const Duration(milliseconds: 300),
              curve: Curves.easeOutCubic,
              builder: (context, val, child) {
                final scale = 1.0 + (val * 0.08); // 1.0 → 1.08
                return Transform.scale(
                  scale: isHovered ? 1.12 : scale,
                  child: Icon(
                    isActive ? item.activeIcon : item.icon,
                    color: Color.lerp(_kInactiveGrey, _kPrimary, val),
                    size: 23,
                  ),
                );
              },
            ),

            // ── Label (below icon, only for active) ──
            AnimatedSize(
              duration: const Duration(milliseconds: 250),
              curve: Curves.easeOutCubic,
              alignment: Alignment.topCenter,
              child: isActive && !isCompact
                  ? Padding(
                      padding: const EdgeInsets.only(top: 3),
                      child: Text(
                        item.label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: GoogleFonts.lexend(
                          fontSize: 10,
                          fontWeight: FontWeight.w700,
                          color: _kPrimary,
                          height: 1,
                        ),
                      ),
                    )
                  : const SizedBox.shrink(),
            ),
          ],
        ),
      ),
    );
  }
}
