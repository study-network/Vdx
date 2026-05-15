import 'dart:convert';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/material.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:http/http.dart' as http;
import 'api_service.dart';

/// Top-level background message handler (must be top-level function)
@pragma('vm:entry-point')
Future<void> firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  // Firebase is already initialized by the time this runs
  debugPrint('[FCM] Background message: ${message.messageId}');
}

class FcmService {
  static final FirebaseMessaging _messaging = FirebaseMessaging.instance;
  static final FlutterLocalNotificationsPlugin _localNotifications =
      FlutterLocalNotificationsPlugin();

  static final GlobalKey<NavigatorState> navigatorKey =
      GlobalKey<NavigatorState>();

  /// Call this once in main() after Firebase.initializeApp
  static Future<void> init() async {
    try {
      // 1. Request permission
      final settings = await _messaging.requestPermission(
        alert: true,
        badge: true,
        sound: true,
        provisional: false,
      );
      debugPrint('[FCM] Permission: ${settings.authorizationStatus}');

      // 2. Initialize local notifications (for foreground display)
      const androidInit = AndroidInitializationSettings('@drawable/ic_notification');
      const initSettings = InitializationSettings(android: androidInit);
      await _localNotifications.initialize(
        initSettings,
        onDidReceiveNotificationResponse: _onNotificationTap,
      );

      // Create high-importance notification channel for Android
      const channel = AndroidNotificationChannel(
        'vidyax_high',
        'VidyaX Notifications',
        description: 'Important notifications from VidyaX',
        importance: Importance.high,
      );
      await _localNotifications
          .resolvePlatformSpecificImplementation<
              AndroidFlutterLocalNotificationsPlugin>()
          ?.createNotificationChannel(channel);

      // 3. Register background handler
      FirebaseMessaging.onBackgroundMessage(firebaseMessagingBackgroundHandler);

      // 4. Handle foreground messages
      FirebaseMessaging.onMessage.listen(_handleForegroundMessage);

      // 5. Handle notification tap (app was in background)
      FirebaseMessaging.onMessageOpenedApp.listen(_handleMessageOpenedApp);

      // 6. Check if app was opened from a terminated state via notification
      final initialMessage = await _messaging.getInitialMessage();
      if (initialMessage != null) {
        _handleMessageOpenedApp(initialMessage);
      }

      // 7. Get token and register
      await _registerToken();

      // 8. Subscribe to global topic
      await _messaging.subscribeToTopic('vidyax_global');
      debugPrint('[FCM] Subscribed to vidyax_global topic');

      // 9. Listen for token refresh
      _messaging.onTokenRefresh.listen((newToken) {
        _sendTokenToServer(newToken);
      });
    } catch (e) {
      debugPrint('[FCM] Init failed (non-fatal): $e');
    }
  }

  /// Subscribe to app-specific topic when user opens an app
  static Future<void> subscribeToApp(String appId) async {
    final safeTopic = 'app_${appId.replaceAll(RegExp(r'[^a-zA-Z0-9_-]'), '_')}';
    await _messaging.subscribeToTopic(safeTopic);
    debugPrint('[FCM] Subscribed to topic: $safeTopic');
  }

  static Future<void> _registerToken() async {
    try {
      final token = await _messaging.getToken();
      if (token != null) {
        debugPrint('[FCM] Token: ${token.substring(0, 20)}...');
        await _sendTokenToServer(token);
      }
    } catch (e) {
      debugPrint('[FCM] Token registration error: $e');
    }
  }

  static Future<void> _sendTokenToServer(String token) async {
    try {
      final user = FirebaseAuth.instance.currentUser;
      final userId = user?.uid ?? 'anonymous';

      await http.post(
        Uri.parse('${ApiService.baseUrl}/fcm-token'),
        headers: {'Content-Type': 'application/json'},
        body: json.encode({
          'token': token,
          'userId': userId,
          'platform': 'android',
        }),
      );
    } catch (e) {
      debugPrint('[FCM] Failed to send token to server: $e');
    }
  }

  static void _handleForegroundMessage(RemoteMessage message) {
    debugPrint('[FCM] Foreground: ${message.notification?.title}');
    final notification = message.notification;
    if (notification == null) return;

    _localNotifications.show(
      notification.hashCode,
      notification.title ?? 'VidyaX',
      notification.body ?? '',
      const NotificationDetails(
        android: AndroidNotificationDetails(
          'vidyax_high',
          'VidyaX Notifications',
          channelDescription: 'Important notifications from VidyaX',
          importance: Importance.high,
          priority: Priority.high,
          icon: '@drawable/ic_notification',
        ),
      ),
      payload: json.encode(message.data),
    );
  }

  static void _handleMessageOpenedApp(RemoteMessage message) {
    debugPrint('[FCM] Opened app from notification: ${message.notification?.title}');
    // Navigation can be handled here if needed
  }

  static void _onNotificationTap(NotificationResponse response) {
    debugPrint('[FCM] Local notification tapped: ${response.payload}');
    // Navigation can be handled here if needed
  }
}
