import 'dart:convert';
import 'dart:async';
import 'dart:math' as dart_math;
import 'dart:io' show Platform;
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:firebase_auth/firebase_auth.dart';
import 'package:device_info_plus/device_info_plus.dart';
import 'version_service.dart';

class CacheItem<T> {
  final T data;
  final DateTime timestamp;

  CacheItem({required this.data, required this.timestamp});

  bool get isValid {
    // 5-minute TTL
    return DateTime.now().difference(timestamp).inMinutes < 5;
  }
}

class ApiService {
  // ── Configuration ──
  static const String _prodUrl = 'https://vidya-x-application.vercel.app/api';

  static String get baseUrl {
    // Always use production URL for all platforms
    return _prodUrl;
  }

  // API key for server authentication — must match API_SECRET_KEY env var on server
  // Set via --dart-define=API_KEY=your_key during build
  static const String _apiKey = String.fromEnvironment(
    'API_KEY',
    defaultValue: '', // Empty in dev (server skips check), set for production builds
  );

  /// Public getter for other services (e.g. VideoService) to share the API key
  static String get apiKey => _apiKey;

  // ── Shared HTTP headers ──
  static final String _anonId = List.generate(16, (index) => '0123456789abcdef'[dart_math.Random().nextInt(16)]).join();

  static Map<String, String> get _headers => {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
    'X-Anon-Id': _anonId,
    if (_apiKey.isNotEmpty) 'x-api-key': _apiKey,
  };

  // ── In-memory cache ──
  static final Map<String, CacheItem<dynamic>> _cache = {};

  // ── Version Reporting (call once on app startup) ──
  static bool _versionReported = false;

  /// Reports the current app version to the backend for analytics.
  /// Called once per app session (idempotent — safe to call multiple times).
  static Future<void> reportVersion() async {
    if (_versionReported) return;
    _versionReported = true;

    try {
      final userId = FirebaseAuth.instance.currentUser?.uid;
      if (userId == null) return;

      String deviceModel = 'unknown';
      String osVersion = 'unknown';
      String platform = 'android';

      if (!kIsWeb) {
        final deviceInfo = DeviceInfoPlugin();
        if (Platform.isAndroid) {
          final info = await deviceInfo.androidInfo;
          deviceModel = '${info.manufacturer} ${info.model}';
          osVersion = 'Android ${info.version.release}';
          platform = 'android';
        } else if (Platform.isIOS) {
          final info = await deviceInfo.iosInfo;
          deviceModel = info.utsname.machine;
          osVersion = 'iOS ${info.systemVersion}';
          platform = 'ios';
        }
      }

      await http.post(
        Uri.parse('$baseUrl/version-analytics'),
        headers: _headers,
        body: jsonEncode({
          'userId': userId,
          'appVersion': kAppVersion,
          'buildNumber': '2',
          'deviceModel': deviceModel,
          'osVersion': osVersion,
          'platform': platform,
        }),
      ).timeout(const Duration(seconds: 10));
    } catch (e) {
      // Non-critical — silently fail
      debugPrint('[ApiService] Version report failed: \$e');
    }
  }

  // ── Retry logic with exponential backoff ──
  static Future<http.Response> retryGet(Uri uri, {int maxAttempts = 3, int timeoutSeconds = 15}) async {
    http.Response? lastResponse;
    for (int attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        lastResponse = await http.get(uri, headers: _headers)
            .timeout(Duration(seconds: timeoutSeconds));
        
        // Handle 429 Too Many Requests with respect to Retry-After header
        if (lastResponse.statusCode == 429) {
          final retryAfterStr = lastResponse.headers['retry-after'];
          int waitSeconds = 5; // Default fallback
          if (retryAfterStr != null) {
             final parsed = int.tryParse(retryAfterStr);
             if (parsed != null) waitSeconds = parsed;
          }
          debugPrint('[ApiService] 429 Rate Limit hit. Waiting $waitSeconds seconds before retry...');
          await Future.delayed(Duration(seconds: waitSeconds));
          continue;
        }

        // Return success or non-retryable errors
        if (lastResponse.statusCode == 200 || lastResponse.statusCode < 500) {
          return lastResponse;
        }
      } on TimeoutException {
        if (attempt == maxAttempts) {
          throw Exception('Request timed out. Please check your connection.');
        }
      } catch (e) {
        if (attempt == maxAttempts) rethrow;
      }
      // Exponential backoff: 1s, 2s, 4s
      if (attempt < maxAttempts) {
        await Future.delayed(Duration(seconds: 1 << (attempt - 1)));
      }
    }
    throw Exception('Server error after $maxAttempts attempts');
  }

  static Future<List<dynamic>> _fetchData(String endpoint, {bool forceRefresh = false}) async {
    final cacheKey = endpoint;
    
    // Check cache first
    if (!forceRefresh && _cache.containsKey(cacheKey)) {
      final cachedItem = _cache[cacheKey]!;
      if (cachedItem.isValid) {
        return cachedItem.data;
      }
    }

    // Cache miss or expired, fetch from network with retry
    try {
      final response = await retryGet(Uri.parse('$baseUrl/$endpoint'));

      if (response.statusCode == 200) {
        final Map<String, dynamic> jsonResponse = json.decode(response.body);
        if (jsonResponse['success'] == true) {
          final data = jsonResponse['data'] as List<dynamic>;
          
          // Save to cache
          _cache[cacheKey] = CacheItem(
            data: data,
            timestamp: DateTime.now(),
          );
          
          return data;
        } else {
          throw Exception(jsonResponse['error'] ?? 'Failed to load data');
        }
      } else if (response.statusCode == 401) {
        throw Exception('Authentication failed. Please restart the app.');
      } else if (response.statusCode == 429) {
        throw Exception('Too many requests. Please wait a moment.');
      } else {
        throw Exception('Server returned ${response.statusCode}');
      }
    } catch (e) {
      // If network fails but we have stale cache, return stale cache as fallback
       if (_cache.containsKey(cacheKey)) {
          return _cache[cacheKey]!.data;
       }
      throw Exception('Failed to connect: ${e.toString().replaceAll('Exception: ', '')}');
    }
  }

  static Future<List<dynamic>> getApps() => _fetchData('apps');
  static Future<List<dynamic>> getBooks({bool forceRefresh = false}) => _fetchData('books', forceRefresh: forceRefresh);

  static Future<Map<String, dynamic>> createBook(Map<String, dynamic> data) async {
    final response = await http.post(
      Uri.parse('$baseUrl/books'),
      headers: _headers,
      body: json.encode(data),
    );
    if (response.statusCode == 201 || response.statusCode == 200) {
      final jsonResponse = json.decode(response.body);
      if (jsonResponse['success'] == true) {
        return jsonResponse['data'] ?? {};
      }
      throw Exception(jsonResponse['error'] ?? 'Failed to create book');
    }
    throw Exception('Server returned ${response.statusCode}');
  }

  /// Returns true if the given section is under maintenance
  static Future<bool> checkMaintenance(String section) async {
    try {
      final response = await http.get(Uri.parse('$baseUrl/maintenance?section=$section'), headers: _headers);
      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return data['maintenance'] == true;
      }
      return true; // If error, treat as maintenance to be safe
    } catch (_) {
      return true; // If network error, treat as maintenance
    }
  }
  static Future<List<dynamic>> getTests() => _fetchData('tests');
  static Future<List<dynamic>> getAchievers() => _fetchData('achievers');
  static Future<List<dynamic>> getPopularTests() => _fetchData('popular');
  static Future<List<dynamic>> getQuickButtons() => _fetchData('quick-buttons');

  static Future<Map<String, dynamic>> getAppDetails(String appId) async {
    final response = await http.get(Uri.parse('$baseUrl/apps/$appId'), headers: _headers);
    if (response.statusCode == 200) {
      final jsonResponse = json.decode(response.body);
      if (jsonResponse['success'] == true) {
        return jsonResponse['data'];
      } else {
        throw Exception(jsonResponse['error']);
      }
    } else {
      throw Exception('Server returned ${response.statusCode}');
    }
  }

  // Fetch batches for a specific app
  // Server handles decryption + field mapping, so we just pass through
  static int lastTotalItems = 0;

  static Future<List<dynamic>> getBatches(String appId, {int page = 1, String? search}) async {
    final searchParam = (search != null && search.isNotEmpty) ? '&search=${Uri.encodeQueryComponent(search)}' : '';
    final response = await retryGet(
      Uri.parse('$baseUrl/batches?appId=$appId&page=$page$searchParam'),
      timeoutSeconds: 45, // Wait up to 45 seconds for PW API
      maxAttempts: 2,     // 2 attempts * 45s = 90s max wait time
    );
    
    if (response.statusCode == 200) {
      final jsonResponse = jsonDecode(response.body);
      if (jsonResponse['success'] == true) {
        if (jsonResponse.containsKey('totalItems') && jsonResponse['totalItems'] != null) {
          lastTotalItems = jsonResponse['totalItems'];
        }
        final data = jsonResponse['data'] as List<dynamic>;
        // Filter out mock/test batches
        return data.where((batch) {
          if (batch is Map) {
            final id = (batch['id'] ?? '').toString();
            return id != 'deltapro-mock-001';
          }
          return true;
        }).toList();
      } else {
        throw Exception(jsonResponse['error']);
      }
    } else {
      throw Exception('Server returned ${response.statusCode}');
    }
  }

  // Fetch notifications for a specific app (no cache — always fresh)
  static Future<List<dynamic>> getNotifications(String appId) async {
    final response = await http.get(Uri.parse('$baseUrl/notifications?appId=$appId'), headers: _headers);
    if (response.statusCode == 200) {
      final jsonResponse = json.decode(response.body);
      if (jsonResponse['success'] == true) {
        return jsonResponse['data'] as List<dynamic>;
      } else {
        throw Exception(jsonResponse['error']);
      }
    } else {
      throw Exception('Server returned ${response.statusCode}');
    }
  }

  // Fetch VidyaX global notifications (platform-wide)
  static Future<List<dynamic>> getVidyaXNotifications() async {
    final response = await http.get(Uri.parse('$baseUrl/notifications?appId=vidyax'), headers: _headers);
    if (response.statusCode == 200) {
      final jsonResponse = json.decode(response.body);
      if (jsonResponse['success'] == true) {
        return jsonResponse['data'] as List<dynamic>;
      } else {
        throw Exception(jsonResponse['error']);
      }
    } else {
      throw Exception('Server returned ${response.statusCode}');
    }
  }

  // Fetch subjects with chapters and content for a batch
  // Tries external proxy first, falls back to internal API
  static Future<List<dynamic>> getBatchSubjects(String batchId, {String? appId}) async {
    // Try proxy route first if appId is provided
    if (appId != null) {
      try {
        // Try 'subjects' route — may return a List directly or batch detail object
        final proxyData = await proxyFetch(appId, 'subjects', {'batch_id': batchId});
        if (proxyData is List && proxyData.isNotEmpty) {
          return _normalizeSubjects(proxyData);
        }
        // proxyData might be a batch detail object like {name, subjects: [...]}
        if (proxyData is Map) {
          final subjects = proxyData['subjects'] ?? proxyData['subject'] ?? [];
          if (subjects is List && subjects.isNotEmpty) {
            return _normalizeSubjects(subjects);
          }
        }
      } catch (_) {}

      // Fallback: try 'batchDetail' route
      try {
        final detailData = await proxyFetch(appId, 'batchDetail', {'batch_id': batchId});
        if (detailData is Map) {
          final subjects = detailData['subjects'] ?? detailData['subject'] ?? [];
          if (subjects is List && subjects.isNotEmpty) {
            return _normalizeSubjects(subjects);
          }
        }
        if (detailData is List) return _normalizeSubjects(detailData);
      } catch (_) {}
    }

    // Internal API fallback
    final response = await http.get(Uri.parse('$baseUrl/subjects?batchId=$batchId'), headers: _headers);
    if (response.statusCode == 200) {
      final jsonResponse = json.decode(response.body);
      if (jsonResponse['success'] == true) {
        return jsonResponse['data'] as List<dynamic>;
      } else {
        throw Exception(jsonResponse['error']);
      }
    } else {
      throw Exception('Server returned ${response.statusCode}');
    }
  }

  /// Normalize external subject fields to our standard format
  static List<dynamic> _normalizeSubjects(List<dynamic> subjects) {
    return subjects.map((s) {
      if (s is Map) {
        return {
          'id': s['_id'] ?? s['subjectId'] ?? s['id'] ?? '',
          'title': s['subject'] ?? s['title'] ?? s['name'] ?? 'Untitled',
          'icon': s['icon'] ?? s['image'] ?? '',
          'slug': s['slug'] ?? '',
          'lectureCount': s['lectureCount'] ?? s['lecture_count'] ?? 0,
          'chapters': s['chapters'] ?? [],
          ...Map<String, dynamic>.from(s as Map),
        };
      }
      return s;
    }).toList();
  }

  /// Generic proxy fetch — calls /api/proxy with routeKey and params.
  /// The backend resolves the URL template from the app's apiConfig.routes
  /// and replaces {batch_id}, {subject_id}, etc. with actual values.
  static Future<dynamic> proxyFetch(String appId, String routeKey, Map<String, String> params) async {
    final queryParams = {
      'appId': appId,
      'routeKey': routeKey,
      ...params,
    };
    final uri = Uri.parse('$baseUrl/proxy').replace(queryParameters: queryParams);
    
    // Use retry logic to handle 429s and timeouts from external APIs
    final response = await retryGet(uri, maxAttempts: 3, timeoutSeconds: 30);

    if (response.statusCode == 200) {
      final jsonResponse = json.decode(response.body);
      if (jsonResponse['success'] == true) {
        return jsonResponse['data'];
      } else {
        throw Exception(jsonResponse['error'] ?? 'Proxy fetch failed');
      }
    } else if (response.statusCode == 404) {
      // Route not configured — this is expected, not an error
      throw Exception('Route not configured');
    } else {
      throw Exception('Proxy returned ${response.statusCode}');
    }
  }

  // Enroll user in a batch
  static Future<Map<String, dynamic>> enrollBatch(String userId, String batchId, String appId, {String? batchTitle, String? batchImage}) async {
    final response = await http.post(
      Uri.parse('$baseUrl/enrollments'),
      headers: _headers,
      body: json.encode({
        'userId': userId,
        'batchId': batchId,
        'appId': appId,
        if (batchTitle != null) 'batchTitle': batchTitle,
        if (batchImage != null) 'batchImage': batchImage,
      }),
    );
    final jsonResponse = json.decode(response.body);
    if (jsonResponse['success'] == true) {
      return jsonResponse['data'] ?? {};
    } else {
      throw Exception(jsonResponse['error'] ?? 'Enrollment failed');
    }
  }

  // Get user's enrolled batches
  static Future<List<dynamic>> getMyBatches(String userId, String appId) async {
    final response = await http.get(Uri.parse('$baseUrl/enrollments?userId=$userId&appId=$appId'), headers: _headers);
    if (response.statusCode == 200) {
      final jsonResponse = json.decode(response.body);
      if (jsonResponse['success'] == true) {
        return jsonResponse['data'] as List<dynamic>;
      }
    }
    return [];
  }

  // Check if user is enrolled in a specific batch
  static Future<bool> isEnrolled(String userId, String batchId) async {
    try {
      final response = await http.get(Uri.parse('$baseUrl/enrollments?userId=$userId'), headers: _headers);
      if (response.statusCode == 200) {
        final jsonResponse = json.decode(response.body);
        if (jsonResponse['success'] == true) {
          final enrollments = jsonResponse['data'] as List<dynamic>;

          // Also compute the padded UUID form for external batch IDs
          final uuidRegex = RegExp(r'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$', caseSensitive: false);
          String? paddedId;
          if (!uuidRegex.hasMatch(batchId)) {
            final hex32 = batchId.replaceAll(RegExp(r'[^0-9a-f]', caseSensitive: false), '').padRight(32, '0');
            paddedId = '${hex32.substring(0,8)}-${hex32.substring(8,12)}-${hex32.substring(12,16)}-${hex32.substring(16,20)}-${hex32.substring(20,32)}';
          }

          return enrollments.any((e) {
            final enrolledBatchId = e['batchId']?.toString() ?? '';
            return enrolledBatchId == batchId || (paddedId != null && enrolledBatchId == paddedId);
          });
        }
      }
    } catch (_) {}
    return false;
  }

  // Utility to clear cache if needed (e.g., manual pull-to-refresh)
  static void clearCache() {
    _cache.clear();
  }

  // ── Books 2.0 API Methods ──

  /// Get personalized book recommendations
  static Future<Map<String, dynamic>> getBookRecommendations(String userId) async {
    try {
      final response = await retryGet(
        Uri.parse('$baseUrl/book-recommend?userId=$userId'),
      );
      if (response.statusCode == 200) {
        final jsonResponse = json.decode(response.body);
        if (jsonResponse['success'] == true) {
          return jsonResponse['data'] ?? {};
        }
      }
    } catch (e) {
      debugPrint('[ApiService] Error fetching recommendations: $e');
    }
    return {};
  }

  /// Get single book detail
  static Future<Map<String, dynamic>?> getBookDetail(String bookId) async {
    try {
      final response = await retryGet(
        Uri.parse('$baseUrl/books?bookId=$bookId'),
      );
      if (response.statusCode == 200) {
        final jsonResponse = json.decode(response.body);
        if (jsonResponse['success'] == true) {
          return jsonResponse['data'] as Map<String, dynamic>;
        }
      }
    } catch (e) {
      debugPrint('[ApiService] Error fetching book detail: $e');
    }
    return null;
  }

  /// Get reviews for a book
  static Future<List<dynamic>> getBookReviews(String bookId) async {
    try {
      final response = await retryGet(
        Uri.parse('$baseUrl/book-reviews?bookId=$bookId'),
      );
      if (response.statusCode == 200) {
        final jsonResponse = json.decode(response.body);
        if (jsonResponse['success'] == true) {
          return jsonResponse['data'] as List<dynamic>;
        }
      }
    } catch (e) {
      debugPrint('[ApiService] Error fetching reviews: $e');
    }
    return [];
  }

  /// Submit a book review
  static Future<bool> submitBookReview({
    required String bookId,
    required String userId,
    required int rating,
    required String review,
    required String userName,
  }) async {
    try {
      final response = await http.post(
        Uri.parse('$baseUrl/book-reviews'),
        headers: _headers,
        body: json.encode({
          'bookId': bookId,
          'userId': userId,
          'rating': rating,
          'review': review,
          'userName': userName,
        }),
      );
      final jsonResponse = json.decode(response.body);
      return jsonResponse['success'] == true;
    } catch (e) {
      debugPrint('[ApiService] Error submitting review: $e');
      return false;
    }
  }

  /// Get like status for a book
  static Future<Map<String, dynamic>> getBookLikeStatus(String bookId, String userId) async {
    try {
      final response = await retryGet(
        Uri.parse('$baseUrl/book-likes?bookId=$bookId&userId=$userId'),
      );
      if (response.statusCode == 200) {
        final jsonResponse = json.decode(response.body);
        if (jsonResponse['success'] == true) {
          return jsonResponse['data'] as Map<String, dynamic>;
        }
      }
    } catch (e) {
      debugPrint('[ApiService] Error fetching like status: $e');
    }
    return {'likeCount': 0, 'dislikeCount': 0, 'userLikeType': null};
  }

  /// Toggle like/dislike on a book
  static Future<Map<String, dynamic>> toggleBookLike({
    required String bookId,
    required String userId,
    required String type,
  }) async {
    try {
      final response = await http.post(
        Uri.parse('$baseUrl/book-likes'),
        headers: _headers,
        body: json.encode({
          'bookId': bookId,
          'userId': userId,
          'type': type,
        }),
      );
      final jsonResponse = json.decode(response.body);
      if (jsonResponse['success'] == true) {
        return jsonResponse['data'] as Map<String, dynamic>;
      }
    } catch (e) {
      debugPrint('[ApiService] Error toggling like: $e');
    }
    return {};
  }

  /// Download a book (EXP-gated)
  static Future<Map<String, dynamic>> downloadBook({
    required String bookId,
    required String userId,
  }) async {
    try {
      final response = await http.post(
        Uri.parse('$baseUrl/book-download'),
        headers: _headers,
        body: json.encode({
          'bookId': bookId,
          'userId': userId,
        }),
      );
      final jsonResponse = json.decode(response.body);
      return jsonResponse;
    } catch (e) {
      debugPrint('[ApiService] Error downloading book: $e');
      return {'success': false, 'error': 'Network error'};
    }
  }

  /// Check download status for a book
  static Future<Map<String, dynamic>> checkBookDownload({
    required String bookId,
    required String userId,
  }) async {
    try {
      final response = await retryGet(
        Uri.parse('$baseUrl/book-download?bookId=$bookId&userId=$userId'),
      );
      if (response.statusCode == 200) {
        final jsonResponse = json.decode(response.body);
        if (jsonResponse['success'] == true) {
          return jsonResponse['data'] as Map<String, dynamic>;
        }
      }
    } catch (e) {
      debugPrint('[ApiService] Error checking download: $e');
    }
    return {'alreadyDownloaded': false, 'totalExp': 0};
  }

  // ═══════════════════════════════════════════════════
  // Book Bookmarks
  // ═══════════════════════════════════════════════════

  /// Get all bookmarked books for a user
  static Future<List<dynamic>> getBookmarks(String userId) async {
    try {
      final response = await retryGet(
        Uri.parse('$baseUrl/book-bookmarks?userId=$userId'),
      );
      if (response.statusCode == 200) {
        final jsonResponse = json.decode(response.body);
        if (jsonResponse['success'] == true) {
          return jsonResponse['data'] as List<dynamic>;
        }
      }
    } catch (e) {
      debugPrint('[ApiService] Error fetching bookmarks: $e');
    }
    return [];
  }

  /// Check if a specific book is bookmarked
  static Future<bool> checkBookmark({
    required String bookId,
    required String userId,
  }) async {
    try {
      final response = await retryGet(
        Uri.parse('$baseUrl/book-bookmarks?bookId=$bookId&userId=$userId'),
      );
      if (response.statusCode == 200) {
        final jsonResponse = json.decode(response.body);
        if (jsonResponse['success'] == true) {
          return jsonResponse['data']['isBookmarked'] == true;
        }
      }
    } catch (e) {
      debugPrint('[ApiService] Error checking bookmark: $e');
    }
    return false;
  }

  /// Toggle bookmark on/off
  static Future<bool> toggleBookmark({
    required String bookId,
    required String userId,
  }) async {
    try {
      final response = await http.post(
        Uri.parse('$baseUrl/book-bookmarks'),
        headers: _headers,
        body: json.encode({
          'bookId': bookId,
          'userId': userId,
        }),
      );
      final jsonResponse = json.decode(response.body);
      if (jsonResponse['success'] == true) {
        return jsonResponse['data']['isBookmarked'] == true;
      }
    } catch (e) {
      debugPrint('[ApiService] Error toggling bookmark: $e');
    }
    return false;
  }

  // ═══════════════════════════════════════════════════
  // User Profile
  // ═══════════════════════════════════════════════════

  /// Update user profile through our API to avoid hitting Supabase direct rate limits
  static Future<Map<String, dynamic>> updateProfile({
    required String userId,
    required String email,
    required String name,
    String? photoUrl,
    required String fieldOfStudy,
    required String userClass,
    required String referral,
  }) async {
    try {
      final response = await http.put(
        Uri.parse('$baseUrl/profile'),
        headers: _headers,
        body: json.encode({
          'id': userId,
          'email': email,
          'name': name,
          'profilePicture': photoUrl,
          'fieldOfStudy': fieldOfStudy,
          'class': userClass,
          'referral': referral,
          'profileCompleted': true,
        }),
      );
      final jsonResponse = json.decode(response.body);
      if (response.statusCode == 200 || response.statusCode == 201) {
        if (jsonResponse['success'] == true) {
          return {'success': true};
        }
      }
      return {'success': false, 'error': jsonResponse['error'] ?? 'Server error'};
    } catch (e) {
      debugPrint('[ApiService] Error updating profile: $e');
      return {'success': false, 'error': 'Network error'};
    }
  }

  // ═══════════════════════════════════════════════════
  // Top Contributors
  // ═══════════════════════════════════════════════════

  static Future<Map<String, dynamic>> getContributors({String? userId}) async {
    try {
      final url = userId != null ? '$baseUrl/contributors?userId=$userId' : '$baseUrl/contributors';
      final response = await retryGet(Uri.parse(url));
      if (response.statusCode == 200) {
        final jsonResponse = json.decode(response.body);
        if (jsonResponse['success'] == true) {
          return {
            'data': jsonResponse['data'] as List<dynamic>,
            'userRank': jsonResponse['userRank']
          };
        }
      }
    } catch (e) {
      debugPrint('[ApiService] Error fetching contributors: $e');
    }
    return {'data': [], 'userRank': null};
  }
  // ═══════════════════════════════════════════════════
  // Dynamic Categories
  // ═══════════════════════════════════════════════════

  /// Fetch all active categories from the server.
  /// Returns a list of category names, with caching.
  static Future<List<String>> getCategories() async {
    const cacheKey = 'categories';
    if (_cache.containsKey(cacheKey)) {
      final cachedItem = _cache[cacheKey]!;
      if (cachedItem.isValid) {
        return List<String>.from(cachedItem.data);
      }
    }

    try {
      final response = await retryGet(Uri.parse('$baseUrl/categories'));
      if (response.statusCode == 200) {
        final jsonResponse = json.decode(response.body);
        if (jsonResponse['success'] == true) {
          final data = jsonResponse['data'] as List<dynamic>;
          final names = data
              .where((c) => c['isActive'] == true)
              .map<String>((c) => c['name']?.toString() ?? '')
              .where((n) => n.isNotEmpty)
              .toList();
          
          _cache[cacheKey] = CacheItem(data: names, timestamp: DateTime.now());
          return names;
        }
      }
    } catch (e) {
      debugPrint('[ApiService] Error fetching categories: $e');
      // Return stale cache if available
      if (_cache.containsKey(cacheKey)) {
        return List<String>.from(_cache[cacheKey]!.data);
      }
    }
    // Hardcoded fallback if API fails and no cache
    return ['JEE', 'NEET', 'CUET', 'Boards', 'Foundation', 'Class 11-12', 'Class 9-10', 'Other'];
  }

  /// Fetch books contributed/uploaded by the current user.
  static Future<List<dynamic>> getUserContributions(String userId) async {
    final cacheKey = 'user_contributions_$userId';
    if (_cache.containsKey(cacheKey)) {
      final cachedItem = _cache[cacheKey]!;
      if (cachedItem.isValid) {
        return List<dynamic>.from(cachedItem.data);
      }
    }

    try {
      final response = await retryGet(
        Uri.parse('$baseUrl/user-books?userId=${Uri.encodeComponent(userId)}'),
      );
      if (response.statusCode == 200) {
        final jsonResponse = json.decode(response.body);
        if (jsonResponse['success'] == true) {
          final books = jsonResponse['data'] as List<dynamic>;
          _cache[cacheKey] = CacheItem(data: books, timestamp: DateTime.now());
          return books;
        }
      }
    } catch (e) {
      debugPrint('[ApiService] Error fetching user contributions: $e');
      if (_cache.containsKey(cacheKey)) {
        return List<dynamic>.from(_cache[cacheKey]!.data);
      }
    }
    return [];
  }
}
