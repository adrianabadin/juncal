import "server-only";
import { cookies } from "next/headers";
import { Role } from "@users/domain/enums/Role";
import { PrismaUserRepository } from "@users/infrastructure/persistence/PrismaUserRepository";
import { signSession, verifySession } from "@users/presentation/sessionToken";

const COOKIE_NAME = "juncal_session";
const MAX_AGE_SECONDS = 60 * 60 * 8; // 8-hour shift

export interface Actor {
  userId: string;
  role: Role;
  isActive: boolean;
  name: string;
}

export async function createSession(userId: string): Promise<void> {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("Falta la variable de entorno SESSION_SECRET");
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, signSession(userId, secret, Date.now() + MAX_AGE_SECONDS * 1000), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export async function getCurrentActor(): Promise<Actor | null> {
  const cookieStore = await cookies();
  const cookie = cookieStore.get(COOKIE_NAME);
  if (!cookie) return null;

  const userId = verifySession(cookie.value, process.env.SESSION_SECRET ?? "", Date.now());
  if (!userId) return null;

  const repo = new PrismaUserRepository();
  const user = await repo.findById(userId);
  if (!user || user.isDeactivated) return null;

  return {
    userId: user.id,
    role: user.role,
    isActive: user.isActive,
    name: user.name,
  };
}
