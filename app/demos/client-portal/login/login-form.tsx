"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { AlertCircle, ArrowRight, LockKeyhole } from "lucide-react";
import { loginAction, type LoginState } from "../actions";

const ACCOUNTS = [
  {
    label: "Client demo",
    email: "dana.whitfield@meridianlabs.example",
    password: "demo1234",
    note: "Dana Whitfield · Meridian Labs",
  },
  {
    label: "Studio admin",
    email: "mcallisterjjj1@gmail.com",
    password: "demo1234",
    note: "Joshua Mcallister · all clients",
  },
];

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button type="submit" className="btn btn-accent w-full" disabled={pending}>
      {pending ? "Checking credentials…" : "Sign in"}
      {!pending && <ArrowRight className="size-3.5" aria-hidden="true" />}
    </button>
  );
}

export function LoginForm() {
  const [state, formAction] = useActionState<LoginState, FormData>(loginAction, { error: null });
  const [email, setEmail] = useState(ACCOUNTS[0].email);
  const [password, setPassword] = useState(ACCOUNTS[0].password);

  return (
    <div className="panel p-6 sm:p-7">
      <div className="flex items-center gap-2 text-faint">
        <LockKeyhole className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
        <span className="eyebrow">Demo sign-in</span>
      </div>
      <h2 className="mt-3 font-display text-[26px] leading-tight tracking-tight">Client access</h2>
      <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
        Sessions are signed cookies set by a server action. Pick a seeded account or type the
        credentials.
      </p>

      <div className="mt-5 grid gap-2 sm:grid-cols-2">
        {ACCOUNTS.map((account) => {
          const active = email === account.email;
          return (
            <button
              key={account.email}
              type="button"
              onClick={() => {
                setEmail(account.email);
                setPassword(account.password);
              }}
              aria-pressed={active}
              className={`border px-3 py-2.5 text-left transition-colors ${
                active
                  ? "border-accent/60 bg-[#1a1712]"
                  : "border-line hover:border-line-strong hover:bg-raised/50"
              }`}
            >
              <span className="block text-[12px] font-medium text-ink">{account.label}</span>
              <span className="mt-0.5 block text-[10.5px] text-faint">{account.note}</span>
            </button>
          );
        })}
      </div>

      <form action={formAction} className="mt-5 flex flex-col gap-4">
        <div>
          <label htmlFor="email" className="label">
            Work email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            required
            className="input"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={state.error ? "true" : undefined}
            aria-describedby={state.error ? "login-error" : undefined}
          />
        </div>

        <div>
          <label htmlFor="password" className="label">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="input"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={state.error ? "true" : undefined}
            aria-describedby={state.error ? "login-error" : undefined}
          />
        </div>

        {state.error && (
          <p
            id="login-error"
            role="alert"
            className="flex items-start gap-2 border border-[#4a2c26] bg-[#1d1311] px-3 py-2 text-[12px] leading-relaxed text-danger"
          >
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {state.error}
          </p>
        )}

        <SubmitButton />
      </form>

      <div className="mt-5 border-t border-line pt-4">
        <p className="eyebrow">Seeded credentials</p>
        <dl className="mt-2 space-y-1 text-[11px] text-faint">
          <div className="flex justify-between gap-4">
            <dt>Client</dt>
            <dd className="font-mono text-[10.5px] text-muted">dana.whitfield@meridianlabs.example</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt>Admin</dt>
            <dd className="font-mono text-[10.5px] text-muted">mcallisterjjj1@gmail.com</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt>Password</dt>
            <dd className="font-mono text-[10.5px] text-muted">demo1234</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
