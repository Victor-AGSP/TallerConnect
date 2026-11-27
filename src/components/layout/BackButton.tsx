import { usePathname, useRouter, useSegments } from 'expo-router';

import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, radius, spacing } from '@/constants/theme';
import {
  getParentRoute,
  getRoleByGroup,
  isRoleHome,
} from '@/constants/route-registry';

/**
 * Retorno a la pantalla anterior para las pantallas internas de cada rol.
 *
 * Con historial vuelve atrás; sin historial (enlace directo, arranque en frío
 * o recarga en web) va a la pantalla ascendente que exista en el grupo del
 * rol o a su inicio. No se muestra en el inicio del rol ni fuera de un grupo
 * de rol (login, pruebas sin router).
 */
export function BackButton() {
  const router = useRouter();
  const segments = useSegments() as string[];
  const pathname = usePathname();
  const role = getRoleByGroup(segments[0]);

  if (!role || isRoleHome(role, pathname)) return null;

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace(getParentRoute(role, pathname) as never);
  };

  return (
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
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: 'flex-start',
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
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
