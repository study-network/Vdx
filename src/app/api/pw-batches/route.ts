/**
 * GET /api/pw-batches
 * Serves PW (Physics Wallah) batches from the bundled static JSON.
 * Params:
 *   page      – page number (1-indexed, default 1)
 *   limit     – items per page  (default 20, max 50)
 *   search    – optional text search on batchName / byName / language
 *   appId     – must match PW app UUID (security check)
 *
 * The JSON file (~6 MB, ~10 000 entries) is parsed ONCE at module load
 * and cached in memory — no per-request disk I/O.
 */

// Cache at Vercel edge for 30 minutes (static JSON data)
export const revalidate = 1800;

import { NextResponse } from 'next/server';
import batchesRaw from '@/data/pw-batches.json';
import { secureCompare } from '@/lib/api-auth';

// ── Types ────────────────────────────────────────────────────────────────────
interface Batch {
  _id: string;
  batchId: string;
  batchName: string;
  batchImage: string;
  language: string;
  template: string;
  startDate: string;
  endDate: string;
  batchPrice: number;
  byName: string;
  isExternal: boolean;
  source: string;
}

// ── Constants ─────────────────────────────────────────────────────────────────
const PW_APP_ID = '2bc0852a-9439-476d-80ef-6c1889e1f913';
const PAGE_SIZE_DEFAULT = 20;
const PAGE_SIZE_MAX = 50;
const API_KEY = process.env.API_SECRET_KEY ?? '';

// ── Module-level cache (parsed once per cold start) ───────────────────────────
const ALL_BATCHES: Batch[] = batchesRaw as Batch[];
const TOTAL = ALL_BATCHES.length;

// ── Helpers ───────────────────────────────────────────────────────────────────
function sanitize(value: string | null): string {
  if (!value) return '';
  // Strip any HTML/script tags and limit length
  return value.replace(/<[^>]*>/g, '').trim().substring(0, 200);
}

function matchesBatch(batch: Batch, q: string): boolean {
  return (
    batch.batchName.toLowerCase().includes(q) ||
    (batch.byName?.toLowerCase() ?? '').includes(q) ||
    (batch.language?.toLowerCase() ?? '').includes(q)
  );
}

// ── Handler ───────────────────────────────────────────────────────────────────
export async function GET(request: Request) {
  // 1. Auth check — read x-api-key from request headers directly (Next.js 15 compatible)
  const apiKey = request.headers.get('x-api-key') ?? '';
  if (!API_KEY || !secureCompare(apiKey, API_KEY)) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized' },
      { status: 401 }
    );
  }

  // 2. Parse & validate query params
  const { searchParams } = new URL(request.url);

  const appId = sanitize(searchParams.get('appId'));
  if (appId && appId !== PW_APP_ID) {
    return NextResponse.json(
      { success: false, error: 'Invalid appId for this endpoint' },
      { status: 400 }
    );
  }

  const rawPage = parseInt(searchParams.get('page') ?? '1', 10);
  const page = isNaN(rawPage) || rawPage < 1 ? 1 : rawPage;

  const rawLimit = parseInt(searchParams.get('limit') ?? String(PAGE_SIZE_DEFAULT), 10);
  const limit = isNaN(rawLimit) || rawLimit < 1
    ? PAGE_SIZE_DEFAULT
    : Math.min(rawLimit, PAGE_SIZE_MAX);

  const search = sanitize(searchParams.get('search') ?? searchParams.get('q'));

  // 3. Filter (if search) or use full list
  const searchLower = search.toLowerCase();
  const filtered = searchLower
    ? ALL_BATCHES.filter((b) => matchesBatch(b, searchLower))
    : ALL_BATCHES;

  const totalFiltered = filtered.length;
  const totalPages = Math.ceil(totalFiltered / limit);
  const start = (page - 1) * limit;
  const end = Math.min(start + limit, totalFiltered);
  const pageData = filtered.slice(start, end);

  // 4. Normalize to VidyaX standard batch schema
  const normalized = pageData.map((b) => ({
    _id: b._id,
    batchId: b.batchId ?? b._id,
    name: b.batchName,
    batchName: b.batchName,
    image: b.batchImage,
    batchImage: b.batchImage,
    language: b.language ?? 'Hinglish',
    template: b.template ?? 'NORMAL',
    startDate: b.startDate,
    endDate: b.endDate,
    price: b.batchPrice ?? 0,
    batchPrice: b.batchPrice ?? 0,
    byName: b.byName ?? '',
    description: b.byName ?? '',
    isExternal: b.isExternal ?? true,
    source: b.source ?? 'VidyaX',
    appId: PW_APP_ID,
  }));

  return NextResponse.json({
    success: true,
    data: normalized,
    pagination: {
      page,
      limit,
      total: totalFiltered,
      totalAll: TOTAL,
      totalPages,
      hasMore: page < totalPages,
      hasPrev: page > 1,
    },
    source: 'static',
    routeKey: 'batches',
  }, {
    headers: { 'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600' },
  });
}
