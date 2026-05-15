import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:url_launcher/url_launcher.dart';

class TelegramFooter extends StatelessWidget {
  final bool isSliver;
  final EdgeInsetsGeometry? padding;

  const TelegramFooter({
    super.key,
    this.isSliver = true,
    this.padding,
  });

  Future<void> _launchUrl(String url, BuildContext context) async {
    final Uri uri = Uri.parse(url);
    if (!await launchUrl(uri, mode: LaunchMode.externalApplication)) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Could not launch Telegram')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    const Color primaryColor = Color(0xFF000AC3);
    final slate900 = isDark ? Colors.white : const Color(0xFF0F172A);
    final slate500 = isDark ? Colors.white70 : const Color(0xFF64748B);
    final slate400 = isDark ? Colors.white38 : const Color(0xFF94A3B8);
    final boxBg = isDark ? Colors.white.withValues(alpha: 0.03) : Colors.white;

    final content = Padding(
      padding: padding ?? const EdgeInsets.symmetric(horizontal: 20),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
        decoration: BoxDecoration(
          gradient: LinearGradient(
            colors: [
              primaryColor.withOpacity(0.06),
              primaryColor.withOpacity(0.10)
            ],
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
          ),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: primaryColor.withOpacity(0.12),
            width: 1.2,
          ),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: boxBg,
                shape: BoxShape.circle,
                boxShadow: [
                  BoxShadow(
                    color: primaryColor.withOpacity(0.1),
                    blurRadius: 12,
                    offset: const Offset(0, 4),
                  )
                ],
              ),
              child: const Icon(
                Icons.telegram_rounded,
                size: 28,
                color: Color(0xFF229ED9),
              ),
            ),
            const SizedBox(height: 12),
            GestureDetector(
              onTap: () => _launchUrl('https://t.me/official_zyrox', context),
              child: RichText(
                textAlign: TextAlign.center,
                text: TextSpan(
                  style: GoogleFonts.lexend(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: slate900,
                  ),
                  children: [
                    const TextSpan(text: 'Made with ❤️ by '),
                    TextSpan(
                      text: 'Bhavishy Gurjar',
                      style: TextStyle(
                        color: primaryColor,
                        decoration: TextDecoration.underline,
                        decorationColor: primaryColor.withOpacity(0.3),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 6),
            Text(
              'More than 11,000 students are trusting us!\nJoin us now for exclusive resources.',
              textAlign: TextAlign.center,
              style: GoogleFonts.lexend(
                fontSize: 11,
                color: slate500,
                height: 1.4,
                fontWeight: FontWeight.w500,
              ),
            ),
            const SizedBox(height: 14),
            // Project Manager Info - Repositioned just above the button
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Text(
                  'Project Manager : ',
                  style: GoogleFonts.lexend(
                    fontSize: 10,
                    color: slate400,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                Text(
                  'Nitesh Prakash',
                  style: GoogleFonts.lexend(
                    fontSize: 10,
                    color: slate900,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            Material(
              color: Colors.transparent,
              child: InkWell(
                onTap: () => _launchUrl('https://t.me/+UK4SmNgpVo1lZjVl', context),
                borderRadius: BorderRadius.circular(14),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 10),
                  decoration: BoxDecoration(
                    gradient: const LinearGradient(
                      colors: [Color(0xFF229ED9), Color(0xFF1A8CC4)],
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                    ),
                    borderRadius: BorderRadius.circular(14),
                    boxShadow: [
                      BoxShadow(
                        color: const Color(0xFF229ED9).withOpacity(0.2),
                        blurRadius: 10,
                        offset: const Offset(0, 4),
                      )
                    ],
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(Icons.send_rounded, size: 16, color: Colors.white),
                      const SizedBox(width: 8),
                      Text(
                        'Join Telegram Now',
                        style: GoogleFonts.lexend(
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                          color: Colors.white,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );

    if (isSliver) {
      return SliverToBoxAdapter(child: content);
    }
    return content;
  }
}
