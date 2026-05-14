import { describe, it, expect } from 'vitest';
import { parseCurl } from '../curl-parser';

describe('parseCurl', () => {
  it('should parse a basic GET request', () => {
    const curl = `curl 'https://api.example.com/data'`;
    const result = parseCurl(curl);
    expect(result).toBeDefined();
    expect(result?.url).toBe('https://api.example.com/data');
    expect(result?.method).toBe('GET');
  });

  it('should parse a POST request with valid JSON body', () => {
    const curl = `curl -X POST 'https://api.example.com/data' -d '{"key": "value"}'`;
    const result = parseCurl(curl);
    expect(result).toBeDefined();
    expect(result?.method).toBe('POST');
    expect(result?.body).toEqual({ key: 'value' });
  });

  it('should keep body as raw string if JSON parsing fails', () => {
    const curl = `curl 'https://api.example.com/data' -d 'invalid-json'`;
    const result = parseCurl(curl);
    expect(result).toBeDefined();
    expect(result?.method).toBe('POST'); // defaults to POST if body is present and no method specified
    expect(result?.body).toBe('invalid-json');
  });

  it('should keep body as raw string if JSON parsing fails (using --data)', () => {
    const curl = `curl 'https://api.example.com/data' --data 'invalid-json'`;
    const result = parseCurl(curl);
    expect(result).toBeDefined();
    expect(result?.method).toBe('POST');
    expect(result?.body).toBe('invalid-json');
  });
});
