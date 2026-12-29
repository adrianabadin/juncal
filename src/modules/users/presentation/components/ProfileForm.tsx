"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { updateProfileSchema, UpdateProfileInput } from "@users/domain/schemas/user.schema";
import { ActionResult } from "@shared/presentation/ActionResult";
import Input from "@shared/presentation/ui/Input";
import PasswordInput from "@shared/presentation/ui/PasswordInput";
import Button from "@shared/presentation/ui/Button";

interface ProfileFormProps {
  initial: { name: string; email: string };
  requirePasswordForEmail: boolean;
  onSubmit: (data: UpdateProfileInput) => Promise<ActionResult>;
}

export default function ProfileForm({ initial, requirePasswordForEmail, onSubmit }: ProfileFormProps) {
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    resetField,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: initial,
  });
  const emailChanged = (watch("email") ?? "").toLowerCase() !== initial.email;

  async function submit(data: UpdateProfileInput) {
    setSaved(false);
    const result = await onSubmit(data);
    if (!result.ok) {
      setError("root", { message: result.error });
      return;
    }
    resetField("currentPassword");
    setSaved(true);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(submit)} className="flex flex-col gap-4">
      <Input id="name" label="Nombre" autoComplete="name" error={errors.name?.message} {...register("name")} />
      <Input id="email" label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
      {requirePasswordForEmail && emailChanged && (
        <PasswordInput
          id="currentPasswordForEmail"
          label="Contraseña actual (para cambiar el email)"
          autoComplete="current-password"
          {...register("currentPassword")}
        />
      )}
      {errors.root && <p role="alert" className="text-sm text-red-600">{errors.root.message}</p>}
      {saved && <p role="status" className="text-sm text-green-700">Datos guardados.</p>}
      <Button type="submit" isLoading={isSubmitting}>Guardar cambios</Button>
    </form>
  );
}
