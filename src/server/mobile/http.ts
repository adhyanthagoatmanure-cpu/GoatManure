import { NextResponse } from "next/server";

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json({ data }, { status });
}

export function jsonError(
  error: string,
  status: number,
  options?: { code?: string; details?: unknown },
) {
  return NextResponse.json(
    { error, ...(options?.code ? { code: options.code } : {}), ...(options?.details ? { details: options.details } : {}) },
    { status },
  );
}
