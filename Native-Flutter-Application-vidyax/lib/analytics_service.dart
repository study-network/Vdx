import 'dart:async';
import 'dart:convert';
import 'dart:io' show Platform;
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:device_info_plus/device_info_plus.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'api_service.dart';
import 'version_service.dart' show kAppVersion;

/// Lightweight analytics service for VidyaX
/// Tracks: screen views, events, device registration, crash reports
class AnalyticsService {
  static String _deviceId = '';
  static String _deviceName = '';
  static String _deviceModel = '';
  static String _osVersion = '';
  static String _sessionId = '';
  static bool _initialized = false;

  // Event buffer — batch-sends every 30s to reduce API calls
  static final List<Map<String, dynamic>> _eventBuffer = [];
  static Timer? _flushTimer;

  /// Initialize once at app startup
  static Future<void> init() async {
    if (_initialized) return;
    _initialized = true;
    _sessionId = DateTime.now().millisecondsSinceEpoch.toString();

    if (!kIsWeb) {
      try {
        final info = DeviceInfoPlugin();
        if (Platform.isAndroid) {
          final a = await info.androidInfo;
          _deviceId = a.id;
          _deviceName = '${a.manufacturer} ${a.model}';
          _deviceModel = a.model;
          _osVersion = 'Android ${a.version.release}';
        } else if (Platform.isIOS) {
          final i = await info.iosInfo;
          _deviceId = i.identifierForVendor ?? '';
          _deviceName = i.name;
          _deviceModel = i.model;
          _osVersion = '${i.systemName} ${i.systemVersion}';
        }
      } catch (e) {
        debugPrint('[Analytics] Device info error: $e');
      }
    }

    // Start periodic flush
    _flushTimer = Timer.periodic(const Duration(seconds: 30), (_) => flush());
  }

  /// Register device on login — tracks real installs
  static Future<void> registerDevice() async {
    if (_deviceId.isEmpty) return;
    final userId = FirebaseAuth.instance.currentUser?.uid;
    if (userId == null) return;

    try {
      await http.post(
        Uri.parse('${ApiService.baseUrl}/analytics-events'),
        headers: {
          'Content-Type': 'application/json',
          if (ApiService.apiKey.isNotEmpty) 'x-api-key': ApiService.apiKey,
        },
        body: json.encode({
          'type': 'register_device',
          'device': {
            'user_id': userId,
            'device_id': _deviceId,
            'device_name': _deviceName,
            'device_model': _deviceModel,
            'os_version': _osVersion,
            'platform': !kIsWeb && Platform.isIOS ? 'ios' : 'android',
            'app_version': kAppVersion,
          },
        }),
      ).timeout(const Duration(seconds: 5));
    } catch (e) {
      debugPrint('[Analytics] Device register error: $e');
    }
  }

  /// Track a screen view
  static void trackScreen(String screenName, {Map<String, dynamic>? meta}) {
    _addEvent('screen_view', screenName: screenName, metadata: meta);
  }

  /// Track a custom event (button tap, action, etc.)
  static void trackEvent(String action, {String? screen, Map<String, dynamic>? meta}) {
    _addEvent('event', screenName: screen, action: action, metadata: meta);
  }

  /// Report a crash/error
  static Future<void> reportCrash({
    required String errorMessage,
    String stackTrace = '',
    String screenName = '',
    bool isFatal = false,
    Map<String, dynamic>? meta,
  }) async {
    final userId = FirebaseAuth.instance.currentUser?.uid;
    try {
      await http.post(
        Uri.parse('${ApiService.baseUrl}/analytics-events'),
        headers: {
          'Content-Type': 'application/json',
          if (ApiService.apiKey.isNotEmpty) 'x-api-key': ApiService.apiKey,
        },
        body: json.encode({
          'type': 'crash_report',
          'crash': {
            'user_id': userId ?? '',
            'device_id': _deviceId,
            'device_name': _deviceName,
            'device_model': _deviceModel,
            'os_version': _osVersion,
            'app_version': kAppVersion,
            'error_message': errorMessage,
            'stack_trace': stackTrace,
            'screen_name': screenName,
            'is_fatal': isFatal,
            'metadata': meta ?? {},
          },
        }),
      ).timeout(const Duration(seconds: 5));
    } catch (e) {
      debugPrint('[Analytics] Crash report error: $e');
    }
  }

  static void _addEvent(String type, {String? screenName, String? action, Map<String, dynamic>? metadata}) {
    final userId = FirebaseAuth.instance.currentUser?.uid;
    _eventBuffer.add({
      'user_id': userId ?? '',
      'device_id': _deviceId,
      'event_type': type,
      'screen_name': screenName ?? '',
      'action': action ?? '',
      'metadata': metadata ?? {},
      'app_version': kAppVersion,
      'session_id': _sessionId,
      'created_at': DateTime.now().toUtc().toIso8601String(),
    });

    // Auto-flush if buffer is large
    if (_eventBuffer.length >= 20) flush();
  }

  /// Flush buffered events to server
  static Future<void> flush() async {
    if (_eventBuffer.isEmpty) return;
    final batch = List<Map<String, dynamic>>.from(_eventBuffer);
    _eventBuffer.clear();

    try {
      await http.post(
        Uri.parse('${ApiService.baseUrl}/analytics-events'),
        headers: {
          'Content-Type': 'application/json',
          if (ApiService.apiKey.isNotEmpty) 'x-api-key': ApiService.apiKey,
        },
        body: json.encode({'type': 'batch_events', 'events': batch}),
      ).timeout(const Duration(seconds: 8));
    } catch (e) {
      // Put events back if failed
      _eventBuffer.insertAll(0, batch);
      debugPrint('[Analytics] Flush error: $e');
    }
  }

  /// Call on app dispose/background
  static void dispose() {
    _flushTimer?.cancel();
    flush();
  }
}
