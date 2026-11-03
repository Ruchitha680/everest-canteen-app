import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { WebViewMessageEvent } from 'react-native-webview';

import { useTheme } from '../../../../theme/ThemeProvider';
import strings from '../../../../constants/strings.json';
import type { CheckoutResult, CheckoutSession } from '../../types';

interface Props {
  session: CheckoutSession;
  onResult: (result: CheckoutResult) => void;
}

const CHECKOUT_JS_URL =
  'https://checkout.razorpay.com/v1/checkout.js?v=everest-canteen-2';
const ONDISMISS_GRACE_MS = 10_000;

function buildCheckoutHtml(
  session: CheckoutSession,
  brandColor: string,
  bgColor: string,
  textColor: string,
  loadingFontSize: number,
): string {
  const escaped = JSON.stringify({
    key: session.keyId,
    order_id: session.razorpayOrderId,
    amount: session.amountPaise,
    currency: session.currency,
    name: 'E-Canteen',
    ...(session.prefill ? { prefill: session.prefill } : {}),
    theme: { color: brandColor },
  });

  const loadingLabel = strings.payments.paymentWindowLoading;
  const failureText = JSON.stringify(strings.payments.paymentFailed);

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<script src="${CHECKOUT_JS_URL}"></script>
<style>
  body { margin: 0; background: ${bgColor}; display: flex; justify-content: center; align-items: center; height: 100vh; font-family: -apple-system, sans-serif; }
  .loading { color: ${textColor}; font-size: ${loadingFontSize}px; }
</style>
</head>
<body>
<div class="loading">${loadingLabel}</div>
<script>
(function() {
  var options = ${escaped};
  var settled = false;
  var dismissTimer = null;
  function settle(payload) {
    if (settled) {
      return;
    }
    settled = true;
    if (dismissTimer !== null) {
      clearTimeout(dismissTimer);
    }
    window.ReactNativeWebView.postMessage(JSON.stringify(payload));
  }
  options.handler = function(response) {
    settle({
      kind: 'success',
      razorpay_order_id: response.razorpay_order_id,
      razorpay_payment_id: response.razorpay_payment_id,
      razorpay_signature: response.razorpay_signature
    });
  };
  options.modal = options.modal || {};
  options.modal.ondismiss = function() {
    dismissTimer = setTimeout(function() {
      settle({ kind: 'unconfirmed' });
    }, ${ONDISMISS_GRACE_MS});
  };
  var rzp = new Razorpay(options);
  rzp.on('payment.failed', function(response) {
    settle({
      kind: 'failed',
      message: response.error ? response.error.description : ${failureText}
    });
  });
  rzp.open();
})();
</script>
</body>
</html>`;
}

export function RazorpayWebViewCheckout({ session, onResult }: Props) {
  const resolvedRef = useRef(false);
  const theme = useTheme();

  const handleMessage = useCallback(
    (event: WebViewMessageEvent) => {
      if (resolvedRef.current) {
        return;
      }
      try {
        const data = JSON.parse(event.nativeEvent.data) as {
          kind: string;
          razorpay_order_id?: string;
          razorpay_payment_id?: string;
          razorpay_signature?: string;
          message?: string;
        };
        resolvedRef.current = true;
        if (data.kind === 'success') {
          onResult({
            kind: 'success',
            confirmation: {
              razorpayOrderId: data.razorpay_order_id ?? '',
              razorpayPaymentId: data.razorpay_payment_id ?? '',
              razorpaySignature: data.razorpay_signature ?? '',
            },
          });
        } else if (data.kind === 'unconfirmed') {
          onResult({ kind: 'unconfirmed' });
        } else if (data.kind === 'cancelled') {
          onResult({ kind: 'cancelled' });
        } else {
          onResult({ kind: 'failed', message: data.message });
        }
      } catch {
        if (!resolvedRef.current) {
          resolvedRef.current = true;
          onResult({
            kind: 'failed',
            message: strings.payments.unexpectedPaymentResponse,
          });
        }
      }
    },
    [onResult],
  );

  useEffect(() => {
    return () => {
      if (!resolvedRef.current) {
        resolvedRef.current = true;
        onResult({ kind: 'unconfirmed' });
      }
    };
  }, [onResult]);

  const html = useMemo(
    () =>
      buildCheckoutHtml(
        session,
        theme.colors.accent,
        theme.colors.card,
        theme.colors.textSecondary,
        theme.typography.size.md,
      ),
    [session, theme],
  );

  const styles = useMemo(
    () =>
      StyleSheet.create({
        container: {
          flex: 1,
          backgroundColor: theme.colors.card,
        },
        webview: {
          flex: 1,
        },
      }),
    [theme],
  );

  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => {
        if (!resolvedRef.current) {
          resolvedRef.current = true;
          onResult({ kind: 'unconfirmed' });
        }
      }}
    >
      <View style={styles.container}>
        <WebView
          source={{ html }}
          onMessage={handleMessage}
          style={styles.webview}
          javaScriptEnabled
          domStorageEnabled
          startInLoadingState
          mixedContentMode="always"
          originWhitelist={['*']}
        />
      </View>
    </Modal>
  );
}
