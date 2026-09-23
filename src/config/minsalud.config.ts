import { registerAs } from '@nestjs/config';

export default registerAs('minsalud', () => ({
  authUrl: process.env.MINSALUD_AUTH_URL || '',
  clientId: process.env.MINSALUD_CLIENT_ID || '',
  clientSecret: process.env.MINSALUD_CLIENT_SECRET || '',
  scope: process.env.MINSALUD_SCOPE || '',
  subscriptionKey: process.env.MINSALUD_SUBSCRIPTION_KEY || '',
  baseUrl: process.env.MINSALUD_BASE_URL || '',
  timeout: parseInt(process.env.MINSALUD_TIMEOUT || '30000', 10),
  endpointRda: process.env.MINSALUD_ENDPOINT_RDA || '',
}));
