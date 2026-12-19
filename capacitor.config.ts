import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.widut.app',
  appName: 'Widut',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    backgroundColor: '#F5F0FF'
  },
  plugins: {
    StatusBar: {
      backgroundColor: '#4C1D95',
      style: 'DARK'
    }
  }
};

export default config;
