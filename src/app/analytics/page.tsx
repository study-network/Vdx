import { BarChart3, Users, Clock, UserPlus, MessageSquare, Activity, DownloadCloud, PieChart, Users2, TrendingUp, BookOpen, Bell } from 'lucide-react';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getMockAnalyticsData } from '@/lib/analytics-data';
import { 
  UserGrowthChart, 
  UploadDownloadChart, 
  ActiveCommunitiesChart, 
  UserDistributionChart, 
  DailyCheckinsChart, 
  TopBooksChart 
} from '@/components/analytics/Charts';

export const revalidate = 0;

async function getAnalyticsPageData() {
  const [usersRes, analyticsMock] = await Promise.all([
    supabaseAdmin.from('users').select('*', { count: 'exact', head: true }),
    getMockAnalyticsData()
  ]);

  return {
    totalUsers: usersRes.count || 0,
    analytics: analyticsMock
  };
}

export default async function AnalyticsPage() {
  const { totalUsers, analytics } = await getAnalyticsPageData();

  return (
    <div className="w-full mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
            <BarChart3 className="w-8 h-8 text-[#000AC3]" /> Platform Analytics
          </h1>
          <p className="text-slate-500 mt-1">Deep dive into user growth, engagement, and platform activity</p>
        </div>
      </div>

      {/* Row 1: Overview Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard 
          icon={<Users className="w-5 h-5 text-indigo-600" />} 
          label="Total Users" 
          value={totalUsers.toLocaleString()} 
          color="bg-indigo-50" 
        />
        <StatCard 
          icon={<Clock className="w-5 h-5 text-emerald-600" />} 
          label="Active Users (24h)" 
          value={analytics.growthData[6].activeUsers.toLocaleString()} 
          color="bg-emerald-50" 
        />
        <StatCard 
          icon={<UserPlus className="w-5 h-5 text-blue-600" />} 
          label="New Users (Today)" 
          value={analytics.growthData[6].newUsers.toLocaleString()} 
          color="bg-blue-50" 
        />
        <StatCard 
          icon={<MessageSquare className="w-5 h-5 text-purple-600" />} 
          label="Messages Today" 
          value={analytics.messagesToday.toLocaleString()} 
          color="bg-purple-50" 
        />
      </div>

      {/* Row 2: User Growth Graph */}
      <div className="liquid-glass-card rounded-xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-white/40">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-[#000AC3]" /> User Growth Trend (7 Days)
          </h2>
        </div>
        <div className="p-6">
          <UserGrowthChart data={analytics.growthData} height={350} />
        </div>
      </div>

      {/* Row 3: Upload vs Download Graph */}
      <div className="liquid-glass-card rounded-xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-white/40">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <DownloadCloud className="w-5 h-5 text-[#000AC3]" /> Content Velocity (Uploads vs Downloads)
          </h2>
        </div>
        <div className="p-6">
          <UploadDownloadChart data={analytics.uploadsDownloads} height={300} />
        </div>
      </div>

      {/* Row 4: JEE/NEET Distribution + Active Communities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="liquid-glass-card rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-white/40">
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <PieChart className="w-5 h-5 text-[#000AC3]" /> User Demographics
            </h2>
          </div>
          <div className="p-6 flex items-center justify-center">
            <UserDistributionChart data={analytics.userDistribution} height={300} />
          </div>
        </div>

        <div className="liquid-glass-card rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-white/40">
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <Users2 className="w-5 h-5 text-[#000AC3]" /> Most Active Communities
            </h2>
          </div>
          <div className="p-6">
            <ActiveCommunitiesChart data={analytics.activeCommunities} height={300} />
          </div>
        </div>
      </div>

      {/* Row 5: Daily Check-in Trend + Top Downloaded Books */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="liquid-glass-card rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-white/40">
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <Activity className="w-5 h-5 text-[#000AC3]" /> Daily Check-ins (XP Health)
            </h2>
          </div>
          <div className="p-6">
            <DailyCheckinsChart data={analytics.dailyCheckins} height={300} />
          </div>
        </div>

        <div className="liquid-glass-card rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-white/40">
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#000AC3]" /> Top Downloaded Books
            </h2>
          </div>
          <div className="p-6">
            <TopBooksChart data={analytics.topBooks} height={300} />
          </div>
        </div>
      </div>

      {/* Row 6: Live Activity Feed */}
      <div className="liquid-glass-card rounded-xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-white/40">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#000AC3]" /> Live Activity Feed
          </h2>
        </div>
        <div className="p-6">
          <div className="space-y-4">
            {[1, 2, 3, 4, 5].map((_, i) => (
              <div key={i} className="flex items-start gap-4 p-4 rounded-lg bg-white/30 border border-white/40 hover:bg-white/50 transition-colors">
                <div className="w-2 h-2 mt-1.5 rounded-full bg-[#000AC3] shadow-[0_0_8px_rgba(0,10,195,0.5)] animate-pulse" />
                <div>
                  <p className="text-sm font-bold text-slate-800">
                    {['New user registered', 'Book downloaded: HC Verma', 'Community post created in JEE Advanced', 'User reached Level 10', 'New app crash reported'][i]}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">{i + 1} minute{i !== 0 ? 's' : ''} ago • Activity Node: {Math.random().toString(36).substring(7)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: string | number; color: string }) {
  return (
    <div className="liquid-glass-card rounded-xl p-5 shadow-sm">
      <div className="flex items-center gap-3 mb-3">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${color}`}>
          {icon}
        </div>
        <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">{label}</p>
      </div>
      <h3 className="text-3xl font-black text-slate-900">{value}</h3>
    </div>
  );
}
