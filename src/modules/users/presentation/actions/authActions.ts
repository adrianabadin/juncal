"use server";

import argon2 from "argon2";
import { ActionResult } from "@shared/presentation/ActionResult";
import {
  registerUserSchema,
  loginSchema,
  changePasswordSchema,
  updateProfileSchema,
} from "@users/domain/schemas/user.schema";
import { buildResetUrl } from "@/modules/emails/resetUrl";
import { UpdateProfile } from "@users/application/use-cases/UpdateProfile";
import { RegisterUser } from "@users/application/use-cases/RegisterUser";
import { AuthenticateUser } from "@users/application/use-cases/AuthenticateUser";
import { PrismaUserRepository } from "@users/infrastructure/persistence/PrismaUserRepository";
import { createSession, destroySession, getCurrentActor } from "@users/presentation/session";
import { ForgotPassword } from "@users/application/use-cases/ForgotPassword";
import { ResetPassword } from "@users/application/use-cases/ResetPassword";
import { ChangePassword } from "@users/application/use-cases/ChangePassword";

export async function registerUserAction(input: unknown): Promise<ActionResult> {
  const parsed = registerUserSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const repo = new PrismaUserRepository();
  const uc = new RegisterUser(repo, (plain) => argon2.hash(plain));
  const result = await uc.execute(parsed.data);

  if (!result.isOk) {
    if (result.error.code === "EMAIL_TAKEN") {
      return { ok: false, error: "No se pudo completar el registro" };
    }
    return { ok: false, error: result.error.message };
  }
  return { ok: true };
}

export async function loginAction(input: unknown): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const repo = new PrismaUserRepository();
  const uc = new AuthenticateUser(repo, (plain, hash) => argon2.verify(hash, plain));
  const result = await uc.execute(parsed.data);

  if (!result.isOk) {
    return { ok: false, error: result.error.message };
  }

  try {
    await createSession(result.value.id);
  } catch (e) {
    console.error("No se pudo crear la sesión:", e);
    return { ok: false, error: "No se pudo iniciar la sesión. Avisá al administrador." };
  }
  return { ok: true };
}

export async function logoutAction(): Promise<ActionResult> {
  await destroySession();
  return { ok: true };
}

export async function forgotPasswordAction(
  email: string,
): Promise<ActionResult<{ sent: boolean }>> {
  const repo = new PrismaUserRepository();
  const uc = new ForgotPassword(repo);
  const result = await uc.execute(email);

  if (!result.isOk) return { ok: false, error: result.error.message };

  if (result.value.token) {
    // La respuesta es la misma exista o no el email, aun si el envío falla.
    try {
      const { sendForgotPasswordEmail } = await import("@/modules/emails/sendEmail");
      const user = await repo.findByEmail(email.toLowerCase());
      if (user) {
        // Clave en variable: Next fija `process.env.NEXT_PUBLIC_*` literal al compilar.
        const urlKey = "NEXT_PUBLIC_APP_URL";
        const resetUrl = buildResetUrl(process.env[urlKey] ?? "", result.value.token);
        await sendForgotPasswordEmail(user.email, user.name, resetUrl);
      }
    } catch (e) {
      console.error("No se pudo enviar el correo de recuperación:", e);
    }
  }

  return { ok: true, data: { sent: true } };
}

export async function resetPasswordAction(
  token: string,
  newPassword: string,
): Promise<ActionResult<void>> {
  const repo = new PrismaUserRepository();
  const uc = new ResetPassword(repo, (plain) => argon2.hash(plain));
  const result = await uc.execute(token, newPassword);

  if (!result.isOk) return { ok: false, error: result.error.message };
  return { ok: true };
}

export async function changePasswordAction(input: unknown): Promise<ActionResult> {
  const actor = await getCurrentActor();
  if (!actor) return { ok: false, error: "No autenticado" };

  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const repo = new PrismaUserRepository();
  const uc = new ChangePassword(
    repo,
    (hash, plain) => argon2.verify(hash, plain),
    (plain) => argon2.hash(plain),
  );
  const result = await uc.execute(actor.userId, parsed.data.currentPassword, parsed.data.newPassword);

  if (!result.isOk) return { ok: false, error: result.error.message };
  return { ok: true };
}

export async function updateMyProfileAction(input: unknown): Promise<ActionResult> {
  const actor = await getCurrentActor();
  if (!actor) return { ok: false, error: "No autenticado" };

  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const uc = new UpdateProfile(new PrismaUserRepository(), (hash, plain) => argon2.verify(hash, plain));
  const result = await uc.execute({
    ...parsed.data,
    actorId: actor.userId,
    actorIsCoordinator: false,
    userId: actor.userId,
  });

  if (!result.isOk) return { ok: false, error: result.error.message };
  return { ok: true };
}
