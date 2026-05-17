const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'src/app/api/proxy/route.ts');
let content = fs.readFileSync(filePath, 'utf8');

// Find the start marker
const START_MARKER = '            // Handle Next Toppers chapter details (filtering';
const END_MARKER = '            }\n\n            // Handle Next Toppers video details';

const startIdx = content.indexOf(START_MARKER);
const endIdx = content.indexOf(END_MARKER);

if (startIdx === -1 || endIdx === -1) {
  console.error('Could not find markers!');
  console.log('startIdx:', startIdx, 'endIdx:', endIdx);
  process.exit(1);
}

// The new handler block (uses \r\n to match existing file line endings)
const NL = content.includes('\r\n') ? '\r\n' : '\n';
const newBlock = [
  '            // Handle Next Toppers chapter details (filtering & mapping videos, notes, dpp)',
  '            if (isNextToppersPlatform(appId) && routeKey === \'chapterDetails\' && Array.isArray(extractedData)) {',
  '                const contentType = searchParams.get(\'contentType\');',
  '',
  '                // Helper: fetch all items inside a given folder_id from NT API',
  '                const fetchFolderContents = async (folderId: string | number): Promise<any[]> => {',
  '                    try {',
  '                        const batchId = searchParams.get(\'batch_id\') || searchParams.get(\'batchId\') || \'\';',
  '                        const payload = JSON.stringify({',
  '                            course_id: batchId,',
  '                            folder_id: folderId,',
  '                            page: \'1\',',
  '                            limit: \'1000\',',
  '                            keyword: \'\',',
  '                            parent_course_id: \'0\',',
  '                            is_free: \'\'',
  '                        });',
  '                        const res = await fetch(route.url, { method: route.method, headers: normalizedHeaders, body: payload });',
  '                        const data = await res.json();',
  '                        return data.data || [];',
  '                    } catch {',
  '                        return [];',
  '                    }',
  '                };',
  '',
  '                // If the response contains sub-folders, drill into them',
  '                const topFolders = extractedData.filter((item: any) => item.type === \'folder\');',
  '                if (topFolders.length > 0) {',
  '                    // Try to find a named folder matching contentType (e.g. "Lectures", "Notes", "DPP")',
  '                    let targetFolder: any = null;',
  '                    if (contentType === \'videos\') targetFolder = topFolders.find((f: any) => /lecture|video/i.test(f.title));',
  '                    else if (contentType === \'notes\') targetFolder = topFolders.find((f: any) => /note|pdf|revision/i.test(f.title));',
  '                    else if (contentType === \'dpp\') targetFolder = topFolders.find((f: any) => /dpp|wpp|test|practice/i.test(f.title));',
  '                    else if (contentType === \'modules\') targetFolder = topFolders.find((f: any) => /module|acp|book/i.test(f.title));',
  '',
  '                    if (targetFolder) {',
  '                        // Direct match (e.g. a "Lectures" folder) — fetch its contents',
  '                        extractedData = await fetchFolderContents(targetFolder.entity_id);',
  '                    } else {',
  '                        // No named match — these are topic sub-chapters (e.g. "Demand", "Consumer Equilibrium")',
  '                        // Aggregate files across ALL sub-folders for the requested contentType',
  '                        const allItems: any[] = [];',
  '                        for (const folder of topFolders) {',
  '                            const folderItems = await fetchFolderContents(folder.entity_id);',
  '                            const subFolders = folderItems.filter((i: any) => i.type === \'folder\');',
  '                            const directFiles = folderItems.filter((i: any) => i.type !== \'folder\');',
  '',
  '                            if (subFolders.length > 0) {',
  '                                // Each sub-folder may have Lectures/Notes/DPP inside',
  '                                let innerTarget: any = null;',
  '                                if (contentType === \'videos\') innerTarget = subFolders.find((f: any) => /lecture|video/i.test(f.title));',
  '                                else if (contentType === \'notes\') innerTarget = subFolders.find((f: any) => /note|pdf|revision/i.test(f.title));',
  '                                else if (contentType === \'dpp\') innerTarget = subFolders.find((f: any) => /dpp|wpp|test|practice/i.test(f.title));',
  '                                else if (contentType === \'modules\') innerTarget = subFolders.find((f: any) => /module|acp|book/i.test(f.title));',
  '',
  '                                if (innerTarget) {',
  '                                    const innerItems = await fetchFolderContents(innerTarget.entity_id);',
  '                                    allItems.push(...innerItems.map((i: any) => ({ ...i, _chapterName: folder.title })));',
  '                                } else {',
  '                                    // No named match — aggregate direct files + all sub-folder files',
  '                                    allItems.push(...directFiles.map((i: any) => ({ ...i, _chapterName: folder.title })));',
  '                                    for (const sf of subFolders) {',
  '                                        const sfItems = await fetchFolderContents(sf.entity_id);',
  '                                        allItems.push(...sfItems.filter((i: any) => i.type !== \'folder\').map((i: any) => ({ ...i, _chapterName: `${folder.title} \u203a ${sf.title}` })));',
  '                                    }',
  '                                }',
  '                            } else {',
  '                                allItems.push(...directFiles.map((i: any) => ({ ...i, _chapterName: folder.title })));',
  '                            }',
  '                        }',
  '                        extractedData = allItems;',
  '                    }',
  '                }',
  '',
  '                extractedData = extractedData.filter((item: any) => {',
  '                    if (item.type === \'folder\') return false;',
  '                    if (!item.data) return false;',
  '                    const fileType = item.data.file_type || item.data.content_type;',
  '                    if (contentType === \'videos\') return fileType === 2 || item.type === \'video\';',
  '                    if (contentType === \'notes\') return fileType === 1 || item.type === \'pdf\';',
  '                    if (contentType === \'dpp\') return fileType === 3 || item.type === \'test\';',
  '                    if (contentType === \'modules\') return fileType === 1 || item.type === \'pdf\';',
  '                    return true;',
  '                }).map((item: any) => {',
  '                    let url = item.data.file_url || \'\';',
  '                    if (item.data.download_urls && typeof item.data.download_urls === \'string\') {',
  '                        try {',
  '                            const urls = JSON.parse(item.data.download_urls);',
  '                            if (Array.isArray(urls) && urls.length > 0) {',
  '                                url = urls[urls.length - 1].url;',
  '                            }',
  '                        } catch(e) {}',
  '                    }',
  '                    // Prepend sub-chapter name to topic for clear display (e.g. "Demand \u203a Lecture 1")',
  '                    const chapterPrefix = item._chapterName ? `${item._chapterName} \u203a ` : \'\';',
  '                    const rawTopic = item.title || item.name || item.topic || \'\';',
  '                    return {',
  '                        ...item,',
  '                        id: item.entity_id || item.id,',
  '                        topic: chapterPrefix + rawTopic,',
  '                        url: url,',
  '                        fileUrl: url,',
  '                        type: contentType === \'videos\' ? \'lecture\' : contentType === \'notes\' ? \'notes\' : contentType === \'modules\' ? \'modules\' : \'dpp\'',
  '                    };',
  '                });',
  '            }',
].join(NL);

// Cut out the old block and insert the new one
const before = content.substring(0, startIdx);
const after = content.substring(endIdx + END_MARKER.length - '\n\n            // Handle Next Toppers video details'.length);
// We keep everything from END_MARKER onwards but need the next section start
const afterStart = content.indexOf('\n\n            // Handle Next Toppers video details', startIdx);
if (afterStart === -1) {
  console.error('Could not find end boundary!');
  process.exit(1);
}

const newContent = content.substring(0, startIdx) + newBlock + content.substring(afterStart);
fs.writeFileSync(filePath, newContent, 'utf8');
console.log('✅ Patched successfully!');
console.log('New file size:', newContent.length, 'bytes (was:', content.length, ')');

// Quick verify
const verify = fs.readFileSync(filePath, 'utf8');
console.log('Contains fetchFolderContents:', verify.includes('fetchFolderContents'));
console.log('Contains _chapterName:', verify.includes('_chapterName'));
console.log('Does NOT contain old "No matching sub-folder":', !verify.includes('No matching sub-folder found'));
