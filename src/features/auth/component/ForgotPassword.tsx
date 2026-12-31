"use client";

import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { requestPasswordReset, resetPassword } from "../api/auth.api";

const input =
  "mt-2 h-12 w-full rounded-lg border border-[#c7c7c7] bg-[#f9f9f9] px-4 outline-none focus:border-[#871dad]";

export default function ForgotPassword() {
  const role = useSearchParams().get("role");
  const loginHref = role === "administrator" ? "/login?role=administrator" : "/login";
  const [step, setStep] = useState<"request" | "reset" | "done">("request");
  const [identifier, setIdentifier] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (step === "reset" && password !== repeat) {
      setError("The two passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      if (step === "request") {
        setMessage(await requestPasswordReset(identifier.trim()));
        setStep("reset");
      } else {
        setMessage(await resetPassword(identifier.trim(), code.trim(), password));
        setStep("done");
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#871dad] px-4 py-8">
      <div className="w-full max-w-[480px] rounded-3xl bg-white p-6 shadow-2xl sm:p-10">
        <h1 className="text-3xl font-bold text-[#871dad]">Reset password</h1>
        {message && <p role="status" className="mt-4 rounded-lg bg-purple-50 p-3 text-sm">{message}</p>}
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</p>}
        {step !== "done" && (
          <form onSubmit={submit} className="mt-5 space-y-4">
            {step === "request" ? (
              <label className="block font-semibold">
                Your ID or email
                <input className={input} value={identifier} onChange={(event) => setIdentifier(event.target.value)} autoComplete="username" required />
              </label>
            ) : (
              <>
                <p className="text-sm text-gray-600">Enter the 8-digit code from the email. It works for 15 minutes. Check the spam folder if you do not see it.</p>
                <label className="block font-semibold">
                  Reset code
                  <input className={input} value={code} onChange={(event) => setCode(event.target.value)} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{8}" maxLength={8} required />
                </label>
                <label className="block font-semibold">
                  New password
                  <input className={input} type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" minLength={8} maxLength={128} required />
                </label>
                <label className="block font-semibold">
                  Repeat new password
                  <input className={input} type="password" value={repeat} onChange={(event) => setRepeat(event.target.value)} autoComplete="new-password" minLength={8} maxLength={128} required />
                </label>
              </>
            )}
            <button className="h-12 w-full rounded-lg bg-[#871dad] font-bold text-white disabled:opacity-60" disabled={busy}>
              {busy ? "Please wait…" : step === "request" ? "Send reset code" : "Save new password"}
            </button>
            {step === "reset" && (
              <button type="button" className="w-full text-sm underline" onClick={() => { setStep("request"); setMessage(""); setError(""); setCode(""); }}>
                Send a new code
              </button>
            )}
          </form>
        )}
        <Link href={loginHref} className="mt-5 block text-center font-semibold text-[#871dad]">Back to sign in</Link>
      </div>
    </main>
  );
}
