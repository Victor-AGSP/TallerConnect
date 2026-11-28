import { usePathname, useRouter, useSegments } from 'expo-router';

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '@/constants/theme';
import type { UserRole } from '@/constants/roles';
import {
  ROLE_GROUPS,
  getParentRoute,
  getRoleByGroup,
  isRoleHome,
  isRoleScreen,
  toRoleGroupPath,
} from '@/constants/route-registry';

/**
 * Único control «‹ Atrás» de las pantallas internas de cada rol.
 *
 * Con historial vuelve atrás (igual que el botón o gesto Atrás de Android);
 * sin historial (enlace directo, arranque en frío o recarga en web) va a
 * `fallback`, si la pantalla lo indica, o a la pantalla ascendente que exista
 * en el grupo del rol o a su inicio. Un `fallback` que no sea una pantalla del
 * propio rol se ignora: nunca se navega a pantallas de otro rol. No se muestra en el inicio del rol
 * ni fuera de un grupo de rol (login, pruebas sin router).
 */
interface BackButtonProps {
  /** Destino sin historial: `/(grupo)/ruta` o una ruta sin grupo del propio rol. */
  fallback?: string;
}

export function BackButton({ fallback }: BackButtonProps = {}) {
  const router = useRouter();
  const segments = useSegments() as string[];
  const pathname = usePathname();
  const role = getRoleByGroup(segments[0]);

  if (!role || isRoleHome(role, pathname)) return null;

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace(resolveFallback(role, pathname, fallback) as never);
  };

  return (
    <View style={styles.bar}>
      <Pressable
        testID="screen-back"
        accessibilityRole="button"
        accessibilityLabel="Atrás"
        accessibilityHint="Vuelve a la pantalla anterior"
        hitSlop={8}
        onPress={goBack}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <Text style={styles.text}>‹ Atrás</Text>
      </Pressable>
    </View>
  );
}

function resolveFallback(role: UserRole, pathname: string, fallback?: string): string {
  if (fallback?.startsWith(`/${ROLE_GROUPS[role]}/`)) return fallback;
  // Ruta sin grupo (`/mecanico`): solo si es una pantalla del propio rol.
  if (fallback && isRoleScreen(role, fallback)) return toRoleGroupPath(role, fallback);
  return getParentRoute(role, pathname);
}

const styles = StyleSheet.create({
  // Fuera del contenido desplazable: siempre visible arriba a la izquierda.
  bar: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    backgroundColor: colors.background,
  },

  button: {
    alignSelf: 'flex-start',
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },

  pressed: {
    opacity: 0.7,
  },

  text: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
});
