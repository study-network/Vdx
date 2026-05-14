// cURL command parser utility
export interface ParsedCurl {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: unknown;
  auth_type: string;
  auth_config: Record<string, string>;
  name: string;
  description: string;
}

export function parseCurl(raw: string): ParsedCurl | null {
  try {
    const s = raw.replace(/\\\n/g, ' ').replace(/\\\r\n/g, ' ').trim();
    if (!s.toLowerCase().startsWith('curl')) return null;

    let method = 'GET';
    const headers: Record<string, string> = {};
    let body: unknown = null;
    let url = '';

    // Extract method
    const methodMatch = s.match(/-X\s+['"]?(\w+)['"]?/i);
    if (methodMatch) method = methodMatch[1].toUpperCase();

    // Extract URL (first quoted or unquoted URL after curl [-X METHOD])
    const urlMatch = s.match(/curl\s+(?:-X\s+\w+\s+)?['"]?(https?:\/\/[^\s'"]+)['"]?/i);
    if (urlMatch) url = urlMatch[1];

    // Extract headers
    const headerRegex = /-H\s+['"]([^'"]+)['"]/gi;
    let hMatch;
    while ((hMatch = headerRegex.exec(s)) !== null) {
      const colonIdx = hMatch[1].indexOf(':');
      if (colonIdx > 0) {
        const key = hMatch[1].substring(0, colonIdx).trim();
        const val = hMatch[1].substring(colonIdx + 1).trim();
        headers[key.toLowerCase()] = val;
      }
    }

    // Extract body (-d or --data)
    const bodyMatch = s.match(/(?:-d|--data|--data-raw)\s+'([^']+)'/i)
      || s.match(/(?:-d|--data|--data-raw)\s+"([^"]+)"/i);
    if (bodyMatch) {
      if (!methodMatch) method = 'POST';
      try { body = JSON.parse(bodyMatch[1]); } catch { body = bodyMatch[1]; }
    }

    // Detect auth
    let auth_type = 'none';
    const auth_config: Record<string, string> = {};
    const authHeader = headers['authorization'];
    if (authHeader) {
      if (authHeader.toLowerCase().startsWith('bearer ')) {
        auth_type = 'bearer';
        auth_config.token = authHeader.substring(7);
      } else {
        auth_type = 'custom_header';
        auth_config.header_name = 'authorization';
        auth_config.value = authHeader;
      }
      delete headers['authorization'];
    }

    // Auto-generate name from URL
    const urlObj = new URL(url);
    const pathParts = urlObj.pathname.split('/').filter(Boolean);
    const name = pathParts.length > 0
      ? `${urlObj.hostname.split('.')[0]} - ${pathParts.slice(-2).join('/')}`
      : urlObj.hostname;

    // Remove common browser headers to keep it clean
    const skipHeaders = ['accept', 'content-type', 'origin', 'referer', 'user-agent', 'accept-encoding', 'accept-language', 'sec-', 'connection', 'cache-control'];
    const customHeaders: Record<string, string> = {};
    for (const [k, v] of Object.entries(headers)) {
      if (!skipHeaders.some(s => k.startsWith(s))) {
        customHeaders[k] = v;
      }
    }

    return {
      url, method, headers: customHeaders, body, auth_type, auth_config, name,
      description: `${method} ${urlObj.pathname} — parsed from cURL`,
    };
  } catch {
    return null;
  }
}
