import 'dart:async';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import 'dart:convert';
import 'package:flutter_widget_from_html/flutter_widget_from_html.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'test_result_screen.dart';
import 'api_service.dart';

class TestExecutionScreen extends StatefulWidget {
  final String testId;
  final String testName;
  final String batchId;
  final String? appId;
  final int maxDuration; // in minutes 
  final String source;
  final String? batchScheduleId;
  final String? subjectId;

  const TestExecutionScreen({
    super.key,
    required this.testId,
    required this.testName,
    required this.batchId,
    this.appId,
    this.maxDuration = 60,
    this.source = 'batch',
    this.batchScheduleId,
    this.subjectId,
  });

  @override
  State<TestExecutionScreen> createState() => _TestExecutionScreenState();
}

class _TestExecutionScreenState extends State<TestExecutionScreen> {
  bool _isLoading = true;
  String? _error;
  
  Map<String, dynamic>? _testData;
  List<dynamic> _sections = [];
  
  int _currentSectionIndex = 0;
  int _currentQuestionIndex = 0;
  
  // Status tracking: key is questionId, value is status string
  // statuses: 'unvisited', 'answered', 'unanswered', 'marked', 'answered_marked'
  Map<String, String> _questionStatus = {};
  
  // Selected option tracking: key is questionId, value is optionId
  Map<String, String> _selectedOptions = {};
  
  late Timer _timer;
  int _remainingSeconds = 0;

  @override
  void initState() {
    super.initState();
    _remainingSeconds = widget.maxDuration * 60;
    _startTimer();
    _fetchTestJson();
  }
  
  void _startTimer() {
    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (_remainingSeconds > 0) {
        setState(() {
          _remainingSeconds--;
        });
      } else {
        _timer.cancel();
        _submitTest();
      }
    });
  }

  @override
  void dispose() {
    _timer.cancel();
    super.dispose();
  }

  Future<void> _fetchTestJson() async {
    try {
      if (widget.appId == null) throw Exception('App ID missing');
      
      final res = await ApiService.proxyFetch(widget.appId!, 'testJson', {
        'batchId': widget.batchId,
        'testName': widget.testName.replaceAll(' ', '-'),
        'testId': widget.testId,
        'source': widget.source,
        'batchScheduleId': widget.batchScheduleId ?? '',
        'subjectId': widget.subjectId ?? '',
      });
      
      if (res is Map) {
        final data = res['data'];
        if (data is Map) {
          Map<String, dynamic> actualData = Map<String, dynamic>.from(data);
          // PW API sometimes nests the actual data inside another 'data' object
          if (actualData.containsKey('data') && actualData['data'] is Map) {
             actualData = Map<String, dynamic>.from(actualData['data']);
          }
          
          _testData = actualData;
          if (_testData!['sections'] is List) {
            final rawSections = _testData!['sections'] as List;
            final rawQuestions = (_testData!['questions'] is List) ? _testData!['questions'] as List : [];
            
            _sections = rawSections.map((s) {
              final secObj = s is Map ? s : {};
              String sId = '';
              String sName = '';
              
              if (secObj['sectionId'] is Map) {
                sId = secObj['sectionId']['_id']?.toString() ?? '';
                sName = secObj['sectionId']['name']?.toString() ?? '';
              } else {
                sId = secObj['_id']?.toString() ?? '';
                sName = secObj['name']?.toString() ?? '';
              }
              
              final sectionQs = rawQuestions.where((qItem) {
                if (qItem is Map && qItem['question'] is Map) {
                   return qItem['question']['sectionId']?.toString() == sId;
                } else if (qItem is Map) {
                   return qItem['sectionId']?.toString() == sId;
                }
                return false;
              }).map((qItem) {
                 if (qItem is Map && qItem['question'] is Map) return qItem['question'];
                 return qItem;
              }).toList();
              
              return {
                '_id': sId,
                'name': sName,
                'questions': sectionQs,
              };
            }).toList();
            
            _initQuestionStatuses();
          }
        }
      }
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  void _initQuestionStatuses() {
    for (var section in _sections) {
      if (section['questions'] is List) {
        for (var q in section['questions']) {
          final qId = q['_id']?.toString();
          if (qId != null) {
            _questionStatus[qId] = 'unvisited';
          }
        }
      }
    }
    // Set first question to unanswered instead of unvisited
    if (_sections.isNotEmpty && _sections[0]['questions'] is List && _sections[0]['questions'].isNotEmpty) {
      final firstQId = _sections[0]['questions'][0]['_id']?.toString();
      if (firstQId != null) {
        _questionStatus[firstQId] = 'unanswered';
      }
    }
  }

  String _formatTime(int seconds) {
    int h = seconds ~/ 3600;
    int m = (seconds % 3600) ~/ 60;
    int s = seconds % 60;
    if (h > 0) {
      return '${h.toString().padLeft(2, '0')}:${m.toString().padLeft(2, '0')}:${s.toString().padLeft(2, '0')}';
    }
    return '${m.toString().padLeft(2, '0')}:${s.toString().padLeft(2, '0')}';
  }

  Map<String, dynamic>? get _currentQuestion {
    if (_sections.isEmpty) return null;
    if (_currentSectionIndex >= _sections.length) return null;
    final questionsRaw = _sections[_currentSectionIndex]['questions'];
    if (questionsRaw is! List || questionsRaw.isEmpty) return null;
    if (_currentQuestionIndex >= questionsRaw.length) return null;
    return questionsRaw[_currentQuestionIndex] as Map<String, dynamic>;
  }

  void _goToQuestion(int sectionIdx, int qIdx) {
    setState(() {
      _currentSectionIndex = sectionIdx;
      _currentQuestionIndex = qIdx;
      
      final qId = _currentQuestion?['_id']?.toString();
      if (qId != null && _questionStatus[qId] == 'unvisited') {
        _questionStatus[qId] = 'unanswered';
      }
    });
  }

  void _saveAndNext() {
    final qId = _currentQuestion?['_id']?.toString();
    if (qId != null) {
      if (_selectedOptions.containsKey(qId)) {
        _questionStatus[qId] = 'answered';
      } else {
        _questionStatus[qId] = 'unanswered';
      }
    }
    _moveToNext();
  }

  void _markForReview() {
    final qId = _currentQuestion?['_id']?.toString();
    if (qId != null) {
      if (_selectedOptions.containsKey(qId)) {
        _questionStatus[qId] = 'answered_marked';
      } else {
        _questionStatus[qId] = 'marked';
      }
    }
    _moveToNext();
  }

  void _clearResponse() {
    final qId = _currentQuestion?['_id']?.toString();
    if (qId != null) {
      setState(() {
        _selectedOptions.remove(qId);
      });
    }
  }

  void _moveToNext() {
    if (_sections.isEmpty) return;
    final questionsRaw = _sections[_currentSectionIndex]['questions'];
    final questions = questionsRaw is List ? questionsRaw : [];
    
    if (_currentQuestionIndex < questions.length - 1) {
      _goToQuestion(_currentSectionIndex, _currentQuestionIndex + 1);
    } else if (_currentSectionIndex < _sections.length - 1) {
      _goToQuestion(_currentSectionIndex + 1, 0);
    } else {
      // Reached the end, maybe show palette
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('You have reached the end of the test. Please review from the palette or submit.')));
    }
  }

  void _submitTest() async {
    _timer.cancel();
    
    // Evaluate locally
    int correctCount = 0;
    int incorrectCount = 0;
    int unattemptedCount = 0;
    double totalScore = 0;
    double maxScore = 0;
    
    for (var section in _sections) {
      if (section['questions'] is List) {
        for (var q in section['questions']) {
          final qId = q['_id']?.toString();
          if (qId == null) continue;
          
          double positiveMarks = double.tryParse(q['positiveMarks']?.toString() ?? '4') ?? 4.0;
          double negativeMarks = double.tryParse(q['negativeMarks']?.toString() ?? '1') ?? 1.0;
          
          maxScore += positiveMarks;
          
          if (!_selectedOptions.containsKey(qId)) {
            unattemptedCount++;
            continue;
          }
          
          final selectedOptionId = _selectedOptions[qId];
          final solutions = q['solutions'] as List?;
          
          bool isCorrect = false;
          if (solutions != null && solutions.isNotEmpty) {
            isCorrect = solutions.map((e) => e.toString()).contains(selectedOptionId);
          }
          
          if (isCorrect) {
            correctCount++;
            totalScore += positiveMarks;
          } else {
            incorrectCount++;
            totalScore -= negativeMarks;
          }
        }
      }
    }

    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool('attempted_${widget.testId}', true);
    await prefs.setDouble('score_${widget.testId}', totalScore);
    await prefs.setDouble('max_score_${widget.testId}', maxScore);

    if (!mounted) return;

    Navigator.pushReplacement(
      context,
      MaterialPageRoute(
        builder: (context) => TestResultScreen(
          sections: _sections,
          selectedOptions: _selectedOptions,
          correctCount: correctCount,
          incorrectCount: incorrectCount,
          unattemptedCount: unattemptedCount,
          totalScore: totalScore,
          maxScore: maxScore,
          testName: widget.testName,
        ),
      ),
    );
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
        html += '<img src="$baseUrl$key" style="max-width: 100%; height: auto;" />';
      }
    }
    
    return html;
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final slate900 = isDark ? Colors.white : const Color(0xFF0F172A);
    final slate800 = isDark ? Colors.white : const Color(0xFF1E293B);
    final slate500 = isDark ? Colors.white70 : const Color(0xFF64748B);
    final cardBg = isDark ? const Color(0xFF1E293B) : Colors.white;
    final slate50 = isDark ? const Color(0xFF0F172A) : const Color(0xFFF8FAFC);
    final dividerColor = isDark ? Colors.white10 : const Color(0xFFF1F5F9);

    if (_isLoading) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }

    if (_error != null || _sections.isEmpty) {
      return Scaffold(
        appBar: AppBar(title: Text(widget.testName, style: GoogleFonts.lexend(fontSize: 16))),
        body: Center(child: Text(_error ?? 'No questions found.', style: GoogleFonts.lexend(color: Colors.red))),
      );
    }

    final q = _currentQuestion;
    final qId = q?['_id']?.toString();

    return Scaffold(
      backgroundColor: slate50,
      appBar: AppBar(
        elevation: 1,
        title: Text(widget.testName, style: GoogleFonts.lexend(fontSize: 16, color: slate900, fontWeight: FontWeight.bold)),
        iconTheme: IconThemeData(color: slate900),
        actions: [
          Container(
            margin: const EdgeInsets.only(right: 16),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
            decoration: BoxDecoration(
              color: const Color(0xFF000AC3).withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(20),
            ),
            child: Row(
              children: [
                const Icon(Icons.timer_outlined, size: 16, color: Color(0xFF000AC3)),
                const SizedBox(width: 4),
                Text(_formatTime(_remainingSeconds), style: GoogleFonts.lexend(fontWeight: FontWeight.bold, color: const Color(0xFF000AC3))),
              ],
            ),
          ),
          ElevatedButton(
            onPressed: () {
              showDialog(
                context: context,
                builder: (context) => AlertDialog(
                  title: Text('Submit Test', style: GoogleFonts.lexend(fontWeight: FontWeight.bold)),
                  content: Text('Are you sure you want to submit the test? You will not be able to change your answers later.', style: GoogleFonts.lexend()),
                  actions: [
                    TextButton(
                      onPressed: () => Navigator.pop(context),
                      child: Text('Cancel', style: GoogleFonts.lexend(color: Colors.grey.shade700)),
                    ),
                    ElevatedButton(
                      onPressed: () {
                        Navigator.pop(context);
                        _submitTest();
                      },
                      style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF000AC3), foregroundColor: Colors.white),
                      child: Text('Submit', style: GoogleFonts.lexend()),
                    )
                  ],
                )
              );
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFF000AC3),
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
            ),
            child: Text('Submit', style: GoogleFonts.lexend(fontWeight: FontWeight.bold)),
          ),
          const SizedBox(width: 16),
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
              itemCount: _sections.length,
              itemBuilder: (context, index) {
                final isSelected = index == _currentSectionIndex;
                final sectionName = _sections[index]['name'] ?? 'Section ${index+1}';
                return InkWell(
                  onTap: () {
                    _goToQuestion(index, 0);
                  },
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      border: Border(
                        bottom: BorderSide(color: isSelected ? const Color(0xFF000AC3) : Colors.transparent, width: 3)
                      )
                    ),
                    child: Text(
                      sectionName,
                      style: GoogleFonts.lexend(
                        fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
                        color: isSelected ? const Color(0xFF000AC3) : Colors.grey.shade600
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
          
          Expanded(
            child: q == null ? const Center(child: Text('No question data')) : SingleChildScrollView(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text('Question ${_currentQuestionIndex + 1}', style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.bold, color: Colors.black87)),
                      Row(
                        children: [
                          if (q['positiveMarks'] != null || q['marks'] != null) 
                            Text('+${q['positiveMarks'] ?? q['marks']} marks', style: GoogleFonts.lexend(color: Colors.green, fontSize: 12, fontWeight: FontWeight.bold)),
                          if (q['negativeMarks'] != null) ...[
                            const SizedBox(width: 8),
                            Text('-${q['negativeMarks']} marks', style: GoogleFonts.lexend(color: Colors.red, fontSize: 12, fontWeight: FontWeight.bold)),
                          ]
                        ],
                      )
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
                      border: Border.all(color: dividerColor),
                    ),
                    child: HtmlWidget(
                      _buildContentHtml(q),
                      textStyle: GoogleFonts.lexend(fontSize: 16, color: isDark ? Colors.white : Colors.black87),
                    ),
                  ),
                  
                  const SizedBox(height: 24),
                  
                  // Options
                  if ((q['options'] ?? q['choices']) is List)
                    ...(((q['options'] ?? q['choices']) as List).map((choice) {
                      final cId = choice['_id']?.toString();
                      final isSelected = cId != null && _selectedOptions[qId] == cId;
                      return GestureDetector(
                        onTap: () {
                          if (cId != null && qId != null) {
                            setState(() {
                              _selectedOptions[qId] = cId;
                            });
                          }
                        },
                        child: Container(
                          margin: const EdgeInsets.only(bottom: 12),
                          padding: const EdgeInsets.all(16),
                          decoration: BoxDecoration(
                            color: isSelected ? const Color(0xFF000AC3).withValues(alpha: 0.05) : cardBg,
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: isSelected ? const Color(0xFF000AC3) : dividerColor, width: isSelected ? 2 : 1),
                          ),
                          child: Row(
                            children: [
                              Container(
                                width: 24,
                                height: 24,
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  border: Border.all(color: isSelected ? const Color(0xFF000AC3) : Colors.grey.shade400, width: isSelected ? 6 : 2),
                                ),
                              ),
                              const SizedBox(width: 16),
                              Expanded(
                                child: HtmlWidget(
                                  _buildContentHtml(choice),
                                  textStyle: GoogleFonts.lexend(fontSize: 15, color: isDark ? Colors.white : Colors.black87),
                                ),
                              ),
                            ],
                          ),
                        ),
                      );
                    }).toList()),
                ],
              ),
            ),
          ),
          
          // Action Bar
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            decoration: BoxDecoration(
              color: cardBg,
              boxShadow: [
                BoxShadow(color: Colors.black.withValues(alpha: 0.05), blurRadius: 10, offset: const Offset(0, -2))
              ],
            ),
            child: Row(
              children: [
                Expanded(
                  flex: 1,
                  child: OutlinedButton(
                    onPressed: _clearResponse,
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                    ),
                    child: Text('Clear', style: GoogleFonts.lexend()),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  flex: 1,
                  child: OutlinedButton(
                    onPressed: _markForReview,
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      foregroundColor: Colors.orange.shade700,
                      side: BorderSide(color: Colors.orange.shade700),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                    ),
                    child: Text('Mark', style: GoogleFonts.lexend()),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  flex: 2,
                  child: ElevatedButton(
                    onPressed: _saveAndNext,
                    style: ElevatedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      backgroundColor: const Color(0xFF000AC3),
                      foregroundColor: Colors.white,
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                    ),
                    child: Text('Save & Next', style: GoogleFonts.lexend(fontWeight: FontWeight.bold)),
                  ),
                ),
              ],
            ),
          )
        ],
      ),
    );
  }

  Widget _buildQuestionPalette() {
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
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text('Question Palette', style: GoogleFonts.lexend(fontSize: 18, fontWeight: FontWeight.bold, color: slate900)),
                  IconButton(icon: Icon(Icons.close, color: slate900), onPressed: () => Navigator.pop(context)),
                ],
              ),
            ),
            Expanded(
              child: ListView.builder(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                itemCount: _sections.length,
                itemBuilder: (context, sIdx) {
                  final section = _sections[sIdx];
                  final questionsRaw = section['questions'];
                  final questions = questionsRaw is List ? questionsRaw : [];
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Padding(
                        padding: const EdgeInsets.symmetric(vertical: 8.0),
                        child: Text(section['name'] ?? 'Section ${sIdx+1}', style: GoogleFonts.lexend(fontWeight: FontWeight.bold, color: slate900)),
                      ),
                      if (questions.isEmpty)
                        Text('No questions in this section', style: GoogleFonts.lexend(color: Colors.grey, fontSize: 12))
                      else
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: List.generate(questions.length, (qIdx) {
                            final qId = questions[qIdx]['_id']?.toString();
                            final status = _questionStatus[qId] ?? 'unvisited';
                            
                            Color bgColor = Colors.grey.shade200;
                            Color textColor = Colors.black87;
                            
                            if (status == 'answered') { bgColor = Colors.green; textColor = Colors.white; }
                            else if (status == 'unanswered') { bgColor = Colors.red.shade400; textColor = Colors.white; }
                            else if (status == 'marked') { bgColor = Colors.orange; textColor = Colors.white; }
                            else if (status == 'answered_marked') { bgColor = Colors.purple; textColor = Colors.white; }
                            
                            return GestureDetector(
                              onTap: () {
                                Navigator.pop(context); // close drawer
                                _goToQuestion(sIdx, qIdx);
                              },
                              child: Container(
                                width: 40,
                                height: 40,
                                decoration: BoxDecoration(
                                  color: bgColor,
                                  borderRadius: BorderRadius.circular(8),
                                  border: Border.all(
                                    color: (sIdx == _currentSectionIndex && qIdx == _currentQuestionIndex) 
                                        ? Colors.black 
                                        : Colors.transparent,
                                    width: 2
                                  ),
                                ),
                                alignment: Alignment.center,
                                child: Text('${qIdx + 1}', style: GoogleFonts.lexend(color: textColor, fontWeight: FontWeight.bold)),
                              ),
                            );
                          }),
                        ),
                      const SizedBox(height: 16),
                    ],
                  );
                },
              ),
            ),
            
            // Legend
            Container(
              padding: const EdgeInsets.all(16),
              color: Colors.grey.shade50,
              child: Column(
                children: [
                  Row(
                    children: [
                      _legendItem(Colors.green, 'Answered'),
                      const SizedBox(width: 16),
                      _legendItem(Colors.red.shade400, 'Unanswered'),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      _legendItem(Colors.orange, 'Marked'),
                      const SizedBox(width: 16),
                      _legendItem(Colors.purple, 'Ans & Marked'),
                    ],
                  ),
                  const SizedBox(height: 16),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      onPressed: () {
                        Navigator.pop(context);
                        _submitTest();
                      },
                      style: ElevatedButton.styleFrom(
                        backgroundColor: Colors.red.shade600,
                        padding: const EdgeInsets.symmetric(vertical: 14),
                      ),
                      child: Text('SUBMIT TEST', style: GoogleFonts.lexend(color: Colors.white, fontWeight: FontWeight.bold)),
                    ),
                  )
                ],
              ),
            )
          ],
        ),
      ),
    );
  }

  Widget _legendItem(Color color, String label) {
    return Expanded(
      child: Row(
        children: [
          Container(width: 12, height: 12, decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(3))),
          const SizedBox(width: 6),
          Text(label, style: GoogleFonts.lexend(fontSize: 10, color: Colors.grey.shade700)),
        ],
      ),
    );
  }
}
