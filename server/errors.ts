// Only explicitly authored messages may be returned to API clients.
export class ClientInputError extends Error {}

export class RegistrationFullError extends ClientInputError {
  constructor(trackTitle: string) {
    super(`All ${trackTitle} team slots are full. Registration is closed.`);
  }
}

export function clientErrorMessage(error: unknown, fallback: string): string {
  return error instanceof ClientInputError ? error.message : fallback;
}
