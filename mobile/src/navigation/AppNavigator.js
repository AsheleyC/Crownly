import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useTheme } from 'react-native-paper';
import { useAuth } from '../contexts/AuthContext';
import AuthNavigator from './AuthNavigator';
import MainNavigator from './MainNavigator';
import BoasVindasScreen from '../screens/BoasVindasScreen';

export default function AppNavigator() {
    const theme = useTheme();
    const { usuario, carregando } = useAuth();

    if (carregando) {
        return (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.background }}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
            </View>
        );
    }

    if (!usuario) {
        return <AuthNavigator />;
    }

    if (!usuario.onboarding_concluido) {
        return <BoasVindasScreen />;
    }

    return <MainNavigator />;
}