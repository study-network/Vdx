import 'dart:convert';
import 'dart:io';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart' show kIsWeb, debugPrint;
import 'package:path_provider/path_provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

class DownloadService {
  static const String _storageKey = 'downloaded_books_metadata';
  final Dio _dio = Dio(BaseOptions(
    connectTimeout: const Duration(seconds: 15),
    receiveTimeout: const Duration(seconds: 60),
  ));

  // Singleton pattern
  static final DownloadService _instance = DownloadService._internal();
  factory DownloadService() => _instance;
  DownloadService._internal();

  /// Downloads a book and saves it to private storage.
  /// [onProgress] returns a value between 0.0 and 1.0.
  Future<String?> downloadBook({
    required String bookId,
    required String url,
    required String title,
    required String author,
    required String coverUrl,
    Function(double)? onProgress,
  }) async {
    try {
      debugPrint('[DownloadService] Starting download for book: $bookId');
      debugPrint('[DownloadService] URL: $url');

      if (kIsWeb) {
        debugPrint('[DownloadService] Web detected: Mocking download by saving metadata and returning URL.');
        if (onProgress != null) onProgress(0.1); // Start progress
        await _saveMetadata(bookId, title, author, coverUrl, url);
        if (onProgress != null) onProgress(1.0); // Complete progress
        return url;
      }

      final directory = await getApplicationDocumentsDirectory();
      // Ensure the books directory exists
      final booksDir = Directory('${directory.path}/books');
      if (!await booksDir.exists()) {
        await booksDir.create(recursive: true);
      }

      final filePath = '${booksDir.path}/$bookId.pdf';
      debugPrint('[DownloadService] Local target path: $filePath');
      
      // Check if file already exists and is not empty
      final file = File(filePath);
      if (await file.exists()) {
        final length = await file.length();
        if (length > 0) {
          debugPrint('[DownloadService] File already exists and not empty, skipping download.');
          await _saveMetadata(bookId, title, author, coverUrl, filePath);
          return filePath;
        } else {
          debugPrint('[DownloadService] File exists but is empty, deleting and re-downloading.');
          await file.delete();
        }
      }

      final response = await _dio.download(
        url,
        filePath,
        onReceiveProgress: (received, total) {
          if (onProgress != null) {
            if (total != -1) {
              onProgress(received / total);
            } else {
              // Total unknown, just send 0.0 or intermediate state
              onProgress(0.0);
            }
          }
        },
      );

      if (response.statusCode == 200) {
        debugPrint('[DownloadService] Download successful: $filePath');
        await _saveMetadata(bookId, title, author, coverUrl, filePath);
        return filePath;
      }
      
      debugPrint('[DownloadService] Download failed with status: ${response.statusCode}');
      return null;
    } catch (e) {
      debugPrint('[DownloadService] Download error: $e');
      return null;
    }
  }

  /// Saves book metadata to SharedPreferences
  Future<void> _saveMetadata(String id, String title, String author, String coverUrl, String localPath) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final metadataStr = prefs.getString(_storageKey);
      List<dynamic> metadataList = metadataStr != null ? json.decode(metadataStr) : [];

      // Remove existing if any (to update)
      metadataList.removeWhere((item) => item['id'] == id);

      metadataList.add({
        'id': id,
        'title': title,
        'author': author,
        'coverUrl': coverUrl,
        'localPath': localPath,
        'downloadedAt': DateTime.now().toIso8601String(),
      });

      final success = await prefs.setString(_storageKey, json.encode(metadataList));
      debugPrint('[DownloadService] Metadata saved for $id: $success');
    } catch (e) {
      debugPrint('[DownloadService] Error saving metadata: $e');
    }
  }

  /// Returns the local path if the book is downloaded, otherwise null.
  Future<String?> getLocalPath(String bookId) async {
    try {
      if (kIsWeb) {
        final prefs = await SharedPreferences.getInstance();
        final metadataStr = prefs.getString(_storageKey);
        if (metadataStr != null) {
          final List<dynamic> list = json.decode(metadataStr);
          for (var item in list) {
            if (item['id'] == bookId) {
              return item['localPath']?.toString();
            }
          }
        }
        return null;
      }
      final directory = await getApplicationDocumentsDirectory();
      final filePath = '${directory.path}/books/$bookId.pdf';
      if (await File(filePath).exists()) {
        return filePath;
      }
    } catch (e) {
      debugPrint('[DownloadService] Error getting local path: $e');
    }
    return null;
  }

  /// Checks if a book is already downloaded
  Future<bool> isDownloaded(String bookId) async {
    final path = await getLocalPath(bookId);
    return path != null;
  }

  /// Returns a list of all downloaded books metadata
  Future<List<Map<String, dynamic>>> getDownloadedBooks() async {
    final prefs = await SharedPreferences.getInstance();
    final metadataStr = prefs.getString(_storageKey);
    if (metadataStr == null) return [];

    final List<dynamic> list = json.decode(metadataStr);
    List<Map<String, dynamic>> result = [];
    
    // Verify each file actually exists before returning (skip for Web URLs)
    for (var item in list) {
      final path = item['localPath']?.toString() ?? '';
      if (kIsWeb || path.startsWith('http')) {
        result.add(Map<String, dynamic>.from(item));
      } else {
        final file = File(path);
        if (await file.exists()) {
          result.add(Map<String, dynamic>.from(item));
        }
      }
    }
    
    // Cleanup metadata if files are missing
    if (result.length != list.length) {
      await prefs.setString(_storageKey, json.encode(result));
    }

    return result;
  }

  /// Deletes a downloaded book
  Future<bool> deleteBook(String bookId) async {
    try {
      final path = await getLocalPath(bookId);
      if (path != null) {
        final file = File(path);
        if (await file.exists()) {
          await file.delete();
        }
      }

      final prefs = await SharedPreferences.getInstance();
      final metadataStr = prefs.getString(_storageKey);
      if (metadataStr != null) {
        List<dynamic> list = json.decode(metadataStr);
        list.removeWhere((item) => item['id'] == bookId);
        await prefs.setString(_storageKey, json.encode(list));
      }
      return true;
    } catch (e) {
      print('Delete error: $e');
      return false;
    }
  }
}
