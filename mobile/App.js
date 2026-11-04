import React, { useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
    ThemeProvider,
    useAppTheme
} from './src/contexts/ThemeContext';
import { AuthProvider } from './src/contexts/AuthContext';
import AppNavigator from './src/navigation/AppNavigator';
import CrownlySplash from './src/components/CrownlySplash';

function CrownlyApp() {
    const { theme } = useAppTheme();

    const [splashFinalizada, setSplashFinalizada] = useState(false);

    const navigationTheme = {
        dark: theme.dark,
        colors: {
            primary: theme.colors.primary,
            background: theme.colors.background,
            card: theme.colors.surface,
            text: theme.colors.text,
            border: theme.colors.outline,
            notification: theme.colors.secondary
        },
        fonts: {
            regular: {
                fontFamily: 'System',
                fontWeight: '400'
            },
            medium: {
                fontFamily: 'System',
                fontWeight: '500'
            },
            bold: {
                fontFamily: 'System',
                fontWeight: '700'
            },
            heavy: {
                fontFamily: 'System',
                fontWeight: '900'
            }
        }
    };

    return (
        <PaperProvider theme={theme}>
            <AuthProvider>
                {!splashFinalizada ? (
                    <CrownlySplash
                        onFinish={() => {
                            setSplashFinalizada(true);
                        }}
                    />
                ) : (
                    <NavigationContainer theme={navigationTheme}>
                        <AppNavigator />
                    </NavigationContainer>
                )}
            </AuthProvider>
        </PaperProvider>
    );
}

export default function App() {
    return (
        <SafeAreaProvider>
            <ThemeProvider>
                <CrownlyApp />
            </ThemeProvider>
        </SafeAreaProvider>
    );
}