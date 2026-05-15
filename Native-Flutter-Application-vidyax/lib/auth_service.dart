import 'package:firebase_auth/firebase_auth.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:flutter/foundation.dart' show kIsWeb, debugPrint;

class AuthService {
  final FirebaseAuth _auth = FirebaseAuth.instance;
  
  // GoogleSignIn is a singleton in 7.x.x
  late final GoogleSignIn _googleSignIn;

  AuthService() {
    if (!kIsWeb) {
      _googleSignIn = GoogleSignIn.instance;
    }
  }

  // Initialize Google Sign-In (call once in main.dart)
  Future<void> init() async {
    if (kIsWeb) return;
    try {
      // serverClientId = the Web client ID from google-services.json (client_type: 3)
      // This is required for Firebase Auth credential exchange
      await _googleSignIn.initialize(
        serverClientId: '339458117732-a78g7bgh1cm19tel5bcr3raoua20qing.apps.googleusercontent.com',
      );
      debugPrint('[AuthService] Google Sign-In initialized successfully');
    } catch (e) {
      debugPrint('[AuthService] Error initializing Google Sign-In: $e');
    }
  }

  // Handle Google Sign-In
  Future<UserCredential?> signInWithGoogle() async {
    try {
      if (kIsWeb) {
        GoogleAuthProvider authProvider = GoogleAuthProvider();
        return await _auth.signInWithPopup(authProvider);
      } else {
        debugPrint('[AuthService] Starting Google authenticate()...');
        
        // authenticate() throws GoogleSignInException on failure in 7.x
        final GoogleSignInAccount googleUser = await _googleSignIn.authenticate();
        debugPrint('[AuthService] Authenticated: ${googleUser.email}');

        // Get idToken from authentication
        final String? idToken = googleUser.authentication.idToken;
        debugPrint('[AuthService] Got idToken: ${idToken != null ? "yes" : "null"}');

        if (idToken == null) {
          debugPrint('[AuthService] idToken is null - cannot create Firebase credential');
          return null;
        }

        // Create Firebase credential with just idToken (accessToken is optional)
        final AuthCredential credential = GoogleAuthProvider.credential(
          idToken: idToken,
        );

        // Sign in to Firebase
        final userCredential = await _auth.signInWithCredential(credential);
        debugPrint('[AuthService] Firebase sign-in successful: ${userCredential.user?.email}');
        return userCredential;
      }
    } on GoogleSignInException catch (e) {
      debugPrint('[AuthService] GoogleSignInException: code=${e.code}, description=${e.description}');
      return null;
    } catch (e) {
      debugPrint('[AuthService] Error signing in with Google: $e');
      return null;
    }
  }

  // Handle Sign-Out
  Future<void> signOut() async {
    try {
      if (!kIsWeb) {
        await _googleSignIn.signOut();
      }
      await _auth.signOut();
    } catch (e) {
      debugPrint('[AuthService] Error signing out: $e');
    }
  }

  // Get current user stream
  Stream<User?> get userChanges => _auth.authStateChanges();
  
  // Get current user
  User? get currentUser => _auth.currentUser;
}
