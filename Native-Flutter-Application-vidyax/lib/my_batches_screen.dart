import "package:cached_network_image/cached_network_image.dart";
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'api_service.dart';
import 'batch_detail_screen.dart';
import 'widgets/skeleton.dart';

const Color _primaryColor = Color(0xFF000AC3);

/// Normalize batchId: strip UUID dashes + trailing zero-padding
/// e.g. "698ad352-0949-4b49-5cfc-c9c400000000" → "698ad35209494b495cfcc9c4"
String _normalizeBatchId(String batchId) {
  String cleaned = batchId.replaceAll('-', '');
  if (cleaned.length == 32 && cleaned.endsWith('00000000')) {
    cleaned = cleaned.substring(0, 24);
  }
  return cleaned;
}
class MyBatchesScreen extends StatefulWidget {
  final String appId;
  final String appName;

  const MyBatchesScreen({super.key, required this.appId, required this.appName});

  @override
  State<MyBatchesScreen> createState() => _MyBatchesScreenState();
}

class _MyBatchesScreenState extends State<MyBatchesScreen> {
  late Future<List<dynamic>> _myBatchesFuture;

  @override
  void initState() {
    super.initState();
    _loadMyBatches();
  }

  void _loadMyBatches() {
    final user = FirebaseAuth.instance.currentUser;
    if (user != null) {
      _myBatchesFuture = _fetchAndEnrich(user.uid);
    } else {
      _myBatchesFuture = Future.value([]);
    }
  }

  Future<List<dynamic>> _fetchAndEnrich(String userId) async {
    try {
      final enrollments = await ApiService.getMyBatches(userId, widget.appId);
      List<dynamic> allBatches = [];
      try { allBatches = await ApiService.getBatches(widget.appId); } catch (_) {}

      if (allBatches.isNotEmpty) {
        final batchLookup = <String, Map<String, dynamic>>{};
        for (final b in allBatches) {
          if (b is Map<String, dynamic>) {
            final id = b['id']?.toString() ?? '';
            if (id.isNotEmpty) batchLookup[id] = b;
          }
        }
        for (int i = 0; i < enrollments.length; i++) {
          if (enrollments[i] is Map<String, dynamic>) {
            final enrollment = enrollments[i] as Map<String, dynamic>;
            final batch = enrollment['batch'] as Map<String, dynamic>? ?? {};
            final batchId = batch['id']?.toString() ?? enrollment['batchId']?.toString() ?? '';
            Map<String, dynamic>? realBatch = batchLookup[batchId];
            if (realBatch == null) {
              final stripped = batchId.replaceAll('-', '').replaceAll(RegExp(r'0+$'), '');
              for (final entry in batchLookup.entries) {
                if (entry.key.contains(stripped) || stripped.contains(entry.key.replaceAll('-', ''))) {
                  realBatch = entry.value;
                  break;
                }
              }
            }
            if (realBatch != null && (batch['title'] == 'External Batch' || batch['title'] == null)) {
              enrollments[i] = {
                ...enrollment,
                'batch': {
                  ...batch,
                  'title': realBatch['title'] ?? batch['title'],
                  'bannerImage': realBatch['bannerImage'] ?? batch['bannerImage'] ?? '',
                  'instructor': realBatch['instructor'] ?? batch['instructor'] ?? '',
                },
              };
            }
          }
        }
      }
      _saveToDisk(enrollments);
      return enrollments;
    } catch (_) {
      final cached = await _loadFromDisk();
      if (cached != null) return cached;
      rethrow;
    }
  }

  Future<void> _saveToDisk(List<dynamic> data) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('my_batches_${widget.appId}', json.encode(data));
    } catch (_) {}
  }

  Future<List<dynamic>?> _loadFromDisk() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString('my_batches_${widget.appId}');
      if (raw != null) return json.decode(raw) as List<dynamic>;
    } catch (_) {}
    return null;
  }

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      color: _primaryColor,
      onRefresh: () async { setState(() => _loadMyBatches()); },
      child: FutureBuilder<List<dynamic>>(
        future: _myBatchesFuture,
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) return _buildSkeleton();
          if (snapshot.hasError) return _buildErrorState();
          final enrollments = snapshot.data ?? [];
          if (FirebaseAuth.instance.currentUser == null) return _buildLoginRequired();
          if (enrollments.isEmpty) return _buildEmptyState();

          return ListView(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
            children: [
              // Summary header
              Container(
                margin: const EdgeInsets.only(bottom: 20),
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(colors: [Color(0xFF4F46E5), Color(0xFF000AC3)]),
                  borderRadius: BorderRadius.circular(18),
                  boxShadow: [BoxShadow(color: _primaryColor.withValues(alpha: 0.25), blurRadius: 16, offset: const Offset(0, 6))],
                ),
                child: Row(
                  children: [
                    Container(
                      width: 44, height: 44,
                      decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.15), borderRadius: BorderRadius.circular(12)),
                      child: const Center(child: Icon(Icons.school_rounded, color: Colors.white, size: 22)),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('My Enrolled Batches', style: GoogleFonts.lexend(fontSize: 15, fontWeight: FontWeight.w700, color: Colors.white)),
                          const SizedBox(height: 2),
                          Text('${enrollments.length} batch${enrollments.length != 1 ? 'es' : ''} enrolled',
                            style: GoogleFonts.lexend(fontSize: 12, color: Colors.white70)),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              // Batch cards
              ...List.generate(enrollments.length, (i) {
                final enrollment = enrollments[i];
                final batch = enrollment['batch'] as Map<String, dynamic>? ?? enrollment as Map<String, dynamic>;
                return _buildEnrolledBatchCard(batch, enrollment as Map<String, dynamic>, i);
              }),
            ],
          );
        },
      ),
    );
  }

  Widget _buildEnrolledBatchCard(Map<String, dynamic> batch, Map<String, dynamic> enrollment, int index) {
    final title = batch['title'] ?? 'Untitled Batch';
    final instructor = (batch['instructor'] ?? '').toString().trim();
    final bannerImage = batch['bannerImage']?.toString() ?? '';
    final price = batch['price']?.toString() ?? '0';
    final rawBatchId = batch['id']?.toString() ?? enrollment['batchId']?.toString() ?? '';
    // Normalize: strip UUID dashes + trailing zero-padding (Supabase stores as UUID)
    final batchId = _normalizeBatchId(rawBatchId);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = isDark ? const Color(0xFF1E293B) : Colors.white;
    final slate900 = isDark ? Colors.white : const Color(0xFF0F172A);
    final slate500 = isDark ? Colors.white70 : const Color(0xFF64748B);

    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0.0, end: 1.0),
      duration: Duration(milliseconds: 350 + (index * 50)),
      curve: Curves.easeOutCubic,
      builder: (_, val, child) => Opacity(
        opacity: val,
        child: Transform.translate(offset: Offset(0, 16 * (1 - val)), child: child),
      ),
      child: GestureDetector(
        onTap: () {
          Navigator.push(context, MaterialPageRoute(
            builder: (_) => BatchDetailScreen(batchId: batchId, batchTitle: title, batchData: batch, appId: widget.appId),
          )).then((_) => setState(() => _loadMyBatches()));
        },
        child: Container(
          margin: const EdgeInsets.only(bottom: 16),
          decoration: BoxDecoration(
            color: cardBg,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: isDark ? Colors.white10 : const Color(0xFFF1F5F9)),
            boxShadow: [
              BoxShadow(color: Colors.black.withValues(alpha: 0.04), blurRadius: 16, offset: const Offset(0, 4)),
            ],
          ),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Banner
                Stack(
                  children: [
                    bannerImage.isNotEmpty
                        ? CachedNetworkImage(imageUrl: bannerImage, height: 130, width: double.infinity, fit: BoxFit.cover,
                              errorWidget: (context, url, error) => _buildPlaceholder(title))
                        : _buildPlaceholder(title),
                    Positioned(bottom: 0, left: 0, right: 0,
                      child: Container(height: 50,
                        decoration: BoxDecoration(gradient: LinearGradient(
                          begin: Alignment.topCenter, end: Alignment.bottomCenter,
                          colors: [Colors.transparent, Colors.black.withValues(alpha: 0.5)],
                        )),
                      ),
                    ),
                    // Enrolled badge
                    Positioned(top: 10, left: 10,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                        decoration: BoxDecoration(
                          color: const Color(0xFF059669),
                          borderRadius: BorderRadius.circular(10),
                          boxShadow: [BoxShadow(color: const Color(0xFF059669).withValues(alpha: 0.4), blurRadius: 6)],
                        ),
                        child: Row(mainAxisSize: MainAxisSize.min, children: [
                          const Icon(Icons.check_circle, size: 12, color: Colors.white),
                          const SizedBox(width: 4),
                          Text('Enrolled', style: GoogleFonts.lexend(fontSize: 10, fontWeight: FontWeight.w700, color: Colors.white)),
                        ]),
                      ),
                    ),
                    // Price
                    Positioned(top: 10, right: 10,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                        decoration: BoxDecoration(color: isDark ? const Color(0xFF0F172A) : Colors.white, borderRadius: BorderRadius.circular(10),
                          boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.1), blurRadius: 6)]),
                        child: Text(price == '0' ? 'FREE' : '₹$price',
                          style: GoogleFonts.lexend(fontSize: 11, fontWeight: FontWeight.w800,
                            color: price == '0' ? const Color(0xFF059669) : _primaryColor)),
                      ),
                    ),
                  ],
                ),
                // Content
                Padding(
                  padding: const EdgeInsets.fromLTRB(14, 12, 14, 14),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Text(title, style: GoogleFonts.lexend(fontSize: 15, fontWeight: FontWeight.w700, color: slate900),
                            maxLines: 2, overflow: TextOverflow.ellipsis),
                          if (instructor.isNotEmpty) ...[
                            const SizedBox(height: 4),
                            Row(children: [
                              Container(width: 20, height: 20,
                                decoration: BoxDecoration(color: _primaryColor.withValues(alpha: 0.1), borderRadius: BorderRadius.circular(6)),
                                child: Center(child: Text(instructor[0].toUpperCase(),
                                  style: GoogleFonts.lexend(fontSize: 10, fontWeight: FontWeight.w800, color: _primaryColor))),
                              ),
                              const SizedBox(width: 6),
                              Expanded(child: Text(instructor, style: GoogleFonts.lexend(fontSize: 12, color: slate500),
                                maxLines: 1, overflow: TextOverflow.ellipsis)),
                            ]),
                          ],
                        ]),
                      ),
                      const SizedBox(width: 8),
                      Container(width: 36, height: 36,
                        decoration: BoxDecoration(color: _primaryColor.withValues(alpha: 0.08), borderRadius: BorderRadius.circular(10)),
                        child: const Center(child: Icon(Icons.arrow_forward_ios_rounded, size: 14, color: _primaryColor)),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildPlaceholder(String title) {
    return Container(
      height: 130,
      decoration: const BoxDecoration(gradient: LinearGradient(colors: [Color(0xFF4F46E5), Color(0xFF000AC3)])),
      child: Center(child: Icon(Icons.play_lesson, size: 40, color: Colors.white.withValues(alpha: 0.25))),
    );
  }

  Widget _buildEmptyState() {
    return ListView(children: [
      SizedBox(height: MediaQuery.of(context).size.height * 0.5,
        child: Center(child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
          Container(width: 80, height: 80,
            decoration: BoxDecoration(color: const Color(0xFFF1F5F9), borderRadius: BorderRadius.circular(20)),
            child: const Center(child: Icon(Icons.bookmark_border, size: 40, color: Color(0xFFCBD5E1)))),
          const SizedBox(height: 20),
          Text('No enrolled batches', style: GoogleFonts.lexend(fontSize: 17, fontWeight: FontWeight.w700, color: const Color(0xFF94A3B8))),
          const SizedBox(height: 6),
          Text('Enroll in a batch to see it here!', style: GoogleFonts.lexend(fontSize: 13, color: const Color(0xFFCBD5E1))),
        ]))),
    ]);
  }

  Widget _buildLoginRequired() {
    return ListView(children: [
      SizedBox(height: MediaQuery.of(context).size.height * 0.5,
        child: Center(child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
          const Icon(Icons.lock_outline, size: 48, color: Color(0xFFCBD5E1)),
          const SizedBox(height: 16),
          Text('Login required', style: GoogleFonts.lexend(fontSize: 16, fontWeight: FontWeight.w600, color: const Color(0xFF94A3B8))),
          const SizedBox(height: 4),
          Text('Please login to see your enrolled batches', style: GoogleFonts.lexend(fontSize: 13, color: const Color(0xFFCBD5E1))),
        ]))),
    ]);
  }

  Widget _buildErrorState() {
    return ListView(children: [
      SizedBox(height: MediaQuery.of(context).size.height * 0.5,
        child: Center(child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
          const Icon(Icons.error_outline, size: 48, color: Colors.redAccent),
          const SizedBox(height: 16),
          Text('Failed to load batches', style: GoogleFonts.lexend(fontSize: 16, fontWeight: FontWeight.w600, color: const Color(0xFF64748B))),
        ]))),
    ]);
  }

  Widget _buildSkeleton() {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = isDark ? const Color(0xFF1E293B) : Colors.white;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
      physics: const NeverScrollableScrollPhysics(),
      children: [
        // Summary header skeleton
        Skeleton(width: double.infinity, height: 80, borderRadius: 18, margin: const EdgeInsets.only(bottom: 20)),
        // Card skeletons
        ...List.generate(3, (_) => Container(
          margin: const EdgeInsets.only(bottom: 16),
          decoration: BoxDecoration(color: cardBg, borderRadius: BorderRadius.circular(18)),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Skeleton(width: double.infinity, height: 130, borderRadius: 18),
            Padding(padding: const EdgeInsets.all(14), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Skeleton(width: 180, height: 16, borderRadius: 6),
              const SizedBox(height: 8),
              Skeleton(width: 120, height: 12, borderRadius: 4),
            ])),
          ]),
        )),
      ],
    );
  }
}
