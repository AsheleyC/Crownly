import React from 'react';

import {
  NavigationContainer,
} from '@react-navigation/native';

import {
  PaperProvider,
} from 'react-native-paper';

import {
  ThemeProvider,
  useAppTheme,
} from './src/contexts/ThemeContext';

import TabNavigator from './src/navigation/TabNavigator';

function CrownlyApp() {
  const {
    theme,
  } = useAppTheme();

  const navigationTheme = {
    dark: theme.dark,

    colors: {
      primary: theme.colors.primary,
      background: theme.colors.background,
      card: theme.colors.surface,
      text: theme.colors.text,
      border: theme.colors.outline,
      notification: theme.colors.secondary,
    },

    fonts: {
      regular: {
        fontFamily: 'System',
        fontWeight: '400',
      },

      medium: {
        fontFamily: 'System',
        fontWeight: '500',
      },

      bold: {
        fontFamily: 'System',
        fontWeight: '700',
      },

      heavy: {
        fontFamily: 'System',
        fontWeight: '900',
      },
    },
  };

  return (
    <PaperProvider theme={theme}>
      <NavigationContainer theme={navigationTheme}>
        <TabNavigator />
      </NavigationContainer>
    </PaperProvider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <CrownlyApp />
    </ThemeProvider>
  );
}