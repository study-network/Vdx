import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler, sanitizeParam } from '@/lib/api-auth';
import { randomInt } from 'crypto';

// Helper to generate a random 6-character alphanumeric uppercase invite code
function generateInviteCode(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
        // Securely select a random character to prevent prediction attacks
        code += chars.charAt(randomInt(0, chars.length));
    }
    return code;
}

/**
 * Administrative Study Groups Management Endpoint
 * Protected: Admin Only
 */
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const action = sanitizeParam(searchParams.get('action'));

        if (action === 'list') {
            const { data: groups, error } = await supabaseAdmin
                .from('study_groups')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) throw error;
            return NextResponse.json({ success: true, data: groups || [] });
        }

        if (action === 'members') {
            const groupId = sanitizeParam(searchParams.get('groupId'));
            if (!groupId) {
                return NextResponse.json({ success: false, error: 'groupId is required' }, { status: 400 });
            }

            // 1. Fetch group membership
            const { data: members, error: membersErr } = await supabaseAdmin
                .from('study_group_members')
                .select('user_id, joined_at, is_banned, suspended_until, role')
                .eq('group_id', groupId)
                .order('joined_at', { ascending: true });

            if (membersErr) throw membersErr;
            if (!members || members.length === 0) {
                return NextResponse.json({ success: true, data: [] });
            }

            // 2. Fetch user names from the users profile table to show on roster
            const userIds = members.map(m => m.user_id);
            const { data: profiles, error: profilesErr } = await supabaseAdmin
                .from('users')
                .select('id, name')
                .in('id', userIds);

            if (profilesErr) throw profilesErr;

            const profileMap = new Map(profiles?.map(p => [p.id, p.name]) || []);

            const roster = members.map(m => ({
                userId: m.user_id,
                name: profileMap.get(m.user_id) || 'Student',
                joinedAt: m.joined_at,
                isBanned: m.is_banned,
                suspendedUntil: m.suspended_until,
                role: m.role
            }));

            return NextResponse.json({ success: true, data: roster });
        }

        // Fetch messages for admin chat panel
        if (action === 'messages') {
            const groupId = sanitizeParam(searchParams.get('groupId'));
            if (!groupId) {
                return NextResponse.json({ success: false, error: 'groupId is required' }, { status: 400 });
            }

            const { data: messages, error } = await supabaseAdmin
                .from('study_group_messages')
                .select('*')
                .eq('group_id', groupId)
                .order('created_at', { ascending: false })
                .limit(100);

            if (error) throw error;
            return NextResponse.json({ success: true, data: (messages || []).reverse() });
        }

        return NextResponse.json({ success: false, error: 'Invalid GET action' }, { status: 400 });
    }, { adminOnly: true });
}

export async function POST(request: Request) {
    return securedHandler(request, async () => {
        const body = await request.json();
        const action = sanitizeParam(body.action);

        if (action === 'create') {
            const name = sanitizeParam(body.name);
            const description = sanitizeParam(body.description) || '';
            const examCategory = sanitizeParam(body.examCategory) || 'General';
            const isPrivate = body.isPrivate === true;
            const weeklyXpGoal = body.weeklyXpGoal ? parseInt(body.weeklyXpGoal) : 5000;
            const maxMembers = body.maxMembers ? parseInt(body.maxMembers) : 90;

            if (!name) {
                return NextResponse.json({ success: false, error: 'Group name is required' }, { status: 400 });
            }

            // Generate unique invite code
            let inviteCode = generateInviteCode();
            let isUnique = false;
            let attempts = 0;

            while (!isUnique && attempts < 5) {
                const { data: existing } = await supabaseAdmin
                    .from('study_groups')
                    .select('id')
                    .eq('invite_code', inviteCode)
                    .maybeSingle();

                if (!existing) {
                    isUnique = true;
                } else {
                    inviteCode = generateInviteCode();
                    attempts++;
                }
            }

            // Create Group (created_by is set to a special constant representing Admin)
            const { data: group, error } = await supabaseAdmin
                .from('study_groups')
                .insert({
                    name,
                    description,
                    exam_category: examCategory,
                    invite_code: inviteCode,
                    created_by: 'admin_panel',
                    weekly_xp_goal: weeklyXpGoal,
                    is_private: isPrivate,
                    max_members: maxMembers
                })
                .select()
                .single();

            if (error) throw error;
            return NextResponse.json({ success: true, data: group });
        }

        if (action === 'moderate') {
            const groupId = sanitizeParam(body.groupId);
            const userId = sanitizeParam(body.userId);
            const isBanned = body.isBanned === true;
            const suspendedUntil = body.suspendedUntil || null; // ISO string

            if (!groupId || !userId) {
                return NextResponse.json({ success: false, error: 'groupId and userId required' }, { status: 400 });
            }

            const { data, error } = await supabaseAdmin
                .from('study_group_members')
                .update({
                    is_banned: isBanned,
                    suspended_until: suspendedUntil
                })
                .eq('group_id', groupId)
                .eq('user_id', userId)
                .select()
                .single();

            if (error) throw error;
            return NextResponse.json({ success: true, data });
        }

        // Update group settings (name, avatar, schedule, self-destruct, member limit)
        if (action === 'update') {
            const groupId = sanitizeParam(body.groupId);
            if (!groupId) {
                return NextResponse.json({ success: false, error: 'groupId is required' }, { status: 400 });
            }

            const updatePayload: Record<string, any> = {};

            if (body.name !== undefined) updatePayload.name = sanitizeParam(body.name);
            if (body.description !== undefined) updatePayload.description = sanitizeParam(body.description);
            if (body.avatarUrl !== undefined) updatePayload.avatar_url = body.avatarUrl;
            if (body.maxMembers !== undefined) updatePayload.max_members = Math.min(Math.max(parseInt(body.maxMembers) || 5, 5), 90);
            if (body.isPrivate !== undefined) updatePayload.is_private = body.isPrivate === true;
            if (body.weeklyXpGoal !== undefined) updatePayload.weekly_xp_goal = parseInt(body.weeklyXpGoal) || 5000;
            if (body.chatStartTime !== undefined) updatePayload.chat_start_time = body.chatStartTime || null;
            if (body.chatEndTime !== undefined) updatePayload.chat_end_time = body.chatEndTime || null;
            if (body.selfDestructEnabled !== undefined) updatePayload.self_destruct_enabled = body.selfDestructEnabled === true;
            if (body.selfDestructHours !== undefined) updatePayload.self_destruct_hours = parseInt(body.selfDestructHours) || 24;

            if (Object.keys(updatePayload).length === 0) {
                return NextResponse.json({ success: false, error: 'No fields to update' }, { status: 400 });
            }

            const { data, error } = await supabaseAdmin
                .from('study_groups')
                .update(updatePayload)
                .eq('id', groupId)
                .select()
                .single();

            if (error) throw error;
            return NextResponse.json({ success: true, data });
        }

        // Refresh invite code
        if (action === 'refresh_invite') {
            const groupId = sanitizeParam(body.groupId);
            if (!groupId) {
                return NextResponse.json({ success: false, error: 'groupId is required' }, { status: 400 });
            }

            let newCode = generateInviteCode();
            let isUnique = false;
            let attempts = 0;
            while (!isUnique && attempts < 5) {
                const { data: existing } = await supabaseAdmin
                    .from('study_groups')
                    .select('id')
                    .eq('invite_code', newCode)
                    .maybeSingle();
                if (!existing) { isUnique = true; } else { newCode = generateInviteCode(); attempts++; }
            }

            const { data, error } = await supabaseAdmin
                .from('study_groups')
                .update({ invite_code: newCode })
                .eq('id', groupId)
                .select()
                .single();

            if (error) throw error;
            return NextResponse.json({ success: true, data });
        }

        // Admin sends message to a group
        if (action === 'send_message') {
            const groupId = sanitizeParam(body.groupId);
            const messageText = sanitizeParam(body.messageText);

            if (!groupId || !messageText) {
                return NextResponse.json({ success: false, error: 'groupId and messageText are required' }, { status: 400 });
            }

            const { data, error } = await supabaseAdmin
                .from('study_group_messages')
                .insert({
                    group_id: groupId,
                    user_id: 'admin_panel',
                    sender_name: 'VidyaX Admin',
                    message_text: messageText,
                    message_type: 'text'
                })
                .select()
                .single();

            if (error) throw error;
            return NextResponse.json({ success: true, data });
        }

        return NextResponse.json({ success: false, error: 'Invalid POST action' }, { status: 400 });
    }, { adminOnly: true });
}

export async function DELETE(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const groupId = sanitizeParam(searchParams.get('groupId'));

        if (!groupId) {
            return NextResponse.json({ success: false, error: 'groupId required' }, { status: 400 });
        }

        // Delete the study group. Referencing tables (messages, members) will cascade delete!
        const { error } = await supabaseAdmin
            .from('study_groups')
            .delete()
            .eq('id', groupId);

        if (error) throw error;
        return NextResponse.json({ success: true });
    }, { adminOnly: true });
}
