const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI2OWZmNTJhMzZkZDJmYzkyNGEzYWIyZTQiLCJuYW1lIjoiTWF5YW5rICIsInRlbGVncmFtSWQiOm51bGwsIlBob3RvVXJsIjoiaHR0cHM6Ly9jZG4taWNvbnMtcG5nLmZsYXRpY29uLmNvbS81MTIvMzYwNy8zNjA3NDQ0LnBuZyIsImlhdCI6MTc3ODM1MjAwNCwiZXhwIjoxNzc5NjQ4MDA0fQ.dgEBfxE54BxZqe8AMVYklT5g5qmLWuE7B_csHVItSJU";

async function testOtp() {
  const url = "https://api.penpencil.co/v1/videos/get-otp?key=00410078007400370041003100630035006300410030007400580033003800700059007700420069004400330070003100630077006b0047006300560063004e006400670039007a004c00470046004a004b0077004d003d&isEncoded=true";
  const res = await fetch(url, {
    headers: {
      'authorization': `Bearer ${token}`,
      'client-id': '5eb393ee95fab7468a79d189',
      'client-type': 'WEB',
      'client-version': '201',
    }
  });
  console.log('Status:', res.status);
  const text = await res.text();
  console.log('Response:', text);
}

testOtp();
