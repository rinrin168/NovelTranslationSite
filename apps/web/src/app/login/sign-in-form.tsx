"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff, TriangleAlert } from "lucide-react";
import { signIn, type SignInState } from "./actions";

export function SignInForm({ expired }: { expired: boolean }) {
  const [state, action, pending] = useActionState<SignInState, FormData>(signIn, {});

  const [show, setShow] = useState(false);

  return (
    <form action={action} className="stack mt-6" noValidate>
      {expired && (
        <div className="notice notice-warn" role="status">
          <TriangleAlert className="icon" aria-hidden />
          <p>That sign-in isn&rsquo;t valid for this site. Sign in again.</p>
        </div>
      )}
      <div className="field">
        <label htmlFor="email">Email</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          className="input"
          defaultValue={state.email}
          required
        />
      </div>
      <div className="field">
        <label htmlFor="password">Password</label>
        <div className="password">
          <input
            id="password"
            name="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            className="input"
            aria-invalid={state.error ? true : undefined}
            aria-describedby={state.error ? "sign-in-error" : undefined}
            required
          />
          <button
            type="button"
            className="btn btn-icon"
            aria-label="Show the password"
            aria-pressed={show}
            onClick={() => setShow(!show)}
          >
            {show ? <EyeOff className="icon" aria-hidden /> : <Eye className="icon" aria-hidden />}
          </button>
        </div>
        {state.error && (
          <p id="sign-in-error" className="field-error" role="alert">
            {state.error}
          </p>
        )}
      </div>
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? "Signing in" : "Sign in"}
      </button>
    </form>
  );
}
