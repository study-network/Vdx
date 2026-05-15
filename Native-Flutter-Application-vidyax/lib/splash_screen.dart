import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:http/http.dart' as http;
import 'login_screen.dart';
import 'main_nav_screen.dart';
import 'api_service.dart';
import 'version_service.dart';
import 'maintenance_screen.dart';
import 'analytics_service.dart';

const Color primaryColor = Color(0xFF000AC3);
const Color backgroundLight = Color(0xFFFFFFFF);
const Color backgroundDark = Color(0xFF101622);

class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen>
    with TickerProviderStateMixin {
  // ── Entrance Animations ──
  late final AnimationController _logoController;
  late final AnimationController _titleController;
  late final AnimationController _subtitleController;
  late final AnimationController _badgeController;
  late final AnimationController _progressController;
  late final AnimationController _footerController;

  // ── Exit Animation (Swiggy-style zoom-out + fade) ──
  late final AnimationController _exitController;
  late final Animation<double> _exitScale;
  late final Animation<double> _exitOpacity;

  // ── Logo pulse shimmer ──
  late final AnimationController _shimmerController;

  // ── Preloading state ──
  bool _isDataReady = false;   // Next screen data fetched
  bool _isAnimDone = false;    // All entrance animations complete
  bool _hasNavigated = false;  // Prevent double navigation
  Widget? _prebuiltDestination; // Pre-constructed next screen widget
  String _loadingPhase = 'Initializing...';

  @override
  void initState() {
    super.initState();

    // ── Logo entrance: scale from 0 → 1 with elastic overshoot ──
    _logoController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 800),
    );

    // ── Title entrance: slide up + fade ──
    _titleController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 600),
    );

    // ── Subtitle entrance: slide up + fade ──
    _subtitleController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 500),
    );

    // ── Badge entrance: scale + bounce ──
    _badgeController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 700),
    );

    // ── Progress bar — runs indefinitely until data is ready ──
    _progressController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2500),
    );

    // ── Footer entrance: fade in ──
    _footerController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 500),
    );

    // ── Logo shimmer pulse ──
    _shimmerController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2000),
    )..repeat(reverse: true);

    // ── Exit animation ──
    _exitController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 600),
    );
    _exitScale = Tween<double>(begin: 1.0, end: 1.15).animate(
      CurvedAnimation(parent: _exitController, curve: Curves.easeInBack),
    );
    _exitOpacity = Tween<double>(begin: 1.0, end: 0.0).animate(
      CurvedAnimation(parent: _exitController, curve: Curves.easeIn),
    );

    // ── Kick off entrance animations AND data preloading in parallel ──
    _startEntranceSequence();
    _preloadNextScreen();
  }

  // ════════════════════════════════════════════════════════════
  // PRELOADING: Fetch all data the next screen needs
  // ════════════════════════════════════════════════════════════
  Future<void> _preloadNextScreen() async {
    VersionInfo? versionInfo;
    bool disableSignups = false;
    try {
      // Step 0: Init analytics
      await AnalyticsService.init();
      AnalyticsService.trackScreen('SplashScreen');

      // Step 1: Check app config (maintenance + signups) + version in parallel
      _updatePhase('Checking for updates...');
      final versionFuture = VersionService.checkVersion();
      Map<String, dynamic> appConfig = {};
      try {
        final cfgRes = await http.get(
          Uri.parse('${ApiService.baseUrl}/app-config'),
        ).timeout(const Duration(seconds: 6));
        if (cfgRes.statusCode == 200) {
          final cfgBody = json.decode(cfgRes.body);
          appConfig = (cfgBody['data'] as Map<String, dynamic>?) ?? {};
        }
      } catch (_) {}

      // Check maintenance mode
      if (appConfig['maintenanceMode'] == 'true') {
        _updatePhase('Maintenance mode...');
        _prebuiltDestination = MaintenanceScreen(
          message: (appConfig['maintenanceMessage'] ?? '').toString(),
        );
        if (mounted) {
          setState(() => _isDataReady = true);
          _tryNavigate();
        }
        return;
      }

      disableSignups = appConfig['disableSignups'] == 'true';

      final user = FirebaseAuth.instance.currentUser;

      if (user != null) {
        _updatePhase('Loading your data...');
        // Register device + preload data in parallel
        await Future.wait([
          AnalyticsService.registerDevice(),
          ApiService.getApps().catchError((_) => <dynamic>[]),
          ApiService.getBooks().catchError((_) => <dynamic>[]),
          ApiService.getTests().catchError((_) => <dynamic>[]),
          ApiService.getAchievers().catchError((_) => <dynamic>[]),
          ApiService.getPopularTests().catchError((_) => <dynamic>[]),
          ApiService.getQuickButtons().catchError((_) => <dynamic>[]),
        ]);
      }

      // Wait for version check
      versionInfo = await versionFuture;

      // Step 2: Route based on version check
      if (versionInfo != null && versionInfo.forceUpdate) {
        _updatePhase('Update required...');
        _prebuiltDestination = ForceUpdateScreen(info: versionInfo);
      } else {
        _updatePhase('Preparing experience...');
        if (user != null) {
          _prebuiltDestination = MainNavScreen(versionInfo: versionInfo);
        } else {
          _prebuiltDestination = LoginScreen(versionInfo: versionInfo, disableSignups: disableSignups);
        }
      }
    } catch (e) {
      final user = FirebaseAuth.instance.currentUser;
      _prebuiltDestination = user != null ? const MainNavScreen() : LoginScreen(disableSignups: disableSignups);
    }

    if (mounted) {
      setState(() => _isDataReady = true);
      _tryNavigate();
    }
  }

  void _updatePhase(String phase) {
    if (mounted) setState(() => _loadingPhase = phase);
  }

  // ════════════════════════════════════════════════════════════
  // ENTRANCE ANIMATION SEQUENCE
  // ════════════════════════════════════════════════════════════
  Future<void> _startEntranceSequence() async {
    // Small initial delay
    await Future.delayed(const Duration(milliseconds: 200));
    if (!mounted) return;

    // 1) Logo drops in
    _logoController.forward();
    await Future.delayed(const Duration(milliseconds: 400));
    if (!mounted) return;

    // 2) Title slides up
    _titleController.forward();
    await Future.delayed(const Duration(milliseconds: 200));
    if (!mounted) return;

    // 3) Subtitle slides up
    _subtitleController.forward();
    await Future.delayed(const Duration(milliseconds: 300));
    if (!mounted) return;

    // 4) Badge bounces in
    _badgeController.forward();
    await Future.delayed(const Duration(milliseconds: 200));
    if (!mounted) return;

    // 5) Progress bar starts filling + footer fades in
    _footerController.forward();
    _startSmartProgress();

    // Mark animation entrance as complete
    // (minimum 2s total from start so it doesn't feel rushed)
    await Future.delayed(const Duration(milliseconds: 1500));
    if (!mounted) return;
    
    _isAnimDone = true;
    _tryNavigate();
  }

  // ════════════════════════════════════════════════════════════
  // SMART PROGRESS BAR: 
  // - Goes to 70% quickly if data isn't ready
  // - Pauses at 70% and slowly creeps to 90%
  // - Snaps to 100% when data IS ready
  // ════════════════════════════════════════════════════════════
  void _startSmartProgress() {
    if (_isDataReady) {
      // Data already loaded — fill to 100% fast
      _progressController.duration = const Duration(milliseconds: 600);
      _progressController.forward();
    } else {
      // Start filling — the listener will handle snapping to 100% when data arrives
      _progressController.duration = const Duration(milliseconds: 2500);
      _progressController.forward();
      
      // Add a listener: if data becomes ready, accelerate to 100%
      _progressController.addStatusListener(_onProgressStatus);
    }
  }

  void _onProgressStatus(AnimationStatus status) {
    if (status == AnimationStatus.completed && !_isDataReady) {
      // Progress finished but data not ready — keep it at 100% visually,
      // the tryNavigate check will handle waiting for data
    }
  }

  // ════════════════════════════════════════════════════════════
  // NAVIGATION GATE: Only navigate when BOTH conditions are met
  // ════════════════════════════════════════════════════════════
  Future<void> _tryNavigate() async {
    if (_hasNavigated) return;
    if (!_isDataReady || !_isAnimDone) return;
    _hasNavigated = true;

    // Ensure progress bar is at 100% before exiting
    if (_progressController.value < 1.0) {
      _progressController.duration = const Duration(milliseconds: 400);
      await _progressController.forward();
      await Future.delayed(const Duration(milliseconds: 150));
    }

    if (!mounted) return;

    // ── Swiggy-style exit animation ──
    await _exitController.forward();
    if (!mounted) return;

    _navigateToNextScreen();
  }

  void _navigateToNextScreen() {
    final Widget destination = _prebuiltDestination ?? const LoginScreen();

    Navigator.of(context).pushReplacement(
      PageRouteBuilder(
        pageBuilder: (context, animation, secondaryAnimation) => destination,
        transitionsBuilder: (context, animation, secondaryAnimation, child) {
          // Swiggy-style incoming page: slide up + fade
          final slideIn = Tween<Offset>(
            begin: const Offset(0, 0.08),
            end: Offset.zero,
          ).animate(CurvedAnimation(
            parent: animation,
            curve: Curves.easeOutCubic,
          ));
          return FadeTransition(
            opacity: animation,
            child: SlideTransition(position: slideIn, child: child),
          );
        },
        transitionDuration: const Duration(milliseconds: 500),
      ),
    );
  }

  @override
  void dispose() {
    _logoController.dispose();
    _titleController.dispose();
    _subtitleController.dispose();
    _badgeController.dispose();
    _progressController.dispose();
    _footerController.dispose();
    _exitController.dispose();
    _shimmerController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    // Lavender-tinted background matching the reference image
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bgColor = isDark ? const Color(0xFF0F172A) : const Color(0xFFF0F0FA);
    final slate900 = isDark ? Colors.white : const Color(0xFF0A0F3C);
    final gray500 = isDark ? Colors.white70 : const Color(0xFF6B7280);
    final gray700 = isDark ? Colors.white : const Color(0xFF374151);

    return AnimatedBuilder(
      animation: _exitController,
      builder: (context, child) {
        return Opacity(
          opacity: _exitOpacity.value,
          child: Transform.scale(
            scale: _exitScale.value,
            child: child,
          ),
        );
      },
      child: Scaffold(
        backgroundColor: bgColor,
        body: SafeArea(
          child: Column(
            children: [
              // ── Top spacer ──
              const Spacer(flex: 3),

              // ══════════════════════════════════════
              // ── LOGO ──
              // ══════════════════════════════════════
              _buildAnimatedLogo(),

              const SizedBox(height: 28),

              // ══════════════════════════════════════
              // ── TITLE: VidyaX ──
              // ══════════════════════════════════════
              _buildAnimatedTitle(slate900),

              const SizedBox(height: 8),

              // ══════════════════════════════════════
              // ── SUBTITLE: FUTURE OF LEARNING ──
              // ══════════════════════════════════════
              _buildAnimatedSubtitle(gray500),

              const SizedBox(height: 40),

              // ══════════════════════════════════════
              // ── BADGE: 11k+ Students ──
              // ══════════════════════════════════════
              _buildAnimatedBadge(isDark, gray700),

              const Spacer(flex: 4),

              // ══════════════════════════════════════
              // ── PROGRESS BAR + STATUS TEXT ──
              // ══════════════════════════════════════
              _buildProgressBar(),

              const SizedBox(height: 12),

              // ── Loading phase text ──
              _buildLoadingPhaseText(),

              const SizedBox(height: 20),

              // ══════════════════════════════════════
              // ── FOOTER: Made In 🇮🇳 ──
              // ══════════════════════════════════════
              _buildAnimatedFooter(),

              const SizedBox(height: 24),
            ],
          ),
        ),
      ),
    );
  }

  // ────────────────────────────────────────────────────────
  // LOGO: Blue circle with "VX" — 3D depth effect
  // ────────────────────────────────────────────────────────
  Widget _buildAnimatedLogo() {
    final scaleAnim = CurvedAnimation(
      parent: _logoController,
      curve: Curves.elasticOut,
    );

    return AnimatedBuilder(
      animation: Listenable.merge([_logoController, _shimmerController]),
      builder: (context, child) {
        final scale = Tween<double>(begin: 0.0, end: 1.0)
            .evaluate(scaleAnim);
        final opacity = Tween<double>(begin: 0.0, end: 1.0)
            .evaluate(CurvedAnimation(
          parent: _logoController,
          curve: const Interval(0.0, 0.5, curve: Curves.easeIn),
        ));
        // Subtle glow pulse
        final glowOpacity = 0.15 + (_shimmerController.value * 0.1);

        return Opacity(
          opacity: opacity.clamp(0.0, 1.0),
          child: Transform.scale(
            scale: scale,
            child: Container(
              width: 140,
              height: 140,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                boxShadow: [
                  BoxShadow(
                    color: primaryColor.withValues(alpha: glowOpacity),
                    blurRadius: 40,
                    spreadRadius: 8,
                  ),
                ],
              ),
              child: child,
            ),
          ),
        );
      },
      child: Container(
        width: 140,
        height: 140,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: Colors.white,
          boxShadow: [
            // 3D depth shadow beneath
            BoxShadow(
              color: const Color(0xFF000AC3).withValues(alpha: 0.35),
              blurRadius: 20,
              offset: const Offset(0, 10),
            ),
          ],
        ),
        child: ClipOval(
          child: Image.asset(
            'images/logo.png',
            width: 140,
            height: 140,
            fit: BoxFit.cover,
          ),
        ),
      ),
    );
  }

  // ────────────────────────────────────────────────────────
  // TITLE: "VidyaX"
  // ────────────────────────────────────────────────────────
  Widget _buildAnimatedTitle(Color slate900) {
    return AnimatedBuilder(
      animation: _titleController,
      builder: (context, child) {
        final slide = Tween<Offset>(
          begin: const Offset(0, 30),
          end: Offset.zero,
        ).evaluate(CurvedAnimation(
          parent: _titleController,
          curve: Curves.easeOutCubic,
        ));
        final opacity = CurvedAnimation(
          parent: _titleController,
          curve: Curves.easeIn,
        ).value;

        return Transform.translate(
          offset: slide,
          child: Opacity(
            opacity: opacity,
            child: child,
          ),
        );
      },
      child: Text(
        'VidyaX',
        style: GoogleFonts.lexend(
          fontSize: 52,
          fontWeight: FontWeight.w800,
          letterSpacing: -1,
          color: slate900,
        ),
      ),
    );
  }

  // ────────────────────────────────────────────────────────
  // SUBTITLE: "FUTURE OF LEARNING"
  // ────────────────────────────────────────────────────────
  Widget _buildAnimatedSubtitle(Color gray500) {
    return AnimatedBuilder(
      animation: _subtitleController,
      builder: (context, child) {
        final slide = Tween<Offset>(
          begin: const Offset(0, 20),
          end: Offset.zero,
        ).evaluate(CurvedAnimation(
          parent: _subtitleController,
          curve: Curves.easeOutCubic,
        ));
        final opacity = CurvedAnimation(
          parent: _subtitleController,
          curve: Curves.easeIn,
        ).value;

        return Transform.translate(
          offset: slide,
          child: Opacity(
            opacity: opacity,
            child: child,
          ),
        );
      },
      child: Text(
        'FUTURE OF LEARNING',
        style: GoogleFonts.lexend(
          fontSize: 15,
          fontWeight: FontWeight.w500,
          letterSpacing: 4,
          color: gray500,
        ),
      ),
    );
  }

  // ────────────────────────────────────────────────────────
  // BADGE: "11k+ Students Trusting Us"
  // ────────────────────────────────────────────────────────
  Widget _buildAnimatedBadge(bool isDark, Color gray700) {
    return AnimatedBuilder(
      animation: _badgeController,
      builder: (context, child) {
        final scale = Tween<double>(begin: 0.0, end: 1.0).evaluate(
          CurvedAnimation(
            parent: _badgeController,
            curve: Curves.elasticOut,
          ),
        );
        final opacity = Tween<double>(begin: 0.0, end: 1.0).evaluate(
          CurvedAnimation(
            parent: _badgeController,
            curve: const Interval(0.0, 0.4, curve: Curves.easeIn),
          ),
        );

        return Opacity(
          opacity: opacity.clamp(0.0, 1.0),
          child: Transform.scale(
            scale: scale,
            child: child,
          ),
        );
      },
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
        decoration: BoxDecoration(
          color: (isDark ? const Color(0xFF1E293B) : Colors.white).withValues(alpha: 0.85),
          borderRadius: BorderRadius.circular(32),
          border: Border.all(
            color: isDark ? Colors.white10 : const Color(0xFFE5E7EB),
            width: 1,
          ),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.04),
              blurRadius: 8,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            // Green verified badge
            Container(
              width: 22,
              height: 22,
              decoration: const BoxDecoration(
                color: Color(0xFF22C55E), // green-500
                shape: BoxShape.circle,
              ),
              child: const Icon(
                Icons.verified,
                color: Colors.white,
                size: 16,
              ),
            ),
            const SizedBox(width: 10),
            Text(
              '11k+ Students Trusting Us',
              style: GoogleFonts.lexend(
                fontSize: 14,
                fontWeight: FontWeight.w500,
                color: gray700,
                letterSpacing: 0.3,
              ),
            ),
          ],
        ),
      ),
    );
  }

  // ────────────────────────────────────────────────────────
  // PROGRESS BAR: Smart — tied to actual data loading
  // ────────────────────────────────────────────────────────
  Widget _buildProgressBar() {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 80),
      child: AnimatedBuilder(
        animation: _progressController,
        builder: (context, _) {
          // Smart progress: if data not ready, cap at 85% visually
          double displayProgress = _progressController.value;
          if (!_isDataReady && displayProgress > 0.85) {
            displayProgress = 0.85;
          }

          return Column(
            children: [
              Container(
                height: 4,
                decoration: BoxDecoration(
                  color: const Color(0xFFE0E0EE),
                  borderRadius: BorderRadius.circular(2),
                ),
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: FractionallySizedBox(
                    widthFactor: displayProgress.clamp(0.0, 1.0),
                    child: Container(
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(2),
                        gradient: const LinearGradient(
                          colors: [
                            Color(0xFF1A2DD8),
                            Color(0xFF000AC3),
                          ],
                        ),
                        boxShadow: [
                          BoxShadow(
                            color: primaryColor.withValues(alpha: 0.4),
                            blurRadius: 6,
                            offset: const Offset(0, 1),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }

  // ────────────────────────────────────────────────────────
  // LOADING PHASE TEXT — shows current loading stage
  // ────────────────────────────────────────────────────────
  Widget _buildLoadingPhaseText() {
    return AnimatedBuilder(
      animation: _footerController,
      builder: (context, child) {
        final opacity = CurvedAnimation(
          parent: _footerController,
          curve: Curves.easeIn,
        ).value;
        return Opacity(opacity: opacity, child: child);
      },
      child: AnimatedSwitcher(
        duration: const Duration(milliseconds: 300),
        child: Text(
          _loadingPhase,
          key: ValueKey(_loadingPhase),
          style: GoogleFonts.lexend(
            fontSize: 12,
            fontWeight: FontWeight.w500,
            color: const Color(0xFF9CA3AF),
            letterSpacing: 0.3,
          ),
        ),
      ),
    );
  }

  // ────────────────────────────────────────────────────────
  // FOOTER: "Made In 🇮🇳"
  // ────────────────────────────────────────────────────────
  Widget _buildAnimatedFooter() {
    return AnimatedBuilder(
      animation: _footerController,
      builder: (context, child) {
        final opacity = CurvedAnimation(
          parent: _footerController,
          curve: Curves.easeIn,
        ).value;

        return Opacity(
          opacity: opacity,
          child: child,
        );
      },
      child: Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(
            'M  A  D  E    I  N',
            style: GoogleFonts.lexend(
              fontSize: 13,
              fontWeight: FontWeight.w500,
              color: const Color(0xFF9CA3AF), // gray-400
              letterSpacing: 2,
            ),
          ),
          const SizedBox(width: 10),
          // Indian flag emoji
          const Text(
            '🇮🇳',
            style: TextStyle(fontSize: 18),
          ),
        ],
      ),
    );
  }
}
