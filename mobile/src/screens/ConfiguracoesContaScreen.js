import React from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, Text, useTheme } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';

import { useAuth } from '../contexts/AuthContext';

export default function ConfiguracoesContaScreen({ navigation }) {
    const theme = useTheme();
    const { usuario, logout } = useAuth();

    function iniciais() {
        if (!usuario?.nome) return 'C';

        return usuario.nome
            .split(' ')
            .filter(Boolean)
            .slice(0, 2)
            .map(nome => nome[0])
            .join('')
            .toUpperCase();
    }

    function confirmarLogout() {
        Alert.alert(
            'Sair da conta',
            'Deseja realmente sair da sua conta?',
            [
                {
                    text: 'Cancelar',
                    style: 'cancel'
                },
                {
                    text: 'Sair',
                    style: 'destructive',
                    onPress: logout
                }
            ]
        );
    }

    function Linha({ icon, label, valor }) {
        return (
            <View style={[styles.dataRow, { borderBottomColor: theme.colors.outline }]}>
                <View style={[styles.dataIcon, { backgroundColor: theme.colors.surfaceVariant }]}>
                    <Ionicons name={icon} size={20} color={theme.colors.primary} />
                </View>

                <View style={styles.dataText}>
                    <Text style={[styles.dataLabel, { color: theme.colors.textSecondary }]}>
                        {label}
                    </Text>

                    <Text style={[styles.dataValue, { color: theme.colors.text }]}>
                        {valor || 'Não informado'}
                    </Text>
                </View>
            </View>
        );
    }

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
                        Conta
                    </Text>

                    <View style={styles.headerSpace} />
                </View>

                <View style={styles.profile}>
                    {usuario?.foto_url ? (
                        <Avatar.Image size={88} source={{ uri: usuario.foto_url }} />
                    ) : (
                        <Avatar.Text
                            size={88}
                            label={iniciais()}
                            style={{ backgroundColor: theme.colors.surfaceVariant }}
                            color={theme.colors.primary}
                        />
                    )}

                    <Text variant="titleLarge" style={[styles.profileName, { color: theme.colors.text }]}>
                        {usuario?.nome}
                    </Text>

                    <Text style={{ color: theme.colors.textSecondary }}>
                        @{usuario?.username}
                    </Text>
                </View>

                <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]}>
                    DADOS DA CONTA
                </Text>

                <View style={[styles.dataCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outline }]}>
                    <Linha icon="person-outline" label="Nome" valor={usuario?.nome} />
                    <Linha icon="at-outline" label="Usuário" valor={`@${usuario?.username || ''}`} />
                    <Linha icon="mail-outline" label="E-mail" valor={usuario?.email} />
                </View>

                <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]}>
                    SESSÃO
                </Text>

                <Pressable
                    onPress={confirmarLogout}
                    style={({ pressed }) => [
                        styles.logoutButton,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.outline,
                            opacity: pressed ? 0.7 : 1
                        }
                    ]}
                >
                    <View style={[styles.logoutIcon, { backgroundColor: `${theme.colors.error}12` }]}>
                        <Ionicons name="log-out-outline" size={22} color={theme.colors.error} />
                    </View>

                    <Text style={[styles.logoutText, { color: theme.colors.error }]}>
                        Sair da conta
                    </Text>

                    <Ionicons name="chevron-forward" size={21} color={theme.colors.textSecondary} />
                </Pressable>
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

    profile: {
        alignItems: 'center',
        marginTop: 32,
        marginBottom: 35
    },

    profileName: {
        fontWeight: '700',
        marginTop: 14
    },

    sectionLabel: {
        fontSize: 12,
        fontWeight: '700',
        marginLeft: 5,
        marginTop: 18,
        marginBottom: 10
    },

    dataCard: {
        borderWidth: 1,
        borderRadius: 22,
        overflow: 'hidden'
    },

    dataRow: {
        minHeight: 74,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 15,
        borderBottomWidth: StyleSheet.hairlineWidth
    },

    dataIcon: {
        width: 42,
        height: 42,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center'
    },

    dataText: {
        marginLeft: 13
    },

    dataLabel: {
        fontSize: 12
    },

    dataValue: {
        fontSize: 15,
        fontWeight: '600',
        marginTop: 2
    },

    logoutButton: {
        minHeight: 70,
        borderWidth: 1,
        borderRadius: 22,
        paddingHorizontal: 14,
        flexDirection: 'row',
        alignItems: 'center'
    },

    logoutIcon: {
        width: 44,
        height: 44,
        borderRadius: 15,
        alignItems: 'center',
        justifyContent: 'center'
    },

    logoutText: {
        flex: 1,
        fontSize: 15,
        fontWeight: '700',
        marginLeft: 13
    }
});