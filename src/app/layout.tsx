import type { Metadata } from 'next';
import { Lexend } from 'next/font/google';
import './globals.css';
import LayoutShell from '@/components/LayoutShell';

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
          <LayoutShell>{children}</LayoutShell>
        </div>
      </body>
    </html>
  );
}
