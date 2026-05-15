import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

/// Non-intrusive XP popup — works in fullscreen without distracting
class XpNotification {
  static void show(BuildContext context, int xp, String reason, {bool isBonus = false, bool isFullscreen = false}) {
    final overlay = Overlay.of(context);
    late OverlayEntry entry;
    entry = OverlayEntry(
      builder: (_) => _XpPopup(
        xp: xp, reason: reason, isBonus: isBonus,
        isFullscreen: isFullscreen, onDone: () => entry.remove(),
      ),
    );
    overlay.insert(entry);
  }
}

class _XpPopup extends StatefulWidget {
  final int xp;
  final String reason;
  final bool isBonus;
  final bool isFullscreen;
  final VoidCallback onDone;
  const _XpPopup({required this.xp, required this.reason, required this.isBonus, required this.isFullscreen, required this.onDone});
  @override
  State<_XpPopup> createState() => _XpPopupState();
}

class _XpPopupState extends State<_XpPopup> with SingleTickerProviderStateMixin {
  late AnimationController _ctrl;
  late Animation<double> _opacity;
  late Animation<Offset> _slide;
  late Animation<double> _scale;

  @override
  void initState() {
    super.initState();
    final dur = widget.isFullscreen ? 2500 : 2000;
    _ctrl = AnimationController(vsync: this, duration: Duration(milliseconds: dur));
    _opacity = TweenSequence<double>([
      TweenSequenceItem(tween: Tween(begin: 0.0, end: 1.0).chain(CurveTween(curve: Curves.easeOut)), weight: 15),
      TweenSequenceItem(tween: ConstantTween(1.0), weight: 55),
      TweenSequenceItem(tween: Tween(begin: 1.0, end: 0.0).chain(CurveTween(curve: Curves.easeIn)), weight: 30),
    ]).animate(_ctrl);

    if (widget.isFullscreen) {
      // Slide in from right for fullscreen
      _slide = Tween(begin: const Offset(0.5, 0), end: Offset.zero)
          .chain(CurveTween(curve: Curves.easeOutCubic)).animate(_ctrl);
    } else {
      _slide = Tween(begin: const Offset(0, 0.5), end: const Offset(0, -0.3))
          .chain(CurveTween(curve: Curves.easeOutCubic)).animate(_ctrl);
    }

    _scale = TweenSequence<double>([
      TweenSequenceItem(tween: Tween(begin: 0.6, end: 1.05).chain(CurveTween(curve: Curves.elasticOut)), weight: 25),
      TweenSequenceItem(tween: Tween(begin: 1.05, end: 1.0), weight: 10),
      TweenSequenceItem(tween: ConstantTween(1.0), weight: 65),
    ]).animate(_ctrl);
    _ctrl.forward().then((_) => widget.onDone());
  }

  @override
  void dispose() { _ctrl.dispose(); super.dispose(); }

  @override
  Widget build(BuildContext context) {
    final isFS = widget.isFullscreen;
    final isBonus = widget.isBonus;

    // Fullscreen: top-right corner, smaller. Normal: top center
    return Positioned(
      top: isFS ? 16 : MediaQuery.of(context).padding.top + 60,
      right: isFS ? 16 : null,
      left: isFS ? null : 0,
      child: SizedBox(
        width: isFS ? null : MediaQuery.of(context).size.width,
        child: SlideTransition(
          position: _slide,
          child: FadeTransition(
            opacity: _opacity,
            child: ScaleTransition(
              scale: _scale,
              child: isFS ? _buildCompactChip() : _buildFullChip(isBonus),
            ),
          ),
        ),
      ),
    );
  }

  /// Compact chip for fullscreen — small, non-distracting
  Widget _buildCompactChip() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
      decoration: BoxDecoration(
        color: Colors.black.withValues(alpha: 0.7),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: const Color(0xFFFBBF24).withValues(alpha: 0.4)),
      ),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        const Icon(Icons.bolt, color: Color(0xFFFBBF24), size: 16),
        const SizedBox(width: 4),
        Text('+${widget.xp} XP', style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w800, color: Colors.white)),
      ]),
    );
  }

  /// Full popup for normal mode
  Widget _buildFullChip(bool isBonus) {
    final gradColors = isBonus
        ? [const Color(0xFFD97706), const Color(0xFFF59E0B)]
        : [const Color(0xFF4F46E5), const Color(0xFF000AC3)];

    return Center(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
        decoration: BoxDecoration(
          gradient: LinearGradient(colors: gradColors),
          borderRadius: BorderRadius.circular(50),
          boxShadow: [BoxShadow(color: gradColors[0].withValues(alpha: 0.4), blurRadius: 20, offset: const Offset(0, 6))],
        ),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Icon(isBonus ? Icons.star_rounded : Icons.bolt, color: const Color(0xFFFBBF24), size: 20),
          const SizedBox(width: 6),
          Text('+${widget.xp} XP', style: GoogleFonts.lexend(fontSize: 16, fontWeight: FontWeight.w900, color: Colors.white)),
          const SizedBox(width: 6),
          Text(isBonus ? '🎉 Bonus!' : widget.reason, style: GoogleFonts.lexend(fontSize: 11, color: Colors.white70)),
        ]),
      ),
    );
  }
}

/// Achievement unlock celebration overlay
class AchievementUnlockNotification {
  static void show(BuildContext context, String title, IconData icon, Color color) {
    final overlay = Overlay.of(context);
    late OverlayEntry entry;
    entry = OverlayEntry(
      builder: (_) => _AchievementPopup(title: title, icon: icon, color: color, onDone: () => entry.remove()),
    );
    overlay.insert(entry);
  }
}

class _AchievementPopup extends StatefulWidget {
  final String title;
  final IconData icon;
  final Color color;
  final VoidCallback onDone;
  const _AchievementPopup({required this.title, required this.icon, required this.color, required this.onDone});
  @override
  State<_AchievementPopup> createState() => _AchievementPopupState();
}

class _AchievementPopupState extends State<_AchievementPopup> with SingleTickerProviderStateMixin {
  late AnimationController _ctrl;

  @override
  void initState() {
    super.initState();
    _ctrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 3000));
    _ctrl.forward().then((_) => widget.onDone());
  }

  @override
  void dispose() { _ctrl.dispose(); super.dispose(); }

  @override
  Widget build(BuildContext context) {
    return Positioned(
      top: MediaQuery.of(context).padding.top + 16,
      left: 20, right: 20,
      child: AnimatedBuilder(
        animation: _ctrl,
        builder: (context, child) {
          final opacity = _ctrl.value < 0.15 ? _ctrl.value / 0.15
              : _ctrl.value > 0.8 ? (1 - _ctrl.value) / 0.2 : 1.0;
          final scale = _ctrl.value < 0.1 ? 0.5 + (_ctrl.value / 0.1) * 0.5 : 1.0;
          return Opacity(
            opacity: opacity.clamp(0.0, 1.0),
            child: Transform.scale(
              scale: scale,
              child: Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: const Color(0xFF1E293B),
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: widget.color.withValues(alpha: 0.4)),
                  boxShadow: [BoxShadow(color: widget.color.withValues(alpha: 0.3), blurRadius: 24)],
                ),
                child: Row(children: [
                  Container(
                    width: 48, height: 48,
                    decoration: BoxDecoration(color: widget.color.withValues(alpha: 0.2), borderRadius: BorderRadius.circular(12)),
                    child: Icon(widget.icon, color: widget.color, size: 24),
                  ),
                  const SizedBox(width: 14),
                  Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text('🏆 Achievement Unlocked!', style: GoogleFonts.lexend(fontSize: 11, fontWeight: FontWeight.w600, color: const Color(0xFFFBBF24))),
                    const SizedBox(height: 2),
                    Text(widget.title, style: GoogleFonts.lexend(fontSize: 15, fontWeight: FontWeight.w800, color: Colors.white)),
                  ])),
                ]),
              ),
            ),
          );
        },
      ),
    );
  }
}
