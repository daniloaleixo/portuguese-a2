import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Português A2',
  description: 'Brazilian Portuguese A2 flashcards',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
