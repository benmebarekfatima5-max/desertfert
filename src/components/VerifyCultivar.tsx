"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function VerifyCultivarButton({
  cultivarId,
  label,
  errorLabel,
}: {
  cultivarId: string;
  label: string;
  errorLabel: string;
}) {
  const router = useRouter();
  const [error, setError] = useState(false);
  return (
    <>
      {error ? (
        <div className="alert-error" role="alert">{errorLabel}</div>
      ) : null}
      <button
        className="btn" type="button"
        onClick={async () => {
          setError(false);
          const res = await fetch(`/api/v1/cultivars/${cultivarId}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ verificationStatus: "VERIFIED" }),
          }).catch(() => null);
          if (!res || !res.ok) return setError(true);
          router.refresh();
        }}
      >
        {label}
      </button>
    </>
  );
}
