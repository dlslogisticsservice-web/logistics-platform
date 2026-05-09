/**
 * Client-side helper for calling the update-status API.
 * Keeping this extracted makes it easy to unit-test and reuse
 * across pages without duplicating fetch boilerplate.
 */

export interface UpdateStatusPayload {
  orderId: string;
  status: string;
}

export interface UpdateStatusResult {
  success: boolean;
  /** Normalised status returned by the backend (may differ from input) */
  status?: string;
  message?: string;
}

/**
 * POST /api/orders/update-status
 *
 * Always resolves — never throws.
 * Callers can check `result.success` to distinguish success from failure.
 */
export async function callUpdateOrderStatusApi(
  payload: UpdateStatusPayload
): Promise<UpdateStatusResult> {
  try {
    const response = await fetch("/api/orders/update-status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId: payload.orderId,
        status: payload.status,
      }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok || data?.success === false) {
      return {
        success: false,
        message:
          typeof data?.message === "string"
            ? data.message
            : `Request failed (${response.status})`,
      };
    }

    // Prefer the status the backend echo-es back so we stay in sync
    const confirmedStatus: string | undefined = data?.data?.status ?? undefined;

    return { success: true, status: confirmedStatus };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Network error",
    };
  }
}
