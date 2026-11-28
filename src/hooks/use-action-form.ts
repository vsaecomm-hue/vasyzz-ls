"use client";

import { useActionState, useEffect, useEffectEvent, useRef } from "react";
import { useToast } from "@/components/ui/toast";
import { uuid } from "@/lib/uuid";

type Result =
  | { ok: true; message: string; at: number }
  | { ok: false; message: string; fieldErrors?: Record<string, string>; at: number }
  | null;

/**
 * Wires a Server Action to a form:
 *  - pending state (buttons disable → no double submits)
 *  - a `client_id` per logical submission, injected at submit time. A retry
 *    after an error reuses it, so if the first attempt actually reached the
 *    DB, UNIQUE (user_id, client_id) drops the duplicate. It rotates on success.
 *  - success/error toasts, field errors, form reset on success
 */
export function useActionForm(
  action: (prev: Result, formData: FormData) => Promise<Result>,
  { onSuccess, resetOnSuccess = true }: { onSuccess?: () => void; resetOnSuccess?: boolean } = {},
) {
  const [state, dispatch, pending] = useActionState(action, null);
  const clientIdRef = useRef<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const toast = useToast();

  const formAction = (formData: FormData) => {
    clientIdRef.current ??= uuid();
    formData.set("client_id", clientIdRef.current);
    dispatch(formData);
  };

  const handleResult = useEffectEvent((result: NonNullable<Result>) => {
    toast(result.ok ? "success" : "error", result.message);
    if (result.ok) {
      clientIdRef.current = null;
      if (resetOnSuccess) formRef.current?.reset();
      onSuccess?.();
    }
  });

  // `state` is a new object on every response, so repeated identical results still fire.
  useEffect(() => {
    if (state) handleResult(state);
  }, [state]);

  const fieldErrors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  return { formAction, pending, formRef, fieldErrors, state };
}
