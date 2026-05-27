import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';

// GET: List all cached API responses (Admin only)
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { searchParams } = new URL(request.url);
            const limit = Math.min(parseInt(searchParams.get('limit') || '50'), 200);

            const { data, error, count } = await supabaseAdmin
                .from('api_cache')
                .select('id, cache_key, endpoint, cached_at, ttl_seconds, hit_count, last_hit_at', { count: 'exact' })
                .order('cached_at', { ascending: false })
                .limit(limit);

            if (error) throw error;

            // ⚡ Bolt: Fetch exact count directly from database instead of transferring all cache_keys over the network
            // Reduces memory footprint and prevents O(N) database scans
            const { count: totalKeys } = await supabaseAdmin
                .from('api_cache')
                .select('*', { count: 'exact', head: true });

            return NextResponse.json({
                success: true,
                data: {
                    entries: data || [],
                    totalEntries: count || 0,
                    totalKeys: totalKeys || 0,
                },
            });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}

// DELETE: Clear cache entries (Admin only)
export async function DELETE(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { searchParams } = new URL(request.url);
            const id = searchParams.get('id');
            const clearAll = searchParams.get('clearAll') === 'true';

            if (clearAll) {
                const { error } = await supabaseAdmin
                    .from('api_cache')
                    .delete()
                    .neq('id', '00000000-0000-0000-0000-000000000000');
                if (error) throw error;
                return NextResponse.json({ success: true, message: 'All cache cleared' });
            }

            if (id) {
                const { error } = await supabaseAdmin
                    .from('api_cache')
                    .delete()
                    .eq('id', id);
                if (error) throw error;
                return NextResponse.json({ success: true, message: 'Cache entry deleted' });
            }

            return NextResponse.json({ success: false, error: 'Provide id or clearAll=true' }, { status: 400 });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}
