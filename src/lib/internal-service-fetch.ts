import { NextRequest } from "next/server";

type InternalServiceHandler = (
  request: NextRequest,
) => Promise<Response>;

export interface InternalServiceHandlers {
  sourceLens: InternalServiceHandler;
  quickScan: InternalServiceHandler;
  riskExplain: InternalServiceHandler;
}

export function createInternalServiceFetch(
  handlers: InternalServiceHandlers,
): typeof fetch {
  return async (input, init) => {
    const nextRequestInit = init
      ? { ...init, signal: init.signal ?? undefined }
      : undefined;
    const request = new NextRequest(input, nextRequestInit);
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
