import { Platform } from 'react-native';
import { registerRootComponent } from 'expo';
import App from './App';

if (Platform.OS === 'web' && typeof document !== 'undefined') {
  document.documentElement.style.height = '100%';
  document.documentElement.style.width = '100%';
  document.body.style.height = '100%';
  document.body.style.width = '100%';
  document.body.style.margin = '0';
  document.body.style.overflow = 'hidden';
  const rootEl = document.getElementById('root');
  if (rootEl) {
    rootEl.style.height = '100%';
    rootEl.style.width = '100%';
    rootEl.style.display = 'flex';
  }
}

registerRootComponent(App);
