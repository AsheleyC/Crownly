import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, Button, Dialog, Portal, Text, useTheme } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../contexts/AuthContext';

export default function ConfiguracoesContaScreen({ navigation }) {
    const theme = useTheme();
    const { usuario, logout } = useAuth();

    const [dialogLogout, setDialogLogout] = useState(false);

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

    async function sair() {
        setDialogLogout(false);
        await logout();
    }

    function Linha({ icon, label, valor, ultima = false }) {
        return (
            <View
                style={[
                    styles.dataRow,
                    !ultima && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: theme.colors.outline
                    }
                ]}
            >
                <View style={[styles.dataIcon, { backgroundColor: theme.colors.surfaceVariant }]}>
                    <Ionicons name={icon} size={20} color={theme.colors.primary} />
                </View>

                <View style={styles.dataText}>
                    <Text style={[styles.dataLabel, { color: theme.colors.textSecondary }]}>
                        {label}
                    </Text>

                    <Text numberOfLines={1} style={[styles.dataValue, { color: theme.colors.text }]}>
                        {valor || 'Não informado'}
                    </Text>
                </View>
            </View>
        );
    }

    return (
        <SafeAreaView
            style={[
                styles.container,
                {
                    backgroundColor: theme.colors.background
                }
            ]}
        >
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.content}
            >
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
                        {usuario?.nome || 'Usuário'}
                    </Text>

                    {!!usuario?.username && (
                        <Text style={[styles.profileUsername, { color: theme.colors.textSecondary }]}>
                            @{usuario.username}
                        </Text>
                    )}
                </View>

                <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]}>
                    DADOS DA CONTA
                </Text>

                <View
                    style={[
                        styles.dataCard,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.outline
                        }
                    ]}
                >
                    <Linha icon="person-outline" label="Nome" valor={usuario?.nome} />
                    <Linha icon="at-outline" label="Usuário" valor={usuario?.username ? `@${usuario.username}` : null} />
                    <Linha icon="mail-outline" label="E-mail" valor={usuario?.email} ultima />
                </View>

                <Text style={[styles.sectionLabel, styles.sessionLabel, { color: theme.colors.textSecondary }]}>
                    SESSÃO
                </Text>

                <Pressable
                    onPress={() => setDialogLogout(true)}
                    style={({ pressed }) => [
                        styles.logoutButton,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.outline,
                            opacity: pressed ? 0.72 : 1
                        }
                    ]}
                >
                    <View
                        style={[
                            styles.logoutIcon,
                            {
                                backgroundColor: `${theme.colors.error}10`,
                                borderColor: `${theme.colors.error}24`
                            }
                        ]}
                    >
                        <Ionicons name="log-out-outline" size={20} color={theme.colors.error} />
                    </View>

                    <View style={styles.logoutTextArea}>
                        <Text style={[styles.logoutTitle, { color: theme.colors.error }]}>
                            Sair da conta
                        </Text>

                        <Text style={[styles.logoutDescription, { color: theme.colors.textSecondary }]}>
                            Encerrar a sessão neste dispositivo
                        </Text>
                    </View>

                    <Ionicons name="chevron-forward" size={20} color={theme.colors.textSecondary} />
                </Pressable>
            </ScrollView>

            <Portal>
                <Dialog
                    visible={dialogLogout}
                    onDismiss={() => setDialogLogout(false)}
                    style={{
                        backgroundColor: theme.colors.surface
                    }}
                >
                    <Dialog.Title
                        style={{
                            color: theme.colors.text
                        }}
                    >
                        Sair da conta
                    </Dialog.Title>

                    <Dialog.Content>
                        <Text
                            variant="bodyMedium"
                            style={{
                                color: theme.colors.textSecondary
                            }}
                        >
                            Deseja realmente sair da sua conta?
                        </Text>
                    </Dialog.Content>

                    <Dialog.Actions>
                        <Button
                            onPress={() => setDialogLogout(false)}
                            textColor={theme.colors.textSecondary}
                        >
                            Cancelar
                        </Button>

                        <Button
                            onPress={sair}
                            textColor={theme.colors.error}
                        >
                            Sair
                        </Button>
                    </Dialog.Actions>
                </Dialog>
            </Portal>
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

    profileUsername: {
        marginTop: 3,
        fontSize: 13
    },

    sectionLabel: {
        fontSize: 12,
        fontWeight: '700',
        marginLeft: 5,
        marginTop: 18,
        marginBottom: 10
    },

    sessionLabel: {
        marginTop: 26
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
        paddingHorizontal: 15
    },

    dataIcon: {
        width: 42,
        height: 42,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center'
    },

    dataText: {
        flex: 1,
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
        minHeight: 76,
        borderWidth: 1,
        borderRadius: 22,
        paddingHorizontal: 14,
        paddingVertical: 12,
        flexDirection: 'row',
        alignItems: 'center'
    },

    logoutIcon: {
        width: 42,
        height: 42,
        borderWidth: 1,
        borderRadius: 21,
        alignItems: 'center',
        justifyContent: 'center'
    },

    logoutTextArea: {
        flex: 1,
        marginLeft: 13
    },

    logoutTitle: {
        fontSize: 15,
        fontWeight: '700'
    },

    logoutDescription: {
        fontSize: 11,
        marginTop: 3
    }
});