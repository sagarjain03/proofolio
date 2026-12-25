"use client";

import {
  startTransition,
  useActionState,
  useId,
  useState,
  type ComponentProps,
  type FormEvent,
  type ReactNode,
} from "react";
import type { AuthState } from "./actions";

export type AuthAction = (prev: AuthState, formData: FormData) => Promise<AuthState>;

const ICONS = {
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="1.5" />
      <path d="m3.5 6.5 8.5 7 8.5-7" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8 10.5V7a4 4 0 0 1 8 0v3.5M12 14.8v1.4" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="7.5" r="4" />
      <path d="M4 20.5v-1a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v1Z" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  eyeOff: (
    <>
      <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      <path d="m4 4 16 16" />
    </>
  ),
};

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-[22px] shrink-0"
    >
      {ICONS[name]}
    </svg>
  );
}

type FieldProps = Omit<ComponentProps<"input">, "id" | "className"> & {
  label: string;
  icon: "mail" | "lock" | "user";
  trailing?: ReactNode;
};

export function Field({ label, icon, trailing, ...input }: FieldProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-[15px] font-medium">
        {label}
      </label>
      <div className="flex h-[50px] items-center rounded-xl border border-[#D5D8CB] pl-4 text-[#454B45] transition-colors focus-within:border-[#496344] focus-within:ring-1 focus-within:ring-[#496344]">
        <Icon name={icon} />
        <input
          id={id}
          className="h-full min-w-0 flex-1 rounded-xl bg-transparent px-4 text-base text-[#242824] outline-none placeholder:text-[#6A7169]"
          {...input}
        />
        {trailing}
      </div>
    </div>
  );
}

type PasswordFieldProps = {
  label?: string;
  placeholder: string;
  autoComplete: "current-password" | "new-password";
};

export function PasswordField({ label = "Password", ...input }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  return (
    <Field
      label={label}
      icon="lock"
      name="password"
      type={visible ? "text" : "password"}
      required
      minLength={8}
      maxLength={72}
      {...input}
      trailing={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          className="mr-1 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg hover:text-[#496344] focus-visible:outline-2 focus-visible:outline-[#496344]"
        >
          <Icon name={visible ? "eyeOff" : "eye"} />
        </button>
      }
    />
  );
}

type AuthFormProps = {
  action: AuthAction;
  submitLabel: string;
  initialError?: string;
  children: ReactNode;
};

export function AuthForm({ action, submitLabel, initialError, children }: AuthFormProps) {
  const [state, formAction, pending] = useActionState(action, { error: initialError });

  // React clears the fields after a form action, even on an error.
  // Submitting it ourselves keeps what the user typed. Without JS, `action` still works.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  }

  return (
    <form action={formAction} onSubmit={handleSubmit} className="flex flex-col gap-5">
      {children}

      {state.error && (
        <p role="alert" className="text-sm text-[#A83D37]">
          {state.error}
        </p>
      )}
      {state.message && (
        <p role="status" className="rounded-xl bg-[#EAF0E6] px-4 py-3 text-sm text-[#3B5237]">
          {state.message}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="mt-2 flex h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#496344] text-[17px] font-medium text-white transition-colors hover:bg-[#3B5237] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#496344] disabled:cursor-default disabled:opacity-60"
      >
        {pending ? (
          "Please wait..."
        ) : (
          <>
            {submitLabel} <span aria-hidden="true">→</span>
          </>
        )}
      </button>
    </form>
  );
}
