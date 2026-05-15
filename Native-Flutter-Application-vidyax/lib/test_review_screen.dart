import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:flutter_widget_from_html/flutter_widget_from_html.dart';
import 'package:youtube_player_flutter/youtube_player_flutter.dart';

class TestReviewScreen extends StatefulWidget {
  final List<dynamic> sections;
  final Map<String, String> selectedOptions;
  final String testName;

  const TestReviewScreen({
    super.key,
    required this.sections,
    required this.selectedOptions,
    required this.testName,
  });

  @override
  State<TestReviewScreen> createState() => _TestReviewScreenState();
}

class _TestReviewScreenState extends State<TestReviewScreen> {
  int _currentSectionIndex = 0;
  int _currentQuestionIndex = 0;
  final GlobalKey<ScaffoldState> _scaffoldKey = GlobalKey<ScaffoldState>();

  YoutubePlayerController? _youtubeController;

  @override
  void dispose() {
    _youtubeController?.dispose();
    super.dispose();
  }

  Map<String, dynamic>? get _currentQuestion {
    if (widget.sections.isEmpty) return null;
    if (_currentSectionIndex >= widget.sections.length) return null;
    final questionsRaw = widget.sections[_currentSectionIndex]['questions'];
    if (questionsRaw is! List || questionsRaw.isEmpty) return null;
    if (_currentQuestionIndex >= questionsRaw.length) return null;
    return questionsRaw[_currentQuestionIndex] as Map<String, dynamic>;
  }

  void _goToQuestion(int sectionIdx, int qIdx) {
    setState(() {
      _currentSectionIndex = sectionIdx;
      _currentQuestionIndex = qIdx;

      // Reset YouTube controller
      _youtubeController?.dispose();
      _youtubeController = null;
      _initYoutubePlayer();
    });
  }

  void _initYoutubePlayer() {
    final q = _currentQuestion;
    if (q == null) return;

    final solutionsDesc = q['solutionDescription'];
    if (solutionsDesc is List && solutionsDesc.isNotEmpty) {
      final desc = solutionsDesc[0];
      if (desc['videoType'] == 'youtube' && desc['videoDetails'] != null) {
        final embedCode = desc['videoDetails']['embedCode']?.toString() ?? '';
        final videoId = YoutubePlayer.convertUrlToId(embedCode);

        if (videoId != null) {
          _youtubeController = YoutubePlayerController(
            initialVideoId: videoId,
            flags: const YoutubePlayerFlags(autoPlay: false, mute: false),
          );
        }
      }
    }
  }

  @override
  void initState() {
    super.initState();
    _initYoutubePlayer();
  }

  String _buildContentHtml(Map<String, dynamic> data) {
    String html = '';

    if (data['texts'] is Map && data['texts']['en'] != null) {
      html += data['texts']['en'].toString();
    } else if (data['question'] != null && data['question'] is String) {
      html += data['question'].toString();
    } else if (data['name'] != null && data['name'] is String) {
      html += data['name'].toString();
    } else if (data['value'] != null && data['value'] is String) {
      html += data['value'].toString();
    }

    if (data['imageIds'] is Map && data['imageIds']['en'] is Map) {
      final img = data['imageIds']['en'];
      final baseUrl = img['baseUrl']?.toString() ?? '';
      final key = img['key']?.toString() ?? '';
      if (baseUrl.isNotEmpty && key.isNotEmpty) {
        html +=
            '<img src="$baseUrl$key" style="max-width: 100%; height: auto;" />';
      }
    }

    return html;
  }

  Color _getOptionColor(
    BuildContext context,
    String optionId,
    List<dynamic>? correctSolutions,
    String? selectedOptionId,
  ) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    bool isCorrectOption =
        correctSolutions != null &&
        correctSolutions.map((e) => e.toString()).contains(optionId);
    bool isSelectedOption = optionId == selectedOptionId;

    if (isCorrectOption) {
      return Colors.green.withValues(alpha: 0.1);
    } else if (isSelectedOption) {
      return Colors.red.withValues(alpha: 0.1);
    }
    return isDark ? const Color(0xFF1E293B) : Colors.white;
  }

  Color _getOptionBorderColor(
    BuildContext context,
    String optionId,
    List<dynamic>? correctSolutions,
    String? selectedOptionId,
  ) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    bool isCorrectOption =
        correctSolutions != null &&
        correctSolutions.map((e) => e.toString()).contains(optionId);
    bool isSelectedOption = optionId == selectedOptionId;

    if (isCorrectOption) {
      return Colors.green;
    } else if (isSelectedOption) {
      return Colors.red;
    }
    return isDark ? Colors.white10 : Colors.grey.shade200;
  }

  Widget _buildQuestionPalette() {
    if (widget.sections.isEmpty) return const Drawer();
    final questionsRaw = widget.sections[_currentSectionIndex]['questions'];
    final questions = questionsRaw is List ? questionsRaw : [];
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = isDark ? const Color(0xFF1E293B) : Colors.white;
    final slate900 = isDark ? Colors.white : const Color(0xFF0F172A);

    return Drawer(
      backgroundColor: cardBg,
      child: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.all(16.0),
              child: Text(
                'Review Palette',
                style: GoogleFonts.lexend(
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                  color: slate900,
                ),
              ),
            ),
            const Divider(),
            Expanded(
              child: GridView.builder(
                padding: const EdgeInsets.all(16),
                gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 4,
                  crossAxisSpacing: 8,
                  mainAxisSpacing: 8,
                ),
                itemCount: questions.length,
                itemBuilder: (context, index) {
                  final q = questions[index];
                  final qId = q['_id']?.toString() ?? '';
                  final selectedOptionId = widget.selectedOptions[qId];
                  final solutions = q['solutions'] as List?;

                  bool isCorrect = false;
                  bool isAttempted = selectedOptionId != null;
                  if (solutions != null &&
                      solutions.isNotEmpty &&
                      selectedOptionId != null) {
                    isCorrect = solutions
                        .map((e) => e.toString())
                        .contains(selectedOptionId);
                  }

                  Color bgColor = Colors.grey.shade300;
                  Color textColor = Colors.black87;

                  if (isAttempted) {
                    if (isCorrect) {
                      bgColor = Colors.green;
                      textColor = Colors.white;
                    } else {
                      bgColor = Colors.red;
                      textColor = Colors.white;
                    }
                  } else {
                    bgColor = Colors.white;
                    textColor = Colors.black87;
                  }

                  return InkWell(
                    onTap: () {
                      Navigator.pop(context); // close drawer
                      _goToQuestion(_currentSectionIndex, index);
                    },
                    child: Container(
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: bgColor,
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(
                          color: isAttempted
                              ? Colors.transparent
                              : Colors.grey.shade400,
                        ),
                      ),
                      child: Text(
                        '${index + 1}',
                        style: GoogleFonts.lexend(
                          fontWeight: FontWeight.bold,
                          color: textColor,
                        ),
                      ),
                    ),
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final q = _currentQuestion;
    final qId = q?['_id']?.toString();
    final selectedOptionId = qId != null ? widget.selectedOptions[qId] : null;
    final correctSolutions = q?['solutions'] as List?;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bgColor = isDark ? const Color(0xFF0F172A) : const Color(0xFFF5F7FA);
    final cardBg = isDark ? const Color(0xFF1E293B) : Colors.white;
    final slate900 = isDark ? Colors.white : const Color(0xFF0F172A);

    return Scaffold(
      key: _scaffoldKey,
      backgroundColor: bgColor,
      appBar: AppBar(
        title: Text(
          widget.testName,
          style: GoogleFonts.lexend(
            fontSize: 16,
            fontWeight: FontWeight.bold,
            color: slate900,
          ),
        ),
        backgroundColor: cardBg,
        elevation: 0,
        iconTheme: IconThemeData(color: slate900),
        actions: [
          IconButton(
            icon: const Icon(Icons.grid_view_rounded),
            onPressed: () => _scaffoldKey.currentState?.openEndDrawer(),
          ),
        ],
      ),
      endDrawer: _buildQuestionPalette(),
      body: Column(
        children: [
          // Sections Bar
          Container(
            height: 48,
            color: cardBg,
            child: ListView.builder(
              scrollDirection: Axis.horizontal,
              itemCount: widget.sections.length,
              itemBuilder: (context, index) {
                final isSelected = index == _currentSectionIndex;
                final sectionName =
                    widget.sections[index]['name'] ?? 'Section ${index + 1}';
                return InkWell(
                  onTap: () {
                    _goToQuestion(index, 0);
                  },
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      border: Border(
                        bottom: BorderSide(
                          color: isSelected
                              ? const Color(0xFF000AC3)
                              : Colors.transparent,
                          width: 3,
                        ),
                      ),
                    ),
                    child: Text(
                      sectionName,
                      style: GoogleFonts.lexend(
                        fontWeight: isSelected
                            ? FontWeight.bold
                            : FontWeight.normal,
                        color: isSelected
                            ? const Color(0xFF000AC3)
                            : (isDark ? Colors.white70 : Colors.grey.shade600),
                      ),
                    ),
                  ),
                );
              },
            ),
          ),

          Expanded(
            child: q == null
                ? const Center(child: Text('No question data'))
                : SingleChildScrollView(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              'Question ${_currentQuestionIndex + 1}',
                              style: GoogleFonts.lexend(
                                fontSize: 18,
                                fontWeight: FontWeight.bold,
                                color: slate900,
                              ),
                            ),
                            Row(
                              children: [
                                if (q['positiveMarks'] != null ||
                                    q['marks'] != null)
                                  Text(
                                    '+${q['positiveMarks'] ?? q['marks']} marks',
                                    style: GoogleFonts.lexend(
                                      color: Colors.green,
                                      fontSize: 12,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                if (q['negativeMarks'] != null) ...[
                                  const SizedBox(width: 8),
                                  Text(
                                    '-${q['negativeMarks']} marks',
                                    style: GoogleFonts.lexend(
                                      color: Colors.red,
                                      fontSize: 12,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                ],
                              ],
                            ),
                          ],
                        ),
                        const SizedBox(height: 16),

                        // Question HTML
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.all(16),
                          decoration: BoxDecoration(
                            color: cardBg,
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(
                              color: isDark
                                  ? Colors.white10
                                  : Colors.grey.shade200,
                            ),
                          ),
                          child: HtmlWidget(
                            _buildContentHtml(q),
                            textStyle: GoogleFonts.lexend(
                              fontSize: 16,
                              color: slate900,
                            ),
                          ),
                        ),

                        const SizedBox(height: 24),

                        // Options
                        if ((q['options'] ?? q['choices']) is List)
                          ...(((q['options'] ?? q['choices']) as List).map((
                            choice,
                          ) {
                            final cId = choice['_id']?.toString() ?? '';
                            final isSelectedOption = cId == selectedOptionId;
                            final isCorrectOption =
                                correctSolutions != null &&
                                correctSolutions
                                    .map((e) => e.toString())
                                    .contains(cId);

                            return Container(
                              margin: const EdgeInsets.only(bottom: 12),
                              padding: const EdgeInsets.all(16),
                              decoration: BoxDecoration(
                                color: _getOptionColor(
                                  context,
                                  cId,
                                  correctSolutions,
                                  selectedOptionId,
                                ),
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(
                                  color: _getOptionBorderColor(
                                    context,
                                    cId,
                                    correctSolutions,
                                    selectedOptionId,
                                  ),
                                  width: isSelectedOption || isCorrectOption
                                      ? 2
                                      : 1,
                                ),
                              ),
                              child: Row(
                                children: [
                                  Container(
                                    width: 24,
                                    height: 24,
                                    decoration: BoxDecoration(
                                      shape: BoxShape.circle,
                                      border: Border.all(
                                        color: _getOptionBorderColor(
                                          context,
                                          cId,
                                          correctSolutions,
                                          selectedOptionId,
                                        ),
                                      ),
                                      color:
                                          (isSelectedOption || isCorrectOption)
                                          ? _getOptionBorderColor(
                                              context,
                                              cId,
                                              correctSolutions,
                                              selectedOptionId,
                                            )
                                          : Colors.transparent,
                                    ),
                                    child: isCorrectOption
                                        ? const Icon(
                                            Icons.check,
                                            size: 16,
                                            color: Colors.white,
                                          )
                                        : (isSelectedOption
                                              ? const Icon(
                                                  Icons.close,
                                                  size: 16,
                                                  color: Colors.white,
                                                )
                                              : null),
                                  ),
                                  const SizedBox(width: 16),
                                  Expanded(
                                    child: HtmlWidget(
                                      _buildContentHtml(choice),
                                      textStyle: GoogleFonts.lexend(
                                        fontSize: 15,
                                        color: slate900,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            );
                          })),

                        const SizedBox(height: 32),
                        const Divider(),
                        const SizedBox(height: 16),

                        // Solution Section
                        Text(
                          'Solution',
                          style: GoogleFonts.lexend(
                            fontSize: 20,
                            fontWeight: FontWeight.bold,
                            color: slate900,
                          ),
                        ),
                        const SizedBox(height: 16),

                        if (q['solutionDescription'] is List &&
                            (q['solutionDescription'] as List).isNotEmpty)
                          ...((q['solutionDescription'] as List).map((desc) {
                            return Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                if (desc['imageIds'] != null)
                                  HtmlWidget(
                                    _buildContentHtml(desc),
                                    textStyle: GoogleFonts.lexend(
                                      fontSize: 15,
                                      color: slate900,
                                    ),
                                  ),

                                const SizedBox(height: 16),

                                if (_youtubeController != null &&
                                    desc['videoType'] == 'youtube')
                                  Container(
                                    decoration: BoxDecoration(
                                      borderRadius: BorderRadius.circular(12),
                                      boxShadow: [
                                        BoxShadow(
                                          color: Colors.black.withValues(
                                            alpha: 0.1,
                                          ),
                                          blurRadius: 10,
                                        ),
                                      ],
                                    ),
                                    clipBehavior: Clip.antiAlias,
                                    child: YoutubePlayer(
                                      controller: _youtubeController!,
                                      showVideoProgressIndicator: true,
                                    ),
                                  ),
                              ],
                            );
                          }))
                        else
                          Text(
                            'No solution provided for this question.',
                            style: GoogleFonts.lexend(
                              color: Colors.grey.shade600,
                            ),
                          ),

                        const SizedBox(height: 32),
                      ],
                    ),
                  ),
          ),

          // Bottom Navigation
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: cardBg,
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.05),
                  blurRadius: 10,
                  offset: const Offset(0, -5),
                ),
              ],
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                OutlinedButton(
                  onPressed:
                      (_currentSectionIndex == 0 && _currentQuestionIndex == 0)
                      ? null
                      : () {
                          if (_currentQuestionIndex > 0) {
                            _goToQuestion(
                              _currentSectionIndex,
                              _currentQuestionIndex - 1,
                            );
                          } else if (_currentSectionIndex > 0) {
                            final prevSectionQs =
                                widget.sections[_currentSectionIndex -
                                        1]['questions']
                                    as List;
                            _goToQuestion(
                              _currentSectionIndex - 1,
                              prevSectionQs.length - 1,
                            );
                          }
                        },
                  style: OutlinedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 24,
                      vertical: 12,
                    ),
                  ),
                  child: Text('Previous', style: GoogleFonts.lexend()),
                ),

                ElevatedButton(
                  onPressed: () {
                    final questionsRaw =
                        widget.sections[_currentSectionIndex]['questions'];
                    final questions = questionsRaw is List ? questionsRaw : [];

                    if (_currentQuestionIndex < questions.length - 1) {
                      _goToQuestion(
                        _currentSectionIndex,
                        _currentQuestionIndex + 1,
                      );
                    } else if (_currentSectionIndex <
                        widget.sections.length - 1) {
                      _goToQuestion(_currentSectionIndex + 1, 0);
                    } else {
                      Navigator.pop(context); // Pop Review Screen
                      Navigator.pop(context); // Pop Result Screen
                    }
                  },
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF000AC3),
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 32,
                      vertical: 12,
                    ),
                  ),
                  child: Text(
                    (_currentSectionIndex == widget.sections.length - 1 &&
                            _currentQuestionIndex ==
                                (widget.sections[_currentSectionIndex]['questions']
                                            as List)
                                        .length -
                                    1)
                        ? 'Finish Review'
                        : 'Next',
                    style: GoogleFonts.lexend(fontWeight: FontWeight.bold),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
