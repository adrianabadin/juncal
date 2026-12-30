import { prisma } from "@shared/infrastructure/prisma/client";

export async function prismaIsDeactivated(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { deactivatedAt: true } });
  return Boolean(user?.deactivatedAt);
}

export async function prismaIsAvailable(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { isActive: true, deactivatedAt: true },
  });
  return Boolean(user?.isActive && !user.deactivatedAt);
}

/** Destinatarios de correos de guardias: las cuentas dadas de baja no reciben. */
export function prismaMailRecipients(ids: string[]) {
  return prisma.user.findMany({
    where: { id: { in: [...new Set(ids)] }, deactivatedAt: null },
    select: { id: true, name: true, email: true },
  });
}
