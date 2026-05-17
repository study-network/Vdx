const fetch = require('node-fetch');

const NEW_TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX2lkIjozMjQ1MDMzLCJhcHBfaWQiOiIxNzcyMTAwNjAwIiwiZGV2aWNlX2lkIjoiMTQ0N2Y0MjYtZjg4Yy00NTNkLTk0NTgtOWM2Y2ZkM2VhMDY4IiwicGxhdGZvcm0iOiIzIiwidXNlcl90eXBlIjoxLCJpYXQiOjE3Nzg4NTc2ODIsImV4cCI6MTc4MTQ0OTY4Mn0.XrQ2a-xFIP5GFy2mloA0H6lMc5v5ahuSwqdHLn7cHOo";
const payload = JSON.parse(Buffer.from(NEW_TOKEN.split('.')[1], 'base64').toString());
console.log('Token expires:', new Date(payload.exp * 1000).toISOString(), '| expired:', Date.now()/1000 > payload.exp);

const HEADERS = {
  "app_id": "1772100600",
  "authorization": `Bearer ${NEW_TOKEN}`,
  "content-type": "application/json",
  "origin": "https://deltastudy.site",
  "referer": "https://deltastudy.site/",
  "platform": "3",
  "version": "1",
  "user_id": "3186295",
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36",
  "accept": "application/json, text/plain, */*"
};

async function post(url, body) {
  const res = await fetch(url, { method: 'POST', headers: HEADERS, body: JSON.stringify(body) });
  return res.json();
}
async function get(url) {
  const res = await fetch(url, { method: 'GET', headers: HEADERS });
  return res.json();
}

async function main() {
  console.log('\n=== 1. Batch Detail (course_id=151) ===');
  const batchDetail = await post('https://course.nexttoppers.com/course/course-details', { course_id: '151', parent_id: '0' });
  console.log('success:', batchDetail.success, '| responseCode:', batchDetail.responseCode);
  if (batchDetail.data) console.log('Title:', batchDetail.data.title || batchDetail.data.name);

  console.log('\n=== 2. Subjects (folder_id=0) ===');
  const subjects = await post('https://course.nexttoppers.com/course/all-content', 
    { course_id: '151', folder_id: '0', is_free: '', keyword: '', limit: '1000', page: '1', parent_course_id: '0' });
  console.log('responseCode:', subjects.responseCode, '| count:', Array.isArray(subjects.data) ? subjects.data.length : 'N/A');
  if (Array.isArray(subjects.data)) {
    subjects.data.slice(0, 5).forEach((item, i) => {
      console.log(`  [${i}] type=${item.type} entity_id=${item.entity_id} title="${item.title}"`);
    });
  }

  console.log('\n=== 3. Chapters (folder_id=6554 — first subject) ===');
  const chapters = await post('https://course.nexttoppers.com/course/all-content',
    { course_id: '151', folder_id: '6554', is_free: '', keyword: '', limit: '1000', page: '1', parent_course_id: '0' });
  console.log('responseCode:', chapters.responseCode, '| count:', Array.isArray(chapters.data) ? chapters.data.length : 'N/A');
  if (Array.isArray(chapters.data)) {
    chapters.data.slice(0, 5).forEach((item, i) => {
      console.log(`  [${i}] type=${item.type} entity_id=${item.entity_id} title="${item.title}"`);
    });
  }

  console.log('\n=== 4. Chapter Contents (folder_id=6555) ===');
  const contents = await post('https://course.nexttoppers.com/course/all-content',
    { course_id: '151', folder_id: '6555', is_free: '', keyword: '', limit: '1000', page: '1', parent_course_id: '0' });
  console.log('responseCode:', contents.responseCode, '| count:', Array.isArray(contents.data) ? contents.data.length : 'N/A');
  if (Array.isArray(contents.data)) {
    contents.data.slice(0, 5).forEach((item, i) => {
      const d = item.data || {};
      console.log(`  [${i}] type=${item.type} entity_id=${item.entity_id} title="${item.title}" file_type=${d.file_type}`);
    });
  }

  console.log('\n=== 5. Video Details (content_id=17301) ===');
  const videoDetails = await get('https://course.nexttoppers.com/course/content-details?content_id=17301&course_id=151');
  console.log('responseCode:', videoDetails.responseCode);
  const vd = videoDetails.data || {};
  console.log('file_url:', vd.file_url || 'N/A');
  console.log('url:', vd.url || 'N/A');
  console.log('Keys in data:', Object.keys(vd).join(', '));

  console.log('\n=== 6. Notes Details (content_id=17134) ===');
  const notesDetails = await get('https://course.nexttoppers.com/course/content-details?content_id=17134&course_id=151');
  console.log('responseCode:', notesDetails.responseCode);
  const nd = notesDetails.data || {};
  console.log('file_url:', nd.file_url || 'N/A');
  console.log('url:', nd.url || 'N/A');
  console.log('Keys in data:', Object.keys(nd).join(', '));
  console.log('Full data sample:', JSON.stringify(nd).substring(0, 500));
}

main().catch(console.error);
