"use client";

import { useActionState } from "react";
import { TriangleAlert } from "lucide-react";
import { sendSignInLink, type SignInState } from "./actions";

export function SignInForm({ expired }: { expired: boolean }) {
  const [state, action, pending] = useActionState<SignInState, FormData>(sendSignInLink, {});

  if (state.sent) {
    return (
      <p className="mt-6" role="status">
        Check your email for the link.
      </p>
    );
  }

  return (
    <form action={action} className="stack mt-6" noValidate>
      {expired && (
        <div className="notice notice-warn" role="status">
          <TriangleAlert className="icon" aria-hidden />
          <p>That link has expired or isn&rsquo;t for this site. Ask for a new one.</p>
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
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? "email-error" : undefined}
          required
        />
        {state.error && (
          <p id="email-error" className="field-error">
            {state.error}
          </p>
        )}
      </div>
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? "Sending the link" : "Email me a sign-in link"}
      </button>
    </form>
  );
}
