import { NextRequest } from "next/server";

type InternalServiceHandler = (
  request: NextRequest,
) => Promise<Response>;

export interface InternalServiceHandlers {
  sourceLens: InternalServiceHandler;
  quickScan: InternalServiceHandler;
  riskExplain: InternalServiceHandler;
}

function isRequestLike(input: RequestInfo | URL): input is Request {
  return (
    typeof input === "object" &&
    input !== null &&
    "url" in input &&
    typeof input.url === "string" &&
    "method" in input &&
    typeof input.method === "string" &&
    "headers" in input
  );
}

export function createInternalServiceFetch(
  handlers: InternalServiceHandlers,
): typeof fetch {
  return async (input, init) => {
    const request = isRequestLike(input)
      ? new NextRequest(input.url, {
          ...init,
          method: init?.method ?? input.method,
          headers: init?.headers ?? input.headers,
          body:
            init?.body ??
            (["GET", "HEAD"].includes(
              (init?.method ?? input.method).toUpperCase(),
            )
              ? undefined
              : input.body),
          signal: init?.signal ?? input.signal ?? undefined,
        })
      : new NextRequest(
          input,
          init ? { ...init, signal: init.signal ?? undefined } : undefined,
        );
    const routeKey = `${request.method} ${request.nextUrl.pathname}`;
    const handler =
      routeKey === "GET /api/services/source-lens"
        ? handlers.sourceLens
        : routeKey === "POST /api/services/quick-scan"
          ? handlers.quickScan
          : routeKey === "POST /api/services/risk-explain"
            ? handlers.riskExplain
            : null;

    if (!handler) {
      return Response.json(
        { error: `Unsupported internal service route: ${routeKey}` },
        { status: 404 },
      );
    }

    return handler(request);
  };
}
