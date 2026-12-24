import { NextResponse } from "next/server";

export function apiError(status: number, code: string, messageKey: string, details?: unknown) {
  return NextResponse.json(
    { error: { code, messageKey, ...(details !== undefined ? { details } : {}) } },
    { status },
  );
}

export function apiOk(data: unknown, status = 200) {
  return NextResponse.json({ data }, { status });
}
