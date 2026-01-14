import React from 'react'
import './styles.css'

export const metadata = {
  description: 'AI-Assisted Interview Survey Web Application',
  title: 'AI Interview Survey',
}

export default async function RootLayout(props: { children: React.ReactNode }) {
  const { children } = props

  return (
    <html lang="en">
      <body>
        <main>{children}</main>
      </body>
    </html>
  )
}
