import 'dart:io';
import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:syncfusion_flutter_pdfviewer/pdfviewer.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:flutter/foundation.dart' show kIsWeb;

const Color _primaryColor = Color(0xFF000AC3);

class PdfViewerScreen extends StatefulWidget {
  final String pdfSource;
  final String title;
  final bool isLocal;

  const PdfViewerScreen({
    super.key,
    required this.pdfSource,
    required this.title,
    this.isLocal = false,
  });

  @override
  State<PdfViewerScreen> createState() => _PdfViewerScreenState();
}

class _PdfViewerScreenState extends State<PdfViewerScreen> {
  final PdfViewerController _pdfViewerController = PdfViewerController();
  final FocusNode _focusNode = FocusNode();
  bool _isLoading = true;
  int _pageCount = 0;
  int _currentPage = 0;
  double _currentZoom = 1.0;
  bool _showControls = true;

  @override
  void initState() {
    super.initState();
    // Enable keyboard focus for arrow keys
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _focusNode.requestFocus();
    });
  }

  @override
  void dispose() {
    _pdfViewerController.dispose();
    _focusNode.dispose();
    super.dispose();
  }

  void _handlePageChange(int pageNumber) {
    if (mounted) {
      setState(() {
        _currentPage = pageNumber;
      });
    }
  }

  void _showJumpToPageDialog() {
    final TextEditingController _pageTextController = TextEditingController();
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
        title: Text('Jump to Page', style: GoogleFonts.lexend(fontWeight: FontWeight.w700, fontSize: 18)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text('Enter a page number between 1 and $_pageCount', 
              style: GoogleFonts.lexend(fontSize: 13, color: Colors.grey[600])),
            const SizedBox(height: 16),
            TextField(
              controller: _pageTextController,
              keyboardType: TextInputType.number,
              autofocus: true,
              decoration: InputDecoration(
                hintText: 'Page #',
                filled: true,
                fillColor: Colors.grey[100],
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(16),
                  borderSide: BorderSide.none,
                ),
                prefixIcon: const Icon(Icons.find_in_page_rounded, color: _primaryColor),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context), 
            child: Text('Cancel', style: GoogleFonts.lexend(color: Colors.grey[600]))
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: _primaryColor,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
            ),
            onPressed: () {
              final page = int.tryParse(_pageTextController.text);
              if (page != null && page > 0 && page <= _pageCount) {
                _pdfViewerController.jumpToPage(page);
                Navigator.pop(context);
              }
            },
            child: Text('Go', style: GoogleFonts.lexend(color: Colors.white, fontWeight: FontWeight.w600)),
          ),
        ],
      ),
    );
  }

  bool get _useNetwork => !widget.isLocal || widget.pdfSource.startsWith('http') || kIsWeb;

  @override
  Widget build(BuildContext context) {
    return KeyboardListener(
      focusNode: _focusNode,
      onKeyEvent: (event) {
        if (event is KeyDownEvent) {
          if (event.logicalKey == LogicalKeyboardKey.arrowRight) {
            _pdfViewerController.nextPage();
          } else if (event.logicalKey == LogicalKeyboardKey.arrowLeft) {
            _pdfViewerController.previousPage();
          }
        }
      },
      child: Scaffold(
        backgroundColor: const Color(0xFFF1F5F9),
        extendBodyBehindAppBar: true,
        appBar: _showControls ? AppBar(
          backgroundColor: Colors.white.withOpacity(0.85),
          elevation: 0,
          flexibleSpace: ClipRect(
            child: BackdropFilter(
              filter: ImageFilter.blur(sigmaX: 10, sigmaY: 10),
              child: Container(color: Colors.transparent),
            ),
          ),
          leading: IconButton(
            icon: const Icon(Icons.arrow_back_ios_new_rounded, color: Color(0xFF0F172A), size: 20),
            onPressed: () => Navigator.pop(context),
          ),
          title: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(widget.title, 
                style: GoogleFonts.lexend(fontSize: 15, fontWeight: FontWeight.w700, color: const Color(0xFF0F172A)), 
                maxLines: 1, overflow: TextOverflow.ellipsis),
              Text(_useNetwork ? 'Cloud Sync Mode' : 'Offline Library', 
                style: GoogleFonts.lexend(fontSize: 11, color: const Color(0xFF64748B), fontWeight: FontWeight.w500)),
            ],
          ),
          actions: [
            IconButton(
              icon: const Icon(Icons.share_rounded, color: Color(0xFF64748B), size: 20),
              onPressed: () {
                Clipboard.setData(ClipboardData(text: 'Check out this book: ${widget.title}'));
                ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Title copied!')));
              },
            ),
            const SizedBox(width: 8),
          ],
        ) : null,
        body: GestureDetector(
          onTap: () => setState(() => _showControls = !_showControls),
          child: Stack(
            children: [
              _useNetwork 
                  ? SfPdfViewer.network(
                      widget.pdfSource,
                      controller: _pdfViewerController,
                      onDocumentLoaded: (details) {
                        setState(() {
                          _isLoading = false;
                          _pageCount = details.document.pages.count;
                        });
                      },
                      onPageChanged: (details) => _handlePageChange(details.newPageNumber),
                    )
                  : SfPdfViewer.file(
                      File(widget.pdfSource),
                      controller: _pdfViewerController,
                      onDocumentLoaded: (details) {
                        setState(() {
                          _isLoading = false;
                          _pageCount = details.document.pages.count;
                        });
                      },
                      onPageChanged: (details) => _handlePageChange(details.newPageNumber),
                    ),
              
              if (_isLoading)
                const Center(child: CircularProgressIndicator(color: _primaryColor, strokeWidth: 3)),
              
              if (_showControls)
                Positioned(
                  bottom: 30,
                  left: 20,
                  right: 20,
                  child: SafeArea(
                    child: _buildGlassControls(),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildGlassControls() {
    return ClipRRect(
      borderRadius: BorderRadius.circular(28),
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: 12, sigmaY: 12),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          decoration: BoxDecoration(
            color: Colors.white.withOpacity(0.85),
            borderRadius: BorderRadius.circular(28),
            border: Border.all(color: Colors.white.withOpacity(0.3)),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withOpacity(0.08),
                blurRadius: 20,
                offset: const Offset(0, 8),
              ),
            ],
          ),
          child: Row(
            children: [
              // Zoom Group
              _controlCircleButton(
                icon: Icons.remove_rounded,
                onTap: () {
                  setState(() {
                    _currentZoom = (_currentZoom - 0.5).clamp(1.0, 5.0);
                    _pdfViewerController.zoomLevel = _currentZoom;
                  });
                },
              ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 4),
                child: Text('${(_currentZoom * 100).toInt()}%', 
                  style: GoogleFonts.lexend(fontSize: 10, fontWeight: FontWeight.w700, color: _primaryColor)),
              ),
              _controlCircleButton(
                icon: Icons.add_rounded,
                onTap: () {
                  setState(() {
                    _currentZoom = (_currentZoom + 0.5).clamp(1.0, 5.0);
                    _pdfViewerController.zoomLevel = _currentZoom;
                  });
                },
              ),
              
              const SizedBox(width: 4),
              
              if (_currentZoom > 1.0)
                _controlCircleButton(
                  icon: Icons.restart_alt_rounded,
                  onTap: () {
                    setState(() {
                      _currentZoom = 1.0;
                      _pdfViewerController.zoomLevel = 1.0;
                    });
                  },
                ),
              
              const Expanded(child: SizedBox(width: 4)),
              
              // Page Navigation
              GestureDetector(
                onTap: _showJumpToPageDialog,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 6),
                  decoration: BoxDecoration(
                    color: _primaryColor.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text('$_currentPage', style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w800, color: _primaryColor)),
                      Text(' / $_pageCount', style: GoogleFonts.lexend(fontSize: 11, color: _primaryColor.withOpacity(0.6))),
                    ],
                  ),
                ),
              ),
              
              const Expanded(child: SizedBox(width: 4)),
              
              // Arrows
              _controlCircleButton(
                icon: Icons.arrow_back_rounded,
                color: _primaryColor,
                iconColor: Colors.white,
                onTap: () => _pdfViewerController.previousPage(),
              ),
              const SizedBox(width: 4),
              _controlCircleButton(
                icon: Icons.arrow_forward_rounded,
                color: _primaryColor,
                iconColor: Colors.white,
                onTap: () => _pdfViewerController.nextPage(),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _controlCircleButton({required IconData icon, required VoidCallback onTap, Color? color, Color? iconColor}) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: () {
          HapticFeedback.lightImpact();
          onTap();
        },
        borderRadius: BorderRadius.circular(20),
        child: Container(
          padding: const EdgeInsets.all(6),
          decoration: BoxDecoration(
            color: color ?? Colors.grey[200]!.withOpacity(0.5),
            shape: BoxShape.circle,
            boxShadow: color != null ? [
              BoxShadow(
                color: color.withOpacity(0.3),
                blurRadius: 8,
                offset: const Offset(0, 4),
              )
            ] : null,
          ),
          child: Icon(icon, color: iconColor ?? const Color(0xFF1E293B), size: 22),
        ),
      ),
    );
  }
}
