import { describe, expect, it } from "vitest";
import { validSubscription } from "./push";

const keys = { p256dh: "B" + "a".repeat(86), auth: "c".repeat(22) };
describe("push subscriptions", () => {
  it("accepts the browsers' push services", () => {
    for (const e of ["https://fcm.googleapis.com/fcm/send/abc", "https://web.push.apple.com/QK1", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://wns2-par02p.notify.windows.com/w/?token=1"]) expect(validSubscription({ endpoint: e, keys })).not.toBeNull();
  });
  it("refuses any other address (the server would POST to it)", () => {
    for (const e of ["http://fcm.googleapis.com/x", "https://169.254.169.254/latest", "https://evil.example/fcm.googleapis.com", "https://fcm.googleapis.com.evil.io/x", "https://fcm.googleapis.com:8443/x", "javascript:alert(1)"]) expect(validSubscription({ endpoint: e, keys })).toBeNull();
  });
  it("refuses malformed keys", () => {
    expect(validSubscription({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "short", auth: keys.auth } })).toBeNull();
    expect(validSubscription({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: keys.p256dh, auth: "bad chars!!" + "x".repeat(10) } })).toBeNull();
    expect(validSubscription(null)).toBeNull();
  });
});
