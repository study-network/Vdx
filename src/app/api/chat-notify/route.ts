import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { messaging } from '@/lib/firebase-admin';
import { securedHandler } from '@/lib/api-auth';
import { AUTH_RATE_LIMIT } from '@/lib/rate-limiter';

// In-memory throttle: prevent notification spam (1 per sender per group per 30s)
const recentNotifications = new Map<string, number>();
const THROTTLE_MS = 30_000;

function isThrottled(key: string): boolean {
    const last = recentNotifications.get(key);
    if (last && Date.now() - last < THROTTLE_MS) return true;
    recentNotifications.set(key, Date.now());
    // Cleanup old entries every 100 inserts
    if (recentNotifications.size > 500) {
        const cutoff = Date.now() - THROTTLE_MS;
        for (const [k, v] of recentNotifications.entries()) {
            if (v < cutoff) recentNotifications.delete(k);
        }
    }
    return false;
}

// POST: Send chat notification to group members or DM recipient
export async function POST(request: Request) {
    return securedHandler(request, async () => {
        try {
            if (!messaging) {
                return NextResponse.json({ success: false, error: 'FCM not configured' }, { status: 503 });
            }

            const body = await request.json();
            const type = typeof body.type === 'string' ? body.type.trim() : '';
            const senderId = typeof body.senderId === 'string' ? body.senderId.trim() : '';
            const senderName = typeof body.senderName === 'string' ? body.senderName.trim() : 'Student';
            const messageText = typeof body.messageText === 'string' ? body.messageText.trim() : '';
            const groupId = typeof body.groupId === 'string' ? body.groupId.trim() : '';
            const groupName = typeof body.groupName === 'string' ? body.groupName.trim() : '';
            const receiverId = typeof body.receiverId === 'string' ? body.receiverId.trim() : '';

            if (!senderId || !messageText) {
                return NextResponse.json({ success: false, error: 'Missing senderId or messageText' }, { status: 400 });
            }

            // Throttle check
            const throttleKey = `${type}:${senderId}:${groupId || receiverId}`;
            if (isThrottled(throttleKey)) {
                return NextResponse.json({ success: true, throttled: true });
            }

            let tokens: string[] = [];

            if (type === 'group') {
                // Fetch all group members except sender
                if (!groupId) {
                    return NextResponse.json({ success: false, error: 'Missing groupId for group notification' }, { status: 400 });
                }
                const { data: members } = await supabaseAdmin
                    .from('study_group_members')
                    .select('user_id')
                    .eq('group_id', groupId)
                    .neq('user_id', senderId)
                    .eq('is_banned', false);

                const memberUserIds = (members || []).map((m: any) => m.user_id);

                if (memberUserIds.length > 0) {
                    const { data: tokenRows } = await supabaseAdmin
                        .from('fcm_tokens')
                        .select('token')
                        .in('userId', memberUserIds);
                    tokens = (tokenRows || []).map((t: any) => t.token).filter(Boolean);
                }
            } else if (type === 'dm') {
                // Fetch receiver's FCM token
                if (!receiverId) {
                    return NextResponse.json({ success: false, error: 'Missing receiverId for DM notification' }, { status: 400 });
                }
                const { data: tokenRows } = await supabaseAdmin
                    .from('fcm_tokens')
                    .select('token')
                    .eq('userId', receiverId);
                tokens = (tokenRows || []).map((t: any) => t.token).filter(Boolean);
            } else {
                return NextResponse.json({ success: false, error: 'Invalid type. Use "group" or "dm"' }, { status: 400 });
            }

            if (tokens.length === 0) {
                return NextResponse.json({ success: true, sent: 0, reason: 'No tokens found' });
            }

            // Truncate message preview
            const preview = messageText.length > 100 ? messageText.substring(0, 100) + '...' : messageText;

            // Build notification
            const title = type === 'group'
                ? `${senderName} • ${groupName || 'Study Group'}`
                : senderName;

            const notifBody = type === 'group'
                ? preview
                : preview;

            // Send in batches of 500 (FCM limit)
            let totalSent = 0;
            for (let i = 0; i < tokens.length; i += 500) {
                const batch = tokens.slice(i, i + 500);
                try {
                    const response = await messaging.sendEachForMulticast({
                        tokens: batch,
                        notification: {
                            title,
                            body: notifBody,
                        },
                        data: {
                            type: type === 'group' ? 'group_message' : 'dm_message',
                            groupId: groupId || '',
                            groupName: groupName || '',
                            senderId,
                            senderName,
                            receiverId: receiverId || '',
                        },
                        android: {
                            priority: 'high',
                            notification: {
                                channelId: 'vidyax_chat',
                                icon: '@drawable/ic_notification',
                                clickAction: 'FLUTTER_NOTIFICATION_CLICK',
                            },
                        },
                    });
                    totalSent += response.successCount;

                    // Clean up invalid tokens
                    const failedTokens: string[] = [];
                    response.responses.forEach((resp, idx) => {
                        if (resp.error && (
                            resp.error.code === 'messaging/registration-token-not-registered' ||
                            resp.error.code === 'messaging/invalid-registration-token'
                        )) {
                            failedTokens.push(batch[idx]);
                        }
                    });

                    if (failedTokens.length > 0) {
                        await supabaseAdmin
                            .from('fcm_tokens')
                            .delete()
                            .in('token', failedTokens);
                        console.log(`[chat-notify] Cleaned ${failedTokens.length} stale tokens`);
                    }
                } catch (batchError: any) {
                    console.error(`[chat-notify] Batch send error:`, batchError.message);
                }
            }

            return NextResponse.json({ success: true, sent: totalSent });
        } catch (error: any) {
            console.error('[chat-notify] Error:', error.message);
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { rateConfig: AUTH_RATE_LIMIT });
}
