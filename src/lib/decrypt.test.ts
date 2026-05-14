import { decryptData } from './decrypt';
import crypto from 'crypto';

describe('decryptData', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv, ENCRYPTION_KEY: 'testkeytestkeytestkeytestkeytest' };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  async function encrypt(text: string, keyString: string) {
    const iv = crypto.webcrypto.getRandomValues(new Uint8Array(12));
    const keyBytes = new TextEncoder().encode(keyString.padEnd(32, "\0"));
    const cryptoKey = await crypto.webcrypto.subtle.importKey(
        "raw",
        keyBytes,
        { name: "AES-GCM" },
        false,
        ["encrypt"]
    );
    const cipherBytes = await crypto.webcrypto.subtle.encrypt(
        { name: "AES-GCM", iv },
        cryptoKey,
        new TextEncoder().encode(text)
    );
    return Buffer.from(iv).toString("hex") + ":" + Buffer.from(cipherBytes).toString("hex");
  }

  it('should parse valid JSON', async () => {
    const data = { hello: 'world' };
    const encrypted = await encrypt(JSON.stringify(data), process.env.ENCRYPTION_KEY!);
    const result = await decryptData(encrypted);
    expect(result).toEqual(data);
  });

  it('should return raw string when JSON parse fails', async () => {
    const data = "Just a plain string, not JSON";
    const encrypted = await encrypt(data, process.env.ENCRYPTION_KEY!);
    const result = await decryptData(encrypted);
    expect(result).toEqual(data);
  });
});
