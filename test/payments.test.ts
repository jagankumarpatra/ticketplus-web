import { afterEach, expect, it, vi } from "vitest";
import { startPayment, verifyPayment } from "../src/payments";

afterEach(() => vi.unstubAllGlobals());

it("reuses the order key and sends the server amount to checkout", async () => {
  const values = new Map<string, string>();
  vi.stubGlobal("sessionStorage", { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) });
  vi.stubGlobal("crypto", { randomUUID: () => "stable-key" });
  const result = { razorpay_payment_id: "pay_1", razorpay_order_id: "order_1", razorpay_signature: "signature" };
  const options: Record<string, unknown>[] = [];
  class Checkout {
    constructor(input: Record<string, unknown>) { options.push(input); }
    open() { (options.at(-1)?.handler as (value: typeof result) => void)(result); }
  }
  vi.stubGlobal("window", { Razorpay: Checkout });
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ orderId: "order_1", amountInr: 125, currency: "INR", mode: "test", keyId: "test_key" }) });
  vi.stubGlobal("fetch", fetchMock);
  const target = { purpose: "SOLO_BOOKING" as const, targetId: "123456789012345678901234" };
  await startPayment(target, "token");
  await startPayment(target, "token");
  expect(options[0]).toMatchObject({ amount: 12500, order_id: "order_1" });
  for (const [, request] of fetchMock.mock.calls) {
    expect(request.headers["Idempotency-Key"]).toBe("stable-key");
    expect(JSON.parse(request.body)).toEqual({ target });
  }
});

it("verifies the provider response using a stable payment key", async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ paymentId: "pay_1", status: "CAPTURED", duplicate: false }) });
  vi.stubGlobal("fetch", fetchMock);
  await verifyPayment({ razorpay_payment_id: "pay_1", razorpay_order_id: "order_1", razorpay_signature: "signature" }, "token");
  expect(fetchMock.mock.calls[0][1].headers["Idempotency-Key"]).toBe("verify_pay_1");
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ razorpayPaymentId: "pay_1", razorpayOrderId: "order_1", razorpaySignature: "signature" });
});
