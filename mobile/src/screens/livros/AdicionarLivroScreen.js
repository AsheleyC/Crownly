import React, { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, FlatList, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Button, Dialog, Portal, SegmentedButtons, Text, useTheme } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';
import CrownlyInput from '../../components/CrownlyInput';
import BookCover from '../../components/BookCover';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const SHEET_MAX_HEIGHT = SCREEN_HEIGHT * 0.92;
const SHEET_COLLAPSED_HEIGHT = SCREEN_HEIGHT * 0.56;
const SHEET_COLLAPSED_OFFSET = SHEET_MAX_HEIGHT - SHEET_COLLAPSED_HEIGHT;

const GRID_GAP = 12;
const HORIZONTAL_PADDING = 22;
const CARD_WIDTH = (SCREEN_WIDTH - HORIZONTAL_PADDING * 2 - GRID_GAP * 2) / 3;
const COVER_HEIGHT = CARD_WIDTH * 1.5;
const LIMITE_POR_PAGINA = 9;

const STATUS = [
    { id: 'quero_ler', nome: 'Quero ler', icon: 'bookmark-outline' },
    { id: 'lendo', nome: 'Lendo', icon: 'book-outline' },
    { id: 'lido', nome: 'Lido', icon: 'checkmark-circle-outline' }
];

const FORMATOS = [
    { id: 'fisico', nome: 'Físico', icon: 'book-outline' },
    { id: 'kindle', nome: 'Kindle', icon: 'tablet-portrait-outline' },
    { id: 'ebook', nome: 'E-book', icon: 'document-text-outline' },
    { id: 'audiobook', nome: 'Áudio', icon: 'headset-outline' }
];

const CATEGORIAS = [
    { id: 'todos', nome: 'Todos', query: 'language:por AND (subject:fiction OR subject:romance OR subject:fantasy OR subject:history OR subject:biography OR subject:science OR subject:technology OR subject:mystery)' },
    { id: 'romance', nome: 'Romance', query: 'language:por AND subject:romance' },
    { id: 'fantasia', nome: 'Fantasia', query: 'language:por AND subject:fantasy' },
    { id: 'romantasia', nome: 'Romantasia', query: 'language:por AND subject:romance AND subject:fantasy' },
    { id: 'classicos', nome: 'Clássicos', query: 'language:por AND (subject:classics OR subject:"classic literature")' },
    { id: 'misterio', nome: 'Mistério', query: 'language:por AND (subject:mystery OR subject:detective)' },
    { id: 'ficcao_cientifica', nome: 'Ficção científica', query: 'language:por AND subject:"science fiction"' },
    { id: 'biografia', nome: 'Biografia', query: 'language:por AND (subject:biography OR subject:autobiography)' },
    { id: 'historia', nome: 'História', query: 'language:por AND subject:history' },
    { id: 'tecnologia', nome: 'Tecnologia', query: 'language:por AND (subject:technology OR subject:computers OR subject:programming)' },
    { id: 'jovem_adulto', nome: 'Jovem adulto', query: 'language:por AND (subject:"young adult" OR subject:"juvenile fiction")' }
];

function mensagemDoErro(error, fallback = 'Algo deu errado. Tente novamente.') {
    if (typeof error === 'string' && error.trim()) return error.trim();
    if (typeof error?.message === 'string' && error.message.trim()) return error.message.trim();
    if (typeof error?.mensagem === 'string' && error.mensagem.trim()) return error.mensagem.trim();
    return fallback;
}

function normalizarTexto(texto = '') {
    return String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function normalizarIsbn(valor = '') {
    return String(valor).replace(/[^0-9Xx]/g, '').toUpperCase();
}

function ehIsbnBrasileiro(isbn) {
    const valor = normalizarIsbn(isbn);

    if (valor.length === 13) return valor.startsWith('97885') || valor.startsWith('97865');
    if (valor.length === 10) return valor.startsWith('85') || valor.startsWith('65');

    return false;
}

function organizarCategoria(livros = []) {
    const unicos = [];
    const ids = new Set();

    for (const livro of livros) {
        if (!livro?.provider_id || !livro?.titulo) continue;

        const chave = livro.open_library_work_id || livro.provider_id;

        if (ids.has(chave)) continue;

        ids.add(chave);
        unicos.push(livro);
    }

    unicos.sort((a, b) => {
        let pontosA = 0;
        let pontosB = 0;

        if (ehIsbnBrasileiro(a.isbn_13 || a.isbn)) pontosA += 5000;
        if (ehIsbnBrasileiro(b.isbn_13 || b.isbn)) pontosB += 5000;
        if (a.idioma === 'pt') pontosA += 1000;
        if (b.idioma === 'pt') pontosB += 1000;
        if (a.capa_url) pontosA += 300;
        if (b.capa_url) pontosB += 300;
        if (a.autor) pontosA += 100;
        if (b.autor) pontosB += 100;

        return pontosB - pontosA;
    });

    const diversificados = [];
    const quantidadePorAutor = new Map();

    for (const livro of unicos) {
        const autor = normalizarTexto(livro.autor || 'desconhecido');
        const quantidade = quantidadePorAutor.get(autor) || 0;

        if (quantidade >= 2) continue;

        quantidadePorAutor.set(autor, quantidade + 1);
        diversificados.push(livro);
    }

    for (const livro of unicos) {
        if (!diversificados.includes(livro)) diversificados.push(livro);
    }

    return diversificados;
}

export default function AdicionarLivroScreen({ navigation, route }) {
    const theme = useTheme();
    const { token } = useAuth();

    const estanteId = route?.params?.estanteId || null;
    const estanteNome = route?.params?.estanteNome || null;

    const requisicaoAtual = useRef(0);
    const podeCarregarMais = useRef(false);
    const cacheCategorias = useRef(new Map());

    const sheetTranslateY = useRef(new Animated.Value(SHEET_COLLAPSED_OFFSET)).current;
    const sheetPosicao = useRef(SHEET_COLLAPSED_OFFSET);
    const sheetInicioArraste = useRef(SHEET_COLLAPSED_OFFSET);

    const [sheetExpandido, setSheetExpandido] = useState(false);
    const [modo, setModo] = useState('catalogo');
    const [busca, setBusca] = useState('');
    const [resultados, setResultados] = useState([]);
    const [tipoLista, setTipoLista] = useState('categoria');
    const [categoriaAtual, setCategoriaAtual] = useState('todos');
    const [termoPesquisado, setTermoPesquisado] = useState('');
    const [pagina, setPagina] = useState(1);
    const [temMais, setTemMais] = useState(false);
    const [carregando, setCarregando] = useState(false);
    const [carregandoMais, setCarregandoMais] = useState(false);
    const [isbn, setIsbn] = useState('');
    const [erro, setErro] = useState('');
    const [dialogo, setDialogo] = useState({ visivel: false, titulo: '', mensagem: '', voltar: false });
    const [livroSelecionado, setLivroSelecionado] = useState(null);
    const [modalLivro, setModalLivro] = useState(false);
    const [status, setStatus] = useState('quero_ler');
    const [formato, setFormato] = useState('fisico');
    const [paginaAtual, setPaginaAtual] = useState('0');
    const [adicionando, setAdicionando] = useState(false);
    const [tituloManual, setTituloManual] = useState('');
    const [autorManual, setAutorManual] = useState('');
    const [capaManual, setCapaManual] = useState('');
    const [isbnManual, setIsbnManual] = useState('');
    const [paginasManual, setPaginasManual] = useState('');
    const [generoManual, setGeneroManual] = useState('');
    const [editoraManual, setEditoraManual] = useState('');
    const [anoManual, setAnoManual] = useState('');
    const [descricaoManual, setDescricaoManual] = useState('');
    const [cameraAberta, setCameraAberta] = useState(false);
    const [escaneando, setEscaneando] = useState(false);

    const [permission, requestPermission] = useCameraPermissions();

    useEffect(() => {
        if (!token) return;
        carregarCategoria('todos');
    }, [token]);

    function moverSheet(expandir) {
        const destino = expandir ? 0 : SHEET_COLLAPSED_OFFSET;

        sheetPosicao.current = destino;
        setSheetExpandido(expandir);

        Animated.spring(sheetTranslateY, {
            toValue: destino,
            useNativeDriver: true,
            damping: 22,
            stiffness: 220,
            mass: 0.85
        }).start();
    }

    const sheetPanResponder = useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () => false,

            onMoveShouldSetPanResponder: (_, gesto) => {
                return Math.abs(gesto.dy) > 4 && Math.abs(gesto.dy) > Math.abs(gesto.dx);
            },

            onPanResponderGrant: () => {
                sheetInicioArraste.current = sheetPosicao.current;
            },

            onPanResponderMove: (_, gesto) => {
                const novaPosicao = Math.max(
                    0,
                    Math.min(
                        SHEET_COLLAPSED_OFFSET,
                        sheetInicioArraste.current + gesto.dy
                    )
                );

                sheetPosicao.current = novaPosicao;
                sheetTranslateY.setValue(novaPosicao);
            },

            onPanResponderRelease: (_, gesto) => {
                if (gesto.vy < -0.35) {
                    moverSheet(true);
                    return;
                }

                if (gesto.vy > 0.35) {
                    moverSheet(false);
                    return;
                }

                moverSheet(sheetPosicao.current < SHEET_COLLAPSED_OFFSET / 2);
            },

            onPanResponderTerminate: () => {
                moverSheet(sheetPosicao.current < SHEET_COLLAPSED_OFFSET / 2);
            },

            onPanResponderTerminationRequest: () => false
        })
    ).current;

    function abrirDialogo(titulo, mensagem, voltar = false) {
        setDialogo({
            visivel: true,
            titulo,
            mensagem,
            voltar
        });
    }

    function fecharDialogo() {
        const voltar = dialogo.voltar;

        setDialogo({
            visivel: false,
            titulo: '',
            mensagem: '',
            voltar: false
        });

        if (voltar) navigation.goBack();
    }

    function tratarErroAdicao(error, tituloLivro) {
        const mensagem = mensagemDoErro(error, 'Não foi possível adicionar o livro.');
        const mensagemNormalizada = normalizarTexto(mensagem);

        setErro('');
        setModalLivro(false);

        if (mensagemNormalizada.includes('ja esta na sua biblioteca')) {
            abrirDialogo(
                'Livro já adicionado',
                tituloLivro
                    ? `“${tituloLivro}” já está na sua biblioteca.`
                    : 'Esse livro já está na sua biblioteca.'
            );

            return;
        }

        abrirDialogo(
            'Não foi possível adicionar',
            mensagem
        );
    }

    function obterCategoria(id) {
        return CATEGORIAS.find(item => item.id === id) || CATEGORIAS[0];
    }

    function aplicarDadosCategoria(id, dados) {
        setCategoriaAtual(id);
        setTipoLista('categoria');
        setTermoPesquisado('');
        setResultados(dados.resultados || []);
        setPagina(dados.pagina || 1);
        setTemMais(Boolean(dados.temMais));
    }

    async function carregarCategoria(id, ignorarCache = false) {
        const categoria = obterCategoria(id);

        requisicaoAtual.current += 1;
        const numeroRequisicao = requisicaoAtual.current;

        setCategoriaAtual(id);
        setTipoLista('categoria');
        setTermoPesquisado('');
        setBusca('');
        setErro('');

        if (!ignorarCache) {
            const cache = cacheCategorias.current.get(id);

            if (cache) {
                aplicarDadosCategoria(id, cache);
                return;
            }
        }

        try {
            setCarregando(true);
            setResultados([]);
            setPagina(1);
            setTemMais(false);

            const dados = await api(`/livros/catalogo?q=${encodeURIComponent(categoria.query)}&limit=${LIMITE_POR_PAGINA}&page=1`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            if (numeroRequisicao !== requisicaoAtual.current) return;

            const livros = organizarCategoria(dados.resultados || []);

            const cache = {
                resultados: livros,
                pagina: 1,
                temMais: Boolean(dados.tem_mais)
            };

            cacheCategorias.current.set(id, cache);
            aplicarDadosCategoria(id, cache);
        } catch (error) {
            if (numeroRequisicao === requisicaoAtual.current) {
                setErro(
                    mensagemDoErro(
                        error,
                        'Não foi possível carregar essa categoria.'
                    )
                );
            }
        } finally {
            if (numeroRequisicao === requisicaoAtual.current) {
                setCarregando(false);
            }
        }
    }

    function alterarBusca(valor) {
        setBusca(valor);

        if (erro) setErro('');

        if (!valor.trim() && tipoLista === 'busca') {
            requisicaoAtual.current += 1;

            const cache = cacheCategorias.current.get(categoriaAtual);

            setTipoLista('categoria');
            setTermoPesquisado('');

            if (cache) {
                aplicarDadosCategoria(categoriaAtual, cache);
            } else {
                carregarCategoria(categoriaAtual);
            }
        }
    }

    async function pesquisarCatalogo() {
        const termo = busca.trim();

        if (termo.length < 2) {
            setErro('Digite pelo menos 2 caracteres para pesquisar.');
            return;
        }

        if (carregando) return;

        requisicaoAtual.current += 1;
        const numeroRequisicao = requisicaoAtual.current;

        try {
            setErro('');
            setCarregando(true);
            setTipoLista('busca');
            setTermoPesquisado(termo);
            setResultados([]);
            setPagina(1);
            setTemMais(false);

            const dados = await api(`/livros/catalogo?q=${encodeURIComponent(termo)}&limit=${LIMITE_POR_PAGINA}&page=1`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            if (numeroRequisicao !== requisicaoAtual.current) return;

            const encontrados = dados.resultados || [];

            setResultados(encontrados);
            setPagina(1);
            setTemMais(Boolean(dados.tem_mais));

            if (!encontrados.length) {
                setErro(`Nenhum livro encontrado para "${termo}".`);
            }
        } catch (error) {
            if (numeroRequisicao === requisicaoAtual.current) {
                setErro(
                    mensagemDoErro(
                        error,
                        'Não foi possível pesquisar o catálogo.'
                    )
                );
            }
        } finally {
            if (numeroRequisicao === requisicaoAtual.current) {
                setCarregando(false);
            }
        }
    }

    async function carregarMaisResultados() {
        if (
            carregando ||
            carregandoMais ||
            !temMais ||
            !podeCarregarMais.current
        ) {
            return;
        }

        podeCarregarMais.current = false;

        const proximaPagina = pagina + 1;
        const query = tipoLista === 'categoria'
            ? obterCategoria(categoriaAtual).query
            : termoPesquisado;

        if (!query) return;

        try {
            setCarregandoMais(true);

            const dados = await api(`/livros/catalogo?q=${encodeURIComponent(query)}&limit=${LIMITE_POR_PAGINA}&page=${proximaPagina}`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            let novos = dados.resultados || [];

            if (tipoLista === 'categoria') {
                novos = organizarCategoria(novos);
            }

            setResultados(atuais => {
                const mapa = new Map();

                for (const livro of atuais) {
                    mapa.set(
                        `${livro.provider}-${livro.provider_id}`,
                        livro
                    );
                }

                for (const livro of novos) {
                    mapa.set(
                        `${livro.provider}-${livro.provider_id}`,
                        livro
                    );
                }

                const lista = Array.from(mapa.values());

                if (tipoLista === 'categoria') {
                    cacheCategorias.current.set(
                        categoriaAtual,
                        {
                            resultados: lista,
                            pagina: proximaPagina,
                            temMais: Boolean(dados.tem_mais)
                        }
                    );
                }

                return lista;
            });

            setPagina(proximaPagina);
            setTemMais(Boolean(dados.tem_mais));
        } catch (error) {
            setErro(
                mensagemDoErro(
                    error,
                    'Não foi possível carregar mais livros.'
                )
            );
        } finally {
            setCarregandoMais(false);
        }
    }

    async function pesquisarIsbn(isbnRecebido = isbn) {
        const valor = String(isbnRecebido || '').replace(/[^0-9Xx]/g, '');

        if (valor.length !== 10 && valor.length !== 13) {
            setErro(
                'Digite um ISBN válido com 10 ou 13 caracteres.'
            );

            return;
        }

        try {
            setErro('');
            setCarregando(true);

            const dados = await api(`/livros/isbn/${valor}`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            if (!dados.livro) {
                setErro(
                    'Nenhum livro foi encontrado com esse ISBN.'
                );

                return;
            }

            abrirLivro(dados.livro);
        } catch (error) {
            setErro(
                mensagemDoErro(
                    error,
                    'Não foi possível pesquisar esse ISBN.'
                )
            );
        } finally {
            setCarregando(false);
        }
    }

    function abrirLivro(livro) {
        setErro('');
        setLivroSelecionado(livro);
        setStatus('quero_ler');
        setFormato('fisico');
        setPaginaAtual('0');

        sheetPosicao.current = SHEET_COLLAPSED_OFFSET;
        sheetInicioArraste.current = SHEET_COLLAPSED_OFFSET;
        sheetTranslateY.setValue(SHEET_COLLAPSED_OFFSET);
        setSheetExpandido(false);

        setModalLivro(true);
    }

    function fecharModalLivro() {
        setModalLivro(false);
        setLivroSelecionado(null);
        setErro('');

        sheetPosicao.current = SHEET_COLLAPSED_OFFSET;
        sheetInicioArraste.current = SHEET_COLLAPSED_OFFSET;
        sheetTranslateY.setValue(SHEET_COLLAPSED_OFFSET);
        setSheetExpandido(false);
    }

    async function adicionarNaEstante(livroId) {
        if (!estanteId) return;

        await api(`/estantes/${estanteId}/livros`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
                livro_id: livroId
            })
        });
    }

    async function adicionarLivroApi() {
        if (!livroSelecionado) return;

        if (
            !livroSelecionado.provider ||
            !livroSelecionado.provider_id
        ) {
            setModalLivro(false);

            abrirDialogo(
                'Não foi possível adicionar',
                'Não foi possível identificar essa edição do livro.'
            );

            return;
        }

        try {
            setErro('');
            setAdicionando(true);

            const dados = await api('/livros', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    provider: livroSelecionado.provider,
                    provider_id: livroSelecionado.provider_id,
                    status,
                    formato,
                    pagina_atual: Number(paginaAtual) || 0
                })
            });

            if (estanteId && dados.livro?.id) {
                await adicionarNaEstante(
                    dados.livro.id
                );
            }

            setModalLivro(false);

            abrirDialogo(
                'Livro adicionado',
                estanteNome
                    ? `${dados.livro.titulo} foi adicionado à prateleira "${estanteNome}".`
                    : `${dados.livro.titulo} foi adicionado à sua biblioteca.`,
                true
            );
        } catch (error) {
            tratarErroAdicao(
                error,
                livroSelecionado?.titulo
            );
        } finally {
            setAdicionando(false);
        }
    }

    async function adicionarManual() {
        const titulo = tituloManual.trim();
        const autor = autorManual.trim();

        if (!titulo) {
            setErro(
                'Digite o título do livro.'
            );

            return;
        }

        if (!autor) {
            setErro(
                'Digite o nome do autor.'
            );

            return;
        }

        try {
            setErro('');
            setAdicionando(true);

            const dados = await api('/livros', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    titulo,
                    autor,
                    capa_url: capaManual.trim() || null,
                    isbn: isbnManual.trim() || null,
                    total_paginas: Number(paginasManual) || null,
                    genero: generoManual.trim() || null,
                    editora: editoraManual.trim() || null,
                    ano_publicacao: Number(anoManual) || null,
                    descricao: descricaoManual.trim() || null,
                    status,
                    formato,
                    pagina_atual: Number(paginaAtual) || 0
                })
            });

            if (estanteId && dados.livro?.id) {
                await adicionarNaEstante(
                    dados.livro.id
                );
            }

            abrirDialogo(
                'Livro adicionado',
                estanteNome
                    ? `${dados.livro.titulo} foi adicionado à prateleira "${estanteNome}".`
                    : `${dados.livro.titulo} foi adicionado à sua biblioteca.`,
                true
            );
        } catch (error) {
            tratarErroAdicao(
                error,
                titulo
            );
        } finally {
            setAdicionando(false);
        }
    }

    async function abrirCamera() {
        try {
            setErro('');

            let permissaoAtual = permission;

            if (!permissaoAtual?.granted) {
                permissaoAtual = await requestPermission();
            }

            if (!permissaoAtual?.granted) {
                setErro(
                    'Permita o acesso à câmera para escanear o ISBN.'
                );

                return;
            }

            setEscaneando(false);
            setCameraAberta(true);
        } catch {
            setErro(
                'Não foi possível abrir a câmera.'
            );
        }
    }

    async function codigoEscaneado({ data }) {
        if (escaneando) return;

        const valor = String(data || '').replace(/\D/g, '');

        if (
            valor.length !== 13 ||
            (
                !valor.startsWith('978') &&
                !valor.startsWith('979')
            )
        ) {
            return;
        }

        setEscaneando(true);
        setCameraAberta(false);
        setIsbn(valor);

        await pesquisarIsbn(valor);

        setTimeout(() => {
            setEscaneando(false);
        }, 1000);
    }

    function trocarModo(valor) {
        setModo(valor);
        setErro('');
    }

    function renderCabecalho() {
        return (
            <>
                <View style={styles.header}>
                    <Pressable
                        onPress={() => navigation.goBack()}
                        style={[
                            styles.headerButton,
                            {
                                backgroundColor: theme.colors.surface
                            }
                        ]}
                    >
                        <Ionicons
                            name="chevron-back"
                            size={28}
                            color={theme.colors.text}
                        />
                    </Pressable>

                    <View style={styles.headerText}>
                        <Text
                            variant="headlineSmall"
                            style={[
                                styles.title,
                                {
                                    color: theme.colors.text
                                }
                            ]}
                        >
                            Adicionar livro
                        </Text>

                        {!!estanteNome && (
                            <Text
                                numberOfLines={1}
                                style={[
                                    styles.shelfName,
                                    {
                                        color: theme.colors.textSecondary
                                    }
                                ]}
                            >
                                Para {estanteNome}
                            </Text>
                        )}
                    </View>

                    <View style={styles.headerSpace} />
                </View>

                <SegmentedButtons
                    value={modo}
                    onValueChange={trocarModo}
                    buttons={[
                        {
                            value: 'catalogo',
                            label: 'Catálogo',
                            icon: 'magnify'
                        },
                        {
                            value: 'isbn',
                            label: 'ISBN',
                            icon: 'barcode-scan'
                        },
                        {
                            value: 'manual',
                            label: 'Manual',
                            icon: 'pencil-outline'
                        }
                    ]}
                    style={styles.segmented}
                />
            </>
        );
    }

    function renderCategorias() {
        return (
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.categoriesContent}
            >
                {CATEGORIAS.map(categoria => {
                    const ativa =
                        tipoLista === 'categoria' &&
                        categoriaAtual === categoria.id;

                    return (
                        <Pressable
                            key={categoria.id}
                            onPress={() =>
                                carregarCategoria(
                                    categoria.id
                                )
                            }
                            style={[
                                styles.categoryChip,
                                {
                                    backgroundColor: ativa
                                        ? theme.colors.primary
                                        : theme.colors.surfaceVariant,
                                    borderColor: ativa
                                        ? theme.colors.primary
                                        : theme.colors.outline
                                }
                            ]}
                        >
                            <Text
                                style={[
                                    styles.categoryText,
                                    {
                                        color: ativa
                                            ? theme.colors.onPrimary
                                            : theme.colors.text
                                    }
                                ]}
                            >
                                {categoria.nome}
                            </Text>
                        </Pressable>
                    );
                })}
            </ScrollView>
        );
    }

    function renderLivroGrade({ item }) {
        return (
            <Pressable
                onPress={() => abrirLivro(item)}
                style={({ pressed }) => [
                    styles.gridBook,
                    {
                        opacity: pressed
                            ? 0.72
                            : 1
                    }
                ]}
            >
                <BookCover
                    uri={item.capa_url}
                    style={styles.gridCover}
                    iconSize={28}
                />

                <Text
                    numberOfLines={2}
                    style={[
                        styles.gridTitle,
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
                        styles.gridAuthor,
                        {
                            color: theme.colors.textSecondary
                        }
                    ]}
                >
                    {item.autor || 'Autor não informado'}
                </Text>
            </Pressable>
        );
    }

    function renderEscolhas() {
        return (
            <>
                <Text
                    style={[
                        styles.optionLabel,
                        {
                            color: theme.colors.textSecondary
                        }
                    ]}
                >
                    STATUS
                </Text>

                <View style={styles.optionGrid}>
                    {STATUS.map(item => {
                        const ativo = status === item.id;

                        return (
                            <Pressable
                                key={item.id}
                                onPress={() => {
                                    setStatus(item.id);

                                    if (
                                        modalLivro &&
                                        (
                                            item.id === 'lendo' ||
                                            item.id === 'lido'
                                        )
                                    ) {
                                        moverSheet(true);
                                    }
                                }}
                                style={[
                                    styles.optionButton,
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
                                <Ionicons
                                    name={item.icon}
                                    size={18}
                                    color={
                                        ativo
                                            ? theme.colors.onPrimary
                                            : theme.colors.text
                                    }
                                />

                                <Text
                                    style={[
                                        styles.optionButtonText,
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
                </View>

                <Text
                    style={[
                        styles.optionLabel,
                        {
                            color: theme.colors.textSecondary
                        }
                    ]}
                >
                    FORMATO
                </Text>

                <View style={styles.formatGrid}>
                    {FORMATOS.map(item => {
                        const ativo = formato === item.id;

                        return (
                            <Pressable
                                key={item.id}
                                onPress={() =>
                                    setFormato(item.id)
                                }
                                style={[
                                    styles.formatButton,
                                    {
                                        backgroundColor: ativo
                                            ? theme.colors.surfaceVariant
                                            : theme.colors.surface,
                                        borderColor: ativo
                                            ? theme.colors.primary
                                            : theme.colors.outline
                                    }
                                ]}
                            >
                                <Ionicons
                                    name={item.icon}
                                    size={19}
                                    color={
                                        ativo
                                            ? theme.colors.primary
                                            : theme.colors.textSecondary
                                    }
                                />

                                <Text
                                    style={[
                                        styles.formatButtonText,
                                        {
                                            color: ativo
                                                ? theme.colors.primary
                                                : theme.colors.text
                                        }
                                    ]}
                                >
                                    {item.nome}
                                </Text>
                            </Pressable>
                        );
                    })}
                </View>

                {(status === 'lendo' || status === 'lido') && (
                    <View style={styles.pageInput}>
                        <CrownlyInput
                            label="Página atual"
                            value={paginaAtual}
                            onChangeText={setPaginaAtual}
                            placeholder="0"
                            icon="bookmark-outline"
                            keyboardType="number-pad"
                        />
                    </View>
                )}
            </>
        );
    }

    function renderTopoCatalogo() {
        return (
            <View style={styles.catalogTop}>
                {renderCabecalho()}

                <View style={styles.searchRow}>
                    <View style={styles.searchInput}>
                        <CrownlyInput
                            value={busca}
                            onChangeText={alterarBusca}
                            placeholder="Buscar livros, autores..."
                            icon="search-outline"
                            returnKeyType="search"
                            onSubmitEditing={pesquisarCatalogo}
                        />
                    </View>

                    <Pressable
                        onPress={pesquisarCatalogo}
                        disabled={carregando}
                        style={({ pressed }) => [
                            styles.searchButton,
                            {
                                backgroundColor: theme.colors.primary,
                                opacity: carregando
                                    ? 0.65
                                    : pressed
                                        ? 0.78
                                        : 1
                            }
                        ]}
                    >
                        {carregando && tipoLista === 'busca' ? (
                            <ActivityIndicator
                                size="small"
                                color={theme.colors.onPrimary}
                            />
                        ) : (
                            <Ionicons
                                name="search"
                                size={23}
                                color={theme.colors.onPrimary}
                            />
                        )}
                    </Pressable>
                </View>

                {renderCategorias()}

                <View style={styles.listHeading}>
                    <Text
                        style={[
                            styles.listTitle,
                            {
                                color: theme.colors.text
                            }
                        ]}
                    >
                        {tipoLista === 'busca'
                            ? 'Resultados'
                            : obterCategoria(categoriaAtual).nome}
                    </Text>

                    {tipoLista === 'busca' && !!termoPesquisado && (
                        <Text
                            numberOfLines={1}
                            style={[
                                styles.searchTerm,
                                {
                                    color: theme.colors.textSecondary
                                }
                            ]}
                        >
                            “{termoPesquisado}”
                        </Text>
                    )}
                </View>
            </View>
        );
    }

    function renderRodapeCatalogo() {
        if (!carregandoMais) {
            return (
                <View style={styles.footerSpace} />
            );
        }

        return (
            <View style={styles.loadingMore}>
                <ActivityIndicator
                    size="small"
                    color={theme.colors.primary}
                />

                <Text
                    style={[
                        styles.loadingMoreText,
                        {
                            color: theme.colors.textSecondary
                        }
                    ]}
                >
                    Carregando mais livros...
                </Text>
            </View>
        );
    }

    function renderCatalogo() {
        return (
            <View style={styles.catalogContainer}>
                {renderTopoCatalogo()}

                {carregando && !resultados.length ? (
                    <View style={styles.mainLoading}>
                        <ActivityIndicator
                            size="large"
                            color={theme.colors.primary}
                        />

                        <Text
                            style={[
                                styles.mainLoadingText,
                                {
                                    color: theme.colors.textSecondary
                                }
                            ]}
                        >
                            Carregando livros...
                        </Text>
                    </View>
                ) : resultados.length ? (
                    <FlatList
                        data={resultados}
                        numColumns={3}
                        key="catalog-grid"
                        keyExtractor={item =>
                            `${item.provider}-${item.provider_id}`
                        }
                        renderItem={renderLivroGrade}
                        columnWrapperStyle={styles.gridRow}
                        contentContainerStyle={styles.gridContent}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                        keyboardDismissMode="on-drag"
                        initialNumToRender={6}
                        maxToRenderPerBatch={6}
                        updateCellsBatchingPeriod={50}
                        windowSize={4}
                        removeClippedSubviews={Platform.OS === 'android'}
                        onScrollBeginDrag={() => {
                            podeCarregarMais.current = true;
                        }}
                        onEndReached={carregarMaisResultados}
                        onEndReachedThreshold={0.35}
                        ListFooterComponent={renderRodapeCatalogo}
                    />
                ) : (
                    <View style={styles.emptyArea}>
                        <Ionicons
                            name="library-outline"
                            size={40}
                            color={theme.colors.textSecondary}
                        />

                        <Text
                            style={[
                                styles.emptyTitle,
                                {
                                    color: theme.colors.text
                                }
                            ]}
                        >
                            Nenhum livro encontrado
                        </Text>

                        <Text
                            style={[
                                styles.emptyText,
                                {
                                    color: theme.colors.textSecondary
                                }
                            ]}
                        >
                            Tente outra pesquisa ou escolha uma categoria.
                        </Text>
                    </View>
                )}
            </View>
        );
    }

    function renderIsbn() {
        return (
            <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                contentContainerStyle={styles.content}
            >
                {renderCabecalho()}

                <View style={styles.isbnArea}>
                    <View
                        style={[
                            styles.isbnIcon,
                            {
                                backgroundColor: theme.colors.surfaceVariant
                            }
                        ]}
                    >
                        <Ionicons
                            name="barcode-outline"
                            size={40}
                            color={theme.colors.primary}
                        />
                    </View>

                    <Text
                        variant="titleLarge"
                        style={[
                            styles.isbnTitle,
                            {
                                color: theme.colors.text
                            }
                        ]}
                    >
                        Buscar pelo ISBN
                    </Text>

                    <Text
                        style={[
                            styles.isbnDescription,
                            {
                                color: theme.colors.textSecondary
                            }
                        ]}
                    >
                        Digite o ISBN do livro ou escaneie o código de barras.
                    </Text>

                    <CrownlyInput
                        label="ISBN"
                        value={isbn}
                        onChangeText={valor => {
                            setIsbn(valor);
                            setErro('');
                        }}
                        placeholder="978..."
                        icon="barcode-outline"
                        keyboardType="number-pad"
                        returnKeyType="search"
                        onSubmitEditing={() =>
                            pesquisarIsbn()
                        }
                    />

                    <Button
                        mode="contained"
                        onPress={() =>
                            pesquisarIsbn()
                        }
                        loading={carregando}
                        disabled={carregando}
                        style={styles.isbnButton}
                        contentStyle={styles.buttonContent}
                    >
                        Buscar ISBN
                    </Button>

                    <Button
                        mode="outlined"
                        onPress={abrirCamera}
                        icon="camera-outline"
                        style={styles.cameraButton}
                        contentStyle={styles.buttonContent}
                    >
                        Escanear código de barras
                    </Button>
                </View>
            </ScrollView>
        );
    }

    function renderManual() {
        return (
            <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                contentContainerStyle={styles.content}
            >
                {renderCabecalho()}

                <View style={styles.manualArea}>
                    <Text
                        variant="titleLarge"
                        style={[
                            styles.manualTitle,
                            {
                                color: theme.colors.text
                            }
                        ]}
                    >
                        Cadastro manual
                    </Text>

                    <Text
                        style={[
                            styles.manualDescription,
                            {
                                color: theme.colors.textSecondary
                            }
                        ]}
                    >
                        Use esta opção quando o livro não estiver disponível no catálogo.
                    </Text>

                    <CrownlyInput
                        label="Título"
                        value={tituloManual}
                        onChangeText={valor => {
                            setTituloManual(valor);
                            setErro('');
                        }}
                        placeholder="Nome do livro"
                        icon="book-outline"
                    />

                    <CrownlyInput
                        label="Autor"
                        value={autorManual}
                        onChangeText={valor => {
                            setAutorManual(valor);
                            setErro('');
                        }}
                        placeholder="Nome do autor"
                        icon="person-outline"
                    />

                    <CrownlyInput
                        label="URL da capa"
                        value={capaManual}
                        onChangeText={valor => {
                            setCapaManual(valor);
                            setErro('');
                        }}
                        placeholder="https://..."
                        icon="image-outline"
                        autoCapitalize="none"
                    />

                    <CrownlyInput
                        label="Número de páginas"
                        value={paginasManual}
                        onChangeText={setPaginasManual}
                        placeholder="Ex.: 350"
                        icon="reader-outline"
                        keyboardType="number-pad"
                    />

                    <CrownlyInput
                        label="ISBN"
                        value={isbnManual}
                        onChangeText={setIsbnManual}
                        placeholder="Opcional"
                        icon="barcode-outline"
                        keyboardType="number-pad"
                    />

                    <CrownlyInput
                        label="Gênero"
                        value={generoManual}
                        onChangeText={setGeneroManual}
                        placeholder="Ex.: Fantasia"
                        icon="sparkles-outline"
                    />

                    <CrownlyInput
                        label="Editora"
                        value={editoraManual}
                        onChangeText={setEditoraManual}
                        placeholder="Nome da editora"
                        icon="business-outline"
                    />

                    <CrownlyInput
                        label="Ano de publicação"
                        value={anoManual}
                        onChangeText={setAnoManual}
                        placeholder="Ex.: 2026"
                        icon="calendar-outline"
                        keyboardType="number-pad"
                    />

                    <CrownlyInput
                        label="Descrição"
                        value={descricaoManual}
                        onChangeText={setDescricaoManual}
                        placeholder="Descrição..."
                        icon="document-text-outline"
                        multiline
                        numberOfLines={5}
                    />

                    {renderEscolhas()}

                    <Button
                        mode="contained"
                        onPress={adicionarManual}
                        loading={adicionando}
                        disabled={adicionando}
                        style={styles.manualButton}
                        contentStyle={styles.buttonContent}
                    >
                        Adicionar à biblioteca
                    </Button>
                </View>
            </ScrollView>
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
            <KeyboardAvoidingView
                style={styles.keyboard}
                behavior={
                    Platform.OS === 'ios'
                        ? 'padding'
                        : 'height'
                }
            >
                {modo === 'catalogo' && renderCatalogo()}
                {modo === 'isbn' && renderIsbn()}
                {modo === 'manual' && renderManual()}
            </KeyboardAvoidingView>

            <Modal
                transparent
                visible={modalLivro}
                animationType="fade"
                onRequestClose={fecharModalLivro}
            >
                <View style={styles.modalRoot}>
                    <Pressable
                        style={styles.modalOverlay}
                        onPress={fecharModalLivro}
                    />

                    <KeyboardAvoidingView
                        style={styles.modalKeyboard}
                        behavior={
                            Platform.OS === 'ios'
                                ? 'padding'
                                : 'height'
                        }
                    >
                        <Animated.View
                            style={[
                                styles.bottomSheet,
                                {
                                    backgroundColor: theme.colors.background,
                                    transform: [
                                        {
                                            translateY: sheetTranslateY
                                        }
                                    ]
                                }
                            ]}
                        >
                            <Pressable
                                {...sheetPanResponder.panHandlers}
                                onPress={() =>
                                    moverSheet(
                                        !sheetExpandido
                                    )
                                }
                                style={styles.dragArea}
                            >
                                <View
                                    style={[
                                        styles.handle,
                                        {
                                            backgroundColor: theme.colors.outline
                                        }
                                    ]}
                                />
                            </Pressable>

                            {livroSelecionado && (
                                <ScrollView
                                    showsVerticalScrollIndicator={false}
                                    keyboardShouldPersistTaps="handled"
                                    keyboardDismissMode="on-drag"
                                    scrollEnabled={sheetExpandido}
                                    contentContainerStyle={styles.sheetContent}
                                >
                                    <View style={styles.selectedBook}>
                                        <BookCover
                                            uri={livroSelecionado.capa_url}
                                            style={styles.selectedCover}
                                            iconSize={34}
                                        />

                                        <View style={styles.selectedInfo}>
                                            <Text
                                                numberOfLines={3}
                                                style={[
                                                    styles.selectedTitle,
                                                    {
                                                        color: theme.colors.text
                                                    }
                                                ]}
                                            >
                                                {livroSelecionado.titulo}
                                            </Text>

                                            <Text
                                                numberOfLines={2}
                                                style={[
                                                    styles.selectedAuthor,
                                                    {
                                                        color: theme.colors.textSecondary
                                                    }
                                                ]}
                                            >
                                                {livroSelecionado.autor || 'Autor não informado'}
                                            </Text>

                                            {!!livroSelecionado.titulo_original && (
                                                <Text
                                                    numberOfLines={2}
                                                    style={[
                                                        styles.selectedOriginal,
                                                        {
                                                            color: theme.colors.textSecondary
                                                        }
                                                    ]}
                                                >
                                                    {livroSelecionado.titulo_original}
                                                </Text>
                                            )}

                                            {!!livroSelecionado.total_paginas && (
                                                <Text
                                                    style={[
                                                        styles.selectedMeta,
                                                        {
                                                            color: theme.colors.textSecondary
                                                        }
                                                    ]}
                                                >
                                                    {livroSelecionado.total_paginas} páginas
                                                </Text>
                                            )}

                                            {!!livroSelecionado.editora && (
                                                <Text
                                                    numberOfLines={2}
                                                    style={[
                                                        styles.selectedMeta,
                                                        {
                                                            color: theme.colors.textSecondary
                                                        }
                                                    ]}
                                                >
                                                    {livroSelecionado.editora}
                                                </Text>
                                            )}

                                            {ehIsbnBrasileiro(
                                                livroSelecionado.isbn_13 ||
                                                livroSelecionado.isbn
                                            ) && (
                                                    <View
                                                        style={[
                                                            styles.brazilBadge,
                                                            {
                                                                backgroundColor: theme.colors.surfaceVariant
                                                            }
                                                        ]}
                                                    >
                                                        <Text
                                                            style={[
                                                                styles.brazilBadgeText,
                                                                {
                                                                    color: theme.colors.primary
                                                                }
                                                            ]}
                                                        >
                                                            Edição brasileira
                                                        </Text>
                                                    </View>
                                                )}
                                        </View>
                                    </View>

                                    {renderEscolhas()}

                                    <Button
                                        mode="contained"
                                        onPress={adicionarLivroApi}
                                        loading={adicionando}
                                        disabled={adicionando}
                                        style={styles.addButton}
                                        contentStyle={styles.buttonContent}
                                    >
                                        {estanteNome
                                            ? `Adicionar em ${estanteNome}`
                                            : 'Adicionar à biblioteca'}
                                    </Button>
                                </ScrollView>
                            )}
                        </Animated.View>
                    </KeyboardAvoidingView>
                </View>
            </Modal>

            <Modal
                visible={cameraAberta}
                animationType="slide"
                onRequestClose={() =>
                    setCameraAberta(false)
                }
            >
                <View style={styles.cameraContainer}>
                    <CameraView
                        style={StyleSheet.absoluteFillObject}
                        facing="back"
                        barcodeScannerSettings={{
                            barcodeTypes: ['ean13']
                        }}
                        onBarcodeScanned={
                            escaneando
                                ? undefined
                                : codigoEscaneado
                        }
                    />

                    <SafeAreaView style={styles.cameraContent}>
                        <View style={styles.cameraHeader}>
                            <Pressable
                                onPress={() =>
                                    setCameraAberta(false)
                                }
                                style={styles.cameraClose}
                            >
                                <Ionicons
                                    name="close"
                                    size={29}
                                    color="#FFFFFF"
                                />
                            </Pressable>

                            <Text style={styles.cameraTitle}>
                                Escaneie o ISBN
                            </Text>

                            <View style={styles.cameraSpace} />
                        </View>

                        <View style={styles.scanArea}>
                            <View style={styles.scanFrame} />
                        </View>

                        <Text style={styles.cameraInstruction}>
                            Posicione o código de barras do livro dentro da área.
                        </Text>
                    </SafeAreaView>
                </View>
            </Modal>

            <Portal>
                <Dialog
                    visible={Boolean(erro)}
                    onDismiss={() =>
                        setErro('')
                    }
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
                            onPress={() =>
                                setErro('')
                            }
                            textColor={theme.colors.primary}
                        >
                            OK
                        </Button>
                    </Dialog.Actions>
                </Dialog>

                <Dialog
                    visible={dialogo.visivel}
                    onDismiss={fecharDialogo}
                    style={{
                        backgroundColor: theme.colors.surface
                    }}
                >
                    <Dialog.Title
                        style={{
                            color: theme.colors.text
                        }}
                    >
                        {dialogo.titulo}
                    </Dialog.Title>

                    <Dialog.Content>
                        <Text
                            style={{
                                color: theme.colors.textSecondary
                            }}
                        >
                            {dialogo.mensagem}
                        </Text>
                    </Dialog.Content>

                    <Dialog.Actions>
                        <Button
                            onPress={fecharDialogo}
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

    keyboard: {
        flex: 1
    },

    catalogContainer: {
        flex: 1
    },

    catalogTop: {
        paddingTop: 14
    },

    content: {
        paddingHorizontal: 22,
        paddingTop: 14,
        paddingBottom: 70
    },

    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 22
    },

    headerButton: {
        width: 48,
        height: 48,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center'
    },

    headerText: {
        flex: 1,
        alignItems: 'center',
        paddingHorizontal: 8
    },

    title: {
        fontWeight: '700'
    },

    shelfName: {
        maxWidth: 200,
        marginTop: 2,
        fontSize: 11
    },

    headerSpace: {
        width: 48
    },

    segmented: {
        marginTop: 27,
        marginHorizontal: 22
    },

    searchRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
        marginTop: 22,
        paddingHorizontal: 22
    },

    searchInput: {
        flex: 1
    },

    searchButton: {
        width: 54,
        height: 54,
        marginTop: 6,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center'
    },

    categoriesContent: {
        gap: 9,
        paddingHorizontal: 22,
        paddingTop: 20,
        paddingBottom: 8
    },

    categoryChip: {
        height: 43,
        paddingHorizontal: 18,
        borderWidth: 1,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center'
    },

    categoryText: {
        fontSize: 12,
        fontWeight: '700'
    },

    listHeading: {
        flexDirection: 'row',
        alignItems: 'baseline',
        gap: 8,
        paddingHorizontal: 22,
        paddingTop: 18,
        paddingBottom: 13
    },

    listTitle: {
        fontSize: 24,
        fontWeight: '700'
    },

    searchTerm: {
        flex: 1,
        fontSize: 12
    },

    gridContent: {
        paddingHorizontal: 22,
        paddingBottom: 70
    },

    gridRow: {
        justifyContent: 'space-between',
        marginBottom: 22
    },

    gridBook: {
        width: CARD_WIDTH
    },

    gridCover: {
        width: CARD_WIDTH,
        height: COVER_HEIGHT,
        borderRadius: 9,
        overflow: 'hidden'
    },

    gridTitle: {
        marginTop: 7,
        fontSize: 11,
        lineHeight: 15,
        fontWeight: '700'
    },

    gridAuthor: {
        marginTop: 3,
        fontSize: 9,
        lineHeight: 12
    },

    mainLoading: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingBottom: 100
    },

    mainLoadingText: {
        marginTop: 12,
        fontSize: 12
    },

    emptyArea: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 35,
        paddingBottom: 100
    },

    emptyTitle: {
        marginTop: 13,
        fontSize: 16,
        fontWeight: '700'
    },

    emptyText: {
        marginTop: 5,
        fontSize: 12,
        lineHeight: 18,
        textAlign: 'center'
    },

    loadingMore: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 24
    },

    loadingMoreText: {
        fontSize: 12
    },

    footerSpace: {
        height: 20
    },

    isbnArea: {
        marginTop: 35
    },

    isbnIcon: {
        width: 70,
        height: 70,
        alignSelf: 'center',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 23
    },

    isbnTitle: {
        marginTop: 17,
        fontWeight: '700',
        textAlign: 'center'
    },

    isbnDescription: {
        marginTop: 5,
        marginBottom: 17,
        fontSize: 13,
        lineHeight: 19,
        textAlign: 'center'
    },

    isbnButton: {
        marginTop: 16,
        borderRadius: 18
    },

    cameraButton: {
        marginTop: 10,
        borderRadius: 18
    },

    buttonContent: {
        minHeight: 52
    },

    manualArea: {
        marginTop: 28
    },

    manualTitle: {
        fontWeight: '700'
    },

    manualDescription: {
        marginTop: 5,
        marginBottom: 12,
        fontSize: 13,
        lineHeight: 19
    },

    manualButton: {
        marginTop: 16,
        borderRadius: 18
    },

    optionLabel: {
        marginTop: 16,
        marginBottom: 8,
        fontSize: 11,
        fontWeight: '800'
    },

    optionGrid: {
        flexDirection: 'row',
        gap: 7
    },

    optionButton: {
        flex: 1,
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5,
        paddingHorizontal: 5,
        borderWidth: 1,
        borderRadius: 15
    },

    optionButtonText: {
        fontSize: 12,
        fontWeight: '600'
    },

    formatGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 7
    },

    formatButton: {
        width: '48%',
        minHeight: 47,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        borderWidth: 1,
        borderRadius: 15
    },

    formatButtonText: {
        fontSize: 11,
        fontWeight: '600'
    },

    pageInput: {
        marginTop: 7
    },

    modalRoot: {
        flex: 1,
        justifyContent: 'flex-end'
    },

    modalOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.45)'
    },

    modalKeyboard: {
        flex: 1,
        justifyContent: 'flex-end',
        overflow: 'hidden'
    },

    bottomSheet: {
        height: SHEET_MAX_HEIGHT,
        paddingHorizontal: 22,
        paddingTop: 4,
        paddingBottom: 28,
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        overflow: 'hidden'
    },

    dragArea: {
        height: 44,
        alignItems: 'center',
        justifyContent: 'center'
    },

    handle: {
        width: 42,
        height: 5,
        borderRadius: 5
    },

    sheetContent: {
        paddingBottom: 20
    },

    selectedBook: {
        flexDirection: 'row',
        marginBottom: 5
    },

    selectedCover: {
        width: 86,
        height: 129,
        borderRadius: 10,
        overflow: 'hidden'
    },

    selectedInfo: {
        flex: 1,
        paddingTop: 4,
        marginLeft: 16
    },

    selectedTitle: {
        fontSize: 18,
        lineHeight: 22,
        fontWeight: '700'
    },

    selectedAuthor: {
        marginTop: 5,
        fontSize: 13
    },

    selectedOriginal: {
        marginTop: 6,
        fontSize: 11,
        fontStyle: 'italic'
    },

    selectedMeta: {
        marginTop: 7,
        fontSize: 12
    },

    brazilBadge: {
        alignSelf: 'flex-start',
        paddingHorizontal: 9,
        paddingVertical: 5,
        marginTop: 10,
        borderRadius: 9
    },

    brazilBadgeText: {
        fontSize: 10,
        fontWeight: '700'
    },

    addButton: {
        marginTop: 14,
        marginBottom: 8,
        borderRadius: 18
    },

    cameraContainer: {
        flex: 1,
        backgroundColor: '#000000'
    },

    cameraContent: {
        flex: 1
    },

    cameraHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 19,
        paddingTop: 8
    },

    cameraClose: {
        width: 48,
        height: 48,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 24,
        backgroundColor: 'rgba(0,0,0,0.35)'
    },

    cameraTitle: {
        color: '#FFFFFF',
        fontSize: 17,
        fontWeight: '700'
    },

    cameraSpace: {
        width: 48
    },

    scanArea: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center'
    },

    scanFrame: {
        width: '82%',
        height: 180,
        borderWidth: 3,
        borderColor: '#FFFFFF',
        borderRadius: 18,
        backgroundColor: 'transparent'
    },

    cameraInstruction: {
        paddingHorizontal: 35,
        paddingBottom: 40,
        color: '#FFFFFF',
        fontSize: 13,
        lineHeight: 19,
        textAlign: 'center'
    }
});