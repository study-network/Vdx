import "package:cached_network_image/cached_network_image.dart";
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide User;
import 'package:flutter/foundation.dart' show kIsWeb;
import 'widgets/app_toast.dart';

const Color _primaryColor = Color(0xFF000AC3);
const Color _bg = Color(0xFFF8FAFC);
const Color _slate800 = Color(0xFF1E293B);
const Color _slate500 = Color(0xFF64748B);

class EditProfileScreen extends StatefulWidget {
  final Map<String, dynamic>? userData;
  const EditProfileScreen({super.key, this.userData});

  @override
  State<EditProfileScreen> createState() => _EditProfileScreenState();
}

class _EditProfileScreenState extends State<EditProfileScreen> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _nameCtrl;
  String? _selectedField;
  String? _selectedClass;
  bool _saving = false;

  // Must match values stored in Supabase by profile_setup_screen
  final _studyFields = const [
    {'value': 'jee', 'label': 'JEE (Mains & Advanced)'},
    {'value': 'neet', 'label': 'NEET'},
    {'value': 'foundation', 'label': 'Foundation'},
    {'value': 'school', 'label': 'School'},
    {'value': 'other', 'label': 'Other'},
  ];
  final _classes = ['6th Class', '7th Class', '8th Class', '9th Class', '10th Class', '11th Class', '12th Class'];

  @override
  void initState() {
    super.initState();
    _nameCtrl = TextEditingController(text: widget.userData?['name'] ?? '');
    _selectedField = widget.userData?['fieldOfStudy']?.toString();
    _selectedClass = widget.userData?['class']?.toString();
    // Validate that stored values exist in our lists
    if (_selectedField != null && !_studyFields.any((f) => f['value'] == _selectedField)) {
      _selectedField = null;
    }
    if (_selectedClass != null && !_classes.contains(_selectedClass)) {
      _selectedClass = null;
    }
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    super.dispose();
  }

  String _getInitials(String name) {
    if (name.isEmpty) return 'U';
    final parts = name.trim().split(RegExp(r'\s+'));
    if (parts.length > 1) return '${parts[0][0]}${parts.last[0]}'.toUpperCase();
    return name[0].toUpperCase();
  }

  Future<void> _saveProfile() async {
    if (!_formKey.currentState!.validate()) return;
    if (_selectedField == null || _selectedClass == null) {
      AppToast.show(context, 'Please fill all fields', type: ToastType.warning);
      return;
    }

    setState(() => _saving = true);

    try {
      final user = FirebaseAuth.instance.currentUser;
      if (user == null) throw Exception('Not logged in');

      await Supabase.instance.client.from('users').upsert({
        'id': user.uid,
        'email': user.email,
        'name': _nameCtrl.text.trim(),
        'profilePicture': user.photoURL,
        'fieldOfStudy': _selectedField,
        'class': _selectedClass,
        'profileCompleted': true,
      });

      if (mounted) {
        AppToast.show(context, 'Profile updated!', type: ToastType.success);
        Navigator.pop(context, true); // Return true to trigger refresh
      }
    } catch (e) {
      if (mounted) {
        AppToast.show(context, 'Error: $e', type: ToastType.error);
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = FirebaseAuth.instance.currentUser;
    final photoUrl = user?.photoURL;
    final displayName = _nameCtrl.text.isNotEmpty ? _nameCtrl.text : (user?.displayName ?? 'User');
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final slate800 = isDark ? Colors.white : const Color(0xFF1E293B);
    final slate500 = isDark ? Colors.white70 : const Color(0xFF64748B);
    final cardBg = isDark ? const Color(0xFF1E293B) : Colors.white;
    final dividerColor = isDark ? Colors.white10 : const Color(0xFFF1F5F9);

    return Scaffold(
      appBar: AppBar(
        elevation: 0,
        scrolledUnderElevation: 0,
        leading: IconButton(
          icon: Icon(Icons.arrow_back_ios_new, size: 20, color: slate800),
          onPressed: () => Navigator.pop(context),
        ),
        title: Text('Edit Profile', style: GoogleFonts.lexend(fontSize: 20, fontWeight: FontWeight.w700, color: slate800)),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Container(height: 1, color: dividerColor),
        ),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 16),
            child: TextButton(
              onPressed: _saving ? null : _saveProfile,
              child: _saving
                  ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: _primaryColor))
                  : Text('Save', style: GoogleFonts.lexend(fontSize: 15, fontWeight: FontWeight.w700, color: _primaryColor)),
            ),
          ),
        ],
      ),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 32, 20, 40),
          children: [
            // ── Avatar ──
            Center(
              child: Stack(
                children: [
                  Container(
                    width: 120,
                    height: 120,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: Colors.white,
                      border: Border.all(color: _primaryColor, width: 3),
                      boxShadow: [BoxShadow(color: _primaryColor.withValues(alpha: 0.15), blurRadius: 20, offset: const Offset(0, 6))],
                    ),
                    child: Padding(
                      padding: const EdgeInsets.all(4),
                      child: Container(
                        decoration: const BoxDecoration(
                          shape: BoxShape.circle,
                          color: Color(0xFFE2E8F0),
                        ),
                        clipBehavior: Clip.antiAlias,
                        child: photoUrl != null
                            ? CachedNetworkImage(imageUrl:
                                kIsWeb ? 'https://corsproxy.io/?${Uri.encodeComponent(photoUrl)}' : photoUrl,
                                fit: BoxFit.cover,
                                  errorWidget: (context, url, error) => Center(
                                  child: Text(_getInitials(displayName), style: GoogleFonts.lexend(fontSize: 36, fontWeight: FontWeight.bold, color: _primaryColor)),
                                ),
                              )
                            : Center(
                                child: Text(_getInitials(displayName), style: GoogleFonts.lexend(fontSize: 36, fontWeight: FontWeight.bold, color: _primaryColor)),
                              ),
                      ),
                    ),
                  ),
                  Positioned(
                    bottom: 0,
                    right: 0,
                    child: Container(
                      width: 36,
                      height: 36,
                      decoration: BoxDecoration(
                        color: _primaryColor,
                        shape: BoxShape.circle,
                        border: Border.all(color: Colors.white, width: 3),
                        boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.1), blurRadius: 6)],
                      ),
                      child: const Icon(Icons.camera_alt_rounded, size: 16, color: Colors.white),
                    ),
                  ),
                ],
              ),
            ),

            const SizedBox(height: 12),
            Center(
              child: Text(
                user?.email ?? '',
                style: GoogleFonts.lexend(fontSize: 13, color: _slate500, fontWeight: FontWeight.w500),
              ),
            ),

            const SizedBox(height: 36),

            // ── Name Field ──
            _fieldLabel('Full Name', slate800),
            _buildTextField(
              controller: _nameCtrl,
              hint: 'Enter your full name',
              icon: Icons.person_rounded,
              isDark: isDark,
              slate800: slate800,
              slate500: slate500,
              validator: (v) {
                if (v == null || v.trim().isEmpty) return 'Name is required';
                if (v.trim().length < 2) return 'Name too short';
                // Sanitize: only allow letters, spaces, and common name chars
                if (!RegExp(r"^[a-zA-Z\s\.\-']+$").hasMatch(v.trim())) return 'Invalid characters in name';
                return null;
              },
            ),

            const SizedBox(height: 20),

            // ── Field of Study ──
            _fieldLabel('Field of Study', slate800),
            _buildStudyFieldDropdown(isDark, cardBg, slate800, slate500),

            const SizedBox(height: 20),

            // ── Class ──
            _fieldLabel('Class / Year', slate800),
            _buildClassDropdown(isDark, cardBg, slate800, slate500),

            const SizedBox(height: 40),

            // ── Save Button ──
            SizedBox(
              height: 56,
              child: ElevatedButton(
                onPressed: _saving ? null : _saveProfile,
                style: ElevatedButton.styleFrom(
                  backgroundColor: _primaryColor,
                  disabledBackgroundColor: _primaryColor.withValues(alpha: 0.5),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                  elevation: 0,
                ),
                child: _saving
                    ? const SizedBox(width: 24, height: 24, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                    : Text('Save Changes', style: GoogleFonts.lexend(fontSize: 16, fontWeight: FontWeight.w700, color: Colors.white)),
              ),
            ),

            const SizedBox(height: 24),

            // ── Info Card ──
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: const Color(0xFFF0F9FF),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: const Color(0xFFBAE6FD)),
              ),
              child: Row(
                children: [
                  const Icon(Icons.info_outline_rounded, size: 20, color: Color(0xFF0284C7)),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      'Profile photo is synced with your Google account. To change it, update your Google profile picture.',
                      style: GoogleFonts.lexend(fontSize: 11, color: const Color(0xFF0369A1), height: 1.4),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _fieldLabel(String label, Color slate800) {
    return Padding(
      padding: const EdgeInsets.only(left: 4, bottom: 8),
      child: Text(label, style: GoogleFonts.lexend(fontSize: 13, fontWeight: FontWeight.w600, color: slate800)),
    );
  }

  Widget _buildTextField({
    required TextEditingController controller,
    required String hint,
    required IconData icon,
    required bool isDark,
    required Color slate800,
    required Color slate500,
    String? Function(String?)? validator,
  }) {
    return TextFormField(
      controller: controller,
      validator: validator,
      style: GoogleFonts.lexend(fontSize: 15, color: slate800),
      decoration: InputDecoration(
        hintText: hint,
        hintStyle: GoogleFonts.lexend(fontSize: 14, color: isDark ? Colors.white24 : const Color(0xFFCBD5E1)),
        prefixIcon: Icon(icon, size: 20, color: slate500),
        filled: true,
        fillColor: isDark ? const Color(0xFF1E293B) : Colors.white,
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: isDark ? Colors.white10 : const Color(0xFFE2E8F0)),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: isDark ? Colors.white10 : const Color(0xFFE2E8F0)),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: _primaryColor, width: 2),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: Color(0xFFEF4444)),
        ),
      ),
    );
  }

  Widget _buildStudyFieldDropdown(bool isDark, Color cardBg, Color slate800, Color slate500) {
    return Container(
      decoration: BoxDecoration(
        color: cardBg,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: isDark ? Colors.white10 : const Color(0xFFE2E8F0)),
      ),
      child: DropdownButtonFormField<String>(
        value: _selectedField,
        hint: Text('Select your preparation', style: GoogleFonts.lexend(fontSize: 14, color: isDark ? Colors.white24 : const Color(0xFFCBD5E1))),
        icon: Icon(Icons.keyboard_arrow_down_rounded, color: slate500),
        style: GoogleFonts.lexend(fontSize: 15, color: slate800),
        decoration: InputDecoration(
          prefixIcon: Icon(Icons.school_rounded, size: 20, color: slate500),
          contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
          border: InputBorder.none,
        ),
        borderRadius: BorderRadius.circular(14),
        dropdownColor: cardBg,
        items: _studyFields.map((f) => DropdownMenuItem(
          value: f['value'] as String,
          child: Text(f['label'] as String),
        )).toList(),
        onChanged: (v) => setState(() => _selectedField = v),
      ),
    );
  }

  Widget _buildClassDropdown(bool isDark, Color cardBg, Color slate800, Color slate500) {
    return Container(
      decoration: BoxDecoration(
        color: cardBg,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: isDark ? Colors.white10 : const Color(0xFFE2E8F0)),
      ),
      child: DropdownButtonFormField<String>(
        value: _selectedClass,
        hint: Text('Select your class', style: GoogleFonts.lexend(fontSize: 14, color: isDark ? Colors.white24 : const Color(0xFFCBD5E1))),
        icon: Icon(Icons.keyboard_arrow_down_rounded, color: slate500),
        style: GoogleFonts.lexend(fontSize: 15, color: slate800),
        decoration: InputDecoration(
          prefixIcon: Icon(Icons.class_rounded, size: 20, color: slate500),
          contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
          border: InputBorder.none,
        ),
        borderRadius: BorderRadius.circular(14),
        dropdownColor: cardBg,
        items: _classes.map((c) => DropdownMenuItem(value: c, child: Text(c))).toList(),
        onChanged: (v) => setState(() => _selectedClass = v),
      ),
    );
  }
}
