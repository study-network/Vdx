import 'dart:async';
import 'package:flutter/material.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_crashlytics/firebase_crashlytics.dart';
import 'package:firebase_analytics/firebase_analytics.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'firebase_options.dart';
import 'splash_screen.dart';
import 'auth_service.dart';
import 'fcm_service.dart';
import 'analytics_service.dart';
import 'theme_service.dart';

import 'package:flutter_dotenv/flutter_dotenv.dart';

void main() async {
  // Catch all errors in a zone and report to Crashlytics + our own backend
  runZonedGuarded<Future<void>>(() async {
    WidgetsFlutterBinding.ensureInitialized();
    await dotenv.load(fileName: ".env");
    await Firebase.initializeApp(
      options: DefaultFirebaseOptions.currentPlatform,
    );

      await ThemeService().init();

      // ── Crashlytics Setup ──
      FlutterError.onError = (details) {
        FirebaseCrashlytics.instance.recordFlutterFatalError(details);
        // Also send to our own analytics backend
        AnalyticsService.reportCrash(
          errorMessage: details.exceptionAsString(),
          stackTrace: details.stack?.toString() ?? '',
          isFatal: true,
        );
      };

      const supabaseUrl = String.fromEnvironment(
        'SUPABASE_URL',
        defaultValue: 'https://gbgisaspglnffnchhhvn.supabase.co',
      );
      const supabaseAnonKey = String.fromEnvironment('SUPABASE_ANON_KEY');

      await Supabase.initialize(url: supabaseUrl, anonKey: supabaseAnonKey);

      // Initialize Google Sign-In for 7.x.x
      await AuthService().init();

      // Initialize our custom analytics
      await AnalyticsService.init();

      // Initialize Firebase Cloud Messaging (non-blocking)
      try {
        FcmService.init();
      } catch (e) {
        debugPrint('[FCM] Init failed, app continues: $e');
        FirebaseCrashlytics.instance.recordError(
          e,
          StackTrace.current,
          reason: 'FCM init failed',
        );
      }

      runApp(const MyApp());
    },
    (error, stack) {
      // Catch all async/isolate errors
      FirebaseCrashlytics.instance.recordError(error, stack, fatal: true);
      AnalyticsService.reportCrash(
        errorMessage: error.toString(),
        stackTrace: stack.toString(),
        isFatal: true,
      );
    },
  );
}

class MyApp extends StatelessWidget {
  const MyApp({super.key});

  static final FirebaseAnalytics analytics = FirebaseAnalytics.instance;
  static final FirebaseAnalyticsObserver observer = FirebaseAnalyticsObserver(
    analytics: analytics,
  );

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<ThemeMode>(
      valueListenable: ThemeService().themeModeNotifier,
      builder: (context, mode, _) {
        return MaterialApp(
          title: 'VidyaX',
          debugShowCheckedModeBanner: false,
          navigatorObservers: [observer],
          theme: ThemeData(
            colorScheme: ColorScheme.fromSeed(
              seedColor: const Color(0xFF000AC3),
              surface: const Color(0xFFF8FAFC),
            ),
            useMaterial3: true,
            scaffoldBackgroundColor: const Color(0xFFF8FAFC),
            appBarTheme: const AppBarTheme(
              backgroundColor: Colors.white,
              surfaceTintColor: Colors.white,
            ),
          ),
          darkTheme: ThemeData(
            brightness: Brightness.dark,
            colorScheme: ColorScheme.fromSeed(
              seedColor: const Color(0xFF000AC3),
              brightness: Brightness.dark,
              surface: const Color(0xFF0F172A),
            ),
            useMaterial3: true,
            scaffoldBackgroundColor: const Color(0xFF0F172A),
            appBarTheme: const AppBarTheme(
              backgroundColor: Color(0xFF1E293B),
              surfaceTintColor: Color(0xFF1E293B),
            ),
          ),
          themeMode: mode,
          home: const SplashScreen(),
        );
      },
    );
  }
}
