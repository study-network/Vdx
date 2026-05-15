import "package:cached_network_image/cached_network_image.dart";
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide User;
import 'package:flutter/foundation.dart' show kIsWeb;
import 'main_nav_screen.dart';
import 'api_service.dart';
import 'widgets/app_toast.dart';

const Color primaryColor = Color(0xFF000AC3);
const Color primaryLight = Color(0xFFE0E3FF);
const Color backgroundLight = Color(0xFFFFFFFF);

class ProfileSetupScreen extends StatefulWidget {
  final User user;

  const ProfileSetupScreen({super.key, required this.user});

  @override
  State<ProfileSetupScreen> createState() => _ProfileSetupScreenState();
}

class _ProfileSetupScreenState extends State<ProfileSetupScreen> {
  final TextEditingController _nameController = TextEditingController();
  
  String? _selectedStudyField;
  String? _selectedClass;
  String? _selectedReferral;
  bool _isLoading = false;
  List<String> _studyFields = ['JEE', 'NEET', 'Foundation', 'School', 'Other'];

  @override
  void initState() {
    super.initState();
    _nameController.text = widget.user.displayName ?? '';
    _loadCategories();
  }

  Future<void> _loadCategories() async {
    try {
      final cats = await ApiService.getCategories();
      if (mounted && cats.isNotEmpty) {
        setState(() => _studyFields = cats);
      }
    } catch (_) {
      // Keep default fallback list
    }
  }

  @override
  void dispose() {
    _nameController.dispose();
    super.dispose();
  }

  String _getInitials(String name) {
    if (name.isEmpty) return 'U';
    List<String> parts = name.trim().split(RegExp(r'\s+'));
    if (parts.length > 1) {
      return '${parts[0][0]}${parts[parts.length - 1][0]}'.toUpperCase();
    }
    return name[0].toUpperCase();
  }

  Future<void> _saveProfile() async {
    if (_nameController.text.trim().isEmpty) {
      AppToast.show(context, 'Please enter your full name', type: ToastType.warning);
      return;
    }
    if (_selectedStudyField == null) {
      AppToast.show(context, 'Please select a field of study', type: ToastType.warning);
      return;
    }
    if (_selectedClass == null) {
      AppToast.show(context, 'Please select your class', type: ToastType.warning);
      return;
    }
    if (_selectedReferral == null) {
      AppToast.show(context, 'Please tell us how you heard about us', type: ToastType.warning);
      return;
    }

    setState(() {
      _isLoading = true;
    });

    try {
      final result = await ApiService.updateProfile(
        userId: widget.user.uid,
        email: widget.user.email ?? '',
        name: _nameController.text.trim(),
        photoUrl: widget.user.photoURL,
        fieldOfStudy: _selectedStudyField!,
        userClass: _selectedClass!,
        referral: _selectedReferral!,
      );

      if (result['success'] == false) {
         throw Exception(result['error'] ?? 'Unknown error');
      }

      if (mounted) {
        // Navigate to Home screen
        Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => const MainNavScreen()));
      }

    } catch (e) {
      if (mounted) {
        AppToast.show(context, 'Error saving profile: $e', type: ToastType.error);
      }
    } finally {
      if (mounted) {
        setState(() {
          _isLoading = false;
        });
      }
    }
  }

  Widget _buildDropdown({
    required String label,
    required IconData icon,
    required String? value,
    required String hintText,
    required List<DropdownMenuItem<String>> items,
    required ValueChanged<String?> onChanged,
  }) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final slate900 = isDark ? Colors.white : const Color(0xFF0F172A);
    final slate700 = isDark ? Colors.white : const Color(0xFF334155);
    final slate500 = isDark ? Colors.white70 : const Color(0xFF64748B);
    final slate400 = isDark ? Colors.white60 : const Color(0xFF94A3B8);
    final slate50 = isDark ? const Color(0xFF0F172A) : const Color(0xFFF8FAFC);
    final cardBg = isDark ? const Color(0xFF1E293B) : Colors.white;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(left: 4, bottom: 6),
          child: Text(
            label,
            style: TextStyle(
              fontSize: 14,
              fontWeight: FontWeight.w600,
              color: slate700,
            ),
          ),
        ),
        Container(
          decoration: BoxDecoration(
            color: slate50,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: Colors.transparent),
          ),
          child: DropdownButtonFormField<String>(
            value: value,
            icon: Icon(Icons.keyboard_arrow_down_rounded, color: slate500),
            dropdownColor: isDark ? const Color(0xFF1E293B) : Colors.white,
            borderRadius: BorderRadius.circular(16),
            elevation: 8,
            decoration: InputDecoration(
              prefixIcon: Icon(icon, color: primaryColor, size: 20),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(16),
                borderSide: BorderSide.none,
              ),
              contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
              filled: true,
              fillColor: slate50,
            ),
            hint: Text(
              hintText,
              style: TextStyle(color: slate400, fontSize: 15, fontWeight: FontWeight.w500),
            ),
            style: TextStyle(color: slate900, fontSize: 15, fontWeight: FontWeight.w500),
            items: items.map((item) {
              return DropdownMenuItem<String>(
                value: item.value,
                child: Text(
                  (item.child as Text).data!,
                  style: TextStyle(
                    color: slate900,
                    fontSize: 15,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              );
            }).toList(),
            onChanged: onChanged,
          ),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final slate900 = isDark ? Colors.white : const Color(0xFF0F172A);
    final slate700 = isDark ? Colors.white : const Color(0xFF334155);
    final slate500 = isDark ? Colors.white70 : const Color(0xFF64748B);
    final slate400 = isDark ? Colors.white60 : const Color(0xFF94A3B8);
    final cardBg = isDark ? const Color(0xFF1E293B) : Colors.white;
    final slate50 = isDark ? const Color(0xFF0F172A) : const Color(0xFFF8FAFC);

    return Scaffold(
      appBar: AppBar(
        elevation: 0,
        automaticallyImplyLeading: false,
        toolbarHeight: 90,
        title: Padding(
          padding: const EdgeInsets.only(top: 8.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Set Up Your Profile',
                style: GoogleFonts.lexend(
                  fontSize: 24,
                  fontWeight: FontWeight.bold,
                  color: slate900,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                'Help us personalize your learning experience.',
                style: GoogleFonts.lexend(
                  fontSize: 14,
                  fontWeight: FontWeight.w500,
                  color: slate500,
                ),
              ),
            ],
          ),
        ),
      ),
      body: Stack(
        children: [
          SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(24, 16, 24, 120),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Avatar
                Center(
                  child: Container(
                    width: 112,
                    height: 112,
                    decoration: const BoxDecoration(
                      color: primaryLight,
                      shape: BoxShape.circle,
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: widget.user.photoURL != null
                        ? CachedNetworkImage(imageUrl:
                            // Attempt to load the image. On web, Google often throws CORS/429
                            kIsWeb 
                                ? 'https://corsproxy.io/?${Uri.encodeComponent(widget.user.photoURL!)}' 
                                : widget.user.photoURL!, 
                            fit: BoxFit.cover,
                            errorWidget: (context, error, stackTrace) {
                              // If Google blocks the image due to CORS or 429 Too Many Requests,
                              // fall back gracefully to the initials generator.
                              return Center(
                                child: Text(
                                  _getInitials(_nameController.text.isNotEmpty ? _nameController.text : widget.user.email ?? ''),
                                  style: GoogleFonts.lexend(fontSize: 32, fontWeight: FontWeight.bold, color: primaryColor),
                                ),
                              );
                            },
                          )
                        : Center(
                            child: Text(
                              _getInitials(_nameController.text.isNotEmpty ? _nameController.text : widget.user.email ?? ''),
                              style: GoogleFonts.lexend(fontSize: 32, fontWeight: FontWeight.bold, color: primaryColor),
                            ),
                          ),
                  ),
                ),
                const SizedBox(height: 32),

                // Form Fields
                // Full Name
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Padding(
                      padding: const EdgeInsets.only(left: 4, bottom: 6),
                      child: Text(
                        'Full Name',
                        style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: slate700),
                      ),
                    ),
                    Container(
                      decoration: BoxDecoration(
                        color: cardBg,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: isDark ? Colors.white10 : const Color(0xFFE2E8F0)),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withValues(alpha: 0.04),
                            blurRadius: 8,
                            offset: const Offset(0, 2),
                          ),
                        ],
                      ),
                      child: TextField(
                        controller: _nameController,
                        style: TextStyle(fontSize: 15, fontWeight: FontWeight.w500, color: slate900),
                        decoration: InputDecoration(
                          hintText: 'Enter your name',
                          hintStyle: TextStyle(color: slate400),
                          prefixIcon: Icon(Icons.person, color: slate400, size: 20),
                          border: InputBorder.none,
                          contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
                        ),
                        onChanged: (val) {
                          if (widget.user.photoURL == null) {
                            setState(() {}); // Update initials
                          }
                        },
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 20),

                // Email Address (Read-Only)
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Padding(
                      padding: const EdgeInsets.only(left: 4, bottom: 6),
                      child: Text(
                        'Email Address',
                        style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: slate700),
                      ),
                    ),
                    Container(
                      decoration: BoxDecoration(
                        color: slate50,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: isDark ? Colors.white10 : const Color(0xFFE2E8F0)),
                      ),
                      child: TextField(
                        controller: TextEditingController(text: widget.user.email ?? ''),
                        readOnly: true,
                        style: TextStyle(fontSize: 15, fontWeight: FontWeight.w500, color: slate500),
                        decoration: InputDecoration(
                          prefixIcon: Icon(Icons.mail, color: slate400, size: 20),
                          suffixIcon: Icon(Icons.lock, color: slate400, size: 18),
                          border: InputBorder.none,
                          contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
                        ),
                      ),
                    ),
                    const Padding(
                      padding: EdgeInsets.only(left: 4, top: 6),
                      child: Text(
                        'Linked to your Google account',
                        style: TextStyle(fontSize: 11, color: Color(0xFF94A3B8)),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 20),

                // Field of Study
                _buildDropdown(
                  label: 'Field of Study',
                  icon: Icons.school,
                  value: _selectedStudyField,
                  hintText: 'Select your field',
                  items: _studyFields.map((field) {
                    return DropdownMenuItem<String>(
                      value: field.toLowerCase(),
                      child: Text(field),
                    );
                  }).toList(),
                  onChanged: (val) => setState(() => _selectedStudyField = val),
                ),
                const SizedBox(height: 20),

                // Class
                _buildDropdown(
                  label: 'Class',
                  icon: Icons.menu_book,
                  value: _selectedClass,
                  hintText: 'Select your class',
                  items: [
                    '6th Class', '7th Class', '8th Class', '9th Class', 
                    '10th Class', '11th Class', '12th Class'
                  ].map((String val) {
                    return DropdownMenuItem<String>(
                      value: val,
                      child: Text(val),
                    );
                  }).toList(),
                  onChanged: (val) => setState(() => _selectedClass = val),
                ),
                const SizedBox(height: 20),

                // Referral
                _buildDropdown(
                  label: 'How did you hear about us?',
                  icon: Icons.campaign,
                  value: _selectedReferral,
                  hintText: 'Select an option',
                  items: const [
                    DropdownMenuItem(value: 'youtube', child: Text('YouTube')),
                    DropdownMenuItem(value: 'instagram', child: Text('Instagram')),
                    DropdownMenuItem(value: 'facebook', child: Text('Facebook')),
                    DropdownMenuItem(value: 'search', child: Text('Search Engine')),
                    DropdownMenuItem(value: 'other', child: Text('Other')),
                  ],
                  onChanged: (val) => setState(() => _selectedReferral = val),
                ),
              ],
            ),
          ),
          
          // Bottom Fixed Button
          Positioned(
            left: 0,
            right: 0,
            bottom: 0,
            child: Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                color: cardBg,
                border: Border(top: BorderSide(color: isDark ? Colors.white10 : const Color(0xFFF8FAFC))),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withValues(alpha: 0.05),
                    offset: const Offset(0, -10),
                    blurRadius: 40,
                    spreadRadius: -15,
                  ),
                ],
              ),
              child: SafeArea(
                top: false,
                child: ElevatedButton(
                  onPressed: _isLoading ? null : _saveProfile,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: primaryColor,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 18),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16),
                    ),
                    elevation: 5,
                    shadowColor: primaryColor.withValues(alpha: 0.3),
                  ),
                  child: _isLoading
                      ? const SizedBox(
                          height: 24, width: 24, 
                          child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2.5)
                        )
                      : Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Text(
                              'Save & Continue',
                              style: GoogleFonts.lexend(
                                fontSize: 16,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                            const SizedBox(width: 8),
                            const Icon(Icons.arrow_forward, size: 20),
                          ],
                        ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
