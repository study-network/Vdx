import { NextResponse } from 'next/server';

export async function GET() {
  // We generate realistic looking mock data for the charts since historical trend data 
  // might not exist in the DB yet.

  const today = new Date();
  
  // 1. User Growth Trend (Last 7 Days)
  const growthData = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - (6 - i));
    return {
      date: d.toLocaleDateString('en-US', { weekday: 'short' }),
      newUsers: Math.floor(Math.random() * 50) + 10,
      activeUsers: Math.floor(Math.random() * 200) + 100,
    };
  });

  // 2. Book Uploads vs Downloads (Last 7 Days)
  const uploadsDownloads = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - (6 - i));
    return {
      date: d.toLocaleDateString('en-US', { weekday: 'short' }),
      uploads: Math.floor(Math.random() * 20) + 5,
      downloads: Math.floor(Math.random() * 150) + 50,
    };
  });

  // 3. Most Active Communities
  const activeCommunities = [
    { name: 'JEE Advanced', activity: 850 },
    { name: 'NEET UG', activity: 620 },
    { name: 'CBSE Class 12', activity: 410 },
    { name: 'Foundation', activity: 230 },
  ];

  // 4. User Distribution
  const userDistribution = [
    { name: 'JEE', value: 52 },
    { name: 'NEET', value: 34 },
    { name: 'Boards', value: 10 },
    { name: 'Others', value: 4 },
  ];

  // 5. Daily Check-in Trend (Last 7 Days)
  const dailyCheckins = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - (6 - i));
    return {
      date: d.toLocaleDateString('en-US', { weekday: 'short' }),
      checkins: Math.floor(Math.random() * 500) + 300,
    };
  });

  // 6. Top Downloaded Books
  const topBooks = [
    { name: 'HC Verma Vol 1', downloads: 1240 },
    { name: 'Cengage Math', downloads: 980 },
    { name: 'NCERT Bio Class 11', downloads: 850 },
    { name: 'JD Lee Chemistry', downloads: 620 },
    { name: 'RD Sharma Math', downloads: 410 },
  ];

  // Random number of messages for today
  const messagesToday = Math.floor(Math.random() * 5000) + 1000;

  return NextResponse.json({
    success: true,
    data: {
      growthData,
      uploadsDownloads,
      activeCommunities,
      userDistribution,
      dailyCheckins,
      topBooks,
      messagesToday
    }
  });
}
