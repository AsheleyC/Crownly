import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Button, Dialog, Portal, Text, useTheme } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import BookCover from '../components/BookCover';
import CrownlyInput from '../components/CrownlyInput';

const FILTROS = [
    { id: 'todos', nome: 'Todos' },
    { id: 'lendo', nome: 'Lendo' },
    { id: 'quero_ler', nome: 'Quero ler' },
    { id: 'lido', nome: 'Lidos' },
    { id: 'favoritos', nome: 'Favoritos' },
    { id: 'pausado', nome: 'Pausados' }
];

export default function TodosLivrosScreen({ navigation }) {
    const theme = useTheme();
    const { token } = useAuth();

    const [livros, setLivros] = useState([]);
    const [estantes, setEstantes] = useState([]);

    const [busca, setBusca] = useState('');
    const [filtro, setFiltro] = useState('todos');

    const [carregando, setCarregando] = useState(true);
    const [alterandoEstante, setAlterandoEstante] = useState(false);

    const [erro, setErro] = useState('');
    const [livroEstante, setLivroEstante] = useState(null);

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

            const [dadosBiblioteca, dadosEstantes] = await Promise.all([
                api('/estantes/biblioteca', {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }),

                api('/estantes', {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                })
            ]);

            setLivros(
                dadosBiblioteca.livros || []
            );

            setEstantes(
                dadosEstantes || []
            );
        } catch (error) {
            setErro(
                error?.message ||
                'Não foi possível carregar seus livros.'
            );
        } finally {
            setCarregando(false);
        }
    }

    const livrosFiltrados = useMemo(() => {
        const termo = busca
            .trim()
            .toLowerCase();

        return livros.filter(livro => {
            if (
                termo &&
                !livro.titulo?.toLowerCase().includes(termo) &&
                !livro.autor?.toLowerCase().includes(termo)
            ) {
                return false;
            }

            if (filtro === 'todos') {
                return true;
            }

            if (filtro === 'favoritos') {
                return Boolean(
                    Number(livro.favorito)
                );
            }

            return livro.status === filtro;
        });
    }, [livros, busca, filtro]);

    async function colocarNaEstante(estante) {
        if (!livroEstante || alterandoEstante) return;

        try {
            setErro('');
            setAlterandoEstante(true);

            await api(`/estantes/${estante.id}/livros`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    livro_id: livroEstante.livro_id,
                    visualizacao: livroEstante.visualizacao || 'capa'
                })
            });

            setLivroEstante(null);

            await carregar();
        } catch (error) {
            setLivroEstante(null);

            setErro(
                error?.message ||
                'Não foi possível adicionar o livro à prateleira.'
            );
        } finally {
            setAlterandoEstante(false);
        }
    }

    async function tirarDaEstante() {
        if (
            !livroEstante ||
            !livroEstante.estante_id ||
            alterandoEstante
        ) {
            return;
        }

        try {
            setErro('');
            setAlterandoEstante(true);

            await api(
                `/estantes/${livroEstante.estante_id}/livros/${livroEstante.livro_id}`,
                {
                    method: 'DELETE',
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            setLivroEstante(null);

            await carregar();
        } catch (error) {
            setLivroEstante(null);

            setErro(
                error?.message ||
                'Não foi possível tirar o livro da prateleira.'
            );
        } finally {
            setAlterandoEstante(false);
        }
    }

    function abrirDetalhes(livro) {
        navigation.navigate('DetalhesLivro', {
            livroId: livro.livro_id
        });
    }

    function renderLivro({ item }) {
        return (
            <View style={styles.bookCard}>
                <Pressable
                    onPress={() => abrirDetalhes(item)}
                    style={({ pressed }) => [
                        styles.bookPress,
                        {
                            opacity: pressed
                                ? 0.72
                                : 1
                        }
                    ]}
                >
                    <BookCover
                        uri={item.capa_url}
                        isbn={item.isbn}
                        titulo={item.titulo}
                        style={styles.cover}
                        iconSize={28}
                    />

                    <Text
                        numberOfLines={2}
                        style={[
                            styles.bookTitle,
                            {
                                color: theme.colors.text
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
                                color: theme.colors.textSecondary
                            }
                        ]}
                    >
                        {item.autor || 'Autor não informado'}
                    </Text>
                </Pressable>

                <Pressable
                    onPress={() => setLivroEstante(item)}
                    style={({ pressed }) => [
                        styles.shelfButton,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.outline,
                            opacity: pressed
                                ? 0.65
                                : 1
                        }
                    ]}
                >
                    <Ionicons
                        name={
                            item.estante_id
                                ? 'albums'
                                : 'albums-outline'
                        }
                        size={15}
                        color={
                            item.estante_id
                                ? theme.colors.primary
                                : theme.colors.textSecondary
                        }
                    />

                    <Text
                        numberOfLines={1}
                        style={[
                            styles.shelfButtonText,
                            {
                                color: item.estante_id
                                    ? theme.colors.primary
                                    : theme.colors.textSecondary
                            }
                        ]}
                    >
                        {item.estante_nome || 'Sem prateleira'}
                    </Text>
                </Pressable>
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
            <View style={styles.header}>
                <Pressable
                    onPress={() => navigation.goBack()}
                    style={({ pressed }) => [
                        styles.headerButton,
                        {
                            backgroundColor: theme.colors.surface,
                            opacity: pressed
                                ? 0.7
                                : 1
                        }
                    ]}
                >
                    <Ionicons
                        name="chevron-back"
                        size={28}
                        color={theme.colors.text}
                    />
                </Pressable>

                <View
                    style={[
                        styles.headerTitle,
                        {
                            backgroundColor: theme.colors.surface
                        }
                    ]}
                >
                    <Text
                        variant="titleLarge"
                        style={[
                            styles.title,
                            {
                                color: theme.colors.text
                            }
                        ]}
                    >
                        Todos os meus livros
                    </Text>
                </View>

                <Pressable
                    onPress={() => navigation.navigate('AdicionarLivro')}
                    style={({ pressed }) => [
                        styles.headerButton,
                        {
                            backgroundColor: theme.colors.surface,
                            opacity: pressed
                                ? 0.7
                                : 1
                        }
                    ]}
                >
                    <Ionicons
                        name="add"
                        size={27}
                        color={theme.colors.text}
                    />
                </Pressable>
            </View>

            <View style={styles.searchArea}>
                <CrownlyInput
                    value={busca}
                    onChangeText={setBusca}
                    placeholder="Pesquisar livro ou autor..."
                    icon="search-outline"
                    autoCapitalize="none"
                    autoCorrect={false}
                />

                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={styles.filters}
                >
                    {FILTROS.map(item => {
                        const ativo =
                            filtro === item.id;

                        return (
                            <Pressable
                                key={item.id}
                                onPress={() => setFiltro(item.id)}
                                style={[
                                    styles.filter,
                                    {
                                        backgroundColor: ativo
                                            ? theme.colors.primary
                                            : theme.colors.surface,
                                        borderColor: ativo
                                            ? theme.colors.primary
                                            : theme.colors.outline
                                    }
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.filterText,
                                        {
                                            color: ativo
                                                ? theme.colors.onPrimary
                                                : theme.colors.text
                                        }
                                    ]}
                                >
                                    {item.nome}
                                </Text>
                            </Pressable>
                        );
                    })}
                </ScrollView>

                {!carregando && (
                    <Text
                        style={[
                            styles.totalText,
                            {
                                color: theme.colors.textSecondary
                            }
                        ]}
                    >
                        {livrosFiltrados.length}
                        {livrosFiltrados.length === 1
                            ? ' livro'
                            : ' livros'}
                    </Text>
                )}
            </View>

            {carregando ? (
                <View style={styles.loading}>
                    <ActivityIndicator
                        size="large"
                        color={theme.colors.primary}
                    />
                </View>
            ) : livrosFiltrados.length ? (
                <FlatList
                    data={livrosFiltrados}
                    numColumns={3}
                    keyExtractor={item => String(item.biblioteca_id)}
                    renderItem={renderLivro}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag"
                    contentContainerStyle={styles.list}
                    columnWrapperStyle={styles.row}
                />
            ) : (
                <View style={styles.empty}>
                    <View
                        style={[
                            styles.emptyIcon,
                            {
                                backgroundColor: theme.colors.surfaceVariant
                            }
                        ]}
                    >
                        <Ionicons
                            name="library-outline"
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
                        Nenhum livro por aqui
                    </Text>

                    <Text
                        style={[
                            styles.emptyText,
                            {
                                color: theme.colors.textSecondary
                            }
                        ]}
                    >
                        Os livros que você salvar no Crownly aparecerão aqui, mesmo que não estejam em nenhuma prateleira.
                    </Text>

                    {!busca.trim() && filtro === 'todos' && (
                        <Button
                            mode="contained"
                            onPress={() => navigation.navigate('AdicionarLivro')}
                            style={styles.emptyButton}
                        >
                            Adicionar livro
                        </Button>
                    )}
                </View>
            )}

            <Portal>
                <Dialog
                    visible={Boolean(livroEstante)}
                    onDismiss={() => {
                        if (!alterandoEstante) {
                            setLivroEstante(null);
                        }
                    }}
                    style={{
                        backgroundColor: theme.colors.surface
                    }}
                >
                    <Dialog.Title
                        style={{
                            color: theme.colors.text
                        }}
                    >
                        Escolher prateleira
                    </Dialog.Title>

                    <Dialog.Content>
                        <Text
                            numberOfLines={2}
                            style={[
                                styles.dialogBook,
                                {
                                    color: theme.colors.textSecondary
                                }
                            ]}
                        >
                            {livroEstante?.titulo}
                        </Text>

                        <ScrollView
                            style={styles.shelfList}
                            showsVerticalScrollIndicator={false}
                        >
                            {livroEstante?.estante_id && (
                                <Pressable
                                    disabled={alterandoEstante}
                                    onPress={tirarDaEstante}
                                    style={({ pressed }) => [
                                        styles.dialogShelf,
                                        {
                                            backgroundColor: theme.colors.surfaceVariant,
                                            opacity: pressed
                                                ? 0.65
                                                : 1
                                        }
                                    ]}
                                >
                                    <Ionicons
                                        name="close-circle-outline"
                                        size={21}
                                        color={theme.colors.error}
                                    />

                                    <View style={styles.dialogShelfText}>
                                        <Text
                                            style={[
                                                styles.dialogShelfTitle,
                                                {
                                                    color: theme.colors.error
                                                }
                                            ]}
                                        >
                                            Tirar da prateleira
                                        </Text>

                                        <Text
                                            style={[
                                                styles.dialogShelfDescription,
                                                {
                                                    color: theme.colors.textSecondary
                                                }
                                            ]}
                                        >
                                            O livro continuará na sua biblioteca
                                        </Text>
                                    </View>
                                </Pressable>
                            )}

                            {estantes.map(estante => {
                                const atual =
                                    livroEstante?.estante_id ===
                                    estante.id;

                                return (
                                    <Pressable
                                        key={estante.id}
                                        disabled={
                                            atual ||
                                            alterandoEstante
                                        }
                                        onPress={() => colocarNaEstante(estante)}
                                        style={({ pressed }) => [
                                            styles.dialogShelf,
                                            {
                                                backgroundColor: atual
                                                    ? theme.colors.surfaceVariant
                                                    : 'transparent',
                                                opacity: atual
                                                    ? 0.55
                                                    : pressed
                                                        ? 0.65
                                                        : 1
                                            }
                                        ]}
                                    >
                                        <Ionicons
                                            name={atual ? 'checkmark-circle' : 'albums-outline'}
                                            size={21}
                                            color={
                                                atual
                                                    ? theme.colors.primary
                                                    : theme.colors.text
                                            }
                                        />

                                        <View style={styles.dialogShelfText}>
                                            <Text
                                                style={[
                                                    styles.dialogShelfTitle,
                                                    {
                                                        color: theme.colors.text
                                                    }
                                                ]}
                                            >
                                                {estante.nome}
                                            </Text>

                                            <Text
                                                style={[
                                                    styles.dialogShelfDescription,
                                                    {
                                                        color: theme.colors.textSecondary
                                                    }
                                                ]}
                                            >
                                                {estante.livros.length}
                                                {estante.livros.length === 1
                                                    ? ' livro'
                                                    : ' livros'}
                                            </Text>
                                        </View>
                                    </Pressable>
                                );
                            })}

                            {!estantes.length && (
                                <Text
                                    style={[
                                        styles.noShelves,
                                        {
                                            color: theme.colors.textSecondary
                                        }
                                    ]}
                                >
                                    Você ainda não criou nenhuma prateleira.
                                </Text>
                            )}
                        </ScrollView>
                    </Dialog.Content>

                    <Dialog.Actions>
                        <Button
                            disabled={alterandoEstante}
                            onPress={() => setLivroEstante(null)}
                            textColor={theme.colors.primary}
                        >
                            Fechar
                        </Button>
                    </Dialog.Actions>
                </Dialog>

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
                        Não foi possível concluir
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
                            textColor={theme.colors.primary}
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

    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 20,
        paddingTop: 14
    },

    headerButton: {
        width: 50,
        height: 50,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 19
    },

    headerTitle: {
        flex: 1,
        minHeight: 50,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 19,
        paddingHorizontal: 8
    },

    title: {
        fontWeight: '700',
        textAlign: 'center'
    },

    searchArea: {
        paddingHorizontal: 20,
        paddingTop: 18
    },

    filters: {
        gap: 8,
        paddingBottom: 11
    },

    filter: {
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderWidth: 1,
        borderRadius: 18
    },

    filterText: {
        fontSize: 12,
        fontWeight: '600'
    },

    totalText: {
        marginTop: 3,
        marginBottom: 13,
        fontSize: 11
    },

    loading: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center'
    },

    list: {
        paddingHorizontal: 20,
        paddingBottom: 100
    },

    row: {
        justifyContent: 'space-between'
    },

    bookCard: {
        width: '31%',
        marginBottom: 24
    },

    bookPress: {
        width: '100%'
    },

    cover: {
        width: '100%',
        aspectRatio: 0.67,
        borderRadius: 8,
        overflow: 'hidden'
    },

    bookTitle: {
        marginTop: 7,
        fontSize: 11,
        lineHeight: 15,
        fontWeight: '700'
    },

    bookAuthor: {
        marginTop: 3,
        fontSize: 9
    },

    shelfButton: {
        minHeight: 30,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        marginTop: 7,
        paddingHorizontal: 7,
        borderWidth: 1,
        borderRadius: 10
    },

    shelfButtonText: {
        flex: 1,
        fontSize: 8,
        fontWeight: '600'
    },

    empty: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 35,
        paddingBottom: 80
    },

    emptyIcon: {
        width: 68,
        height: 68,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 23
    },

    emptyTitle: {
        marginTop: 15,
        fontSize: 17,
        fontWeight: '700'
    },

    emptyText: {
        marginTop: 6,
        fontSize: 12,
        lineHeight: 18,
        textAlign: 'center'
    },

    emptyButton: {
        marginTop: 20,
        borderRadius: 17
    },

    dialogBook: {
        marginBottom: 15,
        fontSize: 12
    },

    shelfList: {
        maxHeight: 330
    },

    dialogShelf: {
        minHeight: 58,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 11,
        paddingVertical: 8,
        borderRadius: 14
    },

    dialogShelfText: {
        flex: 1
    },

    dialogShelfTitle: {
        fontSize: 14,
        fontWeight: '700'
    },

    dialogShelfDescription: {
        marginTop: 2,
        fontSize: 10
    },

    noShelves: {
        paddingVertical: 20,
        fontSize: 12,
        textAlign: 'center'
    }
});