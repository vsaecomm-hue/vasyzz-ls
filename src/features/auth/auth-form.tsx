"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { useActionForm } from "@/hooks/use-action-form";
import { signIn, signUp } from "./actions";

export function AuthForm({ next }: { next: string }) {
  const [mode, setMode] = useState<"in" | "up">("in");
  return (
    <div>
      {mode === "in" ? <SignInForm next={next} /> : <SignUpForm />}
      <button
        type="button"
        onClick={() => setMode(mode === "in" ? "up" : "in")}
        className="mt-5 w-full text-center text-sm text-silver hover:text-fg"
      >
        {mode === "in" ? "¿Primera vez? Crear cuenta" : "Ya tengo cuenta · Iniciar sesión"}
      </button>
    </div>
  );
}

function SignInForm({ next }: { next: string }) {
  const { formAction, pending, fieldErrors: e } = useActionForm(signIn, { resetOnSuccess: false });
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <Field label="Email" error={e.email}>
        <Input name="email" type="email" autoComplete="email" required aria-invalid={!!e.email} />
      </Field>
      <Field label="Contraseña" error={e.password}>
        <Input name="password" type="password" autoComplete="current-password" required minLength={8} aria-invalid={!!e.password} />
      </Field>
      <Button type="submit" pending={pending} className="mt-2">Entrar</Button>
    </form>
  );
}

function SignUpForm() {
  const { formAction, pending, formRef, fieldErrors: e } = useActionForm(signUp);
  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-4">
      <Field label="Nombre" error={e.display_name}>
        <Input name="display_name" autoComplete="given-name" required maxLength={60} aria-invalid={!!e.display_name} />
      </Field>
      <Field label="Email" error={e.email}>
        <Input name="email" type="email" autoComplete="email" required aria-invalid={!!e.email} />
      </Field>
      <Field label="Contraseña" error={e.password} hint="Mínimo 8 caracteres.">
        <Input name="password" type="password" autoComplete="new-password" required minLength={8} aria-invalid={!!e.password} />
      </Field>
      <Button type="submit" pending={pending} className="mt-2">Crear cuenta</Button>
    </form>
  );
}
