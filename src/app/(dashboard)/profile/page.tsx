import { redirect } from "next/navigation";
import { getCurrentActor } from "@users/presentation/session";
import { updateMyProfileAction } from "@users/presentation/actions/authActions";
import { PrismaUserRepository } from "@users/infrastructure/persistence/PrismaUserRepository";
import ProfileForm from "@users/presentation/components/ProfileForm";
import ChangePasswordForm from "@users/presentation/components/ChangePasswordForm";
import Card from "@shared/presentation/ui/Card";

export default async function ProfilePage() {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const user = await new PrismaUserRepository().findById(actor.userId);
  if (!user) redirect("/login");

  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <h1 className="text-2xl font-semibold text-brand-800">Mi perfil</h1>
      <Card>
        <ProfileForm
          initial={{ name: user.name, email: user.email }}
          requirePasswordForEmail
          onSubmit={updateMyProfileAction}
        />
      </Card>
      <Card>
        <h2 className="mb-4 text-lg font-semibold text-brand-700">Cambiar contraseña</h2>
        <ChangePasswordForm />
      </Card>
    </div>
  );
}
