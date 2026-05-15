import 'package:flutter/material.dart';

/// Stub implementation for non-web platforms.
/// This file is used when dart.library.html is NOT available (Android/iOS).
Widget buildPdfIframe(String url) {
  // Should never be called on mobile — the webview path is used instead.
  return const Center(
    child: Text('PDF iframe not supported on this platform'),
  );
}
