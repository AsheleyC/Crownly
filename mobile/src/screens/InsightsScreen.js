import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet,View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Button, Dialog, Portal, Text, useTheme } from 'react-native-paper';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import BookCover from '../components/BookCover';

const periodos = [
    {
        valor: 'semana',
        label: 'Semana'
    },
    {
        valor: 'mes',
        label: 'Mês'
    },
    {
        valor: 'ano',
        label: 'Ano'
    }
];

export default function InsightsScreen({ navigation }) {
    const theme = useTheme();
    const { token } = useAuth();

    const [periodo, setPeriodo] = useState('semana');
    const [modoGrafico, setModoGrafico] = useState('paginas');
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

            const resposta = await api(
                `/insights/resumo?periodo=${periodo}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            setDados(resposta);
        } catch (error) {
            setErro(
                error?.message ||
                'Não foi possível carregar seus insights.'
            );
        } finally {
            setCarregando(false);
        }
    }

    function abrirHistorico() {
        const parent = navigation.getParent();

        if (parent) {
            parent.navigate('HistoricoSessoes');
            return;
        }

        navigation.navigate('HistoricoSessoes');
    }

    function formatarTempo(segundos) {
        const total = Math.max(
            Number(segundos) || 0,
            0
        );

        if (total < 60) {
            return `${total}s`;
        }

        const horas = Math.floor(total / 3600);
        const minutos = Math.floor((total % 3600) / 60);

        if (horas > 0) {
            return minutos > 0
                ? `${horas}h ${minutos}min`
                : `${horas}h`;
        }

        return `${minutos} min`;
    }

    function decimal(valor, casas = 1) {
        return Number(valor || 0)
            .toFixed(casas)
            .replace('.', ',');
    }

    function formatarData(valor) {
        if (!valor) return '—';

        const partes = String(valor).split('-');

        if (partes.length !== 3) {
            return valor;
        }

        return `${partes[2]}/${partes[1]}`;
    }

    function formatarPeriodo() {
        if (!dados?.inicio || !dados?.fim) {
            return '';
        }

        return `${formatarData(dados.inicio)} – ${formatarData(dados.fim)}`;
    }

    const grafico = dados?.grafico || [];

    const maiorValorGrafico = useMemo(() => {
        const valores = grafico.map(item => {
            if (modoGrafico === 'tempo') {
                return Number(item.tempoSegundos) || 0;
            }

            return Number(item.paginas) || 0;
        });

        return Math.max(
            ...valores,
            1
        );
    }, [grafico, modoGrafico]);

    const possuiDados =
        Number(dados?.totalSessoes) > 0;

    function valorGrafico(item) {
        if (modoGrafico === 'tempo') {
            return Number(item.tempoSegundos) || 0;
        }

        return Number(item.paginas) || 0;
    }

    function textoValorGrafico(item) {
        if (modoGrafico === 'tempo') {
            const minutos = Math.round(
                (Number(item.tempoSegundos) || 0) / 60
            );

            return `${minutos}`;
        }

        return String(
            Number(item.paginas) || 0
        );
    }

    function CardMetrica({ icon, valor, titulo, descricao }) {
        return (
            <View
                style={[
                    styles.metricCard,
                    {
                        backgroundColor: theme.colors.surface,
                        borderColor: theme.colors.outline
                    }
                ]}
            >
                <View
                    style={[
                        styles.metricIcon,
                        {
                            backgroundColor: theme.colors.surfaceVariant
                        }
                    ]}
                >
                    <Ionicons
                        name={icon}
                        size={20}
                        color={theme.colors.primary}
                    />
                </View>

                <Text
                    style={[
                        styles.metricValue,
                        {
                            color: theme.colors.text
                        }
                    ]}
                >
                    {valor}
                </Text>

                <Text
                    style={[
                        styles.metricTitle,
                        {
                            color: theme.colors.textSecondary
                        }
                    ]}
                >
                    {titulo}
                </Text>

                {!!descricao && (
                    <Text
                        style={[
                            styles.metricDescription,
                            {
                                color: theme.colors.textSecondary
                            }
                        ]}
                    >
                        {descricao}
                    </Text>
                )}
            </View>
        );
    }

    if (carregando && !dados) {
        return (
            <SafeAreaView
                style={[
                    styles.loading,
                    {
                        backgroundColor: theme.colors.background
                    }
                ]}
            >
                <ActivityIndicator
                    size="large"
                    color={theme.colors.primary}
                />
            </SafeAreaView>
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
                    <View style={styles.headerSpace} />

                    <View style={styles.headerCenter}>
                        <Text
                            variant="headlineSmall"
                            style={[
                                styles.title,
                                {
                                    color: theme.colors.text
                                }
                            ]}
                        >
                            Insights
                        </Text>

                        <Text
                            style={[
                                styles.periodText,
                                {
                                    color: theme.colors.textSecondary
                                }
                            ]}
                        >
                            {formatarPeriodo()}
                        </Text>
                    </View>

                    <Pressable
                        onPress={abrirHistorico}
                        style={({ pressed }) => [
                            styles.historyButton,
                            {
                                backgroundColor: theme.colors.surface,
                                opacity: pressed ? 0.7 : 1
                            }
                        ]}
                    >
                        <Ionicons
                            name="time-outline"
                            size={23}
                            color={theme.colors.text}
                        />
                    </Pressable>
                </View>

                <View
                    style={[
                        styles.periodTabs,
                        {
                            backgroundColor: theme.colors.surfaceVariant
                        }
                    ]}
                >
                    {periodos.map(item => {
                        const ativo =
                            periodo === item.valor;

                        return (
                            <Pressable
                                key={item.valor}
                                onPress={() =>
                                    setPeriodo(item.valor)
                                }
                                style={[
                                    styles.periodTab,
                                    ativo && {
                                        backgroundColor: theme.colors.primary
                                    }
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.periodTabText,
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
                </View>

                {carregando && (
                    <View style={styles.smallLoading}>
                        <ActivityIndicator
                            size="small"
                            color={theme.colors.primary}
                        />
                    </View>
                )}

                <View
                    style={[
                        styles.hero,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.outline
                        }
                    ]}
                >
                    <View style={styles.heroItem}>
                        <View
                            style={[
                                styles.heroIcon,
                                {
                                    backgroundColor: theme.colors.surfaceVariant
                                }
                            ]}
                        >
                            <Ionicons
                                name="time-outline"
                                size={24}
                                color={theme.colors.primary}
                            />
                        </View>

                        <Text
                            style={[
                                styles.heroValue,
                                {
                                    color: theme.colors.text
                                }
                            ]}
                        >
                            {formatarTempo(
                                dados?.tempoTotalSegundos
                            )}
                        </Text>

                        <Text
                            style={[
                                styles.heroLabel,
                                {
                                    color: theme.colors.textSecondary
                                }
                            ]}
                        >
                            Tempo de leitura
                        </Text>
                    </View>

                    <View
                        style={[
                            styles.heroDivider,
                            {
                                backgroundColor: theme.colors.outline
                            }
                        ]}
                    />

                    <View style={styles.heroItem}>
                        <View
                            style={[
                                styles.heroIcon,
                                {
                                    backgroundColor: theme.colors.surfaceVariant
                                }
                            ]}
                        >
                            <Ionicons
                                name="book-outline"
                                size={24}
                                color={theme.colors.secondary}
                            />
                        </View>

                        <Text
                            style={[
                                styles.heroValue,
                                {
                                    color: theme.colors.text
                                }
                            ]}
                        >
                            {Number(
                                dados?.paginasLidas
                            ) || 0}
                        </Text>

                        <Text
                            style={[
                                styles.heroLabel,
                                {
                                    color: theme.colors.textSecondary
                                }
                            ]}
                        >
                            Páginas lidas
                        </Text>
                    </View>
                </View>

                <View style={styles.sectionHeader}>
                    <Text
                        style={[
                            styles.sectionTitle,
                            {
                                color: theme.colors.text
                            }
                        ]}
                    >
                        Seu ritmo
                    </Text>

                    <View
                        style={[
                            styles.graphToggle,
                            {
                                backgroundColor: theme.colors.surfaceVariant
                            }
                        ]}
                    >
                        <Pressable
                            onPress={() =>
                                setModoGrafico('paginas')
                            }
                            style={[
                                styles.graphToggleButton,
                                modoGrafico === 'paginas' && {
                                    backgroundColor: theme.colors.surface
                                }
                            ]}
                        >
                            <Text
                                style={[
                                    styles.graphToggleText,
                                    {
                                        color:
                                            modoGrafico === 'paginas'
                                                ? theme.colors.primary
                                                : theme.colors.textSecondary
                                    }
                                ]}
                            >
                                Páginas
                            </Text>
                        </Pressable>

                        <Pressable
                            onPress={() =>
                                setModoGrafico('tempo')
                            }
                            style={[
                                styles.graphToggleButton,
                                modoGrafico === 'tempo' && {
                                    backgroundColor: theme.colors.surface
                                }
                            ]}
                        >
                            <Text
                                style={[
                                    styles.graphToggleText,
                                    {
                                        color:
                                            modoGrafico === 'tempo'
                                                ? theme.colors.primary
                                                : theme.colors.textSecondary
                                    }
                                ]}
                            >
                                Tempo
                            </Text>
                        </Pressable>
                    </View>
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
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.chartContent}
                    >
                        {grafico.map(item => {
                            const valor =
                                valorGrafico(item);

                            const altura =
                                valor > 0
                                    ? Math.max(
                                        8,
                                        (
                                            valor /
                                            maiorValorGrafico
                                        ) * 118
                                    )
                                    : 4;

                            return (
                                <View
                                    key={item.chave}
                                    style={styles.barColumn}
                                >
                                    <Text
                                        style={[
                                            styles.barValue,
                                            {
                                                color: theme.colors.textSecondary
                                            }
                                        ]}
                                    >
                                        {textoValorGrafico(item)}
                                    </Text>

                                    <View style={styles.barArea}>
                                        <View
                                            style={[
                                                styles.bar,
                                                {
                                                    height: altura,
                                                    backgroundColor:
                                                        valor > 0
                                                            ? theme.colors.primary
                                                            : theme.colors.surfaceVariant
                                                }
                                            ]}
                                        />
                                    </View>

                                    <Text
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

                    <Text
                        style={[
                            styles.chartLegend,
                            {
                                color: theme.colors.textSecondary
                            }
                        ]}
                    >
                        {modoGrafico === 'paginas'
                            ? 'Páginas lidas'
                            : 'Minutos de leitura'}
                    </Text>
                </View>

                {!possuiDados && (
                    <View
                        style={[
                            styles.noData,
                            {
                                backgroundColor: theme.colors.surfaceVariant
                            }
                        ]}
                    >
                        <Ionicons
                            name="leaf-outline"
                            size={22}
                            color={theme.colors.primary}
                        />

                        <Text
                            style={[
                                styles.noDataText,
                                {
                                    color: theme.colors.textSecondary
                                }
                            ]}
                        >
                            Ainda não há sessões finalizadas neste período.
                        </Text>
                    </View>
                )}

                <Text
                    style={[
                        styles.sectionTitle,
                        styles.metricsTitle,
                        {
                            color: theme.colors.text
                        }
                    ]}
                >
                    Resumo do período
                </Text>

                <View style={styles.metricsGrid}>
                    <CardMetrica
                        icon="calendar-outline"
                        valor={
                            Number(dados?.diasAtivos) ||
                            0
                        }
                        titulo="Dias ativos"
                    />

                    <CardMetrica
                        icon="play-circle-outline"
                        valor={
                            Number(dados?.totalSessoes) ||
                            0
                        }
                        titulo="Sessões"
                    />

                    <CardMetrica
                        icon="timer-outline"
                        valor={`${decimal(
                            dados?.mediaMinutosSessao
                        )} min`}
                        titulo="Média por sessão"
                    />

                    <CardMetrica
                        icon="book-outline"
                        valor={decimal(
                            dados?.mediaPaginasSessao
                        )}
                        titulo="Páginas/sessão"
                    />

                    <CardMetrica
                        icon="speedometer-outline"
                        valor={decimal(
                            dados?.paginasPorHora
                        )}
                        titulo="Páginas/hora"
                    />

                    <CardMetrica
                        icon="checkmark-circle-outline"
                        valor={
                            Number(
                                dados?.livrosConcluidos
                            ) || 0
                        }
                        titulo="Livros concluídos"
                    />
                </View>

                <Text
                    style={[
                        styles.sectionTitle,
                        styles.highlightTitle,
                        {
                            color: theme.colors.text
                        }
                    ]}
                >
                    Destaques
                </Text>

                <View
                    style={[
                        styles.highlightCard,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.outline
                        }
                    ]}
                >
                    <View
                        style={[
                            styles.highlightIcon,
                            {
                                backgroundColor: theme.colors.surfaceVariant
                            }
                        ]}
                    >
                        <Ionicons
                            name="sunny-outline"
                            size={24}
                            color={theme.colors.secondary}
                        />
                    </View>

                    <View style={styles.highlightText}>
                        <Text
                            style={[
                                styles.highlightLabel,
                                {
                                    color: theme.colors.textSecondary
                                }
                            ]}
                        >
                            Melhor dia
                        </Text>

                        {dados?.melhorDia ? (
                            <>
                                <Text
                                    style={[
                                        styles.highlightValue,
                                        {
                                            color: theme.colors.text
                                        }
                                    ]}
                                >
                                    {formatarData(
                                        dados.melhorDia.data
                                    )}
                                </Text>

                                <Text
                                    style={[
                                        styles.highlightDescription,
                                        {
                                            color: theme.colors.textSecondary
                                        }
                                    ]}
                                >
                                    {dados.melhorDia.paginasLidas} páginas · {formatarTempo(dados.melhorDia.tempoSegundos)}
                                </Text>
                            </>
                        ) : (
                            <Text
                                style={[
                                    styles.highlightEmpty,
                                    {
                                        color: theme.colors.textSecondary
                                    }
                                ]}
                            >
                                Sem leitura neste período
                            </Text>
                        )}
                    </View>
                </View>

                <View
                    style={[
                        styles.bookHighlight,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.outline
                        }
                    ]}
                >
                    {dados?.livroMaisLido ? (
                        <>
                            <BookCover
                                uri={
                                    dados.livroMaisLido
                                        .capa_url
                                }
                                isbn={
                                    dados.livroMaisLido
                                        .isbn
                                }
                                titulo={
                                    dados.livroMaisLido
                                        .titulo
                                }
                                style={styles.bookCover}
                                iconSize={24}
                            />

                            <View style={styles.bookHighlightText}>
                                <Text
                                    style={[
                                        styles.highlightLabel,
                                        {
                                            color: theme.colors.textSecondary
                                        }
                                    ]}
                                >
                                    Livro mais lido
                                </Text>

                                <Text
                                    numberOfLines={2}
                                    style={[
                                        styles.bookTitle,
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
                                        styles.bookAuthor,
                                        {
                                            color: theme.colors.textSecondary
                                        }
                                    ]}
                                >
                                    {dados.livroMaisLido.autor ||
                                        'Autor não informado'}
                                </Text>

                                <Text
                                    style={[
                                        styles.bookStats,
                                        {
                                            color: theme.colors.primary
                                        }
                                    ]}
                                >
                                    {dados.livroMaisLido.paginasLidas} páginas · {formatarTempo(dados.livroMaisLido.tempoSegundos)}
                                </Text>
                            </View>
                        </>
                    ) : (
                        <View style={styles.noBookHighlight}>
                            <MaterialCommunityIcons
                                name="bookshelf"
                                size={28}
                                color={theme.colors.primary}
                            />

                            <Text
                                style={[
                                    styles.highlightEmpty,
                                    {
                                        color: theme.colors.textSecondary
                                    }
                                ]}
                            >
                                Seu livro mais lido aparecerá aqui.
                            </Text>
                        </View>
                    )}
                </View>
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
                        >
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
        flexDirection: 'row',
        alignItems: 'center'
    },

    historyButton: {
        width: 48,
        height: 48,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center'
    },

    headerSpace: {
        width: 48
    },

    headerCenter: {
        flex: 1,
        alignItems: 'center'
    },

    headerSpace: {
        width: 48
    },

    title: {
        fontWeight: '700'
    },

    periodText: {
        fontSize: 11,
        marginTop: 2
    },

    periodTabs: {
        flexDirection: 'row',
        borderRadius: 19,
        padding: 4,
        marginTop: 24
    },

    periodTab: {
        flex: 1,
        minHeight: 42,
        borderRadius: 15,
        alignItems: 'center',
        justifyContent: 'center'
    },

    periodTabText: {
        fontSize: 12,
        fontWeight: '700'
    },

    smallLoading: {
        height: 24,
        alignItems: 'center',
        justifyContent: 'center'
    },

    hero: {
        minHeight: 170,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: 27,
        marginTop: 18,
        paddingVertical: 22
    },

    heroItem: {
        flex: 1,
        alignItems: 'center'
    },

    heroDivider: {
        width: 1,
        height: 90
    },

    heroIcon: {
        width: 48,
        height: 48,
        borderRadius: 17,
        alignItems: 'center',
        justifyContent: 'center'
    },

    heroValue: {
        fontSize: 25,
        fontWeight: '800',
        marginTop: 10
    },

    heroLabel: {
        fontSize: 11,
        marginTop: 3
    },

    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 28,
        marginBottom: 12
    },

    sectionTitle: {
        fontSize: 19,
        fontWeight: '700'
    },

    graphToggle: {
        flexDirection: 'row',
        borderRadius: 14,
        padding: 3
    },

    graphToggleButton: {
        minHeight: 31,
        paddingHorizontal: 11,
        borderRadius: 11,
        alignItems: 'center',
        justifyContent: 'center'
    },

    graphToggleText: {
        fontSize: 10,
        fontWeight: '700'
    },

    chartCard: {
        borderWidth: 1,
        borderRadius: 25,
        paddingTop: 18,
        paddingBottom: 13
    },

    chartContent: {
        minWidth: '100%',
        height: 172,
        alignItems: 'flex-end',
        paddingHorizontal: 12,
        gap: 5
    },

    barColumn: {
        width: 39,
        alignItems: 'center'
    },

    barValue: {
        height: 18,
        fontSize: 9,
        fontWeight: '600'
    },

    barArea: {
        height: 120,
        justifyContent: 'flex-end'
    },

    bar: {
        width: 22,
        minHeight: 4,
        borderTopLeftRadius: 7,
        borderTopRightRadius: 7
    },

    barLabel: {
        fontSize: 9,
        fontWeight: '600',
        marginTop: 7
    },

    chartLegend: {
        fontSize: 10,
        textAlign: 'center',
        marginTop: 4
    },

    noData: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 18,
        padding: 13,
        gap: 10,
        marginTop: 13
    },

    noDataText: {
        flex: 1,
        fontSize: 11,
        lineHeight: 16
    },

    metricsTitle: {
        marginTop: 28,
        marginBottom: 12
    },

    metricsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        gap: 10
    },

    metricCard: {
        width: '48%',
        minHeight: 135,
        borderWidth: 1,
        borderRadius: 22,
        padding: 14
    },

    metricIcon: {
        width: 39,
        height: 39,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center'
    },

    metricValue: {
        fontSize: 21,
        fontWeight: '800',
        marginTop: 11
    },

    metricTitle: {
        fontSize: 11,
        fontWeight: '700',
        marginTop: 2
    },

    metricDescription: {
        fontSize: 9,
        marginTop: 3
    },

    highlightTitle: {
        marginTop: 29,
        marginBottom: 12
    },

    highlightCard: {
        minHeight: 100,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: 23,
        padding: 15
    },

    highlightIcon: {
        width: 50,
        height: 50,
        borderRadius: 17,
        alignItems: 'center',
        justifyContent: 'center'
    },

    highlightText: {
        flex: 1,
        marginLeft: 14
    },

    highlightLabel: {
        fontSize: 10,
        fontWeight: '700'
    },

    highlightValue: {
        fontSize: 18,
        fontWeight: '800',
        marginTop: 3
    },

    highlightDescription: {
        fontSize: 11,
        marginTop: 3
    },

    highlightEmpty: {
        fontSize: 12,
        marginTop: 6
    },

    bookHighlight: {
        minHeight: 125,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: 23,
        padding: 14,
        marginTop: 10
    },

    bookCover: {
        width: 64,
        height: 96,
        borderRadius: 8,
        overflow: 'hidden'
    },

    bookHighlightText: {
        flex: 1,
        marginLeft: 15
    },

    bookTitle: {
        fontSize: 16,
        fontWeight: '700',
        marginTop: 4,
        lineHeight: 20
    },

    bookAuthor: {
        fontSize: 11,
        marginTop: 3
    },

    bookStats: {
        fontSize: 11,
        fontWeight: '700',
        marginTop: 8
    },

    noBookHighlight: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5
    }
});