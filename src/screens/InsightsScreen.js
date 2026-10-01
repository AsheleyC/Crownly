import React from 'react';
import {
    SafeAreaView,
    StyleSheet,
} from 'react-native';

import {
    Text,
    useTheme,
} from 'react-native-paper';

export default function InsightsScreen() {
    const theme = useTheme();

    return (
        <SafeAreaView
            style={[
                styles.container,
                {
                    backgroundColor: theme.colors.background,
                },
            ]}
        >
            <Text
                variant="headlineMedium"
                style={{
                    color: theme.colors.text,
                }}
            >
                Insights
            </Text>

            <Text
                style={{
                    color: theme.colors.textSecondary,
                    marginTop: 10,
                }}
            >
                Suas estatísticas de leitura aparecerão aqui.
            </Text>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: 24,
    },
});