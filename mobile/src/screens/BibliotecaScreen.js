import React, { useCallback, useMemo, useState } from 'react';
import {
    Image,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
    ActivityIndicator,
    Button,
    Dialog,
    Portal,
    Text,
    useTheme
} from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import CrownlyInput from '../components/CrownlyInput';
import BookCover from '../components/BookCover';

const coresLivros = [
    '#9276B5',
    '#BB7D8E',
    '#826C4C',
    '#728B80',
    '#667B99',
    '#A3785D',
    '#8D776F'
];

const FILTROS = [
    ['todos', 'Todos'],
    ['lendo', 'Lendo'],
    ['quero_ler', 'Quero ler'],
    ['lido', 'Lidos'],
    ['favoritos', 'Favoritos'],
    ['pausado', 'Pausados'],
    ['abandonado', 'Abandonados']
];

export default function BibliotecaScreen({ navigation }) {
    const theme = useTheme();
    const { token } = useAuth();

    const [estantes, setEstantes] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState('');

    const [filtrosAbertos, setFiltrosAbertos] = useState(false);
    const [busca, setBusca] = useState('');
    const [filtro, setFiltro] = useState('todos');

    const [modalNovaEstante, setModalNovaEstante] = useState(false);
    const [nomeNovaEstante, setNomeNovaEstante] = useState('');
    const [criando, setCriando] = useState(false);

    useFocusEffect(
        useCallback(() => {
            let ativo = true;

            async function iniciar() {
                if (!token) {
                    setEstantes([]);
                    setCarregando(false);
                    return;
                }

                try {
                    setErro('');
                    setCarregando(true);

                    const dados = await api('/estantes', {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    });

                    if (ativo) {
                        setEstantes(Array.isArray(dados) ? dados : []);
                    }
                } catch (error) {
                    if (ativo) {
                        setErro(
                            error?.message ||
                            'Não foi possível carregar suas prateleiras.'
                        );
                    }
                } finally {
                    if (ativo) setCarregando(false);
                }
            }

            iniciar();

            return () => {
                ativo = false;
            };
        }, [token])
    );

    async function carregarEstantes() {
        if (!token) return;

        try {
            const dados = await api('/estantes', {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            setEstantes(Array.isArray(dados) ? dados : []);
        } catch (error) {
            setErro(
                error?.message ||
                'Não foi possível atualizar suas prateleiras.'
            );
        }
    }

    async function criarEstante() {
        const nome = nomeNovaEstante.trim();
        if (!nome || criando) return;

        try {
            setCriando(true);
            setErro('');

            await api('/estantes', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({ nome })
            });

            setNomeNovaEstante('');
            setModalNovaEstante(false);
            await carregarEstantes();
        } catch (error) {
            setErro(
                error?.message ||
                'Não foi possível criar a prateleira.'
            );
        } finally {
            setCriando(false);
        }
    }

    function corLivro(livro) {
        return coresLivros[
            Number(livro.livro_id || 0) % coresLivros.length
        ];
    }

    function filtrarLivro(livro) {
        const termo = busca.trim().toLowerCase();

        if (
            termo &&
            !String(livro.titulo || '').toLowerCase().includes(termo) &&
            !String(livro.autor || '').toLowerCase().includes(termo)
        ) {
            return false;
        }

        if (filtro === 'todos') return true;
        if (filtro === 'favoritos') {
            return Boolean(Number(livro.favorito));
        }

        return livro.status === filtro;
    }

    const estantesVisiveis = useMemo(() => {
        return estantes
            .map(estante => ({
                ...estante,
                livros: (estante.livros || []).filter(filtrarLivro)
            }))
            .filter(estante => {
                if (!busca.trim() && filtro === 'todos') return true;
                return estante.livros.length > 0;
            });
    }, [estantes, busca, filtro]);

    function abrirDetalhes(livro) {
        navigation.navigate('DetalhesLivro', {
            livroId: livro.livro_id
        });
    }

    function abrirAdicionarNaPrateleira(estante) {
        navigation.navigate('TodosLivros', {
            estanteId: estante.id,
            estanteNome: estante.nome
        });
    }

    function renderLivro(livro) {
        if (livro.visualizacao === 'deitado') {
            return (
                <Pressable
                    key={String(livro.livro_id)}
                    onPress={() => abrirDetalhes(livro)}
                    style={({ pressed }) => [
                        styles.livroDeitado,
                        {
                            backgroundColor: corLivro(livro),
                            opacity: pressed ? 0.72 : 1
                        }
                    ]}
                >
                    {livro.lombada_url ? (
                        <Image
                            source={{ uri: livro.lombada_url }}
                            style={styles.lombadaDeitadaImagem}
                            resizeMode="cover"
                        />
                    ) : (
                        <Text
                            numberOfLines={1}
                            style={styles.tituloDeitado}
                        >
                            {livro.titulo}
                        </Text>
                    )}
                </Pressable>
            );
        }

        if (livro.visualizacao === 'lombada') {
            return (
                <Pressable
                    key={String(livro.livro_id)}
                    onPress={() => abrirDetalhes(livro)}
                    style={({ pressed }) => [
                        styles.lombada,
                        {
                            backgroundColor: corLivro(livro),
                            opacity: pressed ? 0.72 : 1
                        }
                    ]}
                >
                    {livro.lombada_url ? (
                        <Image
                            source={{ uri: livro.lombada_url }}
                            style={styles.lombadaImagem}
                            resizeMode="cover"
                        />
                    ) : (
                        <Text
                            numberOfLines={2}
                            style={styles.tituloLombada}
                        >
                            {livro.titulo}
                        </Text>
                    )}
                </Pressable>
            );
        }

        return (
            <Pressable
                key={String(livro.livro_id)}
                onPress={() => abrirDetalhes(livro)}
                style={({ pressed }) => [
                    styles.capaWrapper,
                    { opacity: pressed ? 0.72 : 1 }
                ]}
            >
                <BookCover
                    uri={livro.capa_url}
                    isbn={livro.isbn}
                    titulo={livro.titulo}
                    style={styles.capa}
                    iconSize={25}
                />
            </Pressable>
        );
    }

    function renderEstante(estante) {
        return (
            <View
                key={String(estante.id)}
                style={styles.estante}
            >
                <View
                    style={[
                        styles.nomeEstante,
                        { backgroundColor: theme.colors.surface }
                    ]}
                >
                    <Text
                        style={[
                            styles.nomeEstanteTexto,
                            { color: theme.colors.text }
                        ]}
                    >
                        {estante.nome}
                    </Text>
                </View>

                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.livrosRow}
                >
                    {estante.livros.map(renderLivro)}

                    {!busca.trim() && filtro === 'todos' && (
                        <Pressable
                            onPress={() => abrirAdicionarNaPrateleira(estante)}
                            accessibilityRole="button"
                            accessibilityLabel={
                                `Adicionar livros à prateleira ${estante.nome}`
                            }
                            style={({ pressed }) => [
                                styles.adicionarLivro,
                                {
                                    backgroundColor: theme.colors.surface,
                                    opacity: pressed ? 0.65 : 1
                                }
                            ]}
                        >
                            <Ionicons
                                name="add"
                                size={26}
                                color={theme.colors.text}
                            />
                        </Pressable>
                    )}
                </ScrollView>

                <View style={styles.prateleira}>
                    <View style={styles.tabuado} />

                    <View style={styles.suportes}>
                        <View style={styles.suporte} />
                        <View style={styles.suporte} />
                    </View>
                </View>
            </View>
        );
    }

    return (
        <SafeAreaView
            style={[
                styles.container,
                { backgroundColor: theme.colors.background }
            ]}
        >
            <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                contentContainerStyle={styles.content}
            >
                <View style={styles.header}>
                    <Pressable
                        onPress={() =>
                            setFiltrosAbertos(valor => !valor)
                        }
                        style={({ pressed }) => [
                            styles.headerButton,
                            {
                                backgroundColor: theme.colors.surface,
                                opacity: pressed ? 0.7 : 1
                            }
                        ]}
                    >
                        <Ionicons
                            name="options-outline"
                            size={24}
                            color={theme.colors.text}
                        />
                    </Pressable>

                    <View
                        style={[
                            styles.headerTitle,
                            { backgroundColor: theme.colors.surface }
                        ]}
                    >
                        <Text
                            variant="headlineSmall"
                            style={[
                                styles.title,
                                { color: theme.colors.text }
                            ]}
                        >
                            Sua biblioteca
                        </Text>
                    </View>

                    <Pressable
                        onPress={() =>
                            navigation.navigate('ArrumarEstante')
                        }
                        style={({ pressed }) => [
                            styles.headerButton,
                            {
                                backgroundColor: theme.colors.surface,
                                opacity: pressed ? 0.7 : 1
                            }
                        ]}
                    >
                        <Ionicons
                            name="pencil-outline"
                            size={23}
                            color={theme.colors.text}
                        />
                    </Pressable>
                </View>

                <Pressable
                    onPress={() => navigation.navigate('TodosLivros')}
                    style={({ pressed }) => [
                        styles.allBooksButton,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.outline,
                            opacity: pressed ? 0.72 : 1
                        }
                    ]}
                >
                    <View
                        style={[
                            styles.allBooksIcon,
                            {
                                backgroundColor:
                                    theme.colors.surfaceVariant
                            }
                        ]}
                    >
                        <Ionicons
                            name="library-outline"
                            size={22}
                            color={theme.colors.primary}
                        />
                    </View>

                    <View style={styles.allBooksText}>
                        <Text
                            style={[
                                styles.allBooksTitle,
                                { color: theme.colors.text }
                            ]}
                        >
                            Todos os meus livros
                        </Text>

                        <Text
                            style={[
                                styles.allBooksDescription,
                                { color: theme.colors.textSecondary }
                            ]}
                        >
                            Veja também os livros que não estão em prateleiras
                        </Text>
                    </View>

                    <Ionicons
                        name="chevron-forward"
                        size={20}
                        color={theme.colors.textSecondary}
                    />
                </Pressable>

                {filtrosAbertos && (
                    <View style={styles.filtrosArea}>
                        <CrownlyInput
                            value={busca}
                            onChangeText={setBusca}
                            placeholder="Pesquisar nas prateleiras..."
                            icon="search-outline"
                            autoCapitalize="none"
                            autoCorrect={false}
                        />

                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.filtros}
                        >
                            {FILTROS.map(([id, nome]) => {
                                const ativo = filtro === id;

                                return (
                                    <Pressable
                                        key={id}
                                        onPress={() => setFiltro(id)}
                                        style={[
                                            styles.filtro,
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
                                            style={{
                                                color: ativo
                                                    ? theme.colors.onPrimary
                                                    : theme.colors.text
                                            }}
                                        >
                                            {nome}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </ScrollView>
                    </View>
                )}

                {carregando ? (
                    <View style={styles.loading}>
                        <ActivityIndicator
                            size="large"
                            color={theme.colors.primary}
                        />
                    </View>
                ) : (
                    <>
                        {estantesVisiveis.map(renderEstante)}

                        {!estantes.length && (
                            <View style={styles.noShelves}>
                                <Ionicons
                                    name="albums-outline"
                                    size={37}
                                    color={theme.colors.textSecondary}
                                />

                                <Text
                                    style={[
                                        styles.noShelvesTitle,
                                        { color: theme.colors.text }
                                    ]}
                                >
                                    Nenhuma prateleira
                                </Text>

                                <Text
                                    style={[
                                        styles.noShelvesText,
                                        {
                                            color:
                                                theme.colors.textSecondary
                                        }
                                    ]}
                                >
                                    Seus livros continuam disponíveis em
                                    “Todos os meus livros”. Crie prateleiras
                                    apenas se quiser organizá-los.
                                </Text>
                            </View>
                        )}

                        {!busca.trim() && filtro === 'todos' && (
                            <Pressable
                                onPress={() => setModalNovaEstante(true)}
                                style={({ pressed }) => [
                                    styles.novaEstante,
                                    {
                                        backgroundColor:
                                            theme.colors.surface,
                                        borderColor: theme.colors.outline,
                                        opacity: pressed ? 0.7 : 1
                                    }
                                ]}
                            >
                                <Ionicons
                                    name="add"
                                    size={22}
                                    color={theme.colors.text}
                                />

                                <Text
                                    style={[
                                        styles.novaEstanteTexto,
                                        { color: theme.colors.text }
                                    ]}
                                >
                                    Adicionar prateleira
                                </Text>
                            </Pressable>
                        )}
                    </>
                )}
            </ScrollView>

            <Modal
                transparent
                visible={modalNovaEstante}
                animationType="fade"
                onRequestClose={() => {
                    if (!criando) setModalNovaEstante(false);
                }}
            >
                <Pressable
                    style={styles.modalOverlay}
                    onPress={() => {
                        if (!criando) setModalNovaEstante(false);
                    }}
                />

                <KeyboardAvoidingView
                    style={styles.modalContainer}
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    pointerEvents="box-none"
                >
                    <View
                        style={[
                            styles.modalBox,
                            {
                                backgroundColor:
                                    theme.colors.background
                            }
                        ]}
                    >
                        <Text
                            variant="titleLarge"
                            style={[
                                styles.modalTitle,
                                { color: theme.colors.text }
                            ]}
                        >
                            Nova prateleira
                        </Text>

                        <CrownlyInput
                            label="Nome"
                            value={nomeNovaEstante}
                            onChangeText={setNomeNovaEstante}
                            placeholder="Ex.: Romantasia"
                            icon="albums-outline"
                        />

                        <Button
                            mode="contained"
                            onPress={criarEstante}
                            loading={criando}
                            disabled={criando || !nomeNovaEstante.trim()}
                            style={styles.modalButton}
                        >
                            Criar prateleira
                        </Button>
                    </View>
                </KeyboardAvoidingView>
            </Modal>

            <Portal>
                <Dialog
                    visible={Boolean(erro)}
                    onDismiss={() => setErro('')}
                    style={{ backgroundColor: theme.colors.surface }}
                >
                    <Dialog.Title style={{ color: theme.colors.text }}>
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
    container: { flex: 1 },

    content: {
        paddingTop: 18,
        paddingBottom: 120
    },

    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 22,
        gap: 12
    },

    headerButton: {
        width: 52,
        height: 52,
        borderRadius: 21,
        justifyContent: 'center',
        alignItems: 'center'
    },

    headerTitle: {
        flex: 1,
        minHeight: 52,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 10
    },

    title: {
        fontWeight: '700'
    },

    allBooksButton: {
        minHeight: 75,
        flexDirection: 'row',
        alignItems: 'center',
        marginHorizontal: 22,
        marginTop: 20,
        paddingHorizontal: 13,
        borderWidth: 1,
        borderRadius: 21
    },

    allBooksIcon: {
        width: 43,
        height: 43,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 14
    },

    allBooksText: {
        flex: 1,
        marginHorizontal: 12
    },

    allBooksTitle: {
        fontSize: 14,
        fontWeight: '700'
    },

    allBooksDescription: {
        marginTop: 3,
        fontSize: 10,
        lineHeight: 14
    },

    filtrosArea: {
        marginTop: 10,
        paddingHorizontal: 22
    },

    filtros: {
        gap: 8,
        paddingTop: 14,
        paddingBottom: 4
    },

    filtro: {
        borderWidth: 1,
        borderRadius: 20,
        paddingHorizontal: 15,
        paddingVertical: 8
    },

    estante: {
        marginTop: 34
    },

    nomeEstante: {
        alignSelf: 'flex-start',
        marginLeft: 22,
        paddingHorizontal: 15,
        paddingVertical: 8,
        borderRadius: 16,
        marginBottom: 8
    },

    nomeEstanteTexto: {
        fontSize: 16,
        fontWeight: '700'
    },

    livrosRow: {
        minHeight: 155,
        alignItems: 'flex-end',
        paddingHorizontal: 22,
        gap: 3
    },

    capaWrapper: {
        width: 93,
        height: 140
    },

    capa: {
        width: 93,
        height: 140,
        borderRadius: 2
    },

    lombada: {
        width: 34,
        height: 140,
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden'
    },

    lombadaImagem: {
        width: '100%',
        height: '100%'
    },

    tituloLombada: {
        width: 118,
        color: '#FFFFFF',
        fontSize: 10,
        fontWeight: '700',
        textAlign: 'center',
        transform: [{ rotate: '-90deg' }]
    },

    livroDeitado: {
        width: 105,
        height: 30,
        borderRadius: 2,
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden'
    },

    lombadaDeitadaImagem: {
        width: 30,
        height: 105,
        transform: [{ rotate: '90deg' }]
    },

    tituloDeitado: {
        color: '#FFFFFF',
        fontSize: 9,
        fontWeight: '700',
        paddingHorizontal: 8
    },

    adicionarLivro: {
        width: 52,
        height: 52,
        borderRadius: 26,
        justifyContent: 'center',
        alignItems: 'center',
        marginHorizontal: 18,
        marginBottom: 36
    },

    prateleira: {
        marginTop: 0
    },

    tabuado: {
        height: 10,
        backgroundColor: '#3D281B',
        marginHorizontal: 22,
        borderRadius: 4
    },

    suportes: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginHorizontal: 70
    },

    suporte: {
        width: 0,
        height: 0,
        borderLeftWidth: 9,
        borderRightWidth: 9,
        borderTopWidth: 14,
        borderLeftColor: 'transparent',
        borderRightColor: 'transparent',
        borderTopColor: '#3D281B'
    },

    noShelves: {
        alignItems: 'center',
        paddingHorizontal: 40,
        paddingTop: 55,
        paddingBottom: 5
    },

    noShelvesTitle: {
        marginTop: 12,
        fontSize: 16,
        fontWeight: '700'
    },

    noShelvesText: {
        marginTop: 5,
        fontSize: 11,
        lineHeight: 17,
        textAlign: 'center'
    },

    novaEstante: {
        marginHorizontal: 22,
        marginTop: 48,
        minHeight: 62,
        borderWidth: 1.5,
        borderStyle: 'dashed',
        borderRadius: 25,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 10
    },

    novaEstanteTexto: {
        fontSize: 16,
        fontWeight: '700'
    },

    loading: {
        paddingVertical: 100
    },

    modalOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.4)'
    },

    modalContainer: {
        flex: 1,
        justifyContent: 'center',
        paddingHorizontal: 24
    },

    modalBox: {
        borderRadius: 28,
        padding: 22
    },

    modalTitle: {
        fontWeight: '700'
    },

    modalButton: {
        marginTop: 22,
        borderRadius: 18
    }
});