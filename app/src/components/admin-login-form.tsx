"use client";

import { useActionState } from "react";
import { adminLogin } from "@/app/actions/admin-auth";
import { btnPrimary, card, input, label } from "@/lib/ui";

export default function AdminLoginForm() {
  const [state, formAction, pending] = useActionState(adminLogin, { ok: true });

  return (
    <form action={formAction} className={`${card} mt-6 space-y-4 p-6`}>
      <div>
        <label className={label} htmlFor="email">
          Email
        </label>
        <input id="email" name="email" type="email" required autoComplete="username" className={input} />
      </div>
      <div>
        <label className={label} htmlFor="password">
          Password
        </label>
        <input id="password" name="password" type="password" required autoComplete="current-password" className={input} />
      </div>
      {!state.ok && (
        <p className="rounded-lg bg-red-50 p-3 text-sm font-medium text-red-700 ring-1 ring-red-200">{state.error}</p>
      )}
      <button type="submit" disabled={pending} className={`${btnPrimary} w-full`}>
        {pending ? "Logging in…" : "Log in"}
      </button>
    </form>
  );
}
