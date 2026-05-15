// ignore_for_file: avoid_web_libraries_in_flutter
import 'dart:html' as html;
import 'dart:ui_web' as ui_web;
import 'package:flutter/material.dart';

/// Web implementation — renders PDF via Google Docs Viewer in an iframe.
Widget buildPdfIframe(String url) {
  final viewId = 'pdf-iframe-${url.hashCode}';
  final googleDocsUrl = 'https://docs.google.com/gview?embedded=true&url=${Uri.encodeComponent(url)}';

  // Register the iframe view factory
  // ignore: undefined_prefixed_name
  ui_web.platformViewRegistry.registerViewFactory(viewId, (int id) {
    final iframe = html.IFrameElement()
      ..src = googleDocsUrl
      ..style.border = 'none'
      ..style.width = '100%'
      ..style.height = '100%'
      ..allowFullscreen = true;
    return iframe;
  });

  return HtmlElementView(viewType: viewId);
}
