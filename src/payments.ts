import { paymentOrderResponseSchema, settlementResponseSchema } from "@ticketplus/contracts";
import { apiRequest } from "./api";

export type PaymentTarget = { purpose: "SOLO_BOOKING"; targetId: string } | { purpose: "SPLIT_SHARE"; targetId: string; slotIndexes: number[] };
export type CheckoutResult = { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string };
type RazorpayInstance = { open: () => void };
type RazorpayConstructor = new (options: Record<string, unknown>) => RazorpayInstance;
declare global { interface Window { Razorpay?: RazorpayConstructor } }
let scriptPromise: Promise<void> | undefined;
function loadCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  if (!scriptPromise) scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script"); script.src = "https://checkout.razorpay.com/v1/checkout.js"; script.async = true;
    script.onload = () => resolve(); script.onerror = () => { scriptPromise = undefined; reject(new Error("Could not load the payment window. Please try again.")); }; document.body.appendChild(script);
  });
  return scriptPromise;
}
export async function startPayment(target: PaymentTarget, token: string): Promise<CheckoutResult> {
  const storageKey = `ticketplus-order:${JSON.stringify(target)}`;
  const orderKey = sessionStorage.getItem(storageKey) ?? crypto.randomUUID();
  sessionStorage.setItem(storageKey, orderKey);
  const order = paymentOrderResponseSchema.parse(await apiRequest("/api/payments/order", { method: "POST", token, idempotencyKey: orderKey, body: { target } }));
  await loadCheckout();
  const Razorpay = window.Razorpay;
  if (!Razorpay) throw new Error("The payment window is unavailable.");
  return new Promise((resolve, reject) => {
    let completed = false;
    const checkout = new Razorpay({ key: order.keyId, amount: order.amountInr * 100, currency: "INR", order_id: order.orderId,
      name: "TicketPlus", description: "Event tickets", theme: { color: "#b99af3" },
      handler: (result: CheckoutResult) => { completed = true; resolve(result); },
      modal: { ondismiss: () => { if (!completed) reject(new Error("Payment window closed. Your hold is still active.")); } } });
    checkout.open();
  });
}
export async function verifyPayment(result: CheckoutResult, token: string) {
  return settlementResponseSchema.parse(await apiRequest("/api/payments/verify", { method: "POST", token,
    idempotencyKey: `verify_${result.razorpay_payment_id}`, body: { razorpayOrderId: result.razorpay_order_id, razorpayPaymentId: result.razorpay_payment_id, razorpaySignature: result.razorpay_signature } }));
}
