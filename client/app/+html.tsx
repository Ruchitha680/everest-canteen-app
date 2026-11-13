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
import { Asset } from 'expo-asset';
import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';
import logoSource from '../assets/images/e-canteen-logo.png';
import strings from '../src/constants/strings.json';
import { darkColors, lightColors } from '../src/theme/colors';
import { dimensions } from '../src/theme/dimensions';
import { fonts } from '../src/theme/fonts';
import { getSplashLogoShadow } from '../src/theme/shadow';
import { spacing } from '../src/theme/spacing';
import { splash } from '../src/theme/splash';

const rem = (value: number): string => `${value / dimensions.rootFontSize}rem`;

const SPLASH_LOGO_URI = Asset.fromModule(logoSource).uri;

const SPLASH_COLOR_VARIABLES = `:root{--e-canteen-splash-background:${lightColors.splashBackground};--e-canteen-splash-title:${lightColors.splashTitle};--e-canteen-splash-tagline:${lightColors.splashTagline};--e-canteen-splash-dot-dim:${lightColors.splashDotDim};--e-canteen-splash-dot-medium:${lightColors.splashDotMedium};--e-canteen-splash-dot-bright:${lightColors.splashDotBright};--e-canteen-splash-accent:${lightColors.accent};--e-canteen-splash-logo-shadow:${getSplashLogoShadow(false).boxShadow};}@media (prefers-color-scheme: dark){:root:not([data-e-canteen-splash-theme="light"]){--e-canteen-splash-background:${darkColors.splashBackground};--e-canteen-splash-title:${darkColors.splashTitle};--e-canteen-splash-tagline:${darkColors.splashTagline};--e-canteen-splash-dot-dim:${darkColors.splashDotDim};--e-canteen-splash-dot-medium:${darkColors.splashDotMedium};--e-canteen-splash-dot-bright:${darkColors.splashDotBright};--e-canteen-splash-accent:${darkColors.accent};--e-canteen-splash-logo-shadow:${getSplashLogoShadow(true).boxShadow};}}:root[data-e-canteen-splash-theme="dark"]{--e-canteen-splash-background:${darkColors.splashBackground};--e-canteen-splash-title:${darkColors.splashTitle};--e-canteen-splash-tagline:${darkColors.splashTagline};--e-canteen-splash-dot-dim:${darkColors.splashDotDim};--e-canteen-splash-dot-medium:${darkColors.splashDotMedium};--e-canteen-splash-dot-bright:${darkColors.splashDotBright};--e-canteen-splash-accent:${darkColors.accent};--e-canteen-splash-logo-shadow:${getSplashLogoShadow(true).boxShadow};}:root[data-e-canteen-splash-theme="light"]{--e-canteen-splash-background:${lightColors.splashBackground};--e-canteen-splash-title:${lightColors.splashTitle};--e-canteen-splash-tagline:${lightColors.splashTagline};--e-canteen-splash-dot-dim:${lightColors.splashDotDim};--e-canteen-splash-dot-medium:${lightColors.splashDotMedium};--e-canteen-splash-dot-bright:${lightColors.splashDotBright};--e-canteen-splash-accent:${lightColors.accent};--e-canteen-splash-logo-shadow:${getSplashLogoShadow(false).boxShadow};}`;

const SPLASH_DOT_PULSE = splash.dots.pulse;
const SPLASH_DOT_CYCLE_MS =
  SPLASH_DOT_PULSE.upMs +
  SPLASH_DOT_PULSE.downMs +
  (splash.dots.count - 1) * SPLASH_DOT_PULSE.staggerMs;
const SPLASH_DOT_UP_PERCENT =
  (SPLASH_DOT_PULSE.upMs / SPLASH_DOT_CYCLE_MS) * 100;
const SPLASH_DOT_DOWN_END_PERCENT =
  ((SPLASH_DOT_PULSE.upMs + SPLASH_DOT_PULSE.downMs) / SPLASH_DOT_CYCLE_MS) *
  100;
const SPLASH_DOT_DELAYS = Array.from(
  { length: splash.dots.count - 1 },
  (_, index) =>
    `.e-canteen-splash-dot:nth-child(${index + 2}){animation-delay:${(index + 1) * SPLASH_DOT_PULSE.staggerMs}ms;}`,
).join('');

const SPLASH_CRITICAL_CSS = `html,body{background-color:var(--e-canteen-splash-background);}#root{position:relative;z-index:1;}body:not([data-e-canteen-hydrated]) #root{visibility:hidden!important;}#e-canteen-splash{position:fixed;inset:0;z-index:0;display:flex;align-items:center;justify-content:center;min-height:100vh;min-height:100dvh;padding:0 ${rem(spacing.xl)};background:var(--e-canteen-splash-background);pointer-events:none;}#e-canteen-splash[hidden]{display:none!important;}.e-canteen-splash-content{display:flex;flex-direction:column;align-items:center;justify-content:center;width:100%;max-width:${rem(splash.content.maxWidth)};text-align:center;}.e-canteen-splash-logo-tile{display:flex;align-items:center;justify-content:center;width:clamp(${rem(splash.logo.minSize)},${splash.logo.preferredWidthRatio * 100}vw,${rem(splash.logo.maxSize)});height:clamp(${rem(splash.logo.minSize)},${splash.logo.preferredWidthRatio * 100}vw,${rem(splash.logo.maxSize)});border-radius:${splash.logo.radiusRatio * 100}%;background:var(--e-canteen-splash-accent);box-shadow:var(--e-canteen-splash-logo-shadow);}.e-canteen-splash-logo{display:block;width:${splash.logo.glyphRatio * 100}%;height:${splash.logo.glyphRatio * 100}%;object-fit:contain;}.e-canteen-splash-title{margin-top:${rem(splash.title.marginTop)};font-family:${fonts.displayBold};font-size:clamp(${rem(splash.title.minFontSize)},${splash.title.preferredWidthRatio * 100}vw,${rem(splash.title.maxFontSize)});font-weight:700;line-height:1.2;color:var(--e-canteen-splash-title);}.e-canteen-splash-tagline{margin-top:${rem(splash.tagline.marginTop)};font-family:${fonts.regular};font-size:${rem(splash.tagline.fontSize)};font-weight:400;line-height:1.5;color:var(--e-canteen-splash-tagline);}.e-canteen-splash-dots{position:absolute;left:0;right:0;bottom:max(${splash.dots.bottomRatio * 100}vh,env(safe-area-inset-bottom),${rem(splash.dots.minBottom)});bottom:max(${splash.dots.bottomRatio * 100}dvh,env(safe-area-inset-bottom),${rem(splash.dots.minBottom)});display:flex;align-items:center;justify-content:center;gap:${rem(splash.dots.gap)};}.e-canteen-splash-dot{width:${rem(splash.dots.size)};height:${rem(splash.dots.size)};border-radius:50%;background:var(--e-canteen-splash-dot-dim);}.e-canteen-splash-dot:nth-child(2){background:var(--e-canteen-splash-dot-medium);}.e-canteen-splash-dot:nth-child(3){background:var(--e-canteen-splash-dot-bright);}@media (max-height:${rem(splash.compactViewportHeight)}){.e-canteen-splash-title{margin-top:${rem(splash.title.compactMarginTop)};}.e-canteen-splash-tagline{margin-top:${rem(splash.tagline.compactMarginTop)};}}`;

const SPLASH_ANIMATION_CSS = `@keyframes e-canteen-dot-pulse{0%{opacity:${SPLASH_DOT_PULSE.minOpacity};transform:scale(${SPLASH_DOT_PULSE.minScale})}${SPLASH_DOT_UP_PERCENT}%{opacity:${SPLASH_DOT_PULSE.maxOpacity};transform:scale(${SPLASH_DOT_PULSE.maxScale})}${SPLASH_DOT_DOWN_END_PERCENT}%{opacity:${SPLASH_DOT_PULSE.minOpacity};transform:scale(${SPLASH_DOT_PULSE.minScale})}100%{opacity:${SPLASH_DOT_PULSE.minOpacity};transform:scale(${SPLASH_DOT_PULSE.minScale})}}.e-canteen-splash-dot{opacity:${SPLASH_DOT_PULSE.minOpacity};transform:scale(${SPLASH_DOT_PULSE.minScale});animation:e-canteen-dot-pulse ${SPLASH_DOT_CYCLE_MS}ms ease-in-out infinite}${SPLASH_DOT_DELAYS}@media(prefers-reduced-motion:reduce){.e-canteen-splash-dot{animation:none}}`;

const SPLASH_THEME_SCRIPT = `(function(){try{var mq=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)');function apply(){var dark=!!(mq&&mq.matches);var color=dark?${JSON.stringify(darkColors.splashBackground)}:${JSON.stringify(lightColors.splashBackground)};var root=document.documentElement;root.setAttribute('data-e-canteen-splash-theme',dark?'dark':'light');root.style.backgroundColor=color;if(document.body){document.body.style.backgroundColor=color;}var metas=document.querySelectorAll('meta[name="theme-color"]');for(var i=0;i<metas.length;i++){metas[i].setAttribute('content',color);}}apply();if(mq){if(mq.addEventListener){mq.addEventListener('change',apply);}else if(mq.addListener){mq.addListener(apply);}}}catch(e){}})();`;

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
        <link
          rel="preload"
          as="image"
          href={SPLASH_LOGO_URI}
          fetchPriority="high"
        />
        <meta name="theme-color" content={lightColors.splashBackground} />
        <style id="e-canteen-splash-colors">{SPLASH_COLOR_VARIABLES}</style>
        <style id="e-canteen-splash-critical">{SPLASH_CRITICAL_CSS}</style>
        <style id="e-canteen-splash-animation">{SPLASH_ANIMATION_CSS}</style>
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
        <meta name="apple-mobile-web-app-title" content={strings.app.name} />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "window.addEventListener('beforeinstallprompt',function(event){event.preventDefault();window.__eCanteenInstallPrompt=event;});",
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: SPLASH_THEME_SCRIPT,
          }}
        />
        <ScrollViewStyleReset />
      </head>
      <body>
        <div id="e-canteen-splash" aria-hidden="true">
          <div className="e-canteen-splash-content">
            <div className="e-canteen-splash-logo-tile">
              <img
                className="e-canteen-splash-logo"
                src={SPLASH_LOGO_URI}
                alt={strings.splash.logoAccessibilityLabel}
              />
            </div>
            <div className="e-canteen-splash-title">{strings.app.name}</div>
            <div className="e-canteen-splash-tagline">
              {strings.app.tagline}
            </div>
          </div>
          <div className="e-canteen-splash-dots" aria-hidden="true">
            <span className="e-canteen-splash-dot" />
            <span className="e-canteen-splash-dot" />
            <span className="e-canteen-splash-dot" />
          </div>
        </div>
        {children}
      </body>
    </html>
  );
}
