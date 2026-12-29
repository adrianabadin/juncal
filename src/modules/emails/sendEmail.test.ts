import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const { sendMock } = vi.hoisted(() => ({ sendMock: vi.fn() }));
vi.mock("./resend", () => ({ getResend: () => ({ emails: { send: sendMock } }) }));

import * as mail from "./sendEmail";
import { buildResetUrl } from "./resetUrl";

const sendAll = async () => {
  await mail.sendConfirmationEmail("a@x.com", "A", "Clínica", "1/1", "08:00", "20:00");
  await mail.sendForgotPasswordEmail("a@x.com", "A", "https://x.com/reset-password?token=t");
  await mail.sendReminder24h("a@x.com", "A", "Clínica", "08:00", "20:00");
  await mail.sendReminderDay("a@x.com", "A", "Clínica", "08:00", "20:00");
};

describe("correos", () => {
  beforeEach(() => {
    sendMock.mockReset().mockResolvedValue({ data: { id: "1" }, error: null });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("arma el enlace a /reset-password", () => {
    expect(buildResetUrl("https://x.com/", "t")).toBe("https://x.com/reset-password?token=t");
  });
  it("los cuatro envíos usan EMAIL_FROM", async () => {
    vi.stubEnv("EMAIL_FROM", "Juncal <g@d.com>");
    await sendAll();
    expect(sendMock.mock.calls.map((c) => c[0].from)).toEqual(Array(4).fill("Juncal <g@d.com>"));
  });
  it("sin EMAIL_FROM usa el remitente de prueba", async () => {
    vi.stubEnv("EMAIL_FROM", "");
    await sendAll();
    expect(sendMock.mock.calls[0][0].from).toBe("Sanatorio Juncal <onboarding@resend.dev>");
  });
  it("registra el error de Resend sin lanzar", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    sendMock.mockResolvedValue({ data: null, error: { name: "validation_error", message: "no" } });
    await expect(sendAll()).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledTimes(4);
  });
});
