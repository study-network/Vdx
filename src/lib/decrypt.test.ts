import { autoDecrypt, isEncryptedResponse } from './decrypt';

describe('autoDecrypt', () => {
    const originalEnv = process.env;

    beforeEach(() => {
        jest.resetModules();
        process.env = { ...originalEnv };
    });

    afterAll(() => {
        process.env = originalEnv;
    });

    it('gracefully fails on decryption error and returns original data', async () => {
        // Provide a dummy encryption key to pass the first validation step
        process.env.ENCRYPTION_KEY = 'dummy-key';

        // Suppress console.warn for the test to avoid noisy output
        const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

        // A string that matches the encryption signature (16+ hex : 32+ hex)
        // but contains invalid IV/cipher bytes that will fail decryption
        const invalidEncryptedData = "0000000000000000:00000000000000000000000000000000";

        // Ensure it matches the signature first
        expect(isEncryptedResponse(invalidEncryptedData)).toBe(invalidEncryptedData);

        // autoDecrypt should catch the error and return the original data
        const result = await autoDecrypt(invalidEncryptedData);

        expect(result).toBe(invalidEncryptedData);

        // Verify console.warn was called as expected
        expect(warnSpy).toHaveBeenCalledWith(
            expect.stringContaining('[decrypt] autoDecrypt failed, returning original data:'),
            expect.any(String)
        );

        warnSpy.mockRestore();
    });
});
