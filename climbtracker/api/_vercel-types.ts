// Request/response types for the Vercel Node.js runtime.
//
// We used to import these from the `@vercel/node` package, but only for the
// types: the runtime is provided by Vercel itself. That package pulls in a
// large build toolchain with known vulnerabilities, so the two types live here.
// Files starting with "_" in /api are not deployed as functions.
import type { IncomingMessage, ServerResponse } from 'node:http'

export type VercelRequest = IncomingMessage & {
  query:   Record<string, string | string[]>
  cookies: Record<string, string>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body:    any
}

export type VercelResponse = ServerResponse & {
  status:   (statusCode: number) => VercelResponse
  json:     (body: unknown) => VercelResponse
  send:     (body: unknown) => VercelResponse
  redirect: (statusOrUrl: string | number, url?: string) => VercelResponse
}
