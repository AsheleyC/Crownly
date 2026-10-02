import React, {
    useCallback,
    useState
} from 'react';

import {
    Alert,
    Pressable,
    ScrollView,
    Share,
    StyleSheet,
    View
} from 'react-native';

import {
    SafeAreaView
} from 'react-native-safe-area-context';

import {
    ActivityIndicator,
    Text,
    useTheme
} from 'react-native-paper';

import {
    Ionicons
} from '@expo/vector-icons';

import {
    useFocusEffect
} from '@react-navigation/native';

import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import BookCover from '../components/BookCover';

export default function DetalhesLivroScreen({
    route,
    navigation
}) {
    const theme = useTheme();
    const { token } = useAuth();

    const { livroId } = route.params;

    const [livro, setLivro] = useState(null);
    const [carregando, setCarregando] =
        useState(true);

    const [erro, setErro] = useState('');
    const [aba, setAba] = useState('sobre');
    const [menuAberto, setMenuAberto] =
        useState(false);

    useFocusEffect(
        useCallback(() => {
            carregar();
        }, [livroId, token])
    );

    async function carregar() {
        try {
            setErro('');
            setCarregando(true);

            const dados = await api(
                `/livros/${livroId}/detalhes`,
                {
                    headers: {
                        Authorization:
                            `Bearer ${token}`
                    }
                }
            );

            setLivro(dados);
        } catch (error) {
            setErro(error.message);
        } finally {
            setCarregando(false);
        }
    }

    function progresso() {
        if (
            !livro?.total_paginas ||
            Number(livro.total_paginas) <= 0
        ) {
            return 0;
        }

        return Math.min(
            Math.round(
                (
                    Number(livro.pagina_atual) /
                    Number(livro.total_paginas)
                ) * 100
            ),
            100
        );
    }

    function formatarTempo(segundos) {
        const valor = Number(segundos) || 0;

        const horas = Math.floor(
            valor / 3600
        );

        const minutos = Math.floor(
            (valor % 3600) / 60
        );

        if (!horas) {
            return `${minutos} min`;
        }

        return `${horas}h ${minutos}min`;
    }

    function paginasPorMinuto() {
        const segundos = Number(
            livro?.tempo_total_segundos
        );

        const paginas = Number(
            livro?.paginas_lidas_sessoes
        );

        if (
            !segundos ||
            !paginas
        ) {
            return '—';
        }

        const minutos = segundos / 60;

        return (
            paginas / minutos
        ).toFixed(2);
    }

    async function compartilhar() {
        if (!livro) return;

        await Share.share({
            message:
                `${livro.titulo}` +
                `${livro.autor ? ` — ${livro.autor}` : ''}`
        });

        setMenuAberto(false);
    }

    function confirmarRemocao() {
        setMenuAberto(false);

        Alert.alert(
            'Remover da biblioteca',
            `Deseja remover "${livro.titulo}" da sua biblioteca?`,
            [
                {
                    text: 'Cancelar',
                    style: 'cancel'
                },
                {
                    text: 'Remover',
                    style: 'destructive',
                    onPress: remover
                }
            ]
        );
    }

    async function remover() {
        try {
            await api(
                `/livros/${livroId}/biblioteca`,
                {
                    method: 'DELETE',
                    headers: {
                        Authorization:
                            `Bearer ${token}`
                    }
                }
            );

            navigation.goBack();
        } catch (error) {
            setErro(error.message);
        }
    }

    function abrirLeitura() {
        navigation.navigate(
            'Tabs',
            {
                screen: 'Ler',
                params: {
                    livroId
                }
            }
        );
    }

    function renderEstrelas() {
        const nota =
            Number(livro?.nota) || 0;

        const arredondada =
            Math.round(nota);

        return (
            <View style={styles.stars}>
                {[1, 2, 3, 4, 5].map(
                    estrela => (
                        <Ionicons
                            key={estrela}
                            name={
                                estrela <= arredondada
                                    ? 'star'
                                    : 'star-outline'
                            }
                            size={31}
                            color={
                                estrela <= arredondada
                                    ? theme.colors.secondary
                                    : theme.colors.textSecondary
                            }
                        />
                    )
                )}
            </View>
        );
    }

    function renderSobre() {
        return (
            <View style={styles.tabContent}>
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
                    <Text
                        style={[
                            styles.cardLabel,
                            {
                                color:
                                    theme.colors.textSecondary
                            }
                        ]}
                    >
                        SINOPSE
                    </Text>

                    <Text
                        style={[
                            styles.description,
                            {
                                color: theme.colors.text
                            }
                        ]}
                    >
                        {livro.descricao ||
                            'Ainda não temos uma sinopse cadastrada para este livro.'}
                    </Text>
                </View>

                <View style={styles.infoRow}>
                    <View
                        style={[
                            styles.infoCard,
                            {
                                backgroundColor:
                                    theme.colors.surface,
                                borderColor:
                                    theme.colors.outline
                            }
                        ]}
                    >
                        <Ionicons
                            name="document-text-outline"
                            size={25}
                            color={theme.colors.primary}
                        />

                        <Text
                            style={[
                                styles.infoLabel,
                                {
                                    color:
                                        theme.colors.textSecondary
                                }
                            ]}
                        >
                            Total de páginas
                        </Text>

                        <Text
                            style={[
                                styles.infoValue,
                                {
                                    color: theme.colors.text
                                }
                            ]}
                        >
                            {livro.total_paginas || '—'}
                        </Text>
                    </View>

                    <View
                        style={[
                            styles.infoCard,
                            {
                                backgroundColor:
                                    theme.colors.surface,
                                borderColor:
                                    theme.colors.outline
                            }
                        ]}
                    >
                        <Ionicons
                            name="star-outline"
                            size={26}
                            color={theme.colors.secondary}
                        />

                        <Text
                            style={[
                                styles.infoLabel,
                                {
                                    color:
                                        theme.colors.textSecondary
                                }
                            ]}
                        >
                            Sua avaliação
                        </Text>

                        <Text
                            style={[
                                styles.infoValue,
                                {
                                    color: theme.colors.text
                                }
                            ]}
                        >
                            {livro.nota || '—'}
                        </Text>
                    </View>
                </View>

                {!!livro.editora && (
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
                        <Text
                            style={[
                                styles.metadata,
                                { color: theme.colors.text }
                            ]}
                        >
                            Editora: {livro.editora}
                        </Text>

                        {!!livro.ano_publicacao && (
                            <Text
                                style={[
                                    styles.metadata,
                                    {
                                        color:
                                            theme.colors.textSecondary
                                    }
                                ]}
                            >
                                Publicação: {livro.ano_publicacao}
                            </Text>
                        )}

                        {!!livro.genero && (
                            <Text
                                style={[
                                    styles.metadata,
                                    {
                                        color:
                                            theme.colors.textSecondary
                                    }
                                ]}
                            >
                                Gênero: {livro.genero}
                            </Text>
                        )}

                        {!!livro.isbn && (
                            <Text
                                style={[
                                    styles.metadata,
                                    {
                                        color:
                                            theme.colors.textSecondary
                                    }
                                ]}
                            >
                                ISBN: {livro.isbn}
                            </Text>
                        )}
                    </View>
                )}
            </View>
        );
    }

    function renderInsights() {
        return (
            <View style={styles.tabContent}>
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
                    <View style={styles.cardHeader}>
                        <Text
                            style={[
                                styles.cardLabel,
                                {
                                    color:
                                        theme.colors.textSecondary
                                }
                            ]}
                        >
                            PROGRESSO
                        </Text>

                        <Text
                            style={[
                                styles.progressNumber,
                                {
                                    color: theme.colors.text
                                }
                            ]}
                        >
                            {progresso()}%
                        </Text>
                    </View>

                    <View
                        style={[
                            styles.progressTrack,
                            {
                                backgroundColor:
                                    theme.colors.surfaceVariant
                            }
                        ]}
                    >
                        <View
                            style={[
                                styles.progressFill,
                                {
                                    width: `${progresso()}%`,
                                    backgroundColor:
                                        theme.colors.primary
                                }
                            ]}
                        />
                    </View>

                    <Text
                        style={[
                            styles.progressDescription,
                            {
                                color:
                                    theme.colors.textSecondary
                            }
                        ]}
                    >
                        {livro.status === 'lido'
                            ? 'Concluído'
                            : `${livro.pagina_atual || 0} de ${livro.total_paginas || '?'} páginas`}
                    </Text>
                </View>

                <View style={styles.statsGrid}>
                    <StatCard
                        icon="calendar-outline"
                        titulo="Dias para terminar"
                        valor={
                            livro.dias_para_terminar ||
                            '—'
                        }
                        theme={theme}
                    />

                    <StatCard
                        icon="repeat-outline"
                        titulo="Total de sessões"
                        valor={livro.total_sessoes}
                        theme={theme}
                    />

                    <StatCard
                        icon="time-outline"
                        titulo="Tempo de leitura"
                        valor={formatarTempo(
                            livro.tempo_total_segundos
                        )}
                        theme={theme}
                    />

                    <StatCard
                        icon="speedometer-outline"
                        titulo="Páginas / minuto"
                        valor={paginasPorMinuto()}
                        theme={theme}
                    />
                </View>
            </View>
        );
    }

    function renderAvaliacao() {
        return (
            <View style={styles.tabContent}>
                <View
                    style={[
                        styles.card,
                        styles.ratingCard,
                        {
                            backgroundColor:
                                theme.colors.surface,
                            borderColor:
                                theme.colors.outline
                        }
                    ]}
                >
                    <Text
                        variant="titleLarge"
                        style={[
                            styles.ratingTitle,
                            {
                                color: theme.colors.text
                            }
                        ]}
                    >
                        Sua avaliação
                    </Text>

                    {renderEstrelas()}

                    <Text
                        style={[
                            styles.ratingDescription,
                            {
                                color:
                                    theme.colors.textSecondary
                            }
                        ]}
                    >
                        {livro.nota
                            ? `${livro.nota} de 5`
                            : 'Você ainda não avaliou este livro.'}
                    </Text>
                </View>
            </View>
        );
    }

    if (carregando) {
        return (
            <SafeAreaView
                style={[
                    styles.loadingScreen,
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

    if (!livro) {
        return (
            <SafeAreaView
                style={[
                    styles.loadingScreen,
                    {
                        backgroundColor:
                            theme.colors.background
                    }
                ]}
            >
                <Text
                    style={{
                        color: theme.colors.error
                    }}
                >
                    {erro ||
                        'Livro não encontrado.'}
                </Text>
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
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.content}
            >
                <View style={styles.topBar}>
                    <Pressable
                        onPress={() =>
                            navigation.goBack()
                        }
                        style={[
                            styles.circleButton,
                            {
                                backgroundColor:
                                    theme.colors.surface
                            }
                        ]}
                    >
                        <Ionicons
                            name="chevron-back"
                            size={29}
                            color={theme.colors.text}
                        />
                    </Pressable>

                    <Pressable
                        onPress={() =>
                            setMenuAberto(!menuAberto)
                        }
                        style={[
                            styles.circleButton,
                            {
                                backgroundColor:
                                    theme.colors.surface
                            }
                        ]}
                    >
                        <Ionicons
                            name="ellipsis-vertical"
                            size={26}
                            color={theme.colors.text}
                        />
                    </Pressable>

                    {menuAberto && (
                        <View
                            style={[
                                styles.menu,
                                {
                                    backgroundColor:
                                        theme.colors.surface,
                                    borderColor:
                                        theme.colors.outline
                                }
                            ]}
                        >
                            <Pressable
                                onPress={compartilhar}
                                style={styles.menuItem}
                            >
                                <Ionicons
                                    name="share-social-outline"
                                    size={22}
                                    color={theme.colors.text}
                                />

                                <Text
                                    style={[
                                        styles.menuText,
                                        {
                                            color:
                                                theme.colors.text
                                        }
                                    ]}
                                >
                                    Compartilhar livro
                                </Text>
                            </Pressable>

                            <Pressable
                                onPress={() => {
                                    setMenuAberto(false);

                                    navigation.navigate(
                                        'ArrumarEstante'
                                    );
                                }}
                                style={styles.menuItem}
                            >
                                <Ionicons
                                    name="albums-outline"
                                    size={22}
                                    color={theme.colors.text}
                                />

                                <Text
                                    style={[
                                        styles.menuText,
                                        {
                                            color:
                                                theme.colors.text
                                        }
                                    ]}
                                >
                                    Organizar na estante
                                </Text>
                            </Pressable>

                            <Pressable
                                onPress={confirmarRemocao}
                                style={styles.menuItem}
                            >
                                <Ionicons
                                    name="trash-outline"
                                    size={22}
                                    color={theme.colors.error}
                                />

                                <Text
                                    style={[
                                        styles.menuText,
                                        {
                                            color:
                                                theme.colors.error
                                        }
                                    ]}
                                >
                                    Remover da biblioteca
                                </Text>
                            </Pressable>
                        </View>
                    )}
                </View>

                <View style={styles.hero}>
                    <BookCover
                        uri={livro.capa_url}
                        isbn={livro.isbn}
                        titulo={livro.titulo}
                        style={styles.cover}
                        iconSize={42}
                    />

                    {renderEstrelas()}

                    <Text
                        variant="headlineMedium"
                        style={[
                            styles.bookTitle,
                            {
                                color: theme.colors.text
                            }
                        ]}
                    >
                        {livro.titulo}
                    </Text>

                    <Text
                        variant="titleMedium"
                        style={[
                            styles.author,
                            {
                                color:
                                    theme.colors.textSecondary
                            }
                        ]}
                    >
                        {livro.autor ||
                            'Autor não informado'}
                    </Text>

                    {!!livro.total_paginas && (
                        <>
                            <View
                                style={[
                                    styles.mainProgressTrack,
                                    {
                                        backgroundColor:
                                            theme.colors.surfaceVariant
                                    }
                                ]}
                            >
                                <View
                                    style={[
                                        styles.mainProgressFill,
                                        {
                                            width:
                                                `${progresso()}%`,
                                            backgroundColor:
                                                theme.colors.primary
                                        }
                                    ]}
                                />
                            </View>

                            <Text
                                style={[
                                    styles.pageProgress,
                                    {
                                        color:
                                            theme.colors.textSecondary
                                    }
                                ]}
                            >
                                {livro.pagina_atual || 0} /{' '}
                                {livro.total_paginas} páginas
                                {' · '}
                                {progresso()}% completo
                            </Text>
                        </>
                    )}
                </View>

                <View style={styles.tabs}>
                    {[
                        [
                            'sobre',
                            'book-outline',
                            'Sobre'
                        ],
                        [
                            'insights',
                            'bulb-outline',
                            'Insights'
                        ],
                        [
                            'avaliacao',
                            'star-outline',
                            'Avaliação'
                        ]
                    ].map(
                        ([id, icon, label]) => {
                            const selecionada =
                                aba === id;

                            return (
                                <Pressable
                                    key={id}
                                    onPress={() =>
                                        setAba(id)
                                    }
                                    style={[
                                        styles.tab,
                                        selecionada && {
                                            backgroundColor:
                                                theme.colors.surface
                                        }
                                    ]}
                                >
                                    <Ionicons
                                        name={icon}
                                        size={21}
                                        color={
                                            selecionada
                                                ? theme.colors.primary
                                                : theme.colors.textSecondary
                                        }
                                    />

                                    <Text
                                        style={{
                                            color:
                                                selecionada
                                                    ? theme.colors.text
                                                    : theme.colors.textSecondary,
                                            fontWeight:
                                                selecionada
                                                    ? '700'
                                                    : '500'
                                        }}
                                    >
                                        {label}
                                    </Text>
                                </Pressable>
                            );
                        }
                    )}
                </View>

                {aba === 'sobre' &&
                    renderSobre()}

                {aba === 'insights' &&
                    renderInsights()}

                {aba === 'avaliacao' &&
                    renderAvaliacao()}

                {!!erro && (
                    <View
                        style={[
                            styles.errorBox,
                            {
                                backgroundColor:
                                    `${theme.colors.error}12`
                            }
                        ]}
                    >
                        <Text
                            style={{
                                color:
                                    theme.colors.error
                            }}
                        >
                            {erro}
                        </Text>
                    </View>
                )}
            </ScrollView>

            <View
                style={[
                    styles.bottomActions,
                    {
                        backgroundColor:
                            theme.colors.background,
                        borderColor:
                            theme.colors.outline
                    }
                ]}
            >
                <Pressable
                    onPress={() =>
                        navigation.navigate(
                            'ArrumarEstante'
                        )
                    }
                    style={[
                        styles.secondaryButton,
                        {
                            borderColor:
                                theme.colors.primary
                        }
                    ]}
                >
                    <Ionicons
                        name="bookmark-outline"
                        size={20}
                        color={theme.colors.primary}
                    />

                    <Text
                        style={[
                            styles.secondaryButtonText,
                            {
                                color:
                                    theme.colors.primary
                            }
                        ]}
                    >
                        Organizar estante
                    </Text>
                </Pressable>

                <Pressable
                    onPress={abrirLeitura}
                    style={[
                        styles.primaryButton,
                        {
                            backgroundColor:
                                theme.colors.primary
                        }
                    ]}
                >
                    <Ionicons
                        name="play"
                        size={19}
                        color={theme.colors.onPrimary}
                    />

                    <Text
                        style={[
                            styles.primaryButtonText,
                            {
                                color:
                                    theme.colors.onPrimary
                            }
                        ]}
                    >
                        {livro.status === 'lido'
                            ? 'Ler novamente'
                            : 'Começar'}
                    </Text>
                </Pressable>
            </View>
        </SafeAreaView>
    );
}

function StatCard({
    icon,
    titulo,
    valor,
    theme
}) {
    return (
        <View
            style={[
                styles.statCard,
                {
                    backgroundColor:
                        theme.colors.surface,
                    borderColor:
                        theme.colors.outline
                }
            ]}
        >
            <Ionicons
                name={icon}
                size={26}
                color={theme.colors.primary}
            />

            <Text
                style={[
                    styles.statTitle,
                    {
                        color:
                            theme.colors.textSecondary
                    }
                ]}
            >
                {titulo}
            </Text>

            <Text
                style={[
                    styles.statValue,
                    {
                        color: theme.colors.text
                    }
                ]}
            >
                {valor}
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1
    },

    loadingScreen: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center'
    },

    content: {
        paddingBottom: 130
    },

    topBar: {
        paddingHorizontal: 22,
        paddingTop: 10,
        flexDirection: 'row',
        justifyContent: 'space-between',
        zIndex: 20
    },

    circleButton: {
        width: 52,
        height: 52,
        borderRadius: 21,
        alignItems: 'center',
        justifyContent: 'center'
    },

    menu: {
        position: 'absolute',
        top: 70,
        right: 22,
        width: 245,
        borderWidth: 1,
        borderRadius: 22,
        paddingVertical: 8,
        elevation: 8,
        zIndex: 30
    },

    menuItem: {
        minHeight: 55,
        paddingHorizontal: 17,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12
    },

    menuText: {
        fontSize: 15,
        fontWeight: '600'
    },

    hero: {
        alignItems: 'center',
        paddingHorizontal: 28,
        marginTop: 10
    },

    cover: {
        width: 176,
        height: 264,
        borderRadius: 15,
        overflow: 'hidden'
    },

    stars: {
        flexDirection: 'row',
        gap: 6,
        marginTop: 22
    },

    bookTitle: {
        textAlign: 'center',
        fontWeight: '700',
        marginTop: 22
    },

    author: {
        textAlign: 'center',
        marginTop: 7
    },

    mainProgressTrack: {
        width: '78%',
        height: 11,
        borderRadius: 7,
        overflow: 'hidden',
        marginTop: 28
    },

    mainProgressFill: {
        height: '100%',
        borderRadius: 7
    },

    pageProgress: {
        marginTop: 11,
        fontSize: 14,
        fontWeight: '600'
    },

    tabs: {
        flexDirection: 'row',
        marginHorizontal: 22,
        marginTop: 30,
        gap: 5
    },

    tab: {
        flex: 1,
        minHeight: 50,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 7
    },

    tabContent: {
        paddingHorizontal: 22,
        paddingTop: 22
    },

    card: {
        borderWidth: 1,
        borderRadius: 22,
        padding: 20,
        marginBottom: 18
    },

    cardLabel: {
        fontSize: 12,
        fontWeight: '800'
    },

    description: {
        marginTop: 16,
        lineHeight: 24,
        fontSize: 15
    },

    infoRow: {
        flexDirection: 'row',
        gap: 13,
        marginBottom: 18
    },

    infoCard: {
        flex: 1,
        minHeight: 145,
        borderWidth: 1,
        borderRadius: 22,
        padding: 17
    },

    infoLabel: {
        marginTop: 15,
        fontSize: 12
    },

    infoValue: {
        marginTop: 9,
        fontSize: 28,
        fontWeight: '700'
    },

    metadata: {
        fontSize: 14,
        marginVertical: 4
    },

    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center'
    },

    progressNumber: {
        fontSize: 25,
        fontWeight: '700'
    },

    progressTrack: {
        height: 12,
        borderRadius: 10,
        overflow: 'hidden',
        marginTop: 18
    },

    progressFill: {
        height: '100%',
        borderRadius: 10
    },

    progressDescription: {
        marginTop: 18
    },

    statsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        gap: 13
    },

    statCard: {
        width: '48%',
        minHeight: 160,
        borderWidth: 1,
        borderRadius: 22,
        padding: 18
    },

    statTitle: {
        fontSize: 12,
        marginTop: 14
    },

    statValue: {
        fontSize: 25,
        fontWeight: '700',
        marginTop: 9
    },

    ratingCard: {
        alignItems: 'center',
        paddingVertical: 30
    },

    ratingTitle: {
        fontWeight: '700'
    },

    ratingDescription: {
        marginTop: 15
    },

    errorBox: {
        marginHorizontal: 22,
        marginTop: 10,
        padding: 14,
        borderRadius: 15
    },

    bottomActions: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        flexDirection: 'row',
        gap: 10,
        paddingHorizontal: 18,
        paddingTop: 12,
        paddingBottom: 18,
        borderTopWidth: 1
    },

    secondaryButton: {
        flex: 1.15,
        height: 58,
        borderWidth: 1.5,
        borderRadius: 19,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8
    },

    secondaryButtonText: {
        fontWeight: '700'
    },

    primaryButton: {
        flex: 1,
        height: 58,
        borderRadius: 19,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8
    },

    primaryButtonText: {
        fontWeight: '700'
    }
});