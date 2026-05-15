import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart' show kDebugMode;
import 'package:google_fonts/google_fonts.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'auth_service.dart';
import 'profile_setup_screen.dart';
import 'main_nav_screen.dart';
import 'version_service.dart';
import 'widgets/app_toast.dart';
import 'analytics_service.dart';

// Reuse the exact same colors and classes from Splash Screen
const Color primaryColor = Color(0xFF000AC3);

class LoginScreen extends StatefulWidget {
  final VersionInfo? versionInfo;
  final bool disableSignups;
  const LoginScreen({super.key, this.versionInfo, this.disableSignups = false});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final AuthService _authService = AuthService();
  bool _isLoading = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final v = widget.versionInfo;
      if (v != null && v.hasUpdate && !v.forceUpdate) {
        VersionService.showUpdateSheet(context, v);
      }
    });
  }

  void _handleGoogleSignIn() async {
    setState(() {
      _isLoading = true;
    });

    final userCredential = await _authService.signInWithGoogle();

    if (mounted) {
      if (userCredential != null) {
        final user = userCredential.user!;

        try {
          // Check if user document exists and profile is completed
          final doc = await Supabase.instance.client.from('users').select().eq('id', user.uid).maybeSingle();

          // SIGNUP GUARD: If new user and signups disabled, block
          if (doc == null && widget.disableSignups) {
            // Sign them out immediately
            await _authService.signOut();
            if (mounted) {
              setState(() => _isLoading = false);
              AppToast.show(context, 'New signups are currently disabled. Please try again later.', type: ToastType.error, duration: const Duration(seconds: 4));
            }
            return;
          }

          // Register device for analytics
          AnalyticsService.registerDevice();
          AnalyticsService.trackEvent('login', screen: 'LoginScreen');

          if (mounted) {
            setState(() {
              _isLoading = false;
            });
            
            if (doc != null && doc['profileCompleted'] == true) {
              // User has completed profile, go to Home
              Navigator.pushReplacement(
                context, 
                MaterialPageRoute(builder: (_) => const MainNavScreen()),
              );
            } else {
              // User is new or hasn't completed profile, navigate to Setup
              Navigator.pushReplacement(
                context, 
                MaterialPageRoute(builder: (_) => ProfileSetupScreen(user: user)),
              );
            }
          }
        } catch (e) {
          if (mounted) {
            setState(() {
              _isLoading = false;
            });
            AnalyticsService.reportCrash(errorMessage: 'Login error: $e', screenName: 'LoginScreen');
            AppToast.show(context, 'Error checking user profile', type: ToastType.error);
          }
        }
      } else {
        setState(() {
          _isLoading = false;
        });
        AppToast.show(context, 'Sign in failed or canceled', type: ToastType.warning);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final slate700 = isDark ? Colors.white : const Color(0xFF334155);
    final slate500 = isDark ? Colors.white70 : const Color(0xFF64748B);
    final slate400 = isDark ? Colors.white60 : const Color(0xFF94A3B8);
    final cardBg = isDark ? const Color(0xFF1E293B) : Colors.white;

    return Scaffold(
      body: Stack(
        children: [
          // Background subtle grid pattern
          Positioned.fill(
            child: Opacity(
              opacity: 0.05,
              child: CustomPaint(
                painter: _GridPainter(color: primaryColor),
              ),
            ),
          ),
          
          // Top right background blur
          Positioned(
            top: -80,
            right: -80,
            child: Container(
              width: 320,
              height: 320,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: primaryColor.withValues(alpha: 0.05),
                boxShadow: [
                  BoxShadow(
                    color: primaryColor.withValues(alpha: 0.05),
                    blurRadius: 100,
                    spreadRadius: 20,
                  )
                ]
              ),
            ),
          ),
          
          // Bottom left background blur
          Positioned(
            bottom: MediaQuery.of(context).size.height / 3,
            left: -80,
            child: Container(
              width: 240,
              height: 240,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: const Color(0xFF1E40AF).withValues(alpha: 0.05),
                boxShadow: [
                  BoxShadow(
                    color: const Color(0xFF1E40AF).withValues(alpha: 0.05),
                    blurRadius: 100,
                    spreadRadius: 20,
                  )
                ]
              ),
            ),
          ),

          // Main Column
          SafeArea(
            child: Center(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 24.0, vertical: 32.0),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    const SizedBox(height: 64),
                    
                    // Logo Area
                    Container(
                      width: 112,
                      height: 112,
                      decoration: BoxDecoration(
                        color: cardBg,
                        borderRadius: const BorderRadius.only(
                          topLeft: Radius.circular(32),
                          topRight: Radius.circular(32),
                          bottomLeft: Radius.circular(24),
                          bottomRight: Radius.circular(24),
                        ),
                        boxShadow: [
                          BoxShadow(
                            color: primaryColor.withValues(alpha: 0.15),
                            blurRadius: 20,
                            offset: const Offset(0, 8),
                          ),
                        ],
                      ),
                      child: ClipRRect(
                        borderRadius: const BorderRadius.only(
                          topLeft: Radius.circular(32),
                          topRight: Radius.circular(32),
                          bottomLeft: Radius.circular(24),
                          bottomRight: Radius.circular(24),
                        ),
                        child: Image.asset(
                          'images/logo.png',
                          width: 112,
                          height: 112,
                          fit: BoxFit.cover,
                        ),
                      ),
                    ),
                    const SizedBox(height: 24),

                    // Title
                    RichText(
                      text: TextSpan(
                        style: GoogleFonts.lexend(
                          fontSize: 36,
                          fontWeight: FontWeight.w800,
                          letterSpacing: -1,
                        ),
                        children: [
                          TextSpan(
                            text: 'Vidya',
                            style: TextStyle(color: primaryColor),
                          ),
                          TextSpan(
                            text: 'X',
                            style: TextStyle(color: isDark ? Colors.white : Colors.black),
                          ),
                        ],
                      ),
                    ),
                    
                    const SizedBox(height: 48),

                    // Welcome Text
                    Text(
                      'Welcome to VidyaX',
                      style: GoogleFonts.lexend(
                        fontSize: 24,
                        fontWeight: FontWeight.w700,
                        color: slate700,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      'Your gateway to the future of learning.',
                      style: GoogleFonts.lexend(
                        fontSize: 14,
                        color: slate500,
                      ),
                    ),

                    const Spacer(),

                    // Google Login Button
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton(
                        onPressed: _isLoading ? null : _handleGoogleSignIn,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: cardBg,
                          foregroundColor: slate700,
                          elevation: 0,
                          padding: const EdgeInsets.symmetric(vertical: 14),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                            side: BorderSide(color: isDark ? Colors.white12 : const Color(0xFFF1F5F9)),
                          ),
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            _isLoading 
                              ? const SizedBox(
                                  width: 20, 
                                  height: 20, 
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2, 
                                    color: primaryColor,
                                  ),
                                )
                              : SizedBox(
                                  width: 24,
                                  height: 24,
                                  child: CustomPaint(
                                    painter: _GoogleLogoPainter(),
                                  ),
                                ),
                            const SizedBox(width: 12),
                            Text(
                              _isLoading ? 'Signing in...' : 'Continue with Google',
                              style: GoogleFonts.lexend(
                                fontSize: 16,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),

                    const SizedBox(height: 16),

                    // Debug-only: Skip Login for emulator testing
                    if (kDebugMode)
                      SizedBox(
                        width: double.infinity,
                        child: TextButton(
                          onPressed: () {
                            Navigator.pushReplacement(
                              context,
                              MaterialPageRoute(builder: (_) => const MainNavScreen()),
                            );
                          },
                          style: TextButton.styleFrom(
                            padding: const EdgeInsets.symmetric(vertical: 14),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12),
                              side: BorderSide(color: Colors.orange.shade300),
                            ),
                          ),
                          child: Text(
                            '⚡ Skip Login (Debug)',
                            style: GoogleFonts.lexend(
                              fontSize: 14,
                              fontWeight: FontWeight.w600,
                              color: Colors.orange.shade700,
                            ),
                          ),
                        ),
                      ),

                    const SizedBox(height: 32),

                    // Terms Footer
                    Padding(
                      padding: const EdgeInsets.only(bottom: 16.0),
                      child: RichText(
                        textAlign: TextAlign.center,
                        text: TextSpan(
                          style: GoogleFonts.lexend(
                            fontSize: 12,
                            color: slate400,
                            height: 1.5,
                          ),
                          children: const [
                            TextSpan(text: 'By continuing, you agree to our '),
                            TextSpan(
                              text: 'Terms',
                              style: TextStyle(color: primaryColor, fontWeight: FontWeight.w500),
                            ),
                            TextSpan(text: ' and '),
                            TextSpan(
                              text: 'Privacy Policy',
                              style: TextStyle(color: primaryColor, fontWeight: FontWeight.w500),
                            ),
                            TextSpan(text: '.'),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _GridPainter extends CustomPainter {
  final Color color;

  _GridPainter({required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..strokeWidth = 1.0;

    const double spacing = 40.0;

    for (double i = 0; i < size.width; i += spacing) {
      for (double j = 0; j < size.height; j += spacing) {
         canvas.drawLine(Offset(i - 4, j), Offset(i + 4, j), paint);
         canvas.drawLine(Offset(i, j - 4), Offset(i, j + 4), paint);
      }
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class _GoogleLogoPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final Path bluePath = Path()
      ..moveTo(23.74, 12.27)
      ..cubicTo(23.74, 11.48, 23.66, 10.73, 23.54, 10.0)
      ..lineTo(12.24, 10.0)
      ..lineTo(12.24, 14.51)
      ..lineTo(18.71, 14.51)
      ..cubicTo(18.42, 15.99, 17.57, 17.24, 16.31, 18.09)
      ..lineTo(16.31, 21.09)
      ..lineTo(20.17, 21.09)
      ..cubicTo(22.43, 19.0, 23.74, 15.92, 23.74, 12.27)
      ..close();
    
    final Paint bluePaint = Paint()..color = const Color(0xFF4285F4);
    canvas.drawPath(bluePath, bluePaint);

    final Path greenPath = Path()
      ..moveTo(12.24, 24.0)
      ..cubicTo(15.48, 24.0, 18.19, 22.92, 20.17, 21.09)
      ..lineTo(16.31, 18.09)
      ..cubicTo(15.23, 18.81, 13.86, 19.25, 12.24, 19.25)
      ..cubicTo(9.11, 19.25, 6.46, 17.14, 5.51, 14.29)
      ..lineTo(1.53, 14.29)
      ..lineTo(1.53, 17.38)
      ..cubicTo(3.5, 21.3, 7.55, 24.0, 12.24, 24.0)
      ..close();

    final Paint greenPaint = Paint()..color = const Color(0xFF34A853);
    canvas.drawPath(greenPath, greenPaint);

    final Path yellowPath = Path()
      ..moveTo(5.51, 14.29)
      ..cubicTo(5.26, 13.57, 5.13, 12.8, 5.13, 12.0)
      ..cubicTo(5.13, 11.2, 5.27, 10.43, 5.51, 9.71)
      ..lineTo(5.51, 6.62)
      ..lineTo(1.53, 6.62)
      ..cubicTo(0.71, 8.24, 0.24, 10.06, 0.24, 12.0)
      ..cubicTo(0.24, 13.94, 0.71, 15.76, 1.53, 17.38)
      ..lineTo(5.51, 14.29)
      ..close();

    final Paint yellowPaint = Paint()..color = const Color(0xFFFBBC05);
    canvas.drawPath(yellowPath, yellowPaint);

    final Path redPath = Path()
      ..moveTo(12.24, 4.75)
      ..cubicTo(14.01, 4.75, 15.59, 5.36, 16.84, 6.55)
      ..lineTo(20.26, 3.13)
      ..cubicTo(18.19, 1.19, 15.48, 0.0, 12.24, 0.0)
      ..cubicTo(7.55, 0.0, 3.5, 2.7, 1.53, 6.62)
      ..lineTo(5.51, 9.71)
      ..cubicTo(6.46, 6.86, 9.11, 4.75, 12.24, 4.75)
      ..close();

    final Paint redPaint = Paint()..color = const Color(0xFFEA4335);
    canvas.drawPath(redPath, redPaint);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
