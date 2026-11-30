"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login } from "@/app/actions/site";
import { btnPrimary, card, input, label } from "@/lib/ui";

export default function LoginForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState(login, { ok: true });

  return (
    <form action={formAction} className={`${card} mt-6 space-y-4 p-6`}>
      <input type="hidden" name="next" value={next} />
      <div>
        <label className={label} htmlFor="phone">
          Phone number
        </label>
        <input id="phone" name="phone" type="tel" inputMode="numeric" required autoComplete="username" className={input} />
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
      <p className="text-center text-sm text-neutral-600">
        New here?{" "}
        <Link href="/prices" className="font-semibold text-emerald-700 hover:underline">
          Browse prices first
        </Link>{" "}
        and ask us to create your account.
      </p>
    </form>
  );
}
