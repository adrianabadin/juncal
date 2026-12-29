import { describe, it, expect } from "vitest";
import { signSession, verifySession } from "@users/presentation/sessionToken";

const SECRET = "s".repeat(32);
const NOW = 1_000_000;

describe("sessionToken", () => {
  const token = () => signSession("u1", SECRET, NOW + 1000);

  it("una firma válida devuelve el userId", () => {
    expect(verifySession(token(), SECRET, NOW)).toBe("u1");
  });
  it("rechaza una cookie vieja sin firma", () => {
    expect(verifySession("u1", SECRET, NOW)).toBeNull();
  });
  it("rechaza un userId alterado", () => {
    expect(verifySession(token().replace("u1", "u2"), SECRET, NOW)).toBeNull();
  });
  it("rechaza un token vencido", () => {
    expect(verifySession(token(), SECRET, NOW + 2000)).toBeNull();
  });
  it("rechaza todo si falta el secreto", () => {
    expect(verifySession(signSession("u1", "", NOW + 1000), "", NOW)).toBeNull();
  });
});
