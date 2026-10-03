import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, useTheme } from 'react-native-paper';

export default function CrownlyMessage({ message, type = 'error', style }) {
    const theme = useTheme();

    const texto = typeof message === 'string' ? message.trim() : '';

    if (!texto) {
        return null;
    }

    const configuracoes = {
        error: {
            icon: 'alert-circle-outline',
            color: theme.colors.error,
            backgroundColor: `${theme.colors.error}10`,
            borderColor: `${theme.colors.error}35`
        },

        warning: {
            icon: 'warning-outline',
            color: theme.colors.secondary,
            backgroundColor: `${theme.colors.secondary}10`,
            borderColor: `${theme.colors.secondary}35`
        },

        success: {
            icon: 'checkmark-circle-outline',
            color: theme.colors.primary,
            backgroundColor: `${theme.colors.primary}10`,
            borderColor: `${theme.colors.primary}35`
        },

        info: {
            icon: 'information-circle-outline',
            color: theme.colors.primary,
            backgroundColor: theme.colors.surfaceVariant,
            borderColor: theme.colors.outline
        }
    };

    const config = configuracoes[type] || configuracoes.error;

    return (
        <View
            style={[
                styles.container,
                {
                    backgroundColor: config.backgroundColor,
                    borderColor: config.borderColor
                },
                style
            ]}
        >
            <Ionicons name={config.icon} size={20} color={config.color} />

            <Text
                style={[
                    styles.text,
                    {
                        color: config.color
                    }
                ]}
            >
                {texto}
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderWidth: 1,
        borderRadius: 15
    },

    text: {
        flex: 1,
        fontSize: 13,
        lineHeight: 18,
        fontWeight: '500'
    }
});