import "package:cached_network_image/cached_network_image.dart";
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'api_service.dart';
import 'achievements_screen.dart';
import 'batch_explore_screen.dart';
import 'widgets/app_toast.dart';

const Color _primaryColor = Color(0xFF000AC3);

class BatchDetailScreen extends StatefulWidget {
  final String batchId;
  final String batchTitle;
  final Map<String, dynamic> batchData;
  final String? appId;

  const BatchDetailScreen({
    super.key,
    required this.batchId,
    required this.batchTitle,
    required this.batchData,
    this.appId,
  });

  @override
  State<BatchDetailScreen> createState() => _BatchDetailScreenState();
}

class _BatchDetailScreenState extends State<BatchDetailScreen> with TickerProviderStateMixin {
  bool _isEnrolled = false;
  bool _isEnrolling = false;
  bool _checkingEnrollment = true;
  bool _isCollapsed = false;
  late ScrollController _scrollController;
  late AnimationController _enrollAnimController;
  late Animation<double> _enrollFadeOut;

  @override
  void initState() {
    super.initState();
    _scrollController = ScrollController()..addListener(() {
      bool isNowCollapsed = _scrollController.offset > 140;
      if (isNowCollapsed != _isCollapsed) {
        setState(() => _isCollapsed = isNowCollapsed);
      }
    });
    _enrollAnimController = AnimationController(vsync: this, duration: const Duration(milliseconds: 600));
    _enrollFadeOut = Tween<double>(begin: 1.0, end: 0.0).animate(
      CurvedAnimation(parent: _enrollAnimController, curve: Curves.easeInOut),
    );
    _checkEnrollmentStatus();
  }

  @override
  void dispose() {
    _scrollController.dispose();
    _enrollAnimController.dispose();
    super.dispose();
  }

  Future<void> _checkEnrollmentStatus() async {
    final user = FirebaseAuth.instance.currentUser;
    if (user != null) {
      final enrolled = await ApiService.isEnrolled(user.uid, widget.batchId);
      if (mounted) {
        setState(() {
          _isEnrolled = enrolled;
          _checkingEnrollment = false;
        });
        if (enrolled) _enrollAnimController.value = 1.0;
      }
    } else {
      if (mounted) setState(() => _checkingEnrollment = false);
    }
  }

  Future<void> _handleEnroll() async {
    final user = FirebaseAuth.instance.currentUser;
    if (user == null) {
      AppToast.show(context, 'Please login to enroll', type: ToastType.error);
      return;
    }

    setState(() => _isEnrolling = true);
    try {
      await ApiService.enrollBatch(
        user.uid,
        widget.batchId,
        widget.appId ?? '',
        batchTitle: widget.batchTitle,
        batchImage: widget.batchData['bannerImage'] ?? widget.batchData['batchImage'] ?? '',
      );
      await StreakService.recordEnrollment();
      if (mounted) {
        setState(() {
          _isEnrolled = true;
          _isEnrolling = false;
        });
        _enrollAnimController.forward();
        AppToast.show(context, 'Enrolled successfully! 🎉', type: ToastType.success);
      }
    } catch (e) {
      if (mounted) {
        setState(() => _isEnrolling = false);
        AppToast.show(context, 'Failed to enroll: $e', type: ToastType.error);
      }
    }
  }

  void _openExplorePage() {
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => BatchExploreScreen(
          batchId: widget.batchId,
          batchTitle: widget.batchTitle,
          appId: widget.appId,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final batch = widget.batchData;
    final bannerImage = batch['bannerImage']?.toString() ?? '';
    final instructor = (batch['instructor'] ?? '').toString().trim();
    final description = batch['description'] ?? '';
    final price = batch['price']?.toString() ?? '0';

    return Scaffold(
      body: CustomScrollView(
        controller: _scrollController,
        slivers: [
          // ===== COLLAPSIBLE APP BAR =====
          SliverAppBar(
            expandedHeight: 230,
            pinned: true,
            backgroundColor: _primaryColor,
            leading: IconButton(
              icon: Container(
                padding: const EdgeInsets.all(6),
                decoration: BoxDecoration(color: Colors.black.withValues(alpha: 0.3), shape: BoxShape.circle),
                child: const Icon(Icons.arrow_back, color: Colors.white, size: 20),
              ),
              onPressed: () => Navigator.pop(context),
            ),
            title: AnimatedCrossFade(
              firstChild: Text(widget.batchTitle, style: GoogleFonts.lexend(fontSize: 16, fontWeight: FontWeight.w700, color: Colors.white), maxLines: 1, overflow: TextOverflow.ellipsis),
              secondChild: RichText(
                text: TextSpan(
                  children: [
                    TextSpan(text: 'Vidya', style: GoogleFonts.lexend(fontSize: 20, fontWeight: FontWeight.w800, color: Colors.white)),
                    TextSpan(text: 'X', style: GoogleFonts.lexend(fontSize: 20, fontWeight: FontWeight.w900, color: const Color(0xFF0F172A))),
                  ],
                ),
              ),
              crossFadeState: _isCollapsed ? CrossFadeState.showSecond : CrossFadeState.showFirst,
              duration: const Duration(milliseconds: 250),
            ),
            flexibleSpace: FlexibleSpaceBar(
              background: Stack(
                fit: StackFit.expand,
                children: [
                  bannerImage.isNotEmpty
                      ? CachedNetworkImage(imageUrl: bannerImage, fit: BoxFit.cover,   errorWidget: (context, url, error) => _buildGradientBanner())
                      : _buildGradientBanner(),
                  Container(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [Colors.black.withValues(alpha: 0.2), Colors.black.withValues(alpha: 0.75)],
                      ),
                    ),
                  ),
                  Positioned(
                    bottom: 16, left: 16, right: 16,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(widget.batchTitle, style: GoogleFonts.lexend(fontSize: 20, fontWeight: FontWeight.w800, color: Colors.white), maxLines: 2, overflow: TextOverflow.ellipsis),
                        const SizedBox(height: 8),
                        Wrap(
                          spacing: 8,
                          runSpacing: 6,
                          children: [
                            if (instructor.isNotEmpty)
                              _buildInfoChip(Icons.person_outline, instructor),
                            _buildInfoChip(
                              price == '0' ? Icons.verified : Icons.payments_outlined,
                              price == '0' ? '✨ FREE' : '₹$price',
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),

          // ===== ACTION BUTTONS =====
          SliverToBoxAdapter(
            child: AnimatedBuilder(
              animation: _enrollAnimController,
              builder: (context, _) => _buildActionButtons(),
            ),
          ),

          // ===== ABOUT SECTION =====
          if (description.isNotEmpty && !description.contains('<!DOCTYPE'))
            SliverToBoxAdapter(
              child: Container(
                margin: const EdgeInsets.fromLTRB(16, 16, 16, 0),
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: isDark ? const Color(0xFF1E293B) : Colors.white,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: isDark ? Colors.white10 : const Color(0xFFF1F5F9))
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Icon(Icons.info_outline, size: 18, color: _primaryColor),
                        const SizedBox(width: 8),
                        Text('About this Batch', style: GoogleFonts.lexend(fontSize: 14, fontWeight: FontWeight.w700, color: isDark ? Colors.white : const Color(0xFF334155))),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Text(description, style: GoogleFonts.lexend(fontSize: 13, color: isDark ? Colors.white70 : const Color(0xFF64748B), height: 1.5)),
                  ],
                ),
              ),
            ),

          // ===== WHAT YOU'LL GET =====
          SliverToBoxAdapter(child: _buildWhatYouGetSection()),

          // ===== CREDITS =====
          SliverToBoxAdapter(child: _buildCreditsSection()),

          const SliverToBoxAdapter(child: SizedBox(height: 40)),
        ],
      ),
    );
  }

  Widget _buildInfoChip(IconData icon, String text) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.2), borderRadius: BorderRadius.circular(20)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 14, color: Colors.white70),
          const SizedBox(width: 4),
          Flexible(child: Text(text, style: GoogleFonts.lexend(fontSize: 12, fontWeight: FontWeight.w600, color: Colors.white), overflow: TextOverflow.ellipsis)),
        ],
      ),
    );
  }

  // ===== ACTION BUTTONS =====
  Widget _buildActionButtons() {
    final screenWidth = MediaQuery.of(context).size.width;
    final showEnrollBtn = _enrollFadeOut.value > 0.01;

    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
      child: showEnrollBtn
          ? Row(
              children: [
                // Enroll Button
                Expanded(
                  flex: 3,
                  child: GestureDetector(
                    onTap: _isEnrolled || _isEnrolling || _checkingEnrollment ? null : _handleEnroll,
                    child: Container(
                      height: 50,
                      decoration: BoxDecoration(
                        gradient: const LinearGradient(colors: [Color(0xFF4F46E5), Color(0xFF000AC3)]),
                        borderRadius: BorderRadius.circular(14),
                        boxShadow: [BoxShadow(color: _primaryColor.withValues(alpha: 0.3), blurRadius: 12, offset: const Offset(0, 4))],
                      ),
                      child: Center(
                        child: _checkingEnrollment || _isEnrolling
                            ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                            : Row(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  const Icon(Icons.school, color: Colors.white, size: 18),
                                  const SizedBox(width: 6),
                                  Flexible(child: Text('Enroll Free', style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w700, color: Colors.white), maxLines: 1, overflow: TextOverflow.ellipsis)),
                                ],
                              ),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                // Explore Button (smaller)
                Expanded(
                  flex: 2,
                  child: GestureDetector(
                    onTap: _openExplorePage,
                    child: Container(
                      height: 50,
                      decoration: BoxDecoration(
                        color: Theme.of(context).brightness == Brightness.dark ? const Color(0xFF1E293B) : Colors.white,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: Theme.of(context).brightness == Brightness.dark ? Colors.white24 : const Color(0xFFE2E8F0), width: 1.5),
                      ),
                      child: Center(
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            const Icon(Icons.explore_outlined, color: Color(0xFF64748B), size: 18),
                            const SizedBox(width: 6),
                            Text('Explore', style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w600, color: Theme.of(context).brightness == Brightness.dark ? Colors.white : const Color(0xFF334155))),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            )
          : GestureDetector(
              onTap: _openExplorePage,
              child: Container(
                width: screenWidth - 32,
                height: 52,
                decoration: BoxDecoration(
                  gradient: const LinearGradient(colors: [Color(0xFF059669), Color(0xFF10B981)]),
                  borderRadius: BorderRadius.circular(14),
                  boxShadow: [BoxShadow(color: const Color(0xFF059669).withValues(alpha: 0.3), blurRadius: 12, offset: const Offset(0, 4))],
                ),
                child: Center(
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Icon(Icons.rocket_launch, color: Colors.white, size: 20),
                      const SizedBox(width: 8),
                      Text('Explore Batch →', style: GoogleFonts.lexend(fontSize: 15, fontWeight: FontWeight.w700, color: Colors.white)),
                    ],
                  ),
                ),
              ),
            ),
    );
  }

  // ===== WHAT YOU'LL GET =====
  Widget _buildWhatYouGetSection() {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final features = [
      {'icon': Icons.play_circle_fill, 'color': const Color(0xFF3B82F6), 'title': 'Top Quality Lectures', 'desc': 'HD video lectures for your entire journey'},
      {'icon': Icons.live_tv, 'color': const Color(0xFFEF4444), 'title': 'Live Classes', 'desc': 'Interactive live sessions with expert educators'},
      {'icon': Icons.description, 'color': const Color(0xFF10B981), 'title': 'Premium Notes', 'desc': 'Crisp, exam-focused PDF notes for every chapter'},
      {'icon': Icons.assignment, 'color': const Color(0xFFF59E0B), 'title': 'Daily Practice (DPP)', 'desc': 'Daily problems to build consistency & speed'},
      {'icon': Icons.quiz, 'color': const Color(0xFF8B5CF6), 'title': 'Test Series', 'desc': 'Full-length & topic-wise tests with analysis'},
      {'icon': Icons.support_agent, 'color': const Color(0xFFEC4899), 'title': 'Doubt Support', 'desc': 'Get your doubts cleared by subject experts'},
    ];

    return Container(
      margin: const EdgeInsets.fromLTRB(16, 20, 16, 0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(colors: [Color(0xFF4F46E5), Color(0xFF000AC3)]),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: const Icon(Icons.auto_awesome, color: Colors.white, size: 20),
              ),
              const SizedBox(width: 12),
              Text("What You'll Get", style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.w800, color: isDark ? Colors.white : const Color(0xFF0F172A))),
            ],
          ),
          const SizedBox(height: 16),
          ...features.map((f) => _buildFeatureRow(
            f['icon'] as IconData,
            f['color'] as Color,
            f['title'] as String,
            f['desc'] as String,
            isDark,
          )),
        ],
      ),
    );
  }

  Widget _buildFeatureRow(IconData icon, Color color, String title, String desc, bool isDark) {
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: isDark ? const Color(0xFF1E293B) : Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: color.withOpacity(0.12)),
      ),
      child: Row(
        children: [
          Container(
            width: 42, height: 42,
            decoration: BoxDecoration(color: color.withOpacity(0.1), borderRadius: BorderRadius.circular(11)),
            child: Icon(icon, color: color, size: 22),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w700, color: isDark ? Colors.white : const Color(0xFF1E293B))),
                const SizedBox(height: 2),
                Text(desc, style: GoogleFonts.lexend(fontSize: 11, color: isDark ? Colors.white60 : const Color(0xFF94A3B8), height: 1.3)),
              ],
            ),
          ),
          Icon(Icons.check_circle, color: color.withOpacity(0.4), size: 18),
        ],
      ),
    );
  }

  // ===== CREDITS =====
  Widget _buildCreditsSection() {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      margin: const EdgeInsets.fromLTRB(16, 20, 16, 0),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [const Color(0xFF059669).withOpacity(0.08), const Color(0xFF10B981).withOpacity(0.04)],
        ),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFF059669).withOpacity(0.2)),
      ),
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
            decoration: BoxDecoration(
              gradient: const LinearGradient(colors: [Color(0xFF059669), Color(0xFF10B981)]),
              borderRadius: BorderRadius.circular(20),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.verified, color: Colors.white, size: 16),
                const SizedBox(width: 6),
                Text('100% FREE', style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w800, color: Colors.white, letterSpacing: 0.5)),
              ],
            ),
          ),
          const SizedBox(height: 12),
          Text(
            'This app is completely free for everyone.\nNo hidden charges, no subscriptions.',
            textAlign: TextAlign.center,
            style: GoogleFonts.lexend(fontSize: 12, color: isDark ? Colors.white60 : const Color(0xFF64748B), height: 1.5),
          ),
          const SizedBox(height: 14),
          Container(height: 1, color: const Color(0xFF059669).withOpacity(0.12)),
          const SizedBox(height: 14),
          Text('Created with ❤️ by', style: GoogleFonts.lexend(fontSize: 11, color: isDark ? Colors.white38 : const Color(0xFF94A3B8))),
          const SizedBox(height: 4),
          Text('Bhavishy Gurjar', style: GoogleFonts.lexend(fontSize: 15, fontWeight: FontWeight.w800, color: isDark ? Colors.white : const Color(0xFF0F172A))),
          Text('Full Stack App Developer', style: GoogleFonts.lexend(fontSize: 12, fontWeight: FontWeight.w500, color: _primaryColor)),
        ],
      ),
    );
  }

  Widget _buildGradientBanner() {
    return Container(
      decoration: const BoxDecoration(gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFF4F46E5), _primaryColor])),
      child: Center(child: Icon(Icons.play_lesson, size: 64, color: Colors.white.withValues(alpha: 0.3))),
    );
  }
}
