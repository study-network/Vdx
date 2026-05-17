const fetch = require('node-fetch');
async function test() {
  const headers = {
    "app_id": "1772100600",
    "origin": "https://deltastudy.site",
    "referer": "https://deltastudy.site/",
    "user_id": "3186295",
    "version": "1",
    "platform": "3",
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36",
    "content-type": "application/json",
    "authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX2lkIjozMjQ1MDMzLCJhcHBfaWQiOiIxNzcyMTAwNjAwIiwiZGV2aWNlX2lkIjoiNzZjYjlmMGYtNzQ0Ni00ZTJlLThmMjUtOGJmOTJjMTlhMzIzIiwicGxhdGZvcm0iOiIzIiwidXNlcl90eXBlIjoxLCJpYXQiOjE3NzgyMDg4NzQsImV4cCI6MTc4MDgwMDg3NH0.PYW_poPgm1rEUhf6U7x6TJ_2t4eDQgRTxpCms3X0iL8"
  };
  const res = await fetch('https://course.nexttoppers.com/course/all-content', {
    method: 'POST',
    headers,
    body: JSON.stringify({course_id: '1540', folder_id: '0', page: '1', limit: '1000', keyword: '', parent_course_id: '0', is_free: ''})
  });
  const text = await res.text();
  console.log('Status:', res.status);
  console.log(text.substring(0, 500));
}
test();
