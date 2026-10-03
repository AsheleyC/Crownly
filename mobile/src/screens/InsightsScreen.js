import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Button, Dialog, Portal, Text, useTheme } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import BookCover from '../components/BookCover';

const PERIODOS = [
    { id: 'semana', nome: 'Semana' },
    { id: 'mes', nome: 'Mês' },
    { id: 'ano', nome: 'Ano' }
];

export default function InsightsScreen({ navigation }) {
    const theme = useTheme();
    const { token } = useAuth();

    const [periodo, setPeriodo] = useState('semana');
    const [dados, setDados] = useState(null);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState('');

    useFocusEffect(
        useCallback(() => {
            carregar();
        }, [token, periodo])
    );

    async function carregar() {
        if (!token) return;

        try {
            setErro('');
            setCarregando(true);

            const resposta = await api(`/insights/resumo?periodo=${periodo}`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            setDados(resposta);
        } catch (error) {
            setErro(error?.message || 'Não foi possível carregar os insights.');
        } finally {
            setCarregando(false);
        }
    }

    function alterarPeriodo(novoPeriodo) {
        if (novoPeriodo === periodo || carregando) return;

        setPeriodo(novoPeriodo);
    }

    function formatarTempo(segundos) {
        const total = Number(segundos) || 0;
        const horas = Math.floor(total / 3600);
        const minutos = Math.floor((total % 3600) / 60);

        if (horas > 0 && minutos > 0) return `${horas}h ${minutos}min`;
        if (horas > 0) return `${horas}h`;

        return `${minutos}min`;
    }

    function formatarData(data) {
        if (!data) return '—';

        const valor = new Date(`${data}T12:00:00`);

        if (Number.isNaN(valor.getTime())) return data;

        return valor.toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: 'short'
        });
    }

    function quantidadeDiasPeriodo() {
        if (periodo === 'semana') return 7;
        if (periodo === 'ano') return 365;

        const hoje = new Date();

        return new Date(
            hoje.getFullYear(),
            hoje.getMonth() + 1,
            0
        ).getDate();
    }

    const grafico = useMemo(() => {
        return Array.isArray(dados?.grafico) ? dados.grafico : [];
    }, [dados]);

    const maiorValorGrafico = useMemo(() => {
        if (!grafico.length) return 1;

        return Math.max(
            ...grafico.map(item => Number(item.paginas) || 0),
            1
        );
    }, [grafico]);

    const consistencia = useMemo(() => {
        const dias = quantidadeDiasPeriodo();
        const ativos = Number(dados?.diasAtivos) || 0;

        if (!dias) return 0;

        return Math.min(
            Math.round((ativos / dias) * 100),
            100
        );
    }, [dados, periodo]);

    function StatCard({ icon, valor, label }) {
        return (
            <View
                style={[
                    styles.statCard,
                    {
                        backgroundColor: theme.colors.surface,
                        borderColor: theme.colors.outline
                    }
                ]}
            >
                <View
                    style={[
                        styles.statIcon,
                        {
                            backgroundColor: theme.colors.surfaceVariant
                        }
                    ]}
                >
                    <Ionicons name={icon} size={21} color={theme.colors.primary} />
                </View>

                <Text style={[styles.statValue, { color: theme.colors.text }]}>
                    {valor}
                </Text>

                <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>
                    {label}
                </Text>
            </View>
        );
    }

    function renderGraficoPaginas() {
        if (!grafico.length) {
            return (
                <View style={styles.emptyChart}>
                    <Ionicons name="bar-chart-outline" size={38} color={theme.colors.textSecondary} />

                    <Text style={[styles.emptyChartTitle, { color: theme.colors.text }]}>
                        Sem dados por enquanto
                    </Text>

                    <Text style={[styles.emptyChartText, { color: theme.colors.textSecondary }]}>
                        Finalize uma sessão de leitura para começar a formar seus gráficos.
                    </Text>
                </View>
            );
        }

        const scroll = periodo !== 'semana';

        return (
            <ScrollView
                horizontal={scroll}
                showsHorizontalScrollIndicator={false}
                scrollEnabled={scroll}
                contentContainerStyle={[
                    styles.chartContent,
                    periodo === 'semana' && styles.weekChart
                ]}
            >
                {grafico.map((item, index) => {
                    const paginas = Number(item.paginas) || 0;

                    const altura = paginas > 0
                        ? Math.max(
                            (paginas / maiorValorGrafico) * 135,
                            8
                        )
                        : 4;

                    return (
                        <View
                            key={`${item.label}-${index}`}
                            style={[
                                styles.barColumn,
                                periodo !== 'semana' && styles.scrollableColumn
                            ]}
                        >
                            <Text
                                style={[
                                    styles.barNumber,
                                    {
                                        color: paginas > 0
                                            ? theme.colors.text
                                            : 'transparent'
                                    }
                                ]}
                            >
                                {paginas}
                            </Text>

                            <View
                                style={[
                                    styles.barTrack,
                                    {
                                        backgroundColor: theme.colors.surfaceVariant
                                    }
                                ]}
                            >
                                <View
                                    style={[
                                        styles.barFill,
                                        {
                                            height: altura,
                                            backgroundColor: theme.colors.primary
                                        }
                                    ]}
                                />
                            </View>

                            <Text
                                numberOfLines={1}
                                style={[
                                    styles.barLabel,
                                    {
                                        color: theme.colors.textSecondary
                                    }
                                ]}
                            >
                                {item.label}
                            </Text>
                        </View>
                    );
                })}
            </ScrollView>
        );
    }

    function renderConsistencia() {
        const diasAtivos = Number(dados?.diasAtivos) || 0;

        return (
            <View
                style={[
                    styles.consistencyCard,
                    {
                        backgroundColor: theme.colors.surface,
                        borderColor: theme.colors.outline
                    }
                ]}
            >
                <View style={styles.consistencyTop}>
                    <View>
                        <Text style={[styles.cardTitle, { color: theme.colors.text }]}>
                            Consistência
                        </Text>

                        <Text style={[styles.cardSubtitle, { color: theme.colors.textSecondary }]}>
                            Frequência de leitura no período
                        </Text>
                    </View>

                    <View
                        style={[
                            styles.percentBadge,
                            {
                                backgroundColor: theme.colors.surfaceVariant
                            }
                        ]}
                    >
                        <Text style={[styles.percentValue, { color: theme.colors.primary }]}>
                            {consistencia}%
                        </Text>
                    </View>
                </View>

                <View
                    style={[
                        styles.consistencyTrack,
                        {
                            backgroundColor: theme.colors.surfaceVariant
                        }
                    ]}
                >
                    <View
                        style={[
                            styles.consistencyFill,
                            {
                                width: `${consistencia}%`,
                                backgroundColor: theme.colors.secondary
                            }
                        ]}
                    />
                </View>

                <View style={styles.consistencyBottom}>
                    <Text style={[styles.consistencyText, { color: theme.colors.textSecondary }]}>
                        {diasAtivos} {diasAtivos === 1 ? 'dia ativo' : 'dias ativos'}
                    </Text>

                    <Text style={[styles.consistencyText, { color: theme.colors.textSecondary }]}>
                        {quantidadeDiasPeriodo()} dias no período
                    </Text>
                </View>
            </View>
        );
    }

    function InsightItem({ icon, label, value, description }) {
        return (
            <View
                style={[
                    styles.insightItem,
                    {
                        backgroundColor: theme.colors.surface,
                        borderColor: theme.colors.outline
                    }
                ]}
            >
                <View
                    style={[
                        styles.insightIcon,
                        {
                            backgroundColor: theme.colors.surfaceVariant
                        }
                    ]}
                >
                    <Ionicons name={icon} size={20} color={theme.colors.primary} />
                </View>

                <Text style={[styles.insightLabel, { color: theme.colors.textSecondary }]}>
                    {label}
                </Text>

                <Text style={[styles.insightValue, { color: theme.colors.text }]}>
                    {value}
                </Text>

                {!!description && (
                    <Text style={[styles.insightDescription, { color: theme.colors.textSecondary }]}>
                        {description}
                    </Text>
                )}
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
                    <View>
                        <Text style={[styles.eyebrow, { color: theme.colors.textSecondary }]}>
                            Sua jornada
                        </Text>

                        <Text style={[styles.title, { color: theme.colors.text }]}>
                            Insights
                        </Text>
                    </View>

                    <View
                        style={[
                            styles.headerIcon,
                            {
                                backgroundColor: theme.colors.surfaceVariant
                            }
                        ]}
                    >
                        <Ionicons name="analytics-outline" size={25} color={theme.colors.primary} />
                    </View>
                </View>

                <View
                    style={[
                        styles.periodSelector,
                        {
                            backgroundColor: theme.colors.surface
                        }
                    ]}
                >
                    {PERIODOS.map(item => {
                        const ativo = periodo === item.id;

                        return (
                            <Pressable
                                key={item.id}
                                onPress={() => alterarPeriodo(item.id)}
                                style={[
                                    styles.periodButton,
                                    ativo && {
                                        backgroundColor: theme.colors.surfaceVariant
                                    }
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.periodText,
                                        {
                                            color: ativo
                                                ? theme.colors.text
                                                : theme.colors.textSecondary,
                                            fontWeight: ativo ? '700' : '500'
                                        }
                                    ]}
                                >
                                    {item.nome}
                                </Text>
                            </Pressable>
                        );
                    })}
                </View>

                {carregando ? (
                    <View style={styles.loading}>
                        <ActivityIndicator size="large" color={theme.colors.primary} />

                        <Text style={[styles.loadingText, { color: theme.colors.textSecondary }]}>
                            Carregando seus insights...
                        </Text>
                    </View>
                ) : dados ? (
                    <>
                        <View style={styles.statsGrid}>
                            <StatCard
                                icon="book-outline"
                                valor={dados.paginasLidas || 0}
                                label="Páginas lidas"
                            />

                            <StatCard
                                icon="time-outline"
                                valor={formatarTempo(dados.tempoTotalSegundos)}
                                label="Tempo lendo"
                            />

                            <StatCard
                                icon="flame-outline"
                                valor={dados.diasAtivos || 0}
                                label="Dias ativos"
                            />

                            <StatCard
                                icon="repeat-outline"
                                valor={dados.totalSessoes || 0}
                                label="Sessões"
                            />
                        </View>

                        <View
                            style={[
                                styles.chartCard,
                                {
                                    backgroundColor: theme.colors.surface,
                                    borderColor: theme.colors.outline
                                }
                            ]}
                        >
                            <View style={styles.chartHeader}>
                                <View style={styles.chartHeaderText}>
                                    <Text style={[styles.cardTitle, { color: theme.colors.text }]}>
                                        Páginas lidas
                                    </Text>

                                    <Text style={[styles.cardSubtitle, { color: theme.colors.textSecondary }]}>
                                        Seu ritmo durante o período
                                    </Text>
                                </View>

                                <View
                                    style={[
                                        styles.pagesBadge,
                                        {
                                            backgroundColor: theme.colors.surfaceVariant
                                        }
                                    ]}
                                >
                                    <Text style={[styles.pagesBadgeValue, { color: theme.colors.primary }]}>
                                        {dados.paginasLidas || 0}
                                    </Text>

                                    <Text style={[styles.pagesBadgeLabel, { color: theme.colors.textSecondary }]}>
                                        páginas
                                    </Text>
                                </View>
                            </View>

                            {renderGraficoPaginas()}
                        </View>

                        {renderConsistencia()}

                        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
                            Seu ritmo
                        </Text>

                        <View style={styles.insightsGrid}>
                            <InsightItem
                                icon="timer-outline"
                                label="Média por sessão"
                                value={`${dados.mediaMinutosSessao || 0} min`}
                                description={`${dados.mediaPaginasSessao || 0} páginas por sessão`}
                            />

                            <InsightItem
                                icon="speedometer-outline"
                                label="Velocidade"
                                value={`${dados.paginasPorHora || 0}`}
                                description="páginas por hora"
                            />

                            <InsightItem
                                icon="sparkles-outline"
                                label="Melhor dia"
                                value={formatarData(dados.melhorDia?.data)}
                                description={
                                    dados.melhorDia
                                        ? `${dados.melhorDia.paginas || 0} páginas lidas`
                                        : 'Ainda sem dados'
                                }
                            />

                            <InsightItem
                                icon="checkmark-circle-outline"
                                label="Concluídos"
                                value={dados.livrosConcluidos || 0}
                                description={
                                    Number(dados.livrosConcluidos) === 1
                                        ? 'livro finalizado'
                                        : 'livros finalizados'
                                }
                            />
                        </View>

                        {!!dados.livroMaisLido && (
                            <>
                                <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
                                    Livro em destaque
                                </Text>

                                <Pressable
                                    onPress={() => {
                                        if (dados.livroMaisLido?.livro_id) {
                                            navigation.navigate('DetalhesLivro', {
                                                livroId: dados.livroMaisLido.livro_id
                                            });
                                        }
                                    }}
                                    style={({ pressed }) => [
                                        styles.topBook,
                                        {
                                            backgroundColor: theme.colors.surface,
                                            borderColor: theme.colors.outline,
                                            opacity: pressed ? 0.75 : 1
                                        }
                                    ]}
                                >
                                    <BookCover
                                        uri={dados.livroMaisLido.capa_url}
                                        isbn={dados.livroMaisLido.isbn}
                                        style={styles.topBookCover}
                                        iconSize={27}
                                    />

                                    <View style={styles.topBookInfo}>
                                        <Text style={[styles.topBookEyebrow, { color: theme.colors.primary }]}>
                                            MAIS LIDO NO PERÍODO
                                        </Text>

                                        <Text
                                            numberOfLines={2}
                                            style={[
                                                styles.topBookTitle,
                                                {
                                                    color: theme.colors.text
                                                }
                                            ]}
                                        >
                                            {dados.livroMaisLido.titulo}
                                        </Text>

                                        <Text
                                            numberOfLines={1}
                                            style={[
                                                styles.topBookAuthor,
                                                {
                                                    color: theme.colors.textSecondary
                                                }
                                            ]}
                                        >
                                            {dados.livroMaisLido.autor || 'Autor não informado'}
                                        </Text>

                                        <View style={styles.topBookStats}>
                                            <View>
                                                <Text style={[styles.topBookStatValue, { color: theme.colors.text }]}>
                                                    {dados.livroMaisLido.paginasLidas || 0}
                                                </Text>

                                                <Text style={[styles.topBookStatLabel, { color: theme.colors.textSecondary }]}>
                                                    páginas
                                                </Text>
                                            </View>

                                            <View style={styles.topBookStatDivider} />

                                            <View>
                                                <Text style={[styles.topBookStatValue, { color: theme.colors.text }]}>
                                                    {formatarTempo(dados.livroMaisLido.tempoSegundos)}
                                                </Text>

                                                <Text style={[styles.topBookStatLabel, { color: theme.colors.textSecondary }]}>
                                                    leitura
                                                </Text>
                                            </View>
                                        </View>
                                    </View>

                                    <Ionicons
                                        name="chevron-forward"
                                        size={20}
                                        color={theme.colors.textSecondary}
                                    />
                                </Pressable>
                            </>
                        )}

                        {Number(dados.totalSessoes) === 0 && (
                            <View
                                style={[
                                    styles.emptyState,
                                    {
                                        backgroundColor: theme.colors.surface,
                                        borderColor: theme.colors.outline
                                    }
                                ]}
                            >
                                <View
                                    style={[
                                        styles.emptyIcon,
                                        {
                                            backgroundColor: theme.colors.surfaceVariant
                                        }
                                    ]}
                                >
                                    <Ionicons name="analytics-outline" size={31} color={theme.colors.primary} />
                                </View>

                                <Text style={[styles.emptyTitle, { color: theme.colors.text }]}>
                                    Seus gráficos estão esperando por você
                                </Text>

                                <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>
                                    Finalize sessões de leitura para o Crownly acompanhar seu progresso e preencher seus insights.
                                </Text>
                            </View>
                        )}
                    </>
                ) : null}
            </ScrollView>

            <Portal>
                <Dialog
                    visible={Boolean(erro)}
                    onDismiss={() => setErro('')}
                    style={{
                        backgroundColor: theme.colors.surface
                    }}
                >
                    <Dialog.Title
                        style={{
                            color: theme.colors.text
                        }}
                    >
                        Não foi possível carregar os insights
                    </Dialog.Title>

                    <Dialog.Content>
                        <Text
                            variant="bodyMedium"
                            style={{
                                color: theme.colors.textSecondary
                            }}
                        >
                            {erro}
                        </Text>
                    </Dialog.Content>

                    <Dialog.Actions>
                        <Button
                            onPress={() => setErro('')}
                            textColor={theme.colors.textSecondary}
                        >
                            Fechar
                        </Button>

                        <Button
                            onPress={() => {
                                setErro('');
                                carregar();
                            }}
                            textColor={theme.colors.primary}
                        >
                            Tentar novamente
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
        paddingHorizontal: 20,
        paddingTop: 15,
        paddingBottom: 120
    },

    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between'
    },

    eyebrow: {
        fontSize: 12,
        marginBottom: 2
    },

    title: {
        fontSize: 29,
        fontWeight: '800'
    },

    headerIcon: {
        width: 50,
        height: 50,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center'
    },

    periodSelector: {
        flexDirection: 'row',
        padding: 5,
        borderRadius: 22,
        marginTop: 25
    },

    periodButton: {
        flex: 1,
        height: 43,
        borderRadius: 17,
        alignItems: 'center',
        justifyContent: 'center'
    },

    periodText: {
        fontSize: 12
    },

    loading: {
        minHeight: 400,
        alignItems: 'center',
        justifyContent: 'center'
    },

    loadingText: {
        marginTop: 13,
        fontSize: 12
    },

    statsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        marginTop: 24,
        rowGap: 11
    },

    statCard: {
        width: '48.5%',
        minHeight: 132,
        borderWidth: 1,
        borderRadius: 23,
        padding: 15
    },

    statIcon: {
        width: 41,
        height: 41,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center'
    },

    statValue: {
        fontSize: 25,
        fontWeight: '800',
        marginTop: 13
    },

    statLabel: {
        fontSize: 11,
        marginTop: 2
    },

    chartCard: {
        borderWidth: 1,
        borderRadius: 26,
        paddingHorizontal: 17,
        paddingTop: 18,
        paddingBottom: 16,
        marginTop: 24
    },

    chartHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between'
    },

    chartHeaderText: {
        flex: 1,
        paddingRight: 10
    },

    cardTitle: {
        fontSize: 19,
        fontWeight: '700'
    },

    cardSubtitle: {
        fontSize: 11,
        marginTop: 3
    },

    pagesBadge: {
        minWidth: 65,
        minHeight: 53,
        paddingHorizontal: 10,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center'
    },

    pagesBadgeValue: {
        fontSize: 18,
        fontWeight: '800'
    },

    pagesBadgeLabel: {
        fontSize: 8,
        marginTop: 1
    },

    chartContent: {
        minHeight: 190,
        alignItems: 'flex-end',
        paddingTop: 22,
        paddingBottom: 3
    },

    weekChart: {
        width: '100%',
        flexDirection: 'row',
        justifyContent: 'space-between'
    },

    barColumn: {
        flex: 1,
        height: 172,
        alignItems: 'center',
        justifyContent: 'flex-end'
    },

    scrollableColumn: {
        flex: 0,
        width: 43,
        marginRight: 5
    },

    barNumber: {
        minHeight: 14,
        fontSize: 9,
        fontWeight: '600',
        marginBottom: 4
    },

    barTrack: {
        width: 25,
        height: 135,
        borderRadius: 9,
        justifyContent: 'flex-end',
        overflow: 'hidden'
    },

    barFill: {
        width: '100%',
        borderRadius: 9
    },

    barLabel: {
        width: 42,
        textAlign: 'center',
        fontSize: 9,
        marginTop: 7
    },

    emptyChart: {
        minHeight: 190,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 25
    },

    emptyChartTitle: {
        fontSize: 14,
        fontWeight: '700',
        marginTop: 10
    },

    emptyChartText: {
        fontSize: 11,
        lineHeight: 17,
        textAlign: 'center',
        marginTop: 5
    },

    consistencyCard: {
        borderWidth: 1,
        borderRadius: 24,
        padding: 17,
        marginTop: 15
    },

    consistencyTop: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between'
    },

    percentBadge: {
        minWidth: 55,
        height: 44,
        paddingHorizontal: 10,
        borderRadius: 15,
        alignItems: 'center',
        justifyContent: 'center'
    },

    percentValue: {
        fontSize: 16,
        fontWeight: '800'
    },

    consistencyTrack: {
        height: 10,
        borderRadius: 10,
        overflow: 'hidden',
        marginTop: 20
    },

    consistencyFill: {
        height: '100%',
        borderRadius: 10
    },

    consistencyBottom: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 9
    },

    consistencyText: {
        fontSize: 10
    },

    sectionTitle: {
        fontSize: 21,
        fontWeight: '700',
        marginTop: 27,
        marginBottom: 12
    },

    insightsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        rowGap: 11
    },

    insightItem: {
        width: '48.5%',
        minHeight: 155,
        borderWidth: 1,
        borderRadius: 22,
        padding: 15
    },

    insightIcon: {
        width: 39,
        height: 39,
        borderRadius: 13,
        alignItems: 'center',
        justifyContent: 'center'
    },

    insightLabel: {
        fontSize: 10,
        marginTop: 12
    },

    insightValue: {
        fontSize: 21,
        fontWeight: '800',
        marginTop: 5
    },

    insightDescription: {
        fontSize: 10,
        lineHeight: 14,
        marginTop: 2
    },

    topBook: {
        minHeight: 145,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: 24,
        padding: 13
    },

    topBookCover: {
        width: 78,
        height: 116,
        borderRadius: 9,
        overflow: 'hidden'
    },

    topBookInfo: {
        flex: 1,
        marginLeft: 14,
        marginRight: 5
    },

    topBookEyebrow: {
        fontSize: 9,
        fontWeight: '800'
    },

    topBookTitle: {
        fontSize: 16,
        lineHeight: 20,
        fontWeight: '700',
        marginTop: 4
    },

    topBookAuthor: {
        fontSize: 11,
        marginTop: 3
    },

    topBookStats: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 12
    },

    topBookStatValue: {
        fontSize: 14,
        fontWeight: '700'
    },

    topBookStatLabel: {
        fontSize: 9,
        marginTop: 1
    },

    topBookStatDivider: {
        width: 1,
        height: 28,
        marginHorizontal: 18,
        backgroundColor: 'rgba(127,127,127,0.25)'
    },

    emptyState: {
        borderWidth: 1,
        borderRadius: 25,
        padding: 23,
        marginTop: 20,
        alignItems: 'center'
    },

    emptyIcon: {
        width: 64,
        height: 64,
        borderRadius: 21,
        alignItems: 'center',
        justifyContent: 'center'
    },

    emptyTitle: {
        fontSize: 16,
        fontWeight: '700',
        textAlign: 'center',
        marginTop: 14
    },

    emptyText: {
        fontSize: 11,
        lineHeight: 17,
        textAlign: 'center',
        marginTop: 6
    }
});