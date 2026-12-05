import './globals.css';
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'BA Tester Assist · UAT checker with Aanya', description: 'Upload your HLD, BAU and post-change files. Aanya drafts the test cases, compares the files and explains every difference. Nothing is stored.' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Space+Grotesk:wght@500;700&family=JetBrains+Mono:wght@400;600&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}
