import React, { useCallback, useRef, useState } from 'react';
import {
    Animated,
    Dimensions,
    FlatList,
    KeyboardAvoidingView,
    Modal,
    PanResponder,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    TextInput,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
    ActivityIndicator,
    Button,
    Dialog,
    Portal,
    SegmentedButtons,
    Text,
    useTheme
} from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useCameraPermissions } from 'expo-camera';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';
import CrownlyInput from '../../components/CrownlyInput';
import BookCover from '../../components/BookCover';
import ScannerIsbnCamera from '../../components/ScannerIsbnCamera';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } =
    Dimensions.get('window');

const SHEET_MAX_HEIGHT = SCREEN_HEIGHT * 0.92;
const SHEET_COLLAPSED_HEIGHT = SCREEN_HEIGHT * 0.56;
const SHEET_COLLAPSED_OFFSET =
    SHEET_MAX_HEIGHT - SHEET_COLLAPSED_HEIGHT;

const GRID_GAP = 12;
const HORIZONTAL_PADDING = 22;
const CARD_WIDTH =
    (SCREEN_WIDTH - HORIZONTAL_PADDING * 2 - GRID_GAP * 2) / 3;
const COVER_HEIGHT = CARD_WIDTH * 1.5;

const LIMITE_POR_PAGINA = 9;
const LIMITE_FECHAR_CARD = 135;
const MAX_PAGINAS_CATEGORIA = 6;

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
    { id: 'todos', nome: 'Todos', query: null },
    { id: 'romance', nome: 'Romance', query: 'subject:romance' },
    { id: 'fantasia', nome: 'Fantasia', query: 'subject:fantasy' },
    { id: 'romantasia', nome: 'Romantasia', query: 'subject:fantasy' },
    { id: 'classicos', nome: 'Clássicos', query: 'subject:classics' },
    { id: 'misterio', nome: 'Mistério', query: 'subject:mystery' },
    {
        id: 'ficcao_cientifica',
        nome: 'Ficção científica',
        query: 'subject:"science fiction"'
    },
    { id: 'biografia', nome: 'Biografia', query: 'subject:biography' },
    { id: 'historia', nome: 'História', query: 'subject:history' },
    { id: 'tecnologia', nome: 'Tecnologia', query: 'subject:computers' },
    {
        id: 'jovem_adulto',
        nome: 'Jovem adulto',
        query: 'subject:"young adult"'
    }
];

const DESTAQUES_GENEROS = {
    romance: ['Ali Hazelwood', 'Colleen Hoover', 'Emily Henry'],
    fantasia: ['Sarah J. Maas', 'J. K. Rowling', 'Leigh Bardugo'],
    romantasia: [
        'Rebecca Yarros',
        'Sarah J. Maas',
        'Jennifer L. Armentrout'
    ],
    classicos: ['Machado de Assis', 'Jane Austen', 'Clarice Lispector'],
    misterio: [
        'Agatha Christie',
        'Arthur Conan Doyle',
        'Harlan Coben'
    ],
    ficcao_cientifica: [
        'Frank Herbert',
        'Isaac Asimov',
        'Andy Weir'
    ],
    biografia: [
        'Walter Isaacson',
        'Anne Frank',
        'Michelle Obama'
    ],
    historia: [
        'Yuval Noah Harari',
        'Mary Beard',
        'Laurentino Gomes'
    ],
    tecnologia: [
        'Robert C. Martin',
        'Eric Matthes',
        'Martin Fowler'
    ],
    jovem_adulto: [
        'Rick Riordan',
        'Suzanne Collins',
        'John Green'
    ],
    terror: ['Stephen King', 'Shirley Jackson', 'Bram Stoker'],
    poesia: ['Cecília Meireles', 'Fernando Pessoa', 'Rupi Kaur'],
    aventura: ['Jules Verne', 'Rick Riordan', 'Alexandre Dumas'],
    distopia: [
        'Suzanne Collins',
        'George Orwell',
        'Margaret Atwood'
    ],
    autoajuda: [
        'James Clear',
        'Brené Brown',
        'Carol S. Dweck'
    ],
    ficcao: [
        'José Saramago',
        'George Orwell',
        'Elena Ferrante'
    ]
};

function normalizarTexto(valor = '') {
    return String(valor)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim();
}

function normalizarIsbn(valor = '') {
    return String(valor)
        .replace(/[^0-9Xx]/g, '')
        .toUpperCase();
}

function ehIsbnBrasileiro(isbn) {
    const valor = normalizarIsbn(isbn);

    if (valor.length === 13) {
        return (
            valor.startsWith('97885') ||
            valor.startsWith('97865')
        );
    }

    if (valor.length === 10) {
        return (
            valor.startsWith('85') ||
            valor.startsWith('65')
        );
    }

    return false;
}

function idGeneroPreferido(nome = '') {
    const valor = normalizarTexto(nome);

    if (valor.includes('romantasia')) return 'romantasia';
    if (valor.includes('ficcao cientifica'))
        return 'ficcao_cientifica';
    if (valor.includes('romance')) return 'romance';
    if (valor.includes('fantasia')) return 'fantasia';
    if (valor.includes('classico')) return 'classicos';

    if (
        valor.includes('misterio') ||
        valor.includes('suspense') ||
        valor.includes('policial')
    ) return 'misterio';

    if (valor.includes('biografia')) return 'biografia';
    if (valor.includes('historia')) return 'historia';

    if (
        valor.includes('tecnologia') ||
        valor.includes('programacao')
    ) return 'tecnologia';

    if (
        valor.includes('jovem adulto') ||
        valor.includes('juvenil')
    ) return 'jovem_adulto';

    if (
        valor.includes('terror') ||
        valor.includes('horror')
    ) return 'terror';

    if (valor.includes('poesia')) return 'poesia';
    if (valor.includes('aventura')) return 'aventura';
    if (valor.includes('distopia')) return 'distopia';

    if (
        valor.includes('desenvolvimento pessoal') ||
        valor.includes('autoajuda')
    ) return 'autoajuda';

    if (valor.includes('ficcao')) return 'ficcao';

    return null;
}

function mensagemDoErro(
    error,
    fallback = 'Algo deu errado. Tente novamente.'
) {
    if (typeof error === 'string' && error.trim()) {
        return error.trim();
    }

    if (
        typeof error?.mensagem === 'string' &&
        error.mensagem.trim()
    ) {
        return error.mensagem.trim();
    }

    if (
        typeof error?.message === 'string' &&
        error.message.trim()
    ) {
        return error.message.trim();
    }

    return fallback;
}

function chaveEdicao(livro) {
    const isbn = normalizarIsbn(
        livro?.isbn_13 ||
        livro?.isbn_10 ||
        livro?.isbn
    );

    if (isbn) return `isbn:${isbn}`;

    return `${livro?.provider || 'google_books'
        }:${livro?.provider_id || livro?.google_books_id
        }`;
}

function pontuarLivro(livro) {
    let pontos = 0;

    if (ehIsbnBrasileiro(livro.isbn_13 || livro.isbn))
        pontos += 2000;

    if (
        String(livro.idioma || '')
            .toLowerCase()
            .startsWith('pt')
    ) pontos += 700;

    if (livro.capa_url) pontos += 350;
    if (livro.isbn_13) pontos += 120;
    if (livro.editora) pontos += 90;
    if (livro.total_paginas) pontos += 50;

    if (livro.avaliacoes_total) {
        pontos += Math.min(
            400,
            Math.log1p(livro.avaliacoes_total) * 90
        );
    }

    return pontos;
}

function organizarCategoria(livros = []) {
    const mapa = new Map();

    for (const livro of livros) {
        if (
            !livro?.titulo ||
            !livro?.provider_id ||
            !livro?.capa_url
        ) continue;

        const chave = chaveEdicao(livro);
        const anterior = mapa.get(chave);

        if (
            !anterior ||
            pontuarLivro(livro) > pontuarLivro(anterior)
        ) {
            mapa.set(chave, livro);
        }
    }

    return Array.from(mapa.values())
        .sort((a, b) => pontuarLivro(b) - pontuarLivro(a));
}

function combinarListas(
    listas = [],
    limite = LIMITE_POR_PAGINA
) {
    const resultado = [];
    const reservados = [];
    const vistos = new Set();
    const autores = new Map();

    const maior = Math.max(
        0,
        ...listas.map(lista => lista.length)
    );

    for (let i = 0; i < maior; i++) {
        for (const lista of listas) {
            const livro = lista[i];

            if (
                !livro?.titulo ||
                !livro?.provider_id ||
                !livro?.capa_url
            ) continue;

            const chave = chaveEdicao(livro);

            if (vistos.has(chave)) continue;

            vistos.add(chave);

            const autor = normalizarTexto(livro.autor);
            const quantidade = autores.get(autor) || 0;

            if (quantidade >= 3) {
                reservados.push(livro);
                continue;
            }

            autores.set(autor, quantidade + 1);
            resultado.push(livro);

            if (resultado.length >= limite) {
                return resultado;
            }
        }
    }

    for (const livro of reservados) {
        resultado.push(livro);

        if (resultado.length >= limite) break;
    }

    return resultado;
}

async function consultarLivros(consulta, pagina, token) {
    return api(
        `/livros/catalogo?q=${encodeURIComponent(consulta)
        }&limit=${LIMITE_POR_PAGINA}&page=${pagina}`,
        {
            headers: {
                Authorization: `Bearer ${token}`
            }
        }
    );
}

function consultasCategoria(id, pagina, preferencias) {
    const favoritos = [
        ...new Set(
            preferencias
                .map(item => idGeneroPreferido(item.nome))
                .filter(Boolean)
        )
    ];

    const generos = favoritos.length
        ? favoritos
        : ['romance', 'fantasia', 'misterio'];

    const genero = id === 'todos'
        ? generos[(pagina - 1) % generos.length]
        : id;

    const categoria = CATEGORIAS.find(
        item => item.id === genero
    );

    const autores = DESTAQUES_GENEROS[genero] || [];

    const indiceAutor = Math.floor(
        (pagina - 1) /
        (id === 'todos' ? generos.length : 1)
    );

    const autor = autores.length
        ? autores[indiceAutor % autores.length]
        : null;

    const consultaAssunto =
        categoria?.query || 'subject:fiction';

    // Evita consultar autor e categoria simultaneamente.
    // A cada página é escolhida uma fonte de recomendações.
    if (autor && pagina % 2 === 1) {
        return [
            {
                termo: autor,
                pagina: 1
            }
        ];
    }

    return [
        {
            termo: consultaAssunto,
            pagina: Math.max(
                1,
                Math.ceil(pagina / 2)
            )
        }
    ];
}

async function obterPaginaCategoria(
    id,
    pagina,
    token,
    preferencias = [],
    aoReceber
) {
    const consultas = consultasCategoria(
        id,
        pagina,
        preferencias
    );

    const listas = [];
    let ultimoErro = null;

    for (const consulta of consultas) {
        try {
            const dados = await consultarLivros(
                consulta.termo,
                consulta.pagina,
                token
            );

            listas.push(
                organizarCategoria(dados.resultados || [])
            );

            const parcial = combinarListas(listas);

            if (
                parcial.length &&
                typeof aoReceber === 'function'
            ) {
                aoReceber({
                    resultados: parcial,
                    pagina,
                    temMais:
                        pagina < MAX_PAGINAS_CATEGORIA
                });
            }

            if (parcial.length >= LIMITE_POR_PAGINA) {
                break;
            }
        } catch (error) {
            ultimoErro = error;

            console.warn(
                'Catálogo: consulta não concluída:',
                mensagemDoErro(error)
            );
        }
    }

    const resultados = combinarListas(listas);

    if (!resultados.length && ultimoErro) {
        throw ultimoErro;
    }

    return {
        resultados,
        pagina,
        temMais:
            resultados.length > 0 &&
            pagina < MAX_PAGINAS_CATEGORIA
    };
}

export default function AdicionarLivroScreen({
    navigation,
    route
}) {
    const theme = useTheme();
    const { token } = useAuth();

    const estanteNome =
        route?.params?.estanteNome || null;

    const requisicaoAtual = useRef(0);
    const cacheCategorias = useRef(new Map());
    const preferenciasAtuais = useRef([]);
    const listaRef = useRef(null);
    const carregandoMaisRef = useRef(false);

    const sheetTranslateY = useRef(
        new Animated.Value(SHEET_COLLAPSED_OFFSET)
    ).current;

    const sheetPosicao = useRef(
        SHEET_COLLAPSED_OFFSET
    );

    const sheetInicioArraste = useRef(
        SHEET_COLLAPSED_OFFSET
    );

    const sheetExpandidoRef = useRef(false);
    const sheetScrollY = useRef(0);
    const sheetFechandoRef = useRef(false);
    const fecharAnimadoRef = useRef(() => { });

    const [sheetExpandido, setSheetExpandido] =
        useState(false);

    const [modo, setModo] = useState('catalogo');

    const [busca, setBusca] = useState('');
    const [resultados, setResultados] = useState([]);
    const [tipoLista, setTipoLista] =
        useState('categoria');

    const [categoriaAtual, setCategoriaAtual] =
        useState('todos');

    const [termoPesquisado, setTermoPesquisado] =
        useState('');

    const [pagina, setPagina] = useState(1);
    const [temMais, setTemMais] = useState(false);
    const [carregando, setCarregando] = useState(false);
    const [carregandoMais, setCarregandoMais] =
        useState(false);

    const [isbn, setIsbn] = useState('');
    const [erro, setErro] = useState('');

    const [dialogo, setDialogo] = useState({
        visivel: false,
        titulo: '',
        mensagem: '',
        voltar: false
    });

    const [livroSelecionado, setLivroSelecionado] =
        useState(null);

    const [modalLivro, setModalLivro] =
        useState(false);

    const [status, setStatus] =
        useState('quero_ler');

    const [formato, setFormato] =
        useState('fisico');

    const [paginaAtual, setPaginaAtual] =
        useState('0');

    const [adicionando, setAdicionando] =
        useState(false);

    const [escolhendoPrateleira, setEscolhendoPrateleira] =
        useState(false);

    const [estantesDisponiveis, setEstantesDisponiveis] =
        useState([]);

    const [carregandoEstantes, setCarregandoEstantes] =
        useState(false);

    const [novaEstanteAberta, setNovaEstanteAberta] =
        useState(false);

    const [nomeNovaEstante, setNomeNovaEstante] =
        useState('');

    const [criandoEstante, setCriandoEstante] =
        useState(false);

    const [origemEscolha, setOrigemEscolha] =
        useState('catalogo');

    const [tituloManual, setTituloManual] = useState('');
    const [autorManual, setAutorManual] = useState('');
    const [capaManual, setCapaManual] = useState('');
    const [isbnManual, setIsbnManual] = useState('');
    const [paginasManual, setPaginasManual] = useState('');
    const [generoManual, setGeneroManual] = useState('');
    const [editoraManual, setEditoraManual] = useState('');
    const [anoManual, setAnoManual] = useState('');
    const [descricaoManual, setDescricaoManual] =
        useState('');

    const [cameraAberta, setCameraAberta] =
        useState(false);

    const [escaneando, setEscaneando] =
        useState(false);

    const [
        permission,
        requestPermission
    ] = useCameraPermissions();

    useFocusEffect(
        useCallback(() => {
            if (!token) {
                setCarregando(false);
                return;
            }

            let ativo = true;

            async function iniciarCatalogo() {
                setCarregando(true);

                try {
                    const dados = await api('/preferencias', {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    });

                    if (!ativo) return;

                    preferenciasAtuais.current =
                        Array.isArray(dados.generos)
                            ? dados.generos
                            : [];
                } catch (error) {
                    if (!ativo) return;

                    preferenciasAtuais.current = [];

                    console.warn(
                        'Não foi possível carregar as preferências:',
                        mensagemDoErro(error)
                    );
                }

                if (!ativo) return;

                cacheCategorias.current.clear();
                await carregarCategoria('todos');
            }

            iniciarCatalogo();

            return () => {
                ativo = false;
                requisicaoAtual.current += 1;
            };
        }, [token])
    );

    function moverSheet(expandir) {
        if (sheetFechandoRef.current) return;

        const destino = expandir
            ? 0
            : SHEET_COLLAPSED_OFFSET;

        sheetTranslateY.stopAnimation();

        sheetPosicao.current = destino;
        sheetExpandidoRef.current = expandir;
        setSheetExpandido(expandir);

        Animated.spring(sheetTranslateY, {
            toValue: destino,
            useNativeDriver: true,
            damping: 24,
            stiffness: 240,
            mass: 0.82
        }).start();
    }

    const sheetPanResponder = useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () => false,
            onStartShouldSetPanResponderCapture: () => false,

            onMoveShouldSetPanResponder: (_, gesto) => {
                if (sheetFechandoRef.current) {
                    return false;
                }

                const vertical =
                    Math.abs(gesto.dy) > 7 &&
                    Math.abs(gesto.dy) > Math.abs(gesto.dx);

                if (!vertical) return false;

                if (!sheetExpandidoRef.current) {
                    return true;
                }

                return (
                    gesto.dy > 0 &&
                    sheetScrollY.current <= 1
                );
            },

            onMoveShouldSetPanResponderCapture:
                (_, gesto) => {
                    if (sheetFechandoRef.current) {
                        return false;
                    }

                    const vertical =
                        Math.abs(gesto.dy) > 7 &&
                        Math.abs(gesto.dy) >
                        Math.abs(gesto.dx);

                    if (!vertical) return false;

                    if (!sheetExpandidoRef.current) {
                        return true;
                    }

                    return (
                        gesto.dy > 0 &&
                        sheetScrollY.current <= 1
                    );
                },

            onPanResponderGrant: () => {
                sheetTranslateY.stopAnimation();

                sheetInicioArraste.current =
                    sheetPosicao.current;
            },

            onPanResponderMove: (_, gesto) => {
                const posicao = Math.max(
                    0,
                    Math.min(
                        SHEET_MAX_HEIGHT + 110,
                        sheetInicioArraste.current + gesto.dy
                    )
                );

                sheetPosicao.current = posicao;
                sheetTranslateY.setValue(posicao);
            },

            onPanResponderRelease: (_, gesto) => {
                const passouLimite =
                    sheetPosicao.current >
                    SHEET_COLLAPSED_OFFSET +
                    LIMITE_FECHAR_CARD;

                const rapido =
                    gesto.dy > 65 &&
                    gesto.vy > 1.2;

                if (passouLimite || rapido) {
                    fecharAnimadoRef.current();
                    return;
                }

                if (gesto.vy < -0.28) {
                    moverSheet(true);
                } else if (gesto.vy > 0.28) {
                    moverSheet(false);
                } else {
                    moverSheet(
                        sheetPosicao.current <
                        SHEET_COLLAPSED_OFFSET * 0.55
                    );
                }
            },

            onPanResponderTerminate: () => {
                if (
                    sheetPosicao.current >
                    SHEET_COLLAPSED_OFFSET +
                    LIMITE_FECHAR_CARD
                ) {
                    fecharAnimadoRef.current();
                    return;
                }

                moverSheet(
                    sheetPosicao.current <
                    SHEET_COLLAPSED_OFFSET * 0.55
                );
            },

            onPanResponderTerminationRequest:
                () => false
        })
    ).current;

    function renderAvisoSobreModal() {
        return (
            <View style={styles.avisoModalOverlay}>
                <View style={[
                    styles.avisoModalCard,
                    { backgroundColor: theme.colors.surface }
                ]}>
                    <Text
                        variant="titleLarge"
                        style={{ color: theme.colors.text, fontWeight: '700' }}
                    >
                        Não foi possível concluir
                    </Text>
                    <Text style={[
                        styles.avisoModalMensagem,
                        { color: theme.colors.textSecondary }
                    ]}>
                        {erro}
                    </Text>
                    <Button mode="contained" onPress={() => setErro('')}>
                        OK
                    </Button>
                </View>
            </View>
        );
    }

    function abrirDialogo(
        titulo,
        mensagem,
        voltar = false
    ) {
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

        if (voltar) {
            navigation.goBack();
        }
    }

    function fecharModalLivro() {
        sheetTranslateY.stopAnimation();

        sheetFechandoRef.current = false;
        sheetPosicao.current = SHEET_COLLAPSED_OFFSET;
        sheetInicioArraste.current =
            SHEET_COLLAPSED_OFFSET;

        sheetExpandidoRef.current = false;
        sheetScrollY.current = 0;

        sheetTranslateY.setValue(
            SHEET_COLLAPSED_OFFSET
        );

        setSheetExpandido(false);
        setModalLivro(false);
        setLivroSelecionado(null);
    }

    function fecharModalLivroComAnimacao() {
        if (sheetFechandoRef.current) return;

        sheetFechandoRef.current = true;
        sheetTranslateY.stopAnimation();

        Animated.timing(sheetTranslateY, {
            toValue: SHEET_MAX_HEIGHT + 110,
            duration: 230,
            useNativeDriver: true
        }).start(() => fecharModalLivro());
    }

    fecharAnimadoRef.current =
        fecharModalLivroComAnimacao;

    function abrirLivro(livro) {
        setErro('');
        setLivroSelecionado(livro);
        setStatus('quero_ler');
        setFormato('fisico');
        setPaginaAtual('0');

        sheetFechandoRef.current = false;
        sheetTranslateY.stopAnimation();
        sheetPosicao.current = SHEET_COLLAPSED_OFFSET;
        sheetInicioArraste.current =
            SHEET_COLLAPSED_OFFSET;

        sheetExpandidoRef.current = false;
        sheetScrollY.current = 0;

        sheetTranslateY.setValue(
            SHEET_COLLAPSED_OFFSET
        );

        setSheetExpandido(false);
        setModalLivro(true);
    }

    function obterCategoria(id) {
        return (
            CATEGORIAS.find(item => item.id === id) ||
            CATEGORIAS[0]
        );
    }

    function aplicarDadosCategoria(id, dados) {
        setCategoriaAtual(id);
        setTipoLista('categoria');
        setTermoPesquisado('');
        setResultados(dados.resultados || []);
        setPagina(dados.pagina || 1);
        setTemMais(Boolean(dados.temMais));
    }

    async function carregarCategoria(id) {
        requisicaoAtual.current += 1;
        const numero = requisicaoAtual.current;

        setCategoriaAtual(id);
        setTipoLista('categoria');
        setTermoPesquisado('');
        setBusca('');
        setErro('');

        const existente =
            cacheCategorias.current.get(id);

        if (existente) {
            aplicarDadosCategoria(id, existente);
            setCarregando(false);
            return;
        }

        try {
            setCarregando(true);
            setResultados([]);
            setPagina(1);
            setTemMais(false);

            const dados = await obterPaginaCategoria(
                id,
                1,
                token,
                preferenciasAtuais.current,
                parcial => {
                    if (
                        numero !==
                        requisicaoAtual.current
                    ) return;

                    setResultados(
                        parcial.resultados
                    );

                    setTemMais(
                        parcial.temMais
                    );

                    setCarregando(false);
                }
            );

            if (
                numero !== requisicaoAtual.current
            ) return;

            cacheCategorias.current.set(id, dados);
            aplicarDadosCategoria(id, dados);

        } catch (error) {
            if (numero === requisicaoAtual.current) {
                const mensagem = mensagemDoErro(error);

                const falhaTemporaria =
                    mensagem.includes('503') ||
                    mensagem.includes('429') ||
                    mensagem.includes('Não foi possível pesquisar o catálogo');

                setErro(
                    falhaTemporaria
                        ? 'O catálogo está temporariamente indisponível. Tente novamente em alguns instantes ou pesquise um livro pelo nome.'
                        : mensagemDoErro(
                            error,
                            'Não foi possível carregar a categoria.'
                        )
                );
            }
        } finally {
            if (
                numero === requisicaoAtual.current
            ) {
                setCarregando(false);
            }
        }
    }

    function alterarBusca(valor) {
        setBusca(valor);

        if (erro) setErro('');

        if (
            !valor.trim() &&
            tipoLista === 'busca'
        ) {
            requisicaoAtual.current += 1;

            const dados =
                cacheCategorias.current.get(
                    categoriaAtual
                );

            if (dados) {
                aplicarDadosCategoria(
                    categoriaAtual,
                    dados
                );
            } else {
                carregarCategoria(categoriaAtual);
            }
        }
    }

    async function pesquisarCatalogo() {
        const termo = busca.trim();

        if (termo.length < 2) {
            setErro(
                'Digite pelo menos 2 caracteres para pesquisar.'
            );
            return;
        }

        requisicaoAtual.current += 1;
        const numero = requisicaoAtual.current;

        try {
            setErro('');
            setCarregando(true);
            setTipoLista('busca');
            setTermoPesquisado(termo);
            setResultados([]);
            setPagina(1);
            setTemMais(false);

            const dados = await consultarLivros(
                termo,
                1,
                token
            );

            if (
                numero !== requisicaoAtual.current
            ) return;

            const encontrados =
                dados.resultados || [];

            setResultados(encontrados);

            setTemMais(
                Boolean(
                    dados.temMais ??
                    dados.tem_mais
                )
            );

            if (!encontrados.length) {
                setErro(
                    `Nenhum livro encontrado para "${termo}".`
                );
            }
        } catch (error) {
            if (
                numero === requisicaoAtual.current
            ) {
                setErro(
                    mensagemDoErro(
                        error,
                        'Não foi possível pesquisar.'
                    )
                );
            }
        } finally {
            if (
                numero === requisicaoAtual.current
            ) {
                setCarregando(false);
            }
        }
    }

    async function carregarMaisResultados() {
        if (
            carregando ||
            carregandoMaisRef.current ||
            !temMais
        ) return;

        carregandoMaisRef.current = true;
        setCarregandoMais(true);

        const numero = requisicaoAtual.current;
        const proximaPagina = pagina + 1;

        try {
            const dados =
                tipoLista === 'categoria'
                    ? await obterPaginaCategoria(
                        categoriaAtual,
                        proximaPagina,
                        token,
                        preferenciasAtuais.current
                    )
                    : await consultarLivros(
                        termoPesquisado,
                        proximaPagina,
                        token
                    );

            if (
                numero !== requisicaoAtual.current
            ) return;

            const novos = dados.resultados || [];
            const mapa = new Map();

            for (const livro of resultados) {
                mapa.set(chaveEdicao(livro), livro);
            }

            for (const livro of novos) {
                mapa.set(chaveEdicao(livro), livro);
            }

            const lista =
                Array.from(mapa.values());

            const adicionados =
                lista.length - resultados.length;

            const aindaTem =
                Boolean(
                    dados.temMais ??
                    dados.tem_mais
                ) &&
                adicionados > 0;

            setResultados(lista);
            setPagina(proximaPagina);
            setTemMais(aindaTem);

            if (tipoLista === 'categoria') {
                cacheCategorias.current.set(
                    categoriaAtual,
                    {
                        resultados: lista,
                        pagina: proximaPagina,
                        temMais: aindaTem
                    }
                );
            }

            if (!adicionados) {
                console.info(
                    'Catálogo: não há novas edições nesta página.'
                );
            }
        } catch (error) {
            if (
                numero === requisicaoAtual.current
            ) {
                console.warn(
                    'Erro ao carregar mais livros:',
                    mensagemDoErro(error)
                );

                setTemMais(false);

                if (!resultados.length) {
                    setErro(
                        mensagemDoErro(error)
                    );
                }
            }
        } finally {
            carregandoMaisRef.current = false;
            setCarregandoMais(false);
        }
    }

    async function pesquisarIsbn(
        isbnRecebido = isbn
    ) {
        const valor =
            normalizarIsbn(isbnRecebido);

        if (
            valor.length !== 10 &&
            valor.length !== 13
        ) {
            setErro(
                'Digite um ISBN com 10 ou 13 caracteres.'
            );
            return;
        }

        try {
            setErro('');
            setCarregando(true);

            const dados = await api(
                `/livros/isbn/${valor}`,
                {
                    headers: {
                        Authorization:
                            `Bearer ${token}`
                    }
                }
            );

            if (!dados.livro) {
                setErro(
                    'Nenhum livro encontrado com esse ISBN.'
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

    async function carregarPrateleiras() {
        setCarregandoEstantes(true);

        try {
            const resposta = await api(
                '/estantes',
                {
                    headers: {
                        Authorization:
                            `Bearer ${token}`
                    }
                }
            );

            setEstantesDisponiveis(
                Array.isArray(resposta)
                    ? resposta
                    : []
            );
        } catch (error) {
            abrirDialogo(
                'Não foi possível carregar',
                mensagemDoErro(error)
            );
        } finally {
            setCarregandoEstantes(false);
        }
    }

    function abrirEscolhaPrateleira(origem) {
        if (adicionando) return;

        if (
            origem === 'catalogo' &&
            !livroSelecionado
        ) return;

        if (
            origem === 'manual' &&
            (
                !tituloManual.trim() ||
                !autorManual.trim()
            )
        ) {
            setErro(
                'Preencha o título e o autor do livro.'
            );
            return;
        }

        setOrigemEscolha(origem);

        if (origem === 'catalogo') {
            moverSheet(true);
        }

        setNovaEstanteAberta(false);
        setNomeNovaEstante('');
        setEscolhendoPrateleira(true);

        carregarPrateleiras();
    }

    function fecharEscolhaPrateleira() {
        if (
            adicionando ||
            criandoEstante
        ) return;

        setEscolhendoPrateleira(false);
        setNovaEstanteAberta(false);
    }

    async function criarPrateleiraEAdicionar() {
        const nome = nomeNovaEstante.trim();

        if (
            !nome ||
            criandoEstante ||
            adicionando
        ) return;

        setCriandoEstante(true);

        try {
            const resposta = await api(
                '/estantes',
                {
                    method: 'POST',
                    headers: {
                        Authorization:
                            `Bearer ${token}`
                    },
                    body: JSON.stringify({ nome })
                }
            );

            let nova =
                resposta?.estante || resposta;

            if (!nova?.id) {
                const atualizadas = await api(
                    '/estantes',
                    {
                        headers: {
                            Authorization:
                                `Bearer ${token}`
                        }
                    }
                );

                nova = Array.isArray(atualizadas)
                    ? atualizadas.find(
                        item => item.nome === nome
                    )
                    : null;
            }

            if (!nova?.id) {
                setErro(
                    'A prateleira foi criada, mas não foi possível identificar seu ID. Volte à lista e selecione-a.'
                );

                await carregarPrateleiras();
                setNovaEstanteAberta(false);
                return;
            }

            setNovaEstanteAberta(false);
            setNomeNovaEstante('');

            await salvarLivro(nova);
        } catch (error) {
            setErro(
                mensagemDoErro(
                    error,
                    'Não foi possível criar a prateleira.'
                )
            );
        } finally {
            setCriandoEstante(false);
        }
    }

    function mesmoLivro(
        biblioteca,
        escolhido
    ) {
        const isbnEscolhido = normalizarIsbn(
            escolhido?.isbn_13 ||
            escolhido?.isbn_10 ||
            escolhido?.isbn
        );

        const isbnSalvo = normalizarIsbn(
            biblioteca?.isbn_13 ||
            biblioteca?.isbn_10 ||
            biblioteca?.isbn
        );

        if (
            isbnEscolhido &&
            isbnSalvo &&
            isbnEscolhido === isbnSalvo
        ) return true;

        const identificador =
            escolhido?.provider_id;

        const salvo =
            biblioteca?.provider_id ||
            biblioteca?.google_books_id;

        return Boolean(
            identificador &&
            salvo &&
            String(identificador) === String(salvo)
        );
    }

    async function localizarLivroExistente(
        escolhido
    ) {
        const resposta = await api(
            '/estantes/biblioteca',
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        const lista =
            Array.isArray(resposta?.livros)
                ? resposta.livros
                : [];

        return (
            lista.find(item =>
                mesmoLivro(item, escolhido)
            ) || null
        );
    }

    async function inserirEmPrateleira(
        livroId,
        estante
    ) {
        const prateleiras = await api(
            '/estantes',
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        const destino = Array.isArray(prateleiras)
            ? prateleiras.find(
                item =>
                    String(item.id) ===
                    String(estante.id)
            )
            : null;

        if (!destino) {
            throw new Error(
                'A prateleira selecionada não foi encontrada.'
            );
        }

        const jaExiste =
            (destino.livros || []).some(
                item =>
                    String(item.livro_id) ===
                    String(livroId)
            );

        if (jaExiste) return false;

        await api(
            `/estantes/${estante.id}/livros`,
            {
                method: 'POST',
                headers: {
                    Authorization:
                        `Bearer ${token}`
                },
                body: JSON.stringify({
                    livro_id: livroId,
                    visualizacao: 'capa'
                })
            }
        );

        return true;
    }

    async function salvarLivro(estante = null) {
        if (adicionando) return;

        const origem = escolhendoPrateleira
            ? origemEscolha
            : modo;

        if (
            origem !== 'manual' &&
            !livroSelecionado
        ) return;

        if (
            origem === 'manual' &&
            (
                !tituloManual.trim() ||
                !autorManual.trim()
            )
        ) {
            setErro(
                'Preencha o título e o autor do livro.'
            );
            return;
        }

        if (
            origem !== 'manual' &&
            (
                !livroSelecionado.provider ||
                !livroSelecionado.provider_id
            )
        ) {
            setErro(
                'Não foi possível identificar essa edição do livro.'
            );
            return;
        }

        setAdicionando(true);
        setErro('');

        let livroIdSalvo = null;
        let eraExistente = false;

        let tituloSalvo =
            origem === 'manual'
                ? tituloManual.trim()
                : livroSelecionado.titulo;

        try {
            let encontrado = null;

            if (origem !== 'manual') {
                encontrado =
                    await localizarLivroExistente(
                        livroSelecionado
                    );
            } else if (isbnManual.trim()) {
                encontrado =
                    await localizarLivroExistente({
                        isbn: isbnManual.trim()
                    });
            }

            if (encontrado) {
                eraExistente = true;
                livroIdSalvo =
                    encontrado.livro_id;

                tituloSalvo =
                    encontrado.titulo ||
                    tituloSalvo;
            } else {
                let resposta;

                try {
                    const corpo =
                        origem === 'manual'
                            ? {
                                titulo:
                                    tituloManual.trim(),
                                autor:
                                    autorManual.trim(),
                                capa_url:
                                    capaManual.trim() ||
                                    null,
                                isbn:
                                    isbnManual.trim() ||
                                    null,
                                total_paginas:
                                    Number(
                                        paginasManual
                                    ) || null,
                                genero:
                                    generoManual.trim() ||
                                    null,
                                editora:
                                    editoraManual.trim() ||
                                    null,
                                ano_publicacao:
                                    Number(anoManual) ||
                                    null,
                                descricao:
                                    descricaoManual.trim() ||
                                    null,
                                status,
                                formato,
                                pagina_atual:
                                    Number(
                                        paginaAtual
                                    ) || 0
                            }
                            : {
                                provider:
                                    livroSelecionado.provider,
                                provider_id:
                                    livroSelecionado.provider_id,
                                status,
                                formato,
                                pagina_atual:
                                    Number(
                                        paginaAtual
                                    ) || 0
                            };

                    resposta = await api(
                        '/livros',
                        {
                            method: 'POST',
                            headers: {
                                Authorization:
                                    `Bearer ${token}`
                            },
                            body:
                                JSON.stringify(corpo)
                        }
                    );
                } catch (error) {
                    const mensagem =
                        normalizarTexto(
                            mensagemDoErro(error)
                        );

                    if (
                        !mensagem.includes(
                            'ja esta na sua biblioteca'
                        )
                    ) {
                        throw error;
                    }

                    const novamente =
                        await localizarLivroExistente(
                            origem === 'manual'
                                ? {
                                    isbn:
                                        isbnManual.trim()
                                }
                                : livroSelecionado
                        );

                    if (!novamente) {
                        throw new Error(
                            'Este livro já está na biblioteca, mas não foi possível identificar sua edição para colocá-lo na prateleira.'
                        );
                    }

                    eraExistente = true;

                    livroIdSalvo =
                        novamente.livro_id;

                    tituloSalvo =
                        novamente.titulo ||
                        tituloSalvo;
                }

                if (resposta) {
                    livroIdSalvo =
                        resposta?.livro?.id ??
                        resposta?.livro?.livro_id ??
                        resposta?.livro_id;

                    tituloSalvo =
                        resposta?.livro?.titulo ||
                        tituloSalvo;
                }
            }

            if (estante) {
                if (!livroIdSalvo) {
                    throw new Error(
                        'O livro foi salvo, mas não foi possível identificar seu ID para adicioná-lo à prateleira.'
                    );
                }

                const inserido =
                    await inserirEmPrateleira(
                        livroIdSalvo,
                        estante
                    );

                setEscolhendoPrateleira(false);

                if (origem !== 'manual') {
                    fecharModalLivro();
                }

                abrirDialogo(
                    inserido
                        ? 'Livro na prateleira'
                        : 'Livro já está na prateleira',
                    inserido
                        ? `“${tituloSalvo}” foi adicionado à prateleira “${estante.nome}”.`
                        : `“${tituloSalvo}” já estava nessa prateleira.`,
                    true
                );
            } else {
                setEscolhendoPrateleira(false);

                if (origem !== 'manual') {
                    fecharModalLivro();
                }

                abrirDialogo(
                    eraExistente
                        ? 'Livro já está em Meus Livros'
                        : 'Livro adicionado',
                    eraExistente
                        ? `“${tituloSalvo}” já está na sua biblioteca. Nenhuma prateleira foi alterada.`
                        : `“${tituloSalvo}” foi adicionado em Meus Livros, sem prateleira.`,
                    true
                );
            }
        } catch (error) {
            const mensagem = mensagemDoErro(
                error,
                'Não foi possível salvar o livro.'
            );

            setErro(
                livroIdSalvo && estante
                    ? `${mensagem} O livro continua salvo em Meus Livros.`
                    : mensagem
            );
        } finally {
            setAdicionando(false);
        }
    }

    async function adicionarLivroApi() {
        await salvarLivro(null);
    }

    async function adicionarManual() {
        await salvarLivro(null);
    }

    async function abrirCamera() {
        try {
            setErro('');

            let permissaoAtual = permission;

            if (!permissaoAtual?.granted) {
                permissaoAtual =
                    await requestPermission();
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

        const valor = String(data || '')
            .replace(/\D/g, '');

        if (
            valor.length !== 13 ||
            (
                !valor.startsWith('978') &&
                !valor.startsWith('979')
            )
        ) return;

        setEscaneando(true);
        setCameraAberta(false);
        setIsbn(valor);

        await pesquisarIsbn(valor);

        setTimeout(
            () => setEscaneando(false),
            1000
        );
    }

    function renderCabecalho() {
        return (
            <>
                <View style={styles.header}>
                    <Pressable
                        onPress={() =>
                            navigation.goBack()
                        }
                        style={[
                            styles.headerButton,
                            {
                                backgroundColor:
                                    theme.colors.surface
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
                                    color:
                                        theme.colors.text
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
                                        color:
                                            theme.colors
                                                .textSecondary
                                    }
                                ]}
                            >
                                Para {estanteNome}
                            </Text>
                        )}
                    </View>

                    <View
                        style={styles.headerSpace}
                    />
                </View>

                <SegmentedButtons
                    value={modo}
                    onValueChange={valor => {
                        setModo(valor);
                        setErro('');
                    }}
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
                contentContainerStyle={
                    styles.categoriesContent
                }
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
                                    backgroundColor:
                                        ativa
                                            ? theme.colors.primary
                                            : theme.colors.surfaceVariant,
                                    borderColor:
                                        ativa
                                            ? theme.colors.primary
                                            : theme.colors.outline
                                }
                            ]}
                        >
                            <Text
                                style={[
                                    styles.categoryText,
                                    {
                                        color:
                                            ativa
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
                        opacity:
                            pressed ? 0.72 : 1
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
                            color:
                                theme.colors.textSecondary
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
                            color:
                                theme.colors.textSecondary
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
                                            color:
                                                ativo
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
                            color:
                                theme.colors.textSecondary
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
                                        backgroundColor:
                                            ativo
                                                ? theme.colors.surfaceVariant
                                                : theme.colors.surface,
                                        borderColor:
                                            ativo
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
                                            color:
                                                ativo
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

                {(status === 'lendo' ||
                    status === 'lido') && (
                        <View style={styles.pageInput}>
                            <CrownlyInput
                                label="Página atual"
                                value={paginaAtual}
                                onChangeText={
                                    setPaginaAtual
                                }
                                placeholder="0"
                                icon="bookmark-outline"
                                keyboardType="number-pad"
                            />
                        </View>
                    )}
            </>
        );
    }

    function renderSeletorPrateleira() {
        return (
            <View
                style={[
                    styles.shelfPicker,
                    {
                        borderColor:
                            theme.colors.outline
                    }
                ]}
            >
                <View
                    style={styles.shelfPickerHeader}
                >
                    <Text
                        style={[
                            styles.shelfPickerTitle,
                            {
                                color:
                                    theme.colors.text
                            }
                        ]}
                    >
                        Escolher prateleira
                    </Text>

                    <Pressable
                        onPress={
                            fecharEscolhaPrateleira
                        }
                        disabled={
                            adicionando ||
                            criandoEstante
                        }
                    >
                        <Ionicons
                            name="close"
                            size={23}
                            color={
                                theme.colors.textSecondary
                            }
                        />
                    </Pressable>
                </View>

                {carregandoEstantes ? (
                    <ActivityIndicator
                        color={
                            theme.colors.primary
                        }
                        style={{
                            marginVertical: 18
                        }}
                    />
                ) : (
                    estantesDisponiveis.map(
                        estante => (
                            <Pressable
                                key={String(estante.id)}
                                onPress={() =>
                                    salvarLivro(estante)
                                }
                                disabled={
                                    adicionando ||
                                    criandoEstante
                                }
                                style={[
                                    styles.shelfPickerRow,
                                    {
                                        backgroundColor:
                                            theme.colors.surfaceVariant
                                    }
                                ]}
                            >
                                <Ionicons
                                    name="albums-outline"
                                    size={21}
                                    color={
                                        theme.colors.primary
                                    }
                                />

                                <Text
                                    numberOfLines={1}
                                    style={[
                                        styles.shelfPickerRowText,
                                        {
                                            color:
                                                theme.colors.text
                                        }
                                    ]}
                                >
                                    {estante.nome}
                                </Text>

                                <Ionicons
                                    name="chevron-forward"
                                    size={19}
                                    color={
                                        theme.colors.textSecondary
                                    }
                                />
                            </Pressable>
                        )
                    )
                )}

                {!estantesDisponiveis.length &&
                    !carregandoEstantes && (
                        <Text
                            style={{
                                color:
                                    theme.colors.textSecondary,
                                marginVertical: 10
                            }}
                        >
                            Você ainda não possui prateleiras.
                        </Text>
                    )}

                {novaEstanteAberta ? (
                    <>
                        <CrownlyInput
                            label="Nova prateleira"
                            value={
                                nomeNovaEstante
                            }
                            onChangeText={
                                setNomeNovaEstante
                            }
                            placeholder="Ex.: Romantasia"
                            icon="albums-outline"
                        />

                        <Button
                            mode="contained"
                            onPress={
                                criarPrateleiraEAdicionar
                            }
                            disabled={
                                !nomeNovaEstante.trim() ||
                                criandoEstante ||
                                adicionando
                            }
                            loading={
                                criandoEstante ||
                                adicionando
                            }
                            style={
                                styles.shelfActionButton
                            }
                        >
                            Criar e adicionar livro
                        </Button>
                    </>
                ) : (
                    <Button
                        mode="outlined"
                        icon="plus"
                        onPress={() =>
                            setNovaEstanteAberta(true)
                        }
                        disabled={
                            adicionando ||
                            criandoEstante
                        }
                        style={
                            styles.shelfActionButton
                        }
                    >
                        Criar nova prateleira
                    </Button>
                )}

                {!!erro && (
                    <Text
                        style={{
                            color:
                                theme.colors.error,
                            fontSize: 12,
                            marginTop: 9
                        }}
                    >
                        {erro}
                    </Text>
                )}

                {adicionando && (
                    <ActivityIndicator
                        color={theme.colors.primary}
                        style={{ marginTop: 12 }}
                    />
                )}
            </View>
        );
    }

    function renderTopoCatalogo() {
        return (
            <View style={styles.catalogTop}>
                {renderCabecalho()}
                <View style={styles.searchRow}>
                    <View
                        style={[
                            styles.searchInput,
                            {
                                height: 50,
                                minWidth: 0,
                                flexDirection: 'row',
                                alignItems: 'center',
                                backgroundColor: theme.colors.surface,
                                borderColor: theme.colors.outline,
                                borderWidth: 1,
                                borderRadius: 17,
                                paddingHorizontal: 14
                            }
                        ]}
                    >
                        <Ionicons
                            name="search-outline"
                            size={20}
                            color={theme.colors.textSecondary}
                            style={{ marginRight: 10 }}
                        />

                        <TextInput
                            value={busca}
                            onChangeText={alterarBusca}
                            placeholder="Buscar livros, autores..."
                            placeholderTextColor={theme.colors.textSecondary}
                            returnKeyType="search"
                            onSubmitEditing={pesquisarCatalogo}
                            autoCorrect={false}
                            autoCapitalize="none"
                            style={{
                                flex: 1,
                                minWidth: 0,
                                height: 48,
                                paddingVertical: 0,
                                paddingHorizontal: 0,
                                margin: 0,
                                fontSize: 14,
                                color: theme.colors.text,
                                textAlignVertical: 'center',
                                includeFontPadding: false
                            }}
                        />
                    </View>

                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Pesquisar livros"
                        onPress={pesquisarCatalogo}
                        disabled={carregando}
                        style={({ pressed }) => [
                            styles.searchButton,
                            {
                                width: 50,
                                height: 50,
                                borderRadius: 17,
                                backgroundColor: theme.colors.primary,
                                opacity: carregando
                                    ? 0.65
                                    : pressed
                                        ? 0.78
                                        : 1
                            }
                        ]}
                    >
                        <Ionicons
                            name="search"
                            size={23}
                            color={theme.colors.onPrimary}
                        />
                    </Pressable>
                </View>

                {renderCategorias()}

                <View style={styles.listHeading}>
                    <Text
                        style={[
                            styles.listTitle,
                            {
                                color:
                                    theme.colors.text
                            }
                        ]}
                    >
                        {tipoLista === 'busca'
                            ? 'Resultados'
                            : categoriaAtual === 'todos'
                                ? 'Para você'
                                : obterCategoria(
                                    categoriaAtual
                                ).nome}
                    </Text>

                    {tipoLista === 'busca' &&
                        !!termoPesquisado && (
                            <Text
                                numberOfLines={1}
                                style={[
                                    styles.searchTerm,
                                    {
                                        color:
                                            theme.colors.textSecondary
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
        if (carregandoMais) {
            return (
                <View style={styles.loadingMore}>
                    <ActivityIndicator
                        size="small"
                        color={
                            theme.colors.primary
                        }
                    />

                    <Text
                        style={[
                            styles.loadingMoreText,
                            {
                                color:
                                    theme.colors.textSecondary
                            }
                        ]}
                    >
                        Carregando mais livros...
                    </Text>
                </View>
            );
        }

        if (!temMais) {
            return (
                <View
                    style={styles.footerSpace}
                />
            );
        }

        return (
            <View style={styles.loadMoreArea}>
                <Button
                    mode="outlined"
                    onPress={
                        carregarMaisResultados
                    }
                    style={
                        styles.loadMoreButton
                    }
                >
                    Carregar mais livros
                </Button>
            </View>
        );
    }

    function renderCatalogo() {
        return (
            <View
                style={styles.catalogContainer}
            >
                {renderTopoCatalogo()}

                {carregando &&
                    !resultados.length ? (
                    <View
                        style={styles.mainLoading}
                    >
                        <ActivityIndicator
                            size="large"
                            color={
                                theme.colors.primary
                            }
                        />

                        <Text
                            style={[
                                styles.mainLoadingText,
                                {
                                    color:
                                        theme.colors.textSecondary
                                }
                            ]}
                        >
                            Carregando livros...
                        </Text>
                    </View>
                ) : resultados.length ? (
                    <FlatList
                        ref={listaRef}
                        data={resultados}
                        numColumns={3}
                        key="catalog-grid"
                        keyExtractor={item =>
                            `${item.provider
                            }-${item.provider_id
                            }`
                        }
                        renderItem={
                            renderLivroGrade
                        }
                        columnWrapperStyle={
                            styles.gridRow
                        }
                        contentContainerStyle={
                            styles.gridContent
                        }
                        showsVerticalScrollIndicator={
                            false
                        }
                        keyboardShouldPersistTaps="handled"
                        keyboardDismissMode="on-drag"
                        initialNumToRender={6}
                        maxToRenderPerBatch={6}
                        windowSize={5}
                        removeClippedSubviews={
                            false
                        }
                        ListFooterComponent={
                            renderRodapeCatalogo
                        }
                    />
                ) : (
                    <View
                        style={styles.emptyArea}
                    >
                        <Ionicons
                            name="library-outline"
                            size={40}
                            color={
                                theme.colors.textSecondary
                            }
                        />

                        <Text
                            style={[
                                styles.emptyTitle,
                                {
                                    color:
                                        theme.colors.text
                                }
                            ]}
                        >
                            Nenhum livro encontrado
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
                            Tente outra pesquisa ou escolha uma categoria.
                        </Text>

                        <Button
                            mode="outlined"
                            onPress={() =>
                                carregarCategoria(
                                    categoriaAtual
                                )
                            }
                            style={{
                                marginTop: 20
                            }}
                        >
                            Tentar novamente
                        </Button>
                    </View>
                )}
            </View>
        );
    }

    function renderIsbn() {
        return (
            <ScrollView
                showsVerticalScrollIndicator={
                    false
                }
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={
                    styles.content
                }
            >
                {renderCabecalho()}

                <View style={styles.isbnArea}>
                    <View
                        style={[
                            styles.isbnIcon,
                            {
                                backgroundColor:
                                    theme.colors.surfaceVariant
                            }
                        ]}
                    >
                        <Ionicons
                            name="barcode-outline"
                            size={40}
                            color={
                                theme.colors.primary
                            }
                        />
                    </View>

                    <Text
                        variant="titleLarge"
                        style={[
                            styles.isbnTitle,
                            {
                                color:
                                    theme.colors.text
                            }
                        ]}
                    >
                        Buscar pelo ISBN
                    </Text>

                    <Text
                        style={[
                            styles.isbnDescription,
                            {
                                color:
                                    theme.colors.textSecondary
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
                        contentStyle={
                            styles.buttonContent
                        }
                    >
                        Buscar ISBN
                    </Button>

                    <Button
                        mode="outlined"
                        onPress={abrirCamera}
                        icon="camera-outline"
                        style={styles.cameraButton}
                        contentStyle={
                            styles.buttonContent
                        }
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
                showsVerticalScrollIndicator={
                    false
                }
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={
                    styles.content
                }
            >
                {renderCabecalho()}

                <View style={styles.manualArea}>
                    <Text
                        variant="titleLarge"
                        style={[
                            styles.manualTitle,
                            {
                                color:
                                    theme.colors.text
                            }
                        ]}
                    >
                        Cadastro manual
                    </Text>

                    <Text
                        style={[
                            styles.manualDescription,
                            {
                                color:
                                    theme.colors.textSecondary
                            }
                        ]}
                    >
                        Use esta opção quando o livro não estiver disponível no catálogo.
                    </Text>

                    <CrownlyInput
                        label="Título"
                        value={tituloManual}
                        onChangeText={
                            setTituloManual
                        }
                        placeholder="Nome do livro"
                        icon="book-outline"
                    />

                    <CrownlyInput
                        label="Autor"
                        value={autorManual}
                        onChangeText={
                            setAutorManual
                        }
                        placeholder="Nome do autor"
                        icon="person-outline"
                    />

                    <CrownlyInput
                        label="URL da capa"
                        value={capaManual}
                        onChangeText={
                            setCapaManual
                        }
                        placeholder="https://..."
                        icon="image-outline"
                        autoCapitalize="none"
                    />

                    <CrownlyInput
                        label="Número de páginas"
                        value={paginasManual}
                        onChangeText={
                            setPaginasManual
                        }
                        placeholder="Ex.: 350"
                        icon="reader-outline"
                        keyboardType="number-pad"
                    />

                    <CrownlyInput
                        label="ISBN"
                        value={isbnManual}
                        onChangeText={
                            setIsbnManual
                        }
                        placeholder="Opcional"
                        icon="barcode-outline"
                        keyboardType="number-pad"
                    />

                    <CrownlyInput
                        label="Gênero"
                        value={generoManual}
                        onChangeText={
                            setGeneroManual
                        }
                        placeholder="Ex.: Fantasia"
                        icon="sparkles-outline"
                    />

                    <CrownlyInput
                        label="Editora"
                        value={editoraManual}
                        onChangeText={
                            setEditoraManual
                        }
                        placeholder="Nome da editora"
                        icon="business-outline"
                    />

                    <CrownlyInput
                        label="Ano de publicação"
                        value={anoManual}
                        onChangeText={
                            setAnoManual
                        }
                        placeholder="Ex.: 2026"
                        icon="calendar-outline"
                        keyboardType="number-pad"
                    />

                    <CrownlyInput
                        label="Descrição"
                        value={
                            descricaoManual
                        }
                        onChangeText={
                            setDescricaoManual
                        }
                        placeholder="Descrição..."
                        icon="document-text-outline"
                        multiline
                        numberOfLines={5}
                    />

                    {renderEscolhas()}

                    <Button
                        mode="contained"
                        onPress={
                            adicionarManual
                        }
                        loading={adicionando}
                        disabled={adicionando}
                        style={styles.manualButton}
                        contentStyle={
                            styles.buttonContent
                        }
                    >
                        Adicionar em Meus Livros
                    </Button>

                    <Button
                        mode="outlined"
                        icon="bookshelf"
                        onPress={() =>
                            abrirEscolhaPrateleira(
                                'manual'
                            )
                        }
                        disabled={adicionando}
                        style={
                            styles.shelfActionButton
                        }
                        contentStyle={
                            styles.buttonContent
                        }
                    >
                        Adicionar na Prateleira
                    </Button>
                </View>
            </ScrollView>
        );
    }

    if (cameraAberta) {
        return (
            <ScannerIsbnCamera
                onClose={() => {
                    setCameraAberta(false);
                    setEscaneando(false);
                }}
                onScan={codigoEscaneado}
            />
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
                <View
                    style={{
                        flex: 1,
                        display:
                            modo === 'catalogo'
                                ? 'flex'
                                : 'none'
                    }}
                >
                    {renderCatalogo()}
                </View>

                {modo === 'isbn' &&
                    renderIsbn()}

                {modo === 'manual' &&
                    renderManual()}
            </KeyboardAvoidingView>

            {escolhendoPrateleira &&
                origemEscolha === 'manual' && (
                    <Modal
                        transparent
                        visible
                        animationType="fade"
                        onRequestClose={erro ? () => setErro('') : fecharEscolhaPrateleira}
                    >
                        <View
                            style={
                                styles.manualPickerOverlay
                            }
                        >
                            <Pressable
                                style={
                                    StyleSheet.absoluteFillObject
                                }
                                onPress={
                                    fecharEscolhaPrateleira
                                }
                            />

                            <KeyboardAvoidingView
                                behavior={
                                    Platform.OS === 'ios'
                                        ? 'padding'
                                        : 'height'
                                }
                                style={
                                    styles.manualPickerCenter
                                }
                                pointerEvents="box-none"
                            >
                                <ScrollView
                                    style={[
                                        styles.manualPickerCard,
                                        {
                                            backgroundColor:
                                                theme.colors.background
                                        }
                                    ]}
                                    keyboardShouldPersistTaps="handled"
                                >
                                    {renderSeletorPrateleira()}
                                </ScrollView>
                            </KeyboardAvoidingView>
                            {Boolean(erro) && renderAvisoSobreModal()}
                        </View>
                    </Modal>
                )}

            <Modal
                transparent
                visible={modalLivro}
                animationType="fade"
                onRequestClose={erro ? () => setErro('') : fecharModalLivroComAnimacao}
            >
                <View style={styles.modalRoot}>
                    <Pressable
                        style={styles.modalOverlay}
                        onPress={
                            fecharModalLivroComAnimacao
                        }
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
                            {...sheetPanResponder.panHandlers}
                            style={[
                                styles.bottomSheet,
                                {
                                    backgroundColor:
                                        theme.colors.background,
                                    transform: [
                                        {
                                            translateY:
                                                sheetTranslateY
                                        }
                                    ]
                                }
                            ]}
                        >
                            <Pressable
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
                                            backgroundColor:
                                                theme.colors.outline
                                        }
                                    ]}
                                />

                                <Ionicons
                                    name={
                                        sheetExpandido
                                            ? 'chevron-down-outline'
                                            : 'chevron-up-outline'
                                    }
                                    size={18}
                                    color={
                                        theme.colors.textSecondary
                                    }
                                />
                            </Pressable>

                            {livroSelecionado && (
                                <ScrollView
                                    showsVerticalScrollIndicator={
                                        false
                                    }
                                    keyboardShouldPersistTaps="handled"
                                    keyboardDismissMode="on-drag"
                                    scrollEnabled={
                                        sheetExpandido
                                    }
                                    scrollEventThrottle={16}
                                    onScroll={event => {
                                        sheetScrollY.current =
                                            event.nativeEvent
                                                .contentOffset.y;
                                    }}
                                    contentContainerStyle={
                                        styles.sheetContent
                                    }
                                >
                                    <View
                                        style={
                                            styles.selectedBook
                                        }
                                    >
                                        <BookCover
                                            uri={
                                                livroSelecionado.capa_url
                                            }
                                            style={
                                                styles.selectedCover
                                            }
                                            iconSize={34}
                                        />

                                        <View
                                            style={
                                                styles.selectedInfo
                                            }
                                        >
                                            <Text
                                                numberOfLines={3}
                                                style={[
                                                    styles.selectedTitle,
                                                    {
                                                        color:
                                                            theme.colors.text
                                                    }
                                                ]}
                                            >
                                                {
                                                    livroSelecionado.titulo
                                                }
                                            </Text>

                                            <Text
                                                numberOfLines={2}
                                                style={[
                                                    styles.selectedAuthor,
                                                    {
                                                        color:
                                                            theme.colors.textSecondary
                                                    }
                                                ]}
                                            >
                                                {
                                                    livroSelecionado.autor ||
                                                    'Autor não informado'
                                                }
                                            </Text>

                                            {!!livroSelecionado.titulo_original && (
                                                <Text
                                                    style={[
                                                        styles.selectedOriginal,
                                                        {
                                                            color:
                                                                theme.colors.textSecondary
                                                        }
                                                    ]}
                                                >
                                                    {
                                                        livroSelecionado.titulo_original
                                                    }
                                                </Text>
                                            )}

                                            {!!livroSelecionado.total_paginas && (
                                                <Text
                                                    style={[
                                                        styles.selectedMeta,
                                                        {
                                                            color:
                                                                theme.colors.textSecondary
                                                        }
                                                    ]}
                                                >
                                                    {
                                                        livroSelecionado.total_paginas
                                                    } páginas
                                                </Text>
                                            )}

                                            {!!livroSelecionado.editora && (
                                                <Text
                                                    style={[
                                                        styles.selectedMeta,
                                                        {
                                                            color:
                                                                theme.colors.textSecondary
                                                        }
                                                    ]}
                                                >
                                                    {
                                                        livroSelecionado.editora
                                                    }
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
                                                                backgroundColor:
                                                                    theme.colors.surfaceVariant
                                                            }
                                                        ]}
                                                    >
                                                        <Text
                                                            style={[
                                                                styles.brazilBadgeText,
                                                                {
                                                                    color:
                                                                        theme.colors.primary
                                                                }
                                                            ]}
                                                        >
                                                            Edição brasileira
                                                        </Text>
                                                    </View>
                                                )}
                                        </View>
                                    </View>

                                    {!(
                                        escolhendoPrateleira &&
                                        origemEscolha ===
                                        'catalogo'
                                    ) && renderEscolhas()}

                                    {escolhendoPrateleira &&
                                        origemEscolha ===
                                        'catalogo' ? (
                                        renderSeletorPrateleira()
                                    ) : (
                                        <>
                                            <Button
                                                mode="contained"
                                                onPress={
                                                    adicionarLivroApi
                                                }
                                                loading={
                                                    adicionando
                                                }
                                                disabled={
                                                    adicionando
                                                }
                                                style={
                                                    styles.addButton
                                                }
                                                contentStyle={
                                                    styles.buttonContent
                                                }
                                            >
                                                Adicionar em Meus Livros
                                            </Button>

                                            <Button
                                                mode="outlined"
                                                icon="bookshelf"
                                                onPress={() =>
                                                    abrirEscolhaPrateleira(
                                                        'catalogo'
                                                    )
                                                }
                                                disabled={
                                                    adicionando
                                                }
                                                style={
                                                    styles.shelfActionButton
                                                }
                                                contentStyle={
                                                    styles.buttonContent
                                                }
                                            >
                                                Adicionar na Prateleira
                                            </Button>
                                        </>
                                    )}
                                </ScrollView>
                            )}
                        </Animated.View>
                    </KeyboardAvoidingView>
                    {Boolean(erro) && renderAvisoSobreModal()}
                </View>
            </Modal>

            <Portal>
                <Dialog
                    visible={Boolean(erro) && !modalLivro && !(escolhendoPrateleira && origemEscolha === 'manual')}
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
                            onPress={() =>
                                setErro('')
                            }
                            textColor={
                                theme.colors.primary
                            }
                        >
                            OK
                        </Button>
                    </Dialog.Actions>
                </Dialog>

                <Dialog
                    visible={dialogo.visivel}
                    onDismiss={fecharDialogo}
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
                        {dialogo.titulo}
                    </Dialog.Title>

                    <Dialog.Content>
                        <Text
                            style={{
                                color:
                                    theme.colors.textSecondary
                            }}
                        >
                            {dialogo.mensagem}
                        </Text>
                    </Dialog.Content>

                    <Dialog.Actions>
                        <Button
                            onPress={fecharDialogo}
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
        flex: 1,
        justifyContent: 'center'
    },

    searchButton: {
        width: 54,
        height: 54,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        alignSelf: 'center'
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

    loadMoreArea: {
        alignItems: 'center',
        paddingTop: 12,
        paddingBottom: 36
    },

    loadMoreButton: {
        borderRadius: 18,
        minWidth: 190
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

    avisoModalOverlay: {
        ...StyleSheet.absoluteFillObject,
        zIndex: 999,
        elevation: 999,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 28,
        backgroundColor: 'rgba(0,0,0,0.6)'
    },
    avisoModalCard: {
        width: '100%',
        maxWidth: 360,
        borderRadius: 24,
        padding: 24,
        gap: 18,
        elevation: 12
    },
    avisoModalMensagem: {
        fontSize: 14,
        lineHeight: 21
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
        paddingTop: 2,
        paddingBottom: 28,
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        overflow: 'hidden'
    },

    dragArea: {
        height: 54,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4
    },

    handle: {
        width: 46,
        height: 5,
        borderRadius: 5
    },

    sheetContent: {
        paddingBottom: 24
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

    shelfActionButton: {
        marginTop: 9,
        marginBottom: 8,
        borderRadius: 18
    },

    shelfPicker: {
        marginTop: 15,
        borderWidth: 1,
        borderRadius: 18,
        padding: 12
    },

    shelfPickerHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 14
    },

    shelfPickerTitle: {
        fontSize: 17,
        fontWeight: '700'
    },

    shelfPickerRow: {
        minHeight: 49,
        borderRadius: 13,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 12,
        marginBottom: 8
    },

    shelfPickerRowText: {
        flex: 1,
        fontSize: 13,
        fontWeight: '600'
    },

    manualPickerOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.45)'
    },

    manualPickerCenter: {
        flex: 1,
        justifyContent: 'center',
        paddingHorizontal: 19
    },

    manualPickerCard: {
        maxHeight: '75%',
        borderRadius: 24,
        padding: 12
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