import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, Button, Card, Switch, Text, TouchableRipple, useTheme } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';

import { useAppTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';

export default function PerfilScreen({ navigation }) {
    const theme = useTheme();
    const { isDark, toggleTheme } = useAppTheme();
    const { usuario, token, logout } = useAuth();

    const [estatisticas, setEstatisticas] = useState({
        livrosFinalizados: 0,
        totalSessoes: 0,
        tempoTotalSegundos: 0,
        paginasLidas: 0,
        ofensivaAtual: 0
    });

    useEffect(() => {
        if (token) carregarEstatisticas();
    }, [token]);

    async function carregarEstatisticas() {
        try {
            const dados = await api('/perfil/estatisticas', {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            setEstatisticas(dados);
        } catch (error) {
            console.log('Erro ao carregar estatísticas:', error.message);
        }
    }

    function formatarTempo(segundos) {
        const horas = Math.floor(segundos / 3600);
        const minutos = Math.floor((segundos % 3600) / 60);

        if (horas === 0) return `${minutos}min`;
        if (minutos === 0) return `${horas}h`;

        return `${horas}h ${minutos}min`;
    }

    const inicial = usuario?.nome?.charAt(0).toUpperCase() || '?';

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                <Text variant="headlineMedium" style={[styles.title, { color: theme.colors.text }]}>
                    Perfil
                </Text>

                <Card style={[styles.profileCard, { backgroundColor: theme.colors.surface }]}>
                    <Card.Content style={styles.cardContent}>
                        {usuario?.foto_url ? (
                            <Avatar.Image size={95} source={{ uri: usuario.foto_url }} />
                        ) : (
                            <Avatar.Text
                                size={95}
                                label={inicial}
                                labelStyle={styles.avatarLabel}
                                style={{ backgroundColor: theme.colors.primary }}
                            />
                        )}

                        <Text variant="headlineSmall" style={[styles.name, { color: theme.colors.text }]}>
                            {usuario?.nome || 'Usuário'}
                        </Text>

                        <Text style={{ color: theme.colors.textSecondary }}>
                            @{usuario?.username || 'usuario'}
                        </Text>

                        <View style={styles.mainStats}>
                            <View style={styles.stat}>
                                <Text variant="titleLarge" style={[styles.statNumber, { color: theme.colors.text }]}>
                                    {estatisticas.livrosFinalizados}
                                </Text>
                                <Text style={{ color: theme.colors.textSecondary }}>
                                    Livros
                                </Text>
                            </View>

                            <View style={[styles.statDivider, { backgroundColor: theme.colors.outline }]} />

                            <View style={styles.stat}>
                                <Text variant="titleLarge" style={[styles.statNumber, { color: theme.colors.text }]}>
                                    {formatarTempo(estatisticas.tempoTotalSegundos)}
                                </Text>
                                <Text style={{ color: theme.colors.textSecondary }}>
                                    Leitura
                                </Text>
                            </View>

                            <View style={[styles.statDivider, { backgroundColor: theme.colors.outline }]} />

                            <View style={styles.stat}>
                                <Text variant="titleLarge" style={[styles.statNumber, { color: theme.colors.text }]}>
                                    {estatisticas.totalSessoes}
                                </Text>
                                <Text style={{ color: theme.colors.textSecondary }}>
                                    Sessões
                                </Text>
                            </View>
                        </View>
                    </Card.Content>
                </Card>

                <View style={styles.section}>
                    <Text variant="titleMedium" style={[styles.sectionTitle, { color: theme.colors.text }]}>
                        AÇÕES
                    </Text>

                    <TouchableRipple
                        onPress={() => navigation.navigate('AdicionarLivro')}
                        borderless
                        style={styles.actionRow}
                    >
                        <View style={styles.actionContent}>
                            <View style={styles.actionLeft}>
                                <View style={[styles.actionIcon, { backgroundColor: theme.colors.surfaceVariant }]}>
                                    <Ionicons name="add" size={24} color={theme.colors.primary} />
                                </View>

                                <View>
                                    <Text variant="titleMedium" style={{ color: theme.colors.text }}>
                                        Adicionar livro
                                    </Text>
                                    <Text style={{ color: theme.colors.textSecondary }}>
                                        Adicione por ISBN ou manualmente
                                    </Text>
                                </View>
                            </View>

                            <Ionicons name="chevron-forward" size={21} color={theme.colors.textSecondary} />
                        </View>
                    </TouchableRipple>
                </View>

                <View style={styles.section}>
                    <Text variant="titleMedium" style={[styles.sectionTitle, { color: theme.colors.text }]}>
                        ESTATÍSTICAS
                    </Text>

                    <View style={[styles.statisticsRow, { borderBottomColor: theme.colors.outline }]}>
                        <View style={styles.statisticsLeft}>
                            <Ionicons name="flame-outline" size={22} color={theme.colors.textSecondary} />
                            <Text style={[styles.statisticsLabel, { color: theme.colors.text }]}>
                                Ofensiva atual
                            </Text>
                        </View>

                        <Text style={[styles.statisticsValue, { color: theme.colors.text }]}>
                            {estatisticas.ofensivaAtual} dias
                        </Text>
                    </View>

                    <View style={[styles.statisticsRow, { borderBottomColor: theme.colors.outline }]}>
                        <View style={styles.statisticsLeft}>
                            <Ionicons name="time-outline" size={22} color={theme.colors.textSecondary} />
                            <Text style={[styles.statisticsLabel, { color: theme.colors.text }]}>
                                Tempo de leitura
                            </Text>
                        </View>

                        <Text style={[styles.statisticsValue, { color: theme.colors.text }]}>
                            {formatarTempo(estatisticas.tempoTotalSegundos)}
                        </Text>
                    </View>

                    <View style={[styles.statisticsRow, { borderBottomColor: theme.colors.outline }]}>
                        <View style={styles.statisticsLeft}>
                            <Ionicons name="book-outline" size={22} color={theme.colors.textSecondary} />
                            <Text style={[styles.statisticsLabel, { color: theme.colors.text }]}>
                                Livros finalizados
                            </Text>
                        </View>

                        <Text style={[styles.statisticsValue, { color: theme.colors.text }]}>
                            {estatisticas.livrosFinalizados}
                        </Text>
                    </View>

                    <View style={[styles.statisticsRow, { borderBottomColor: theme.colors.outline }]}>
                        <View style={styles.statisticsLeft}>
                            <Ionicons name="reader-outline" size={22} color={theme.colors.textSecondary} />
                            <Text style={[styles.statisticsLabel, { color: theme.colors.text }]}>
                                Páginas lidas
                            </Text>
                        </View>

                        <Text style={[styles.statisticsValue, { color: theme.colors.text }]}>
                            {estatisticas.paginasLidas}
                        </Text>
                    </View>

                    <View style={[styles.statisticsRow, { borderBottomColor: theme.colors.outline }]}>
                        <View style={styles.statisticsLeft}>
                            <Ionicons name="library-outline" size={22} color={theme.colors.textSecondary} />
                            <Text style={[styles.statisticsLabel, { color: theme.colors.text }]}>
                                Sessões
                            </Text>
                        </View>

                        <Text style={[styles.statisticsValue, { color: theme.colors.text }]}>
                            {estatisticas.totalSessoes}
                        </Text>
                    </View>
                </View>

                <View style={styles.section}>
                    <Text variant="titleMedium" style={[styles.sectionTitle, { color: theme.colors.text }]}>
                        CONFIGURAÇÕES
                    </Text>

                    <View style={[styles.settingRow, { borderBottomColor: theme.colors.outline }]}>
                        <View style={styles.settingLeft}>
                            <Ionicons name={isDark ? 'moon' : 'moon-outline'} size={22} color={theme.colors.textSecondary} />

                            <View style={styles.settingText}>
                                <Text variant="titleMedium" style={{ color: theme.colors.text }}>
                                    Tema escuro
                                </Text>
                                <Text style={{ color: theme.colors.textSecondary }}>
                                    Alterar aparência do Crownly
                                </Text>
                            </View>
                        </View>

                        <Switch value={isDark} onValueChange={toggleTheme} />
                    </View>
                </View>

                <Button
                    mode="outlined"
                    onPress={logout}
                    icon={() => <Ionicons name="log-out-outline" size={21} color={theme.colors.error} />}
                    textColor={theme.colors.error}
                    style={styles.logoutButton}
                >
                    Sair da conta
                </Button>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1
    },

    scrollContent: {
        padding: 24,
        paddingBottom: 120
    },

    title: {
        marginBottom: 25,
        fontWeight: 'bold'
    },

    profileCard: {
        borderRadius: 28
    },

    cardContent: {
        alignItems: 'center',
        paddingVertical: 25
    },

    avatarLabel: {
        fontSize: 36
    },

    name: {
        marginTop: 15,
        fontWeight: 'bold'
    },

    mainStats: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-around',
        marginTop: 30
    },

    stat: {
        flex: 1,
        alignItems: 'center'
    },

    statNumber: {
        fontWeight: 'bold'
    },

    statDivider: {
        width: 1,
        height: 45,
        opacity: 0.5
    },

    section: {
        marginTop: 35
    },

    sectionTitle: {
        textAlign: 'center',
        fontWeight: 'bold',
        marginBottom: 12
    },

    actionRow: {
        borderRadius: 16
    },

    actionContent: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 12
    },

    actionLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14
    },

    actionIcon: {
        width: 46,
        height: 46,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center'
    },

    statisticsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 17,
        borderBottomWidth: 1
    },

    statisticsLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12
    },

    statisticsLabel: {
        fontSize: 16
    },

    statisticsValue: {
        fontSize: 16,
        fontWeight: 'bold'
    },

    settingRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 17,
        borderBottomWidth: 1
    },

    settingLeft: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12
    },

    settingText: {
        flex: 1
    },

    logoutButton: {
        marginTop: 35,
        borderRadius: 15
    }
});