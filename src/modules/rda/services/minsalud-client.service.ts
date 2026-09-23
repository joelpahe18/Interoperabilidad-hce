import { Injectable, Inject } from '@nestjs/common';
import * as https from 'https';
import type { ConfigType } from '@nestjs/config';
import minsaludConfig from '../../../config/minsalud.config';

interface MinSaludResponse {
  status_code: number;
  response_body: string;
}

@Injectable()
export class MinsaludClientService {
  private tokenCache: { token: string; expiresAt: number } | null = null;

  constructor(
    @Inject(minsaludConfig.KEY)
    private readonly config: ConfigType<typeof minsaludConfig>,
  ) {}

  async autenticar(): Promise<MinSaludResponse> {
    if (this.tokenCache && Date.now() < this.tokenCache.expiresAt) {
      return {
        status_code: 200,
        response_body: JSON.stringify({
          access_token: this.tokenCache.token,
        }),
      };
    }

    try {
      const body = new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: this.config.clientId,
        client_secret: this.config.clientSecret,
        scope: this.config.scope,
      }).toString();

      const urlObj = new URL(this.config.authUrl);
      const res = await this.doHttpsPost(
        urlObj.hostname,
        urlObj.pathname + urlObj.search,
        {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Content-Length': Buffer.byteLength(body).toString(),
        },
        body,
        this.config.timeout,
      );

      if (res.status_code === 200) {
        const data = JSON.parse(res.response_body);
        if (data.access_token) {
          const expiresIn = data.expires_in || 3600;
          this.tokenCache = {
            token: data.access_token,
            expiresAt: Date.now() + (expiresIn - 60) * 1000,
          };
        }
      }

      return res;
    } catch (err: any) {
      return {
        status_code: 500,
        response_body: err.message || 'Error de comunicación con MinSalud',
      };
    }
  }

  async enviarRDA(
    bundleJson: string,
    endpoint: string,
  ): Promise<MinSaludResponse> {
    const auth = await this.autenticar();
    if (auth.status_code !== 200) return auth;

    const tokenBody = JSON.parse(auth.response_body);
    const endpointClean = endpoint.replace(/^\/?(Composition\/)?/, '');
    const urlObj = new URL(
      `${this.config.baseUrl}/Composition/${endpointClean}`,
    );

    return this.doHttpsPost(
      urlObj.hostname,
      urlObj.pathname + urlObj.search,
      {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'Content-Length': Buffer.byteLength(bundleJson).toString(),
        Authorization: `Bearer ${tokenBody.access_token}`,
        'Ocp-Apim-Subscription-Key': this.config.subscriptionKey,
      },
      bundleJson,
      this.config.timeout,
    );
  }

  async autenticacionPeticionRDA(
    payload: string,
    endpoint: string,
  ): Promise<MinSaludResponse> {
    const auth = await this.autenticar();
    if (auth.status_code !== 200) return auth;

    const tokenBody = JSON.parse(auth.response_body);
    const endpointClean = endpoint.replace(/^\//, '');
    const urlObj = new URL(`${this.config.baseUrl}/${endpointClean}`);

    return this.doHttpsPost(
      urlObj.hostname,
      urlObj.pathname + urlObj.search,
      {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'Content-Length': Buffer.byteLength(payload).toString(),
        Authorization: `Bearer ${tokenBody.access_token}`,
        'Ocp-Apim-Subscription-Key': this.config.subscriptionKey,
      },
      payload,
      this.config.timeout,
    );
  }

  clearCache(): void {
    this.tokenCache = null;
  }

  private doHttpsPost(
    hostname: string,
    path: string,
    headers: Record<string, string>,
    body: string,
    timeoutMs: number,
  ): Promise<MinSaludResponse> {
    return new Promise((resolve) => {
      const options: https.RequestOptions = {
        hostname,
        port: 443,
        path,
        method: 'POST',
        headers,
        timeout: timeoutMs,
      };

      const req = https.request(options, (res) => {
        let resData = '';
        res.on('data', (chunk) => {
          resData += chunk;
        });
        res.on('end', () => {
          resolve({
            status_code: res.statusCode || 500,
            response_body: resData,
          });
        });
      });

      req.on('timeout', () => {
        req.destroy();
        resolve({
          status_code: 504,
          response_body: 'Tiempo de espera agotado al conectar con MinSalud',
        });
      });

      req.on('error', (err) => {
        resolve({
          status_code: 500,
          response_body: err.message || 'Error de conexión con MinSalud',
        });
      });

      if (
        typeof req.getHeaderNames === 'function' &&
        typeof req.removeHeader === 'function'
      ) {
        const allowed = new Set([
          'content-type',
          'accept',
          'content-length',
          'authorization',
          'ocp-apim-subscription-key',
          'host',
          'connection',
        ]);
        const names = req.getHeaderNames();
        for (const h of names) {
          if (!allowed.has(h.toLowerCase())) {
            req.removeHeader(h);
          }
        }
      }

      req.write(body);
      req.end();
    });
  }
}
