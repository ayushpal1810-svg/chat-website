import './globals.css';
import { AuthProvider } from '@/context/AuthContext';

export const metadata = {
  title: 'Chatterbox',
  description: 'Private messages and group rooms that update the moment someone writes.',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0d2b2e',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
