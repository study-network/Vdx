const fetch = require('node-fetch');

async function main() {
    const BATCH_ID = '6a06e47eb927c1a84a90a809'; 
    const APP_ID = '1e85504b-dedb-44c0-bd89-4f85287c965c';
    const url = `http://localhost:3000/api/proxy?appId=${APP_ID}&routeKey=subjects&batch_id=${BATCH_ID}`;
    
    console.log('Fetching:', url);
    try {
        const fs = require('fs');
        const envFile = fs.readFileSync('.env.local', 'utf-8');
        const env = {};
        envFile.split('\n').forEach(line => {
            const [key, ...vals] = line.trim().split('=');
            if (key && !key.startsWith('#')) env[key] = vals.join('=');
        });

        const res = await fetch(url, {
            headers: { 'x-api-key': env.API_SECRET_KEY }
        });
        const data = await res.json();
        
        console.log('Status:', res.status);
        if (data.success) {
            console.log('✅ Proxy successfully returned normalized data');
            console.log(`Extracted ${data.data?.length || 0} subjects`);
            if (data.data && data.data.length > 0) {
                console.log('First Subject:', data.data[0].title);
                console.log(`It has ${data.data[0].chapters?.length} chapters (lectures)`);
                if (data.data[0].chapters?.length > 0) {
                    const firstLec = data.data[0].chapters[0];
                    console.log('  Lecture 1 Title:', firstLec.title);
                    console.log('  Lecture 1 videoUrl:', firstLec.videoUrl);
                    console.log('  Lecture 1 pdfs:', firstLec.pdfs);
                }
            }
        } else {
            console.log('❌ Proxy returned error:', data.error);
        }
    } catch (e) {
        console.log('Error:', e.message);
    }
}
main();
