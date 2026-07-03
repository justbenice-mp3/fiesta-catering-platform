import './globals.css'

export const metadata = {
  title: 'Fiesta Catering Co.',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
