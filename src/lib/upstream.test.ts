import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getUpstreamUrl, invalidateUpstreamCache } from './upstream';

// Mock supabaseAdmin to control getUpstreamBaseUrl behavior
vi.mock('./supabase-admin', () => ({
    supabaseAdmin: {
        from: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn()
    }
}));

import { supabaseAdmin } from './supabase-admin';

describe('getUpstreamUrl', () => {
    beforeEach(() => {
        invalidateUpstreamCache();
        vi.clearAllMocks();
    });

    it('returns null if base URL is not configured (null returned by DB)', async () => {
        (supabaseAdmin.from('').select('').eq('', '').single as any).mockResolvedValueOnce({ data: null, error: null });

        const result = await getUpstreamUrl('some/path');
        expect(result).toBeNull();
    });

    it('correctly constructs URL when base URL is present', async () => {
        (supabaseAdmin.from('').select('').eq('', '').single as any).mockResolvedValueOnce({
            data: { value: 'https://api.example.com' },
            error: null
        });

        const result = await getUpstreamUrl('some/path');
        expect(result).toBe('https://api.example.com/some/path');
    });

    it('removes leading slashes from path', async () => {
        (supabaseAdmin.from('').select('').eq('', '').single as any).mockResolvedValueOnce({
            data: { value: 'https://api.example.com' },
            error: null
        });

        const result = await getUpstreamUrl('///some/path');
        expect(result).toBe('https://api.example.com/some/path');
    });

    it('strips trailing slash from base URL', async () => {
        (supabaseAdmin.from('').select('').eq('', '').single as any).mockResolvedValueOnce({
            data: { value: 'https://api.example.com/' },
            error: null
        });

        const result = await getUpstreamUrl('some/path');
        expect(result).toBe('https://api.example.com/some/path');
    });
});
