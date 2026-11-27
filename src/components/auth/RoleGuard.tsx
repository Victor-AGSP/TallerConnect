import {
  Redirect,
  usePathname,
} from 'expo-router';

import {
  PropsWithChildren,
} from 'react';

import {
  StyleSheet,
  View,
} from 'react-native';

import { Loading } from '@/components/common/Loading';

import {
  UserRole,
} from '@/constants/roles';

import {
  getRouteByRole,
} from '@/constants/routes';

import {
  isRoleScreen,
  toRoleGroupPath,
} from '@/constants/route-registry';

import {
  colors,
} from '@/constants/theme';

import {
  useAuthStore,
} from '@/stores/authStore';

interface RoleGuardProps
  extends PropsWithChildren {
  role: UserRole;
}

export function RoleGuard({
  role,
  children,
}: RoleGuardProps) {
  const {
    user,
    isAuthenticated,
    isLoading,
  } = useAuthStore();
  const pathname = usePathname();

  if (isLoading) {
    return (
      <View style={styles.container}>
        <Loading />
      </View>
    );
  }

  if (
    !isAuthenticated ||
    !user
  ) {
    return (
      <Redirect href="/login" />
    );
  }

  if (user.role !== role) {
    // Una URL compartida entre grupos (enlace directo o recarga en web) puede
    // resolverse al grupo de otro rol: se abre la misma pantalla en el grupo
    // propio. Si el rol no la tiene, se vuelve a su inicio.
    const href = isRoleScreen(user.role, pathname)
      ? toRoleGroupPath(user.role, pathname)
      : getRouteByRole(user.role);

    return (
      <Redirect
        href={href as never}
      />
    );
  }

  return children;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
});
