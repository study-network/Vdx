import crypto from 'crypto';

const SW_KEYS = [
    'NextMateOP',
    '1234567890',
    'GodL_Prince',
    'jhciuwehcehhiurfbc8y',
    'ijcuewuigcecbryvwo'
];

/**
 * Derives the AES-256 key using the 5 predefined keys.
 * Each key is SHA-256 hashed, and the hashes are XOR-combined.
 */
function deriveKey(): Buffer {
    const hashes = SW_KEYS.map(k => crypto.createHash('sha256').update(k).digest());
    const finalKey = Buffer.alloc(32);
    for (let i = 0; i < 32; i++) {
        finalKey[i] = hashes[0][i] ^ hashes[1][i] ^ hashes[2][i] ^ hashes[3][i] ^ hashes[4][i];
    }
    return finalKey;
}

const FINAL_KEY = deriveKey();

interface EncryptedPayload {
    algo: string;
    iv: string;
    authTag: string;
    cipherText: string;
}

/**
 * Decrypts the AES-256-GCM payload from the Selection Way API.
 */
export function decryptSelectionWayPayload(payload: EncryptedPayload): any {
    if (!payload || !payload.iv || !payload.authTag || !payload.cipherText) {
        throw new Error('Invalid encrypted payload structure');
    }

    const iv = Buffer.from(payload.iv, 'base64');
    const authTag = Buffer.from(payload.authTag, 'base64');
    const cipherText = Buffer.from(payload.cipherText, 'base64');

    const decipher = crypto.createDecipheriv('aes-256-gcm', FINAL_KEY, iv);
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(cipherText);
    decrypted = Buffer.concat([decrypted, decipher.final()]);

    const jsonString = decrypted.toString('utf8');
    return JSON.parse(jsonString);
}
