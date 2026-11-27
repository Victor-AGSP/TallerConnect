import { Text, View } from 'react-native';
import { Button } from '@/components/common';
import { useAuthStore } from '@/stores/authStore';

export function ClientProfileNotice() {
  const status = useAuthStore((state) => state.profileStatus);
  const error = useAuthStore((state) => state.profileError);
  const retry = useAuthStore((state) => state.ensureClientProfile);
  if (status === 'preparing') return <Text accessibilityLiveRegion="polite">Preparando tu perfil del taller…</Text>;
  if (status !== 'error') return null;
  return <View accessibilityRole="alert"><Text>{error}</Text><Button title="Reintentar preparación del perfil" onPress={() => { void retry().catch(() => undefined); }} /></View>;
}
