import {
  resolveApiUrl,
  resolveAppEnvironment,
  normalizeGatewayBaseUrl,
  buildGatewayEndpointPath,
  resolveTimeoutMs,
  isSecureGatewayUrl,
  isMockModeEnabled,
  resolveMockServicesEnabled,
  API_GATEWAY_URLS,
  GATEWAY_ROUTES,
  DEFAULT_TIMEOUT_MS,
  DEFAULT_UPLOAD_TIMEOUT_MS,
  DEFAULT_PING_TIMEOUT_MS,
  ENV,
} from '@/config/env';
import { API_BASE_URL, DEFAULT_TIMEOUT_MS as CLIENT_TIMEOUT } from '@/services/api/client';

describe('Configuración de Entornos y URL de la API Gateway', () => {
  describe('resolveApiUrl y normalizeGatewayBaseUrl', () => {
    it('prioriza la URL explícita de Gateway en desarrollo y limpia barras finales', () => {
      const explicitUrl = 'http://192.168.1.100:8000/api/';
      const resolved = resolveApiUrl('development', explicitUrl, 'ios');
      expect(resolved).toBe('http://192.168.1.100:8000/api');
      expect(normalizeGatewayBaseUrl('  https://api-tallerconnect.inf.uct.cl/api/// ')).toBe(
        'https://api-tallerconnect.inf.uct.cl/api'
      );
    });

    it('rechaza HTTP y orígenes ajenos en integración/producción', () => {
      expect(() => resolveApiUrl('integration', 'http://api-tallerconnect.inf.uct.cl/api')).toThrow(/HTTPS/);
      expect(() => resolveApiUrl('production', 'https://otro-host.example/api')).toThrow(/origen autorizado/);
    });

    it('rechaza URLs que apuntan a OpenAPI o rutas de microservicios', () => {
      expect(() => resolveApiUrl('integration', 'https://api-tallerconnect.inf.uct.cl/ms1')).toThrow(/ruta \/api/);
      expect(() => resolveApiUrl('integration', 'https://api-tallerconnect.inf.uct.cl/api/auth')).toThrow(/ruta \/api/);
    });

    it('acepta el proxy inverso del frontend web en Kubero (mismo origen /api)', () => {
      expect(resolveApiUrl('integration', 'https://frontend-movil.inf.uct.cl/api')).toBe(
        'https://frontend-movil.inf.uct.cl/api'
      );
      expect(() => resolveApiUrl('integration', 'http://frontend-movil.inf.uct.cl/api')).toThrow(/HTTPS/);
      expect(() => resolveApiUrl('integration', 'https://frontend-movil.inf.uct.cl/ms3')).toThrow(/ruta \/api/);
    });

    // D-11: la Gateway de integración vigente es la de la UCT (la de Vercel fue retirada).
    it.each(['ios', 'android', 'web'])(
      'resuelve la Gateway UCT para integración sin URL explícita (%s)',
      (platform) => {
        const resolved = resolveApiUrl('integration', undefined, platform);

        expect(resolved).toBe(API_GATEWAY_URLS.INTEGRATION);
        expect(resolved).toBe('https://api-tallerconnect.inf.uct.cl/api');
      },
    );

    it('acepta el nombre de entorno sin distinguir mayúsculas', () => {
      expect(resolveApiUrl('INTEGRATION', undefined, 'ios')).toBe(API_GATEWAY_URLS.INTEGRATION);
      expect(resolveApiUrl('Production', undefined, 'ios')).toBe(API_GATEWAY_URLS.PRODUCTION);
    });

    it('resuelve producción con la Gateway institucional Kubero UCT (76eb491), no con Vercel retirado', () => {
      const resolved = resolveApiUrl('production', undefined, 'android');

      expect(resolved).toBe(API_GATEWAY_URLS.PRODUCTION);
      // D-11 + migración de Juan (76eb491): Vercel fue retirado; producción usa Kubero UCT.
      expect(API_GATEWAY_URLS.PRODUCTION).toBe('https://api-tallerconnect.inf.uct.cl/api');
      expect(API_GATEWAY_URLS.PRODUCTION).not.toMatch(/vercel\.app/);
    });
  });

  describe('Helpers de validación de entorno, seguridad y timeouts', () => {
    it('resuelve entornos correctamente mediante resolveAppEnvironment', () => {
      expect(resolveAppEnvironment('integration', 'development')).toBe('integration');
      expect(resolveAppEnvironment('production', 'development')).toBe('production');
      expect(resolveAppEnvironment(undefined, 'test')).toBe('test');
      expect(resolveAppEnvironment('development', 'development')).toBe('development');
    });

    it('valida timeouts personalizados y usa fallback ante valores inválidos', () => {
      expect(resolveTimeoutMs('25000', DEFAULT_TIMEOUT_MS)).toBe(25000);
      expect(resolveTimeoutMs(45000, DEFAULT_TIMEOUT_MS)).toBe(45000);
      expect(resolveTimeoutMs('invalido', DEFAULT_TIMEOUT_MS)).toBe(DEFAULT_TIMEOUT_MS);
      expect(resolveTimeoutMs(-100, DEFAULT_TIMEOUT_MS)).toBe(DEFAULT_TIMEOUT_MS);
      expect(resolveTimeoutMs('', DEFAULT_UPLOAD_TIMEOUT_MS)).toBe(DEFAULT_UPLOAD_TIMEOUT_MS);
    });

    it('exige HTTPS, origen oficial y ruta /api en integración y producción', () => {
      expect(isSecureGatewayUrl('https://api-tallerconnect.inf.uct.cl/api', 'integration')).toBe(true);
      expect(isSecureGatewayUrl('http://api-tallerconnect.inf.uct.cl/api', 'production')).toBe(false);
      expect(isSecureGatewayUrl('https://otro-host.example/api', 'integration')).toBe(false);
      expect(isSecureGatewayUrl('https://api-tallerconnect.inf.uct.cl/ms2', 'integration')).toBe(false);
      expect(isSecureGatewayUrl('https://api-tallerconnect.inf.uct.cl/api', 'production')).toBe(true);
      expect(isSecureGatewayUrl('http://localhost:8000/api', 'development')).toBe(true);
    });

    it('las Gateways en la nube usan HTTPS y pasan la validación de su entorno', () => {
      expect(isSecureGatewayUrl(API_GATEWAY_URLS.INTEGRATION, 'integration')).toBe(true);
      expect(isSecureGatewayUrl(API_GATEWAY_URLS.PRODUCTION, 'production')).toBe(true);
      expect(
        isSecureGatewayUrl(API_GATEWAY_URLS.INTEGRATION.replace('https://', 'http://'), 'integration'),
      ).toBe(false);
    });

    it('no activa mocks automáticamente sin banderas explícitas', () => {
      expect(isMockModeEnabled(undefined, undefined)).toBe(false);
      expect(isMockModeEnabled('', '')).toBe(false);
      expect(ENV.USE_MOCK_SERVICES).toBe(false);
      expect(ENV.USE_DEMO_DATA).toBe(false);
    });

    it('evalúa flags de modo simulado (mocks) con prioridad para EXPO_PUBLIC_USE_MOCK_SERVICES', () => {
      expect(isMockModeEnabled('false', 'true')).toBe(true);
      expect(isMockModeEnabled('true', 'false')).toBe(false);
      // El flag de autenticación demo nunca activa mocks de servicios por sí solo.
      expect(isMockModeEnabled('true', undefined)).toBe(false);
      expect(isMockModeEnabled('false', undefined)).toBe(false);
      expect(isMockModeEnabled(undefined, ' TRUE ')).toBe(true);
    });

    it('desactiva mocks de servicios en integration/production incluso si el flag está activo', () => {
      expect(resolveMockServicesEnabled('development', 'true')).toBe(true);
      expect(resolveMockServicesEnabled('test', 'true')).toBe(true);
      expect(resolveMockServicesEnabled('integration', 'true')).toBe(false);
      expect(resolveMockServicesEnabled('production', 'true')).toBe(false);
      expect(resolveMockServicesEnabled('development', 'false')).toBe(false);
    });
  });

  describe('Constantes de Timeout y Configuración Global (ENV)', () => {
    it('define timeouts estándar (15s), de subida multimedia (60s) y de ping (5s)', () => {
      expect(DEFAULT_TIMEOUT_MS).toBe(15000);
      expect(DEFAULT_UPLOAD_TIMEOUT_MS).toBe(60000);
      expect(DEFAULT_PING_TIMEOUT_MS).toBe(5000);
      expect(ENV.TIMEOUT_MS).toBe(15000);
      expect(ENV.UPLOAD_TIMEOUT_MS).toBe(60000);
      expect(ENV.PING_TIMEOUT_MS).toBe(5000);
      expect(CLIENT_TIMEOUT).toBe(15000);
    });

    it('sincroniza API_BASE_URL de apiClient con la configuración ENV.API_URL', () => {
      expect(API_BASE_URL).toBe(ENV.API_URL);
    });

    it('expone propiedades de configuración tipadas y rutas de Gateway en el objeto ENV', () => {
      expect(ENV).toHaveProperty('APP_ENV');
      expect(ENV).toHaveProperty('API_URL');
      expect(ENV).toHaveProperty('IS_DEV');
      expect(ENV).toHaveProperty('USE_MOCK_AUTH');
      expect(ENV).toHaveProperty('USE_MOCK_SERVICES');
      expect(ENV).toHaveProperty('ENABLE_NOTIFICATIONS_API');
      expect(ENV).toHaveProperty('TIMEOUT_MS');
      expect(ENV).toHaveProperty('UPLOAD_TIMEOUT_MS');
      expect(ENV).toHaveProperty('PING_TIMEOUT_MS');
      expect(ENV).toHaveProperty('IS_SECURE_GATEWAY');
      expect(ENV.ROUTES).toEqual(GATEWAY_ROUTES);
    });
  });
});
