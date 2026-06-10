export async function getMockAnalyticsData() {
    const today = new Date();
    
    const growthData = Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() - (6 - i));
      return {
        date: d.toLocaleDateString('en-US', { weekday: 'short' }),
        newUsers: Math.floor(Math.random() * 50) + 10,
        activeUsers: Math.floor(Math.random() * 200) + 100,
      };
    });
  
    const uploadsDownloads = Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() - (6 - i));
      return {
        date: d.toLocaleDateString('en-US', { weekday: 'short' }),
        uploads: Math.floor(Math.random() * 20) + 5,
        downloads: Math.floor(Math.random() * 150) + 50,
      };
    });
  
    const activeCommunities = [
      { name: 'JEE Advanced', activity: 850 },
      { name: 'NEET UG', activity: 620 },
      { name: 'CBSE Class 12', activity: 410 },
      { name: 'Foundation', activity: 230 },
    ];
  
    const userDistribution = [
      { name: 'JEE', value: 52 },
      { name: 'NEET', value: 34 },
      { name: 'Boards', value: 10 },
      { name: 'Others', value: 4 },
    ];
  
    const dailyCheckins = Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() - (6 - i));
      return {
        date: d.toLocaleDateString('en-US', { weekday: 'short' }),
        checkins: Math.floor(Math.random() * 500) + 300,
      };
    });
  
    const topBooks = [
      { name: 'HC Verma Vol 1', downloads: 1240 },
      { name: 'Cengage Math', downloads: 980 },
      { name: 'NCERT Bio Class 11', downloads: 850 },
      { name: 'JD Lee Chemistry', downloads: 620 },
      { name: 'RD Sharma Math', downloads: 410 },
    ];
  
    const messagesToday = Math.floor(Math.random() * 5000) + 1000;
  
    return {
      growthData,
      uploadsDownloads,
      activeCommunities,
      userDistribution,
      dailyCheckins,
      topBooks,
      messagesToday
    };
  }
