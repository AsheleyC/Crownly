import React from 'react';

import {
    SafeAreaView,
    StyleSheet,
    View,
} from 'react-native';

import {
    Avatar,
    Card,
    Switch,
    Text,
    useTheme,
} from 'react-native-paper';

import {
    useAppTheme,
} from '../contexts/ThemeContext';

export default function PerfilScreen() {
    const theme = useTheme();

    const {
        isDark,
        toggleTheme,
    } = useAppTheme();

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
                style={[
                    styles.title,
                    {
                        color: theme.colors.text,
                    },
                ]}
            >
                Perfil
            </Text>

            <Card
                style={[
                    styles.profileCard,
                    {
                        backgroundColor: theme.colors.surface,
                    },
                ]}
            >
                <Card.Content style={styles.cardContent}>
                    <Avatar.Text
                        size={95}
                        label="A"
                        style={{
                            backgroundColor: theme.colors.primary,
                        }}
                    />

                    <Text
                        variant="headlineSmall"
                        style={[
                            styles.name,
                            {
                                color: theme.colors.text,
                            },
                        ]}
                    >
                        Asheley
                    </Text>

                    <Text
                        style={{
                            color: theme.colors.textSecondary,
                        }}
                    >
                        @asheley
                    </Text>

                    <View style={styles.stats}>
                        <View style={styles.stat}>
                            <Text
                                variant="titleLarge"
                                style={{
                                    color: theme.colors.text,
                                }}
                            >
                                0
                            </Text>

                            <Text
                                style={{
                                    color: theme.colors.textSecondary,
                                }}
                            >
                                Livros
                            </Text>
                        </View>

                        <View style={styles.stat}>
                            <Text
                                variant="titleLarge"
                                style={{
                                    color: theme.colors.text,
                                }}
                            >
                                0h
                            </Text>

                            <Text
                                style={{
                                    color: theme.colors.textSecondary,
                                }}
                            >
                                Leitura
                            </Text>
                        </View>

                        <View style={styles.stat}>
                            <Text
                                variant="titleLarge"
                                style={{
                                    color: theme.colors.text,
                                }}
                            >
                                0
                            </Text>

                            <Text
                                style={{
                                    color: theme.colors.textSecondary,
                                }}
                            >
                                Sessões
                            </Text>
                        </View>
                    </View>
                </Card.Content>
            </Card>

            <View
                style={[
                    styles.setting,
                    {
                        borderBottomColor: theme.colors.outline,
                    },
                ]}
            >
                <View>
                    <Text
                        variant="titleMedium"
                        style={{
                            color: theme.colors.text,
                        }}
                    >
                        Tema escuro
                    </Text>

                    <Text
                        style={{
                            color: theme.colors.textSecondary,
                        }}
                    >
                        Alterar aparência do Crownly
                    </Text>
                </View>

                <Switch
                    value={isDark}
                    onValueChange={toggleTheme}
                />
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: 24,
    },

    title: {
        marginBottom: 25,
        fontWeight: 'bold',
    },

    profileCard: {
        borderRadius: 28,
    },

    cardContent: {
        alignItems: 'center',
        paddingVertical: 25,
    },

    name: {
        marginTop: 15,
        fontWeight: 'bold',
    },

    stats: {
        width: '100%',
        flexDirection: 'row',
        justifyContent: 'space-around',
        marginTop: 30,
    },

    stat: {
        alignItems: 'center',
    },

    setting: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',

        marginTop: 30,
        paddingVertical: 18,

        borderBottomWidth: 1,
    },
});