const crypto = require('crypto');
const fs = require('fs');

// ---- Same keys as in selection-way-crypto.ts ----
const SW_KEYS = [
    'NextMateOP',
    '1234567890',
    'GodL_Prince',
    'jhciuwehcehhiurfbc8y',
    'ijcuewuigcecbryvwo'
];

function deriveKey() {
    const hashes = SW_KEYS.map(k => crypto.createHash('sha256').update(k).digest());
    const finalKey = Buffer.alloc(32);
    for (let i = 0; i < 32; i++) {
        finalKey[i] = hashes[0][i] ^ hashes[1][i] ^ hashes[2][i] ^ hashes[3][i] ^ hashes[4][i];
    }
    return finalKey;
}

function decrypt(payload) {
    const iv = Buffer.from(payload.iv, 'base64');
    const authTag = Buffer.from(payload.authTag, 'base64');
    const cipherText = Buffer.from(payload.cipherText, 'base64');

    const key = deriveKey();
    console.log('Derived key (hex):', key.toString('hex'));
    console.log('IV length:', iv.length, '| AuthTag length:', authTag.length);

    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(cipherText);
    decrypted = Buffer.concat([decrypted, decipher.final()]);
    return JSON.parse(decrypted.toString('utf8'));
}

try {
    const raw = fs.readFileSync('sw_response.json', 'utf8');
    const payload = JSON.parse(raw);
    console.log('\n--- Payload keys:', Object.keys(payload));
    console.log('Algo:', payload.algo);

    const data = decrypt(payload);

    // Print top-level keys
    console.log('\n--- Decrypted top-level keys:', Object.keys(data));

    // Print classes structure
    if (data.classes) {
        console.log('\n--- data.classes keys:', Object.keys(data.classes));
        if (data.classes.classes) {
            console.log('Number of topics:', data.classes.classes.length);
            const first = data.classes.classes[0];
            if (first) {
                console.log('\nFirst topic keys:', Object.keys(first));
                console.log('First topic name:', first.topicName || first.name || 'N/A');
                console.log('First topic classes count:', (first.classes || []).length);
                const firstLecture = (first.classes || [])[0];
                if (firstLecture) {
                    console.log('\nFirst lecture keys:', Object.keys(firstLecture));
                    console.log('First lecture sample:', JSON.stringify(firstLecture, null, 2).substring(0, 500));
                }
            }
        } else {
            console.log('WARNING: data.classes.classes is missing!');
            console.log('data.classes sample:', JSON.stringify(data.classes, null, 2).substring(0, 800));
        }
    } else {
        console.log('WARNING: data.classes is missing!');
        console.log('Full decrypted data (truncated):', JSON.stringify(data, null, 2).substring(0, 1500));
    }

    // Save decrypted to file for inspection
    fs.writeFileSync('sw_decrypted.json', JSON.stringify(data, null, 2));
    console.log('\n✅ Full decrypted data saved to sw_decrypted.json');

} catch (err) {
    console.error('\n❌ DECRYPTION FAILED:', err.message);
    console.error(err.stack);
}
