import 'dart:convert';
import 'package:flutter/material.dart';
import 'api_service.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'native_player_screen.dart';
import 'video_service.dart';
import 'pdf_viewer_screen.dart';
import 'achievements_screen.dart';
import 'xp_notification.dart';

const Color _primaryColor = Color(0xFF6366F1);

class ContentViewerScreen extends StatefulWidget {
  final Map<String, dynamic> contentItem;
  final String chapterTitle;
  final String batchId;
  final String? subjectId;
  final String? appId;

  const ContentViewerScreen({
    super.key,
    required this.contentItem,
    required this.chapterTitle,
    required this.batchId,
    this.subjectId,
    this.appId,
  });

  @override
  State<ContentViewerScreen> createState() => _ContentViewerScreenState();
}

class _ContentViewerScreenState extends State<ContentViewerScreen> {
  // Attachments
  List<LectureAttachment> _attachments = [];
  bool _attachmentsLoading = true;

  // For notes/DPP PDF loading
  bool _pdfLoading = true;
  String? _pdfUrl;
  String? _pdfTitle;
  String? _pdfError;

  // Fullscreen state from the native player
  bool _isPlayerFullscreen = false;
  final _playerKey = GlobalKey();

  @override
  void initState() {
    super.initState();
    final type = widget.contentItem['type'] ?? 'lecture';
    if (type == 'lecture') {
      _fetchAttachments();
    } else {
      // For notes/DPP, fetch PDF URL from attachments API
      _fetchPdfUrl();
    }
    _markAsViewed();
  }

  /// Records view for streak/achievements only — NO XP awarded here.
  /// XP is earned via timer in the player (5 XP per 5 min watched).
  Future<void> _markAsViewed() async {
    final type = widget.contentItem['type'] ?? 'lecture';
    // Only record for lectures (not PDFs)
    if (type != 'lecture') return;

    final prefs = await SharedPreferences.getInstance();
    final key = 'progress_${widget.batchId}_${widget.contentItem['id'] ?? widget.contentItem['_id'] ?? ''}';
    await prefs.setBool(key, true);

    // Record streak only (no XP)
    final result = await StreakService.recordStudySession();
    if (!mounted) return;

    // Show achievement unlocks (if any)
    final newUnlocks = result['newUnlocks'] as List<String>? ?? [];
    for (final id in newUnlocks) {
      final a = achievementsList.where((a) => a.id == id).firstOrNull;
      if (a != null && mounted) {
        await Future.delayed(const Duration(milliseconds: 800));
        if (mounted) AchievementUnlockNotification.show(context, a.title, a.icon, a.color);
      }
    }
  }

  Future<void> _fetchAttachments() async {
    try {
      final childId = (widget.contentItem['_id'] ?? widget.contentItem['id'] ?? '').toString();
      final subjectId = widget.subjectId ?? '';
      if (childId.isNotEmpty && subjectId.isNotEmpty) {
        final attachments = await VideoService.getAttachments(widget.batchId, subjectId, childId);
        if (mounted) setState(() { _attachments = attachments; _attachmentsLoading = false; });
      } else {
        if (mounted) setState(() => _attachmentsLoading = false);
      }
    } catch (_) {
      if (mounted) setState(() => _attachmentsLoading = false);
    }
  }

  /// Fetch PDF URL from the attachments-url API for notes/DPP content
  Future<void> _fetchPdfUrl() async {
    try {
      final contentId = (widget.contentItem['_id'] ?? widget.contentItem['id'] ?? '').toString();
      final subjectId = widget.subjectId ?? '';
      final title = widget.contentItem['topic'] ?? widget.contentItem['title'] ?? 'Notes';

      if (contentId.isEmpty) {
        if (mounted) setState(() { _pdfError = 'Missing content ID'; _pdfLoading = false; });
        return;
      }

      debugPrint('[PDF] Fetching PDF for contentId=$contentId, subjectId=$subjectId, batchId=${widget.batchId}');
      
      // Try fetching from proxy first (for Next Toppers and supported apps)
      if (widget.appId != null && widget.appId!.isNotEmpty) {
        try {
          final proxyData = await ApiService.proxyFetch(widget.appId!, 'contentDetails', {
            'batch_id': widget.batchId,
            'content_id': contentId,
            'subject_id': subjectId,
          });
          
          if (proxyData != null) {
            String? url = proxyData['file_url']?.toString() ?? proxyData['url']?.toString();
            if (url == null && proxyData['download_urls'] != null) {
              try {
                final urls = proxyData['download_urls'] is String ? json.decode(proxyData['download_urls']) : proxyData['download_urls'];
                if (urls is List && urls.isNotEmpty) {
                  url = urls.last['url']?.toString();
                }
              } catch (_) {}
            }
            
            if (url != null && url.isNotEmpty) {
              if (mounted) setState(() {
                _pdfUrl = url;
                _pdfTitle = title;
                _pdfLoading = false;
              });
              debugPrint('[PDF] Found PDF via Proxy: $_pdfUrl');
              return;
            }
          }
        } catch (e) {
          debugPrint('[PDF] Proxy fetch failed, falling back: $e');
        }
      }

      // Fallback to legacy attachments API
      final attachments = await VideoService.getAttachments(widget.batchId, subjectId, contentId);

      if (attachments.isNotEmpty) {
        if (mounted) setState(() {
          _pdfUrl = attachments.first.url;
          _pdfTitle = attachments.first.topic.isNotEmpty ? attachments.first.topic : title;
          _pdfLoading = false;
        });
        debugPrint('[PDF] Found PDF via Attachments API: $_pdfUrl');
      } else {
        // No attachments found — try extracting URL from content item fields as fallback
        String fallbackUrl = '';
        final homeworkIds = widget.contentItem['homeworkIds'] as List? ?? [];
        final itemAttachments = widget.contentItem['attachments'] as List? ?? [];

        if (homeworkIds.isNotEmpty) {
          fallbackUrl = (homeworkIds[0]['url'] ?? homeworkIds[0]['attachmentUrl'] ?? '').toString();
        }
        if (fallbackUrl.isEmpty && itemAttachments.isNotEmpty) {
          fallbackUrl = (itemAttachments[0]['url'] ?? itemAttachments[0]['attachmentUrl'] ?? '').toString();
        }
        if (fallbackUrl.isEmpty) {
          fallbackUrl = (widget.contentItem['attachmentUrl']
                       ?? widget.contentItem['pdfUrl']
                       ?? widget.contentItem['fileUrl']
                       ?? widget.contentItem['url']
                       ?? '').toString();
        }

        if (fallbackUrl.isNotEmpty && fallbackUrl.startsWith('http')) {
          if (mounted) setState(() { _pdfUrl = fallbackUrl; _pdfTitle = title; _pdfLoading = false; });
        } else {
          if (mounted) setState(() { _pdfError = 'PDF not available for this content'; _pdfLoading = false; });
        }
      }
    } catch (e) {
      debugPrint('[PDF] Error fetching PDF: $e');
      if (mounted) setState(() { _pdfError = 'Failed to load PDF: ${e.toString().replaceAll('Exception: ', '')}'; _pdfLoading = false; });
    }
  }

  String _formatDuration(double seconds) {
    final d = Duration(seconds: seconds.toInt());
    final h = d.inHours;
    final m = d.inMinutes.remainder(60);
    final s = d.inSeconds.remainder(60);
    if (h > 0) return '${h.toString().padLeft(2, '0')}:${m.toString().padLeft(2, '0')}:${s.toString().padLeft(2, '0')}';
    return '${m.toString().padLeft(2, '0')}:${s.toString().padLeft(2, '0')}';
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = isDark ? const Color(0xFF1E293B) : Colors.white;
    final slate900 = isDark ? Colors.white : const Color(0xFF0F172A);
    final slate500 = isDark ? Colors.white70 : const Color(0xFF64748B);
    final slate100 = isDark ? Colors.white10 : const Color(0xFFF1F5F9);

    final type = widget.contentItem['type'] ?? 'lecture';
    if (type != 'lecture') return _buildNonVideoView(isDark, cardBg, slate900, slate500, slate100);
    return _buildLectureView(isDark, cardBg, slate900, slate500, slate100);
  }

  // ═══════════════════════════════════════
  // LECTURE VIEW — Native ExoPlayer
  // ═══════════════════════════════════════
  Widget _buildLectureView(bool isDark, Color cardBg, Color slate900, Color slate500, Color slate100) {
    final title = widget.contentItem['topic'] ?? widget.contentItem['title'] ?? 'Untitled';
    final childId = (widget.contentItem['_id'] ?? widget.contentItem['id'] ?? '').toString();
    final subjectId = widget.subjectId ?? '';

    if (kIsWeb) {
      return Scaffold(
        backgroundColor: const Color(0xFF0F172A),
        appBar: AppBar(
          backgroundColor: const Color(0xFF0F172A), elevation: 0,
          leading: IconButton(icon: const Icon(Icons.arrow_back, color: Colors.white), onPressed: () => Navigator.pop(context)),
          title: Text(title, style: GoogleFonts.lexend(fontSize: 14, fontWeight: FontWeight.w600, color: Colors.white)),
        ),
        body: Center(child: Text('Video playback is available in the mobile app.', style: GoogleFonts.lexend(color: Colors.white70))),
      );
    }

    return Scaffold(
      backgroundColor: _isPlayerFullscreen ? Colors.black : const Color(0xFF0F172A),
      appBar: _isPlayerFullscreen ? null : AppBar(
        backgroundColor: const Color(0xFF0F172A),
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_rounded, color: Colors.white),
          onPressed: () => Navigator.pop(context),
        ),
        title: Text(title, style: GoogleFonts.lexend(fontSize: 14, fontWeight: FontWeight.w600, color: Colors.white), maxLines: 1, overflow: TextOverflow.ellipsis),
      ),
      body: PopScope(
        canPop: !_isPlayerFullscreen,
        onPopInvokedWithResult: (didPop, _) {
          if (!didPop && _isPlayerFullscreen) {
            setState(() => _isPlayerFullscreen = false);
            (_playerKey.currentState as dynamic)?.toggleFullscreen();
          }
        },
        child: Stack(
          children: [
            // ── BACKGROUND CONTENT (Scrollable) ──
            if (!_isPlayerFullscreen)
              Column(
                children: [
                  SizedBox(
                    width: double.infinity,
                    height: (MediaQuery.of(context).size.width * 9 / 16).clamp(0.0, MediaQuery.of(context).size.height * 0.42),
                  ),
                  Expanded(
                    child: Container(
                      decoration: BoxDecoration(
                        color: cardBg,
                        borderRadius: const BorderRadius.vertical(top: Radius.circular(32)),
                        boxShadow: const [
                          BoxShadow(color: Colors.black12, blurRadius: 20, offset: Offset(0, -5)),
                        ],
                      ),
                      child: ClipRRect(
                        borderRadius: const BorderRadius.vertical(top: Radius.circular(32)),
                        child: SingleChildScrollView(
                          physics: const BouncingScrollPhysics(),
                          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              // Header Section
                              Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(title, 
                                          style: GoogleFonts.lexend(fontSize: 20, fontWeight: FontWeight.w800, color: slate900, height: 1.2)),
                                        const SizedBox(height: 8),
                                        Row(
                                          children: [
                                            Container(
                                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                              decoration: BoxDecoration(color: slate100, borderRadius: BorderRadius.circular(6)),
                                              child: Text(widget.chapterTitle, 
                                                style: GoogleFonts.lexend(fontSize: 11, fontWeight: FontWeight.w600, color: slate500)),
                                            ),
                                            const SizedBox(width: 8),
                                            Text('Free Content', style: GoogleFonts.lexend(fontSize: 11, color: const Color(0xFF10B981), fontWeight: FontWeight.w700)),
                                          ],
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 24),

                              // Info chips
                              Wrap(
                                spacing: 12,
                                runSpacing: 10,
                                children: [
                                  _buildInfoChip(Icons.play_circle_fill_rounded, 'Lecture', const Color(0xFF6366F1)),
                                  _buildInfoChip(Icons.hd_rounded, '1080p HD', const Color(0xFF10B981)),
                                  _buildInfoChip(Icons.speed_rounded, 'Fast Forward', const Color(0xFFF59E0B)),
                                ],
                              ),
                              const SizedBox(height: 32),

                              // ── ATTACHMENTS ──
                              if (_attachmentsLoading) _buildAttachmentsSkeleton()
                              else if (_attachments.isNotEmpty) ...[
                                Row(children: [
                                  Container(
                                    padding: const EdgeInsets.all(6),
                                    decoration: BoxDecoration(
                                      gradient: const LinearGradient(colors: [Color(0xFF10B981), Color(0xFF059669)]),
                                      borderRadius: BorderRadius.circular(8),
                                    ),
                                    child: const Icon(Icons.attach_file_rounded, color: Colors.white, size: 16),
                                  ),
                                  const SizedBox(width: 10),
                                  Text('Attached Notes', style: GoogleFonts.lexend(fontSize: 15, fontWeight: FontWeight.w700, color: slate900)),
                                  const SizedBox(width: 8),
                                  Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                    decoration: BoxDecoration(color: const Color(0xFF10B981).withValues(alpha: 0.1), borderRadius: BorderRadius.circular(8)),
                                    child: Text('${_attachments.length}', style: GoogleFonts.lexend(fontSize: 11, fontWeight: FontWeight.w700, color: const Color(0xFF10B981))),
                                  ),
                                ]),
                                const SizedBox(height: 12),
                                ..._attachments.map((a) => _buildAttachmentCard(a, isDark, cardBg, slate900, slate500, slate100)),
                              ],
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            
            // ── PLAYER (Always in the same tree position to prevent PlatformView rebuilds) ──
            Positioned(
              top: 0,
              left: 0,
              right: 0,
              height: _isPlayerFullscreen 
                  ? MediaQuery.of(context).size.height 
                  : (MediaQuery.of(context).size.width * 9 / 16).clamp(0.0, MediaQuery.of(context).size.height * 0.42),
              child: NativePlayerScreen(
                key: _playerKey,
                batchId: widget.batchId,
                childId: childId,
                subjectId: subjectId,
                title: title,
                appId: widget.appId,
                onFullscreenChanged: (fs) => setState(() => _isPlayerFullscreen = fs),
              ),
            ),
          ],
        ),
      ),
    );
  }

  // ═══════════════════════════════════════
  // ATTACHMENT CARD
  // ═══════════════════════════════════════
  Widget _buildAttachmentCard(LectureAttachment attachment, bool isDark, Color cardBg, Color slate900, Color slate500, Color slate100) {
    return GestureDetector(
      onTap: () {
        Navigator.push(context, MaterialPageRoute(
          builder: (_) => PdfViewerScreen(pdfSource: attachment.url, title: attachment.topic),
        ));
      },
      child: Container(
        margin: const EdgeInsets.only(bottom: 10),
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: cardBg, borderRadius: BorderRadius.circular(14),
          border: Border.all(color: slate100),
          boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.03), blurRadius: 8)],
        ),
        child: Row(children: [
          Container(
            width: 44, height: 44,
            decoration: BoxDecoration(color: const Color(0xFFEF4444).withValues(alpha: 0.1), borderRadius: BorderRadius.circular(10)),
            child: const Center(child: Icon(Icons.picture_as_pdf_rounded, color: Color(0xFFEF4444), size: 22)),
          ),
          const SizedBox(width: 12),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(attachment.topic, style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w600, color: isDark ? Colors.white : const Color(0xFF1E293B)), maxLines: 2, overflow: TextOverflow.ellipsis),
            const SizedBox(height: 2),
            Text('Tap to open PDF', style: GoogleFonts.lexend(fontSize: 11, color: slate500)),
          ])),
          Container(
            width: 32, height: 32,
            decoration: BoxDecoration(color: slate100, borderRadius: BorderRadius.circular(8)),
            child: Center(child: Icon(Icons.open_in_new_rounded, size: 16, color: slate500)),
          ),
        ]),
      ),
    );
  }

  Widget _buildAttachmentsSkeleton() {
    return Column(children: List.generate(2, (_) => Container(
      margin: const EdgeInsets.only(bottom: 10), padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(14)),
      child: Row(children: [
        Container(width: 44, height: 44, decoration: BoxDecoration(color: const Color(0xFFF1F5F9), borderRadius: BorderRadius.circular(10))),
        const SizedBox(width: 12),
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Container(width: 180, height: 14, decoration: BoxDecoration(color: const Color(0xFFF1F5F9), borderRadius: BorderRadius.circular(4))),
          const SizedBox(height: 6),
          Container(width: 100, height: 10, decoration: BoxDecoration(color: const Color(0xFFF1F5F9), borderRadius: BorderRadius.circular(4))),
        ])),
      ]),
    )));
  }

  Widget _buildInfoChip(IconData icon, String label, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(color: color.withValues(alpha: 0.1), borderRadius: BorderRadius.circular(8)),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        Icon(icon, size: 14, color: color),
        const SizedBox(width: 4),
        Text(label, style: GoogleFonts.lexend(fontSize: 12, fontWeight: FontWeight.w600, color: color)),
      ]),
    );
  }

  // ═══════════════════════════════════════
  // NON-VIDEO VIEW (PDF / DPP)
  // ═══════════════════════════════════════
  Widget _buildNonVideoView(bool isDark, Color cardBg, Color slate900, Color slate500, Color slate100) {
    final title = widget.contentItem['topic'] ?? widget.contentItem['title'] ?? 'Untitled';
    final type = widget.contentItem['type'] ?? 'content';
    final isNotes = type == 'notes';
    final typeColor = isNotes ? const Color(0xFF10B981) : const Color(0xFFF59E0B);
    final typeIcon = isNotes ? Icons.menu_book_rounded : Icons.assignment_rounded;

    // Loading state — fetching PDF URL from API
    if (_pdfLoading) {
      return Scaffold(
        appBar: AppBar(
          elevation: 0,
          leading: IconButton(icon: Icon(Icons.arrow_back, color: slate900), onPressed: () => Navigator.pop(context)),
          title: Text(title, style: GoogleFonts.lexend(fontSize: 15, fontWeight: FontWeight.w700, color: slate900), maxLines: 1, overflow: TextOverflow.ellipsis),
        ),
        body: Center(child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
          SizedBox(width: 48, height: 48, child: CircularProgressIndicator(strokeWidth: 3, color: typeColor)),
          const SizedBox(height: 20),
          Text('Loading PDF...', style: GoogleFonts.lexend(fontSize: 15, fontWeight: FontWeight.w600, color: slate500)),
          const SizedBox(height: 8),
          Text('Fetching notes from server', style: GoogleFonts.lexend(fontSize: 12, color: slate500)),
        ])),
      );
    }

    // PDF URL found — show PDF viewer
    if (_pdfUrl != null && _pdfUrl!.isNotEmpty) {
      return PdfViewerScreen(pdfSource: _pdfUrl!, title: _pdfTitle ?? title);
    }

    // Error or no PDF available
    return Scaffold(
      appBar: AppBar(
        elevation: 0,
        leading: IconButton(icon: Icon(Icons.arrow_back, color: slate900), onPressed: () => Navigator.pop(context)),
        title: Text(title, style: GoogleFonts.lexend(fontSize: 15, fontWeight: FontWeight.w700, color: slate900), maxLines: 1, overflow: TextOverflow.ellipsis),
      ),
      body: Center(child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
        Container(
          width: 100, height: 100,
          decoration: BoxDecoration(color: typeColor.withValues(alpha: 0.1), shape: BoxShape.circle),
          child: Icon(typeIcon, size: 48, color: typeColor),
        ),
        const SizedBox(height: 20),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 32),
          child: Text(title, style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.w800, color: slate900), textAlign: TextAlign.center),
        ),
        const SizedBox(height: 8),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 32),
          child: Text(
            _pdfError ?? 'PDF not available',
            style: GoogleFonts.lexend(fontSize: 13, color: slate500),
            textAlign: TextAlign.center,
          ),
        ),
        const SizedBox(height: 24),
        GestureDetector(
          onTap: () {
            setState(() { _pdfLoading = true; _pdfError = null; _pdfUrl = null; });
            _fetchPdfUrl();
          },
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
            decoration: BoxDecoration(
              color: typeColor.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: typeColor.withValues(alpha: 0.3)),
            ),
            child: Row(mainAxisSize: MainAxisSize.min, children: [
              Icon(Icons.refresh_rounded, size: 18, color: typeColor),
              const SizedBox(width: 8),
              Text('Retry', style: GoogleFonts.lexend(fontSize: 14, fontWeight: FontWeight.w600, color: typeColor)),
            ]),
          ),
        ),
      ])),
    );
  }
}
