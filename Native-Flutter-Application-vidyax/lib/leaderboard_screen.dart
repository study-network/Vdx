import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'exp_service.dart';

const Color _primary = Color(0xFF000AC3);

class LeaderboardScreen extends StatefulWidget {
  final String? appId;
  final String? appName;
  const LeaderboardScreen({super.key, this.appId, this.appName});

  @override
  State<LeaderboardScreen> createState() => _LeaderboardScreenState();
}

class _LeaderboardScreenState extends State<LeaderboardScreen> with SingleTickerProviderStateMixin {
  late TabController _tabCtrl;
  List<dynamic> _appBoard = [];
  List<dynamic> _globalBoard = [];
  Map<String, dynamic>? _appUserRank;
  Map<String, dynamic>? _globalUserRank;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _tabCtrl = TabController(length: widget.appId != null ? 2 : 1, vsync: this);
    _fetchData();
  }

  @override
  void dispose() { _tabCtrl.dispose(); super.dispose(); }

  Future<void> _fetchData() async {
    final userId = FirebaseAuth.instance.currentUser?.uid ?? '';

    if (widget.appId != null) {
      final appData = await ExpService.getLeaderboard(appId: widget.appId, userId: userId);
      _appBoard = appData['leaderboard'] ?? [];
      _appUserRank = appData['userRank'];
    }

    final globalData = await ExpService.getLeaderboard(userId: userId);
    _globalBoard = globalData['leaderboard'] ?? [];
    _globalUserRank = globalData['userRank'];

    if (mounted) setState(() => _loading = false);
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final slate800 = isDark ? Colors.white : const Color(0xFF0F172A);
    final slate400 = isDark ? Colors.white70 : const Color(0xFF94A3B8);

    return Scaffold(
      appBar: AppBar(
        elevation: 0,
        scrolledUnderElevation: 0,
        leading: IconButton(
          icon: Icon(Icons.arrow_back_ios_new_rounded, size: 20, color: slate800),
          onPressed: () => Navigator.pop(context),
        ),
        title: Text('Leaderboard', style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.w700, color: slate800)),
        bottom: widget.appId != null
            ? TabBar(
                controller: _tabCtrl,
                indicatorColor: _primary,
                labelColor: _primary,
                unselectedLabelColor: slate400,
                labelStyle: GoogleFonts.lexend(fontWeight: FontWeight.w700, fontSize: 13),
                tabs: [
                  Tab(text: widget.appName ?? 'This App'),
                  const Tab(text: 'Global'),
                ],
              )
            : null,
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator(color: _primary))
          : widget.appId != null
              ? TabBarView(
                  controller: _tabCtrl,
                  children: [
                    _buildLeaderboard(_appBoard, _appUserRank),
                    _buildLeaderboard(_globalBoard, _globalUserRank),
                  ],
                )
              : _buildLeaderboard(_globalBoard, _globalUserRank),
    );
  }

  Widget _buildLeaderboard(List<dynamic> board, Map<String, dynamic>? userRank) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final slate400 = isDark ? Colors.white70 : const Color(0xFF94A3B8);
    final slate300 = isDark ? Colors.white38 : const Color(0xFFCBD5E1);

    if (board.isEmpty) {
      return Center(
        child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
          Icon(Icons.emoji_events_outlined, size: 64, color: slate300),
          const SizedBox(height: 12),
          Text('No rankings yet', style: GoogleFonts.lexend(fontSize: 16, color: slate400)),
          Text('Start watching to earn XP!', style: GoogleFonts.lexend(fontSize: 13, color: slate300)),
        ]),
      );
    }

    final userId = FirebaseAuth.instance.currentUser?.uid;
    final top3 = board.length >= 3 ? board.sublist(0, 3) : board;

    return Column(children: [
      // Top 3 Podium
      if (top3.length >= 3)
        Container(
          padding: const EdgeInsets.fromLTRB(16, 24, 16, 16),
          decoration: const BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topCenter, end: Alignment.bottomCenter,
              colors: [Color(0xFF4F46E5), Color(0xFF000AC3)],
            ),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              _podiumItem(top3[1], 2, 80),
              const SizedBox(width: 8),
              _podiumItem(top3[0], 1, 100),
              const SizedBox(width: 8),
              _podiumItem(top3[2], 3, 70),
            ],
          ),
        ),

      // Rest of list
      Expanded(
        child: ListView.builder(
          padding: const EdgeInsets.all(16),
          itemCount: board.length - (top3.length >= 3 ? 3 : 0) + (userRank != null ? 1 : 0),
          itemBuilder: (context, index) {
            final startIdx = top3.length >= 3 ? 3 : 0;
            if (userRank != null && index == 0) {
              return _userRankCard(userRank, userId);
            }
            final dataIdx = startIdx + index - (userRank != null ? 1 : 0);
            if (dataIdx >= board.length) return const SizedBox();
            final item = board[dataIdx];
            final isMe = item['userId'] == userId;
            return _rankTile(item, isMe);
          },
        ),
      ),
    ]);
  }

  Widget _podiumItem(dynamic item, int rank, double height) {
    final colors = [Colors.transparent, const Color(0xFFFBBF24), const Color(0xFFC0C0C0), const Color(0xFFCD7F32)];
    final medals = ['', '🥇', '🥈', '🥉'];
    return Column(children: [
      Text(medals[rank], style: const TextStyle(fontSize: 28)),
      const SizedBox(height: 4),
      CircleAvatar(
        radius: rank == 1 ? 32 : 24,
        backgroundColor: colors[rank].withValues(alpha: 0.3),
        child: Text(
          _getInitials(item['name'] ?? 'S'),
          style: GoogleFonts.lexend(fontSize: rank == 1 ? 18 : 14, fontWeight: FontWeight.w800, color: Colors.white),
        ),
      ),
      const SizedBox(height: 6),
      Text(item['name'] ?? 'Student', style: GoogleFonts.lexend(fontSize: 11, fontWeight: FontWeight.w600, color: Colors.white), maxLines: 1, overflow: TextOverflow.ellipsis),
      Text('${item['xp']} XP', style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w900, color: const Color(0xFFFBBF24))),
      Container(
        width: 70, height: height,
        margin: const EdgeInsets.only(top: 8),
        decoration: BoxDecoration(
          color: colors[rank].withValues(alpha: 0.2),
          borderRadius: const BorderRadius.vertical(top: Radius.circular(8)),
          border: Border.all(color: colors[rank].withValues(alpha: 0.4)),
        ),
        child: Center(child: Text('#$rank', style: GoogleFonts.lexend(fontSize: 20, fontWeight: FontWeight.w900, color: Colors.white.withValues(alpha: 0.5)))),
      ),
    ]);
  }

  Widget _userRankCard(Map<String, dynamic> rank, String? userId) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        gradient: const LinearGradient(colors: [Color(0xFF4F46E5), Color(0xFF000AC3)]),
        borderRadius: BorderRadius.circular(16),
        boxShadow: [BoxShadow(color: _primary.withValues(alpha: 0.3), blurRadius: 12, offset: const Offset(0, 4))],
      ),
      child: Row(children: [
        Container(
          width: 40, height: 40,
          decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.2), borderRadius: BorderRadius.circular(12)),
          child: Center(child: Text('#${rank['rank']}', style: GoogleFonts.lexend(fontSize: 16, fontWeight: FontWeight.w900, color: Colors.white))),
        ),
        const SizedBox(width: 12),
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('Your Rank', style: GoogleFonts.lexend(fontSize: 11, color: Colors.white60)),
          Text(rank['name'] ?? 'You', style: GoogleFonts.lexend(fontSize: 15, fontWeight: FontWeight.w700, color: Colors.white)),
        ])),
        Text('${rank['xp']} XP', style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.w900, color: const Color(0xFFFBBF24))),
      ]),
    );
  }

  Widget _rankTile(dynamic item, bool isMe) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = isDark ? const Color(0xFF1E293B) : Colors.white;
    final slate800 = isDark ? Colors.white : const Color(0xFF0F172A);
    final slate500 = isDark ? Colors.white70 : const Color(0xFF64748B);

    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: isMe ? _primary.withValues(alpha: 0.05) : cardBg,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: isMe ? _primary.withValues(alpha: 0.3) : (isDark ? Colors.white10 : const Color(0xFFF1F5F9))),
      ),
      child: Row(children: [
        SizedBox(
          width: 32,
          child: Text('#${item['rank']}', style: GoogleFonts.lexend(fontSize: 14, fontWeight: FontWeight.w800, color: slate500)),
        ),
        CircleAvatar(
          radius: 18,
          backgroundColor: isDark ? Colors.white10 : const Color(0xFFE2E8F0),
          child: Text(_getInitials(item['name'] ?? 'S'), style: GoogleFonts.lexend(fontSize: 12, fontWeight: FontWeight.w700, color: _primary)),
        ),
        const SizedBox(width: 10),
        Expanded(child: Text(item['name'] ?? 'Student', style: GoogleFonts.lexend(fontSize: 14, fontWeight: isMe ? FontWeight.w700 : FontWeight.w500, color: slate800))),
        Text('${item['xp']} XP', style: GoogleFonts.lexend(fontSize: 14, fontWeight: FontWeight.w800, color: _primary)),
      ]),
    );
  }

  String _getInitials(String name) {
    if (name.isEmpty) return 'S';
    final parts = name.trim().split(RegExp(r'\s+'));
    if (parts.length > 1) return '${parts[0][0]}${parts.last[0]}'.toUpperCase();
    return name[0].toUpperCase();
  }
}
