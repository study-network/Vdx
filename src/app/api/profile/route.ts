import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';
import { AUTH_RATE_LIMIT } from '@/lib/rate-limiter';

// PUT: Upsert user profile (Public/User)
export async function PUT(request: Request) {
    return securedHandler(request, async () => {
        try {
            const body = await request.json();

            // Validate required fields
            if (!body.id || !body.email || !body.name) {
                return NextResponse.json(
                    { success: false, error: 'id, email, and name are required' }, 
                    { status: 400 }
                );
            }

            const { error } = await supabaseAdmin
                .from('users')
                .upsert({
                    id: body.id,
                    email: body.email,
                    name: body.name,
                    profilePicture: body.profilePicture || null,
                    fieldOfStudy: body.fieldOfStudy || null,
                    class: body.class || null,
                    referral: body.referral || null,
                    profileCompleted: body.profileCompleted ?? false,
                }, { onConflict: 'id' });

            if (error) throw error;

            return NextResponse.json({ success: true, message: 'Profile updated successfully' }, { status: 200 });
        } catch (error: any) {
            console.error('[API Profile] Error:', error);
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { rateConfig: AUTH_RATE_LIMIT, requireVxToken: true });
}
