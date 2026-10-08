import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, useTheme } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';

function ItemConfiguracao({ icon, titulo, descricao, onPress, theme }) {
    return (
        <Pressable
            onPress={onPress}
            style={({ pressed }) => [
                styles.item,
                {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.outline,
                    opacity: pressed ? 0.7 : 1
                }
            ]}
        >
            <View style={[styles.itemIcon, { backgroundColor: theme.colors.surfaceVariant }]}>
                <Ionicons name={icon} size={23} color={theme.colors.primary} />
            </View>

            <View style={styles.itemText}>
                <Text style={[styles.itemTitle, { color: theme.colors.text }]}>
                    {titulo}
                </Text>

                <Text style={[styles.itemDescription, { color: theme.colors.textSecondary }]}>
                    {descricao}
                </Text>
            </View>

            <Ionicons name="chevron-forward" size={22} color={theme.colors.textSecondary} />
        </Pressable>
    );
}

export default function ConfiguracoesScreen({ navigation }) {
    const theme = useTheme();

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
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
                        Configurações
                    </Text>

                    <View style={styles.headerSpace} />
                </View>

                <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]}>
                    PESSOAL
                </Text>

                <ItemConfiguracao
                    icon="person-outline"
                    titulo="Conta"
                    descricao="Dados da conta, sessão e segurança"
                    onPress={() => navigation.navigate('ConfiguracoesConta')}
                    theme={theme}
                />

                <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]}>
                    SUAS LEITURAS
                </Text>

                <ItemConfiguracao
                    icon="book-outline"
                    titulo="Preferências de leitura"
                    descricao="Gêneros favoritos e recomendações"
                    onPress={() => navigation.navigate('PreferenciasLeitura')}
                    theme={theme}
                />

                <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]}>
                    APLICATIVO
                </Text>

                <ItemConfiguracao
                    icon="color-palette-outline"
                    titulo="Aparência"
                    descricao="Tema claro ou escuro"
                    onPress={() => navigation.navigate('Aparencia')}
                    theme={theme}
                />
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1
    },

    content: {
        paddingHorizontal: 22,
        paddingTop: 15,
        paddingBottom: 60
    },

    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 32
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

    sectionLabel: {
        fontSize: 12,
        fontWeight: '700',
        marginLeft: 5,
        marginTop: 18,
        marginBottom: 10
    },

    item: {
        minHeight: 78,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: 22,
        paddingHorizontal: 14,
        paddingVertical: 12,
        marginBottom: 10
    },

    itemIcon: {
        width: 48,
        height: 48,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center'
    },

    itemText: {
        flex: 1,
        paddingHorizontal: 13
    },

    itemTitle: {
        fontSize: 16,
        fontWeight: '700'
    },

    itemDescription: {
        fontSize: 13,
        marginTop: 3
    }
});