import 'dart:async';
import 'package:flutter/material.dart';
import 'dart:ui';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:better_player_plus/better_player_plus.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'video_service.dart';
import 'exp_service.dart';
import 'xp_notification.dart';
import 'mqtt_service.dart';
import 'widgets/live_poll_overlay.dart';
import 'package:wakelock_plus/wakelock_plus.dart';

const Color _accent = Color(0xFF6366F1);
const Color _bg = Color(0xFF0F172A);

/// Native ExoPlayer-based video player — no WebView, no CORS issues.
/// Supports HLS + ClearKey DRM, quality selection, speed control.
class NativePlayerScreen extends StatefulWidget {
  final String batchId;
  final String childId;
  final String subjectId;
  final String title;
  final String? appId;
  /// Called when the player enters/exits fullscreen.
  /// The parent should hide all other UI (AppBar, content) when `true`.
  final ValueChanged<bool>? onFullscreenChanged;

  const NativePlayerScreen({
    super.key,
    required this.batchId,
    required this.childId,
    required this.subjectId,
    required this.title,
    this.appId,
    this.onFullscreenChanged,
  });

  @override
  State<NativePlayerScreen> createState() => _NativePlayerScreenState();
}

class _NativePlayerScreenState extends State<NativePlayerScreen> with TickerProviderStateMixin, WidgetsBindingObserver {
  BetterPlayerController? _controller;
  bool _isLoading = true;
  String? _error;
  bool _isFullscreen = false;
  bool _isDisposed = false; // Guard against setState during tree disposal
  Timer? _hideTimer;
  Function(BetterPlayerEvent)? _eventListener; // Keep reference for cleanup

  // Playback state
  double _position = 0;
  double _duration = 0;
  bool _isPlaying = false;
  bool _isBuffering = false;
  double _playbackSpeed = 1.0;
  String _selectedQuality = 'Auto';

  // Double-tap seek animation
  bool _showLeftSeek = false;
  bool _showRightSeek = false;

  final List<double> _speeds = [0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0];
  final ValueNotifier<bool> _controlsVisibleNotifier = ValueNotifier<bool>(true);

  // ── XP TIMER STATE ──
  Timer? _xpTimer;
  int _realWatchSeconds = 0; // real seconds of actual playback
  int _xpAwarded = 0; // total XP awarded this session
  int _lastXpCheckpoint = 0; // last checkpoint in seconds
  bool _completionBonusAwarded = false; // 10 XP for 90%+ completion
  bool _dailyCapReached = false; // stops awarding when true

  // ── HOLD-TO-SPEED STATE ──
  bool _isHoldingSpeed = false;
  double _speedBeforeHold = 1.0;
  bool _showSpeedOverlay = false;

  // ── DEBUG OVERLAY STATE ──
  bool _showDebug = false; // Off by default in production (toggle via bug icon)
  final List<String> _debugLogs = [];
  String _debugFormat = '—';
  String _debugUrl = '—';
  String _debugDrmStatus = '—';
  String _debugPlayerState = 'IDLE';
  int _debugAttempt = 0;

  void _addLog(String msg) {
    final ts = DateTime.now().toString().substring(11, 19);
    _debugLogs.add('[$ts] $msg');
    if (_debugLogs.length > 30) _debugLogs.removeAt(0);
    debugPrint('[NativePlayer] $msg');
    if (!_isDisposed && mounted) setState(() {});
  }

  bool get _controlsVisible => _controlsVisibleNotifier.value;
  set _controlsVisible(bool val) => _controlsVisibleNotifier.value = val;



  // Animation controllers
  late AnimationController _leftSeekAnim;
  late AnimationController _rightSeekAnim;
  
  MqttService? _mqttService;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this); // Manual lifecycle: pause on app background
    _leftSeekAnim = AnimationController(vsync: this, duration: const Duration(milliseconds: 600));
    _rightSeekAnim = AnimationController(vsync: this, duration: const Duration(milliseconds: 600));
    _initPlayer();
  }

  /// Pause video when app goes to background (home button / recent apps).
  /// Resume is intentionally NOT automatic — user must tap play again.
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused ||
        state == AppLifecycleState.detached ||
        state == AppLifecycleState.hidden) {
      if (_isPlaying) {
        _controller?.pause();
        _addLog('⏸ App backgrounded — paused playback');
      }
    }
  }

  /// Safe setState — guards against calling during disposal
  void _safeSetState(VoidCallback fn) {
    if (!_isDisposed && mounted) setState(fn);
  }

  Future<void> _initPlayer() async {
    _debugAttempt++;
    try {
      _safeSetState(() { _isLoading = true; _error = null; });
      _addLog('▶ Attempt #$_debugAttempt — Fetching video URLs...');
      _safeSetState(() => _debugPlayerState = 'FETCHING_URL');

      // Get video URLs + DRM keys from our API (with pimaxer fallback)
      final resolved = await VideoService.resolveVideo(widget.batchId, widget.childId, widget.subjectId, appId: widget.appId);
      if (_isDisposed) return;

      _addLog('✅ API Response received');
      _addLog('   HLS: ${resolved.hlsUrl.isNotEmpty ? resolved.hlsUrl.substring(0, resolved.hlsUrl.length.clamp(0, 60)) + "..." : "EMPTY"}');
      _addLog('   DASH: ${resolved.dashUrl.isNotEmpty ? resolved.dashUrl.substring(0, resolved.dashUrl.length.clamp(0, 60)) + "..." : "EMPTY"}');
      _addLog('   DRM Keys: ${resolved.drmKeys.length}');

      // ── FORMAT SELECTION ──
      // Content is CENC encrypted → DASH + ClearKey is the ONLY way to decrypt.
      // HLS without DRM gives "Source error" on encrypted segments.
      // DASH + ClearKey first → HLS fallback (for rare unencrypted content).
      String playUrl;
      BetterPlayerVideoFormat format;
      BetterPlayerDrmConfiguration? drmConfig;

      if (resolved.dashUrl.isNotEmpty && resolved.hasDrm) {
        // ── DASH + DRM (primary for encrypted content) ──
        playUrl = resolved.dashUrl;
        format = BetterPlayerVideoFormat.dash;

        if (resolved.widevine != null) {
          // ── Widevine DRM ──
          _addLog('📺 Strategy: DASH + Widevine DRM');
          drmConfig = BetterPlayerDrmConfiguration(
            drmType: BetterPlayerDrmType.widevine,
            licenseUrl: resolved.widevine!.licenseUrl,
            headers: resolved.widevine!.licenseToken != null 
              ? { 'Authorization': resolved.widevine!.licenseToken! } 
              : null,
          );
          _safeSetState(() {
            _debugFormat = 'DASH (mpd) + Widevine';
            _debugDrmStatus = 'Widevine ✅';
          });
        } else {
          // ── ClearKey DRM ──
          _addLog('📺 Strategy: DASH + ClearKey DRM');
          final keyMap = <String, String>{};
          for (final kp in resolved.drmKeys) {
            final cleanKid = kp.kid.replaceAll('-', '').replaceAll(' ', '').toLowerCase();
            final cleanKey = kp.key.replaceAll('-', '').replaceAll(' ', '').toLowerCase();
            keyMap[cleanKid] = cleanKey;
          }
          final clearKeyJson = BetterPlayerClearKeyUtils.generateKey(keyMap);
          drmConfig = BetterPlayerDrmConfiguration(
            drmType: BetterPlayerDrmType.clearKey,
            clearKey: clearKeyJson,
          );
          _safeSetState(() {
            _debugFormat = 'DASH (mpd) + ClearKey';
            _debugDrmStatus = 'ClearKey ✅ (${resolved.drmKeys.length} keys)';
          });
        }
      } else if (resolved.hlsUrl.isNotEmpty) {

        // ── HLS fallback (for unencrypted content) ──
        playUrl = resolved.hlsUrl;
        format = BetterPlayerVideoFormat.hls;
        _addLog('📺 Strategy: HLS fallback (no DRM keys for DASH)');
        _safeSetState(() {
          _debugFormat = 'HLS (m3u8)';
          _debugDrmStatus = 'No DRM (unencrypted)';
        });
      } else if (resolved.dashUrl.isNotEmpty) {
        // ── DASH without DRM (last resort) ──
        playUrl = resolved.dashUrl;
        format = BetterPlayerVideoFormat.dash;
        _addLog('⚠️ DASH but NO DRM keys — may fail');
        _safeSetState(() {
          _debugFormat = 'DASH (mpd) ⚠️';
          _debugDrmStatus = '⚠️ NO KEYS';
        });
      } else {
        throw Exception('No playable URL (both HLS and DASH empty)');
      }

      // ── VALIDATION ──
      final uri = Uri.tryParse(playUrl);
      if (uri == null || !uri.hasAuthority) {
        // Check if it's likely a YouTube ID (11 chars, common in these education apps)
        if (playUrl.length == 11 && !playUrl.contains('/')) {
          _addLog('📺 Detected YouTube ID, switching to YouTube source...');
          format = BetterPlayerVideoFormat.other; // BetterPlayer handles YT via dataSourceType
          // We don't actually need to change playUrl if using youtube type, 
          // but BetterPlayer likes the full URL or ID.
        } else {
           throw Exception('Invalid video URL: $playUrl (No host specified)');
        }
      }

      _safeSetState(() => _debugUrl = playUrl.substring(0, playUrl.length.clamp(0, 80)));
      _addLog('🔗 Play URL: ${playUrl.substring(0, playUrl.length.clamp(0, 80))}...');
      _safeSetState(() => _debugPlayerState = 'CONFIGURING');
      
      if (resolved.mqttChatNode != null && resolved.mqttChatNode!.isNotEmpty) {
        _mqttService = MqttService();
        _mqttService!.connectAndSubscribe(resolved.mqttChatNode!);
        _addLog('📡 Connecting to Live Poll MQTT: ${resolved.mqttChatNode}');
      }

      // Configure data source
      final dataSource = BetterPlayerDataSource(
        playUrl.length == 11 && !playUrl.contains('/') 
            ? BetterPlayerDataSourceType.network
            : BetterPlayerDataSourceType.network,
        playUrl,
        videoFormat: format,
        drmConfiguration: drmConfig,
        useAsmsTracks: true,
        useAsmsAudioTracks: true,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36',
          'Referer': 'https://deltastudy.site/',
          'Origin': 'https://deltastudy.site',
        },
        bufferingConfiguration: const BetterPlayerBufferingConfiguration(
          minBufferMs: 30000,
          maxBufferMs: 100000,
          bufferForPlaybackMs: 3000,
          bufferForPlaybackAfterRebufferMs: 6000,
        ),
      );

      final config = BetterPlayerConfiguration(
        autoPlay: true,
        fit: BoxFit.contain,
        useRootNavigator: true,
        autoDispose: false,
        controlsConfiguration: const BetterPlayerControlsConfiguration(
          showControls: false,
        ),
        // Lifecycle is managed manually via WidgetsBindingObserver above.
        // Setting this to true conflicts with back-navigation and causes audio
        // to continue playing after the screen is popped.
        handleLifecycle: false,
      );

      if (_isDisposed) return;

      _addLog('🎬 Creating BetterPlayerController...');
      _safeSetState(() => _debugPlayerState = 'INITIALIZING');
      _controller = BetterPlayerController(config, betterPlayerDataSource: dataSource);

      // Store listener reference so we can remove it before disposal
      _eventListener = (event) {
        if (_isDisposed || !mounted) return;
        switch (event.betterPlayerEventType) {
          case BetterPlayerEventType.initialized:
            final d = _controller?.videoPlayerController?.value.duration;
            if (d != null) _safeSetState(() => _duration = d.inMilliseconds / 1000.0);
            _safeSetState(() { _isLoading = false; _isPlaying = true; });
            _addLog('✅ INITIALIZED — duration: ${_fmt(_duration)}');
            _safeSetState(() => _debugPlayerState = 'PLAYING ✅');
            _startHideTimer();
            _startXpTimer();
            break;
          case BetterPlayerEventType.progress:
            final p = event.parameters?['progress'] as Duration?;
            final d = event.parameters?['duration'] as Duration?;
            if (p != null) _safeSetState(() => _position = p.inMilliseconds / 1000.0);
            if (d != null && d.inMilliseconds > 0) _safeSetState(() => _duration = d.inMilliseconds / 1000.0);
            break;
          case BetterPlayerEventType.play:
            _safeSetState(() => _isPlaying = true);
            _safeSetState(() => _debugPlayerState = 'PLAYING ▶');
            _startHideTimer();
            break;
          case BetterPlayerEventType.pause:
            _safeSetState(() { _isPlaying = false; _controlsVisible = true; });
            _safeSetState(() => _debugPlayerState = 'PAUSED ⏸');
            _hideTimer?.cancel();
            break;
          case BetterPlayerEventType.bufferingStart:
            _safeSetState(() => _isBuffering = true);
            _addLog('⏳ Buffering started...');
            _safeSetState(() => _debugPlayerState = 'BUFFERING ⏳');
            break;
          case BetterPlayerEventType.bufferingEnd:
            _safeSetState(() => _isBuffering = false);
            _addLog('✅ Buffering ended');
            break;
          case BetterPlayerEventType.finished:
            _safeSetState(() { _isPlaying = false; _controlsVisible = true; });
            _safeSetState(() => _debugPlayerState = 'FINISHED ⏹');
            break;
          case BetterPlayerEventType.exception:
            final msg = event.parameters?['exception']?.toString() ?? 'Playback error';
            _addLog('❌ EXCEPTION: $msg');
            _safeSetState(() { _error = msg; _isLoading = false; _debugPlayerState = 'ERROR ❌'; });
            break;
          default:
            break;
        }
      };
      _controller!.addEventsListener(_eventListener!);

      _safeSetState(() => _isLoading = false);
    } catch (e) {
      _addLog('❌ FATAL: $e');
      _safeSetState(() { _error = e.toString(); _isLoading = false; _debugPlayerState = 'FAILED ❌'; });
    }
  }

  void _startHideTimer() {
    _hideTimer?.cancel();
    _hideTimer = Timer(const Duration(seconds: 4), () {
      if (mounted && _isPlaying) _controlsVisible = false;
    });
  }

  void _toggleControls() {
    _controlsVisible = !_controlsVisible;
    if (_controlsVisible && _isPlaying) _startHideTimer();
  }

  void _togglePlay() {
    if (_isPlaying) {
      _controller?.pause();
    } else {
      _controller?.play();
    }
  }

  void _seekRelative(int seconds) {
    final target = (_position + seconds).clamp(0.0, _duration);
    _controller?.seekTo(Duration(milliseconds: (target * 1000).toInt()));
    setState(() => _position = target);
  }

  void toggleFullscreen() {
    if (!_isFullscreen) {
      // ── ENTER FULLSCREEN ──
      SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky);
      SystemChrome.setPreferredOrientations([DeviceOrientation.landscapeLeft, DeviceOrientation.landscapeRight]);
      _safeSetState(() => _isFullscreen = true);
      widget.onFullscreenChanged?.call(true);
    } else {
      // ── EXIT FULLSCREEN ──
      SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
      SystemChrome.setPreferredOrientations([DeviceOrientation.portraitUp]);
      _safeSetState(() => _isFullscreen = false);
      widget.onFullscreenChanged?.call(false);
    }
  }

  // ── XP TIMER ──
  void _startXpTimer() {
    _xpTimer?.cancel();
    // Check daily cap on start
    ExpService.isDailyCapReached().then((capped) {
      if (capped) _dailyCapReached = true;
    });

    _xpTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!_isPlaying || _isDisposed) return;
      _realWatchSeconds++;

      // Award 5 XP every 5 real minutes of playback (speed-independent)
      const thresholdSeconds = 5 * 60; // always 300 real seconds
      final elapsed = _realWatchSeconds - _lastXpCheckpoint;

      if (elapsed >= thresholdSeconds && !_dailyCapReached) {
        _lastXpCheckpoint = _realWatchSeconds;
        _xpAwarded += 5;
        _syncXpToServer();
        if (mounted) {
          XpNotification.show(context, 5, '5 min watch', isFullscreen: _isFullscreen);
        }
        // Re-check daily cap
        ExpService.isDailyCapReached().then((capped) {
          if (capped) {
            _dailyCapReached = true;
            if (mounted) {
              XpNotification.show(context, 0, 'Daily XP cap reached!', isFullscreen: _isFullscreen);
            }
          }
        });
      }

      // Completion bonus: 10 XP when video reaches 90%+ progress
      if (!_completionBonusAwarded && !_dailyCapReached && _duration > 0 && _position > 0) {
        final progress = _position / _duration;
        if (progress >= 0.9) {
          _completionBonusAwarded = true;
          _xpAwarded += 10;
          _syncXpToServer();
          if (mounted) {
            Future.delayed(const Duration(milliseconds: 500), () {
              if (mounted) XpNotification.show(context, 10, 'Lecture completed!', isBonus: true, isFullscreen: _isFullscreen);
            });
          }
        }
      }
    });
  }

  void _syncXpToServer() {
    final userId = FirebaseAuth.instance.currentUser?.uid;
    final appId = widget.appId ?? '';
    final videoId = '${widget.batchId}_${widget.childId}';
    if (userId == null || appId.isEmpty) return;

    ExpService.awardVideoXp(
      userId: userId,
      appId: appId,
      videoId: videoId,
      xp: _xpAwarded,
      watchMinutes: (_realWatchSeconds / 60).round(),
    );

    // Save playback progress locally
    _savePlaybackProgress();
  }

  Future<void> _savePlaybackProgress() async {
    if (_duration <= 0) return;
    final prefs = await SharedPreferences.getInstance();
    final progress = (_position / _duration).clamp(0.0, 1.0);
    // Key format: progress_batchId_childId
    await prefs.setDouble('progress_${widget.batchId}_${widget.childId}', progress);

    // Also store if fully completed (90%+)
    if (progress >= 0.9) {
      await prefs.setBool('completed_${widget.batchId}_${widget.childId}', true);
    }
  }

  // ── HOLD-TO-SPEED GESTURES ──
  void _onHoldStart() {
    _speedBeforeHold = _playbackSpeed;
    _controller?.setSpeed(2.0);
    _safeSetState(() {
      _isHoldingSpeed = true;
      _showSpeedOverlay = true;
      _playbackSpeed = 2.0;
    });
    HapticFeedback.mediumImpact();
  }

  void _onHoldUpdate(double dx) {
    // Slide right = faster, left = slower
    double newSpeed = (_speedBeforeHold + (dx / 150)).clamp(0.5, 2.0);
    // Snap to nearest 0.25
    newSpeed = (newSpeed * 4).round() / 4;
    if (newSpeed != _playbackSpeed) {
      _controller?.setSpeed(newSpeed);
      _safeSetState(() => _playbackSpeed = newSpeed);
      HapticFeedback.selectionClick();
    }
  }

  void _onHoldEnd() {
    if (!_isHoldingSpeed) return;
    _safeSetState(() {
      _isHoldingSpeed = false;
      _showSpeedOverlay = false;
    });
    // Keep the speed user slid to (don't reset)
  }

  void _onDoubleTapLeft() {
    _seekRelative(-10);
    setState(() => _showLeftSeek = true);
    _leftSeekAnim.forward(from: 0).then((_) {
      if (mounted) setState(() => _showLeftSeek = false);
    });
  }

  void _onDoubleTapRight() {
    _seekRelative(10);
    setState(() => _showRightSeek = true);
    _rightSeekAnim.forward(from: 0).then((_) {
      if (mounted) setState(() => _showRightSeek = false);
    });
  }

  void _showSpeedPicker() {
    _hideTimer?.cancel();
    showModalBottomSheet(
      context: context,
      backgroundColor: const Color(0xFF1E293B),
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (_) => SafeArea(
        child: SingleChildScrollView(
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 16),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(width: 40, height: 4, decoration: BoxDecoration(color: Colors.white24, borderRadius: BorderRadius.circular(2))),
                const SizedBox(height: 16),
                Text('Playback Speed', style: GoogleFonts.lexend(fontSize: 16, fontWeight: FontWeight.w700, color: Colors.white)),
                const SizedBox(height: 8),
                ..._speeds.reversed.map((speed) {
                  final selected = speed == _playbackSpeed;
                  return ListTile(
                    onTap: () {
                      _controller?.setSpeed(speed);
                      setState(() => _playbackSpeed = speed);
                      Navigator.pop(context);
                      if (_isPlaying) _startHideTimer();
                    },
                    leading: AnimatedContainer(
                      duration: const Duration(milliseconds: 200),
                      width: 24, height: 24,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: selected ? _accent : Colors.transparent,
                        border: Border.all(color: selected ? _accent : Colors.white38, width: 2),
                      ),
                      child: selected ? const Icon(Icons.check, color: Colors.white, size: 14) : null,
                    ),
                    title: Text('${speed}x', style: GoogleFonts.lexend(
                      fontSize: 15,
                      fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                      color: selected ? Colors.white : Colors.white70,
                    )),
                    trailing: selected ? Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(color: _accent.withValues(alpha: 0.2), borderRadius: BorderRadius.circular(6)),
                      child: Text('Current', style: GoogleFonts.lexend(fontSize: 11, color: _accent, fontWeight: FontWeight.w600)),
                    ) : null,
                  );
                }),
              ],
            ),
          ),
        ),
      ),
    );
  }

  void _showQualityPicker() {
    _hideTimer?.cancel();
    final tracks = _controller?.betterPlayerAsmsTracks ?? [];
    final videoTracks = tracks.where((t) => (t.height ?? 0) > 0).toList();
    // Sort by height descending (1080p first)
    videoTracks.sort((a, b) => (b.height ?? 0).compareTo(a.height ?? 0));

    showModalBottomSheet(
      context: context,
      backgroundColor: const Color(0xFF1E293B),
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (_) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(width: 40, height: 4, decoration: BoxDecoration(color: Colors.white24, borderRadius: BorderRadius.circular(2))),
              const SizedBox(height: 16),
              Text('Video Quality', style: GoogleFonts.lexend(fontSize: 16, fontWeight: FontWeight.w700, color: Colors.white)),
              const SizedBox(height: 4),
              Text('Current: $_selectedQuality', style: GoogleFonts.lexend(fontSize: 12, color: Colors.white38)),
              const SizedBox(height: 8),
              // Auto option
              ListTile(
                onTap: () {
                  _controller?.setTrack(BetterPlayerAsmsTrack.defaultTrack());
                  setState(() => _selectedQuality = 'Auto');
                  Navigator.pop(context);
                  if (_isPlaying) _startHideTimer();
                },
                leading: AnimatedContainer(
                  duration: const Duration(milliseconds: 200),
                  width: 24, height: 24,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: _selectedQuality == 'Auto' ? Colors.amber : Colors.transparent,
                    border: Border.all(color: _selectedQuality == 'Auto' ? Colors.amber : Colors.white38, width: 2),
                  ),
                  child: _selectedQuality == 'Auto' ? const Icon(Icons.check, color: Colors.white, size: 14) : null,
                ),
                title: Text('Auto', style: GoogleFonts.lexend(
                  fontSize: 15,
                  fontWeight: _selectedQuality == 'Auto' ? FontWeight.w700 : FontWeight.w500,
                  color: _selectedQuality == 'Auto' ? Colors.white : Colors.white70,
                )),
                subtitle: Text('Best quality for your connection', style: GoogleFonts.lexend(fontSize: 11, color: Colors.white54)),
                trailing: _selectedQuality == 'Auto' ? Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(color: Colors.amber.withValues(alpha: 0.2), borderRadius: BorderRadius.circular(6)),
                  child: Text('Current', style: GoogleFonts.lexend(fontSize: 11, color: Colors.amber, fontWeight: FontWeight.w600)),
                ) : null,
              ),
              if (videoTracks.isEmpty)
                Padding(
                  padding: const EdgeInsets.all(16),
                  child: Text('Quality options will appear once the video starts playing',
                    style: GoogleFonts.lexend(fontSize: 12, color: Colors.white38),
                    textAlign: TextAlign.center,
                  ),
                )
              else
                ...videoTracks.map((track) {
                  final label = '${track.height}p';
                  final bitrate = track.bitrate != null ? '${(track.bitrate! / 1000000).toStringAsFixed(1)} Mbps' : '';
                  final isSelected = _selectedQuality == label;
                  final isHD = (track.height ?? 0) >= 720;
                  return ListTile(
                    onTap: () {
                      _controller?.setTrack(track);
                      setState(() => _selectedQuality = label);
                      Navigator.pop(context);
                      if (_isPlaying) _startHideTimer();
                    },
                    leading: AnimatedContainer(
                      duration: const Duration(milliseconds: 200),
                      width: 24, height: 24,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: isSelected ? _accent : Colors.transparent,
                        border: Border.all(color: isSelected ? _accent : Colors.white38, width: 2),
                      ),
                      child: isSelected ? const Icon(Icons.check, color: Colors.white, size: 14) : null,
                    ),
                    title: Row(children: [
                      Text(label, style: GoogleFonts.lexend(
                        fontSize: 15,
                        fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                        color: isSelected ? Colors.white : Colors.white70,
                      )),
                      if (isHD) ...[
                        const SizedBox(width: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
                          decoration: BoxDecoration(color: _accent.withValues(alpha: 0.2), borderRadius: BorderRadius.circular(4)),
                          child: Text('HD', style: GoogleFonts.lexend(fontSize: 9, fontWeight: FontWeight.w800, color: _accent)),
                        ),
                      ],
                    ]),
                    subtitle: bitrate.isNotEmpty ? Text(bitrate, style: GoogleFonts.lexend(fontSize: 11, color: Colors.white54)) : null,
                    trailing: isSelected ? Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(color: _accent.withValues(alpha: 0.2), borderRadius: BorderRadius.circular(6)),
                      child: Text('Current', style: GoogleFonts.lexend(fontSize: 11, color: _accent, fontWeight: FontWeight.w600)),
                    ) : null,
                  );
                }),
            ],
          ),
        ),
      ),
    );
  }

  String _fmt(double seconds) {
    final d = Duration(seconds: seconds.toInt());
    final h = d.inHours;
    final m = d.inMinutes.remainder(60);
    final s = d.inSeconds.remainder(60);
    if (h > 0) return '${h.toString().padLeft(2, '0')}:${m.toString().padLeft(2, '0')}:${s.toString().padLeft(2, '0')}';
    return '${m.toString().padLeft(2, '0')}:${s.toString().padLeft(2, '0')}';
  }

  @override
  void dispose() {
    // 1. Mark disposed FIRST — stops event listener calling setState
    _isDisposed = true;
    _hideTimer?.cancel();
    _xpTimer?.cancel();
    // 2. Final XP sync before leaving
    if (_xpAwarded > 0) _syncXpToServer();
    _leftSeekAnim.dispose();
    _rightSeekAnim.dispose();
    // 3. Remove event listener before touching controller
    if (_eventListener != null) {
      _controller?.removeEventsListener(_eventListener!);
    }
    // 4. STOP audio immediately — this is what prevents background audio
    //    after the user presses the back button.
    _controller?.pause();
    _controller?.videoPlayerController?.dispose();
    _controller?.dispose();
    
    WakelockPlus.disable();
    
    // 5. Restore orientation & system UI
    SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
    SystemChrome.setPreferredOrientations([DeviceOrientation.portraitUp]);
    // 6. Remove lifecycle observer
    WidgetsBinding.instance.removeObserver(this);
    _mqttService?.disconnect();
    _mqttService?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final screenWidth = MediaQuery.of(context).size.width;
    final screenHeight = MediaQuery.of(context).size.height;
    final videoHeight = _isFullscreen 
        ? screenHeight 
        : (screenWidth * 9 / 16).clamp(0.0, screenHeight * 0.42);

    return Container(
      width: screenWidth,
      height: videoHeight,
      color: Colors.black,
      child: ClipRRect(
        child: _buildVideoArea(),
      ),
    );
  }

  Widget _buildVideoArea() {

    if (_isLoading) {
      return Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft, end: Alignment.bottomRight,
            colors: [Color(0xFF0F172A), Color(0xFF1E293B), Color(0xFF0F172A)],
          ),
        ),
        child: Center(child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
          _buildPulseLoader(),
          const SizedBox(height: 20),
          Text('Preparing your lecture...', 
            style: GoogleFonts.lexend(fontSize: 14, fontWeight: FontWeight.w500, color: Colors.white, letterSpacing: 0.5)),
          const SizedBox(height: 6),
          Text('Wait a moment while we secure the stream', 
            style: GoogleFonts.lexend(fontSize: 11, color: Colors.white38)),
        ])),
      );
    }


    if (_error != null) {
      return Container(
        color: _bg,
        child: Center(child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
          Container(
            width: 64, height: 64,
            decoration: BoxDecoration(color: Colors.redAccent.withValues(alpha: 0.15), shape: BoxShape.circle),
            child: const Icon(Icons.error_outline_rounded, size: 36, color: Colors.redAccent),
          ),
          const SizedBox(height: 16),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 32),
            child: Text(_error!, style: GoogleFonts.lexend(fontSize: 12, color: Colors.white60), textAlign: TextAlign.center, maxLines: 3, overflow: TextOverflow.ellipsis),
          ),
          const SizedBox(height: 20),
          ElevatedButton.icon(
            onPressed: _initPlayer,
            style: ElevatedButton.styleFrom(backgroundColor: _accent, foregroundColor: Colors.white, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))),
            icon: const Icon(Icons.refresh_rounded, size: 18),
            label: Text('Retry', style: GoogleFonts.lexend(fontWeight: FontWeight.w600)),
          ),
        ])),
      );
    }

    return GestureDetector(
      onTap: _toggleControls,
      child: Stack(
        fit: StackFit.expand,
        children: [
          // Native video
          if (_controller != null)
            ClipRRect(
              child: BetterPlayer(controller: _controller!),
            ),

          // Gesture zones: double-tap seek + hold-to-speed
          Row(children: [
            // Left half: double-tap to rewind
            Expanded(child: GestureDetector(
              onDoubleTap: _onDoubleTapLeft,
              behavior: HitTestBehavior.translucent,
              child: _showLeftSeek ? _buildSeekIndicator(Icons.replay_10, '-10s', true) : const SizedBox.expand(),
            )),
            // Right half: double-tap forward + hold for 2x + slide to adjust
            Expanded(child: GestureDetector(
              onDoubleTap: _onDoubleTapRight,
              onLongPress: _onHoldStart,
              onLongPressMoveUpdate: (details) => _onHoldUpdate(details.localOffsetFromOrigin.dx),
              onLongPressEnd: (_) => _onHoldEnd(),
              behavior: HitTestBehavior.translucent,
              child: _showRightSeek ? _buildSeekIndicator(Icons.forward_10, '+10s', false) : const SizedBox.expand(),
            )),
          ]),

          // Speed overlay (hold gesture) — clean accent pill
          if (_showSpeedOverlay)
            Positioned(
              top: 16, left: 0, right: 0,
              child: Center(
                child: TweenAnimationBuilder<double>(
                  tween: Tween(begin: 0.0, end: 1.0),
                  duration: const Duration(milliseconds: 200),
                  builder: (_, v, child) => Opacity(opacity: v, child: Transform.scale(scale: 0.85 + 0.15 * v, child: child)),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                    decoration: BoxDecoration(
                      gradient: const LinearGradient(colors: [Color(0xFF6366F1), Color(0xFF818CF8)]),
                      borderRadius: BorderRadius.circular(20),
                      boxShadow: [BoxShadow(color: _accent.withValues(alpha: 0.4), blurRadius: 12, offset: const Offset(0, 4))],
                    ),
                    child: Row(mainAxisSize: MainAxisSize.min, children: [
                      const Icon(Icons.fast_forward_rounded, color: Colors.white, size: 16),
                      const SizedBox(width: 6),
                      Text('${_playbackSpeed}x', style: GoogleFonts.lexend(fontSize: 15, fontWeight: FontWeight.w800, color: Colors.white)),
                    ]),
                  ),
                ),
              ),
            ),

          // Buffering spinner — clean, no glassmorphism
          if (_isBuffering)
            Center(
              child: Container(
                width: 48, height: 48,
                decoration: BoxDecoration(
                  color: Colors.black.withValues(alpha: 0.45),
                  shape: BoxShape.circle,
                ),
                child: Padding(
                  padding: const EdgeInsets.all(8),
                  child: CircularProgressIndicator(strokeWidth: 3, color: _accent),
                ),
              ),
            ),

          // ── DEBUG OVERLAY ──
          if (_showDebug) _buildDebugOverlay(),

          // Controls overlay
          AnimatedOpacity(
            opacity: _controlsVisible ? 1.0 : 0.0,
            duration: const Duration(milliseconds: 300),
            child: IgnorePointer(
              ignoring: !_controlsVisible,
              child: _buildControls(),
            ),
          ),
          
          // Poll Overlay
          // Poll Overlay - Wrapped in Align and constrained for better layout
          if (_mqttService != null)
             Align(
               alignment: Alignment.topRight,
               child: Padding(
                 padding: const EdgeInsets.only(top: 8, right: 8),
                 child: LivePollOverlay(pollStream: _mqttService!.pollStream),
               ),
             ),
        ],
      ),
    );
  }
  /// ── DEBUG OVERLAY ──
  Widget _buildDebugOverlay() {
    return Positioned.fill(
      child: IgnorePointer(
        child: Container(
          color: Colors.black.withValues(alpha: 0.7),
          padding: const EdgeInsets.all(8),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _debugRow('\ud83c\udfac Format', _debugFormat),
              _debugRow('\ud83d\udd10 DRM', _debugDrmStatus),
              _debugRow('\u2699\ufe0f State', _debugPlayerState),
              _debugRow('\ud83d\udd17 URL', _debugUrl),
              const SizedBox(height: 4),
              Container(height: 1, color: Colors.white24),
              const SizedBox(height: 4),
              Expanded(
                child: ListView.builder(
                  itemCount: _debugLogs.length,
                  reverse: true,
                  itemBuilder: (_, i) {
                    final log = _debugLogs[_debugLogs.length - 1 - i];
                    Color color = Colors.white70;
                    if (log.contains('\u274c') || log.contains('ERROR') || log.contains('FATAL')) {
                      color = Colors.redAccent;
                    } else if (log.contains('\u2705')) {
                      color = Colors.greenAccent;
                    } else if (log.contains('\u26a0\ufe0f')) {
                      color = Colors.amber;
                    } else if (log.contains('\u23f3')) {
                      color = Colors.lightBlueAccent;
                    }
                    return Text(log, style: TextStyle(fontSize: 9, color: color, fontFamily: 'monospace', height: 1.4),
                      maxLines: 2, overflow: TextOverflow.ellipsis);
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _debugRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 2),
      child: Row(children: [
        Text('$label: ', style: const TextStyle(fontSize: 9, color: Colors.amber, fontFamily: 'monospace', fontWeight: FontWeight.bold)),
        Expanded(child: Text(value, style: const TextStyle(fontSize: 9, color: Colors.white, fontFamily: 'monospace'), overflow: TextOverflow.ellipsis)),
      ]),
    );
  }

  Widget _buildSeekIndicator(IconData icon, String label, bool isLeft) {
    return AnimatedBuilder(
      animation: isLeft ? _leftSeekAnim : _rightSeekAnim,
      builder: (_, __) {
        final value = isLeft ? _leftSeekAnim.value : _rightSeekAnim.value;
        return Stack(
          fit: StackFit.expand,
          children: [
            // Ripple background
            Positioned.fill(
              child: Align(
                alignment: isLeft ? Alignment.centerLeft : Alignment.centerRight,
                child: Opacity(
                  opacity: (0.4 - value * 0.4).clamp(0.0, 1.0),
                  child: Container(
                    width: double.infinity,
                    decoration: BoxDecoration(
                      gradient: RadialGradient(
                        center: isLeft ? Alignment.centerLeft : Alignment.centerRight,
                        radius: 0.8,
                        colors: [Colors.white.withValues(alpha: 0.12), Colors.transparent],
                      ),
                    ),
                  ),
                ),
              ),
            ),
            // Icon + label
            Center(
              child: Opacity(
                opacity: (1.0 - value).clamp(0.0, 1.0),
                child: Transform.scale(
                  scale: 1.0 + value * 0.15,
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                    Icon(icon, color: Colors.white, size: 32),
                    const SizedBox(height: 4),
                    Text(label, style: GoogleFonts.lexend(color: Colors.white, fontSize: 13, fontWeight: FontWeight.w700)),
                  ]),
                ),
              ),
            ),
          ],
        );
      },
    );
  }

  Widget _buildControls() {
    return Container(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter, end: Alignment.bottomCenter,
          colors: [Colors.black.withValues(alpha: 0.6), Colors.transparent, Colors.transparent, Colors.black.withValues(alpha: 0.75)],
          stops: const [0.0, 0.2, 0.55, 1.0],
        ),
      ),
      child: Column(children: [
        // Top bar
        Padding(
          padding: const EdgeInsets.fromLTRB(8, 4, 8, 0),
          child: Row(children: [
            if (_isFullscreen)
              IconButton(icon: const Icon(Icons.arrow_back_rounded, color: Colors.white), onPressed: toggleFullscreen),
            if (_isFullscreen) ...[
              const SizedBox(width: 4),
              Expanded(child: Text(widget.title, style: GoogleFonts.lexend(color: Colors.white, fontSize: 14, fontWeight: FontWeight.w600), maxLines: 1, overflow: TextOverflow.ellipsis)),
            ],
            const Spacer(),
          ]),
        ),

        const Spacer(),

        // Center play/pause + skip
        Row(mainAxisAlignment: MainAxisAlignment.center, children: [
          _centerBtn(Icons.replay_10_rounded, () { _seekRelative(-10); _startHideTimer(); }),
          const SizedBox(width: 36),
          GestureDetector(
            onTap: () { _togglePlay(); _startHideTimer(); },
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 200),
              width: 60, height: 60,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: const LinearGradient(
                  begin: Alignment.topLeft, end: Alignment.bottomRight,
                  colors: [Color(0xFF6366F1), Color(0xFF818CF8)],
                ),
                boxShadow: [BoxShadow(color: _accent.withValues(alpha: 0.5), blurRadius: 16, offset: const Offset(0, 4))],
              ),
              child: Icon(_isPlaying ? Icons.pause_rounded : Icons.play_arrow_rounded, color: Colors.white, size: 34),
            ),
          ),
          const SizedBox(width: 36),
          _centerBtn(Icons.forward_10_rounded, () { _seekRelative(10); _startHideTimer(); }),
        ]),

        const Spacer(),

        // Bottom: seekbar + controls
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
          child: Column(children: [
            // Seekbar
            SliderTheme(
              data: SliderThemeData(
                trackHeight: 3.5,
                thumbShape: const RoundSliderThumbShape(enabledThumbRadius: 7),
                overlayShape: const RoundSliderOverlayShape(overlayRadius: 16),
                activeTrackColor: _accent,
                inactiveTrackColor: Colors.white.withValues(alpha: 0.25),
                thumbColor: Colors.white,
                overlayColor: _accent.withValues(alpha: 0.2),
              ),
              child: Slider(
                value: _duration > 0 ? _position.clamp(0, _duration) : 0,
                max: _duration > 0 ? _duration : 1,
                onChanged: (v) {
                  setState(() => _position = v);
                  // Guard: only seek if video is initialized
                  final isInit = _controller?.videoPlayerController?.value.initialized ?? false;
                  if (isInit) {
                    _controller?.seekTo(Duration(milliseconds: (v * 1000).toInt()));
                  }
                },
                onChangeStart: (_) => _hideTimer?.cancel(),
                onChangeEnd: (_) => _startHideTimer(),
              ),
            ),
            // Time + Speed + Fullscreen
            Row(children: [
              Text('${_fmt(_position)} / ${_fmt(_duration)}',
                style: GoogleFonts.lexend(fontSize: 12, fontWeight: FontWeight.w500, color: Colors.white70)),
              const Spacer(),
              // Quality pill
              GestureDetector(
                onTap: _showQualityPicker,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                  decoration: BoxDecoration(
                    color: _selectedQuality != 'Auto' ? _accent.withValues(alpha: 0.25) : Colors.white.withValues(alpha: 0.15),
                    borderRadius: BorderRadius.circular(8),
                    border: _selectedQuality != 'Auto' ? Border.all(color: _accent.withValues(alpha: 0.5)) : null,
                  ),
                  child: Row(mainAxisSize: MainAxisSize.min, children: [
                    Icon(Icons.tune_rounded, size: 13, color: _selectedQuality != 'Auto' ? _accent : Colors.white70),
                    const SizedBox(width: 4),
                    Text(_selectedQuality, style: GoogleFonts.lexend(
                      fontSize: 11, fontWeight: FontWeight.w700,
                      color: _selectedQuality != 'Auto' ? _accent : Colors.white,
                    )),
                  ]),
                ),
              ),
              const SizedBox(width: 8),
              // Speed pill
              GestureDetector(
                onTap: _showSpeedPicker,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                  decoration: BoxDecoration(
                    color: _playbackSpeed != 1.0 ? _accent.withValues(alpha: 0.25) : Colors.white.withValues(alpha: 0.15),
                    borderRadius: BorderRadius.circular(8),
                    border: _playbackSpeed != 1.0 ? Border.all(color: _accent.withValues(alpha: 0.5)) : null,
                  ),
                  child: Text('${_playbackSpeed}x', style: GoogleFonts.lexend(
                    fontSize: 12, fontWeight: FontWeight.w700,
                    color: _playbackSpeed != 1.0 ? _accent : Colors.white,
                  )),
                ),
              ),
              const SizedBox(width: 16),
              GestureDetector(
                onTap: toggleFullscreen,
                child: Icon(_isFullscreen ? Icons.fullscreen_exit_rounded : Icons.fullscreen_rounded, color: Colors.white, size: 28),
              ),
            ]),
          ]),
        ),
      ]),
    );
  }

  Widget _centerBtn(IconData icon, VoidCallback onTap) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        width: 44, height: 44,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: Colors.white.withValues(alpha: 0.12),
        ),
        child: Icon(icon, color: Colors.white, size: 28),
      ),
    );
  }

  Widget _buildPulseLoader() {
    return const _TriangleLoader();
  }
}

// ── TRIANGLE LOADER (CSS-accurate port) ──
// Traces a glowing accent segment around a triangle outline with a leading dot.
class _TriangleLoader extends StatefulWidget {
  const _TriangleLoader();
  @override
  State<_TriangleLoader> createState() => _TriangleLoaderState();
}

class _TriangleLoaderState extends State<_TriangleLoader> with SingleTickerProviderStateMixin {
  late AnimationController _ctrl;

  @override
  void initState() {
    super.initState();
    _ctrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 3000))..repeat();
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _ctrl,
      builder: (_, __) => CustomPaint(
        size: const Size(64, 60),
        painter: _TriangleLoaderPainter(progress: _ctrl.value),
      ),
    );
  }
}

class _TriangleLoaderPainter extends CustomPainter {
  final double progress;
  _TriangleLoaderPainter({required this.progress});

  // CSS cubic-bezier(0.785, 0.135, 0.15, 0.86)
  static const _ease = Cubic(0.785, 0.135, 0.15, 0.86);
  static const _pathColor = Color(0xFF2F3545);
  static const _dotColor = Color(0xFF6366F1); // VidyaX accent

  /// Applies per-segment easing (3 segments, each 1/3 of the animation)
  /// to match the CSS keyframe behavior where cubic-bezier applies within each keyframe interval.
  double _segmentedEase(double t) {
    if (t < 1 / 3) {
      return _ease.transform(t * 3) / 3;
    } else if (t < 2 / 3) {
      return 1 / 3 + _ease.transform((t - 1 / 3) * 3) / 3;
    } else {
      return 2 / 3 + _ease.transform((t - 2 / 3) * 3) / 3;
    }
  }

  @override
  void paint(Canvas canvas, Size size) {
    // Triangle vertices — CSS viewBox="0 0 86 80", points="43 8 79 72 7 72"
    final sx = size.width / 86;
    final sy = size.height / 80;
    final p1 = Offset(43 * sx, 8 * sy);   // top
    final p2 = Offset(79 * sx, 72 * sy);  // bottom-right
    final p3 = Offset(7 * sx, 72 * sy);   // bottom-left

    final path = Path()
      ..moveTo(p1.dx, p1.dy)
      ..lineTo(p2.dx, p2.dy)
      ..lineTo(p3.dx, p3.dy)
      ..close();

    // 1) Static triangle outline
    canvas.drawPath(path, Paint()
      ..color = _pathColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3.5
      ..strokeJoin = StrokeJoin.round
      ..strokeCap = StrokeCap.round);

    // 2) Animated tracer segment
    final metric = path.computeMetrics().first;
    final total = metric.length;
    final eased = _segmentedEase(progress);
    final head = eased * total;
    final segLen = total * 0.33;
    final tail = head - segLen;

    Path tracer;
    if (tail >= 0) {
      tracer = metric.extractPath(tail, head);
    } else {
      tracer = metric.extractPath(0, head);
      tracer.addPath(metric.extractPath(total + tail, total), Offset.zero);
    }
    canvas.drawPath(tracer, Paint()
      ..color = _dotColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3.5
      ..strokeJoin = StrokeJoin.round
      ..strokeCap = StrokeCap.round);

    // 3) Leading dot
    final tangent = metric.getTangentForOffset(head % total);
    if (tangent != null) {
      canvas.drawCircle(tangent.position, 4, Paint()..color = _dotColor);
    }
  }

  @override
  bool shouldRepaint(covariant _TriangleLoaderPainter old) => old.progress != progress;
}
