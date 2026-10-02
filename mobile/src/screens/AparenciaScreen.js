import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, useTheme } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';

import { useAppTheme } from '../contexts/ThemeContext';

export default function AparenciaScreen({ navigation }) {
    const theme = useTheme();
    const { isDark, toggleTheme } = useAppTheme();

    function escolherTema(escuro) {
        if (escuro !== isDark) {
            toggleTheme();
        }
    }

    function OpcaoTema({ escuro, titulo, descricao, icon }) {
        const selecionado = isDark === escuro;

        return (
            <Pressable
                onPress={() => escolherTema(escuro)}
                style={({ pressed }) => [
                    styles.themeOption,
                    {
                        backgroundColor: theme.colors.surface,
                        borderColor: selecionado ? theme.colors.primary : theme.colors.outline,
                        opacity: pressed ? 0.75 : 1
                    }
                ]}
            >
                <View
                    style={[
                        styles.themePreview,
                        {
                            backgroundColor: escuro ? '#17141B' : '#FBF8FF',
                            borderColor: escuro ? '#4D4454' : '#D9CFDF'
                        }
                    ]}
                >
                    <View
                        style={[
                            styles.previewHeader,
                            {
                                backgroundColor: escuro ? '#29232F' : '#F1EAF6'
                            }
                        ]}
                    />

                    <View style={styles.previewContent}>
                        <View
                            style={[
                                styles.previewBook,
                                {
                                    backgroundColor: escuro ? '#C5A7E8' : '#A98BCC'
                                }
                            ]}
                        />

                        <View style={styles.previewLines}>
                            <View
                                style={[
                                    styles.previewLine,
                                    {
                                        backgroundColor: escuro ? '#F4EFF8' : '#29252D'
                                    }
                                ]}
                            />

                            <View
                                style={[
                                    styles.previewLineSmall,
                                    {
                                        backgroundColor: escuro ? '#BEB5C5' : '#756E7B'
                                    }
                                ]}
                            />
                        </View>
                    </View>
                </View>

                <View style={styles.themeInfo}>
                    <View style={styles.themeTitleRow}>
                        <Ionicons name={icon} size={21} color={theme.colors.primary} />

                        <Text style={[styles.themeTitle, { color: theme.colors.text }]}>
                            {titulo}
                        </Text>
                    </View>

                    <Text style={[styles.themeDescription, { color: theme.colors.textSecondary }]}>
                        {descricao}
                    </Text>
                </View>

                <View
                    style={[
                        styles.radio,
                        {
                            borderColor: selecionado ? theme.colors.primary : theme.colors.outline,
                            backgroundColor: selecionado ? theme.colors.primary : 'transparent'
                        }
                    ]}
                >
                    {selecionado && <View style={[styles.radioCenter, { backgroundColor: theme.colors.onPrimary }]} />}
                </View>
            </Pressable>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
            <View style={styles.content}>
                <View style={styles.header}>
                    <Pressable
                        onPress={() => navigation.goBack()}
                        style={({ pressed }) => [
                            styles.backButton,
                            {
                                backgroundColor: theme.colors.surface,
                                opacity: pressed ? 0.7 : 1
                            }
                        ]}
                    >
                        <Ionicons name="chevron-back" size={28} color={theme.colors.text} />
                    </Pressable>

                    <Text variant="headlineSmall" style={[styles.title, { color: theme.colors.text }]}>
                        Aparência
                    </Text>

                    <View style={styles.headerSpace} />
                </View>

                <Text style={[styles.description, { color: theme.colors.textSecondary }]}>
                    Escolha como o Crownly será exibido no seu dispositivo.
                </Text>

                <OpcaoTema
                    escuro={false}
                    titulo="Tema claro"
                    descricao="Visual claro com tons suaves do Crownly"
                    icon="sunny-outline"
                />

                <OpcaoTema
                    escuro
                    titulo="Tema escuro"
                    descricao="Visual escuro para leitura confortável"
                    icon="moon-outline"
                />
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1
    },

    content: {
        paddingHorizontal: 22,
        paddingTop: 15
    },

    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between'
    },

    backButton: {
        width: 48,
        height: 48,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center'
    },

    title: {
        fontWeight: '700'
    },

    headerSpace: {
        width: 48
    },

    description: {
        fontSize: 14,
        lineHeight: 21,
        marginTop: 28,
        marginBottom: 8
    },

    themeOption: {
        minHeight: 138,
        borderWidth: 1.5,
        borderRadius: 24,
        padding: 14,
        marginTop: 14,
        flexDirection: 'row',
        alignItems: 'center'
    },

    themePreview: {
        width: 90,
        height: 105,
        borderWidth: 1,
        borderRadius: 16,
        overflow: 'hidden'
    },

    previewHeader: {
        height: 22
    },

    previewContent: {
        flex: 1,
        padding: 10,
        flexDirection: 'row',
        alignItems: 'center'
    },

    previewBook: {
        width: 23,
        height: 38,
        borderRadius: 3
    },

    previewLines: {
        flex: 1,
        marginLeft: 8
    },

    previewLine: {
        width: '90%',
        height: 5,
        borderRadius: 5
    },

    previewLineSmall: {
        width: '65%',
        height: 4,
        borderRadius: 5,
        marginTop: 7
    },

    themeInfo: {
        flex: 1,
        paddingHorizontal: 13
    },

    themeTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7
    },

    themeTitle: {
        fontSize: 16,
        fontWeight: '700'
    },

    themeDescription: {
        fontSize: 12,
        lineHeight: 17,
        marginTop: 6
    },

    radio: {
        width: 23,
        height: 23,
        borderRadius: 12,
        borderWidth: 2,
        alignItems: 'center',
        justifyContent: 'center'
    },

    radioCenter: {
        width: 8,
        height: 8,
        borderRadius: 4
    }
});