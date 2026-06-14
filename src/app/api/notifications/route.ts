export const maxDuration = 10;

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { messaging } from '@/lib/firebase-admin';
import { securedHandler } from '@/lib/api-auth';
import { applyRateLimit } from '@/lib/api-auth';
import { API_RATE_LIMIT } from '@/lib/rate-limiter';

// POST: Add a new notification and send FCM push (Admin only)
export async function POST(request: Request) {
    return securedHandler(request, async () => {
        try {
            const body = await request.json();

            const title = typeof body.title === 'string' ? body.title.trim() : '';
            const message = typeof body.message === 'string' ? body.message.trim() : '';
            const appId = typeof body.appId === 'string' ? body.appId.trim() : 'vidyax';
            const type = ['info', 'update', 'alert', 'promo'].includes(body.type) ? body.type : 'info';
            const image = typeof body.image === 'string' ? body.image.trim() : '';
            const link = typeof body.link === 'string' ? body.link.trim() : '';

            if (!title || !message) {
                return NextResponse.json({ success: false, error: 'Title and message are required' }, { status: 400 });
            }

            const dbMessage = (image || link)
                ? JSON.stringify({ text: message, image, link })
                : message;

            // 1. Save to Supabase
            const { data: newNotification, error } = await supabaseAdmin
                .from('notifications')
                .insert([{ appId, title, message: dbMessage, type }])
                .select()
                .single();

            if (error) throw error;

            // 2. Send FCM push (fire and forget — don't block response)
            let fcmResult = null;
            if (messaging) {
                try {
                    const topic = appId === 'vidyax'
                        ? 'vidyax_global'
                        : `app_${appId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;

                    fcmResult = await messaging.send({
                        topic,
                        notification: { title, body: message },
                        data: { 
                            type, 
                            appId, 
                            notificationId: newNotification?.id?.toString() || '',
                            image,
                            link,
                        },
                        android: {
                            priority: 'high',
                            notification: {
                                channelId: 'vidyax_high',
                                priority: 'high',
                                defaultSound: true,
                                imageUrl: image || undefined,
                            },
                        },
                    });
                } catch (fcmError: any) {
                    console.error('[FCM] Push failed:', fcmError.message);
                }
            }

            return NextResponse.json({ success: true, data: newNotification, pushSent: !!fcmResult });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}

// GET: Fetch notifications (PUBLIC - rate limited but no auth required)
export async function GET(request: Request) {
    // Apply rate limiting to public endpoint
    const rateLimitError = applyRateLimit(request, API_RATE_LIMIT);
    if (rateLimitError) return rateLimitError;

    try {
        const { searchParams } = new URL(request.url);
        const appId = searchParams.get('appId');

        let query = supabaseAdmin
            .from('notifications')
            .select('*')
            .order('createdAt', { ascending: false })
            .limit(100); // Prevent unbounded result sets

        if (appId) query = query.eq('appId', appId);

        const { data: notifications, error } = await query
            .abortSignal(AbortSignal.timeout(5000)); // 5s timeout guard

        if (error) {
            console.error('[notifications/GET] Supabase error:', error.message);
            // Return empty array instead of 500 — graceful degradation
            return NextResponse.json(
                { success: true, data: [], error: 'Temporary fetch error' },
                {
                    headers: {
                        'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
                    },
                }
            );
        }

        return NextResponse.json(
            { success: true, data: notifications ?? [] },
            {
                headers: {
                    'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
                },
            }
        );
    } catch (error: any) {
        console.error('[notifications/GET] Unhandled error:', error.message);
        // Graceful fallback — never crash, always return valid JSON
        return NextResponse.json(
            { success: true, data: [] },
            {
                status: 200,
                headers: {
                    'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
                },
            }
        );
    }
}

// DELETE: Remove a notification by id (Admin only)
export async function DELETE(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { searchParams } = new URL(request.url);
            const id = searchParams.get('id');

            if (!id) return NextResponse.json({ success: false, error: 'Notification ID is required' }, { status: 400 });

            const { error } = await supabaseAdmin.from('notifications').delete().eq('id', id);
            if (error) throw error;

            return NextResponse.json({ success: true });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}
