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
 * Encrypted responses have the specific format: { data: "hex:hex" } where data is a STRING (not array/object).
 * We also check for { encrypted: "hex:hex" }.
 * A minimum length check avoids false positives on short strings.
 */
export function isEncryptedResponse(data: any): string | null {
    const hexColonPattern = /^[0-9a-f]{16,}:[0-9a-f]{32,}$/i;
    
    // Direct string
    if (typeof data === 'string' && hexColonPattern.test(data)) {
        return data;
    }
    
    if (data && typeof data === 'object') {
        // Explicit encrypted field
        if (typeof data.encrypted === 'string' && hexColonPattern.test(data.encrypted)) {
            return data.encrypted;
        }
        // data field — only if it's a STRING (not array/object which is normal API data)
        if (typeof data.data === 'string' && hexColonPattern.test(data.data)) {
            return data.data;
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
        } catch (e) {
            console.warn('[decrypt] autoDecrypt failed, returning original data:', (e as Error).message);
            return data;
        }
    }
    return data;
}
