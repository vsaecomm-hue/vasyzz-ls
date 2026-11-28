"use client";

import { useActionState, useEffect, useEffectEvent, useRef, startTransition, type FormEvent } from "react";
import { useToast } from "@/components/ui/toast";
import { uuid } from "@/lib/uuid";

type Result =
  | { ok: true; message: string; at: number; data?: Record<string, unknown> }
  | { ok: false; message: string; fieldErrors?: Record<string, string>; at: number }
  | null;

/**
 * Wires a Server Action to a form. Use `onSubmit` on the <form>:
 *  - React 19 auto-resets `<form action>` after every submission, which would
 *    wipe the user's input when validation fails. Submitting via onSubmit keeps
 *    the values on error; the form is reset only after a successful save.
 *  - pending state (buttons disable → no double submits)
 *  - a `client_id` per logical submission. A retry after an error reuses it,
 *    so UNIQUE (user_id, client_id) drops a duplicate if the first attempt
 *    actually reached the database. It rotates on success.
 *  - success/error toasts, field errors
 */
export function useActionForm(
  action: (prev: Result, formData: FormData) => Promise<Result>,
  {
    onSuccess,
    resetOnSuccess = true,
    silent = false,
    transform,
  }: {
    onSuccess?: (data?: Record<string, unknown>) => void;
    resetOnSuccess?: boolean;
    silent?: boolean;
    /** Adjust the FormData before sending (e.g. attach a compressed file). */
    transform?: (fd: FormData) => void;
  } = {},
) {
  const [state, dispatch, pending] = useActionState(action, null);
  const clientIdRef = useRef<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const toast = useToast();

  const formAction = (formData: FormData) => {
    clientIdRef.current ??= uuid();
    formData.set("client_id", clientIdRef.current);
    transform?.(formData);
    startTransition(() => dispatch(formData));
  };

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const fd = new FormData(e.currentTarget);
    if (submitter?.name) fd.set(submitter.name, submitter.value);
    formAction(fd);
  };

  const handleResult = useEffectEvent((result: NonNullable<Result>) => {
    if (!(silent && result.ok)) toast(result.ok ? "success" : "error", result.message);
    if (result.ok) {
      clientIdRef.current = null;
      if (resetOnSuccess) formRef.current?.reset();
      onSuccess?.(result.data);
    }
  });

  // `state` is a new object on every response, so repeated identical results still fire.
  useEffect(() => {
    if (state) handleResult(state);
  }, [state]);

  const fieldErrors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  return { onSubmit, formAction, pending, formRef, fieldErrors, state };
}
