import { parseCurl } from './curl-parser';

describe('parseCurl', () => {
  it('returns null for an invalid url that throws in new URL()', () => {
    // URL without protocol, or otherwise invalid that matches the regex but throws in new URL()
    // The regex is: /(?:-X\s+\w+\s+)?['"]?(https?:\/\/[^\s'"]+)['"]?/i
    // We can pass a URL that looks like http:// but is invalid for the URL constructor
    const result = parseCurl('curl "http://"');
    expect(result).toBeNull();
  });

  it('returns null for empty string', () => {
    const result = parseCurl('');
    expect(result).toBeNull();
  });

  it('returns null for non-curl command', () => {
    const result = parseCurl('wget https://example.com');
    expect(result).toBeNull();
  });

  it('parses a valid cURL command correctly', () => {
    const result = parseCurl('curl -X GET "https://api.example.com/data" -H "Authorization: Bearer token123"');
    expect(result).not.toBeNull();
    expect(result?.method).toBe('GET');
    expect(result?.url).toBe('https://api.example.com/data');
    expect(result?.auth_type).toBe('bearer');
    expect(result?.auth_config.token).toBe('token123');
    expect(result?.name).toBe('api - data');
  });
});
