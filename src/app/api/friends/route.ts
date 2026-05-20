import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler, sanitizeParam } from '@/lib/api-auth';

/**
 * Social Connections / Friends API
 */
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const action = sanitizeParam(searchParams.get('action'));

        if (action === 'search') {
            const query = sanitizeParam(searchParams.get('query'));
            if (!query || query.length < 2) {
                return NextResponse.json({ success: true, data: [] });
            }

            // Search users by display name (name column in Supabase)
            const { data: users, error } = await supabaseAdmin
                .from('users')
                .select('id, name')
                .ilike('name', `%${query}%`)
                .limit(20);

            if (error) throw error;
            return NextResponse.json({ success: true, data: users || [] });
        }

        if (action === 'list') {
            const userId = sanitizeParam(searchParams.get('userId'));
            if (!userId) {
                return NextResponse.json({ success: false, error: 'userId is required' }, { status: 400 });
            }

            // 1. Fetch active friendships (status = 'accepted')
            const { data: friendsData, error: friendsErr } = await supabaseAdmin
                .from('friendships')
                .select('*')
                .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
                .eq('status', 'accepted');

            if (friendsErr) throw friendsErr;

            // 2. Fetch pending incoming friend requests
            const { data: pendingData, error: pendingErr } = await supabaseAdmin
                .from('friendships')
                .select('*')
                .eq('receiver_id', userId)
                .eq('status', 'pending');

            if (pendingErr) throw pendingErr;

            // 3. Extract all friend UIDs to resolve usernames
            const friendUids = new Set<string>();
            const pendingUids = new Set<string>();

            friendsData?.forEach(f => {
                friendUids.add(f.sender_id === userId ? f.receiver_id : f.sender_id);
            });
            pendingData?.forEach(f => {
                pendingUids.add(f.sender_id);
            });

            const allUids = [...friendUids, ...pendingUids];
            let userMap: Record<string, string> = {};

            if (allUids.length > 0) {
                const { data: userProfiles } = await supabaseAdmin
                    .from('users')
                    .select('id, name')
                    .in('id', allUids);
                
                userProfiles?.forEach(u => {
                    userMap[u.id] = u.name || 'Student';
                });
            }

            // Format active friends list
            const friendsList = Array.from(friendUids).map(uid => ({
                userId: uid,
                name: userMap[uid] || 'Student',
            }));

            // Format pending requests list
            const pendingList = pendingData?.map(f => ({
                id: f.id,
                senderId: f.sender_id,
                name: userMap[f.sender_id] || 'Student',
                createdAt: f.created_at,
            })) || [];

            return NextResponse.json({
                success: true,
                data: {
                    friends: friendsList,
                    pending: pendingList,
                }
            });
        }

        return NextResponse.json({ success: false, error: 'Invalid GET action' }, { status: 400 });
    });
}

export async function POST(request: Request) {
    return securedHandler(request, async () => {
        const body = await request.json();
        const action = sanitizeParam(body.action);

        if (action === 'request') {
            const senderId = sanitizeParam(body.senderId);
            const receiverId = sanitizeParam(body.receiverId);

            if (!senderId || !receiverId) {
                return NextResponse.json({ success: false, error: 'senderId and receiverId required' }, { status: 400 });
            }
            if (senderId === receiverId) {
                return NextResponse.json({ success: false, error: 'Cannot add yourself as a friend' }, { status: 400 });
            }

            // Check if friendship or request already exists
            const { data: existing } = await supabaseAdmin
                .from('friendships')
                .select('*')
                .or(`and(sender_id.eq.${senderId},receiver_id.eq.${receiverId}),and(sender_id.eq.${receiverId},receiver_id.eq.${senderId})`)
                .maybeSingle();

            if (existing) {
                if (existing.status === 'accepted') {
                    return NextResponse.json({ success: false, error: 'Already friends' }, { status: 400 });
                }
                return NextResponse.json({ success: false, error: 'Friend request already pending' }, { status: 400 });
            }

            // Insert new request
            const { error: insertErr } = await supabaseAdmin
                .from('friendships')
                .insert({
                    sender_id: senderId,
                    receiver_id: receiverId,
                    status: 'pending',
                });

            if (insertErr) throw insertErr;

            return NextResponse.json({ success: true, message: 'Friend request sent!' });
        }

        if (action === 'respond') {
            const requestId = sanitizeParam(body.requestId);
            const response = sanitizeParam(body.response); // 'accepted' | 'declined'

            if (!requestId || !response) {
                return NextResponse.json({ success: false, error: 'requestId and response required' }, { status: 400 });
            }

            if (response === 'accepted') {
                const { error: updateErr } = await supabaseAdmin
                    .from('friendships')
                    .update({
                        status: 'accepted',
                        updated_at: new Date().toISOString(),
                    })
                    .eq('id', requestId);

                if (updateErr) throw updateErr;
            } else {
                // Delete request if declined/removed
                const { error: deleteErr } = await supabaseAdmin
                    .from('friendships')
                    .delete()
                    .eq('id', requestId);

                if (deleteErr) throw deleteErr;
            }

            return NextResponse.json({ success: true, message: `Request successfully ${response}!` });
        }

        return NextResponse.json({ success: false, error: 'Invalid POST action' }, { status: 400 });
    });
}
