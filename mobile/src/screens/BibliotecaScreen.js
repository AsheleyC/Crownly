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

// Tamanhos originais dos livros.
const LARGURA_CAPA = 93;
const ALTURA_CAPA = 140;
const LARGURA_LOMBADA = 34;
const ALTURA_LIVRO = 140;
const ALTURA_DEITADO = 25;
const LARGURA_DEITADO = 115;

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

function organizarLivros(livros = []) {
    return [...livros].sort(
        (a, b) => Number(a.ordem || 0) - Number(b.ordem || 0)
    );
}

function criarGrupos(livros = []) {
    const grupos = [];
    let pilha = [];

    function finalizarPilha() {
        if (pilha.length) {
            grupos.push({
                tipo: 'pilha',
                id: `pilha-${pilha[0].livro_id}`,
                livros: [...pilha]
            });

            pilha = [];
        }
    }

    for (const livro of organizarLivros(livros)) {
        if (livro.visualizacao === 'deitado') {
            pilha.push(livro);

            if (pilha.length === 4) {
                finalizarPilha();
            }
        } else {
            finalizarPilha();

            grupos.push({
                tipo: 'livro',
                id: `livro-${livro.livro_id}`,
                livro
            });
        }
    }

    finalizarPilha();

    return grupos;
}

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
                    if (ativo) {
                        setEstantes([]);
                        setCarregando(false);
                    }

                    return;
                }

                try {
                    setCarregando(true);
                    setErro('');

                    const dados = await api('/estantes', {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    });

                    if (ativo) {
                        setEstantes(
                            Array.isArray(dados) ? dados : []
                        );
                    }
                } catch (error) {
                    if (ativo) {
                        setErro(
                            error?.message ||
                            'Não foi possível carregar suas prateleiras.'
                        );
                    }
                } finally {
                    if (ativo) {
                        setCarregando(false);
                    }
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

            setEstantes(
                Array.isArray(dados) ? dados : []
            );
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
            !String(livro.titulo || '')
                .toLowerCase()
                .includes(termo) &&
            !String(livro.autor || '')
                .toLowerCase()
                .includes(termo)
        ) {
            return false;
        }

        if (filtro === 'todos') {
            return true;
        }

        if (filtro === 'favoritos') {
            return Boolean(Number(livro.favorito));
        }

        return livro.status === filtro;
    }

    const estantesVisiveis = useMemo(() => {
        return estantes
            .map(estante => ({
                ...estante,
                livros: organizarLivros(
                    estante.livros || []
                ).filter(filtrarLivro)
            }))
            .filter(estante => {
                if (
                    !busca.trim() &&
                    filtro === 'todos'
                ) {
                    return true;
                }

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
                            source={{
                                uri: livro.lombada_url
                            }}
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
                    {
                        opacity: pressed ? 0.72 : 1
                    }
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

    function renderPilha(grupo) {
        return (
            <View
                key={grupo.id}
                style={styles.pilha}
            >
                {grupo.livros.map(livro => (
                    <Pressable
                        key={String(livro.livro_id)}
                        onPress={() =>
                            abrirDetalhes(livro)
                        }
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
                                source={{
                                    uri: livro.lombada_url
                                }}
                                style={
                                    styles.lombadaDeitadaImagem
                                }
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
                ))}
            </View>
        );
    }

    function renderEstante(estante) {
        const grupos = criarGrupos(
            estante.livros || []
        );

        return (
            <View
                key={String(estante.id)}
                style={styles.estante}
            >
                <View
                    style={[
                        styles.nomeEstante,
                        {
                            backgroundColor:
                                theme.colors.surface
                        }
                    ]}
                >
                    <Text
                        style={[
                            styles.nomeEstanteTexto,
                            {
                                color: theme.colors.text
                            }
                        ]}
                    >
                        {estante.nome}
                    </Text>
                </View>

                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={
                        styles.livrosRow
                    }
                >
                    {grupos.map(grupo =>
                        grupo.tipo === 'pilha'
                            ? renderPilha(grupo)
                            : renderLivro(grupo.livro)
                    )}

                    {!busca.trim() &&
                        filtro === 'todos' && (
                            <Pressable
                                onPress={() =>
                                    abrirAdicionarNaPrateleira(
                                        estante
                                    )
                                }
                                accessibilityRole="button"
                                accessibilityLabel={
                                    `Adicionar livros à prateleira ${estante.nome}`
                                }
                                style={({ pressed }) => [
                                    styles.adicionarLivro,
                                    {
                                        backgroundColor:
                                            theme.colors.surface,
                                        opacity:
                                            pressed ? 0.65 : 1
                                    }
                                ]}
                            >
                                <Ionicons
                                    name="add"
                                    size={26}
                                    color={
                                        theme.colors.text
                                    }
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
                {
                    backgroundColor:
                        theme.colors.background
                }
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
                            setFiltrosAbertos(
                                valor => !valor
                            )
                        }
                        style={({ pressed }) => [
                            styles.headerButton,
                            {
                                backgroundColor:
                                    theme.colors.surface,
                                opacity:
                                    pressed ? 0.7 : 1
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
                            {
                                backgroundColor:
                                    theme.colors.surface
                            }
                        ]}
                    >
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
                            Sua biblioteca
                        </Text>
                    </View>

                    <Pressable
                        onPress={() =>
                            navigation.navigate(
                                'ArrumarEstante'
                            )
                        }
                        style={({ pressed }) => [
                            styles.headerButton,
                            {
                                backgroundColor:
                                    theme.colors.surface,
                                opacity:
                                    pressed ? 0.7 : 1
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
                    onPress={() =>
                        navigation.navigate('TodosLivros')
                    }
                    style={({ pressed }) => [
                        styles.allBooksButton,
                        {
                            backgroundColor:
                                theme.colors.surface,
                            borderColor:
                                theme.colors.outline,
                            opacity:
                                pressed ? 0.72 : 1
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
                                {
                                    color:
                                        theme.colors.text
                                }
                            ]}
                        >
                            Todos os meus livros
                        </Text>

                        <Text
                            style={[
                                styles.allBooksDescription,
                                {
                                    color:
                                        theme.colors.textSecondary
                                }
                            ]}
                        >
                            Veja também os livros que não estão em prateleiras
                        </Text>
                    </View>

                    <Ionicons
                        name="chevron-forward"
                        size={20}
                        color={
                            theme.colors.textSecondary
                        }
                    />
                </Pressable>

                {filtrosAbertos && (
                    <View style={styles.filtrosArea}>
                        <CrownlyInput
                            value={busca}
                            onChangeText={setBusca}
                            placeholder="Pesquisar nas prateleiras..."
                            icon="magnify"
                            autoCapitalize="none"
                            autoCorrect={false}
                        />

                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={
                                false
                            }
                            contentContainerStyle={
                                styles.filtros
                            }
                        >
                            {FILTROS.map(
                                ([id, nome]) => {
                                    const ativo =
                                        filtro === id;

                                    return (
                                        <Pressable
                                            key={id}
                                            onPress={() =>
                                                setFiltro(id)
                                            }
                                            style={[
                                                styles.filtro,
                                                {
                                                    backgroundColor:
                                                        ativo
                                                            ? theme.colors.primary
                                                            : theme.colors.surface,
                                                    borderColor:
                                                        ativo
                                                            ? theme.colors.primary
                                                            : theme.colors.outline
                                                }
                                            ]}
                                        >
                                            <Text
                                                style={{
                                                    color:
                                                        ativo
                                                            ? theme.colors.onPrimary
                                                            : theme.colors.text
                                                }}
                                            >
                                                {nome}
                                            </Text>
                                        </Pressable>
                                    );
                                }
                            )}
                        </ScrollView>
                    </View>
                )}

                {carregando ? (
                    <View style={styles.loading}>
                        <ActivityIndicator
                            size="large"
                            color={
                                theme.colors.primary
                            }
                        />
                    </View>
                ) : (
                    <>
                        {estantesVisiveis.map(
                            renderEstante
                        )}

                        {!estantes.length && (
                            <View
                                style={styles.noShelves}
                            >
                                <Ionicons
                                    name="albums-outline"
                                    size={37}
                                    color={
                                        theme.colors.textSecondary
                                    }
                                />

                                <Text
                                    style={[
                                        styles.noShelvesTitle,
                                        {
                                            color:
                                                theme.colors.text
                                        }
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

                        {!busca.trim() &&
                            filtro === 'todos' && (
                                <Pressable
                                    onPress={() =>
                                        setModalNovaEstante(
                                            true
                                        )
                                    }
                                    style={({ pressed }) => [
                                        styles.novaEstante,
                                        {
                                            backgroundColor:
                                                theme.colors.surface,
                                            borderColor:
                                                theme.colors.outline,
                                            opacity:
                                                pressed ? 0.7 : 1
                                        }
                                    ]}
                                >
                                    <Ionicons
                                        name="add"
                                        size={22}
                                        color={
                                            theme.colors.text
                                        }
                                    />

                                    <Text
                                        style={[
                                            styles.novaEstanteTexto,
                                            {
                                                color:
                                                    theme.colors.text
                                            }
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
                    if (!criando) {
                        setModalNovaEstante(false);
                    }
                }}
            >
                <View style={styles.modalRoot}>
                    <Pressable
                        style={styles.modalOverlay}
                        onPress={() => {
                            if (!criando) {
                                setModalNovaEstante(
                                    false
                                );
                            }
                        }}
                    />

                    <KeyboardAvoidingView
                        style={styles.modalContainer}
                        behavior={
                            Platform.OS === 'ios'
                                ? 'padding'
                                : 'height'
                        }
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
                                    {
                                        color:
                                            theme.colors.text
                                    }
                                ]}
                            >
                                Nova prateleira
                            </Text>

                            <CrownlyInput
                                label="Nome"
                                value={nomeNovaEstante}
                                onChangeText={
                                    setNomeNovaEstante
                                }
                                placeholder="Ex.: Romantasia"
                                icon="bookshelf"
                            />

                            <Button
                                mode="contained"
                                onPress={criarEstante}
                                loading={criando}
                                disabled={
                                    criando ||
                                    !nomeNovaEstante.trim()
                                }
                                style={
                                    styles.modalButton
                                }
                            >
                                Criar prateleira
                            </Button>
                        </View>
                    </KeyboardAvoidingView>
                </View>
            </Modal>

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
                        Não foi possível concluir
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
                            textColor={
                                theme.colors.primary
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
        minHeight: ALTURA_LIVRO + 10,
        alignItems: 'flex-end',
        paddingHorizontal: 22,
        gap: 3
    },

    capaWrapper: {
        width: LARGURA_CAPA,
        height: ALTURA_CAPA
    },

    capa: {
        width: LARGURA_CAPA,
        height: ALTURA_CAPA,
        borderRadius: 2
    },

    lombada: {
        width: LARGURA_LOMBADA,
        height: ALTURA_LIVRO,
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
        borderRadius: 2
    },

    lombadaImagem: {
        width: '100%',
        height: '100%'
    },

    tituloLombada: {
        color: '#FFFFFF',
        fontSize: 9,
        textAlign: 'center',
        transform: [{ rotate: '-90deg' }],
        width: ALTURA_LIVRO - 10
    },

    pilha: {
        width: LARGURA_DEITADO,
        height: ALTURA_LIVRO,
        justifyContent: 'flex-end'
    },

    livroDeitado: {
        width: LARGURA_DEITADO,
        height: ALTURA_DEITADO,
        overflow: 'hidden',
        borderRadius: 2,
        marginTop: 1
    },

    lombadaDeitadaImagem: {
        width: '100%',
        height: '100%'
    },

    tituloDeitado: {
        color: '#FFFFFF',
        fontSize: 9,
        fontWeight: '600',
        marginHorizontal: 6,
        textAlignVertical: 'center',
        flex: 1
    },

    // Um pouco mais distante do último livro.
    adicionarLivro: {
        width: 37,
        height: 48,
        alignSelf: 'flex-end',
        marginLeft: 12,
        marginBottom: 10,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 13
    },

    prateleira: {
        height: 24,
        marginTop: 0
    },

    tabuado: {
        height: 10,
        backgroundColor: '#9D745B',
        borderTopWidth: 2,
        borderTopColor: '#C79A76',
        borderBottomWidth: 2,
        borderBottomColor: '#79523E'
    },

    suportes: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginHorizontal: 50
    },

    suporte: {
        width: 13,
        height: 14,
        backgroundColor: '#79523E',
        borderBottomLeftRadius: 4,
        borderBottomRightRadius: 4
    },

    noShelves: {
        marginTop: 50,
        alignItems: 'center',
        paddingHorizontal: 35
    },

    noShelvesTitle: {
        marginTop: 12,
        fontSize: 18,
        fontWeight: '700'
    },

    noShelvesText: {
        marginTop: 7,
        fontSize: 12,
        lineHeight: 19,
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

    modalRoot: {
        flex: 1,
        justifyContent: 'center'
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