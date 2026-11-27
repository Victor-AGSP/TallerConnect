import {
  ROLE_GROUPS,
  ROLE_SCREEN_ROUTES,
  getParentRoute,
  getRoleByGroup,
  isRoleScreen,
  toRoleGroupPath,
} from '@/constants/route-registry';
import type { UserRole } from '@/constants/roles';

// El proyecto no declara @types/node: tipado mínimo de la API usada.
interface DirEntry {
  name: string;
  isDirectory(): boolean;
}
const fs = jest.requireActual('fs') as {
  readdirSync(dir: string, options: { withFileTypes: true }): DirEntry[];
};

/** Jest se ejecuta desde la raíz del proyecto. */
const APP_DIR = 'src/app';

/** Pantallas declaradas en `src/app/<grupo>` como rutas sin grupo. */
function screensOnDisk(group: string): string[] {
  const found: string[] = [];

  const walk = (dir: string, segments: string[]) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        walk(`${dir}/${entry.name}`, [...segments, entry.name]);
        continue;
      }
      if (!entry.name.endsWith('.tsx') || entry.name.startsWith('_')) continue;

      const name = entry.name.replace(/\.tsx$/, '');
      const route = name === 'index' ? segments : [...segments, name];
      found.push(`/${route.join('/')}`);
    }
  };

  walk(`${APP_DIR}/${group}`, []);
  return found.sort();
}

describe('registro de rutas por rol', () => {
  it.each(Object.entries(ROLE_GROUPS) as [UserRole, string][])(
    'coincide con las pantallas de src/app/%s',
    (role, group) => {
      expect([...ROLE_SCREEN_ROUTES[role]].sort()).toEqual(screensOnDisk(group));
    },
  );

  it('reconoce rutas dinámicas solo dentro del grupo del rol', () => {
    expect(isRoleScreen('mecanico', '/ordenes/31')).toBe(true);
    expect(isRoleScreen('cliente', '/ordenes')).toBe(false);
    expect(isRoleScreen('cliente', '/inventario')).toBe(false);
    expect(isRoleScreen('administrador', '/mis-ordenes/31')).toBe(false);
  });

  it('antepone el grupo del rol a la ruta', () => {
    expect(toRoleGroupPath('mecanico', '/ordenes/31')).toBe('/(mecanico)/ordenes/31');
    expect(getRoleByGroup('(admin)')).toBe('administrador');
    expect(getRoleByGroup('(auth)')).toBeNull();
  });

  it('calcula el retorno sin historial hacia la pantalla ascendente existente', () => {
    expect(getParentRoute('administrador', '/ordenes/31/presupuesto')).toBe(
      '/(admin)/ordenes/31',
    );
    expect(getParentRoute('administrador', '/proveedores/4')).toBe('/(admin)/proveedores');
    expect(getParentRoute('mecanico', '/ordenes/31')).toBe('/(mecanico)/ordenes');
    // El cliente no tiene listado de órdenes: vuelve a su inicio.
    expect(getParentRoute('cliente', '/mis-ordenes/31')).toBe('/(cliente)/cliente');
    expect(getParentRoute('cliente', '/mis-ordenes/31/presupuesto')).toBe(
      '/(cliente)/mis-ordenes/31',
    );
    expect(getParentRoute('mecanico', '/inventario')).toBe('/(mecanico)/mecanico');
  });
});
