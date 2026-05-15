import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:url_launcher/url_launcher.dart';

const Color _primaryColor = Color(0xFF000AC3);

class DownloadsScreen extends StatefulWidget {
  final String appId;
  final String appName;

  const DownloadsScreen({super.key, required this.appId, required this.appName});

  static Future<void> saveForOffline(String appId, Map<String, dynamic> item) async {
    final prefs = await SharedPreferences.getInstance();
    final key = 'downloads_$appId';
    final existing = prefs.getStringList(key) ?? [];
    // Avoid duplicates
    final isDuplicate = existing.any((e) {
      final parsed = json.decode(e);
      return parsed['url'] == item['url'] && parsed['title'] == item['title'];
    });
    if (!isDuplicate) {
      existing.add(json.encode({
        ...item,
        'savedAt': DateTime.now().toIso8601String(),
      }));
      await prefs.setStringList(key, existing);
    }
  }

  @override
  State<DownloadsScreen> createState() => _DownloadsScreenState();
}

class _DownloadsScreenState extends State<DownloadsScreen> with SingleTickerProviderStateMixin {
  late TabController _tabController;
  List<Map<String, dynamic>> _savedItems = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 3, vsync: this);
    _loadSavedItems();
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _loadSavedItems() async {
    final prefs = await SharedPreferences.getInstance();
    final key = 'downloads_${widget.appId}';
    final itemsJson = prefs.getStringList(key) ?? [];
    setState(() {
      _savedItems = itemsJson.map((e) => json.decode(e) as Map<String, dynamic>).toList();
      _loading = false;
    });
  }

  Future<void> _removeItem(int index) async {
    final prefs = await SharedPreferences.getInstance();
    final key = 'downloads_${widget.appId}';
    final existing = prefs.getStringList(key) ?? [];
    if (index < existing.length) {
      existing.removeAt(index);
      await prefs.setStringList(key, existing);
      _loadSavedItems();
    }
  }

  Future<void> _openItem(Map<String, dynamic> item) async {
    final url = item['url']?.toString() ?? '';
    if (url.isEmpty) return;
    final uri = Uri.parse(url);
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    }
  }

  List<Map<String, dynamic>> _filterByType(String type) {
    return _savedItems.where((item) => item['type'] == type).toList();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = isDark ? const Color(0xFF1E293B) : Colors.white;
    final slate900 = isDark ? Colors.white : const Color(0xFF0F172A);
    final slate500 = isDark ? Colors.white70 : const Color(0xFF64748B);
    final dividerColor = isDark ? Colors.white10 : const Color(0xFFF1F5F9);

    return Column(
      children: [
        // Tab Bar
        Container(
          color: cardBg,
          child: TabBar(
            controller: _tabController,
            labelColor: _primaryColor,
            unselectedLabelColor: slate500,
            labelStyle: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w700),
            unselectedLabelStyle: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w500),
            indicatorColor: _primaryColor,
            indicatorWeight: 3,
            tabs: [
              Tab(text: 'Lectures (${_filterByType('lecture').length})'),
              Tab(text: 'Notes (${_filterByType('notes').length})'),
              Tab(text: 'DPP (${_filterByType('dpp').length})'),
            ],
          ),
        ),
        Container(height: 1, color: dividerColor),
        // Tab Views
        Expanded(
          child: _loading
              ? _buildSkeleton(cardBg, dividerColor)
              : TabBarView(
                  controller: _tabController,
                  children: [
                    _buildItemList(_filterByType('lecture'), Icons.play_circle_outlined, const Color(0xFF3B82F6), isDark, cardBg, slate900, slate500, dividerColor),
                    _buildItemList(_filterByType('notes'), Icons.description_outlined, const Color(0xFF10B981), isDark, cardBg, slate900, slate500, dividerColor),
                    _buildItemList(_filterByType('dpp'), Icons.assignment_outlined, const Color(0xFFF59E0B), isDark, cardBg, slate900, slate500, dividerColor),
                  ],
                ),
        ),
      ],
    );
  }

  Widget _buildItemList(List<Map<String, dynamic>> items, IconData icon, Color color, bool isDark, Color cardBg, Color slate900, Color slate500, Color dividerColor) {
    if (items.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              width: 72, height: 72,
              decoration: BoxDecoration(color: dividerColor, borderRadius: BorderRadius.circular(18)),
              child: const Center(child: Icon(Icons.download_done_outlined, size: 36, color: Color(0xFFCBD5E1))),
            ),
            const SizedBox(height: 16),
            Text('No saved items', style: GoogleFonts.lexend(fontSize: 16, fontWeight: FontWeight.w600, color: const Color(0xFF94A3B8))),
            const SizedBox(height: 4),
            Text('Save content from batches for quick access', style: GoogleFonts.lexend(fontSize: 12, color: const Color(0xFFCBD5E1))),
          ],
        ),
      );
    }

    return ListView.builder(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
      itemCount: items.length,
      itemBuilder: (context, index) {
        final item = items[index];
        final title = item['title'] ?? 'Untitled';
        final duration = item['duration']?.toString() ?? '';
        final batchTitle = item['batchTitle']?.toString() ?? '';

        return Dismissible(
          key: ValueKey('${item['url']}_$index'),
          direction: DismissDirection.endToStart,
          background: Container(
            alignment: Alignment.centerRight,
            padding: const EdgeInsets.only(right: 20),
            margin: const EdgeInsets.only(bottom: 10),
            decoration: BoxDecoration(
              color: Colors.redAccent,
              borderRadius: BorderRadius.circular(14),
            ),
            child: const Icon(Icons.delete_outline, color: Colors.white, size: 24),
          ),
          onDismissed: (_) => _removeItem(_savedItems.indexOf(item)),
          child: GestureDetector(
            onTap: () => _openItem(item),
            child: Container(
              margin: const EdgeInsets.only(bottom: 10),
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: cardBg,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: dividerColor),
                boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.03), blurRadius: 8, offset: const Offset(0, 2))],
              ),
              child: Row(
                children: [
                  Container(
                    width: 44, height: 44,
                    decoration: BoxDecoration(color: color.withOpacity(0.08), borderRadius: BorderRadius.circular(12)),
                    child: Center(child: Icon(icon, size: 22, color: color)),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(title, style: GoogleFonts.lexend(fontSize: 14, fontWeight: FontWeight.w600, color: slate900), maxLines: 2, overflow: TextOverflow.ellipsis),
                        const SizedBox(height: 2),
                        Row(
                          children: [
                            if (batchTitle.isNotEmpty) ...[
                              Text(batchTitle, style: GoogleFonts.lexend(fontSize: 11, color: const Color(0xFF94A3B8)), maxLines: 1, overflow: TextOverflow.ellipsis),
                            ],
                            if (duration.isNotEmpty) ...[
                              if (batchTitle.isNotEmpty) Text(' • ', style: GoogleFonts.lexend(fontSize: 11, color: const Color(0xFFCBD5E1))),
                              Text(duration, style: GoogleFonts.lexend(fontSize: 11, color: const Color(0xFF94A3B8))),
                            ],
                          ],
                        ),
                      ],
                    ),
                  ),
                  const Icon(Icons.chevron_right, size: 20, color: Color(0xFFCBD5E1)),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildSkeleton(Color cardBg, Color dividerColor) {
    return ListView.builder(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
      itemCount: 5,
      itemBuilder: (context, index) {
        return Container(
          margin: const EdgeInsets.only(bottom: 10),
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(color: cardBg, borderRadius: BorderRadius.circular(14)),
          child: Row(
            children: [
              Container(width: 44, height: 44, decoration: BoxDecoration(color: dividerColor, borderRadius: BorderRadius.circular(12))),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(width: 160, height: 14, decoration: BoxDecoration(color: dividerColor, borderRadius: BorderRadius.circular(4))),
                    const SizedBox(height: 8),
                    Container(width: 100, height: 10, decoration: BoxDecoration(color: dividerColor, borderRadius: BorderRadius.circular(4))),
                  ],
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}
