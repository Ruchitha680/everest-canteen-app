jest.mock('react-native-webview', () => ({
  WebView: 'WebView',
}));

jest.mock('../../../../theme/ThemeProvider', () => ({
  useTheme: () => ({
    colors: { accent: '#EAB308', card: '#FFFFFF', textSecondary: '#666666' },
    typography: { size: { md: 18 } },
  }),
}));

import React from 'react';
import renderer from 'react-test-renderer';
import { WebView } from 'react-native-webview';

import { RazorpayWebViewCheckout } from './RazorpayWebViewCheckout';
import type { CheckoutSession } from '../../types';

const mockOnResult = jest.fn();

const SESSION: CheckoutSession = {
  razorpayOrderId: 'order_RB58MiP5SPFYyM',
  keyId: 'rzp_test_XXXXXXXXXXXX',
  amountPaise: 4000,
  currency: 'INR',
  displayTotal: '₹40.00',
  prefill: { email: 'customer@example.com' },
};

function renderWebView() {
  let tree!: renderer.ReactTestRenderer;
  renderer.act(() => {
    tree = renderer.create(
      <RazorpayWebViewCheckout session={SESSION} onResult={mockOnResult} />,
    );
  });
  return tree;
}

function getInjectedHtml(tree: renderer.ReactTestRenderer): string {
  const webView = tree.root.findByType(
    WebView as unknown as React.ComponentType,
  );
  return (webView.props as { source: { html: string } }).source.html;
}

describe('RazorpayWebViewCheckout', () => {
  beforeEach(() => {
    mockOnResult.mockReset();
  });

  it('injects the cache-busted Razorpay checkout script', () => {
    const tree = renderWebView();
    const html = getInjectedHtml(tree);
    expect(html).toContain(
      'https://checkout.razorpay.com/v1/checkout.js?v=everest-canteen-2',
    );
  });

  it('passes the checkout prefill email to Razorpay', () => {
    const tree = renderWebView();
    const html = getInjectedHtml(tree);

    expect(html).toContain('"prefill":{"email":"customer@example.com"}');
  });

  it('uses the shared typography scale for the payment loading label', () => {
    const tree = renderWebView();
    const html = getInjectedHtml(tree);

    expect(html).toContain('font-size: 18px');
  });

  it('posts success last-writer-wins via a settled guard so a late handler beats a dismissal', () => {
    const tree = renderWebView();
    const html = getInjectedHtml(tree);

    expect(html).toContain('var settled = false;');
    expect(html).toContain('if (settled) {');
    expect(html).toContain('function settle(payload)');
    expect(html).toContain('setTimeout(function() {');
    expect(html).toContain("kind: 'unconfirmed'");
  });
});
