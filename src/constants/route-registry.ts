import type { UserRole } from '@/constants/roles';
import { ROLE_ROUTES } from '@/constants/routes';

/**
 * Registro de las pantallas de cada grupo de rutas por rol.
 *
 * Varias URL existen en más de un grupo (`/ordenes/[id]`, `/vehiculos`,
 * `/vehiculos/[id]`, `/inventario`...). Expo Router resuelve una URL sin grupo
 * (enlace directo o recarga en web) al primer grupo que la declara, de modo
 * que, por ejemplo, un mecánico que recarga `/ordenes/31` caería en el grupo
 * `(admin)` y su RoleGuard lo expulsaría al inicio. Con este registro se puede
 * redirigir a la misma pantalla dentro del grupo del rol y calcular un destino
 * de retorno cuando no hay historial.
 *
 * `__tests__/route-registry.test.ts` comprueba que coincide con `src/app`.
 */
export const ROLE_GROUPS: Record<UserRole, string> = {
  administrador: '(admin)',
  mecanico: '(mecanico)',
  cliente: '(cliente)',
};

export const ROLE_SCREEN_ROUTES: Record<UserRole, readonly string[]> = {
  administrador: [
    '/administrador',
    '/inventario',
    '/ordenes',
    '/ordenes/[id]',
    '/ordenes/[id]/presupuesto',
    '/proveedores',
    '/proveedores/[id]',
    '/repuestos',
    '/repuestos/[id]',
    '/vehiculos',
    '/vehiculos/[id]',
  ],
  mecanico: [
    '/inventario',
    '/mecanico',
    '/ordenes',
    '/ordenes/[id]',
    '/ordenes/[id]/presupuesto',
    '/ordenes-asignadas/[id]',
    '/vehiculos',
    '/vehiculos/[id]',
    '/vehiculos-asignados',
  ],
  cliente: [
    '/cliente',
    '/notificaciones',
    '/mis-ordenes/[id]',
    '/mis-ordenes/[id]/presupuesto',
    '/mis-vehiculos',
    '/ordenes/[id]',
    '/presupuesto',
    '/vehiculos',
    '/vehiculos/[id]',
  ],
};

function splitPath(path: string): string[] {
  return path.split('/').filter(Boolean);
}

function matchesPattern(pattern: string, pathname: string): boolean {
  const expected = splitPath(pattern);
  const actual = splitPath(pathname);
  if (expected.length !== actual.length) return false;
  return expected.every(
    (segment, index) =>
      (segment.startsWith('[') && segment.endsWith(']')) ||
      segment === actual[index],
  );
}

/** Indica si `pathname` (sin grupo, como lo entrega `usePathname`) es una pantalla del rol. */
export function isRoleScreen(role: UserRole, pathname: string): boolean {
  return ROLE_SCREEN_ROUTES[role].some((pattern) => matchesPattern(pattern, pathname));
}

/** Ruta con el grupo explícito del rol, que Expo Router resuelve sin ambigüedad. */
export function toRoleGroupPath(role: UserRole, pathname: string): string {
  return `/${ROLE_GROUPS[role]}${pathname === '/' ? '' : pathname}`;
}

/** Rol al que pertenece un grupo de rutas (`(admin)`, ...) o `null`. */
export function getRoleByGroup(group: string | undefined): UserRole | null {
  const entry = (Object.entries(ROLE_GROUPS) as [UserRole, string][]).find(
    ([, value]) => value === group,
  );
  return entry ? entry[0] : null;
}

/** Indica si `pathname` es la pantalla de inicio del rol. */
export function isRoleHome(role: UserRole, pathname: string): boolean {
  return pathname === ROLE_ROUTES[role];
}

/**
 * Destino de «Volver» cuando no hay historial: la pantalla ascendente más
 * cercana que existe en el grupo del rol (`/ordenes/31/presupuesto` →
 * `/ordenes/31`) o, si no hay ninguna, el inicio del rol.
 */
export function getParentRoute(role: UserRole, pathname: string): string {
  const segments = splitPath(pathname);

  for (let length = segments.length - 1; length > 0; length -= 1) {
    const candidate = `/${segments.slice(0, length).join('/')}`;
    if (isRoleScreen(role, candidate) && !isRoleHome(role, candidate)) {
      return toRoleGroupPath(role, candidate);
    }
  }

  return toRoleGroupPath(role, ROLE_ROUTES[role]);
}
