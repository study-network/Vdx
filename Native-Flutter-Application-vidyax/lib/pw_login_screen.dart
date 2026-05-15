import 'dart:convert';
import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;
import 'package:google_fonts/google_fonts.dart';
import 'api_service.dart';

const Color _kPrimary = Color(0xFF000AC3);
const Color _kBgDark = Color(0xFF0F172A);
const Color _kCardDark = Color(0xFF1E293B);
const Color _kSurface = Color(0xFF334155);

class PwLoginScreen extends StatefulWidget {
  const PwLoginScreen({super.key});

  static Future<Map<String, dynamic>?> _apiPost(
    String path,
    Map<String, dynamic> body,
  ) async {
    try {
      final res = await http
          .post(
            Uri.parse('${ApiService.baseUrl}$path'),
            headers: {
              'Accept': 'application/json',
              'Content-Type': 'application/json',
              if (ApiService.apiKey.isNotEmpty) 'x-api-key': ApiService.apiKey,
            },
            body: jsonEncode(body),
          )
          .timeout(const Duration(seconds: 15));
      return jsonDecode(res.body) as Map<String, dynamic>;
    } catch (e) {
      debugPrint('[PwLogin] POST $path error: $e');
      return null;
    }
  }

  static Future<Map<String, dynamic>?> _apiGet(String path) async {
    try {
      final res = await http
          .get(
            Uri.parse('${ApiService.baseUrl}$path'),
            headers: {
              'Accept': 'application/json',
              if (ApiService.apiKey.isNotEmpty) 'x-api-key': ApiService.apiKey,
            },
          )
          .timeout(const Duration(seconds: 10));
      return jsonDecode(res.body) as Map<String, dynamic>;
    } catch (e) {
      debugPrint('[PwLogin] GET $path error: $e');
      return null;
    }
  }

  @override
  State<PwLoginScreen> createState() => _PwLoginScreenState();
}

class _PwLoginScreenState extends State<PwLoginScreen>
    with SingleTickerProviderStateMixin {
  bool _isPhoneStep = true;
  bool _isLoading = false;
  String? _error;
  String? _successMsg;
  String _phoneNumber = '';
  String _anonId = '';

  final _phoneController = TextEditingController();
  final _otpControllers = List.generate(6, (_) => TextEditingController());
  final _otpFocusNodes = List.generate(6, (_) => FocusNode());
  final _phoneFocusNode = FocusNode();

  int _resendCooldown = 0;
  Timer? _resendTimer;

  bool _isLoggedIn = false;
  String? _pwName;
  String? _pwPhone;

  late AnimationController _pulseAnim;

  @override
  void initState() {
    super.initState();
    _pulseAnim = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 2),
    )..repeat(reverse: true);
    _checkExistingLogin();
  }

  @override
  void dispose() {
    _phoneController.dispose();
    for (final c in _otpControllers) {
      c.dispose();
    }
    for (final f in _otpFocusNodes) {
      f.dispose();
    }
    _phoneFocusNode.dispose();
    _resendTimer?.cancel();
    _pulseAnim.dispose();
    super.dispose();
  }

  Future<void> _checkExistingLogin() async {
    final prefs = await SharedPreferences.getInstance();
    const secureStorage = FlutterSecureStorage();

    // Migration: Read from SharedPreferences if missing in secure storage
    String? accessToken = await secureStorage.read(key: 'pw_access_token');
    if (accessToken == null && prefs.containsKey('pw_access_token')) {
      await secureStorage.write(
        key: 'pw_access_token',
        value: prefs.getString('pw_access_token'),
      );
      await secureStorage.write(
        key: 'pw_refresh_token',
        value: prefs.getString('pw_refresh_token'),
      );
      await secureStorage.write(
        key: 'pw_anon_id',
        value: prefs.getString('pw_anon_id'),
      );
      await secureStorage.write(
        key: 'pw_expires_at',
        value: prefs.getString('pw_expires_at'),
      );
      await secureStorage.write(
        key: 'pw_name',
        value: prefs.getString('pw_name'),
      );
      await secureStorage.write(
        key: 'pw_phone',
        value: prefs.getString('pw_phone'),
      );
      for (final k in [
        'pw_access_token',
        'pw_refresh_token',
        'pw_anon_id',
        'pw_expires_at',
        'pw_name',
        'pw_phone',
      ]) {
        await prefs.remove(k);
      }
      accessToken = await secureStorage.read(key: 'pw_access_token');
    }

    final expiresAt = await secureStorage.read(key: 'pw_expires_at');
    final name = await secureStorage.read(key: 'pw_name');
    final phone = await secureStorage.read(key: 'pw_phone');

    if (accessToken != null && expiresAt != null) {
      final expiry = DateTime.tryParse(expiresAt);
      if (expiry != null && expiry.isAfter(DateTime.now())) {
        setState(() {
          _isLoggedIn = true;
          _pwName = name;
          _pwPhone = phone;
        });
        return;
      }
    }

    final uid = FirebaseAuth.instance.currentUser?.uid;
    if (uid != null) {
      try {
        final res = await PwLoginScreen._apiGet(
          '/pw-auth/status?firebaseUid=$uid',
        );
        if (res != null && res['success'] == true && res['loggedIn'] == true) {
          setState(() {
            _isLoggedIn = true;
            _pwName = res['pwUser']?['name'];
            _pwPhone = res['pwUser']?['phone'];
          });
        }
      } catch (_) {}
    }
  }

  Future<void> _sendOtp() async {
    final phone = _phoneController.text.trim();
    if (phone.length != 10 || !RegExp(r'^\d{10}$').hasMatch(phone)) {
      setState(() => _error = 'Please enter a valid 10-digit phone number');
      return;
    }
    setState(() {
      _isLoading = true;
      _error = null;
      _successMsg = null;
    });
    try {
      final res = await PwLoginScreen._apiPost('/pw-auth/send-otp', {
        'phoneNumber': phone,
      });
      if (res != null && res['success'] == true) {
        setState(() {
          _isPhoneStep = false;
          _phoneNumber = phone;
          _anonId = res['anonId'] ?? '';
          _successMsg = 'OTP sent to +91 $phone';
          _isLoading = false;
        });
        _startResendCooldown();
        Future.delayed(const Duration(milliseconds: 300), () {
          _otpFocusNodes[0].requestFocus();
        });
      } else {
        setState(() {
          _error = res?['error'] ?? 'Failed to send OTP';
          _isLoading = false;
        });
      }
    } catch (e) {
      setState(() {
        _error = 'Network error. Please check your connection.';
        _isLoading = false;
      });
    }
  }

  Future<void> _verifyOtp() async {
    final otp = _otpControllers.map((c) => c.text).join();
    if (otp.length < 4) {
      setState(() => _error = 'Please enter the complete OTP');
      return;
    }
    final uid = FirebaseAuth.instance.currentUser?.uid;
    if (uid == null) {
      setState(() => _error = 'Not logged in. Please restart the app.');
      return;
    }
    setState(() {
      _isLoading = true;
      _error = null;
    });
    try {
      final res = await PwLoginScreen._apiPost('/pw-auth/verify-otp', {
        'phoneNumber': _phoneNumber,
        'otp': otp,
        'anonId': _anonId,
        'firebaseUid': uid,
      });
      if (res != null && res['success'] == true) {
        final prefs = await SharedPreferences.getInstance();
        const secureStorage = FlutterSecureStorage();
        await secureStorage.write(
          key: 'pw_access_token',
          value: res['accessToken'] ?? '',
        );
        await secureStorage.write(
          key: 'pw_refresh_token',
          value: res['refreshToken'] ?? '',
        );
        await secureStorage.write(
          key: 'pw_anon_id',
          value: res['anonId'] ?? '',
        );
        await secureStorage.write(
          key: 'pw_expires_at',
          value: res['expiresAt'] ?? '',
        );
        await secureStorage.write(
          key: 'pw_name',
          value: res['pwUser']?['name'] ?? '',
        );
        await secureStorage.write(key: 'pw_phone', value: _phoneNumber);
        setState(() {
          _isLoggedIn = true;
          _pwName = res['pwUser']?['name'];
          _pwPhone = _phoneNumber;
          _isLoading = false;
        });
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(
                '\u2705 PW Account connected!',
                style: GoogleFonts.lexend(),
              ),
              backgroundColor: _kPrimary,
              behavior: SnackBarBehavior.floating,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(10),
              ),
            ),
          );
        }
      } else {
        setState(() {
          _error = res?['error'] ?? 'Invalid OTP. Please try again.';
          _isLoading = false;
        });
        for (final c in _otpControllers) {
          c.clear();
        }
        _otpFocusNodes[0].requestFocus();
      }
    } catch (e) {
      setState(() {
        _error = 'Network error. Please try again.';
        _isLoading = false;
      });
    }
  }

  Future<void> _resendOtp({bool whatsapp = false}) async {
    if (_resendCooldown > 0) return;
    setState(() {
      _isLoading = true;
      _error = null;
    });
    try {
      await PwLoginScreen._apiPost('/pw-auth/resend-otp', {
        'phoneNumber': _phoneNumber,
        'anonId': _anonId,
        'smsType': whatsapp ? 1 : 0,
      });
      setState(() {
        _isLoading = false;
        _successMsg = whatsapp ? 'OTP sent via WhatsApp' : 'OTP resent via SMS';
      });
      _startResendCooldown();
    } catch (e) {
      setState(() {
        _error = 'Failed to resend OTP.';
        _isLoading = false;
      });
    }
  }

  void _startResendCooldown() {
    _resendCooldown = 30;
    _resendTimer?.cancel();
    _resendTimer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (_resendCooldown <= 0) {
        t.cancel();
        return;
      }
      setState(() => _resendCooldown--);
    });
  }

  Future<void> _logout() async {
    final prefs = await SharedPreferences.getInstance();
    const secureStorage = FlutterSecureStorage();
    for (final k in [
      'pw_access_token',
      'pw_refresh_token',
      'pw_anon_id',
      'pw_expires_at',
      'pw_name',
      'pw_phone',
    ]) {
      await secureStorage.delete(key: k);
      await prefs.remove(k);
    }
    setState(() {
      _isLoggedIn = false;
      _isPhoneStep = true;
      _pwName = null;
      _pwPhone = null;
      _phoneController.clear();
      for (final c in _otpControllers) {
        c.clear();
      }
      _error = null;
      _successMsg = null;
    });
  }

  void _goBackToPhone() {
    setState(() {
      _isPhoneStep = true;
      _error = null;
      _successMsg = null;
      for (final c in _otpControllers) {
        c.clear();
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bgColor = isDark ? _kBgDark : const Color(0xFFF8FAFC);
    final slate900 = isDark ? Colors.white : const Color(0xFF0F172A);

    return Scaffold(
      backgroundColor: bgColor,
      appBar: AppBar(
        backgroundColor: bgColor,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_rounded, color: Colors.white),
          onPressed: () => Navigator.pop(context),
        ),
        title: Text(
          'PW Account',
          style: GoogleFonts.lexend(
            fontSize: 17,
            fontWeight: FontWeight.w700,
            color: Colors.white,
          ),
        ),
        centerTitle: true,
      ),
      body: SafeArea(
        child: _isLoggedIn ? _buildLoggedInView() : _buildLoginView(),
      ),
    );
  }

  Widget _buildLoggedInView() {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final slate900 = isDark ? Colors.white : const Color(0xFF0F172A);
    final cardBg = isDark ? _kCardDark : Colors.white;

    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(28),
        child: Column(
          children: [
            AnimatedBuilder(
              animation: _pulseAnim,
              builder: (_, child) => Container(
                width: 110,
                height: 110,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  boxShadow: [
                    BoxShadow(
                      color: _kPrimary.withValues(
                        alpha: 0.15 + _pulseAnim.value * 0.15,
                      ),
                      blurRadius: 30,
                      spreadRadius: 5,
                    ),
                  ],
                ),
                child: Container(
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: [_kPrimary, const Color(0xFF4F46E5)],
                    ),
                  ),
                  child: const Icon(
                    Icons.verified_rounded,
                    color: Colors.white,
                    size: 52,
                  ),
                ),
              ),
            ),
            const SizedBox(height: 24),
            Text(
              'Account Connected',
              style: GoogleFonts.lexend(
                fontSize: 22,
                fontWeight: FontWeight.w800,
                color: Colors.white,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              'Your PW lectures are ready to play!',
              style: GoogleFonts.lexend(
                fontSize: 13,
                color: const Color(0xFF94A3B8),
              ),
            ),
            const SizedBox(height: 24),
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: _kCardDark,
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: Colors.white.withValues(alpha: 0.06)),
              ),
              child: Row(
                children: [
                  Container(
                    width: 52,
                    height: 52,
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(14),
                      gradient: const LinearGradient(
                        colors: [Color(0xFF000AC3), Color(0xFF4F46E5)],
                      ),
                    ),
                    child: Center(
                      child: Text(
                        (_pwName?.isNotEmpty == true ? _pwName![0] : 'P')
                            .toUpperCase(),
                        style: GoogleFonts.lexend(
                          fontSize: 22,
                          fontWeight: FontWeight.w900,
                          color: Colors.white,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          _pwName ?? 'PW User',
                          style: GoogleFonts.lexend(
                            fontSize: 16,
                            fontWeight: FontWeight.w700,
                            color: Colors.white,
                          ),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          '+91 ${_pwPhone ?? ''}',
                          style: GoogleFonts.lexend(
                            fontSize: 13,
                            color: const Color(0xFF94A3B8),
                          ),
                        ),
                      ],
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 5,
                    ),
                    decoration: BoxDecoration(
                      color: const Color(0xFF10B981).withValues(alpha: 0.15),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Text(
                      'Active',
                      style: GoogleFonts.lexend(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        color: const Color(0xFF10B981),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 28),
            SizedBox(
              width: double.infinity,
              height: 50,
              child: OutlinedButton.icon(
                onPressed: _logout,
                icon: const Icon(Icons.link_off_rounded, size: 18),
                label: Text(
                  'Disconnect Account',
                  style: GoogleFonts.lexend(fontWeight: FontWeight.w600),
                ),
                style: OutlinedButton.styleFrom(
                  foregroundColor: const Color(0xFFEF4444),
                  side: BorderSide(
                    color: const Color(0xFFEF4444).withValues(alpha: 0.4),
                  ),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildLoginView() {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final slate900 = isDark ? Colors.white : const Color(0xFF0F172A);
    final cardBg = isDark ? _kCardDark : Colors.white;
    final surfaceColor = isDark ? _kSurface : const Color(0xFFE2E8F0);

    return SingleChildScrollView(
      padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
      child: Column(
        children: [
          const SizedBox(height: 20),
          Container(
            width: 80,
            height: 80,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(24),
              gradient: const LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [Color(0xFF000AC3), Color(0xFF6366F1)],
              ),
              boxShadow: [
                BoxShadow(
                  color: _kPrimary.withValues(alpha: 0.3),
                  blurRadius: 20,
                  offset: const Offset(0, 8),
                ),
              ],
            ),
            child: const Icon(
              Icons.school_rounded,
              color: Colors.white,
              size: 40,
            ),
          ),
          const SizedBox(height: 20),
          Text(
            'Connect PW Account',
            style: GoogleFonts.lexend(
              fontSize: 24,
              fontWeight: FontWeight.w800,
              color: Colors.white,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            _isPhoneStep
                ? 'Enter your PW registered phone number'
                : 'Enter the OTP sent to +91 $_phoneNumber',
            textAlign: TextAlign.center,
            style: GoogleFonts.lexend(
              fontSize: 13,
              color: const Color(0xFF94A3B8),
            ),
          ),
          const SizedBox(height: 28),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              _buildStep('1', 'Phone', true),
              Container(
                width: 40,
                height: 2,
                color: !_isPhoneStep ? _kPrimary : _kSurface,
              ),
              _buildStep('2', 'Verify', !_isPhoneStep),
            ],
          ),
          const SizedBox(height: 28),
          if (_error != null) _buildMessage(_error!, isError: true),
          if (_successMsg != null) _buildMessage(_successMsg!, isError: false),
          Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              color: _kCardDark,
              borderRadius: BorderRadius.circular(24),
              border: Border.all(color: Colors.white.withValues(alpha: 0.06)),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.2),
                  blurRadius: 20,
                  offset: const Offset(0, 8),
                ),
              ],
            ),
            child: _isPhoneStep ? _buildPhoneInput() : _buildOtpInput(),
          ),
          const SizedBox(height: 24),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: _kPrimary.withValues(alpha: 0.08),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: _kPrimary.withValues(alpha: 0.15)),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(
                  Icons.info_outline_rounded,
                  color: _kPrimary.withValues(alpha: 0.7),
                  size: 18,
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    'Use the same number registered on your PW (Physics Wallah) app. OTP will be sent by PW.',
                    style: GoogleFonts.lexend(
                      color: const Color(0xFF94A3B8),
                      fontSize: 11.5,
                      height: 1.5,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildStep(String num, String label, bool active) {
    return Row(
      children: [
        Container(
          width: 28,
          height: 28,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: active ? _kPrimary : _kSurface,
          ),
          child: Center(
            child: Text(
              num,
              style: GoogleFonts.lexend(
                fontSize: 12,
                fontWeight: FontWeight.w700,
                color: active ? Colors.white : const Color(0xFF94A3B8),
              ),
            ),
          ),
        ),
        const SizedBox(width: 6),
        Text(
          label,
          style: GoogleFonts.lexend(
            fontSize: 12,
            fontWeight: FontWeight.w600,
            color: active ? Colors.white : const Color(0xFF64748B),
          ),
        ),
        const SizedBox(width: 8),
      ],
    );
  }

  Widget _buildMessage(String msg, {required bool isError}) {
    final color = isError ? const Color(0xFFEF4444) : const Color(0xFF10B981);
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      margin: const EdgeInsets.only(bottom: 16),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: color.withValues(alpha: 0.25)),
      ),
      child: Row(
        children: [
          Icon(
            isError ? Icons.error_outline : Icons.check_circle_outline,
            color: color,
            size: 18,
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              msg,
              style: GoogleFonts.lexend(color: color, fontSize: 12.5),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildPhoneInput() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Phone Number',
          style: GoogleFonts.lexend(
            fontWeight: FontWeight.w600,
            fontSize: 13,
            color: const Color(0xFF94A3B8),
          ),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _phoneController,
          focusNode: _phoneFocusNode,
          keyboardType: TextInputType.phone,
          maxLength: 10,
          inputFormatters: [FilteringTextInputFormatter.digitsOnly],
          onSubmitted: (_) => _sendOtp(),
          style: GoogleFonts.lexend(
            color: Colors.white,
            fontSize: 16,
            fontWeight: FontWeight.w600,
            letterSpacing: 1,
          ),
          cursorColor: _kPrimary,
          decoration: InputDecoration(
            hintText: 'Enter 10 digit number',
            hintStyle: GoogleFonts.lexend(
              color: const Color(0xFF475569),
              fontSize: 14,
            ),
            prefixIcon: Container(
              padding: const EdgeInsets.symmetric(horizontal: 14),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Text(
                    '\u{1F1EE}\u{1F1F3}',
                    style: TextStyle(fontSize: 20),
                  ),
                  const SizedBox(width: 8),
                  Text(
                    '+91',
                    style: GoogleFonts.lexend(
                      color: const Color(0xFF94A3B8),
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Container(width: 1, height: 24, color: _kSurface),
                ],
              ),
            ),
            counterText: '',
            filled: true,
            fillColor: _kBgDark,
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(14),
              borderSide: BorderSide(color: _kSurface),
            ),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(14),
              borderSide: BorderSide(color: _kSurface),
            ),
            focusedBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(14),
              borderSide: const BorderSide(color: _kPrimary, width: 1.5),
            ),
            contentPadding: const EdgeInsets.symmetric(
              horizontal: 16,
              vertical: 18,
            ),
          ),
        ),
        const SizedBox(height: 24),
        _buildGradientButton('Send OTP', _isLoading ? null : _sendOtp),
      ],
    );
  }

  Widget _buildOtpInput() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Enter OTP',
          style: GoogleFonts.lexend(
            fontWeight: FontWeight.w600,
            fontSize: 13,
            color: const Color(0xFF94A3B8),
          ),
        ),
        const SizedBox(height: 14),
        Row(
          children: List.generate(6, (i) {
            return Expanded(
              child: Padding(
                padding: EdgeInsets.only(left: i == 0 ? 0 : 6),
                child: SizedBox(
                  height: 54,
                  child: TextField(
                    controller: _otpControllers[i],
                    focusNode: _otpFocusNodes[i],
                    keyboardType: TextInputType.number,
                    textAlign: TextAlign.center,
                    maxLength: 1,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                    style: GoogleFonts.lexend(
                      fontSize: 22,
                      fontWeight: FontWeight.w800,
                      color: Colors.white,
                    ),
                    cursorColor: _kPrimary,
                    decoration: InputDecoration(
                      counterText: '',
                      filled: true,
                      fillColor: _kBgDark,
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                        borderSide: BorderSide(color: _kSurface),
                      ),
                      enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                        borderSide: BorderSide(color: _kSurface),
                      ),
                      focusedBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                        borderSide: const BorderSide(
                          color: _kPrimary,
                          width: 2,
                        ),
                      ),
                      contentPadding: EdgeInsets.zero,
                    ),
                    onChanged: (val) {
                      if (val.isNotEmpty && i < 5)
                        _otpFocusNodes[i + 1].requestFocus();
                      if (val.isEmpty && i > 0)
                        _otpFocusNodes[i - 1].requestFocus();
                      final fullOtp = _otpControllers.map((c) => c.text).join();
                      if (fullOtp.length == 6) _verifyOtp();
                    },
                  ),
                ),
              ),
            );
          }),
        ),
        const SizedBox(height: 24),
        _buildGradientButton('Verify OTP', _isLoading ? null : _verifyOtp),
        const SizedBox(height: 20),
        Center(
          child: _resendCooldown > 0
              ? Text(
                  'Resend in ${_resendCooldown}s',
                  style: GoogleFonts.lexend(
                    color: const Color(0xFF64748B),
                    fontSize: 13,
                  ),
                )
              : Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    TextButton(
                      onPressed: () => _resendOtp(whatsapp: false),
                      child: Text(
                        'Resend SMS',
                        style: GoogleFonts.lexend(
                          color: _kPrimary,
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                    Container(width: 1, height: 16, color: _kSurface),
                    TextButton(
                      onPressed: () => _resendOtp(whatsapp: true),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            Icons.chat_rounded,
                            color: const Color(0xFF25D366),
                            size: 16,
                          ),
                          const SizedBox(width: 5),
                          Text(
                            'WhatsApp',
                            style: GoogleFonts.lexend(
                              color: const Color(0xFF25D366),
                              fontSize: 13,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
        ),
        const SizedBox(height: 4),
        Center(
          child: TextButton(
            onPressed: _goBackToPhone,
            child: Text(
              '\u2190 Change number',
              style: GoogleFonts.lexend(
                color: const Color(0xFF64748B),
                fontSize: 12,
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildGradientButton(String label, VoidCallback? onPressed) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final enabled = onPressed != null;
    final surfaceColor = isDark ? _kSurface : const Color(0xFFE2E8F0);

    return GestureDetector(
      onTap: onPressed,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        width: double.infinity,
        height: 52,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(14),
          gradient: LinearGradient(
            colors: enabled
                ? [_kPrimary, const Color(0xFF4F46E5)]
                : [_kSurface, _kSurface],
          ),
          boxShadow: enabled
              ? [
                  BoxShadow(
                    color: _kPrimary.withValues(alpha: 0.35),
                    blurRadius: 16,
                    offset: const Offset(0, 6),
                  ),
                ]
              : [],
        ),
        child: Center(
          child: _isLoading
              ? const SizedBox(
                  width: 22,
                  height: 22,
                  child: CircularProgressIndicator(
                    strokeWidth: 2.5,
                    color: Colors.white,
                  ),
                )
              : Text(
                  label,
                  style: GoogleFonts.lexend(
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                    color: Colors.white,
                  ),
                ),
        ),
      ),
    );
  }
}
