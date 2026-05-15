import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:firebase_auth/firebase_auth.dart';
import 'api_service.dart';

/// DRM key pair for ClearKey decryption
class DrmKeyPair {
  final String kid;
  final String key;

  DrmKeyPair({required this.kid, required this.key});
}

class WidevineConfig {
  final String licenseUrl;
  final String? licenseToken;

  WidevineConfig({required this.licenseUrl, this.licenseToken});
}


/// Resolved video data ready for playback
class ResolvedVideo {
  final String hlsUrl;
  final String dashUrl;
  final List<DrmKeyPair> drmKeys;
  final WidevineConfig? widevine;
  final String? mqttChatNode;

  ResolvedVideo({
    required this.hlsUrl,
    required this.dashUrl,
    required this.drmKeys,
    this.widevine,
    this.mqttChatNode,
  });

  bool get hasDrm => drmKeys.isNotEmpty || widevine != null;
}


/// Attachment (PDF note) for a lecture
class LectureAttachment {
  final String topic;
  final String url;

  LectureAttachment({required this.topic, required this.url});
}

class VideoService {
  // Auth headers for our own backend
  static Map<String, String> get _headers => {
    'Accept': 'application/json',
    if (ApiService.apiKey.isNotEmpty) 'x-api-key': ApiService.apiKey,
  };

  /// Resolve video URLs — calls our backend which handles upstream + DRM + fallbacks
  /// Our server handles: upstream API → DRM key extraction → pimaxer fallback (all server-side)
  static Future<ResolvedVideo> resolveVideo(String batchId, String childId, String subjectId, {String? appId}) async {
    debugPrint('[VideoService] Resolving video: batch=$batchId child=$childId');

    if (appId != null && appId.isNotEmpty) {
      try {
        final proxyData = await ApiService.proxyFetch(appId, 'videoDetails', {
          'batch_id': batchId,
          'content_id': childId,
          'subject_id': subjectId,
        });
        
        if (proxyData != null) {
           return _parseResponse({'data': proxyData}); 
        }
      } catch (e) {
        debugPrint('[VideoService] Proxy fallback error: $e');
        // fallthrough to default backend
      }
    }

    final uri = Uri.parse('${ApiService.baseUrl}/get-url-details').replace(queryParameters: {
      'batchId': batchId,
      'childId': childId,
      'subjectId': subjectId,
      // Pass firebaseUid so backend can use per-user PW tokens
      if (FirebaseAuth.instance.currentUser?.uid != null)
        'firebaseUid': FirebaseAuth.instance.currentUser!.uid,
    });


    debugPrint('[VideoService] API request: $uri');
    final res = await ApiService.retryGet(uri, maxAttempts: 3, timeoutSeconds: 30);
    debugPrint('[VideoService] API status: ${res.statusCode}');

    if (res.statusCode != 200) {
      throw Exception('Video API returned ${res.statusCode}');
    }

    final body = json.decode(res.body);
    if (body['success'] != true || body['data'] == null) {
      throw Exception(body['error']?.toString() ?? 'No video data returned');
    }

    return _parseResponse(body);
  }

  /// Parse API response into ResolvedVideo (with DRM keys)
  static ResolvedVideo _parseResponse(Map<String, dynamic> body) {
    final data = body['data'];
    
    // Handle mapped format
    String hlsUrl = (data['hls']?['url'] ?? '').toString();
    String dashUrl = (data['dash']?['url'] ?? '').toString();
    
    // Handle raw Next Toppers format
    if (hlsUrl.isEmpty && data['file_url'] != null) {
      hlsUrl = data['file_url'].toString();
    }

    if (hlsUrl.isEmpty && dashUrl.isEmpty) {
      throw Exception('No playable URL found');
    }

    // Extract DRM keys from dash.drmDetails.keys
    final List<DrmKeyPair> drmKeys = [];
    final drmDetails = data['dash']?['drmDetails'];
    final keysList = drmDetails?['keys'];
    if (keysList is List) {
      for (final k in keysList) {
        final kid = (k['kid'] ?? '').toString();
        final key = (k['key'] ?? '').toString();
        if (kid.isNotEmpty && key.isNotEmpty) {
          drmKeys.add(DrmKeyPair(kid: kid, key: key));
        }
      }
    }

    // Extract Widevine config
    WidevineConfig? widevine;
    final wv = drmDetails?['widevine'];
    if (wv is Map && wv['licenseUrl'] != null) {
      widevine = WidevineConfig(
        licenseUrl: wv['licenseUrl'].toString(),
        licenseToken: wv['licenseToken']?.toString(),
      );
    }

    
    // Extract MQTT public chat node if available
    String? mqttChatNode;
    final mqttCreds = data['mqtt_live_cred'];
    if (mqttCreds is Map) {
      mqttChatNode = mqttCreds['public_chat_node']?.toString();
    }

    debugPrint('[VideoService] HLS: ${hlsUrl.substring(0, hlsUrl.length.clamp(0, 80))}...');
    debugPrint('[VideoService] DASH: ${dashUrl.substring(0, dashUrl.length.clamp(0, 80))}...');
    debugPrint('[VideoService] DRM keys: ${drmKeys.length}');
    debugPrint('[VideoService] MQTT Chat Node: $mqttChatNode');

    return ResolvedVideo(
      hlsUrl: hlsUrl, 
      dashUrl: dashUrl, 
      drmKeys: drmKeys, 
      widevine: widevine,
      mqttChatNode: mqttChatNode
    );

  }

  /// Get lecture attachments (notes/PDFs) — uses our backend
  static Future<List<LectureAttachment>> getAttachments(String batchId, String subjectId, String contentId) async {
    try {
      final uri = Uri.parse('${ApiService.baseUrl}/attachments').replace(queryParameters: {
        'BatchId': batchId,
        'SubjectId': subjectId,
        'ContentId': contentId,
      });
      final res = await http.get(uri, headers: _headers).timeout(const Duration(seconds: 15));
      final body = json.decode(res.body);

      if (body['success'] == true && body['data'] is List) {
        return (body['data'] as List).map((item) => LectureAttachment(
          topic: (item['topic'] ?? 'Notes').toString(),
          url: (item['url'] ?? '').toString(),
        )).where((a) => a.url.isNotEmpty).toList();
      }
    } catch (e) {
      debugPrint('[VideoService] Attachments error: $e');
    }
    return [];
  }
}

