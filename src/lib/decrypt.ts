import crypto from 'crypto';

/**
 * Decrypt AES-GCM encrypted data from the upstream API.
 * Input format: "ivHex:cipherHex"
 */
export async function decryptData(encrypted: string): Promise<any> {
    const keyString = process.env.ENCRYPTION_KEY;
    if (!keyString) throw new Error('Encryption key not configured');

    const [ivHex, cipherHex] = encrypted.split(":");
    if (!ivHex || !cipherHex) throw new Error('Invalid encrypted data format');

    const iv = new Uint8Array(Buffer.from(ivHex, "hex"));
    const cipherBytes = new Uint8Array(Buffer.from(cipherHex, "hex"));

    const keyBytes = new TextEncoder().encode(keyString.padEnd(32, "\0"));

    const cryptoKey = await crypto.webcrypto.subtle.importKey(
        "raw",
        keyBytes,
        { name: "AES-GCM" },
        false,
        ["decrypt"]
    );

    const decryptedBuffer = await crypto.webcrypto.subtle.decrypt(
        { name: "AES-GCM", iv },
        cryptoKey,
        cipherBytes
    );

    const decodedString = Buffer.from(decryptedBuffer).toString("utf8");
    try {
        return JSON.parse(decodedString);
    } catch {
        return decodedString;
    }
}

/**
 * Check if data looks like an encrypted response from upstream.
 * Encrypted responses have format: { encrypted: "hex:hex" } or are just "hex:hex" strings.
 */
export function isEncryptedResponse(data: any): string | null {
    if (typeof data === 'string' && data.includes(':') && /^[0-9a-f]+:[0-9a-f]+$/i.test(data)) {
        return data;
    }
    if (data && typeof data === 'object') {
        const enc = data.encrypted || data.data;
        if (typeof enc === 'string' && enc.includes(':') && /^[0-9a-f]+:[0-9a-f]+$/i.test(enc)) {
            return enc;
        }
    }
    return null;
}

/**
 * Try to decrypt upstream data if it's encrypted, otherwise return as-is.
 */
export async function autoDecrypt(data: any): Promise<any> {
    const encryptedText = isEncryptedResponse(data);
    if (encryptedText) {
        try {
            return await decryptData(encryptedText);
        } catch {
            // If decryption fails, return original data
            return data;
        }
    }
    return data;
}
