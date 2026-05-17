// Patch proxy route to support Selection Way direct decryption
// Run: node patch_proxy_v2.js
const fs = require('fs');

const file = 'src/app/api/proxy/route.ts';
let content = fs.readFileSync(file, 'utf8');

// 1. Add SW import after existing imports
const importTarget = "import { createHash } from 'crypto';";
const importReplacement = `import { createHash } from 'crypto';
import { decryptSelectionWayPayload } from '@/lib/selection-way-crypto';`;
if (!content.includes("from '@/lib/selection-way-crypto'")) {
  content = content.replace(importTarget, importReplacement);
  console.log('✅ Added SW crypto import');
} else {
  console.log('⏭️  SW crypto import already present');
}

// 2. Add SW app set after NEXTTOPPERS_PLATFORM_APPS
const swSetTarget = `const NEXTTOPPERS_PLATFORM_APPS = new Set([
    'e8716e0c-290b-4865-b702-80e6e990c24b', // Next Toppers
    '50673b36-e9ed-405c-aee0-0bcf6b2970af', // Mission Jeet
]);`;
const swSetReplacement = `const NEXTTOPPERS_PLATFORM_APPS = new Set([
    'e8716e0c-290b-4865-b702-80e6e990c24b', // Next Toppers
    '50673b36-e9ed-405c-aee0-0bcf6b2970af', // Mission Jeet
]);

const SELECTION_WAY_APP_ID = '1e85504b-dedb-44c0-bd89-4f85287c965c';
function isSelectionWay(appId: string): boolean {
    return appId === SELECTION_WAY_APP_ID;
}`;
if (!content.includes('SELECTION_WAY_APP_ID')) {
  content = content.replace(swSetTarget, swSetReplacement);
  console.log('✅ Added SW app ID + helper');
} else {
  console.log('⏭️  SW app ID already present');
}

// 3. After externalData is fetched, add SW decryption block
// Insert after the existing isEncrypted block
const encryptedBlock = `            if (route.isEncrypted) {
                const encryptedText = externalData.encrypted || externalData.data || externalData;
                if (typeof encryptedText === "string") {
                    externalData = await decryptData(encryptedText);
                } else {
                    return NextResponse.json({ success: false, error: 'Encrypted data format error' }, { status: 400 });
                }
            }`;
const encryptedBlockReplacement = `            if (route.isEncrypted) {
                const encryptedText = externalData.encrypted || externalData.data || externalData;
                if (typeof encryptedText === "string") {
                    externalData = await decryptData(encryptedText);
                } else {
                    return NextResponse.json({ success: false, error: 'Encrypted data format error' }, { status: 400 });
                }
            }

            // Selection Way uses AES-256-GCM encryption — decrypt if this is a SW route
            if (route.isSwEncrypted || isSelectionWay(appId)) {
                try {
                    if (externalData && externalData.iv && externalData.authTag && externalData.cipherText) {
                        externalData = decryptSelectionWayPayload(externalData);
                    }
                } catch (swDecErr) {
                    console.error('[proxy] SW decryption failed:', swDecErr);
                }
            }`;
if (!content.includes('isSwEncrypted')) {
  content = content.replace(encryptedBlock, encryptedBlockReplacement);
  console.log('✅ Added SW decryption block');
} else {
  console.log('⏭️  SW decryption already present');
}

// 4. Add SW subjects normalization after the extractedData block
// Find the "Handle Selection Way subjects" we added before and extend it
const swSubjectsOld = `            // Handle Selection Way subjects — batch-contents returns {batchId, courseTitle, subjects: [...]}
            if (routeKey === 'subjects' && extractedData && !Array.isArray(extractedData) && extractedData.subjects) {
                extractedData = extractedData.subjects;
            }`;
const swSubjectsNew = `            // Handle Selection Way subjects — sw.nextmate.site returns encrypted { classes: { course, classes: [...topics] } }
            if (isSelectionWay(appId) && routeKey === 'subjects') {
                // externalData is now decrypted: { batchId, totalClasses, classes: { course, classes: [{topicId, topicName, classes:[lectures]}] } }
                const topics = externalData?.classes?.classes || externalData?.subjects || [];
                extractedData = topics.map((topic: any) => ({
                    id: topic.topicId,
                    name: topic.topicName,
                    title: topic.topicName,
                    chapters: (topic.classes || []).map((lecture: any) => ({
                        id: lecture._id || lecture.classId,
                        title: lecture.title || lecture.description,
                        description: lecture.description || '',
                        teacherName: lecture.teacherName || lecture.teacher || '',
                        videoUrl: lecture.class_link || '',
                        class_link: lecture.class_link || '',
                        startDate: lecture.startDate || '',
                        isLive: lecture.isLive ?? false,
                        isFree: lecture.isFree ?? false,
                        pdfs: (lecture.classPdf || []).map((pdf: any) => ({
                            name: pdf.name || 'Notes',
                            url: pdf.url || '',
                        })),
                        source: 'selectionway',
                    })),
                }));
            }`;
if (content.includes(swSubjectsOld)) {
  content = content.replace(swSubjectsOld, swSubjectsNew);
  console.log('✅ Replaced SW subjects extraction with full normalization');
} else if (content.includes('isSelectionWay(appId) && routeKey === \'subjects\'')) {
  console.log('⏭️  SW subjects normalization already present');
} else {
  console.log('❌ Could not find SW subjects block to replace');
}

fs.writeFileSync(file, content, 'utf8');
console.log('\n✅ proxy/route.ts patched!');
console.log('Line count:', content.split('\n').length);
