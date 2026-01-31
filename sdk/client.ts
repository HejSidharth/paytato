import type {
  PaymentIntentPayload,
  PaymentIntentResponse,
  PaymentIntentStatusResponse,
} from "./types";

type ClientOptions = {
  baseUrl: string;
  apiKey: string;
};

export class PaytatoClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;

  constructor(options: ClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/$/, "");
    this.apiKey = options.apiKey;
  }

  async createIntent(
    payload: PaymentIntentPayload,
  ): Promise<PaymentIntentResponse> {
    return await this.request<PaymentIntentResponse>(
      "POST",
      "/api/v1/intents",
      payload,
    );
  }

  async getIntent(
    intentId: string,
  ): Promise<PaymentIntentStatusResponse> {
    return await this.request<PaymentIntentStatusResponse>(
      "GET",
      `/api/v1/intents/${intentId}`,
    );
  }

  private async request<T>(
    method: "GET" | "POST",
    path: string,
    body?: unknown,
  ): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    const text = await response.text();
    let parsed: unknown = null;
    if (text) {
      parsed = JSON.parse(text);
    }

    if (!response.ok) {
      const message =
        typeof parsed === "object" && parsed && "error" in parsed
          ? String((parsed as { error?: string }).error)
          : `Request failed with status ${response.status}`;
      throw new Error(message);
    }

    return parsed as T;
  }
}
