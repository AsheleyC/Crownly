import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Text, useTheme } from 'react-native-paper';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import BookCover from '../components/BookCover';

export default function HomeScreen({ navigation }) {
    const theme = useTheme();
    const { usuario, token } = useAuth();

    const [biblioteca, setBiblioteca] = useState([]);
    const [estatisticas, setEstatisticas] = useState({ ofensivaAtual: 0 });
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState('');

    useFocusEffect(
        useCallback(() => {
            carregarHome();
        }, [token])
    );

    async function carregarHome() {
        if (!token) return;

        try {
            setErro('');
            setCarregando(true);

            const [dadosBiblioteca, dadosEstatisticas] = await Promise.all([
                api('/biblioteca', {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }),
                api('/perfil/estatisticas', {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                })
            ]);

            setBiblioteca(dadosBiblioteca || []);
            setEstatisticas(dadosEstatisticas || { ofensivaAtual: 0 });
        } catch (error) {
            setErro(error.message);
        } finally {
            setCarregando(false);
        }
    }

    const lendo = useMemo(() => biblioteca.filter(livro => livro.status === 'lendo'), [biblioteca]);
    const queroLer = useMemo(() => biblioteca.filter(livro => livro.status === 'quero_ler').slice(0, 8), [biblioteca]);
    const livroAtual = lendo[0] || null;

    function primeiroNome() {
        if (!usuario?.nome) return 'Leitor';
        return usuario.nome.trim().split(' ')[0];
    }

    function calcularProgresso(livro) {
        if (!livro?.total_paginas || Number(livro.total_paginas) <= 0) return 0;

        return Math.min(Math.round((Number(livro.pagina_atual || 0) / Number(livro.total_paginas)) * 100), 100);
    }

    function abrirDetalhes(livro) {
        navigation.navigate('DetalhesLivro', {
            livroId: livro.livro_id
        });
    }

    function continuarLeitura(livro) {
        navigation.navigate('Tabs', {
            screen: 'Ler',
            params: {
                livroId: livro.livro_id
            }
        });
    }

    function renderQueroLer(livro) {
        return (
            <Pressable key={livro.biblioteca_id} onPress={() => abrirDetalhes(livro)} style={({ pressed }) => [styles.nextBook, { opacity: pressed ? 0.7 : 1 }]}>
                <BookCover uri={livro.capa_url} isbn={livro.isbn} titulo={livro.titulo} style={styles.nextCover} iconSize={30} />

                <Text numberOfLines={2} style={[styles.nextTitle, { color: theme.colors.text }]}>
                    {livro.titulo}
                </Text>

                <Text numberOfLines={1} style={[styles.nextAuthor, { color: theme.colors.textSecondary }]}>
                    {livro.autor || 'Autor não informado'}
                </Text>
            </Pressable>
        );
    }

    if (carregando) {
        return (
            <SafeAreaView style={[styles.loadingScreen, { backgroundColor: theme.colors.background }]}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
                <View style={styles.header}>
                    <View>
                        <Text style={[styles.welcome, { color: theme.colors.textSecondary }]}>
                            Olá, {primeiroNome()}
                        </Text>

                        <Text variant="headlineLarge" style={[styles.logo, { color: theme.colors.text }]}>
                            Crownly
                        </Text>
                    </View>

                    <View style={[styles.crownBox, { backgroundColor: theme.colors.surfaceVariant }]}>
                        <MaterialCommunityIcons name="crown-outline" size={30} color={theme.colors.secondary} />
                    </View>
                </View>

                {!!erro && (
                    <View style={[styles.errorBox, { backgroundColor: `${theme.colors.error}12` }]}>
                        <Ionicons name="alert-circle-outline" size={20} color={theme.colors.error} />
                        <Text style={[styles.errorText, { color: theme.colors.error }]}>{erro}</Text>
                    </View>
                )}

                <Pressable
                    onPress={() => navigation.navigate('CalendarioLeitura')}
                    style={({ pressed }) => [
                        styles.streakCard,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.outline,
                            opacity: pressed ? 0.75 : 1
                        }
                    ]}
                >
                    <View style={[styles.streakIcon, { backgroundColor: theme.colors.surfaceVariant }]}>
                        <Ionicons name="flame-outline" size={29} color={theme.colors.secondary} />
                    </View>

                    <View style={styles.streakInfo}>
                        <Text style={[styles.streakValue, { color: theme.colors.text }]}>
                            {estatisticas.ofensivaAtual}
                        </Text>

                        <Text style={[styles.streakTitle, { color: theme.colors.text }]}>
                            {estatisticas.ofensivaAtual === 1 ? 'dia seguido' : 'dias seguidos'}
                        </Text>

                        <Text style={[styles.streakDescription, { color: theme.colors.textSecondary }]}>
                            Toque para ver seu calendário de leitura
                        </Text>
                    </View>

                    <Ionicons name="chevron-forward" size={24} color={theme.colors.textSecondary} />
                </Pressable>

                <View style={styles.sectionHeader}>
                    <Text variant="titleLarge" style={[styles.sectionTitle, { color: theme.colors.text }]}>
                        Lendo agora
                    </Text>
                </View>

                {livroAtual ? (
                    <Pressable
                        onPress={() => abrirDetalhes(livroAtual)}
                        style={({ pressed }) => [
                            styles.currentBook,
                            {
                                backgroundColor: theme.colors.surface,
                                borderColor: theme.colors.outline,
                                opacity: pressed ? 0.78 : 1
                            }
                        ]}
                    >
                        <BookCover uri={livroAtual.capa_url} isbn={livroAtual.isbn} titulo={livroAtual.titulo} style={styles.currentCover} iconSize={36} />

                        <View style={styles.currentInfo}>
                            <Text numberOfLines={2} style={[styles.currentTitle, { color: theme.colors.text }]}>
                                {livroAtual.titulo}
                            </Text>

                            <Text numberOfLines={1} style={[styles.currentAuthor, { color: theme.colors.textSecondary }]}>
                                {livroAtual.autor || 'Autor não informado'}
                            </Text>

                            <View style={styles.progressLabels}>
                                <Text style={[styles.progressPages, { color: theme.colors.textSecondary }]}>
                                    {livroAtual.pagina_atual || 0} / {livroAtual.total_paginas || '?'}
                                </Text>

                                <Text style={[styles.progressPercent, { color: theme.colors.primary }]}>
                                    {calcularProgresso(livroAtual)}%
                                </Text>
                            </View>

                            <View style={[styles.progressTrack, { backgroundColor: theme.colors.surfaceVariant }]}>
                                <View style={[styles.progressFill, { width: `${calcularProgresso(livroAtual)}%`, backgroundColor: theme.colors.primary }]} />
                            </View>

                            <Pressable
                                onPress={event => {
                                    event.stopPropagation();
                                    continuarLeitura(livroAtual);
                                }}
                                style={({ pressed }) => [
                                    styles.continueButton,
                                    {
                                        backgroundColor: theme.colors.primary,
                                        opacity: pressed ? 0.8 : 1
                                    }
                                ]}
                            >
                                <Ionicons name="play" size={17} color={theme.colors.onPrimary} />

                                <Text style={[styles.continueText, { color: theme.colors.onPrimary }]}>
                                    Continuar
                                </Text>
                            </Pressable>
                        </View>
                    </Pressable>
                ) : (
                    <View style={[styles.emptyReading, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outline }]}>
                        <View style={[styles.emptyIcon, { backgroundColor: theme.colors.surfaceVariant }]}>
                            <Ionicons name="book-outline" size={31} color={theme.colors.primary} />
                        </View>

                        <View style={styles.emptyInfo}>
                            <Text style={[styles.emptyTitle, { color: theme.colors.text }]}>
                                Nenhuma leitura em andamento
                            </Text>

                            <Text style={[styles.emptyDescription, { color: theme.colors.textSecondary }]}>
                                Escolha um livro para começar.
                            </Text>
                        </View>
                    </View>
                )}

                {queroLer.length > 0 && (
                    <>
                        <View style={styles.sectionHeader}>
                            <Text variant="titleLarge" style={[styles.sectionTitle, { color: theme.colors.text }]}>
                                Quero ler
                            </Text>

                            <Pressable onPress={() => navigation.navigate('Biblioteca')}>
                                <Text style={[styles.seeAll, { color: theme.colors.primary }]}>
                                    Ver todos
                                </Text>
                            </Pressable>
                        </View>

                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.nextBooks}>
                            {queroLer.map(renderQueroLer)}
                        </ScrollView>
                    </>
                )}

                <Pressable
                    onPress={() => navigation.navigate('AdicionarLivro')}
                    style={({ pressed }) => [
                        styles.addBook,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.outline,
                            opacity: pressed ? 0.75 : 1
                        }
                    ]}
                >
                    <View style={[styles.addIcon, { backgroundColor: theme.colors.surfaceVariant }]}>
                        <Ionicons name="add" size={25} color={theme.colors.primary} />
                    </View>

                    <View style={styles.addInfo}>
                        <Text style={[styles.addTitle, { color: theme.colors.text }]}>
                            Adicionar livro
                        </Text>

                        <Text style={[styles.addDescription, { color: theme.colors.textSecondary }]}>
                            Catálogo, ISBN ou cadastro manual
                        </Text>
                    </View>

                    <Ionicons name="chevron-forward" size={22} color={theme.colors.textSecondary} />
                </Pressable>
            </ScrollView>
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
        paddingHorizontal: 22,
        paddingTop: 14,
        paddingBottom: 120
    },

    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center'
    },

    welcome: {
        fontSize: 14
    },

    logo: {
        fontWeight: '800',
        marginTop: 1
    },

    crownBox: {
        width: 54,
        height: 54,
        borderRadius: 19,
        alignItems: 'center',
        justifyContent: 'center'
    },

    errorBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
        padding: 14,
        borderRadius: 16,
        marginTop: 18
    },

    errorText: {
        flex: 1
    },

    streakCard: {
        minHeight: 105,
        borderWidth: 1,
        borderRadius: 25,
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        marginTop: 26
    },

    streakIcon: {
        width: 59,
        height: 59,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center'
    },

    streakInfo: {
        flex: 1,
        marginLeft: 14
    },

    streakValue: {
        fontSize: 27,
        fontWeight: '800'
    },

    streakTitle: {
        fontSize: 14,
        fontWeight: '700',
        marginTop: -2
    },

    streakDescription: {
        fontSize: 11,
        marginTop: 4
    },

    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 32,
        marginBottom: 13
    },

    sectionTitle: {
        fontWeight: '700'
    },

    seeAll: {
        fontSize: 13,
        fontWeight: '600'
    },

    currentBook: {
        flexDirection: 'row',
        borderWidth: 1,
        borderRadius: 25,
        padding: 14
    },

    currentCover: {
        width: 105,
        height: 157,
        borderRadius: 10,
        overflow: 'hidden'
    },

    currentInfo: {
        flex: 1,
        marginLeft: 15,
        paddingVertical: 2
    },

    currentTitle: {
        fontSize: 17,
        fontWeight: '700',
        lineHeight: 21
    },

    currentAuthor: {
        fontSize: 13,
        marginTop: 4
    },

    progressLabels: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 19
    },

    progressPages: {
        fontSize: 11
    },

    progressPercent: {
        fontSize: 11,
        fontWeight: '700'
    },

    progressTrack: {
        height: 7,
        borderRadius: 7,
        overflow: 'hidden',
        marginTop: 7
    },

    progressFill: {
        height: '100%',
        borderRadius: 7
    },

    continueButton: {
        height: 40,
        borderRadius: 14,
        marginTop: 16,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7
    },

    continueText: {
        fontSize: 13,
        fontWeight: '700'
    },

    emptyReading: {
        minHeight: 96,
        borderWidth: 1,
        borderRadius: 24,
        padding: 15,
        flexDirection: 'row',
        alignItems: 'center'
    },

    emptyIcon: {
        width: 55,
        height: 55,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center'
    },

    emptyInfo: {
        flex: 1,
        marginLeft: 13
    },

    emptyTitle: {
        fontWeight: '700',
        fontSize: 15
    },

    emptyDescription: {
        marginTop: 3,
        fontSize: 12
    },

    nextBooks: {
        gap: 13,
        paddingRight: 5
    },

    nextBook: {
        width: 105
    },

    nextCover: {
        width: 105,
        height: 157,
        borderRadius: 9,
        overflow: 'hidden'
    },

    nextTitle: {
        fontSize: 13,
        fontWeight: '700',
        lineHeight: 17,
        marginTop: 8
    },

    nextAuthor: {
        fontSize: 11,
        marginTop: 3
    },

    addBook: {
        minHeight: 78,
        borderWidth: 1,
        borderRadius: 22,
        marginTop: 34,
        padding: 14,
        flexDirection: 'row',
        alignItems: 'center'
    },

    addIcon: {
        width: 48,
        height: 48,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center'
    },

    addInfo: {
        flex: 1,
        marginHorizontal: 13
    },

    addTitle: {
        fontSize: 15,
        fontWeight: '700'
    },

    addDescription: {
        fontSize: 12,
        marginTop: 3
    }
});