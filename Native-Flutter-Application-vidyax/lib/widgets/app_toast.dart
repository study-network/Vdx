import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

enum ToastType { success, error, warning, info }

class AppToast {
  static void show(
    BuildContext context,
    String message, {
    ToastType type = ToastType.info,
    Duration duration = const Duration(seconds: 3),
  }) {
    ScaffoldMessenger.of(context).clearSnackBars();

    final config = _getConfig(type);
    final isDark = Theme.of(context).brightness == Brightness.dark;

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(6),
              decoration: BoxDecoration(
                color: (isDark ? Colors.black : Colors.white).withValues(alpha: 0.2),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Icon(config.icon, color: isDark ? Colors.black87 : Colors.white, size: 18),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                message,
                style: GoogleFonts.lexend(
                  fontSize: 13,
                  fontWeight: FontWeight.w500,
                  color: isDark ? Colors.black87 : Colors.white,
                  height: 1.3,
                ),
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ],
        ),
        backgroundColor: isDark ? config.color.withValues(alpha: 0.9) : config.color,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        margin: const EdgeInsets.fromLTRB(16, 0, 16, 20),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        elevation: 8,
        duration: duration,
        dismissDirection: DismissDirection.horizontal,
      ),
    );
  }

  static _ToastConfig _getConfig(ToastType type) {
    switch (type) {
      case ToastType.success:
        return _ToastConfig(color: const Color(0xFF059669), icon: Icons.check_circle_rounded);
      case ToastType.error:
        return _ToastConfig(color: const Color(0xFFDC2626), icon: Icons.error_rounded);
      case ToastType.warning:
        return _ToastConfig(color: const Color(0xFFD97706), icon: Icons.warning_rounded);
      case ToastType.info:
        return _ToastConfig(color: const Color(0xFF2563EB), icon: Icons.info_rounded);
    }
  }
}

class _ToastConfig {
  final Color color;
  final IconData icon;
  const _ToastConfig({required this.color, required this.icon});
}
