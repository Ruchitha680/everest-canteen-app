import {
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  Poppins_800ExtraBold,
} from '@expo-google-fonts/poppins';
import { MaterialSymbols_400Regular } from '@expo-google-fonts/material-symbols/400Regular';
import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

const FONT_FACES: { family: string; src: string | number; weight: number }[] = [
  {
    family: 'Poppins_400Regular',
    src: Poppins_400Regular,
    weight: 400,
  },
  {
    family: 'Poppins_500Medium',
    src: Poppins_500Medium,
    weight: 500,
  },
  {
    family: 'Poppins_600SemiBold',
    src: Poppins_600SemiBold,
    weight: 600,
  },
  {
    family: 'Poppins_700Bold',
    src: Poppins_700Bold,
    weight: 700,
  },
  {
    family: 'Poppins_800ExtraBold',
    src: Poppins_800ExtraBold,
    weight: 800,
  },
  {
    family: 'MaterialSymbols_400Regular',
    src: MaterialSymbols_400Regular,
    weight: 400,
  },
];

const FONT_FACE_CSS = FONT_FACES.map(
  ({ family, src, weight }) =>
    `@font-face{font-family:${JSON.stringify(family)};font-style:normal;font-weight:${weight};src:url(${JSON.stringify(
      String(src),
    )}) format("truetype");font-display:block}`,
).join('');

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
        <link rel="icon" type="image/png" href="/favicon.png?v=2" />
        <link rel="icon" type="image/x-icon" href="/favicon.ico?v=2" />
        <link
          rel="apple-touch-icon"
          sizes="180x180"
          href="/apple-touch-icon-180x180.png?v=2"
        />
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#E3A73B" />
        {FONT_FACES.map(({ family, src }) => (
          <link
            key={`preload-${family}`}
            rel="preload"
            as="font"
            type="font/ttf"
            href={String(src)}
            crossOrigin="anonymous"
          />
        ))}
        <style id="e-canteen-web-fonts">{FONT_FACE_CSS}</style>
        {/* iOS 16.4+ web push only works for web apps added to the Home
            Screen (standalone). These tags make the app installable and tell
            iOS to run it as a standalone PWA so the browser Notification
            permission and push delivery are actually allowed. */}
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="E. Canteen" />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "window.addEventListener('beforeinstallprompt',function(event){event.preventDefault();});",
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var mq=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)');function apply(){var color=mq&&mq.matches?'#1C1C1E':'#E3A73B';var d=document.documentElement;d.style.backgroundColor=color;if(document.body){document.body.style.backgroundColor=color;}var metas=document.querySelectorAll('meta[name=\"theme-color\"]');for(var i=0;i<metas.length;i++){metas[i].setAttribute('content',color);}}apply();if(mq){if(mq.addEventListener){mq.addEventListener('change',apply);}else if(mq.addListener){mq.addListener(apply);}}}catch(e){}})();",
          }}
        />
        <ScrollViewStyleReset />
      </head>
      <body>{children}</body>
    </html>
  );
}
