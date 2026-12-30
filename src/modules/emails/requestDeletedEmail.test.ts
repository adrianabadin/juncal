import { describe, it, expect, vi } from "vitest";

const sent = vi.hoisted(() => [] as { to: string; subject: string; html: string }[]);
vi.mock("./resend", () => ({
  getResend: () => ({ emails: { send: async (m: (typeof sent)[number]) => (sent.push(m), { error: null }) } }),
}));

import { sendRequestDeletedEmail } from "./sendEmail";

describe("aviso de solicitud eliminada", () => {
  it("dice quién la pidió, cuándo era y que hay que volver a cargarla, sin interpretar HTML", async () => {
    await sendRequestDeletedEmail("x@y.test", "Ana", "<b>Luis</b>", "Guardia $&", "1/1/2030", "08:00", "20:00");
    const [m] = sent;
    expect([m.to, m.subject]).toEqual(["x@y.test", "Solicitud eliminada — Sanatorio Juncal"]);
    for (const part of ["Ana", "&lt;b&gt;Luis&lt;/b&gt;", "Guardia $&amp;", "1/1/2030", "08:00 - 20:00", "volver a cargarla"])
      expect(m.html).toContain(part);
    expect(m.html).not.toContain("<b>Luis");
  });
});
