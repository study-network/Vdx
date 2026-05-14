import { decryptData } from './decrypt';

describe('decryptData', () => {
  it('throws error when ENCRYPTION_KEY is not configured', async () => {
    const originalEnv = process.env.ENCRYPTION_KEY;
    delete process.env.ENCRYPTION_KEY;

    await expect(decryptData('test:data')).rejects.toThrow('Encryption key not configured');

    process.env.ENCRYPTION_KEY = originalEnv;
  });
});
