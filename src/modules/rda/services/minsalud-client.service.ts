import { Injectable, Inject, Optional } from '@nestjs/common';
import * as https from 'https';
import type { ConfigType } from '@nestjs/config';
import { DataSource } from 'typeorm';
import minsaludConfig from '../../../config/minsalud.config';

interface MinSaludResponse {
  status_code: number;
  response_body: string;
}

export interface CredencialesEmpresa {
  Client_Id?: string;
  Client_Secret?: string;
  Scope?: string;
  Subscription_Key?: string;
  Base_Url?: string;
  Api_Key?: string;
  Ambiente?: string;
}

@Injectable()
export class MinsaludClientService {
  private tokenCache: { token: string; expiresAt: number } | null = null;
  private tokenCacheByEmpresa: Map<
    number,
    { token: string; expiresAt: number }
  > = new Map();

  constructor(
    @Inject(minsaludConfig.KEY)
    private readonly config: ConfigType<typeof minsaludConfig>,
    @Optional()
    private readonly dataSource?: DataSource,
  ) {}

  async obtenerConfiguracionEmpresa(
    idEmpresa?: number,
    credenciales?: CredencialesEmpresa,
  ): Promise<{
    authUrl: string;
    clientId: string;
    clientSecret: string;
    scope: string;
    subscriptionKey: string;
    baseUrl: string;
    timeout: number;
  }> {
    // 1. Si vienen credenciales directas en el payload
    if (credenciales?.Client_Id && credenciales?.Client_Secret) {
      return {
        authUrl: this.config.authUrl,
        clientId: credenciales.Client_Id,
        clientSecret: credenciales.Client_Secret,
        scope: credenciales.Scope || this.config.scope,
        subscriptionKey:
          credenciales.Subscription_Key || this.config.subscriptionKey,
        baseUrl: credenciales.Base_Url
          ? credenciales.Base_Url.replace(/\/+$/, '')
          : this.config.baseUrl,
        timeout: this.config.timeout,
      };
    }

    // 2. Si hay idEmpresa y tenemos acceso a la base de datos, consultar empresas_interoperable
    if (idEmpresa && this.dataSource) {
      try {
        const rows = await this.dataSource.query(
          'SELECT * FROM empresas_interoperable WHERE Id_Empresa = ? AND Id_Estado = 3 LIMIT 1',
          [idEmpresa],
        );
        if (
          rows &&
          rows.length > 0 &&
          rows[0].Client_Id &&
          rows[0].Client_Secret
        ) {
          const row = rows[0];
          return {
            authUrl: this.config.authUrl,
            clientId: row.Client_Id,
            clientSecret: row.Client_Secret,
            scope: row.Scope || this.config.scope,
            subscriptionKey:
              row.Subscription_Key || this.config.subscriptionKey,
            baseUrl: row.Base_Url
              ? row.Base_Url.replace(/\/+$/, '')
              : this.config.baseUrl,
            timeout: this.config.timeout,
          };
        }
      } catch {
        // En caso de error consultando DB, fallback a configuración global
      }
    }

    // 3. Fallback a configuración global (.env)
    return {
      authUrl: this.config.authUrl,
      clientId: this.config.clientId,
      clientSecret: this.config.clientSecret,
      scope: this.config.scope,
      subscriptionKey: this.config.subscriptionKey,
      baseUrl: this.config.baseUrl,
      timeout: this.config.timeout,
    };
  }

  async autenticar(
    idEmpresa?: number,
    credenciales?: CredencialesEmpresa,
  ): Promise<MinSaludResponse> {
    const cfg = await this.obtenerConfiguracionEmpresa(idEmpresa, credenciales);

    if (idEmpresa && this.tokenCacheByEmpresa.has(idEmpresa)) {
      const cached = this.tokenCacheByEmpresa.get(idEmpresa)!;
      if (Date.now() < cached.expiresAt) {
        return {
          status_code: 200,
          response_body: JSON.stringify({
            access_token: cached.token,
          }),
        };
      }
    } else if (
      !idEmpresa &&
      this.tokenCache &&
      Date.now() < this.tokenCache.expiresAt
    ) {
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
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        scope: cfg.scope,
      }).toString();

      const urlObj = new URL(cfg.authUrl);
      const res = await this.doHttpsPost(
        urlObj.hostname,
        urlObj.pathname + urlObj.search,
        {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Content-Length': Buffer.byteLength(body).toString(),
        },
        body,
        cfg.timeout,
      );

      if (res.status_code === 200) {
        const data = JSON.parse(res.response_body);
        if (data.access_token) {
          const expiresIn = data.expires_in || 3600;
          const tokenData = {
            token: data.access_token,
            expiresAt: Date.now() + (expiresIn - 60) * 1000,
          };
          if (idEmpresa) {
            this.tokenCacheByEmpresa.set(idEmpresa, tokenData);
          } else {
            this.tokenCache = tokenData;
          }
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
    idEmpresa?: number,
    credenciales?: CredencialesEmpresa,
  ): Promise<MinSaludResponse> {
    const cfg = await this.obtenerConfiguracionEmpresa(idEmpresa, credenciales);
    const auth = await this.autenticar(idEmpresa, credenciales);
    if (auth.status_code !== 200) return auth;

    const tokenBody = JSON.parse(auth.response_body);
    const endpointClean = endpoint.replace(/^\/?(Composition\/)?/, '');
    const urlObj = new URL(`${cfg.baseUrl}/Composition/${endpointClean}`);

    return this.doHttpsPost(
      urlObj.hostname,
      urlObj.pathname + urlObj.search,
      {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'Content-Length': Buffer.byteLength(bundleJson).toString(),
        Authorization: `Bearer ${tokenBody.access_token}`,
        'Ocp-Apim-Subscription-Key': cfg.subscriptionKey,
      },
      bundleJson,
      cfg.timeout,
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
