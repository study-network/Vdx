import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { messaging } from '@/lib/firebase-admin';

// POST: Add a new notification and send FCM push
export async function POST(request: Request) {
    try {
        const body = await request.json();

        // Validation — title and message are required, appId defaults to 'vidyax'
        const title = typeof body.title === 'string' ? body.title.trim() : '';
        const message = typeof body.message === 'string' ? body.message.trim() : '';
        const appId = typeof body.appId === 'string' ? body.appId.trim() : 'vidyax';
        const type = ['info', 'update', 'alert', 'promo'].includes(body.type) ? body.type : 'info';

        if (!title || !message) {
            return NextResponse.json({ success: false, error: 'Title and message are required' }, { status: 400 });
        }
        if (title.length > 150) {
            return NextResponse.json({ success: false, error: 'Title must be 150 characters or less' }, { status: 400 });
        }

        // 1. Save to Supabase
        const { data: newNotification, error } = await supabaseAdmin
            .from('notifications')
            .insert([{ appId, title, message, type }])
            .select()
            .single();

        if (error) throw error;

        // 2. Send FCM push notification via topic
        let fcmResult = null;
        if (messaging) {
            try {
                // Topic: 'vidyax_global' for global, 'app_{appId}' for app-specific
                const topic = appId === 'vidyax'
                    ? 'vidyax_global'
                    : `app_${appId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;

                fcmResult = await messaging.send({
                    topic,
                    notification: {
                        title,
                        body: message,
                    },
                    data: {
                        type,
                        appId,
                        notificationId: newNotification?.id?.toString() || '',
                    },
                    android: {
                        priority: 'high',
                        notification: {
                            channelId: 'vidyax_high',
                            priority: 'high',
                            defaultSound: true,
                        },
                    },
                });
                console.log('[FCM] Push sent to topic:', topic, 'Result:', fcmResult);
            } catch (fcmError: any) {
                console.error('[FCM] Push failed:', fcmError.message);
                // Don't fail the whole request — notification is saved even if push fails
            }
        }

        return NextResponse.json({
            success: true,
            data: newNotification,
            pushSent: !!fcmResult,
        });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

// GET: Fetch notifications (optional: for a specific app, or all)
export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const appId = searchParams.get('appId');

        let query = supabaseAdmin.from('notifications').select('*').order('createdAt', { ascending: false });

        if (appId) {
            query = query.eq('appId', appId);
        }

        const { data: notifications, error } = await query;
        if (error) throw error;

        return NextResponse.json({ success: true, data: notifications ?? [] });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

// DELETE: Remove a notification by id
export async function DELETE(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');

        if (!id) {
            return NextResponse.json({ success: false, error: 'Notification ID is required' }, { status: 400 });
        }

        const { error } = await supabaseAdmin
            .from('notifications')
            .delete()
            .eq('id', id);

        if (error) throw error;

        return NextResponse.json({ success: true });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
