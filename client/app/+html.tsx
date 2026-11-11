import {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
} from '@expo-google-fonts/outfit';
import {
  Fraunces_400Regular,
  Fraunces_500Medium,
  Fraunces_600SemiBold,
  Fraunces_700Bold,
} from '@expo-google-fonts/fraunces';
import { MaterialSymbols_400Regular } from '@expo-google-fonts/material-symbols/400Regular';
import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';
import { darkColors, lightColors } from '../src/theme/colors';
import { dimensions } from '../src/theme/dimensions';

const rem = (value: number): string => `${value / dimensions.rootFontSize}rem`;

const FONT_FACES: { family: string; src: string | number; weight: number }[] = [
  {
    family: 'Fraunces_400Regular',
    src: Fraunces_400Regular,
    weight: 400,
  },
  {
    family: 'Fraunces_500Medium',
    src: Fraunces_500Medium,
    weight: 500,
  },
  {
    family: 'Fraunces_600SemiBold',
    src: Fraunces_600SemiBold,
    weight: 600,
  },
  {
    family: 'Fraunces_700Bold',
    src: Fraunces_700Bold,
    weight: 700,
  },
  {
    family: 'Outfit_400Regular',
    src: Outfit_400Regular,
    weight: 400,
  },
  {
    family: 'Outfit_500Medium',
    src: Outfit_500Medium,
    weight: 500,
  },
  {
    family: 'Outfit_600SemiBold',
    src: Outfit_600SemiBold,
    weight: 600,
  },
  {
    family: 'Outfit_700Bold',
    src: Outfit_700Bold,
    weight: 700,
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

const ORDER_CARD_REORDER_CSS = `[data-testid^="order-card-"]{container-type:inline-size;container-name:order-card;}@container order-card (min-width:${rem(dimensions.orderReorderWideCardBreakpoint)}){[data-testid^="reorder-order-"]{width:auto!important;min-width:${rem(dimensions.orderReorderButtonMinWidth)};max-width:${rem(dimensions.orderReorderButtonMaxWidth)};align-self:flex-end!important;}}@supports not (container-type:inline-size){@media(min-width:${rem(dimensions.orderReorderViewportFallbackBreakpoint)}){[data-testid^="order-card-"] [data-testid^="reorder-order-"]{width:auto!important;min-width:${rem(dimensions.orderReorderButtonMinWidth)};max-width:${rem(dimensions.orderReorderButtonMaxWidth)};align-self:flex-end!important;}}}[data-testid^="reorder-order-"]:focus-visible{outline:${rem(dimensions.focusRingWidth)} solid var(--e-canteen-reorder-focus);outline-offset:${rem(dimensions.orderReorderFocusOffset)};}[data-testid^="reorder-order-"]:disabled{cursor:not-allowed;}`;

const ORDER_CARD_REORDER_THEME_CSS = `:root{--e-canteen-reorder-focus:${lightColors.focus};}@media(prefers-color-scheme:dark){:root{--e-canteen-reorder-focus:${darkColors.focus};}}`;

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
        <link rel="apple-touch-icon" href="/app-icon-192.png" />
        <meta name="theme-color" content="#F5EDE2" />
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
        <style id="e-canteen-order-reorder-theme">
          {ORDER_CARD_REORDER_THEME_CSS}
        </style>
        <style id="e-canteen-order-reorder-layout">
          {ORDER_CARD_REORDER_CSS}
        </style>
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
              "window.addEventListener('beforeinstallprompt',function(event){event.preventDefault();window.__eCanteenInstallPrompt=event;});",
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var mq=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)');function apply(){var color=mq&&mq.matches?'#1C1A17':'#F5EDE2';var d=document.documentElement;d.style.backgroundColor=color;if(document.body){document.body.style.backgroundColor=color;}var metas=document.querySelectorAll('meta[name=\"theme-color\"]');for(var i=0;i<metas.length;i++){metas[i].setAttribute('content',color);}}apply();if(mq){if(mq.addEventListener){mq.addEventListener('change',apply);}else if(mq.addListener){mq.addListener(apply);}}}catch(e){}})();",
          }}
        />
        <ScrollViewStyleReset />
      </head>
      <body>{children}</body>
    </html>
  );
}
