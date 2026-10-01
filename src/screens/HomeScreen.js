import React from 'react';
import {
    SafeAreaView,
    StyleSheet,
    View,
} from 'react-native';

import {
    Text,
    useTheme,
} from 'react-native-paper';

export default function HomeScreen() {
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
            <View style={styles.content}>
                <Text
                    variant="headlineLarge"
                    style={{
                        color: theme.colors.text,
                        fontWeight: 'bold',
                    }}
                >
                    Crownly
                </Text>

                <Text
                    style={{
                        color: theme.colors.textSecondary,
                        marginTop: 8,
                    }}
                >
                    Seu reino de leitura.
                </Text>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },

    content: {
        flex: 1,
        padding: 24,
    },
});