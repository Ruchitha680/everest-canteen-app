import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

export default function RootLayout({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="color-scheme" content="light dark" />
        <meta name="format-detection" content="telephone=no" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1, minimum-scale=1, viewport-fit=cover, shrink-to-fit=no"
        />
        <link rel="icon" type="image/png" href="/favicon.png" />
        <link rel="icon" type="image/x-icon" href="/favicon.ico?v=2" />
        <link
          rel="apple-touch-icon"
          sizes="180x180"
          href="/apple-touch-icon-180x180.png"
        />
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/app-icon-192.png" />
        <meta name="theme-color" content="#065F46" />
        {/* iOS 16.4+ web push only works for web apps added to the Home
            Screen (standalone). These tags make the app installable and tell
            iOS to run it as a standalone PWA so the browser Notification
            permission and push delivery are actually allowed. */}
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="black-translucent"
        />
        <meta name="apple-mobile-web-app-title" content="E. Canteen" />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var dark=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches;var color=dark?'#1C1C1E':'#E3A73B';var d=document.documentElement;d.style.backgroundColor=color;if(document.body){document.body.style.backgroundColor=color;}}catch(e){}})();",
          }}
        />
        <ScrollViewStyleReset />
      </head>
      <body>{children}</body>
    </html>
  );
}
