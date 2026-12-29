"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { changePasswordSchema, ChangePasswordInput } from "@users/domain/schemas/user.schema";
import { changePasswordAction } from "@users/presentation/actions/authActions";
import PasswordInput from "@shared/presentation/ui/PasswordInput";
import Button from "@shared/presentation/ui/Button";

export default function ChangePasswordForm() {
  const [saved, setSaved] = useState(false);
  const { register, handleSubmit, setError, reset, formState: { errors, isSubmitting } } =
    useForm<ChangePasswordInput>({ resolver: zodResolver(changePasswordSchema) });

  async function onSubmit(data: ChangePasswordInput) {
    setSaved(false);
    const result = await changePasswordAction(data);
    if (!result.ok) {
      setError("root", { message: result.error });
      return;
    }
    reset();
    setSaved(true);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
      <PasswordInput id="currentPassword" label="Contraseña actual" autoComplete="current-password" error={errors.currentPassword?.message} {...register("currentPassword")} />
      <PasswordInput id="newPassword" label="Nueva contraseña" autoComplete="new-password" error={errors.newPassword?.message} {...register("newPassword")} />
      <PasswordInput id="confirm" label="Confirmar contraseña" autoComplete="new-password" error={errors.confirm?.message} {...register("confirm")} />
      {errors.root && <p role="alert" className="text-sm text-red-600">{errors.root.message}</p>}
      {saved && <p role="status" className="text-sm text-green-700">Contraseña actualizada.</p>}
      <Button type="submit" isLoading={isSubmitting}>Cambiar contraseña</Button>
    </form>
  );
}
