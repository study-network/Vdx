const fs = require('fs');
const path = require('path');

const envFile = fs.readFileSync(path.join(__dirname, '.env.local'), 'utf-8');
const env = {};
envFile.split('\n').forEach(line => {
  const [key, ...vals] = line.trim().split('=');
  if (key && !key.startsWith('#')) env[key] = vals.join('=');
});

const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

const NEW_TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX2lkIjozMjQ1MDMzLCJhcHBfaWQiOiIxNzcyMTAwNjAwIiwiZGV2aWNlX2lkIjoiMTQ0N2Y0MjYtZjg4Yy00NTNkLTk0NTgtOWM2Y2ZkM2VhMDY4IiwicGxhdGZvcm0iOiIzIiwidXNlcl90eXBlIjoxLCJpYXQiOjE3Nzg4NTc2ODIsImV4cCI6MTc4MTQ0OTY4Mn0.XrQ2a-xFIP5GFy2mloA0H6lMc5v5ahuSwqdHLn7cHOo";

const NEW_HEADERS = {
  "app_id": "1772100600",
  "origin": "https://deltastudy.site",
  "referer": "https://deltastudy.site/",
  "user_id": "3186295",
  "version": "1",
  "platform": "3",
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36",
  "content-type": "application/json",
  "authorization": `Bearer ${NEW_TOKEN}`
};

const NEW_API_CONFIG = {
  routes: [
    {
      key: "subjects",
      url: "https://course.nexttoppers.com/course/all-content",
      label: "Subjects (Folders)",
      method: "POST",
      headers: NEW_HEADERS,
      payloadTemplate: '{"course_id":"{batch_id}","folder_id":"0","page":"1","limit":"1000","keyword":"","parent_course_id":"0","is_free":""}'
    },
    {
      key: "chapters",
      url: "https://course.nexttoppers.com/course/all-content",
      label: "Chapters (Sub-folders)",
      method: "POST",
      headers: NEW_HEADERS,
      payloadTemplate: '{"course_id":"{batch_id}","folder_id":"{subject_id}","page":"1","limit":"1000","keyword":"","parent_course_id":"0","is_free":""}'
    },
    {
      key: "chapterDetails",
      url: "https://course.nexttoppers.com/course/all-content",
      label: "Chapter Content (Lectures + Notes)",
      method: "POST",
      headers: NEW_HEADERS,
      payloadTemplate: '{"course_id":"{batch_id}","folder_id":"{chapter_id}","page":"1","limit":"1000","keyword":"","parent_course_id":"0","is_free":""}'
    },
    {
      key: "videoDetails",
      url: "https://course.nexttoppers.com/course/content-details?content_id={content_id}&course_id={batch_id}",
      label: "Video/Content Details",
      method: "GET",
      headers: NEW_HEADERS
    },
    {
      key: "contentDetails",
      url: "https://course.nexttoppers.com/course/content-details?content_id={content_id}&course_id={batch_id}",
      label: "Content Details (Notes/PDF)",
      method: "GET",
      headers: NEW_HEADERS
    },
    {
      key: "liveClasses",
      url: "https://deltaserver.vercel.app/api/missionjeet/live",
      label: "Live & Upcoming Classes",
      method: "GET"
    },
    {
      key: "testInstructions",
      url: "https://test.nexttoppers.com/test/get-test-instructions?test_id={testId}",
      label: "Test Instructions",
      method: "GET",
      headers: NEW_HEADERS
    },
    {
      key: "testJson",
      url: "https://test.nexttoppers.com/test/get-test-data?test_id={testId}",
      label: "Test Questions Data",
      method: "GET",
      headers: NEW_HEADERS
    },
    {
      key: "batchDetail",
      url: "https://course.nexttoppers.com/course/course-details",
      label: "Batch Details",
      method: "POST",
      headers: NEW_HEADERS,
      payloadTemplate: '{"course_id":"{batch_id}","parent_id":"0"}'
    }
  ],
  batchesApi: "",
  myBatchesApi: ""
};

async function main() {
  console.log('Updating Mission Jeet apiConfig in Supabase...');
  
  const { error } = await supabase
    .from('apps')
    .update({ apiConfig: NEW_API_CONFIG })
    .eq('id', '50673b36-e9ed-405c-aee0-0bcf6b2970af');

  if (error) {
    console.error('Error updating apiConfig:', error);
    return;
  }
  console.log('✅ apiConfig updated successfully!');

  // Verify
  const { data: app } = await supabase
    .from('apps')
    .select('title, apiConfig')
    .eq('id', '50673b36-e9ed-405c-aee0-0bcf6b2970af')
    .single();
  
  console.log('App:', app.title);
  const subjectsRoute = app.apiConfig.routes.find(r => r.key === 'subjects');
  const token = subjectsRoute?.headers?.authorization || '';
  if (token) {
    const p = JSON.parse(Buffer.from(token.replace('Bearer ', '').split('.')[1], 'base64').toString());
    console.log('Stored token expires:', new Date(p.exp * 1000).toISOString(), '| valid:', Date.now()/1000 < p.exp);
  }
  console.log('Routes configured:', app.apiConfig.routes.map(r => r.key).join(', '));
}

main().catch(console.error);
