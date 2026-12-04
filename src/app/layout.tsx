import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Português A2',
  description: 'Brazilian Portuguese A2 flashcards',
  icons: { apple: '/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'Português' },
}

export const viewport: Viewport = {
  viewportFit: 'cover',
  themeColor: '#2f9e44',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
