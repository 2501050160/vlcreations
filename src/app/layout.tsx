import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'VL Creations — Handcrafted Jewelry & Accessories Catalog',
  description:
    'Explore VL Creations curated collection of handcrafted pendants, earrings, hair clips, and festive sets with unique VLA codes and special atelier pricing.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="atelier-bg min-h-screen font-sans text-ink-900 antialiased">
        {children}
      </body>
    </html>
  );
}
