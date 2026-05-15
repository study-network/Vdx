import 'dart:convert';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import 'package:dio/dio.dart';
import 'package:path_provider/path_provider.dart';
import 'package:open_filex/open_filex.dart';
import 'api_service.dart';

/// Current app version — update this with each release
const String kAppVersion = '1.2.3';

class VersionInfo {
  final String latestVersion;
  final String downloadUrl;
  final bool forceUpdate;
  final List<String> features;

  VersionInfo({
    required this.latestVersion,
    required this.downloadUrl,
    this.forceUpdate = false,
    this.features = const [],
  });

  bool get hasUpdate => latestVersion != kAppVersion;
}

/// Full-screen blocker for mandatory updates — with integrated download
class ForceUpdateScreen extends StatefulWidget {
  final VersionInfo info;
  const ForceUpdateScreen({super.key, required this.info});

  @override
  State<ForceUpdateScreen> createState() => _ForceUpdateScreenState();
}

class _ForceUpdateScreenState extends State<ForceUpdateScreen> {
  bool _downloading = false;
  bool _complete = false;
  bool _error = false;
  double _progress = 0.0;
  String _speed = '';
  String _eta = 'Calculating...';
  String _downloaded = '0 MB';
  String _total = '— MB';
  String? _filePath;
  String? _errMsg;
  CancelToken? _cancelToken;

  String _fmtBytes(int b) {
    if (b < 1024 * 1024) return '${(b / 1024).toStringAsFixed(1)} KB';
    return '${(b / (1024 * 1024)).toStringAsFixed(1)} MB';
  }

  String _fmtSpeed(double bps) {
    if (bps < 1024 * 1024) return '${(bps / 1024).toStringAsFixed(0)} KB/s';
    return '${(bps / (1024 * 1024)).toStringAsFixed(1)} MB/s';
  }

  Future<void> _startDownload() async {
    final url = widget.info.downloadUrl;
    if (url.isEmpty) { setState(() { _error = true; _errMsg = 'No download URL'; }); return; }

    setState(() { _downloading = true; _error = false; _progress = 0; _errMsg = null; });

    try {
      final dir = await getExternalStorageDirectory() ?? await getTemporaryDirectory();
      final filePath = '${dir.path}/VidyaX-update.apk';
      _filePath = filePath;
      final old = File(filePath);
      if (await old.exists()) await old.delete();

      _cancelToken = CancelToken();
      int lastBytes = 0;
      DateTime lastCheck = DateTime.now();

      await Dio().download(url, filePath, cancelToken: _cancelToken,
        onReceiveProgress: (recv, total) {
          if (!mounted) return;
          final now = DateTime.now();
          final ms = now.difference(lastCheck).inMilliseconds;
          if (ms > 500) {
            final spd = ((recv - lastBytes) / (ms / 1000));
            lastBytes = recv; lastCheck = now;
            String eta = '';
            if (total > 0 && spd > 0) {
              final s = ((total - recv) / spd).ceil();
              eta = s < 60 ? '${s}s left' : '${s ~/ 60}m ${s % 60}s left';
            }
            setState(() { _speed = _fmtSpeed(spd); _eta = eta; });
          }
          setState(() {
            _progress = total > 0 ? recv / total : 0;
            _downloaded = _fmtBytes(recv);
            _total = total > 0 ? _fmtBytes(total) : '—';
          });
        },
      );
      if (!mounted) return;
      setState(() { _complete = true; _downloading = false; _progress = 1.0; _eta = 'Complete!'; });
      await Future.delayed(const Duration(milliseconds: 500));
      if (mounted) _installApk();
    } on DioException catch (e) {
      if (e.type == DioExceptionType.cancel) return;
      if (mounted) setState(() { _downloading = false; _error = true; _errMsg = 'Download failed'; });
    } catch (e) {
      if (mounted) setState(() { _downloading = false; _error = true; _errMsg = '$e'; });
    }
  }

  void _installApk() async {
    if (_filePath == null) return;
    try {
      debugPrint('[Update] Installing: $_filePath');
      final result = await OpenFilex.open(_filePath!, type: 'application/vnd.android.package-archive');
      debugPrint('[Update] Result: ${result.type} ${result.message}');
      if (result.type != ResultType.done && mounted) {
        setState(() { _error = true; _errMsg = 'Installer error: ${result.message}'; });
      }
    } catch (e) {
      debugPrint('[Update] Install error: $e');
      if (mounted) setState(() { _error = true; _errMsg = 'Install failed: $e'; });
    }
  }

  @override
  void dispose() { _cancelToken?.cancel(); super.dispose(); }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF0F172A),
      body: SafeArea(
        child: Center(
          child: Padding(
            padding: const EdgeInsets.all(32),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 80, height: 80,
                  decoration: BoxDecoration(
                    gradient: LinearGradient(colors: [
                      _complete ? const Color(0xFF059669) : const Color(0xFF4F46E5),
                      _complete ? const Color(0xFF10B981) : const Color(0xFF000AC3),
                    ]),
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Center(child: Icon(
                    _complete ? Icons.check_circle_rounded : _downloading ? Icons.downloading_rounded : Icons.system_update_alt_rounded,
                    size: 40, color: Colors.white,
                  )),
                ),
                const SizedBox(height: 24),
                Text(
                  _complete ? 'Ready to Install!' : _downloading ? 'Downloading...' : 'Update Required',
                  style: GoogleFonts.lexend(fontSize: 22, fontWeight: FontWeight.w800, color: Colors.white),
                ),
                const SizedBox(height: 8),
                Text(
                  _downloading ? '${(_progress * 100).toStringAsFixed(0)}% • $_speed' :
                  _complete ? 'Tap Install to update VidyaX' :
                  'A new version (v${widget.info.latestVersion}) is available.\nPlease update to continue using VidyaX.',
                  textAlign: TextAlign.center,
                  style: GoogleFonts.lexend(fontSize: 13, color: const Color(0xFF94A3B8), height: 1.5),
                ),

                // Progress bar
                if (_downloading || _complete) ...[
                  const SizedBox(height: 24),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(8),
                    child: LinearProgressIndicator(
                      value: _progress,
                      minHeight: 10,
                      backgroundColor: const Color(0xFF1E293B),
                      valueColor: AlwaysStoppedAnimation(_complete ? const Color(0xFF10B981) : const Color(0xFF4F46E5)),
                    ),
                  ),
                  const SizedBox(height: 8),
                  Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                    Text('$_downloaded / $_total', style: GoogleFonts.lexend(fontSize: 11, color: const Color(0xFF64748B))),
                    Text(_eta, style: GoogleFonts.lexend(fontSize: 11, color: const Color(0xFF64748B))),
                  ]),
                ],

                // Features (only before download)
                if (!_downloading && !_complete && widget.info.features.isNotEmpty) ...[
                  const SizedBox(height: 20),
                  ...widget.info.features.take(4).map((f) => Padding(
                    padding: const EdgeInsets.only(bottom: 6),
                    child: Row(children: [
                      const Icon(Icons.check_circle, size: 14, color: Color(0xFF10B981)),
                      const SizedBox(width: 8),
                      Expanded(child: Text(f, style: GoogleFonts.lexend(fontSize: 12, color: const Color(0xFFCBD5E1)))),
                    ]),
                  )),
                ],

                // Error
                if (_error && _errMsg != null) ...[
                  const SizedBox(height: 14),
                  Text(_errMsg!, style: GoogleFonts.lexend(fontSize: 12, color: const Color(0xFFEF4444))),
                ],

                const SizedBox(height: 28),
                SizedBox(
                  width: double.infinity, height: 52,
                  child: ElevatedButton.icon(
                    onPressed: _downloading ? null : _complete ? _installApk : _startDownload,
                    icon: Icon(
                      _complete ? Icons.install_mobile_rounded : _error ? Icons.refresh_rounded : Icons.download_rounded,
                      size: 20,
                    ),
                    label: Text(
                      _complete ? 'Install Now' : _downloading ? 'Downloading...' : _error ? 'Retry' : 'Download Update',
                      style: GoogleFonts.lexend(fontSize: 15, fontWeight: FontWeight.w700),
                    ),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: _complete ? const Color(0xFF059669) : const Color(0xFF000AC3),
                      foregroundColor: Colors.white,
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                      elevation: 0,
                      disabledBackgroundColor: const Color(0xFF334155),
                      disabledForegroundColor: const Color(0xFF94A3B8),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class VersionService {
  static Future<VersionInfo?> checkVersion() async {
    try {
      final response = await http.get(
        Uri.parse('${ApiService.baseUrl}/app-version'),
      ).timeout(const Duration(seconds: 10));

      debugPrint('[Version] API status: ${response.statusCode}');

      if (response.statusCode == 200) {
        final body = json.decode(response.body);
        // API returns { success: true, data: { latestVersion, downloadUrl, ... } }
        final data = body['data'] ?? body;
        
        final latest = data['latestVersion']?.toString() ?? kAppVersion;
        final url = data['downloadUrl']?.toString() ?? '';
        final force = data['forceUpdate'] == true;
        final features = (data['features'] as List?)?.map((e) => e.toString()).toList() ?? [];

        debugPrint('[Version] Current: $kAppVersion, Latest: $latest, Force: $force');
        debugPrint('[Version] Download URL: $url');

        if (_isNewer(latest, kAppVersion) || force) {
          // Return VersionInfo if there is a newer version OR admin forced an update.
          // This ensures forceUpdate=true works even if version number hasn't been bumped.
          debugPrint('[Version] Update available or forced! $kAppVersion → $latest (force=$force)');
          return VersionInfo(
            latestVersion: latest,
            downloadUrl: url,
            forceUpdate: force,
            features: features,
          );
        } else {
          debugPrint('[Version] App is up to date');
        }
      }
    } catch (e) {
      debugPrint('[Version] Check failed: $e');
    }
    return null;
  }

  static bool _isNewer(String remote, String local) {
    final r = remote.split('.').map(int.tryParse).toList();
    final l = local.split('.').map(int.tryParse).toList();
    for (int i = 0; i < 3; i++) {
      final rv = i < r.length ? (r[i] ?? 0) : 0;
      final lv = i < l.length ? (l[i] ?? 0) : 0;
      if (rv > lv) return true;
      if (rv < lv) return false;
    }
    return false;
  }

  /// Show update bottom sheet
  static void showUpdateSheet(BuildContext context, VersionInfo info) {
    showModalBottomSheet(
      context: context,
      isDismissible: !info.forceUpdate,
      enableDrag: !info.forceUpdate,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      builder: (_) => _UpdateSheet(info: info),
    );
  }
}

// ══════════════════════════════════════════════
// UPDATE BOTTOM SHEET — with in-app download
// ══════════════════════════════════════════════
class _UpdateSheet extends StatefulWidget {
  final VersionInfo info;
  const _UpdateSheet({required this.info});

  @override
  State<_UpdateSheet> createState() => _UpdateSheetState();
}

class _UpdateSheetState extends State<_UpdateSheet> with SingleTickerProviderStateMixin {
  // Download state
  bool _isDownloading = false;
  bool _downloadComplete = false;
  bool _downloadError = false;
  double _progress = 0.0; // 0.0 to 1.0
  String _downloadedSize = '0 MB';
  String _totalSize = '— MB';
  String _speed = '— KB/s';
  String _eta = 'Calculating...';
  String? _errorMessage;
  String? _filePath;

  CancelToken? _cancelToken;
  late AnimationController _pulseController;

  @override
  void initState() {
    super.initState();
    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1500),
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _cancelToken?.cancel('Sheet closed');
    _pulseController.dispose();
    super.dispose();
  }

  Future<void> _startDownload() async {
    final url = widget.info.downloadUrl;
    if (url.isEmpty) {
      setState(() { _downloadError = true; _errorMessage = 'Download URL not available'; });
      return;
    }

    setState(() {
      _isDownloading = true;
      _downloadError = false;
      _progress = 0.0;
      _errorMessage = null;
    });

    try {
      final dir = await getExternalStorageDirectory() ?? await getTemporaryDirectory();
      final filePath = '${dir.path}/VidyaX-update.apk';
      _filePath = filePath;

      // Clean up old file if exists
      final oldFile = File(filePath);
      if (await oldFile.exists()) await oldFile.delete();

      _cancelToken = CancelToken();
      final dio = Dio();

      final startTime = DateTime.now();
      int lastReceived = 0;
      DateTime lastSpeedCheck = startTime;

      await dio.download(
        url,
        filePath,
        cancelToken: _cancelToken,
        onReceiveProgress: (received, total) {
          if (!mounted) return;
          final now = DateTime.now();
          final elapsed = now.difference(lastSpeedCheck).inMilliseconds;

          // Calculate speed every 500ms
          if (elapsed > 500) {
            final bytesSinceLast = received - lastReceived;
            final speedBps = (bytesSinceLast / (elapsed / 1000));
            lastReceived = received;
            lastSpeedCheck = now;

            // ETA calculation
            String etaText = 'Calculating...';
            if (total > 0 && speedBps > 0) {
              final remaining = total - received;
              final etaSeconds = (remaining / speedBps).ceil();
              if (etaSeconds < 60) {
                etaText = '${etaSeconds}s left';
              } else {
                final m = etaSeconds ~/ 60;
                final s = etaSeconds % 60;
                etaText = '${m}m ${s}s left';
              }
            }

            setState(() {
              _speed = _formatSpeed(speedBps);
              _eta = etaText;
            });
          }

          setState(() {
            _progress = total > 0 ? received / total : 0;
            _downloadedSize = _formatBytes(received);
            _totalSize = total > 0 ? _formatBytes(total) : '— MB';
          });
        },
      );

      if (!mounted) return;
      setState(() {
        _downloadComplete = true;
        _isDownloading = false;
        _progress = 1.0;
        _eta = 'Complete!';
      });

      // Auto-install after short delay
      await Future.delayed(const Duration(milliseconds: 800));
      if (mounted) _installApk();
    } on DioException catch (e) {
      if (e.type == DioExceptionType.cancel) return;
      debugPrint('[Update] Download error: $e');
      if (mounted) {
        setState(() {
          _isDownloading = false;
          _downloadError = true;
          _errorMessage = 'Download failed: ${e.message ?? 'Network error'}';
        });
      }
    } catch (e) {
      debugPrint('[Update] Download error: $e');
      if (mounted) {
        setState(() {
          _isDownloading = false;
          _downloadError = true;
          _errorMessage = 'Download failed: $e';
        });
      }
    }
  }

  void _installApk() async {
    if (_filePath == null) return;
    try {
      debugPrint('[Update] Installing APK from: $_filePath');
      final result = await OpenFilex.open(_filePath!, type: 'application/vnd.android.package-archive');
      debugPrint('[Update] Install result: ${result.type} ${result.message}');
      if (result.type != ResultType.done && mounted) {
        setState(() {
          _downloadError = true;
          _errorMessage = 'Could not open installer: ${result.message}';
        });
      }
    } catch (e) {
      debugPrint('[Update] Install error: $e');
      if (mounted) {
        setState(() {
          _downloadError = true;
          _errorMessage = 'Install failed: $e';
        });
      }
    }
  }

  void _cancelDownload() {
    _cancelToken?.cancel('User cancelled');
    setState(() {
      _isDownloading = false;
      _progress = 0.0;
    });
  }

  String _formatBytes(int bytes) {
    if (bytes < 1024) return '$bytes B';
    if (bytes < 1024 * 1024) return '${(bytes / 1024).toStringAsFixed(1)} KB';
    return '${(bytes / (1024 * 1024)).toStringAsFixed(1)} MB';
  }

  String _formatSpeed(double bps) {
    if (bps < 1024) return '${bps.toStringAsFixed(0)} B/s';
    if (bps < 1024 * 1024) return '${(bps / 1024).toStringAsFixed(0)} KB/s';
    return '${(bps / (1024 * 1024)).toStringAsFixed(1)} MB/s';
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: !widget.info.forceUpdate && !_isDownloading,
      child: Container(
        margin: const EdgeInsets.fromLTRB(12, 0, 12, 12),
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 20),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(24),
          boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.1), blurRadius: 20, offset: const Offset(0, -4))],
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            // Drag handle
            Container(width: 40, height: 4, decoration: BoxDecoration(color: const Color(0xFFE2E8F0), borderRadius: BorderRadius.circular(2))),
            const SizedBox(height: 16),

            // Header
            _buildHeader(),

            // Features
            if (!_isDownloading && !_downloadComplete && widget.info.features.isNotEmpty) ...[
              const SizedBox(height: 14),
              ...widget.info.features.take(3).map((f) => Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: Row(children: [
                  const Icon(Icons.check_circle, size: 14, color: Color(0xFF059669)),
                  const SizedBox(width: 8),
                  Expanded(child: Text(f, style: GoogleFonts.lexend(fontSize: 12, color: const Color(0xFF475569)))),
                ]),
              )),
            ],

            // Download Progress
            if (_isDownloading || _downloadComplete) ...[
              const SizedBox(height: 20),
              _buildProgressSection(),
            ],

            // Error
            if (_downloadError && _errorMessage != null) ...[
              const SizedBox(height: 14),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: const Color(0xFFFEE2E2),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Row(children: [
                  const Icon(Icons.error_outline, size: 18, color: Color(0xFFDC2626)),
                  const SizedBox(width: 8),
                  Expanded(child: Text(_errorMessage!, style: GoogleFonts.lexend(fontSize: 11, color: const Color(0xFFDC2626)))),
                ]),
              ),
            ],

            const SizedBox(height: 16),
            _buildActionButton(),
          ],
        ),
      ),
    );
  }

  Widget _buildHeader() {
    IconData icon;
    Color color1, color2;
    String title, subtitle;

    if (_downloadComplete) {
      icon = Icons.check_circle_rounded;
      color1 = const Color(0xFF059669);
      color2 = const Color(0xFF10B981);
      title = 'Ready to Install!';
      subtitle = 'Tap install to update';
    } else if (_isDownloading) {
      icon = Icons.downloading_rounded;
      color1 = const Color(0xFF4F46E5);
      color2 = const Color(0xFF000AC3);
      title = 'Downloading Update...';
      subtitle = '${(_progress * 100).toStringAsFixed(0)}% • $_speed';
    } else if (_downloadError) {
      icon = Icons.error_rounded;
      color1 = const Color(0xFFDC2626);
      color2 = const Color(0xFFEF4444);
      title = 'Download Failed';
      subtitle = 'Tap retry to try again';
    } else {
      icon = Icons.system_update_alt_rounded;
      color1 = const Color(0xFF4F46E5);
      color2 = const Color(0xFF000AC3);
      title = 'New Update Available!';
      subtitle = 'v${widget.info.latestVersion}';
    }

    return Row(children: [
      AnimatedBuilder(
        animation: _pulseController,
        builder: (context, child) {
          final scale = _isDownloading ? 1.0 + (_pulseController.value * 0.08) : 1.0;
          return Transform.scale(scale: scale, child: child);
        },
        child: Container(
          width: 48, height: 48,
          decoration: BoxDecoration(
            gradient: LinearGradient(colors: [color1, color2]),
            borderRadius: BorderRadius.circular(14),
          ),
          child: Center(child: Icon(icon, size: 24, color: Colors.white)),
        ),
      ),
      const SizedBox(width: 14),
      Expanded(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(title, style: GoogleFonts.lexend(fontSize: 16, fontWeight: FontWeight.w700, color: const Color(0xFF0F172A))),
          Text(subtitle, style: GoogleFonts.lexend(fontSize: 12, color: const Color(0xFF64748B))),
        ]),
      ),
      if (!_isDownloading && !widget.info.forceUpdate)
        GestureDetector(
          onTap: () => Navigator.pop(context),
          child: const Icon(Icons.close, size: 20, color: Color(0xFFCBD5E1)),
        ),
    ]);
  }

  Widget _buildProgressSection() {
    return Column(
      children: [
        // Progress bar
        ClipRRect(
          borderRadius: BorderRadius.circular(8),
          child: Stack(
            children: [
              Container(
                height: 12,
                decoration: BoxDecoration(
                  color: const Color(0xFFF1F5F9),
                  borderRadius: BorderRadius.circular(8),
                ),
              ),
              AnimatedContainer(
                duration: const Duration(milliseconds: 300),
                curve: Curves.easeOut,
                height: 12,
                width: (MediaQuery.of(context).size.width - 64) * _progress,
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(8),
                  gradient: _downloadComplete
                      ? const LinearGradient(colors: [Color(0xFF059669), Color(0xFF10B981)])
                      : const LinearGradient(colors: [Color(0xFF4F46E5), Color(0xFF000AC3), Color(0xFF6366F1)]),
                  boxShadow: [
                    BoxShadow(
                      color: (_downloadComplete ? const Color(0xFF059669) : const Color(0xFF4F46E5)).withValues(alpha: 0.4),
                      blurRadius: 6,
                      offset: const Offset(0, 2),
                    ),
                  ],
                ),
              ),
              // Shimmer effect on progress bar
              if (_isDownloading && !_downloadComplete)
                Positioned.fill(
                  child: AnimatedBuilder(
                    animation: _pulseController,
                    builder: (context, _) {
                      return ShaderMask(
                        shaderCallback: (bounds) => LinearGradient(
                          begin: Alignment(-1.0 + _pulseController.value * 3, 0),
                          end: Alignment(_pulseController.value * 3, 0),
                          colors: [Colors.transparent, Colors.white.withValues(alpha: 0.2), Colors.transparent],
                        ).createShader(bounds),
                        child: Container(
                          height: 12,
                          width: (MediaQuery.of(context).size.width - 64) * _progress,
                          color: Colors.white,
                        ),
                      );
                    },
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 10),

        // Stats row
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            // Downloaded / Total
            Row(children: [
              Icon(
                _downloadComplete ? Icons.check_circle : Icons.cloud_download_outlined,
                size: 14,
                color: _downloadComplete ? const Color(0xFF059669) : const Color(0xFF64748B),
              ),
              const SizedBox(width: 4),
              Text(
                '$_downloadedSize / $_totalSize',
                style: GoogleFonts.lexend(fontSize: 11, fontWeight: FontWeight.w600, color: const Color(0xFF475569)),
              ),
            ]),
            // Speed
            if (_isDownloading && !_downloadComplete)
              Row(children: [
                const Icon(Icons.speed, size: 14, color: Color(0xFF64748B)),
                const SizedBox(width: 4),
                Text(_speed, style: GoogleFonts.lexend(fontSize: 11, fontWeight: FontWeight.w600, color: const Color(0xFF475569))),
              ]),
            // ETA
            Row(children: [
              Icon(
                _downloadComplete ? Icons.done_all : Icons.timer_outlined,
                size: 14,
                color: _downloadComplete ? const Color(0xFF059669) : const Color(0xFF64748B),
              ),
              const SizedBox(width: 4),
              Text(
                _eta,
                style: GoogleFonts.lexend(
                  fontSize: 11,
                  fontWeight: FontWeight.w600,
                  color: _downloadComplete ? const Color(0xFF059669) : const Color(0xFF475569),
                ),
              ),
            ]),
          ],
        ),
      ],
    );
  }

  Widget _buildActionButton() {
    if (_isDownloading) {
      // Cancel button
      return SizedBox(
        width: double.infinity, height: 48,
        child: OutlinedButton.icon(
          onPressed: _cancelDownload,
          icon: const Icon(Icons.close_rounded, size: 18),
          label: Text('Cancel Download', style: GoogleFonts.lexend(fontSize: 14, fontWeight: FontWeight.w700)),
          style: OutlinedButton.styleFrom(
            foregroundColor: const Color(0xFFDC2626),
            side: const BorderSide(color: Color(0xFFDC2626)),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          ),
        ),
      );
    }

    if (_downloadComplete) {
      // Install button
      return SizedBox(
        width: double.infinity, height: 48,
        child: ElevatedButton.icon(
          onPressed: _installApk,
          icon: const Icon(Icons.install_mobile_rounded, size: 18),
          label: Text('Install Now', style: GoogleFonts.lexend(fontSize: 14, fontWeight: FontWeight.w700)),
          style: ElevatedButton.styleFrom(
            backgroundColor: const Color(0xFF059669),
            foregroundColor: Colors.white,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
            elevation: 0,
          ),
        ),
      );
    }

    // Download / Retry button
    return SizedBox(
      width: double.infinity, height: 48,
      child: ElevatedButton.icon(
        onPressed: _startDownload,
        icon: Icon(_downloadError ? Icons.refresh_rounded : Icons.download_rounded, size: 18),
        label: Text(
          _downloadError ? 'Retry Download' : 'Download Update',
          style: GoogleFonts.lexend(fontSize: 14, fontWeight: FontWeight.w700),
        ),
        style: ElevatedButton.styleFrom(
          backgroundColor: const Color(0xFF000AC3),
          foregroundColor: Colors.white,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          elevation: 0,
        ),
      ),
    );
  }
}
