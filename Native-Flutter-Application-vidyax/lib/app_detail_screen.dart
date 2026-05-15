import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'profile_screen.dart';
import 'notifications_screen.dart';
import 'batches_screen.dart';
import 'my_batches_screen.dart';
import 'downloads_screen.dart';
import 'api_service.dart';

import 'widgets/skeleton.dart';

const Color primaryColor = Color(0xFF000AC3);

class GenericTabPlaceholder extends StatelessWidget {
  final String appName;
  final String tabLabel;
  const GenericTabPlaceholder({super.key, required this.appName, required this.tabLabel});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Text(
        '$tabLabel for $appName\n(Coming Soon)',
        textAlign: TextAlign.center,
        style: GoogleFonts.lexend(fontSize: 18, color: const Color(0xFF64748B)),
      ),
    );
  }
}


class AppDetailScreen extends StatefulWidget {
  final String appId;
  final String appName;

  const AppDetailScreen({
    super.key,
    required this.appId,
    required this.appName,
  });

  @override
  State<AppDetailScreen> createState() => _AppDetailScreenState();
}

class _AppDetailScreenState extends State<AppDetailScreen> {
  int _currentIndex = 0;
  bool _isLoading = true;
  List<dynamic>? _navConfig;
  Map<String, dynamic>? _apiConfig;

  List<Widget> _screens = [];

  @override
  void initState() {
    super.initState();
    _fetchAppConfig();
  }

  Future<void> _fetchAppConfig() async {
    try {
      final appData = await ApiService.getAppDetails(widget.appId);
      if (mounted) {
        setState(() {
          _navConfig = appData['navConfig'];
          _apiConfig = appData['apiConfig'];
          _buildScreens();
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) {
         setState(() {
           _useFallbackTabs();
           _isLoading = false;
         });
      }
    }
  }

  void _buildScreens() {
    if (_navConfig != null && _navConfig!.isNotEmpty) {
      _screens = _navConfig!.map((nav) {
        final iconKey = nav['icon'] ?? '';
        if (iconKey == 'person') return const ProfileScreen(embedded: true);
        if (iconKey == 'video_library') return BatchesScreen(appId: widget.appId, appName: widget.appName);
        if (iconKey == 'play_lesson') return MyBatchesScreen(appId: widget.appId, appName: widget.appName);
        if (iconKey == 'download') return DownloadsScreen(appId: widget.appId, appName: widget.appName);
        return GenericTabPlaceholder(appName: widget.appName, tabLabel: nav['label'] ?? 'Unknown');
      }).toList();
    } else {
      _useFallbackTabs();
    }
  }

  void _useFallbackTabs() {
    _navConfig = [
      {'label': 'Batches', 'icon': 'video_library'},
      {'label': 'My Batches', 'icon': 'play_lesson'},
      {'label': 'Downloads', 'icon': 'download'},
      {'label': 'Profile', 'icon': 'person'},
    ];
    _buildScreens();
  }

  IconData _getIconData(String iconName) {
    switch (iconName) {
      case 'video_library': return Icons.video_library;
      case 'play_lesson': return Icons.play_lesson;
      case 'download': return Icons.download;
      case 'person': return Icons.person;
      case 'home': return Icons.home;
      case 'book': return Icons.book;
      case 'assignment': return Icons.assignment;
      case 'chat': return Icons.chat;
      case 'star': return Icons.star;
      default: return Icons.circle;
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final slate900 = isDark ? Colors.white : const Color(0xFF0F172A);
    final cardBg = isDark ? const Color(0xFF1E293B) : Colors.white;
    final dividerColor = isDark ? Colors.white10 : const Color(0xFFF1F5F9);

    return Scaffold(
      appBar: AppBar(
        elevation: 0,
        scrolledUnderElevation: 0,
        leading: IconButton(
          icon: Icon(Icons.arrow_back, color: slate900),
          onPressed: () => Navigator.pop(context),
        ),
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'VidyaX',
              style: GoogleFonts.lexend(
                fontSize: 18,
                fontWeight: FontWeight.w800,
                color: slate900,
              ),
            ),
            Text(
              widget.appName,
              style: GoogleFonts.lexend(
                fontSize: 12,
                fontWeight: FontWeight.w500,
                color: primaryColor,
              ),
            ),
          ],
        ),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 8.0),
            child: IconButton(
              icon: Icon(Icons.notifications_none, color: slate900, size: 26),
              onPressed: () {
                Navigator.push(
                  context,
                  MaterialPageRoute(builder: (context) => NotificationsScreen(appId: widget.appId)),
                );
              },
            ),
          ),
        ],
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1.0),
          child: Container(
            color: dividerColor, // slate-100 border
            height: 1.0,
          ),
        ),
      ),
      body: _isLoading 
          ? _buildSkeletonLoading()
          : IndexedStack(
              index: _currentIndex,
              children: _screens,
            ),
      bottomNavigationBar: Container(
        height: 72,
        decoration: BoxDecoration(
          color: cardBg,
          border: Border(top: BorderSide(color: dividerColor)), // slate-100
        ),
        child: SafeArea(
          top: false,
          child: _isLoading ? const SizedBox() : Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: List.generate(_navConfig?.length ?? 0, (index) {
              final nav = _navConfig![index];
              return _buildNavItem(
                icon: _getIconData(nav['icon'] ?? 'circle'), 
                label: nav['label'] ?? 'Tab', 
                index: index
              );
            }),
          ),
        ),
      ),
    );
  }

  Widget _buildNavItem({required IconData icon, required String label, required int index}) {
    final isActive = _currentIndex == index;
    final color = isActive ? primaryColor : const Color(0xFF94A3B8); // slate-400
    
    return Expanded(
      child: InkWell(
        onTap: () {
          setState(() {
            _currentIndex = index;
          });
        },
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, color: color, size: 28),
            const SizedBox(height: 4),
            Text(
              label,
              style: GoogleFonts.lexend(
                fontSize: 10,
                fontWeight: FontWeight.w500,
                color: color,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSkeletonLoading() {
    return Padding(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Skeleton(height: 50, width: 50, borderRadius: 12),
              const SizedBox(width: 16),
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Skeleton(height: 18, width: 150),
                  const SizedBox(height: 8),
                  const Skeleton(height: 14, width: 100),
                ],
              ),
            ],
          ),
          const SizedBox(height: 32),
          const Skeleton(height: 200, width: double.infinity, borderRadius: 16),
          const SizedBox(height: 24),
          Row(
            children: List.generate(3, (index) => const Expanded(
              child: Padding(
                padding: EdgeInsets.symmetric(horizontal: 4),
                child: Skeleton(height: 40, width: double.infinity, borderRadius: 10),
              ),
            )),
          ),
          const SizedBox(height: 24),
          ...List.generate(3, (index) => Padding(
            padding: const EdgeInsets.only(bottom: 16),
            child: Row(
              children: [
                const Skeleton(height: 40, width: 40, borderRadius: 8),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Skeleton(height: 12, width: double.infinity),
                      const SizedBox(height: 6),
                      const Skeleton(height: 12, width: 150),
                    ],
                  ),
                ),
              ],
            ),
          )),
        ],
      ),
    );
  }
}
