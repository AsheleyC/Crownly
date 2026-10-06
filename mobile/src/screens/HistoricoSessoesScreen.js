import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, SectionList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Button, Dialog, Portal, Text, useTheme } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import BookCover from '../components/BookCover';

const LIMITE = 20;

export default function HistoricoSessoesScreen({ navigation }) {
    const theme = useTheme();
    const { token } = useAuth();

    const [sessoes, setSessoes] = useState([]);
    const [pagina, setPagina] = useState(1);
    const [temMais, setTemMais] = useState(false);
    const [total, setTotal] = useState(0);

    const [carregando, setCarregando] = useState(true);
    const [carregandoMais, setCarregandoMais] = useState(false);
    const [erro, setErro] = useState('');

    useFocusEffect(
        useCallback(() => {
            carregarPrimeiraPagina();
        }, [token])
    );

    async function carregarPrimeiraPagina() {
        if (!token) return;

        try {
            setErro('');
            setCarregando(true);

            const dados = await api(
                `/insights/sessoes?page=1&limit=${LIMITE}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            setSessoes(dados.sessoes || []);
            setPagina(1);
            setTemMais(Boolean(dados.temMais));
            setTotal(Number(dados.total) || 0);
        } catch (error) {
            setErro(
                error?.message ||
                'Não foi possível carregar seu histórico.'
            );
        } finally {
            setCarregando(false);
        }
    }

    async function carregarMais() {
        if (!temMais || carregandoMais) return;

        const proximaPagina = pagina + 1;

        try {
            setErro('');
            setCarregandoMais(true);

            const dados = await api(
                `/insights/sessoes?page=${proximaPagina}&limit=${LIMITE}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            setSessoes(atual => [
                ...atual,
                ...(dados.sessoes || [])
            ]);

            setPagina(proximaPagina);
            setTemMais(Boolean(dados.temMais));
            setTotal(Number(dados.total) || total);
        } catch (error) {
            setErro(
                error?.message ||
                'Não foi possível carregar mais sessões.'
            );
        } finally {
            setCarregandoMais(false);
        }
    }

    function criarData(valor) {
        if (!valor) return null;

        const data = new Date(valor);

        return Number.isNaN(data.getTime())
            ? null
            : data;
    }

    function chaveDia(valor) {
        const data = criarData(valor);

        if (!data) return 'sem-data';

        return [
            data.getFullYear(),
            String(data.getMonth() + 1).padStart(2, '0'),
            String(data.getDate()).padStart(2, '0')
        ].join('-');
    }

    function tituloDia(valor) {
        const data = criarData(valor);

        if (!data) return 'Data não informada';

        const hoje = new Date();
        const ontem = new Date();

        ontem.setDate(hoje.getDate() - 1);

        const mesmaData = (a, b) =>
            a.getFullYear() === b.getFullYear() &&
            a.getMonth() === b.getMonth() &&
            a.getDate() === b.getDate();

        if (mesmaData(data, hoje)) {
            return 'Hoje';
        }

        if (mesmaData(data, ontem)) {
            return 'Ontem';
        }

        return data.toLocaleDateString(
            'pt-BR',
            {
                day: '2-digit',
                month: 'long',
                year: data.getFullYear() !== hoje.getFullYear()
                    ? 'numeric'
                    : undefined
            }
        );
    }

    function formatarHora(valor) {
        const data = criarData(valor);

        if (!data) return '--:--';

        return data.toLocaleTimeString(
            'pt-BR',
            {
                hour: '2-digit',
                minute: '2-digit'
            }
        );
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

    function decimal(valor) {
        return Number(valor || 0)
            .toFixed(2)
            .replace('.', ',');
    }

    const secoes = useMemo(() => {
        const mapa = new Map();

        sessoes.forEach(sessao => {
            const chave = chaveDia(
                sessao.finalizadoEm ||
                sessao.iniciadoEm
            );

            if (!mapa.has(chave)) {
                mapa.set(
                    chave,
                    {
                        title: tituloDia(
                            sessao.finalizadoEm ||
                            sessao.iniciadoEm
                        ),
                        data: []
                    }
                );
            }

            mapa.get(chave).data.push(sessao);
        });

        return Array.from(mapa.values());
    }, [sessoes]);

    function renderSessao({ item }) {
        return (
            <View
                style={[
                    styles.card,
                    {
                        backgroundColor:
                            theme.colors.surface,
                        borderColor:
                            theme.colors.outline
                    }
                ]}
            >
                <BookCover
                    uri={item.capa_url}
                    isbn={item.isbn}
                    titulo={item.titulo}
                    style={styles.cover}
                    iconSize={22}
                />

                <View style={styles.cardContent}>
                    <View style={styles.cardTop}>
                        <View style={styles.bookText}>
                            <Text
                                numberOfLines={1}
                                style={[
                                    styles.bookTitle,
                                    {
                                        color:
                                            theme.colors.text
                                    }
                                ]}
                            >
                                {item.titulo}
                            </Text>

                            <Text
                                numberOfLines={1}
                                style={[
                                    styles.bookAuthor,
                                    {
                                        color:
                                            theme.colors.textSecondary
                                    }
                                ]}
                            >
                                {item.autor || 'Autor não informado'}
                            </Text>
                        </View>

                        <Text
                            style={[
                                styles.time,
                                {
                                    color:
                                        theme.colors.textSecondary
                                }
                            ]}
                        >
                            {formatarHora(item.finalizadoEm)}
                        </Text>
                    </View>

                    <View
                        style={[
                            styles.pageAdvance,
                            {
                                backgroundColor:
                                    theme.colors.surfaceVariant
                            }
                        ]}
                    >
                        <Ionicons
                            name="bookmark-outline"
                            size={15}
                            color={theme.colors.primary}
                        />

                        <Text
                            style={[
                                styles.pageAdvanceText,
                                {
                                    color:
                                        theme.colors.text
                                }
                            ]}
                        >
                            Página {item.paginaInicial} → {item.paginaFinal}
                        </Text>
                    </View>

                    <View style={styles.stats}>
                        <View style={styles.stat}>
                            <Text
                                style={[
                                    styles.statValue,
                                    {
                                        color:
                                            theme.colors.text
                                    }
                                ]}
                            >
                                {item.paginasLidas}
                            </Text>

                            <Text
                                style={[
                                    styles.statLabel,
                                    {
                                        color:
                                            theme.colors.textSecondary
                                    }
                                ]}
                            >
                                páginas
                            </Text>
                        </View>

                        <View
                            style={[
                                styles.statDivider,
                                {
                                    backgroundColor:
                                        theme.colors.outline
                                }
                            ]}
                        />

                        <View style={styles.stat}>
                            <Text
                                style={[
                                    styles.statValue,
                                    {
                                        color:
                                            theme.colors.text
                                    }
                                ]}
                            >
                                {formatarTempo(item.duracaoSegundos)}
                            </Text>

                            <Text
                                style={[
                                    styles.statLabel,
                                    {
                                        color:
                                            theme.colors.textSecondary
                                    }
                                ]}
                            >
                                leitura
                            </Text>
                        </View>

                        <View
                            style={[
                                styles.statDivider,
                                {
                                    backgroundColor:
                                        theme.colors.outline
                                }
                            ]}
                        />

                        <View style={styles.stat}>
                            <Text
                                style={[
                                    styles.statValue,
                                    {
                                        color:
                                            theme.colors.text
                                    }
                                ]}
                            >
                                {decimal(item.paginasPorMinuto)}
                            </Text>

                            <Text
                                style={[
                                    styles.statLabel,
                                    {
                                        color:
                                            theme.colors.textSecondary
                                    }
                                ]}
                            >
                                pág/min
                            </Text>
                        </View>
                    </View>

                    {Number(item.tempoPausadoSegundos) > 0 && (
                        <View style={styles.pauseRow}>
                            <Ionicons
                                name="pause-circle-outline"
                                size={15}
                                color={theme.colors.textSecondary}
                            />

                            <Text
                                style={[
                                    styles.pauseText,
                                    {
                                        color:
                                            theme.colors.textSecondary
                                    }
                                ]}
                            >
                                {formatarTempo(item.tempoPausadoSegundos)} em pausa
                            </Text>
                        </View>
                    )}
                </View>
            </View>
        );
    }

    if (carregando) {
        return (
            <SafeAreaView
                style={[
                    styles.loading,
                    {
                        backgroundColor:
                            theme.colors.background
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
                    backgroundColor:
                        theme.colors.background
                }
            ]}
        >
            <View style={styles.header}>
                <Pressable
                    onPress={() => navigation.goBack()}
                    style={({ pressed }) => [
                        styles.headerButton,
                        {
                            backgroundColor:
                                theme.colors.surface,
                            opacity: pressed ? 0.7 : 1
                        }
                    ]}
                >
                    <Ionicons
                        name="chevron-back"
                        size={27}
                        color={theme.colors.text}
                    />
                </Pressable>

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
                        Histórico
                    </Text>

                    <Text
                        style={[
                            styles.subtitle,
                            {
                                color:
                                    theme.colors.textSecondary
                            }
                        ]}
                    >
                        {total} {total === 1 ? 'sessão' : 'sessões'}
                    </Text>
                </View>

                <View style={styles.headerSpace} />
            </View>

            {sessoes.length > 0 ? (
                <SectionList
                    sections={secoes}
                    keyExtractor={item => String(item.id)}
                    renderItem={renderSessao}
                    renderSectionHeader={({ section }) => (
                        <View
                            style={[
                                styles.sectionHeader,
                                {
                                    backgroundColor:
                                        theme.colors.background
                                }
                            ]}
                        >
                            <Text
                                style={[
                                    styles.sectionTitle,
                                    {
                                        color:
                                            theme.colors.text
                                    }
                                ]}
                            >
                                {section.title}
                            </Text>
                        </View>
                    )}
                    contentContainerStyle={styles.listContent}
                    showsVerticalScrollIndicator={false}
                    stickySectionHeadersEnabled={false}
                    ListFooterComponent={
                        temMais
                            ? (
                                <Button
                                    mode="outlined"
                                    onPress={carregarMais}
                                    loading={carregandoMais}
                                    disabled={carregandoMais}
                                    style={styles.moreButton}
                                >
                                    Carregar mais
                                </Button>
                            )
                            : <View style={styles.footerSpace} />
                    }
                />
            ) : (
                <View style={styles.empty}>
                    <View
                        style={[
                            styles.emptyIcon,
                            {
                                backgroundColor:
                                    theme.colors.surfaceVariant
                            }
                        ]}
                    >
                        <Ionicons
                            name="time-outline"
                            size={34}
                            color={theme.colors.primary}
                        />
                    </View>

                    <Text
                        style={[
                            styles.emptyTitle,
                            {
                                color: theme.colors.text
                            }
                        ]}
                    >
                        Nenhuma sessão ainda
                    </Text>

                    <Text
                        style={[
                            styles.emptyText,
                            {
                                color:
                                    theme.colors.textSecondary
                            }
                        ]}
                    >
                        As leituras que você finalizar aparecerão aqui.
                    </Text>
                </View>
            )}

            <Portal>
                <Dialog
                    visible={Boolean(erro)}
                    onDismiss={() => setErro('')}
                    style={{
                        backgroundColor:
                            theme.colors.surface
                    }}
                >
                    <Dialog.Title
                        style={{
                            color: theme.colors.text
                        }}
                    >
                        Não foi possível carregar o histórico
                    </Dialog.Title>

                    <Dialog.Content>
                        <Text
                            style={{
                                color:
                                    theme.colors.textSecondary
                            }}
                        >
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

    header: {
        height: 72,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 20
    },

    headerButton: {
        width: 48,
        height: 48,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center'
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

    subtitle: {
        fontSize: 11,
        marginTop: 2
    },

    listContent: {
        paddingHorizontal: 20,
        paddingBottom: 40
    },

    sectionHeader: {
        paddingTop: 17,
        paddingBottom: 9
    },

    sectionTitle: {
        fontSize: 18,
        fontWeight: '700'
    },

    card: {
        flexDirection: 'row',
        borderWidth: 1,
        borderRadius: 23,
        padding: 13,
        marginBottom: 11
    },

    cover: {
        width: 68,
        height: 102,
        borderRadius: 8,
        overflow: 'hidden'
    },

    cardContent: {
        flex: 1,
        marginLeft: 13
    },

    cardTop: {
        flexDirection: 'row',
        alignItems: 'flex-start'
    },

    bookText: {
        flex: 1,
        paddingRight: 8
    },

    bookTitle: {
        fontSize: 15,
        fontWeight: '700'
    },

    bookAuthor: {
        fontSize: 10,
        marginTop: 3
    },

    time: {
        fontSize: 10,
        fontWeight: '600'
    },

    pageAdvance: {
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        borderRadius: 10,
        paddingHorizontal: 8,
        paddingVertical: 5,
        marginTop: 9
    },

    pageAdvanceText: {
        fontSize: 10,
        fontWeight: '600'
    },

    stats: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 12
    },

    stat: {
        flex: 1
    },

    statDivider: {
        width: 1,
        height: 27,
        marginHorizontal: 6
    },

    statValue: {
        fontSize: 12,
        fontWeight: '800'
    },

    statLabel: {
        fontSize: 8,
        marginTop: 1
    },

    pauseRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        marginTop: 8
    },

    pauseText: {
        fontSize: 9
    },

    moreButton: {
        marginTop: 8,
        borderRadius: 17
    },

    footerSpace: {
        height: 20
    },

    empty: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 35,
        paddingBottom: 80
    },

    emptyIcon: {
        width: 72,
        height: 72,
        borderRadius: 25,
        alignItems: 'center',
        justifyContent: 'center'
    },

    emptyTitle: {
        fontSize: 18,
        fontWeight: '700',
        marginTop: 16
    },

    emptyText: {
        fontSize: 12,
        textAlign: 'center',
        marginTop: 6,
        lineHeight: 18
    }
});