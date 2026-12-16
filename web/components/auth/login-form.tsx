"use client";

import { useActionState } from "react";
import { useTranslator } from "@/components/i18n/locale-provider";
import { AlertMessage } from "@/components/ui/alert-message";
import { FieldError, invalid } from "@/components/ui/field-error";
import { logIn, type LogInState } from "@/lib/actions/auth";
import { button, field } from "@/lib/ui";

type Props = {
  returnTo: string;
  /** An English notice shown above the form ("Your session has expired…"). */
  notice?: string;
  /** For tests: the action to submit to. */
  action?: (state: LogInState, formData: FormData) => Promise<LogInState>;
};

const INITIAL_STATE: LogInState = { email: "", fieldErrors: {} };

/** Email and password, with the API's messages per field and for the form. */
export function LoginForm({ returnTo, notice, action = logIn }: Props) {
  const { t, translateMessage } = useTranslator();
  const [state, formAction, pending] = useActionState(action, INITIAL_STATE);
  // The notice stays until the first attempt; after that only the attempt's own error shows.
  const alert = state === INITIAL_STATE ? notice : state.error;
  const emailError =
    state.fieldErrors.email && translateMessage(state.fieldErrors.email);
  const passwordError =
    state.fieldErrors.password && translateMessage(state.fieldErrors.password);

  return (
    <>
      {alert && (
        <div className="mt-4">
          <AlertMessage>{translateMessage(alert)}</AlertMessage>
        </div>
      )}
      <form action={formAction} noValidate className="mt-6 grid gap-4">
        <input type="hidden" name="returnTo" value={returnTo} />
        <div className="grid gap-2 text-sm font-medium text-foreground">
          <label htmlFor="email">{t("Email address")}</label>
          <input
            id="email"
            type="email"
            name="email"
            required
            autoFocus
            autoComplete="username"
            defaultValue={state.email}
            className={field("h-9 py-1")}
            {...invalid(emailError, "email_error")}
          />
          <FieldError id="email_error" message={emailError} />
        </div>
        <div className="grid gap-2 text-sm font-medium text-foreground">
          <label htmlFor="password">{t("Password")}</label>
          <input
            id="password"
            type="password"
            name="password"
            required
            autoComplete="current-password"
            className={field("h-9 py-1")}
            {...invalid(passwordError, "password_error")}
          />
          <FieldError id="password_error" message={passwordError} />
        </div>
        <button
          type="submit"
          disabled={pending}
          className={`${button("default", "lg")} mt-2 w-full`}
        >
          {pending ? t("Logging in…") : t("Log in")}
        </button>
      </form>
    </>
  );
}
