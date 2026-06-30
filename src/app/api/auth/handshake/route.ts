import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler, sanitize } from '@/lib/api-auth';
import { AUTH_RATE_LIMIT } from '@/lib/rate-limiter';
import { firebaseAdmin } from '@/lib/firebase-admin';
import crypto from 'crypto';

export async function POST(request: Request) {
  // Handshake route does NOT require the VX token initially, only the x-api-key (API Secret)
  return securedHandler(
    request,
    async () => {
      try {
        const authHeader = request.headers.get('Authorization');
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
          return NextResponse.json(
            { success: false, error: 'Unauthorized. Firebase ID Token is required.' },
            { status: 401 }
          );
        }

        const body = await request.json();
        const { userId, email, name, deviceInfo } = body;

        const idToken = authHeader.substring(7);
        let decodedToken;
        
        if (process.env.NODE_ENV === 'development' && idToken === 'mock_firebase_id_token') {
          decodedToken = { uid: userId, email: email };
        } else {
          try {
            decodedToken = await firebaseAdmin.auth().verifyIdToken(idToken);
          } catch (authError: any) {
            console.error('[Handshake Auth Error]:', authError.message);
            return NextResponse.json(
              { success: false, error: 'Unauthorized. Invalid Firebase ID Token.' },
              { status: 401 }
            );
          }
        }

        if (!userId || !email) {
          return NextResponse.json(
            { success: false, error: 'Missing userId or email in request body.' },
            { status: 400 }
          );
        }

        // Validate that token matches the requested userId/uid
        if (decodedToken.uid !== userId) {
          return NextResponse.json(
            { success: false, error: 'Unauthorized. Token user mismatch.' },
            { status: 401 }
          );
        }

        const sanitizedUserId = sanitize(userId);
        const sanitizedEmail = sanitize(email).toLowerCase();
        const sanitizedName = sanitize(name || '');

        // Fetch user from users table
        const { data: existingUser, error: selectError } = await supabaseAdmin
          .from('users')
          .select('*')
          .eq('id', sanitizedUserId)
          .maybeSingle();

        if (selectError) {
          return NextResponse.json(
            { success: false, error: 'Database error occurred during user lookup.' },
            { status: 500 }
          );
        }

        let vxToken = '';
        let userRecord = null;

        if (existingUser) {
          // Check user status
          if (existingUser.status === 'banned') {
            return NextResponse.json(
              { success: false, error: 'Suspended. Your account has been suspended/banned.' },
              { status: 403 }
            );
          }

          vxToken = existingUser.vx_token;
          if (!vxToken) {
            // Generate a token if missing (retrofitting old users)
            vxToken = 'vx_tok_' + crypto.randomBytes(16).toString('hex');
          }

          // Update user's latest name, device_info, and vx_token
          const { data: updatedUser, error: updateError } = await supabaseAdmin
            .from('users')
            .update({
              name: sanitizedName || existingUser.name,
              vx_token: vxToken,
              device_info: deviceInfo || existingUser.device_info || {},
            })
            .eq('id', sanitizedUserId)
            .select()
            .single();

          if (updateError) {
            return NextResponse.json(
              { success: false, error: 'Failed to update user registration.' },
              { status: 500 }
            );
          }

          userRecord = updatedUser;
        } else {
          // New User signup
          vxToken = 'vx_tok_' + crypto.randomBytes(16).toString('hex');

          const { data: newUser, error: insertError } = await supabaseAdmin
            .from('users')
            .insert({
              id: sanitizedUserId,
              email: sanitizedEmail,
              name: sanitizedName || 'VidyaX User',
              vx_token: vxToken,
              device_info: deviceInfo || {},
              status: 'active',
              profileCompleted: false,
            })
            .select()
            .single();

          if (insertError) {
            return NextResponse.json(
              { success: false, error: 'Failed to register new user.' },
              { status: 500 }
            );
          }

          userRecord = newUser;
        }

        return NextResponse.json({
          success: true,
          message: 'Handshake complete.',
          vxToken,
          user: userRecord,
          newUser: !existingUser,
        });

      } catch (err: any) {
        return NextResponse.json(
          { success: false, error: 'Invalid request body.' },
          { status: 400 }
        );
      }
    },
    { rateConfig: AUTH_RATE_LIMIT, requireVxToken: false }
  );
}
