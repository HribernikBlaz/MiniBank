export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

const sessionCookie = 'MiniBank.Auth';

// Odjemalec API-ja MiniBank: prijava s piškotkom, CSRF žeton na vsakem POST, ena prijava naenkrat.
export class MiniBankClient {
  private cookies = new Map<string, string>();
  private csrf = '';
  private signingIn?: Promise<void>;

  constructor(private base: string, private email: string, private password: string) {}

  get<T>(path: string) {
    return this.send<T>('GET', path);
  }

  post<T>(path: string, body: unknown) {
    return this.send<T>('POST', path, body);
  }

  private async send<T>(method: string, path: string, body?: unknown, retry = true): Promise<T> {
    await this.ensureSession();

    const response = await this.fetch(method, path, body);
    // Seja je potekla ali se je žeton zavrnil: nova prijava in ena ponovitev.
    const csrfFailed = response.status === 400 && (await response.clone().json().catch(() => ({}))).code === 'CSRF';
    if (retry && (response.status === 401 || csrfFailed)) {
      this.cookies.clear();
      return this.send<T>(method, path, body, false);
    }

    if (!response.ok)
      throw new ApiError(await this.message(response), response.status);

    return (response.status === 204 ? undefined : await response.json()) as T;
  }

  private ensureSession() {
    if (this.cookies.has(sessionCookie))
      return Promise.resolve();

    this.signingIn ??= this.signIn().finally(() => (this.signingIn = undefined));
    return this.signingIn;
  }

  private async signIn() {
    this.cookies.clear();
    await this.refreshCsrf();

    const response = await this.fetch('POST', '/api/auth/login', { email: this.email, password: this.password });
    if (!response.ok)
      throw new ApiError(
        response.status === 401
          ? 'Prijava agenta ni uspela. Preverite MINIBANK_AGENT_EMAIL in MINIBANK_AGENT_PASSWORD.'
          : await this.message(response),
        response.status);

    // Žeton je vezan na prijavljenega uporabnika, zato ga po prijavi osvežimo.
    await this.refreshCsrf();
  }

  private async refreshCsrf() {
    const response = await this.fetch('GET', '/api/auth/csrf');
    if (!response.ok)
      throw new ApiError('Povezava z zaledjem MiniBank ni uspela.', response.status);

    this.csrf = (await response.json()).token;
  }

  private async fetch(method: string, path: string, body?: unknown) {
    const headers: Record<string, string> = { Cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ') };
    if (method === 'POST') {
      headers['Content-Type'] = 'application/json';
      headers['X-CSRF-TOKEN'] = this.csrf;
    }

    let response: Response;
    try {
      response = await fetch(this.base + path, {
        method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(15_000),
      });
    } catch {
      throw new ApiError(`Zaledja MiniBank na ${this.base} ni mogoče doseči.`, 0);
    }

    for (const line of response.headers.getSetCookie()) {
      const [pair] = line.split(';');
      const at = pair.indexOf('=');
      const name = pair.slice(0, at).trim();
      const value = pair.slice(at + 1).trim();
      if (value === '')
        this.cookies.delete(name);
      else
        this.cookies.set(name, value);
    }

    return response;
  }

  private async message(response: Response) {
    const error = await response.json().catch(() => ({}));
    // API pri 403 in 404 ne vrne sporočila, zato ga dodamo.
    const known: Record<number, string> = {
      403: 'Dejanje ni dovoljeno (proračun lahko spremeni samo organizator skupine).',
      404: 'Skupina ne obstaja ali agent ni njen član.',
    };
    return error.message || known[response.status] || `Zahteva ni uspela (HTTP ${response.status}).`;
  }
}
