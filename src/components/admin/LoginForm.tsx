"use client";

import { useActionState, useEffect, useRef } from "react";

import { loginAction, type LoginState } from "@/lib/admin/actions";
import { cn } from "@/lib/cn";

import { ErrorText } from "./form/fields";
import { ui } from "./styles";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, {});
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.error) errorRef.current?.focus();
  }, [state]);

  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="next" value={next} />
      {state.error ? (
        <div ref={errorRef} tabIndex={-1} role="alert" className="rounded-lg border-2 border-[#b3261e] bg-[#fff6f5] px-4 py-3 outline-none">
          <ErrorText>{state.error}</ErrorText>
        </div>
      ) : null}
      <div>
        <label htmlFor="email" className={ui.label}>
          Email address
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          defaultValue={state.email}
          aria-invalid={state.error ? true : undefined}
          className={cn(ui.input, "mt-1.5")}
        />
      </div>
      <div>
        <label htmlFor="password" className={ui.label}>
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={state.error ? true : undefined}
          className={cn(ui.input, "mt-1.5")}
        />
      </div>
      <button type="submit" disabled={pending} className={cn(ui.button, "w-full")}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
