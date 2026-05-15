import { NextResponse } from 'next/server';
import { securedHandler, sanitize } from '@/lib/api-auth';
import { createClient } from '@supabase/supabase-js';

function getSupabase() {
    return createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );
}

export async function GET(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const firebaseUid = sanitize(searchParams.get('firebaseUid'), 50);

        if (!firebaseUid) {
            return NextResponse.json(
                { success: false, error: 'firebaseUid required.' },
                { status: 400 }
            );
        }

        const supabase = getSupabase();
        const { data, error } = await supabase
            .from('pw_tokens')
            .select('pwUserId, pwName, pwPhone, expiresAt, updatedAt')
            .eq('userId', firebaseUid)
            .maybeSingle();

        if (error || !data) {
            return NextResponse.json({
                success: true,
                loggedIn: false,
            });
        }

        const isExpired = new Date(data.expiresAt) < new Date();

        return NextResponse.json({
            success: true,
            loggedIn: !isExpired,
            expired: isExpired,
            pwUser: {
                id: data.pwUserId,
                name: data.pwName,
                phone: data.pwPhone,
            },
            expiresAt: data.expiresAt,
        });
    });
}
