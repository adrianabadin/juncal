import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentActor } from "@users/presentation/session";
import { Role } from "@users/domain/enums/Role";
import { UpdateProfileInput } from "@users/domain/schemas/user.schema";
import {
  adminUpdateProfileAction,
  getUserForEditAction,
} from "@users/presentation/actions/userAdminActions";
import ProfileForm from "@users/presentation/components/ProfileForm";
import AccountStatusActions from "@users/presentation/components/AccountStatusActions";
import Card from "@shared/presentation/ui/Card";

export default async function EditUserPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  if (actor.role !== Role.COORDINATOR) redirect("/dashboard");

  const { id } = await params;
  // El coordinador edita su propia cuenta desde Mi perfil, que sí permite cambiar el email.
  if (id === actor.userId) redirect("/profile");

  const result = await getUserForEditAction(id);
  if (!result.ok || !result.data) notFound();
  const user = result.data;

  async function save(data: UpdateProfileInput) {
    "use server";
    return adminUpdateProfileAction({ userId: id, name: data.name, email: data.email });
  }

  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-brand-800">Editar usuario</h1>
        <Link href="/users" className="text-sm text-link hover:underline">Volver a Cuentas</Link>
      </div>
      <Card>
        <ProfileForm
          initial={{ name: user.name, email: user.email }}
          requirePasswordForEmail={false}
          onSubmit={save}
        />
      </Card>
      <AccountStatusActions
        userId={user.id}
        userName={user.name}
        isDeactivated={user.isDeactivated}
        redirectAfterDelete="/users"
      />
    </div>
  );
}
