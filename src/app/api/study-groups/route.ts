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
 * Study Groups API
 */
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const action = sanitizeParam(searchParams.get('action'));
        const userId = sanitizeParam(searchParams.get('userId'));

        if (!userId) {
            return NextResponse.json({ success: false, error: 'userId is required' }, { status: 400 });
        }

        if (action === 'list') {
            // 1. Get IDs of groups user is joined to
            const { data: memberGroups, error: memberErr } = await supabaseAdmin
                .from('study_group_members')
                .select('group_id')
                .eq('user_id', userId);

            if (memberErr) throw memberErr;
            if (!memberGroups || memberGroups.length === 0) {
                return NextResponse.json({ success: true, data: [] });
            }

            const groupIds = memberGroups.map(m => m.group_id);

            // 2. Fetch full group details
            const { data: groups, error: groupsErr } = await supabaseAdmin
                .from('study_groups')
                .select('*')
                .in('id', groupIds)
                .order('created_at', { ascending: false });

            if (groupsErr) throw groupsErr;

            return NextResponse.json({ success: true, data: groups || [] });
        }

        if (action === 'discover') {
            const category = sanitizeParam(searchParams.get('category'));

            // 1. Query public groups only (is_private === false)
            let query = supabaseAdmin
                .from('study_groups')
                .select('*')
                .eq('is_private', false);

            if (category && category !== 'All') {
                query = query.eq('exam_category', category);
            }

            const { data: groups, error: discoverErr } = await query
                .order('created_at', { ascending: false })
                .limit(50);

            if (discoverErr) throw discoverErr;

            // 2. Filter out groups the user is already joined to!
            const { data: joined } = await supabaseAdmin
                .from('study_group_members')
                .select('group_id')
                .eq('user_id', userId);
            
            const joinedIds = new Set(joined?.map(j => j.group_id) || []);
            const unjoinedGroups = groups?.filter(g => !joinedIds.has(g.id)) || [];

            return NextResponse.json({ success: true, data: unjoinedGroups });
        }

        return NextResponse.json({ success: false, error: 'Invalid GET action' }, { status: 400 });
    });
}

export async function POST(request: Request) {
    return securedHandler(request, async () => {
        const body = await request.json();
        const action = sanitizeParam(body.action);
        const userId = sanitizeParam(body.userId);

        if (!userId) {
            return NextResponse.json({ success: false, error: 'userId is required' }, { status: 400 });
        }

        if (action === 'create') {
            const name = sanitizeParam(body.name);
            const description = sanitizeParam(body.description) || '';
            const examCategory = sanitizeParam(body.examCategory) || 'General';
            const isPrivate = body.isPrivate === true;
            const weeklyXpGoal = body.weeklyXpGoal ? parseInt(body.weeklyXpGoal) : 5000;

            if (!name) {
                return NextResponse.json({ success: false, error: 'Group name is required' }, { status: 400 });
            }

            // Generate unique code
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

            // 1. Insert the group
            const { data: newGroup, error: createErr } = await supabaseAdmin
                .from('study_groups')
                .insert({
                    name,
                    description,
                    exam_category: examCategory,
                    invite_code: inviteCode,
                    created_by: userId,
                    weekly_xp_goal: weeklyXpGoal,
                    is_private: isPrivate
                })
                .select()
                .single();

            if (createErr) throw createErr;

            // 2. Add the creator as the first member automatically!
            await supabaseAdmin
                .from('study_group_members')
                .insert({
                    group_id: newGroup.id,
                    user_id: userId
                });

            return NextResponse.json({ success: true, data: newGroup });
        }

        if (action === 'join') {
            const inviteCode = sanitizeParam(body.inviteCode)?.trim().toUpperCase();
            const groupId = sanitizeParam(body.groupId); // Support quick joining via ID for public discovery list!

            if (!inviteCode && !groupId) {
                return NextResponse.json({ success: false, error: 'inviteCode or groupId required' }, { status: 400 });
            }

            // 1. Retrieve group record
            let targetGroup = null;
            if (groupId) {
                const { data } = await supabaseAdmin
                    .from('study_groups')
                    .select('*')
                    .eq('id', groupId)
                    .maybeSingle();
                targetGroup = data;
            } else {
                const { data } = await supabaseAdmin
                    .from('study_groups')
                    .select('*')
                    .eq('invite_code', inviteCode)
                    .maybeSingle();
                targetGroup = data;
            }

            if (!targetGroup) {
                return NextResponse.json({ success: false, error: 'Group not found' }, { status: 404 });
            }

            // 2. Enforce dynamic study room group limit
            const { count, error: countErr } = await supabaseAdmin
                .from('study_group_members')
                .select('*', { count: 'exact', head: true })
                .eq('group_id', targetGroup.id);

            if (countErr) throw countErr;
            const maxMembers = targetGroup.max_members ?? 90;
            if (count && count >= maxMembers) {
                return NextResponse.json({ success: false, error: `Group is full (max ${maxMembers} members)` }, { status: 400 });
            }

            // 3. Register user as a member (handles UNIQUE constraints gracefully)
            const { error: joinErr } = await supabaseAdmin
                .from('study_group_members')
                .insert({
                    group_id: targetGroup.id,
                    user_id: userId
                });

            if (joinErr) {
                // If they are already joined, return success gracefully
                if (joinErr.code === '23505') {
                    return NextResponse.json({ success: true, data: targetGroup });
                }
                throw joinErr;
            }

            return NextResponse.json({ success: true, data: targetGroup });
        }

        return NextResponse.json({ success: false, error: 'Invalid POST action' }, { status: 400 });
    });
}
