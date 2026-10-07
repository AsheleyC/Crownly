import React, { useCallback, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Avatar, Button, Dialog, Portal, Text, useTheme } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import BookCover from '../components/BookCover';

export default function HomeScreen({ navigation }) {
    const theme = useTheme();
    const { usuario, token } = useAuth();

    const dadosCarregadosRef = useRef(false);

    const [dados, setDados] = useState(null);
    const [carregando, setCarregando] = useState(true);
    const [atualizando, setAtualizando] = useState(false);
    const [erro, setErro] = useState('');

    useFocusEffect(
        useCallback(() => {
            carregar();
        }, [token])
    );

    async function carregar(refresh = false) {
        if (!token) return;

        try {
            if (refresh) {
                setAtualizando(true);
            } else if (!dadosCarregadosRef.current) {
                setCarregando(true);
            }

            const resposta = await api('/home/resumo', {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            dadosCarregadosRef.current = true;
            setDados(resposta);
            setErro('');
        } catch (error) {
            console.log('Erro ao atualizar Home:', error);

            if (!dadosCarregadosRef.current) {
                setErro(
                    error?.message ||
                    'Não foi possível carregar sua Home.'
                );
            }
        } finally {
            setCarregando(false);
            setAtualizando(false);
        }
    }

    function primeiroNome() {
        const nome = String(usuario?.nome || '').trim();

        if (!nome) return 'Leitor';

        return nome.split(/\s+/)[0];
    }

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

    function saudacao() {
        const hora = new Date().getHours();

        if (hora < 12) return 'Bom dia';
        if (hora < 18) return 'Boa tarde';

        return 'Boa noite';
    }

    function formatarTempo(segundos) {
        const total = Number(segundos) || 0;
        const horas = Math.floor(total / 3600);
        const minutos = Math.floor((total % 3600) / 60);

        if (!horas) {
            return `${minutos} min`;
        }

        if (!minutos) {
            return `${horas}h`;
        }

        return `${horas}h ${minutos}min`;
    }

    function progressoLivro(livro) {
        const paginaAtual = Number(livro?.pagina_atual) || 0;
        const totalPaginas = Number(livro?.total_paginas) || 0;

        if (!totalPaginas) return 0;

        return Math.min(
            Math.round(
                (paginaAtual / totalPaginas) * 100
            ),
            100
        );
    }

    const metaMinutos = Number(dados?.metaMinutos) || 40;
    const tempoHojeSegundos = Number(dados?.tempoHojeSegundos) || 0;
    const minutosHoje = Math.floor(tempoHojeSegundos / 60);

    const progressoMeta = Math.min(
        (tempoHojeSegundos / Math.max(metaMinutos * 60, 1)) * 100,
        100
    );

    const livroAtual = dados?.livroAtual || null;
    const progressoAtual = progressoLivro(livroAtual);
    const sessoesSemana = Number(dados?.sessoesSemana) || 0;
    const paginasSemana = Number(dados?.paginasSemana) || 0;

    const mediaPaginasSessao =
        sessoesSemana > 0
            ? Math.round(paginasSemana / sessoesSemana)
            : 0;

    if (carregando && !dados) {
        return (
            <SafeAreaView
                style={[
                    styles.loadingScreen,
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
                refreshControl={
                    <RefreshControl
                        refreshing={atualizando}
                        onRefresh={() => carregar(true)}
                        tintColor={theme.colors.primary}
                        colors={[theme.colors.primary]}
                    />
                }
            >
                <View style={styles.header}>
                    <View style={styles.headerText}>
                        <Text
                            style={[
                                styles.greeting,
                                {
                                    color: theme.colors.textSecondary
                                }
                            ]}
                        >
                            {saudacao()},
                        </Text>

                        <Text
                            style={[
                                styles.userName,
                                {
                                    color: theme.colors.text
                                }
                            ]}
                        >
                            {primeiroNome()}
                        </Text>
                    </View>

                    <Pressable
                        onPress={() =>
                            navigation.navigate('Perfil')
                        }
                        style={({ pressed }) => [
                            styles.avatarButton,
                            {
                                opacity: pressed ? 0.7 : 1
                            }
                        ]}
                    >
                        {usuario?.foto_url ? (
                            <Avatar.Image
                                size={46}
                                source={{
                                    uri: usuario.foto_url
                                }}
                            />
                        ) : (
                            <Avatar.Text
                                size={46}
                                label={iniciais()}
                                style={{
                                    backgroundColor:
                                        theme.colors.surfaceVariant
                                }}
                                color={theme.colors.primary}
                            />
                        )}
                    </Pressable>
                </View>

                <View
                    style={[
                        styles.goalCard,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.outline
                        }
                    ]}
                >
                    <View style={styles.goalTop}>
                        <View
                            style={[
                                styles.goalIcon,
                                {
                                    backgroundColor:
                                        theme.colors.surfaceVariant
                                }
                            ]}
                        >
                            <Ionicons
                                name="time-outline"
                                size={26}
                                color={theme.colors.primary}
                            />
                        </View>

                        <View style={styles.goalTitleArea}>
                            <Text
                                style={[
                                    styles.goalLabel,
                                    {
                                        color:
                                            theme.colors.textSecondary
                                    }
                                ]}
                            >
                                META DE HOJE
                            </Text>

                            <Text
                                style={[
                                    styles.goalValue,
                                    {
                                        color: theme.colors.text
                                    }
                                ]}
                            >
                                {minutosHoje} de {metaMinutos} min
                            </Text>
                        </View>

                        <Text
                            style={[
                                styles.goalPercent,
                                {
                                    color: theme.colors.primary
                                }
                            ]}
                        >
                            {Math.round(progressoMeta)}%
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
                                    width: `${progressoMeta}%`,
                                    backgroundColor:
                                        theme.colors.primary
                                }
                            ]}
                        />
                    </View>

                    <Text
                        style={[
                            styles.goalMessage,
                            {
                                color:
                                    theme.colors.textSecondary
                            }
                        ]}
                    >
                        {progressoMeta >= 100
                            ? 'Meta diária concluída.'
                            : 'Um pouco de leitura já faz o dia contar.'}
                    </Text>
                </View>

                <View style={styles.quickCards}>
                    <Pressable
                        onPress={() =>
                            navigation.navigate('CalendarioLeitura')
                        }
                        style={({ pressed }) => [
                            styles.quickCard,
                            {
                                backgroundColor:
                                    theme.colors.surface,
                                borderColor:
                                    theme.colors.outline,
                                opacity: pressed ? 0.75 : 1
                            }
                        ]}
                    >
                        <View
                            style={[
                                styles.quickIcon,
                                {
                                    backgroundColor:
                                        theme.colors.surfaceVariant
                                }
                            ]}
                        >
                            <Ionicons
                                name="flame-outline"
                                size={23}
                                color={theme.colors.secondary}
                            />
                        </View>

                        <Text
                            style={[
                                styles.quickValue,
                                {
                                    color: theme.colors.text
                                }
                            ]}
                        >
                            {Number(dados?.ofensivaAtual) || 0}
                        </Text>

                        <Text
                            style={[
                                styles.quickLabel,
                                {
                                    color:
                                        theme.colors.textSecondary
                                }
                            ]}
                        >
                            dias seguidos
                        </Text>
                    </Pressable>

                    <View
                        style={[
                            styles.quickCard,
                            {
                                backgroundColor:
                                    theme.colors.surface,
                                borderColor:
                                    theme.colors.outline
                            }
                        ]}
                    >
                        <View
                            style={[
                                styles.quickIcon,
                                {
                                    backgroundColor:
                                        theme.colors.surfaceVariant
                                }
                            ]}
                        >
                            <Ionicons
                                name="reader-outline"
                                size={23}
                                color={theme.colors.primary}
                            />
                        </View>

                        <Text
                            style={[
                                styles.quickValue,
                                {
                                    color: theme.colors.text
                                }
                            ]}
                        >
                            {paginasSemana}
                        </Text>

                        <Text
                            style={[
                                styles.quickLabel,
                                {
                                    color:
                                        theme.colors.textSecondary
                                }
                            ]}
                        >
                            páginas esta semana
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
                        Continue lendo
                    </Text>

                    {livroAtual && (
                        <Pressable
                            onPress={() =>
                                navigation.navigate('Ler')
                            }
                        >
                            <Text
                                style={[
                                    styles.sectionAction,
                                    {
                                        color: theme.colors.primary
                                    }
                                ]}
                            >
                                Abrir leitura
                            </Text>
                        </Pressable>
                    )}
                </View>

                {livroAtual ? (
                    <View
                        style={[
                            styles.currentBookCard,
                            {
                                backgroundColor:
                                    theme.colors.surface,
                                borderColor:
                                    theme.colors.outline
                            }
                        ]}
                    >
                        <Pressable
                            onPress={() =>
                                navigation.navigate(
                                    'DetalhesLivro',
                                    {
                                        livroId:
                                            livroAtual.livro_id
                                    }
                                )
                            }
                            style={styles.currentBookContent}
                        >
                            <BookCover
                                uri={livroAtual.capa_url}
                                isbn={livroAtual.isbn}
                                titulo={livroAtual.titulo}
                                style={styles.currentCover}
                                iconSize={27}
                            />

                            <View style={styles.currentBookInfo}>
                                <Text
                                    numberOfLines={2}
                                    style={[
                                        styles.currentBookTitle,
                                        {
                                            color:
                                                theme.colors.text
                                        }
                                    ]}
                                >
                                    {livroAtual.titulo}
                                </Text>

                                <Text
                                    numberOfLines={1}
                                    style={[
                                        styles.currentBookAuthor,
                                        {
                                            color:
                                                theme.colors.textSecondary
                                        }
                                    ]}
                                >
                                    {livroAtual.autor ||
                                        'Autor não informado'}
                                </Text>

                                <View
                                    style={
                                        styles.currentProgressHeader
                                    }
                                >
                                    <Text
                                        style={[
                                            styles.currentPage,
                                            {
                                                color:
                                                    theme.colors.textSecondary
                                            }
                                        ]}
                                    >
                                        Página {livroAtual.pagina_atual || 0}
                                        {livroAtual.total_paginas
                                            ? ` de ${livroAtual.total_paginas}`
                                            : ''}
                                    </Text>

                                    <Text
                                        style={[
                                            styles.currentPercent,
                                            {
                                                color:
                                                    theme.colors.primary
                                            }
                                        ]}
                                    >
                                        {progressoAtual}%
                                    </Text>
                                </View>

                                <View
                                    style={[
                                        styles.bookTrack,
                                        {
                                            backgroundColor:
                                                theme.colors.surfaceVariant
                                        }
                                    ]}
                                >
                                    <View
                                        style={[
                                            styles.bookFill,
                                            {
                                                width: `${progressoAtual}%`,
                                                backgroundColor:
                                                    theme.colors.primary
                                            }
                                        ]}
                                    />
                                </View>
                            </View>
                        </Pressable>

                        <Pressable
                            onPress={() =>
                                navigation.navigate('Ler')
                            }
                            style={({ pressed }) => [
                                styles.readButton,
                                {
                                    backgroundColor:
                                        dados?.sessaoAtiva
                                            ? theme.colors.secondary
                                            : theme.colors.primary,
                                    opacity: pressed ? 0.8 : 1
                                }
                            ]}
                        >
                            <Ionicons
                                name={
                                    dados?.sessaoAtiva
                                        ? 'play-circle-outline'
                                        : 'book-outline'
                                }
                                size={20}
                                color={
                                    dados?.sessaoAtiva
                                        ? theme.colors.onSecondary
                                        : theme.colors.onPrimary
                                }
                            />

                            <Text
                                style={[
                                    styles.readButtonText,
                                    {
                                        color:
                                            dados?.sessaoAtiva
                                                ? theme.colors.onSecondary
                                                : theme.colors.onPrimary
                                    }
                                ]}
                            >
                                {dados?.sessaoAtiva
                                    ? 'Voltar para sessão'
                                    : 'Continuar leitura'}
                            </Text>
                        </Pressable>
                    </View>
                ) : (
                    <View
                        style={[
                            styles.emptyReading,
                            {
                                backgroundColor:
                                    theme.colors.surface,
                                borderColor:
                                    theme.colors.outline
                            }
                        ]}
                    >
                        <View
                            style={[
                                styles.emptyReadingIcon,
                                {
                                    backgroundColor:
                                        theme.colors.surfaceVariant
                                }
                            ]}
                        >
                            <Ionicons
                                name="book-outline"
                                size={29}
                                color={theme.colors.primary}
                            />
                        </View>

                        <View style={styles.emptyReadingText}>
                            <Text
                                style={[
                                    styles.emptyReadingTitle,
                                    {
                                        color: theme.colors.text
                                    }
                                ]}
                            >
                                Nenhum livro em leitura
                            </Text>

                            <Text
                                style={[
                                    styles.emptyReadingDescription,
                                    {
                                        color:
                                            theme.colors.textSecondary
                                    }
                                ]}
                            >
                                Marque um livro como Lendo para ele aparecer aqui.
                            </Text>
                        </View>

                        <Pressable
                            onPress={() =>
                                navigation.navigate('Biblioteca')
                            }
                            style={[
                                styles.emptyReadingButton,
                                {
                                    backgroundColor:
                                        theme.colors.surfaceVariant
                                }
                            ]}
                        >
                            <Ionicons
                                name="chevron-forward"
                                size={20}
                                color={theme.colors.primary}
                            />
                        </Pressable>
                    </View>
                )}

                <View style={styles.sectionHeader}>
                    <Text
                        style={[
                            styles.sectionTitle,
                            {
                                color: theme.colors.text
                            }
                        ]}
                    >
                        Insights rápidos
                    </Text>

                    <Pressable
                        onPress={() =>
                            navigation.navigate('Insights')
                        }
                    >
                        <Text
                            style={[
                                styles.sectionAction,
                                {
                                    color: theme.colors.primary
                                }
                            ]}
                        >
                            Ver insights
                        </Text>
                    </Pressable>
                </View>

                <Pressable
                    onPress={() =>
                        navigation.navigate('Insights')
                    }
                    style={({ pressed }) => [
                        styles.insightsCard,
                        {
                            backgroundColor:
                                theme.colors.surface,
                            borderColor:
                                theme.colors.outline,
                            opacity: pressed ? 0.78 : 1
                        }
                    ]}
                >
                    <View style={styles.insightItem}>
                        <View
                            style={[
                                styles.insightIcon,
                                {
                                    backgroundColor:
                                        theme.colors.surfaceVariant
                                }
                            ]}
                        >
                            <Ionicons
                                name="time-outline"
                                size={21}
                                color={theme.colors.primary}
                            />
                        </View>

                        <Text
                            style={[
                                styles.insightValue,
                                {
                                    color: theme.colors.text
                                }
                            ]}
                        >
                            {formatarTempo(
                                dados?.tempoSemanaSegundos
                            )}
                        </Text>

                        <Text
                            style={[
                                styles.insightLabel,
                                {
                                    color:
                                        theme.colors.textSecondary
                                }
                            ]}
                        >
                            de leitura
                        </Text>
                    </View>

                    <View
                        style={[
                            styles.insightDivider,
                            {
                                backgroundColor:
                                    theme.colors.outline
                            }
                        ]}
                    />

                    <View style={styles.insightItem}>
                        <View
                            style={[
                                styles.insightIcon,
                                {
                                    backgroundColor:
                                        theme.colors.surfaceVariant
                                }
                            ]}
                        >
                            <Ionicons
                                name="repeat-outline"
                                size={21}
                                color={theme.colors.primary}
                            />
                        </View>

                        <Text
                            style={[
                                styles.insightValue,
                                {
                                    color: theme.colors.text
                                }
                            ]}
                        >
                            {sessoesSemana}
                        </Text>

                        <Text
                            style={[
                                styles.insightLabel,
                                {
                                    color:
                                        theme.colors.textSecondary
                                }
                            ]}
                        >
                            sessões
                        </Text>
                    </View>

                    <View
                        style={[
                            styles.insightDivider,
                            {
                                backgroundColor:
                                    theme.colors.outline
                            }
                        ]}
                    />

                    <View style={styles.insightItem}>
                        <View
                            style={[
                                styles.insightIcon,
                                {
                                    backgroundColor:
                                        theme.colors.surfaceVariant
                                }
                            ]}
                        >
                            <Ionicons
                                name="analytics-outline"
                                size={21}
                                color={theme.colors.primary}
                            />
                        </View>

                        <Text
                            style={[
                                styles.insightValue,
                                {
                                    color: theme.colors.text
                                }
                            ]}
                        >
                            {mediaPaginasSessao}
                        </Text>

                        <Text
                            style={[
                                styles.insightLabel,
                                {
                                    color:
                                        theme.colors.textSecondary
                                }
                            ]}
                        >
                            pág./sessão
                        </Text>
                    </View>
                </Pressable>

                <Pressable
                    onPress={() =>
                        navigation.navigate('AdicionarLivro')
                    }
                    style={({ pressed }) => [
                        styles.mainAddButton,
                        {
                            backgroundColor:
                                theme.colors.primary,
                            opacity: pressed ? 0.82 : 1
                        }
                    ]}
                >
                    <Ionicons
                        name="add"
                        size={22}
                        color={theme.colors.onPrimary}
                    />

                    <Text
                        style={[
                            styles.mainAddButtonText,
                            {
                                color:
                                    theme.colors.onPrimary
                            }
                        ]}
                    >
                        Adicionar livro
                    </Text>
                </Pressable>
            </ScrollView>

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
                        Não foi possível carregar a Home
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

    loadingScreen: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center'
    },

    content: {
        paddingHorizontal: 20,
        paddingTop: 14,
        paddingBottom: 120
    },

    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between'
    },

    headerText: {
        flex: 1
    },

    greeting: {
        fontSize: 13
    },

    userName: {
        fontSize: 27,
        lineHeight: 33,
        fontWeight: '700',
        marginTop: 1
    },

    avatarButton: {
        marginLeft: 15
    },

    goalCard: {
        borderWidth: 1,
        borderRadius: 26,
        padding: 18,
        marginTop: 24
    },

    goalTop: {
        flexDirection: 'row',
        alignItems: 'center'
    },

    goalIcon: {
        width: 50,
        height: 50,
        borderRadius: 17,
        alignItems: 'center',
        justifyContent: 'center'
    },

    goalTitleArea: {
        flex: 1,
        marginLeft: 13
    },

    goalLabel: {
        fontSize: 10,
        fontWeight: '700'
    },

    goalValue: {
        fontSize: 19,
        fontWeight: '700',
        marginTop: 3
    },

    goalPercent: {
        fontSize: 14,
        fontWeight: '700'
    },

    progressTrack: {
        height: 8,
        borderRadius: 8,
        overflow: 'hidden',
        marginTop: 17
    },

    progressFill: {
        height: '100%',
        borderRadius: 8
    },

    goalMessage: {
        fontSize: 10,
        marginTop: 9
    },

    quickCards: {
        flexDirection: 'row',
        gap: 11,
        marginTop: 12
    },

    quickCard: {
        flex: 1,
        minHeight: 135,
        borderWidth: 1,
        borderRadius: 23,
        padding: 15
    },

    quickIcon: {
        width: 42,
        height: 42,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center'
    },

    quickValue: {
        fontSize: 27,
        fontWeight: '700',
        marginTop: 12
    },

    quickLabel: {
        fontSize: 10,
        lineHeight: 14,
        marginTop: 2
    },

    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 30,
        marginBottom: 13
    },

    sectionTitle: {
        fontSize: 19,
        fontWeight: '700'
    },

    sectionAction: {
        fontSize: 11,
        fontWeight: '700'
    },

    currentBookCard: {
        borderWidth: 1,
        borderRadius: 25,
        padding: 15
    },

    currentBookContent: {
        flexDirection: 'row'
    },

    currentCover: {
        width: 83,
        height: 123,
        borderRadius: 9
    },

    currentBookInfo: {
        flex: 1,
        marginLeft: 15,
        paddingTop: 3
    },

    currentBookTitle: {
        fontSize: 17,
        lineHeight: 22,
        fontWeight: '700'
    },

    currentBookAuthor: {
        fontSize: 11,
        marginTop: 4
    },

    currentProgressHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 20
    },

    currentPage: {
        fontSize: 10
    },

    currentPercent: {
        fontSize: 10,
        fontWeight: '700'
    },

    bookTrack: {
        height: 7,
        borderRadius: 7,
        overflow: 'hidden',
        marginTop: 8
    },

    bookFill: {
        height: '100%',
        borderRadius: 7
    },

    readButton: {
        height: 48,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        borderRadius: 17,
        marginTop: 15
    },

    readButtonText: {
        fontSize: 12,
        fontWeight: '700'
    },

    emptyReading: {
        minHeight: 100,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: 23,
        padding: 14
    },

    emptyReadingIcon: {
        width: 52,
        height: 52,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center'
    },

    emptyReadingText: {
        flex: 1,
        marginLeft: 13
    },

    emptyReadingTitle: {
        fontSize: 14,
        fontWeight: '700'
    },

    emptyReadingDescription: {
        fontSize: 10,
        lineHeight: 15,
        marginTop: 3
    },

    emptyReadingButton: {
        width: 38,
        height: 38,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center'
    },

    insightsCard: {
        flexDirection: 'row',
        alignItems: 'stretch',
        borderWidth: 1,
        borderRadius: 24,
        paddingVertical: 17,
        paddingHorizontal: 8
    },

    insightItem: {
        flex: 1,
        alignItems: 'center',
        paddingHorizontal: 4
    },

    insightIcon: {
        width: 38,
        height: 38,
        borderRadius: 13,
        alignItems: 'center',
        justifyContent: 'center'
    },

    insightValue: {
        fontSize: 15,
        fontWeight: '700',
        textAlign: 'center',
        marginTop: 9
    },

    insightLabel: {
        fontSize: 9,
        textAlign: 'center',
        marginTop: 2
    },

    insightDivider: {
        width: StyleSheet.hairlineWidth,
        marginVertical: 7
    },

    mainAddButton: {
        height: 54,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        borderRadius: 19,
        marginTop: 30
    },

    mainAddButtonText: {
        fontSize: 13,
        fontWeight: '700'
    }
});