declare module 'react-native-razorpay' {
  interface PaymentSuccessResponse {
    razorpay_order_id?: string;
    razorpay_payment_id?: string;
    razorpay_signature?: string;
  }

  const RazorpayCheckout: {
    open(options: Record<string, unknown>): Promise<PaymentSuccessResponse>;
  };

  export default RazorpayCheckout;
}
