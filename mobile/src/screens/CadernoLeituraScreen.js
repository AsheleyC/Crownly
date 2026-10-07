import React, { useCallback, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Button, Dialog, Portal, Text, useTheme } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import BookCover from '../components/BookCover';
import CrownlyInput from '../components/CrownlyInput';

const nomesStatus = {
    quero_ler: 'Quero ler',
    lendo: 'Lendo',
    pausado: 'Pausado',
    lido: 'Lido',
    abandonado: 'Abandonado'
};

export default function CadernoLeituraScreen({ navigation }) {
    const theme = useTheme();
    const { token } = useAuth();

    const [livros, setLivros] = useState([]);
    const [busca, setBusca] = useState('');
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState('');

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

            const dados = await api(
                '/anotacoes',
                {
                    headers: {
                        Authorization:
                            `Bearer ${token}`
                    }
                }
            );

            setLivros(dados || []);
        } catch (error) {
            setErro(
                error?.message ||
                'Não foi possível carregar seu caderno.'
            );
        } finally {
            setCarregando(false);
        }
    }

    const livrosFiltrados = useMemo(() => {
        const termo = busca
            .trim()
            .toLowerCase();

        if (!termo) {
            return livros;
        }

        return livros.filter(
            livro =>
                livro.titulo
                    ?.toLowerCase()
                    .includes(termo) ||
                livro.autor
                    ?.toLowerCase()
                    .includes(termo)
        );
    }, [livros, busca]);

    function formatarNota(valor) {
        return String(
            Number(valor)
        ).replace('.', ',');
    }

    function renderEstrelas(nota) {
        const valor = Number(nota) || 0;

        return (
            <View style={styles.ratingMini}>
                <View style={styles.stars}>
                    {Array.from(
                        {
                            length: 5
                        },
                        (_, index) => {
                            const posicao =
                                index + 1;

                            let icone =
                                'star-outline';

                            if (
                                valor >=
                                posicao
                            ) {
                                icone =
                                    'star';
                            } else if (
                                valor >=
                                posicao - 0.5
                            ) {
                                icone =
                                    'star-half';
                            }

                            return (
                                <Ionicons
                                    key={
                                        index
                                    }
                                    name={
                                        icone
                                    }
                                    size={14}
                                    color={
                                        theme
                                            .colors
                                            .secondary
                                    }
                                />
                            );
                        }
                    )}
                </View>

                <Text
                    style={[
                        styles.ratingMiniText,
                        {
                            color:
                                theme.colors.textSecondary
                        }
                    ]}
                >
                    {formatarNota(nota)}
                </Text>
            </View>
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
            <KeyboardAvoidingView
                style={styles.keyboard}
                behavior={
                    Platform.OS === 'ios'
                        ? 'padding'
                        : 'height'
                }
            >
                <ScrollView
                    showsVerticalScrollIndicator={
                        false
                    }
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag"
                    contentContainerStyle={
                        styles.content
                    }
                >
                    <View style={styles.header}>
                        <Pressable
                            onPress={() =>
                                navigation.goBack()
                            }
                            style={({
                                pressed
                            }) => [
                                    styles.headerButton,
                                    {
                                        backgroundColor:
                                            theme.colors.surface,
                                        opacity:
                                            pressed
                                                ? 0.7
                                                : 1
                                    }
                                ]}
                        >
                            <Ionicons
                                name="chevron-back"
                                size={27}
                                color={
                                    theme.colors.text
                                }
                            />
                        </Pressable>

                        <Text
                            variant="headlineSmall"
                            style={[
                                styles.title,
                                {
                                    color:
                                        theme.colors.text
                                }
                            ]}
                        >
                            Meu caderno
                        </Text>

                        <View
                            style={
                                styles.headerSpace
                            }
                        />
                    </View>

                    <View
                        style={[
                            styles.hero,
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
                                styles.heroIcon,
                                {
                                    backgroundColor:
                                        theme.colors.surfaceVariant
                                }
                            ]}
                        >
                            <Ionicons
                                name="journal-outline"
                                size={29}
                                color={
                                    theme.colors.primary
                                }
                            />
                        </View>

                        <View
                            style={
                                styles.heroText
                            }
                        >
                            <Text
                                style={[
                                    styles.heroTitle,
                                    {
                                        color:
                                            theme.colors.text
                                    }
                                ]}
                            >
                                Seu caderno de leitura
                            </Text>

                            <Text
                                style={[
                                    styles.heroDescription,
                                    {
                                        color:
                                            theme.colors.textSecondary
                                    }
                                ]}
                            >
                                Guarde trechos, observações e suas notas de cada livro.
                            </Text>
                        </View>
                    </View>

                    <View style={styles.search}>
                        <CrownlyInput
                            value={busca}
                            onChangeText={
                                setBusca
                            }
                            placeholder="Buscar nos seus livros..."
                            icon="search-outline"
                        />
                    </View>

                    {carregando ? (
                        <View
                            style={
                                styles.loading
                            }
                        >
                            <ActivityIndicator
                                size="large"
                                color={
                                    theme.colors.primary
                                }
                            />
                        </View>
                    ) : livrosFiltrados.length ? (
                        <View style={styles.books}>
                            {livrosFiltrados.map(
                                livro => (
                                    <Pressable
                                        key={
                                            livro.livroId
                                        }
                                        onPress={() =>
                                            navigation.navigate(
                                                'CadernoLivro',
                                                {
                                                    livroId:
                                                        livro.livroId
                                                }
                                            )
                                        }
                                        style={({
                                            pressed
                                        }) => [
                                                styles.bookCard,
                                                {
                                                    backgroundColor:
                                                        theme.colors.surface,
                                                    borderColor:
                                                        theme.colors.outline,
                                                    opacity:
                                                        pressed
                                                            ? 0.75
                                                            : 1
                                                }
                                            ]}
                                    >
                                        <BookCover
                                            uri={
                                                livro.capa_url
                                            }
                                            isbn={
                                                livro.isbn
                                            }
                                            titulo={
                                                livro.titulo
                                            }
                                            style={
                                                styles.cover
                                            }
                                            iconSize={
                                                24
                                            }
                                        />

                                        <View
                                            style={
                                                styles.bookInfo
                                            }
                                        >
                                            <Text
                                                numberOfLines={
                                                    2
                                                }
                                                style={[
                                                    styles.bookTitle,
                                                    {
                                                        color:
                                                            theme.colors.text
                                                    }
                                                ]}
                                            >
                                                {
                                                    livro.titulo
                                                }
                                            </Text>

                                            <Text
                                                numberOfLines={
                                                    1
                                                }
                                                style={[
                                                    styles.bookAuthor,
                                                    {
                                                        color:
                                                            theme.colors.textSecondary
                                                    }
                                                ]}
                                            >
                                                {livro.autor ||
                                                    'Autor não informado'}
                                            </Text>

                                            <View
                                                style={
                                                    styles.bookMeta
                                                }
                                            >
                                                <View
                                                    style={[
                                                        styles.status,
                                                        {
                                                            backgroundColor:
                                                                theme.colors.surfaceVariant
                                                        }
                                                    ]}
                                                >
                                                    <Text
                                                        style={[
                                                            styles.statusText,
                                                            {
                                                                color:
                                                                    theme.colors.textSecondary
                                                            }
                                                        ]}
                                                    >
                                                        {nomesStatus[
                                                            livro
                                                                .status
                                                        ] ||
                                                            livro.status}
                                                    </Text>
                                                </View>

                                                {livro.nota !==
                                                    null &&
                                                    renderEstrelas(
                                                        livro.nota
                                                    )}
                                            </View>

                                            <View
                                                style={
                                                    styles.counts
                                                }
                                            >
                                                <View
                                                    style={
                                                        styles.countItem
                                                    }
                                                >
                                                    <Ionicons
                                                        name="bookmark-outline"
                                                        size={
                                                            14
                                                        }
                                                        color={
                                                            theme.colors.primary
                                                        }
                                                    />

                                                    <Text
                                                        style={[
                                                            styles.countText,
                                                            {
                                                                color:
                                                                    theme.colors.textSecondary
                                                            }
                                                        ]}
                                                    >
                                                        {
                                                            livro.totalTrechos
                                                        }{' '}
                                                        trechos
                                                    </Text>
                                                </View>

                                                <View
                                                    style={
                                                        styles.countItem
                                                    }
                                                >
                                                    <Ionicons
                                                        name="document-text-outline"
                                                        size={
                                                            14
                                                        }
                                                        color={
                                                            theme.colors.primary
                                                        }
                                                    />

                                                    <Text
                                                        style={[
                                                            styles.countText,
                                                            {
                                                                color:
                                                                    theme.colors.textSecondary
                                                            }
                                                        ]}
                                                    >
                                                        {
                                                            livro.totalObservacoes
                                                        }{' '}
                                                        observações
                                                    </Text>
                                                </View>
                                            </View>
                                        </View>

                                        <Ionicons
                                            name="chevron-forward"
                                            size={21}
                                            color={
                                                theme.colors.textSecondary
                                            }
                                        />
                                    </Pressable>
                                )
                            )}
                        </View>
                    ) : livros.length === 0 ? (
                        <View
                            style={[
                                styles.empty,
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
                                    styles.emptyIcon,
                                    {
                                        backgroundColor:
                                            theme.colors.surfaceVariant
                                    }
                                ]}
                            >
                                <Ionicons
                                    name="books-outline"
                                    size={31}
                                    color={
                                        theme.colors.primary
                                    }
                                />
                            </View>

                            <Text
                                style={[
                                    styles.emptyTitle,
                                    {
                                        color:
                                            theme.colors.text
                                    }
                                ]}
                            >
                                Sua biblioteca está vazia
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
                                Adicione um livro para começar seu caderno de leitura.
                            </Text>

                            <Button
                                mode="contained"
                                onPress={() =>
                                    navigation.navigate(
                                        'AdicionarLivro'
                                    )
                                }
                                style={
                                    styles.emptyButton
                                }
                            >
                                Adicionar livro
                            </Button>
                        </View>
                    ) : (
                        <View
                            style={
                                styles.noResult
                            }
                        >
                            <Ionicons
                                name="search-outline"
                                size={32}
                                color={
                                    theme.colors.textSecondary
                                }
                            />

                            <Text
                                style={[
                                    styles.noResultText,
                                    {
                                        color:
                                            theme.colors.textSecondary
                                    }
                                ]}
                            >
                                Nenhum livro encontrado.
                            </Text>
                        </View>
                    )}
                </ScrollView>
            </KeyboardAvoidingView>

            <Portal>
                <Dialog
                    visible={Boolean(erro)}
                    onDismiss={() =>
                        setErro('')
                    }
                    style={{
                        backgroundColor:
                            theme.colors.surface
                    }}
                >
                    <Dialog.Title
                        style={{
                            color:
                                theme.colors.text
                        }}
                    >
                        Não foi possível carregar o caderno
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
                            onPress={() =>
                                setErro('')
                            }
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

    keyboard: {
        flex: 1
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
        borderRadius: 25,
        padding: 17,
        marginTop: 23
    },

    heroIcon: {
        width: 59,
        height: 59,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center'
    },

    heroText: {
        flex: 1,
        marginLeft: 14
    },

    heroTitle: {
        fontSize: 16,
        fontWeight: '700'
    },

    heroDescription: {
        fontSize: 11,
        lineHeight: 16,
        marginTop: 4
    },

    search: {
        marginTop: 22
    },

    loading: {
        paddingVertical: 70
    },

    books: {
        marginTop: 8,
        gap: 11
    },

    bookCard: {
        minHeight: 126,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: 22,
        padding: 12
    },

    cover: {
        width: 68,
        height: 100,
        borderRadius: 8
    },

    bookInfo: {
        flex: 1,
        marginLeft: 13
    },

    bookTitle: {
        fontSize: 15,
        lineHeight: 20,
        fontWeight: '700'
    },

    bookAuthor: {
        fontSize: 11,
        marginTop: 3
    },

    bookMeta: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
        marginTop: 9
    },

    status: {
        borderRadius: 12,
        paddingHorizontal: 8,
        paddingVertical: 4
    },

    statusText: {
        fontSize: 9,
        fontWeight: '700'
    },

    ratingMini: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4
    },

    stars: {
        flexDirection: 'row',
        gap: 1
    },

    ratingMiniText: {
        fontSize: 9,
        fontWeight: '700'
    },

    counts: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
        marginTop: 9
    },

    countItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4
    },

    countText: {
        fontSize: 9
    },

    empty: {
        borderWidth: 1,
        borderRadius: 25,
        alignItems: 'center',
        padding: 26,
        marginTop: 22
    },

    emptyIcon: {
        width: 68,
        height: 68,
        borderRadius: 23,
        alignItems: 'center',
        justifyContent: 'center'
    },

    emptyTitle: {
        fontSize: 17,
        fontWeight: '700',
        marginTop: 15
    },

    emptyText: {
        textAlign: 'center',
        fontSize: 12,
        lineHeight: 18,
        marginTop: 6
    },

    emptyButton: {
        borderRadius: 17,
        marginTop: 18
    },

    noResult: {
        alignItems: 'center',
        paddingVertical: 60
    },

    noResultText: {
        marginTop: 10
    }
});