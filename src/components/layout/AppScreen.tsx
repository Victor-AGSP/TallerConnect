import { ReactNode } from 'react';

import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';

import {
  colors,
  spacing,
} from '@/constants/theme';

import { BackButton } from './BackButton';
import { ClientProfileNotice } from './ClientProfileNotice';

interface AppScreenProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
  /**
   * Muestra «‹ Atrás» fijo arriba a la izquierda en las pantallas internas del
   * rol (por defecto). BackButton lo oculta solo en el inicio del rol y fuera
   * de los grupos de rol; no añadir botones «Volver» propios al final.
   */
  showBack?: boolean;
  /** Destino de «Atrás» sin historial; por defecto, la pantalla ascendente. */
  backFallback?: string;
  /** Desactivar solo si una cabecera externa ya consume el inset superior. */
  safeAreaTop?: boolean;
}

export function AppScreen({
  eyebrow,
  title,
  subtitle,
  children,
  showBack = true,
  backFallback,
  safeAreaTop = true,
}: AppScreenProps) {
  return (
    <SafeAreaView
      edges={safeAreaTop ? ['top', 'left', 'right', 'bottom'] : ['left', 'right', 'bottom']}
      style={styles.safeArea}
    >
      <KeyboardAvoidingView
        style={styles.root}
        behavior={
          Platform.OS === 'ios'
            ? 'padding'
            : 'height'
        }
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 24}
      >
        {showBack ? <BackButton fallback={backFallback} /> : null}

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={
            Platform.OS === 'ios'
              ? 'interactive'
              : 'on-drag'
          }
        >
          <View style={styles.header}>
            {eyebrow ? (
              <Text style={styles.eyebrow}>
                {eyebrow}
              </Text>
            ) : null}

            <Text
              accessibilityRole="header"
              style={styles.title}
            >
              {title}
            </Text>

            {subtitle ? (
              <Text style={styles.subtitle}>
                {subtitle}
              </Text>
            ) : null}
          </View>

          <View style={styles.body}>
            <ClientProfileNotice />
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },

  root: {
    flex: 1,
    backgroundColor: colors.background,
  },

  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl + spacing.lg,
  },

  header: {
    marginBottom: spacing.xl,
  },

  eyebrow: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: spacing.xs,
  },

  title: {
    color: colors.primary,
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: -0.7,
  },

  subtitle: {
    color: colors.textSecondary,
    fontSize: 15,
    lineHeight: 22,
    marginTop: spacing.sm,
  },

  body: {
    gap: spacing.md,
  },
});
