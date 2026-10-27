import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Button, Dialog, Portal, Text, useTheme } from 'react-native-paper';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';

const filtros = [
    { id: 'todas', label: 'Todas' },
    { id: 'andamento', label: 'Em andamento' },
    { id: 'concluidas', label: 'Concluídas' }
];

export default function ConquistasScreen({ navigation }) {
    const theme = useTheme();
    const { token } = useAuth();

    const [dados, setDados] = useState(null);
    const [filtro, setFiltro] = useState('todas');
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState('');
    const [novasConquistas, setNovasConquistas] = useState([]);

    const [loja, setLoja] = useState(null);
    const [mostrandoLoja, setMostrandoLoja] = useState(false);
    const [processandoItem, setProcessandoItem] = useState(null);
    const [mensagemLoja, setMensagemLoja] = useState('');

    useFocusEffect(
        useCallback(() => {
            carregar();
        }, [token])
    );

    async function carregar() {
        if (!token) return;

        try {
            setErro('');
            setCarregando(true);

            const resposta = await api('/conquistas/sincronizar', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            setDados(resposta);

            try {
                await carregarLoja();
            } catch (error) {
                console.warn(
                    'Não foi possível carregar a loja:',
                    error?.message
                );
            }

            if (resposta.novasConquistas?.length) {
                setNovasConquistas(resposta.novasConquistas);
            }
        } catch (error) {
            setErro(error?.message || 'Não foi possível carregar suas conquistas.');
        } finally {
            setCarregando(false);
        }
    }

    async function carregarLoja() {
        const resposta = await api('/conquistas/loja', {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        setLoja(resposta);
        return resposta;
    }

    async function comprarRecompensa(item) {
        if (processandoItem !== null) return;

        setProcessandoItem(item.id);

        try {
            await api('/conquistas/loja/comprar', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    itemId: item.id
                })
            });

            const atualizada = await carregarLoja();

            setDados(anterior => anterior
                ? {
                    ...anterior,
                    saldoTokens: atualizada.saldoTokens
                }
                : anterior
            );

            setMensagemLoja(`${item.nome} desbloqueada!`);
        } catch (error) {
            setErro(
                error?.mensagem ||
                error?.message ||
                'Não foi possível resgatar esta recompensa.'
            );

            try {
                await carregarLoja();
            } catch { }
        } finally {
            setProcessandoItem(null);
        }
    }

    async function equiparRecompensa(item) {
        if (processandoItem !== null) return;

        setProcessandoItem(item.id);

        try {
            await api('/conquistas/loja/equipar', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    itemId: item.id
                })
            });

            await carregarLoja();
            setMensagemLoja(`${item.nome} equipada!`);
        } catch (error) {
            setErro(
                error?.mensagem ||
                error?.message ||
                'Não foi possível equipar esta recompensa.'
            );
        } finally {
            setProcessandoItem(null);
        }
    }

    const conquistasFiltradas = useMemo(() => {
        const lista = dados?.conquistas || [];

        if (filtro === 'andamento') {
            return lista.filter(item => !item.desbloqueada);
        }

        if (filtro === 'concluidas') {
            return lista.filter(item => item.desbloqueada);
        }

        return lista;
    }, [dados, filtro]);

    function formatarData(valor) {
        if (!valor) return '';

        const data = new Date(valor);

        if (Number.isNaN(data.getTime())) return '';

        return data.toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    }

    function formatarProgresso(conquista) {
        const progresso = Math.min(Number(conquista.progresso) || 0, Number(conquista.meta) || 0);
        const meta = Number(conquista.meta) || 0;

        const unidades = {
            total_sessoes: 'sessões',
            paginas_lidas: 'páginas',
            dias_ativos: 'dias',
            melhor_ofensiva: 'dias',
            livros_concluidos: 'livros',
            max_sessao_minutos: 'min',
            tempo_total_minutos: 'min'
        };

        return `${progresso} / ${meta} ${unidades[conquista.criterio] || ''}`;
    }

    function porcentagem(conquista) {
        const meta = Number(conquista.meta) || 0;

        if (meta <= 0) return 0;

        return Math.min(((Number(conquista.progresso) || 0) / meta) * 100, 100);
    }

    function totalTokensNovos() {
        return novasConquistas.reduce((total, item) => total + Number(item.recompensaTokens || 0), 0);
    }

    function ConquistaCard({ conquista }) {
        const concluida = conquista.desbloqueada;
        const progresso = porcentagem(conquista);

        return (
            <View
                style={[
                    styles.card,
                    {
                        backgroundColor: theme.colors.surface,
                        borderColor: concluida ? theme.colors.primary : theme.colors.outline
                    }
                ]}
            >
                <View style={styles.cardTop}>
                    <View
                        style={[
                            styles.iconBox,
                            {
                                backgroundColor: concluida
                                    ? theme.colors.surfaceVariant
                                    : theme.colors.background
                            }
                        ]}
                    >
                        <Ionicons
                            name={conquista.icone}
                            size={28}
                            color={concluida ? theme.colors.primary : theme.colors.textSecondary}
                        />
                    </View>

                    <View style={styles.cardText}>
                        <View style={styles.nameRow}>
                            <Text style={[styles.cardName, { color: theme.colors.text }]}>
                                {conquista.nome}
                            </Text>

                            {concluida && (
                                <Ionicons name="checkmark-circle" size={19} color={theme.colors.primary} />
                            )}
                        </View>

                        <Text style={[styles.description, { color: theme.colors.textSecondary }]}>
                            {conquista.descricao}
                        </Text>
                    </View>
                </View>

                <View style={styles.progressHeader}>
                    <Text style={[styles.progressText, { color: theme.colors.textSecondary }]}>
                        {concluida
                            ? `Concluída em ${formatarData(conquista.desbloqueadaEm)}`
                            : formatarProgresso(conquista)}
                    </Text>

                    <View style={[styles.reward, { backgroundColor: theme.colors.surfaceVariant }]}>
                        <MaterialCommunityIcons name="crown-outline" size={15} color={theme.colors.secondary} />

                        <Text style={[styles.rewardText, { color: theme.colors.text }]}>
                            +{conquista.recompensaTokens}
                        </Text>
                    </View>
                </View>

                <View style={[styles.progressTrack, { backgroundColor: theme.colors.surfaceVariant }]}>
                    <View
                        style={[
                            styles.progressFill,
                            {
                                width: `${progresso}%`,
                                backgroundColor: concluida
                                    ? theme.colors.secondary
                                    : theme.colors.primary
                            }
                        ]}
                    />
                </View>
            </View>
        );
    }

    if (carregando && !dados) {
        return (
            <SafeAreaView style={[styles.loading, { backgroundColor: theme.colors.background }]}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
                <View style={styles.header}>
                    <Pressable
                        onPress={() => navigation.goBack()}
                        style={({ pressed }) => [
                            styles.headerButton,
                            {
                                backgroundColor: theme.colors.surface,
                                opacity: pressed ? 0.7 : 1
                            }
                        ]}
                    >
                        <Ionicons name="chevron-back" size={27} color={theme.colors.text} />
                    </Pressable>

                    <Text variant="headlineSmall" style={[styles.title, { color: theme.colors.text }]}>
                        Conquistas
                    </Text>

                    <View style={styles.headerSpace} />
                </View>

                <View
                    style={[
                        styles.hero,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.outline
                        }
                    ]}
                >
                    <View style={[styles.heroCrown, { backgroundColor: theme.colors.surfaceVariant }]}>
                        <MaterialCommunityIcons name="crown-outline" size={34} color={theme.colors.secondary} />
                    </View>

                    <View style={styles.heroText}>
                        <Text style={[styles.balanceLabel, { color: theme.colors.textSecondary }]}>
                            SEUS TOKENS
                        </Text>

                        <Text style={[styles.balance, { color: theme.colors.text }]}>
                            {loja?.saldoTokens ?? dados?.saldoTokens ?? 0}
                        </Text>

                        <Text style={[styles.heroDescription, { color: theme.colors.textSecondary }]}>
                            Conquiste tokens lendo e desbloqueie coroas exclusivas.
                        </Text>
                    </View>
                </View>

                <Pressable
                    onPress={() => setMostrandoLoja(valor => !valor)}
                    style={{
                        marginTop: 17,
                        paddingVertical: 15,
                        paddingHorizontal: 18,
                        backgroundColor: theme.colors.primary,
                        borderRadius: 18,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 10
                    }}
                >
                    <MaterialCommunityIcons
                        name="crown"
                        size={22}
                        color={theme.colors.onPrimary}
                    />
                    <Text
                        style={{
                            color: theme.colors.onPrimary,
                            fontSize: 14,
                            fontWeight: '700'
                        }}
                    >
                        {mostrandoLoja
                            ? 'Fechar loja'
                            : 'Loja de Recompensas'}
                    </Text>
                    <Ionicons
                        name={mostrandoLoja ? 'chevron-up' : 'chevron-down'}
                        size={18}
                        color={theme.colors.onPrimary}
                    />
                </Pressable>

                {mostrandoLoja && (
                    <View style={{ marginTop: 20, gap: 12 }}>
                        <Text
                            style={{
                                fontSize: 19,
                                fontWeight: '700',
                                color: theme.colors.text
                            }}
                        >
                            Coroas colecionáveis
                        </Text>

                        <Text
                            style={{
                                fontSize: 12,
                                color: theme.colors.textSecondary,
                                marginBottom: 5
                            }}
                        >
                            Troque tokens por coroas e escolha sua favorita.
                        </Text>

                        {(loja?.itens || []).map(item => {
                            const ocupado = processandoItem !== null;
                            const saldo = Number(loja?.saldoTokens) || 0;
                            const semSaldo = saldo < item.preco;

                            return (
                                <View
                                    key={item.id}
                                    style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        padding: 14,
                                        gap: 12,
                                        backgroundColor: theme.colors.surface,
                                        borderWidth: 1,
                                        borderColor: item.equipado
                                            ? theme.colors.primary
                                            : theme.colors.outline,
                                        borderRadius: 20
                                    }}
                                >
                                    <View
                                        style={{
                                            width: 54,
                                            height: 54,
                                            borderRadius: 18,
                                            backgroundColor: theme.colors.surfaceVariant,
                                            alignItems: 'center',
                                            justifyContent: 'center'
                                        }}
                                    >
                                        <Ionicons
                                            name={item.icone || 'ribbon-outline'}
                                            size={27}
                                            color={theme.colors.primary}
                                        />
                                    </View>

                                    <View
                                        style={{
                                            flex: 1,
                                            gap: 4
                                        }}
                                    >
                                        <Text
                                            style={{
                                                fontWeight: '700',
                                                fontSize: 13,
                                                color: theme.colors.text
                                            }}
                                        >
                                            {item.nome}
                                        </Text>

                                        <Text
                                            style={{
                                                fontSize: 10,
                                                lineHeight: 15,
                                                color: theme.colors.textSecondary
                                            }}
                                        >
                                            {item.descricao}
                                        </Text>

                                        <Text
                                            style={{
                                                fontSize: 11,
                                                fontWeight: '700',
                                                color: theme.colors.primary
                                            }}
                                        >
                                            {item.adquirido
                                                ? 'Desbloqueada'
                                                : `${item.preco} tokens`}
                                        </Text>
                                    </View>

                                    <Button
                                        compact
                                        mode={item.equipado
                                            ? 'outlined'
                                            : 'contained'}
                                        disabled={
                                            ocupado ||
                                            item.equipado ||
                                            (!item.adquirido && semSaldo)
                                        }
                                        loading={
                                            processandoItem === item.id
                                        }
                                        onPress={() => item.adquirido
                                            ? equiparRecompensa(item)
                                            : comprarRecompensa(item)}
                                        labelStyle={{
                                            fontSize: 10,
                                            marginHorizontal: 9
                                        }}
                                    >
                                        {item.equipado
                                            ? 'Equipada'
                                            : item.adquirido
                                                ? 'Equipar'
                                                : semSaldo
                                                    ? 'Sem saldo'
                                                    : 'Resgatar'}
                                    </Button>
                                </View>
                            );
                        })}

                        {!!loja && !loja.itens?.length && (
                            <Text style={{
                                color: theme.colors.textSecondary
                            }}>
                                Nenhuma recompensa disponível.
                            </Text>
                        )}

                        {!loja && (
                            <Button
                                mode="outlined"
                                onPress={carregarLoja}
                            >
                                Carregar recompensas
                            </Button>
                        )}

                        {!!loja?.itens?.some(item => item.equipado) && (
                            <Text
                                style={{
                                    textAlign: 'center',
                                    color: theme.colors.primary,
                                    fontWeight: '700',
                                    fontSize: 12,
                                    marginTop: 6
                                }}
                            >
                                Coroa ativa: {
                                    loja.itens.find(item => item.equipado)?.nome
                                }
                            </Text>
                        )}
                    </View>
                )}

                <View style={styles.generalProgress}>
                    <View style={styles.generalProgressHeader}>
                        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
                            Seu progresso
                        </Text>

                        <Text style={[styles.generalProgressValue, { color: theme.colors.primary }]}>
                            {dados?.desbloqueadas || 0} de {dados?.totalConquistas || 0}
                        </Text>
                    </View>

                    <View style={[styles.generalTrack, { backgroundColor: theme.colors.surfaceVariant }]}>
                        <View
                            style={[
                                styles.generalFill,
                                {
                                    width: dados?.totalConquistas > 0
                                        ? `${(dados.desbloqueadas / dados.totalConquistas) * 100}%`
                                        : '0%',
                                    backgroundColor: theme.colors.primary
                                }
                            ]}
                        />
                    </View>
                </View>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
                    {filtros.map(item => {
                        const ativo = filtro === item.id;

                        return (
                            <Pressable
                                key={item.id}
                                onPress={() => setFiltro(item.id)}
                                style={[
                                    styles.filter,
                                    {
                                        backgroundColor: ativo
                                            ? theme.colors.primary
                                            : theme.colors.surfaceVariant
                                    }
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.filterText,
                                        {
                                            color: ativo
                                                ? theme.colors.onPrimary
                                                : theme.colors.textSecondary
                                        }
                                    ]}
                                >
                                    {item.label}
                                </Text>
                            </Pressable>
                        );
                    })}
                </ScrollView>

                <View style={styles.cards}>
                    {conquistasFiltradas.map(conquista => (
                        <ConquistaCard key={conquista.id} conquista={conquista} />
                    ))}
                </View>
            </ScrollView>

            <Portal>

                <Dialog
                    visible={Boolean(mensagemLoja)}
                    onDismiss={() => setMensagemLoja('')}
                    style={{
                        backgroundColor: theme.colors.surface
                    }}
                >
                    <Dialog.Title
                        style={{ color: theme.colors.text }}
                    >
                        Recompensa Crownly
                    </Dialog.Title>

                    <Dialog.Content>
                        <View style={{
                            alignItems: 'center',
                            marginBottom: 14
                        }}>
                            <MaterialCommunityIcons
                                name="crown"
                                size={46}
                                color={theme.colors.primary}
                            />
                        </View>

                        <Text style={{
                            color: theme.colors.text,
                            textAlign: 'center'
                        }}>
                            {mensagemLoja}
                        </Text>
                    </Dialog.Content>

                    <Dialog.Actions>
                        <Button
                            onPress={() => setMensagemLoja('')}
                        >
                            Continuar
                        </Button>
                    </Dialog.Actions>
                </Dialog>

                <Dialog
                    visible={novasConquistas.length > 0}
                    onDismiss={() => setNovasConquistas([])}
                    style={{ backgroundColor: theme.colors.surface }}
                >
                    <Dialog.Title style={{ color: theme.colors.text }}>
                        Novas conquistas
                    </Dialog.Title>

                    <Dialog.Content>
                        <View style={styles.unlockCrown}>
                            <MaterialCommunityIcons name="crown" size={38} color={theme.colors.secondary} />
                        </View>

                        {novasConquistas.map(item => (
                            <View key={item.id} style={styles.unlockItem}>
                                <Ionicons name={item.icone} size={20} color={theme.colors.primary} />

                                <View style={styles.unlockText}>
                                    <Text style={[styles.unlockName, { color: theme.colors.text }]}>
                                        {item.nome}
                                    </Text>

                                    <Text style={[styles.unlockReward, { color: theme.colors.textSecondary }]}>
                                        +{item.recompensaTokens} tokens
                                    </Text>
                                </View>
                            </View>
                        ))}

                        <Text style={[styles.totalReward, { color: theme.colors.primary }]}>
                            Total recebido: {totalTokensNovos()} tokens
                        </Text>
                    </Dialog.Content>

                    <Dialog.Actions>
                        <Button onPress={() => setNovasConquistas([])}>
                            Continuar
                        </Button>
                    </Dialog.Actions>
                </Dialog>

                <Dialog
                    visible={Boolean(erro)}
                    onDismiss={() => setErro('')}
                    style={{ backgroundColor: theme.colors.surface }}
                >
                    <Dialog.Title style={{ color: theme.colors.text }}>
                        Não foi possível carregar as conquistas
                    </Dialog.Title>

                    <Dialog.Content>
                        <Text style={{ color: theme.colors.textSecondary }}>
                            {erro}
                        </Text>
                    </Dialog.Content>

                    <Dialog.Actions>
                        <Button onPress={() => setErro('')}>
                            OK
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

    loading: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center'
    },

    content: {
        paddingHorizontal: 20,
        paddingTop: 12,
        paddingBottom: 70
    },

    header: {
        height: 52,
        flexDirection: 'row',
        alignItems: 'center'
    },

    headerButton: {
        width: 48,
        height: 48,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center'
    },

    title: {
        flex: 1,
        textAlign: 'center',
        fontWeight: '700'
    },

    headerSpace: {
        width: 48
    },

    hero: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: 27,
        padding: 18,
        marginTop: 23
    },

    heroCrown: {
        width: 68,
        height: 68,
        borderRadius: 23,
        alignItems: 'center',
        justifyContent: 'center'
    },

    heroText: {
        flex: 1,
        marginLeft: 16
    },

    balanceLabel: {
        fontSize: 10,
        fontWeight: '700'
    },

    balance: {
        fontSize: 30,
        fontWeight: '800',
        marginTop: 2
    },

    heroDescription: {
        fontSize: 10,
        lineHeight: 15,
        marginTop: 3
    },

    generalProgress: {
        marginTop: 28
    },

    generalProgressHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between'
    },

    sectionTitle: {
        fontSize: 19,
        fontWeight: '700'
    },

    generalProgressValue: {
        fontSize: 12,
        fontWeight: '700'
    },

    generalTrack: {
        height: 8,
        borderRadius: 8,
        overflow: 'hidden',
        marginTop: 11
    },

    generalFill: {
        height: '100%',
        borderRadius: 8
    },

    filters: {
        gap: 8,
        marginTop: 24,
        paddingRight: 10
    },

    filter: {
        minHeight: 38,
        paddingHorizontal: 16,
        borderRadius: 19,
        alignItems: 'center',
        justifyContent: 'center'
    },

    filterText: {
        fontSize: 11,
        fontWeight: '700'
    },

    cards: {
        marginTop: 18,
        gap: 11
    },

    card: {
        borderWidth: 1,
        borderRadius: 23,
        padding: 15
    },

    cardTop: {
        flexDirection: 'row'
    },

    iconBox: {
        width: 54,
        height: 54,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center'
    },

    cardText: {
        flex: 1,
        marginLeft: 13
    },

    nameRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6
    },

    cardName: {
        flex: 1,
        fontSize: 15,
        fontWeight: '700'
    },

    description: {
        fontSize: 11,
        lineHeight: 16,
        marginTop: 4
    },

    progressHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 15
    },

    progressText: {
        flex: 1,
        fontSize: 10
    },

    reward: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        borderRadius: 12,
        paddingHorizontal: 8,
        paddingVertical: 5,
        marginLeft: 8
    },

    rewardText: {
        fontSize: 10,
        fontWeight: '700'
    },

    progressTrack: {
        height: 7,
        borderRadius: 7,
        overflow: 'hidden',
        marginTop: 9
    },

    progressFill: {
        height: '100%',
        borderRadius: 7
    },

    unlockCrown: {
        alignItems: 'center',
        marginBottom: 15
    },

    unlockItem: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12
    },

    unlockText: {
        flex: 1,
        marginLeft: 10
    },

    unlockName: {
        fontSize: 14,
        fontWeight: '700'
    },

    unlockReward: {
        fontSize: 11,
        marginTop: 2
    },

    totalReward: {
        textAlign: 'center',
        fontSize: 13,
        fontWeight: '700',
        marginTop: 10
    }
});