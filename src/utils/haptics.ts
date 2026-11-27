import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

class HapticFeedbackManager {
  public enabled = true;

  public setEnabled(val: boolean) {
    this.enabled = val;
  }

  public playSelect() {
    if (!this.enabled || Platform.OS === 'web') return;
    Haptics.selectionAsync().catch(() => {});
  }

  public playSlide() {
    if (!this.enabled || Platform.OS === 'web') return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }

  public playCorrect() {
    if (!this.enabled || Platform.OS === 'web') return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }

  public playWrong() {
    if (!this.enabled || Platform.OS === 'web') return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  }

  public playFinish() {
    if (!this.enabled || Platform.OS === 'web') return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }
}

export const haptics = new HapticFeedbackManager();
