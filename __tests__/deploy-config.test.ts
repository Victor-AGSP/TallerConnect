import { API_GATEWAY_URLS, AUTHORIZED_PROXY_ORIGINS, resolveApiUrl } from '@/config/env';

/**
 * Integración final — coherencia de la configuración de despliegue Kubero
 * (origin/deploy/kubero-frontend: e07be21, 5032a7f, 73948df) con la
 * validación de Gateway de `src/config/env.ts` (Javier 56790a3/76d9116).
 *
 * Solo lee archivos del repositorio; no construye imágenes ni contacta servicios.
 */

// Sin @types/node en el proyecto: mismo patrón que microservices-audit.test.ts.
declare const require: (id: string) => unknown;
declare const __dirname: string;
const fs = require('fs') as { readFileSync(file: string, encoding: 'utf8'): string };
const path = require('path') as { resolve(...segments: string[]): string };
const read = (file: string) => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');

const dockerfile = read('Dockerfile');
const nginx = read('nginx.conf');
const workflow = read('.github/workflows/kubero-frontend.yml');
const appJson = JSON.parse(read('app.json')) as { expo: { web: { output: string } } };

function dockerArg(name: string): string | undefined {
  return dockerfile.match(new RegExp(`^ARG ${name}=(.+)$`, 'm'))?.[1]?.trim();
}

describe('configuración de despliegue Kubero', () => {
  it('la URL de API del build pasa la validación de integración (proxy autorizado)', () => {
    const env = dockerArg('EXPO_PUBLIC_APP_ENV');
    const url = dockerArg('EXPO_PUBLIC_API_URL');
    expect(env).toBe('integration');
    expect(url).toBe(`${AUTHORIZED_PROXY_ORIGINS[0]}/api`);
    expect(() => resolveApiUrl(env, url)).not.toThrow();
  });

  it('el build desactiva los adaptadores simulados', () => {
    expect(dockerArg('EXPO_PUBLIC_USE_MOCK_AUTH')).toBe('false');
    expect(dockerArg('EXPO_PUBLIC_USE_MOCK_SERVICES')).toBe('false');
    expect(dockerfile).not.toMatch(/EXPO_PUBLIC_DEMO_WORKFLOW=true/);
    expect(workflow).toMatch(/EXPO_PUBLIC_USE_MOCK_SERVICES=false/);
  });

  it('nginx reenvía /api/ a la Gateway oficial con TLS verificado', () => {
    const gatewayOrigin = new URL(API_GATEWAY_URLS.INTEGRATION).origin;
    expect(nginx).toContain(`proxy_pass ${gatewayOrigin};`);
    expect(nginx).toMatch(/proxy_ssl_verify on;/);
    expect(nginx).toMatch(/location \/api\/ \{/);
  });

  it('sirve la app como SPA con healthcheck', () => {
    expect(nginx).toMatch(/try_files \$uri \$uri\/ \/index\.html;/);
    expect(nginx).toMatch(/location = \/healthz/);
    // `single` genera un index.html único compatible con el fallback de nginx.
    expect(appJson.expo.web.output).toBe('single');
  });

  it('no incluye credenciales en los archivos de despliegue', () => {
    for (const text of [dockerfile, nginx, workflow]) {
      expect(text).not.toMatch(/(password|secret|token)\s*[:=]\s*['"]?[A-Za-z0-9_-]{8,}/i);
    }
    expect(read('.dockerignore')).toMatch(/^\.env$/m);
  });
});
