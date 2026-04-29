import type { Metadata } from 'next';
import { Lexend } from 'next/font/google';
import './globals.css';
import Sidebar from '@/components/Sidebar';
import Header from '@/components/Header';

const lexend = Lexend({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'VidyaX Admin Portal',
  description: 'Admin dashboard for VidyaX Educational Platform',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${lexend.className} bg-slate-50 text-slate-800 antialiased font-sans`}>
        <div className="min-h-screen bg-slate-50">
          <Sidebar />
          <div className="ml-64 flex flex-col min-h-screen">
            <Header />
            <main className="flex-1 p-8 overflow-x-hidden">
              {children}
            </main>
          </div>
        </div>
      </body>
    </html>
  );
}
