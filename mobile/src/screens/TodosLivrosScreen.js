import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
    Dimensions,
    FlatList,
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
import BookCover from '../components/BookCover';
import CrownlyInput from '../components/CrownlyInput';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const NUM_COLUNAS = 3;
const MARGEM_HORIZONTAL = 20;
const ESPACO_LIVROS = 12;

const LARGURA_LIVRO =
    (SCREEN_WIDTH -
        MARGEM_HORIZONTAL * 2 -
        ESPACO_LIVROS * (NUM_COLUNAS - 1)) / NUM_COLUNAS;

const ALTURA_CAPA = LARGURA_LIVRO * 1.5;

const FILTROS = [
    { id: 'todos', nome: 'Todos' },
    { id: 'lendo', nome: 'Lendo' },
    { id: 'quero_ler', nome: 'Quero ler' },
    { id: 'lido', nome: 'Lidos' },
    { id: 'pausado', nome: 'Pausados' },
    { id: 'abandonado', nome: 'Abandonados' },
    { id: 'favoritos', nome: 'Favoritos' }
];

function normalizarTexto(texto = '') {
    return String(texto)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

function mensagemErro(error, fallback) {
    return error?.mensagem || error?.message || fallback;
}

function idLivro(livro) {
    return String(livro?.livro_id ?? '');
}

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

    // Exclusão múltipla de livros
    const [modoSelecao, setModoSelecao] = useState(false);
    const [selecionados, setSelecionados] = useState([]);
    const [confirmarExclusao, setConfirmarExclusao] = useState(false);
    const [removendo, setRemovendo] = useState(false);

    const removendoRef = useRef(false);

    useFocusEffect(
        useCallback(() => {
            let ativo = true;

            async function iniciar() {
                if (!token) {
                    setLivros([]);
                    setEstantes([]);
                    setCarregando(false);
                    return;
                }

                try {
                    setErro('');
                    setCarregando(true);

                    const [dadosBiblioteca, dadosEstantes] =
                        await Promise.all([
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

                    if (!ativo) return;

                    setLivros(
                        Array.isArray(dadosBiblioteca?.livros)
                            ? dadosBiblioteca.livros
                            : []
                    );

                    setEstantes(
                        Array.isArray(dadosEstantes)
                            ? dadosEstantes
                            : []
                    );
                } catch (error) {
                    if (!ativo) return;

                    setErro(
                        mensagemErro(
                            error,
                            'Não foi possível carregar seus livros.'
                        )
                    );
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

    async function carregar() {
        if (!token) return;

        try {
            setErro('');

            const [dadosBiblioteca, dadosEstantes] =
                await Promise.all([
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
                Array.isArray(dadosBiblioteca?.livros)
                    ? dadosBiblioteca.livros
                    : []
            );

            setEstantes(
                Array.isArray(dadosEstantes)
                    ? dadosEstantes
                    : []
            );
        } catch (error) {
            setErro(
                mensagemErro(
                    error,
                    'Não foi possível atualizar sua biblioteca.'
                )
            );
        }
    }

    const livrosFiltrados = useMemo(() => {
        const termo = normalizarTexto(busca);

        return livros.filter(livro => {
            const titulo = normalizarTexto(livro.titulo);
            const autor = normalizarTexto(livro.autor);

            if (
                termo &&
                !titulo.includes(termo) &&
                !autor.includes(termo)
            ) {
                return false;
            }

            if (filtro === 'todos') return true;

            if (filtro === 'favoritos') {
                return Boolean(Number(livro.favorito));
            }

            return normalizarTexto(livro.status) === filtro;
        });
    }, [livros, busca, filtro]);

    const livrosSelecionados = useMemo(() => {
        const ids = new Set(selecionados);

        return livros.filter(livro => ids.has(idLivro(livro)));
    }, [livros, selecionados]);

    function iniciarSelecao() {
        if (removendoRef.current) return;

        setLivroEstante(null);
        setSelecionados([]);
        setModoSelecao(true);
    }

    function cancelarSelecao() {
        if (removendoRef.current) return;

        setConfirmarExclusao(false);
        setSelecionados([]);
        setModoSelecao(false);
    }

    function alternarSelecao(livro) {
        if (removendoRef.current) return;

        const id = idLivro(livro);

        if (!id) {
            setErro('Não foi possível identificar esse livro.');
            return;
        }

        setSelecionados(anteriores =>
            anteriores.includes(id)
                ? anteriores.filter(item => item !== id)
                : [...anteriores, id]
        );
    }

    function selecionarVisiveis() {
        if (removendoRef.current) return;

        const ids = livrosFiltrados
            .map(idLivro)
            .filter(Boolean);

        setSelecionados(anteriores =>
            [...new Set([...anteriores, ...ids])]
        );
    }

    function solicitarExclusao() {
        if (removendoRef.current || !livrosSelecionados.length) return;

        setConfirmarExclusao(true);
    }

    async function removerSelecionados() {
        if (
            removendoRef.current ||
            !token ||
            !livrosSelecionados.length
        ) {
            return;
        }

        removendoRef.current = true;
        setRemovendo(true);
        setConfirmarExclusao(false);

        const removerIds = livrosSelecionados
            .map(idLivro)
            .filter(Boolean);

        const removidos = [];
        const falharam = [];

        try {
            for (const id of removerIds) {
                try {
                    // Mesma rota de remoção usada em DetalhesLivroScreen.
                    await api(
                        `/livros/${encodeURIComponent(id)}/biblioteca`,
                        {
                            method: 'DELETE',
                            headers: {
                                Authorization: `Bearer ${token}`
                            }
                        }
                    );

                    removidos.push(id);
                } catch (error) {
                    console.warn(
                        'Erro ao remover livro da biblioteca:',
                        id,
                        mensagemErro(error, 'Falha na remoção.')
                    );

                    falharam.push(id);
                }
            }

            // Retira da tela somente os livros removidos com sucesso.
            if (removidos.length) {
                const idsRemovidos = new Set(removidos);

                setLivros(anteriores =>
                    anteriores.filter(
                        livro => !idsRemovidos.has(idLivro(livro))
                    )
                );
            }

            if (falharam.length) {
                // Mantém selecionados os livros que não foram removidos.
                setSelecionados(falharam);
                setModoSelecao(true);

                setErro(
                    falharam.length === removerIds.length
                        ? 'Não foi possível remover os livros selecionados. Nenhum deles foi removido.'
                        : `${removidos.length} livro(s) removido(s). Não foi possível remover ${falharam.length} livro(s). Os que falharam continuam selecionados.`
                );
            } else {
                setSelecionados([]);
                setModoSelecao(false);
            }

            // Atualiza também os vínculos exibidos com as prateleiras.
            await carregar();
        } finally {
            removendoRef.current = false;
            setRemovendo(false);
        }
    }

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
                mensagemErro(
                    error,
                    'Não foi possível adicionar o livro à prateleira.'
                )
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
                mensagemErro(
                    error,
                    'Não foi possível tirar o livro da prateleira.'
                )
            );
        } finally {
            setAlterandoEstante(false);
        }
    }

    function abrirDetalhes(livro) {
        if (modoSelecao) {
            alternarSelecao(livro);
            return;
        }

        navigation.navigate('DetalhesLivro', {
            livroId: livro.livro_id
        });
    }

    function renderLivro({ item }) {
        const selecionado = selecionados.includes(idLivro(item));

        return (
            <View style={styles.bookCard}>
                <Pressable
                    onPress={() => abrirDetalhes(item)}
                    accessibilityRole="button"
                    accessibilityLabel={
                        modoSelecao
                            ? `${selecionado ? 'Desmarcar' : 'Selecionar'} ${item.titulo}`
                            : `Abrir detalhes de ${item.titulo}`
                    }
                    style={({ pressed }) => [
                        styles.bookPress,
                        { opacity: pressed ? 0.72 : 1 }
                    ]}
                >
                    <View
                        style={[
                            styles.coverWrapper,
                            modoSelecao &&
                                selecionado && {
                                    borderColor: theme.colors.primary,
                                    borderWidth: 3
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

                        {modoSelecao && (
                            <View
                                pointerEvents="none"
                                style={[
                                    styles.selectionOverlay,
                                    {
                                        backgroundColor: selecionado
                                            ? 'rgba(0,0,0,0.25)'
                                            : 'transparent'
                                    }
                                ]}
                            >
                                <View
                                    style={[
                                        styles.selectionIcon,
                                        {
                                            backgroundColor: selecionado
                                                ? theme.colors.primary
                                                : 'rgba(0,0,0,0.50)',
                                            borderColor: '#FFFFFF'
                                        }
                                    ]}
                                >
                                    <Ionicons
                                        name={
                                            selecionado
                                                ? 'checkmark'
                                                : 'ellipse-outline'
                                        }
                                        size={17}
                                        color="#FFFFFF"
                                    />
                                </View>
                            </View>
                        )}
                    </View>

                    <Text
                        numberOfLines={2}
                        ellipsizeMode="tail"
                        style={[
                            styles.bookTitle,
                            { color: theme.colors.text }
                        ]}
                    >
                        {item.titulo}
                    </Text>

                    <Text
                        numberOfLines={1}
                        ellipsizeMode="tail"
                        style={[
                            styles.bookAuthor,
                            { color: theme.colors.textSecondary }
                        ]}
                    >
                        {item.autor || 'Autor não informado'}
                    </Text>
                </Pressable>

                {modoSelecao ? (
                    <Pressable
                        onPress={() => alternarSelecao(item)}
                        style={[
                            styles.shelfButton,
                            styles.selectButton,
                            {
                                backgroundColor: selecionado
                                    ? theme.colors.primary
                                    : theme.colors.surface,
                                borderColor: selecionado
                                    ? theme.colors.primary
                                    : theme.colors.outline
                            }
                        ]}
                    >
                        <Ionicons
                            name={
                                selecionado
                                    ? 'checkbox'
                                    : 'square-outline'
                            }
                            size={16}
                            color={
                                selecionado
                                    ? theme.colors.onPrimary
                                    : theme.colors.textSecondary
                            }
                        />

                        <Text
                            numberOfLines={1}
                            style={[
                                styles.shelfButtonText,
                                {
                                    color: selecionado
                                        ? theme.colors.onPrimary
                                        : theme.colors.text
                                }
                            ]}
                        >
                            {selecionado ? 'Selecionado' : 'Selecionar'}
                        </Text>
                    </Pressable>
                ) : (
                    <Pressable
                        onPress={() => setLivroEstante(item)}
                        style={({ pressed }) => [
                            styles.shelfButton,
                            {
                                backgroundColor: theme.colors.surface,
                                borderColor: theme.colors.outline,
                                opacity: pressed ? 0.65 : 1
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
                )}
            </View>
        );
    }

    function renderCabecalho() {
        return (
            <View style={styles.header}>
                <Pressable
                    onPress={() => {
                        if (modoSelecao) cancelarSelecao();
                        else navigation.goBack();
                    }}
                    disabled={removendo}
                    style={({ pressed }) => [
                        styles.headerButton,
                        {
                            backgroundColor: theme.colors.surface,
                            opacity: pressed ? 0.7 : 1
                        }
                    ]}
                >
                    <Ionicons
                        name={
                            modoSelecao
                                ? 'close'
                                : 'chevron-back'
                        }
                        size={27}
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
                        variant="titleLarge"
                        numberOfLines={1}
                        style={[
                            styles.title,
                            { color: theme.colors.text }
                        ]}
                    >
                        {modoSelecao
                            ? `${selecionados.length} selecionado(s)`
                            : 'Todos os meus livros'}
                    </Text>
                </View>

                {!modoSelecao && (
                    <Pressable
                        onPress={iniciarSelecao}
                        disabled={carregando || !livros.length}
                        accessibilityRole="button"
                        accessibilityLabel="Selecionar livros para remover"
                        style={({ pressed }) => [
                            styles.headerButton,
                            {
                                backgroundColor: theme.colors.surface,
                                opacity:
                                    carregando || !livros.length
                                        ? 0.4
                                        : pressed
                                            ? 0.7
                                            : 1
                            }
                        ]}
                    >
                        <Ionicons
                            name="trash-outline"
                            size={24}
                            color={theme.colors.error}
                        />
                    </Pressable>
                )}

                {!modoSelecao && (
                    <Pressable
                        onPress={() => navigation.navigate('AdicionarLivro')}
                        style={({ pressed }) => [
                            styles.headerButton,
                            {
                                backgroundColor: theme.colors.surface,
                                opacity: pressed ? 0.7 : 1
                            }
                        ]}
                    >
                        <Ionicons
                            name="add"
                            size={27}
                            color={theme.colors.text}
                        />
                    </Pressable>
                )}
            </View>
        );
    }

    function renderFiltros() {
        return (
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
                        const ativo = filtro === item.id;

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

                <View style={styles.totalRow}>
                    {!carregando && (
                        <Text
                            style={[
                                styles.totalText,
                                { color: theme.colors.textSecondary }
                            ]}
                        >
                            {livrosFiltrados.length}
                            {livrosFiltrados.length === 1
                                ? ' livro'
                                : ' livros'}
                        </Text>
                    )}

                    {modoSelecao &&
                        livrosFiltrados.length > 0 &&
                        !removendo && (
                            <Pressable
                                onPress={selecionarVisiveis}
                                style={styles.selectAll}
                            >
                                <Text
                                    style={[
                                        styles.selectAllText,
                                        { color: theme.colors.primary }
                                    ]}
                                >
                                    Selecionar visíveis
                                </Text>
                            </Pressable>
                        )}
                </View>
            </View>
        );
    }

    function renderVazio() {
        const semLivros = livros.length === 0;
        const filtrando = filtro !== 'todos';
        const pesquisando = Boolean(busca.trim());

        return (
            <View style={styles.empty}>
                <View
                    style={[
                        styles.emptyIcon,
                        { backgroundColor: theme.colors.surfaceVariant }
                    ]}
                >
                    <Ionicons
                        name={semLivros ? 'library-outline' : 'search-outline'}
                        size={34}
                        color={theme.colors.primary}
                    />
                </View>

                <Text
                    style={[
                        styles.emptyTitle,
                        { color: theme.colors.text }
                    ]}
                >
                    {semLivros
                        ? 'Nenhum livro por aqui'
                        : 'Nenhum livro encontrado'}
                </Text>

                <Text
                    style={[
                        styles.emptyText,
                        { color: theme.colors.textSecondary }
                    ]}
                >
                    {semLivros
                        ? 'Os livros que você salvar no Crownly aparecerão aqui, mesmo que não estejam em nenhuma prateleira.'
                        : pesquisando
                            ? 'Não encontramos livros com esse título ou autor.'
                            : filtrando
                                ? 'Você ainda não possui livros nesse filtro.'
                                : 'Nenhum livro disponível.'}
                </Text>

                {semLivros &&
                    !pesquisando &&
                    !filtrando &&
                    !modoSelecao && (
                        <Button
                            mode="contained"
                            onPress={() => navigation.navigate('AdicionarLivro')}
                            style={styles.emptyButton}
                        >
                            Adicionar livro
                        </Button>
                    )}

                {!semLivros &&
                    (filtrando || pesquisando) && (
                        <Button
                            mode="outlined"
                            onPress={() => {
                                setFiltro('todos');
                                setBusca('');
                            }}
                            style={styles.emptyButton}
                        >
                            Limpar filtros
                        </Button>
                    )}
            </View>
        );
    }

    function renderDialogoPrateleiras() {
        return (
            <Dialog
                visible={Boolean(livroEstante)}
                onDismiss={() => {
                    if (!alterandoEstante) setLivroEstante(null);
                }}
                style={{ backgroundColor: theme.colors.surface }}
            >
                <Dialog.Title style={{ color: theme.colors.text }}>
                    Escolher prateleira
                </Dialog.Title>

                <Dialog.Content>
                    <Text
                        numberOfLines={2}
                        style={[
                            styles.dialogBook,
                            { color: theme.colors.textSecondary }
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
                                        backgroundColor:
                                            theme.colors.surfaceVariant,
                                        opacity: pressed ? 0.65 : 1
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
                                            { color: theme.colors.error }
                                        ]}
                                    >
                                        Tirar da prateleira
                                    </Text>

                                    <Text
                                        style={[
                                            styles.dialogShelfDescription,
                                            {
                                                color:
                                                    theme.colors.textSecondary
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
                                livroEstante?.estante_id === estante.id;

                            const quantidade = Array.isArray(estante.livros)
                                ? estante.livros.length
                                : 0;

                            return (
                                <Pressable
                                    key={String(estante.id)}
                                    disabled={atual || alterandoEstante}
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
                                        name={
                                            atual
                                                ? 'checkmark-circle'
                                                : 'albums-outline'
                                        }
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
                                                { color: theme.colors.text }
                                            ]}
                                        >
                                            {estante.nome}
                                        </Text>

                                        <Text
                                            style={[
                                                styles.dialogShelfDescription,
                                                {
                                                    color:
                                                        theme.colors.textSecondary
                                                }
                                            ]}
                                        >
                                            {quantidade}
                                            {quantidade === 1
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
                                    { color: theme.colors.textSecondary }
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
        );
    }

    function renderDialogoExclusao() {
        const quantidade = livrosSelecionados.length;

        return (
            <Dialog
                visible={confirmarExclusao}
                onDismiss={() => {
                    if (!removendo) setConfirmarExclusao(false);
                }}
                style={{ backgroundColor: theme.colors.surface }}
            >
                <Dialog.Icon
                    icon="trash-can-outline"
                    color={theme.colors.error}
                />

                <Dialog.Title
                    style={[
                        styles.deleteDialogTitle,
                        { color: theme.colors.text }
                    ]}
                >
                    {quantidade === 1
                        ? 'Remover da biblioteca?'
                        : `Remover ${quantidade} livros?`}
                </Dialog.Title>

                <Dialog.Content>
                    <Text
                        style={[
                            styles.deleteDescription,
                            { color: theme.colors.textSecondary }
                        ]}
                    >
                        {quantidade === 1
                            ? `Deseja remover “${livrosSelecionados[0]?.titulo || 'este livro'}” da sua biblioteca?`
                            : `Deseja remover os ${quantidade} livros selecionados da sua biblioteca?`}
                    </Text>

                    <Text
                        style={[
                            styles.deleteWarning,
                            { color: theme.colors.textSecondary }
                        ]}
                    >
                        Os livros também serão retirados das prateleiras
                        em que estiverem. O histórico e outros dados de
                        leitura relacionados poderão ser afetados.
                    </Text>
                </Dialog.Content>

                <Dialog.Actions>
                    <Button
                        onPress={() => setConfirmarExclusao(false)}
                        disabled={removendo}
                        textColor={theme.colors.textSecondary}
                    >
                        Cancelar
                    </Button>

                    <Button
                        onPress={removerSelecionados}
                        disabled={removendo}
                        loading={removendo}
                        textColor={theme.colors.error}
                    >
                        Remover
                    </Button>
                </Dialog.Actions>
            </Dialog>
        );
    }

    return (
        <SafeAreaView
            style={[
                styles.container,
                { backgroundColor: theme.colors.background }
            ]}
        >
            {renderCabecalho()}
            {renderFiltros()}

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
                    numColumns={NUM_COLUNAS}
                    keyExtractor={(item, index) =>
                        String(
                            item.biblioteca_id ||
                            item.livro_id ||
                            index
                        )
                    }
                    renderItem={renderLivro}
                    extraData={{
                        modoSelecao,
                        selecionados
                    }}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag"
                    contentContainerStyle={[
                        styles.list,
                        modoSelecao && styles.listInSelection
                    ]}
                    columnWrapperStyle={styles.row}
                    initialNumToRender={12}
                    maxToRenderPerBatch={12}
                    removeClippedSubviews={false}
                />
            ) : (
                renderVazio()
            )}

            {modoSelecao && (
                <View
                    style={[
                        styles.selectionFooter,
                        {
                            backgroundColor: theme.colors.surface,
                            borderTopColor: theme.colors.outline
                        }
                    ]}
                >
                    <View style={styles.selectionFooterText}>
                        <Text
                            style={[
                                styles.selectedCount,
                                { color: theme.colors.text }
                            ]}
                        >
                            {selecionados.length}
                            {selecionados.length === 1
                                ? ' livro selecionado'
                                : ' livros selecionados'}
                        </Text>

                        <Text
                            style={[
                                styles.selectedHint,
                                { color: theme.colors.textSecondary }
                            ]}
                        >
                            Toque nas capas para selecionar
                        </Text>
                    </View>

                    <Button
                        mode="contained"
                        icon="trash-can-outline"
                        buttonColor={theme.colors.error}
                        textColor="#FFFFFF"
                        onPress={solicitarExclusao}
                        disabled={
                            !selecionados.length || removendo
                        }
                        loading={removendo}
                        style={styles.removeButton}
                        labelStyle={styles.removeButtonLabel}
                    >
                        Remover
                    </Button>
                </View>
            )}

            <Portal>
                {renderDialogoPrateleiras()}
                {renderDialogoExclusao()}

                <Dialog
                    visible={Boolean(erro)}
                    onDismiss={() => setErro('')}
                    style={{ backgroundColor: theme.colors.surface }}
                >
                    <Dialog.Title style={{ color: theme.colors.text }}>
                        Não foi possível concluir
                    </Dialog.Title>

                    <Dialog.Content>
                        <Text style={{ color: theme.colors.textSecondary }}>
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
        gap: 8,
        paddingHorizontal: 20,
        paddingTop: 14
    },

    headerButton: {
        width: 43,
        height: 50,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 17
    },

    headerTitle: {
        flex: 1,
        minWidth: 0,
        minHeight: 50,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 17,
        paddingHorizontal: 5
    },

    title: {
        fontSize: 18,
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

    totalRow: {
        minHeight: 30,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 8
    },

    totalText: {
        fontSize: 11
    },

    selectAll: {
        paddingHorizontal: 5,
        paddingVertical: 6
    },

    selectAllText: {
        fontSize: 11,
        fontWeight: '700'
    },

    loading: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center'
    },

    list: {
        paddingHorizontal: MARGEM_HORIZONTAL,
        paddingBottom: 100
    },

    listInSelection: {
        paddingBottom: 135
    },

    row: {
        justifyContent: 'flex-start',
        columnGap: ESPACO_LIVROS,
        alignItems: 'flex-start'
    },

    bookCard: {
        width: LARGURA_LIVRO,
        marginBottom: 24
    },

    bookPress: {
        width: LARGURA_LIVRO
    },

    coverWrapper: {
        width: LARGURA_LIVRO,
        height: ALTURA_CAPA,
        position: 'relative',
        overflow: 'hidden',
        borderRadius: 8,
        borderColor: 'transparent',
        borderWidth: 0
    },

    cover: {
        width: '100%',
        height: '100%',
        borderRadius: 8,
        overflow: 'hidden'
    },

    selectionOverlay: {
        ...StyleSheet.absoluteFillObject,
        alignItems: 'flex-end',
        padding: 7
    },

    selectionIcon: {
        width: 27,
        height: 27,
        borderRadius: 14,
        borderWidth: 1.5,
        alignItems: 'center',
        justifyContent: 'center'
    },

    bookTitle: {
        marginTop: 7,
        height: 30,
        fontSize: 11,
        lineHeight: 15,
        fontWeight: '700',
        textAlignVertical: 'top'
    },

    bookAuthor: {
        marginTop: 3,
        height: 15,
        fontSize: 9,
        lineHeight: 15,
        textAlignVertical: 'top'
    },

    shelfButton: {
        height: 33,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        marginTop: 7,
        paddingHorizontal: 7,
        borderWidth: 1,
        borderRadius: 10
    },

    selectButton: {
        justifyContent: 'center'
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

    selectionFooter: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 17,
        paddingTop: 13,
        paddingBottom: 18,
        borderTopWidth: 1,
        gap: 9
    },

    selectionFooterText: {
        flex: 1,
        gap: 3
    },

    selectedCount: {
        fontSize: 13,
        fontWeight: '700'
    },

    selectedHint: {
        fontSize: 10
    },

    removeButton: {
        borderRadius: 14
    },

    removeButtonLabel: {
        fontSize: 12,
        fontWeight: '700'
    },

    deleteDialogTitle: {
        textAlign: 'center',
        fontWeight: '700'
    },

    deleteDescription: {
        fontSize: 14,
        lineHeight: 21,
        textAlign: 'center'
    },

    deleteWarning: {
        fontSize: 12,
        lineHeight: 19,
        marginTop: 13,
        textAlign: 'center'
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