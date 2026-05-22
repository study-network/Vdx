const user = {
  name: "Mayank",
  anonId: "7da6de8f-2ddf-4206-82bd-8a0f0deb7488",
  accessToken: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI2OWZmNTJhMzZkZDJmYzkyNGEzYWIyZTQiLCJuYW1lIjoiTWF5YW5rICIsInRlbGVncmFtSWQiOm51bGwsIlBob3RvVXJsIjoiaHR0cHM6Ly9jZG4taWNvbnMtcG5nLmZsYXRpY29uLmNvbS81MTIvMzYwNy8zNjA3NDQ0LnBuZyIsImlhdCI6MTc3ODM1MjAwNCwiZXhwIjoxNzc5NjQ4MDA0fQ.dgEBfxE54BxZqe8AMVYklT5g5qmLWuE7B_csHVItSJU",
  refreshToken: "860d8a78a0e3acbc9ada7f29695f26f73cf4461a3b2543130f19a8b83c04859031cf88bb60359eec6398fec649d95f44f09ccf06789345f4273369ed85027d05"
};

const cookies = [
  `anon_id=${user.anonId}`,
  `accessToken=${user.accessToken}`,
  `refreshToken=${user.refreshToken}`,
  'api_handshake=0f644164409045a56948d2df54866763ee9606b7eddbdc87f6a4bb7864408134',
].join('; ');

const headers = {
  'accept': '*/*',
  'cookie': cookies,
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36',
};

async function test() {
  const watchUrl = 'https://pwthor.live/watch?batchId=65df241600f257001881fbbd&SubjectId=66068b2057eb78001800ec24&ChildId=68277a7dc5161b426da0f51b&Type=penpencilvdo&VideoUrl=&isLocked=true';
  const res = await fetch(watchUrl, { headers });
  const html = await res.text();
  console.log('--- WATCH HTML LENGTH ---', html.length);
  console.log('--- WATCH HTML ---');
  console.log(html);
}
test();
