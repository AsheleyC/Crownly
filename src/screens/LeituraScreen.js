import React from 'react';
import {
    SafeAreaView,
    StyleSheet,
    View,
} from 'react-native';

import {
    Text,
    Button,
    useTheme,
} from 'react-native-paper';

export default function LeituraScreen() {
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
                    variant="headlineMedium"
                    style={{
                        color: theme.colors.text,
                    }}
                >
                    Hora de ler 👑
                </Text>

                <Text
                    style={[
                        styles.timer,
                        {
                            color: theme.colors.text,
                        },
                    ]}
                >
                    00:00:00
                </Text>

                <Button
                    mode="contained"
                    style={styles.button}
                >
                    Iniciar leitura
                </Button>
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
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
    },

    timer: {
        fontSize: 52,
        marginVertical: 40,
        fontWeight: '300',
    },

    button: {
        width: '75%',
    },
});