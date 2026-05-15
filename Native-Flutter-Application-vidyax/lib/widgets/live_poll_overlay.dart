import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../mqtt_service.dart';

class LivePollOverlay extends StatefulWidget {
  final Stream<PollEvent> pollStream;

  const LivePollOverlay({super.key, required this.pollStream});

  @override
  State<LivePollOverlay> createState() => _LivePollOverlayState();
}

class _LivePollOverlayState extends State<LivePollOverlay> with SingleTickerProviderStateMixin {
  PollEvent? _currentPoll;
  String? _selectedOption;
  bool _isVisible = false;
  
  late AnimationController _animController;
  late Animation<Offset> _slideAnim;
  late Animation<double> _scaleAnim;

  @override
  void initState() {
    super.initState();
    _animController = AnimationController(vsync: this, duration: const Duration(milliseconds: 500));
    _slideAnim = Tween<Offset>(begin: const Offset(1.5, 0), end: Offset.zero).animate(CurvedAnimation(parent: _animController, curve: Curves.easeOutBack));
    _scaleAnim = Tween<double>(begin: 0.8, end: 1.0).animate(CurvedAnimation(parent: _animController, curve: Curves.easeOutBack));

    widget.pollStream.listen((poll) {
      if (!mounted) return;
      setState(() {
        if (!poll.isResult) {
          // New poll started
          _currentPoll = poll;
          _selectedOption = null;
          _isVisible = true;
          _animController.forward(from: 0);
        } else {
          // Poll ended / Results
          if (_currentPoll != null && _currentPoll!.id == poll.id) {
             _currentPoll = poll; // Update with results
             // Auto-hide after 10 seconds of showing results
             Future.delayed(const Duration(seconds: 10), () {
               if (mounted && _currentPoll?.id == poll.id) {
                 _hidePoll();
               }
             });
          }
        }
      });
    });
  }

  void _hidePoll() {
    _animController.reverse().then((_) {
      if (mounted) setState(() => _isVisible = false);
    });
  }

  @override
  void dispose() {
    _animController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (!_isVisible || _currentPoll == null) return const SizedBox.shrink();

    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bgColor = (isDark ? const Color(0xFF1E293B) : const Color(0xFF0F172A)).withValues(alpha: 0.9);
    final borderColor = (isDark ? Colors.white : Colors.white).withValues(alpha: 0.15);

    return Positioned(
      top: 16,
      right: 16,
      width: 300,
      child: SlideTransition(
        position: _slideAnim,
        child: ScaleTransition(
          scale: _scaleAnim,
          child: Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: bgColor,
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: borderColor),
              boxShadow: [
                BoxShadow(color: Colors.black.withValues(alpha: 0.3), blurRadius: 20, offset: const Offset(0, 10)),
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                // Header
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(
                        color: _currentPoll!.isResult ? Colors.blueAccent.withValues(alpha: 0.2) : Colors.redAccent.withValues(alpha: 0.2),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Row(
                        children: [
                          Icon(
                            _currentPoll!.isResult ? Icons.analytics_rounded : Icons.sensors_rounded, 
                            color: _currentPoll!.isResult ? Colors.blueAccent : Colors.redAccent, 
                            size: 14
                          ),
                          const SizedBox(width: 4),
                          Text(
                            _currentPoll!.isResult ? 'Poll Results' : 'Live Poll',
                            style: GoogleFonts.lexend(fontSize: 11, fontWeight: FontWeight.w700, color: _currentPoll!.isResult ? Colors.blueAccent : Colors.redAccent),
                          ),
                        ],
                      ),
                    ),
                    const Spacer(),
                    IconButton(
                      icon: const Icon(Icons.close_rounded, color: Colors.white54, size: 18),
                      padding: EdgeInsets.zero,
                      constraints: const BoxConstraints(),
                      onPressed: _hidePoll,
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                
                // Question
                Text(
                  _currentPoll!.question,
                  style: GoogleFonts.lexend(fontSize: 14, fontWeight: FontWeight.w600, color: Colors.white),
                ),
                const SizedBox(height: 16),
                
                // Options
                ..._currentPoll!.options.map((option) => _buildOption(option)),
                
                if (_selectedOption != null && !_currentPoll!.isResult)
                  Padding(
                    padding: const EdgeInsets.only(top: 12),
                    child: Center(
                      child: Text('Vote Submitted! Waiting for results...', 
                        style: GoogleFonts.lexend(fontSize: 11, color: Colors.amber, fontWeight: FontWeight.w500)),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildOption(String option) {
    final isSelected = _selectedOption == option;
    final isResult = _currentPoll!.isResult;
    final isCorrect = isResult && _currentPoll!.correctAnswer == option;
    final isWrong = isResult && isSelected && !isCorrect;
    
    double percentage = 0.0;
    if (isResult && _currentPoll!.results != null) {
      percentage = _currentPoll!.results![option] ?? 0.0;
    }

    Color bgColor = Colors.white.withValues(alpha: 0.05);
    Color borderColor = Colors.white.withValues(alpha: 0.1);
    Color textColor = Colors.white70;

    if (isResult) {
      if (isCorrect) {
        bgColor = Colors.green.withValues(alpha: 0.2);
        borderColor = Colors.green;
        textColor = Colors.greenAccent;
      } else if (isWrong) {
        bgColor = Colors.red.withValues(alpha: 0.2);
        borderColor = Colors.redAccent;
        textColor = Colors.redAccent;
      }
    } else if (isSelected) {
      bgColor = Colors.blueAccent.withValues(alpha: 0.2);
      borderColor = Colors.blueAccent;
      textColor = Colors.blueAccent;
    }

    return GestureDetector(
      onTap: () {
        if (!isResult && _selectedOption == null) {
          setState(() => _selectedOption = option);
          // Haptic feedback could be added here
        }
      },
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 300),
        margin: const EdgeInsets.only(bottom: 8),
        width: double.infinity,
        decoration: BoxDecoration(
          color: bgColor,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: borderColor, width: 1.5),
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(10.5),
          child: Stack(
            children: [
              // Percentage Bar
              if (isResult)
                AnimatedContainer(
                  duration: const Duration(milliseconds: 800),
                  curve: Curves.easeOutCubic,
                  width: 300 * (percentage / 100), // Max width approx 300
                  height: 44, // Match typical button height
                  color: isCorrect ? Colors.green.withValues(alpha: 0.2) : Colors.white.withValues(alpha: 0.1),
                ),
              // Content
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                child: Row(
                  children: [
                    Container(
                      width: 24,
                      height: 24,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: isSelected || isCorrect ? borderColor : Colors.white.withValues(alpha: 0.1),
                      ),
                      child: Center(
                        child: isResult && isCorrect
                          ? const Icon(Icons.check_rounded, size: 14, color: Colors.white)
                          : isResult && isWrong
                            ? const Icon(Icons.close_rounded, size: 14, color: Colors.white)
                            : Text(option[0].toUpperCase(), style: GoogleFonts.lexend(fontSize: 12, fontWeight: FontWeight.bold, color: isSelected ? Colors.white : Colors.white54)),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        option,
                        style: GoogleFonts.lexend(
                          fontSize: 14,
                          fontWeight: isSelected || isCorrect ? FontWeight.w600 : FontWeight.w500,
                          color: textColor,
                        ),
                      ),
                    ),
                    if (isResult)
                      Text('${percentage.toStringAsFixed(1)}%', 
                        style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.bold, color: Colors.white)),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
