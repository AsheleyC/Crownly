import React, { useCallback, useRef, useState } from 'react';
import {
    Animated,
    Dimensions,
    Image,
    KeyboardAvoidingView,
    Modal,
    PanResponder,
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

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

const LARGURA_CAPA = 93;
const ALTURA_CAPA = 140;
const LARGURA_LOMBADA = 34;
const ALTURA_LIVRO = 140;
const ALTURA_DEITADO = 25;
const LARGURA_DEITADO = 115;
const ESPACO_LIVROS = 3;

const coresLivros = [
    '#9276B5',
    '#BB7D8E',
    '#826C4C',
    '#728B80',
    '#667B99',
    '#A3785D',
    '#8D776F'
];

function ordenarLivros(livros = []) {
    return [...livros].sort(
        (a, b) => Number(a.ordem || 0) - Number(b.ordem || 0)
    );
}

function criarGrupos(livros = []) {
    const grupos = [];
    let pilha = [];

    function finalizarPilha() {
        if (!pilha.length) return;

        grupos.push({
            tipo: 'pilha',
            id: `pilha-${pilha[0].livro_id}`,
            livros: [...pilha]
        });

        pilha = [];
    }

    for (const livro of ordenarLivros(livros)) {
        if (livro.visualizacao === 'deitado') {
            pilha.push(livro);

            if (pilha.length >= 4) finalizarPilha();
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

function corLivro(livro) {
    return coresLivros[
        Number(livro.livro_id || 0) % coresLivros.length
    ];
}

function larguraLivro(livro) {
    if (livro.visualizacao === 'lombada') {
        return LARGURA_LOMBADA;
    }

    if (livro.visualizacao === 'deitado') {
        return LARGURA_DEITADO;
    }

    return LARGURA_CAPA;
}

function LivroVisual({ livro }) {
    if (livro.visualizacao === 'deitado') {
        return (
            <View
                style={[
                    styles.deitado,
                    { backgroundColor: corLivro(livro) }
                ]}
            >
                {livro.lombada_url ? (
                    <Image
                        source={{ uri: livro.lombada_url }}
                        resizeMode="cover"
                        style={styles.deitadoImagem}
                    />
                ) : (
                    <Text
                        numberOfLines={1}
                        style={styles.deitadoTexto}
                    >
                        {livro.titulo}
                    </Text>
                )}
            </View>
        );
    }

    if (livro.visualizacao === 'lombada') {
        return (
            <View
                style={[
                    styles.lombada,
                    { backgroundColor: corLivro(livro) }
                ]}
            >
                {livro.lombada_url ? (
                    <Image
                        source={{ uri: livro.lombada_url }}
                        resizeMode="cover"
                        style={styles.lombadaImagem}
                    />
                ) : (
                    <Text
                        numberOfLines={2}
                        style={styles.lombadaTexto}
                    >
                        {livro.titulo}
                    </Text>
                )}
            </View>
        );
    }

    return (
        <View style={styles.capaWrapper}>
            {livro.capa_url ? (
                <Image
                    source={{ uri: livro.capa_url }}
                    resizeMode="cover"
                    style={styles.capa}
                />
            ) : (
                <View
                    style={[
                        styles.capa,
                        styles.semCapa,
                        { backgroundColor: corLivro(livro) }
                    ]}
                >
                    <Ionicons
                        name="book-outline"
                        size={24}
                        color="#FFFFFF"
                    />

                    <Text
                        numberOfLines={4}
                        style={styles.semCapaTexto}
                    >
                        {livro.titulo}
                    </Text>
                </View>
            )}
        </View>
    );
}

function LivroArrastavel({
    livro,
    estanteId,
    habilitado,
    aoSelecionar,
    aoIniciar,
    aoSoltar
}) {
    const posicao = useRef(new Animated.ValueXY()).current;
    const ativoRef = useRef(false);
    const ignorarCliqueRef = useRef(false);
    const dadosRef = useRef({});

    dadosRef.current = {
        livro,
        estanteId,
        habilitado,
        aoSelecionar,
        aoIniciar,
        aoSoltar
    };

    const panResponder = useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () => false,

            onMoveShouldSetPanResponder: () =>
                ativoRef.current,

            onMoveShouldSetPanResponderCapture: () =>
                ativoRef.current,

            onPanResponderGrant: () => {
                posicao.stopAnimation();
            },

            onPanResponderMove: (_, gesto) => {
                if (!ativoRef.current) return;

                posicao.setValue({
                    x: gesto.dx,
                    y: gesto.dy
                });
            },

            onPanResponderRelease: (_, gesto) => {
                if (ativoRef.current) {
                    dadosRef.current.aoSoltar?.(
                        dadosRef.current.livro,
                        dadosRef.current.estanteId,
                        gesto
                    );
                }

                ativoRef.current = false;

                Animated.spring(posicao, {
                    toValue: { x: 0, y: 0 },
                    useNativeDriver: true,
                    damping: 19,
                    stiffness: 260
                }).start();
            },

            onPanResponderTerminate: () => {
                ativoRef.current = false;

                Animated.spring(posicao, {
                    toValue: { x: 0, y: 0 },
                    useNativeDriver: true
                }).start();
            }
        })
    ).current;

    return (
        <Animated.View
            {...panResponder.panHandlers}
            style={[
                styles.dragItem,
                {
                    width: larguraLivro(livro),
                    transform: posicao.getTranslateTransform()
                }
            ]}
        >
            <Pressable
                delayLongPress={260}
                onLongPress={() => {
                    if (!dadosRef.current.habilitado) return;

                    ativoRef.current = true;
                    ignorarCliqueRef.current = true;

                    dadosRef.current.aoIniciar?.(
                        dadosRef.current.livro,
                        dadosRef.current.estanteId
                    );
                }}
                onPress={() => {
                    if (ignorarCliqueRef.current) {
                        ignorarCliqueRef.current = false;
                        return;
                    }

                    dadosRef.current.aoSelecionar?.(
                        dadosRef.current.livro
                    );
                }}
            >
                <LivroVisual livro={livro} />
            </Pressable>
        </Animated.View>
    );
}

export default function ArrumarEstanteScreen({ navigation }) {
    const theme = useTheme();
    const { token } = useAuth();

    const [estantes, setEstantes] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState('');
    const [salvandoOrdem, setSalvandoOrdem] = useState(false);

    const [estanteRenomeando, setEstanteRenomeando] = useState(null);
    const [novoNome, setNovoNome] = useState('');

    const [livroSelecionado, setLivroSelecionado] = useState(null);
    const [estanteLivro, setEstanteLivro] = useState(null);

    const [modalNovaEstante, setModalNovaEstante] = useState(false);
    const [nomeNovaEstante, setNomeNovaEstante] = useState('');

    const [estanteExcluir, setEstanteExcluir] = useState(null);
    const [excluindo, setExcluindo] = useState(false);

    const [arrastando, setArrastando] = useState(null);
    const medidasRef = useRef({});
    const bloqueioRef = useRef(false);

    const sheetTranslateY = useRef(
        new Animated.Value(0)
    ).current;

    const fecharSheetRef = useRef(() => { });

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

                    const dados = await api('/estantes', {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    });

                    if (ativo) {
                        setEstantes(
                            (Array.isArray(dados) ? dados : [])
                                .map(estante => ({
                                    ...estante,
                                    livros: ordenarLivros(
                                        estante.livros || []
                                    )
                                }))
                        );
                    }
                } catch (error) {
                    if (ativo) {
                        setErro(
                            error?.message ||
                            'Não foi possível carregar as prateleiras.'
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

    async function carregar() {
        if (!token) return;

        try {
            const dados = await api('/estantes', {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            setEstantes(
                (Array.isArray(dados) ? dados : []).map(estante => ({
                    ...estante,
                    livros: ordenarLivros(estante.livros || [])
                }))
            );
        } catch (error) {
            setErro(
                error?.message ||
                'Não foi possível atualizar as prateleiras.'
            );
        }
    }

    async function renomear() {
        if (!novoNome.trim() || !estanteRenomeando) return;

        try {
            setErro('');

            await api(`/estantes/${estanteRenomeando.id}`, {
                method: 'PATCH',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    nome: novoNome.trim()
                })
            });

            setEstanteRenomeando(null);
            setNovoNome('');

            await carregar();
        } catch (error) {
            setErro(
                error?.message ||
                'Não foi possível renomear a prateleira.'
            );
        }
    }

    async function criarEstante() {
        if (!nomeNovaEstante.trim()) return;

        try {
            setErro('');

            await api('/estantes', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    nome: nomeNovaEstante.trim()
                })
            });

            setModalNovaEstante(false);
            setNomeNovaEstante('');

            await carregar();
        } catch (error) {
            setErro(
                error?.message ||
                'Não foi possível criar a prateleira.'
            );
        }
    }

    async function excluirEstante() {
        if (!estanteExcluir || excluindo) return;

        try {
            setExcluindo(true);
            setErro('');

            await api(`/estantes/${estanteExcluir.id}`, {
                method: 'DELETE',
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            setEstanteExcluir(null);
            await carregar();
        } catch (error) {
            setEstanteExcluir(null);

            setErro(
                error?.message ||
                'Não foi possível excluir a prateleira.'
            );
        } finally {
            setExcluindo(false);
        }
    }

    async function moverEstante(index, direcao) {
        if (bloqueioRef.current) return;

        const destino = index + direcao;

        if (destino < 0 || destino >= estantes.length) return;

        const anteriores = [...estantes];
        const novas = [...estantes];

        [novas[index], novas[destino]] = [
            novas[destino],
            novas[index]
        ];

        setEstantes(novas);
        bloqueioRef.current = true;

        try {
            await api('/estantes/reordenar', {
                method: 'PATCH',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    ordem: novas.map(estante => estante.id)
                })
            });
        } catch (error) {
            setEstantes(anteriores);

            setErro(
                error?.message ||
                'Não foi possível reordenar as prateleiras.'
            );
        } finally {
            bloqueioRef.current = false;
        }
    }

    function abrirLivro(livro, estante) {
        if (arrastando) return;

        setLivroSelecionado(livro);
        setEstanteLivro(estante);
        sheetTranslateY.setValue(0);
    }

    function fecharLivro() {
        sheetTranslateY.setValue(0);
        setLivroSelecionado(null);
        setEstanteLivro(null);
    }

    function fecharLivroAnimado() {
        Animated.timing(sheetTranslateY, {
            toValue: 450,
            duration: 190,
            useNativeDriver: true
        }).start(() => fecharLivro());
    }

    fecharSheetRef.current = fecharLivroAnimado;

    const sheetPanResponder = useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () => false,

            onMoveShouldSetPanResponder: (_, gesto) =>
                gesto.dy > 8 &&
                Math.abs(gesto.dy) > Math.abs(gesto.dx),

            onMoveShouldSetPanResponderCapture: (_, gesto) =>
                gesto.dy > 8 &&
                Math.abs(gesto.dy) > Math.abs(gesto.dx),

            onPanResponderGrant: () => {
                sheetTranslateY.stopAnimation();
            },

            onPanResponderMove: (_, gesto) => {
                sheetTranslateY.setValue(
                    Math.max(0, gesto.dy)
                );
            },

            onPanResponderRelease: (_, gesto) => {
                if (gesto.dy > 100 || gesto.vy > 1.1) {
                    fecharSheetRef.current();
                    return;
                }

                Animated.spring(sheetTranslateY, {
                    toValue: 0,
                    useNativeDriver: true
                }).start();
            },

            onPanResponderTerminate: () => {
                Animated.spring(sheetTranslateY, {
                    toValue: 0,
                    useNativeDriver: true
                }).start();
            }
        })
    ).current;

    async function mudarVisualizacao(visualizacao) {
        if (!livroSelecionado || !estanteLivro) return;

        try {
            setErro('');

            await api(
                `/estantes/${estanteLivro.id}/livros/${livroSelecionado.livro_id}`,
                {
                    method: 'PATCH',
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        visualizacao
                    })
                }
            );

            fecharLivro();
            await carregar();
        } catch (error) {
            setErro(
                error?.message ||
                'Não foi possível alterar a visualização.'
            );
        }
    }

    async function moverLivro(estanteDestino) {
        if (!livroSelecionado) return;

        try {
            setErro('');

            await api(`/estantes/${estanteDestino.id}/livros`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    livro_id: livroSelecionado.livro_id,
                    visualizacao: livroSelecionado.visualizacao
                })
            });

            fecharLivro();
            await carregar();
        } catch (error) {
            setErro(
                error?.message ||
                'Não foi possível mover o livro.'
            );
        }
    }

    async function tirarDaPrateleira() {
        if (!livroSelecionado || !estanteLivro) return;

        try {
            setErro('');

            await api(
                `/estantes/${estanteLivro.id}/livros/${livroSelecionado.livro_id}`,
                {
                    method: 'DELETE',
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            fecharLivro();
            await carregar();
        } catch (error) {
            setErro(
                error?.message ||
                'Não foi possível retirar o livro.'
            );
        }
    }

    function registrarMedida(estanteId, livroId, evento) {
        const { x, width } = evento.nativeEvent.layout;
        const chave = String(estanteId);

        if (!medidasRef.current[chave]) {
            medidasRef.current[chave] = {};
        }

        medidasRef.current[chave][String(livroId)] = {
            x,
            width
        };
    }

    function iniciarArraste(livro, estanteId) {
        if (bloqueioRef.current) return;

        setArrastando({
            livroId: livro.livro_id,
            estanteId
        });
    }

    function obterIndiceDestino(estanteId, livroId, dx) {
        const estante = estantes.find(
            item => String(item.id) === String(estanteId)
        );

        if (!estante) return -1;

        const livros = estante.livros || [];

        const origem = livros.findIndex(
            item => String(item.livro_id) === String(livroId)
        );

        if (origem < 0) return -1;

        const medidas = medidasRef.current[String(estanteId)] || {};
        const atual = medidas[String(livroId)];

        if (!atual) {
            return Math.max(
                0,
                Math.min(
                    livros.length - 1,
                    origem + Math.round(dx / (LARGURA_CAPA + ESPACO_LIVROS))
                )
            );
        }

        const centroDestino =
            atual.x + atual.width / 2 + dx;

        let destino = origem;

        for (let i = 0; i < livros.length; i++) {
            const outro = medidas[String(livros[i].livro_id)];

            if (!outro) continue;

            const centroOutro =
                outro.x + outro.width / 2;

            if (dx > 0 && centroDestino > centroOutro) {
                destino = Math.max(destino, i);
            }

            if (dx < 0 && centroDestino < centroOutro) {
                destino = Math.min(destino, i);
            }
        }

        return destino;
    }

    async function soltarLivro(livro, estanteId, gesto) {
        setArrastando(null);

        if (bloqueioRef.current) return;

        const estante = estantes.find(
            item => String(item.id) === String(estanteId)
        );

        if (!estante) return;

        const anteriores = [...estantes];
        const livros = [...(estante.livros || [])];

        const origem = livros.findIndex(
            item => String(item.livro_id) === String(livro.livro_id)
        );

        const destino = obterIndiceDestino(
            estanteId,
            livro.livro_id,
            gesto.dx
        );

        if (
            origem < 0 ||
            destino < 0 ||
            origem === destino
        ) return;

        const [movido] = livros.splice(origem, 1);
        livros.splice(destino, 0, movido);

        const atualizados = livros.map((item, index) => ({
            ...item,
            ordem: index
        }));

        setEstantes(lista =>
            lista.map(item =>
                String(item.id) === String(estanteId)
                    ? { ...item, livros: atualizados }
                    : item
            )
        );

        bloqueioRef.current = true;
        setSalvandoOrdem(true);

        try {
            setErro('');

            await api(
                `/estantes/${estanteId}/livros/reordenar`,
                {
                    method: 'PATCH',
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        ordem: atualizados.map(item =>
                            Number(item.livro_id)
                        )
                    })
                }
            );
        } catch (error) {
            setEstantes(anteriores);

            setErro(
                error?.message ||
                'Não foi possível salvar a nova ordem.'
            );
        } finally {
            bloqueioRef.current = false;
            setSalvandoOrdem(false);
        }
    }

    function renderArrastavel(livro, estante) {
        return (
            <View
                key={String(livro.livro_id)}
                onLayout={evento =>
                    registrarMedida(
                        estante.id,
                        livro.livro_id,
                        evento
                    )
                }
                style={styles.itemLayout}
            >
                <LivroArrastavel
                    livro={livro}
                    estanteId={estante.id}
                    habilitado={!salvandoOrdem}
                    aoSelecionar={selecionado =>
                        abrirLivro(selecionado, estante)
                    }
                    aoIniciar={iniciarArraste}
                    aoSoltar={soltarLivro}
                />
            </View>
        );
    }

    function renderEstante(estante, index) {
        const grupos = criarGrupos(estante.livros);

        return (
            <View
                key={String(estante.id)}
                style={styles.estante}
            >
                <View style={styles.estanteHeader}>
                    <Pressable
                        onPress={() => {
                            setEstanteRenomeando(estante);
                            setNovoNome(estante.nome);
                        }}
                        style={[
                            styles.nomeBox,
                            { backgroundColor: theme.colors.surface }
                        ]}
                    >
                        <Text
                            numberOfLines={1}
                            style={[
                                styles.nome,
                                { color: theme.colors.text }
                            ]}
                        >
                            {estante.nome}
                        </Text>

                        <Ionicons
                            name="pencil-outline"
                            size={17}
                            color={theme.colors.textSecondary}
                        />
                    </Pressable>

                    <View
                        style={[
                            styles.controles,
                            {
                                backgroundColor: theme.colors.surface,
                                borderColor: theme.colors.outline
                            }
                        ]}
                    >
                        <Pressable
                            disabled={index === 0 || salvandoOrdem}
                            onPress={() => moverEstante(index, -1)}
                            style={[
                                styles.controle,
                                { opacity: index === 0 ? 0.3 : 1 }
                            ]}
                        >
                            <Ionicons
                                name="chevron-up"
                                size={22}
                                color={theme.colors.text}
                            />
                        </Pressable>

                        <View
                            style={[
                                styles.controleDivisor,
                                { backgroundColor: theme.colors.outline }
                            ]}
                        />

                        <Pressable
                            disabled={
                                index === estantes.length - 1 ||
                                salvandoOrdem
                            }
                            onPress={() => moverEstante(index, 1)}
                            style={[
                                styles.controle,
                                {
                                    opacity:
                                        index === estantes.length - 1
                                            ? 0.3
                                            : 1
                                }
                            ]}
                        >
                            <Ionicons
                                name="chevron-down"
                                size={22}
                                color={theme.colors.text}
                            />
                        </Pressable>

                        <View
                            style={[
                                styles.controleDivisor,
                                { backgroundColor: theme.colors.outline }
                            ]}
                        />

                        <Pressable
                            disabled={salvandoOrdem}
                            onPress={() => setEstanteExcluir(estante)}
                            style={styles.controle}
                        >
                            <Ionicons
                                name="trash-outline"
                                size={20}
                                color={theme.colors.error}
                            />
                        </Pressable>
                    </View>
                </View>

                <ScrollView
                    horizontal
                    scrollEnabled={!arrastando}
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.livros}
                >
                    {grupos.map(grupo => {
                        if (grupo.tipo === 'livro') {
                            return renderArrastavel(
                                grupo.livro,
                                estante
                            );
                        }

                        return (
                            <View
                                key={grupo.id}
                                style={styles.pilha}
                            >
                                {grupo.livros.map(livro =>
                                    renderArrastavel(livro, estante)
                                )}
                            </View>
                        );
                    })}

                    <Pressable
                        onPress={() =>
                            navigation.navigate('TodosLivros', {
                                estanteId: estante.id,
                                estanteNome: estante.nome
                            })
                        }
                        style={[
                            styles.plus,
                            {
                                backgroundColor:
                                    theme.colors.surface
                            }
                        ]}
                    >
                        <Ionicons
                            name="add"
                            size={26}
                            color={theme.colors.text}
                        />
                    </Pressable>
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
                scrollEnabled={!arrastando}
                contentContainerStyle={styles.content}
            >
                <View style={styles.header}>
                    <Pressable
                        onPress={() => navigation.goBack()}
                        style={[
                            styles.back,
                            { backgroundColor: theme.colors.surface }
                        ]}
                    >
                        <Ionicons
                            name="chevron-back"
                            size={29}
                            color={theme.colors.text}
                        />
                    </Pressable>

                    <View
                        style={[
                            styles.titleBox,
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
                            Arrumar estante
                        </Text>
                    </View>

                    <Pressable
                        disabled={salvandoOrdem}
                        onPress={() => navigation.goBack()}
                        style={[
                            styles.salvar,
                            { backgroundColor: theme.colors.surface }
                        ]}
                    >
                        {salvandoOrdem ? (
                            <ActivityIndicator
                                size="small"
                                color={theme.colors.primary}
                            />
                        ) : (
                            <Text
                                style={{
                                    color: theme.colors.primary,
                                    fontWeight: '700'
                                }}
                            >
                                Salvar
                            </Text>
                        )}
                    </Pressable>
                </View>

                <Text
                    style={[
                        styles.instrucao,
                        { color: theme.colors.textSecondary }
                    ]}
                >
                    Segure um livro e arraste para mudar sua posição.
                    Toque para abrir as opções.
                </Text>

                {carregando ? (
                    <View style={styles.loading}>
                        <ActivityIndicator
                            size="large"
                            color={theme.colors.primary}
                        />
                    </View>
                ) : (
                    <>
                        {estantes.map(renderEstante)}

                        <Pressable
                            onPress={() => setModalNovaEstante(true)}
                            style={[
                                styles.adicionarPrateleira,
                                {
                                    backgroundColor: theme.colors.surface,
                                    borderColor: theme.colors.outline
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
                                    styles.adicionarPrateleiraTexto,
                                    { color: theme.colors.text }
                                ]}
                            >
                                Adicionar prateleira
                            </Text>
                        </Pressable>
                    </>
                )}
            </ScrollView>

            <Modal
                transparent
                visible={Boolean(livroSelecionado)}
                animationType="fade"
                onRequestClose={fecharLivroAnimado}
            >
                <View style={styles.sheetRoot}>
                    <Pressable
                        style={styles.overlay}
                        onPress={fecharLivroAnimado}
                    />

                    <Animated.View
                        {...sheetPanResponder.panHandlers}
                        style={[
                            styles.bottomSheet,
                            {
                                backgroundColor: theme.colors.background,
                                transform: [
                                    { translateY: sheetTranslateY }
                                ]
                            }
                        ]}
                    >
                        <View style={styles.handleArea}>
                            <View
                                style={[
                                    styles.handle,
                                    { backgroundColor: theme.colors.outline }
                                ]}
                            />
                        </View>

                        <ScrollView
                            showsVerticalScrollIndicator={false}
                            contentContainerStyle={styles.sheetContent}
                        >
                            <Text
                                variant="headlineSmall"
                                style={[
                                    styles.opcoesTitulo,
                                    { color: theme.colors.text }
                                ]}
                            >
                                Opções do livro
                            </Text>

                            <Text
                                numberOfLines={2}
                                style={[
                                    styles.livroTitulo,
                                    { color: theme.colors.textSecondary }
                                ]}
                            >
                                {livroSelecionado?.titulo}
                            </Text>

                            <Pressable
                                onPress={() =>
                                    mudarVisualizacao('capa')
                                }
                                style={styles.opcao}
                            >
                                <Ionicons
                                    name="image-outline"
                                    size={22}
                                    color={theme.colors.text}
                                />
                                <Text
                                    style={[
                                        styles.opcaoTexto,
                                        { color: theme.colors.text }
                                    ]}
                                >
                                    Mostrar capa
                                </Text>
                            </Pressable>

                            <Pressable
                                onPress={() =>
                                    mudarVisualizacao('lombada')
                                }
                                style={styles.opcao}
                            >
                                <Ionicons
                                    name="book-outline"
                                    size={22}
                                    color={theme.colors.text}
                                />
                                <Text
                                    style={[
                                        styles.opcaoTexto,
                                        { color: theme.colors.text }
                                    ]}
                                >
                                    Mostrar lombada
                                </Text>
                            </Pressable>

                            <Pressable
                                onPress={() =>
                                    mudarVisualizacao('deitado')
                                }
                                style={styles.opcao}
                            >
                                <Ionicons
                                    name="remove-outline"
                                    size={25}
                                    color={theme.colors.text}
                                />
                                <Text
                                    style={[
                                        styles.opcaoTexto,
                                        { color: theme.colors.text }
                                    ]}
                                >
                                    Pôr de lado
                                </Text>
                            </Pressable>

                            <Text
                                style={[
                                    styles.moverTitulo,
                                    { color: theme.colors.textSecondary }
                                ]}
                            >
                                Mover para
                            </Text>

                            {estantes
                                .filter(
                                    estante =>
                                        estante.id !== estanteLivro?.id
                                )
                                .map(estante => (
                                    <Pressable
                                        key={String(estante.id)}
                                        onPress={() => moverLivro(estante)}
                                        style={styles.moverLinha}
                                    >
                                        <Text
                                            style={[
                                                styles.moverNome,
                                                { color: theme.colors.text }
                                            ]}
                                        >
                                            {estante.nome}
                                        </Text>

                                        <Text
                                            style={{
                                                color:
                                                    theme.colors.textSecondary
                                            }}
                                        >
                                            {estante.livros.length} livros
                                        </Text>
                                    </Pressable>
                                ))}

                            <Button
                                mode="contained-tonal"
                                onPress={tirarDaPrateleira}
                                style={styles.remover}
                            >
                                Tirar da prateleira
                            </Button>
                        </ScrollView>
                    </Animated.View>
                </View>
            </Modal>

            <Modal
                transparent
                visible={Boolean(estanteRenomeando)}
                animationType="fade"
                onRequestClose={() => setEstanteRenomeando(null)}
            >
                <View style={styles.modalRoot}>
                    <Pressable
                        style={styles.overlay}
                        onPress={() => setEstanteRenomeando(null)}
                    />

                    <KeyboardAvoidingView
                        style={styles.modalCentro}
                        behavior={
                            Platform.OS === 'ios' ? 'padding' : 'height'
                        }
                        pointerEvents="box-none"
                    >
                        <View
                            style={[
                                styles.modalBox,
                                { backgroundColor: theme.colors.background }
                            ]}
                        >
                            <Text
                                variant="titleLarge"
                                style={[
                                    styles.modalTitle,
                                    { color: theme.colors.text }
                                ]}
                            >
                                Renomear prateleira
                            </Text>

                            <CrownlyInput
                                label="Nome"
                                value={novoNome}
                                onChangeText={setNovoNome}
                                icon="pencil-outline"
                            />

                            <Button
                                mode="contained"
                                onPress={renomear}
                                style={styles.modalButton}
                            >
                                Salvar
                            </Button>
                        </View>
                    </KeyboardAvoidingView>
                </View>
            </Modal>

            <Modal
                transparent
                visible={modalNovaEstante}
                animationType="fade"
                onRequestClose={() => setModalNovaEstante(false)}
            >
                <View style={styles.modalRoot}>
                    <Pressable
                        style={styles.overlay}
                        onPress={() => setModalNovaEstante(false)}
                    />

                    <KeyboardAvoidingView
                        style={styles.modalCentro}
                        behavior={
                            Platform.OS === 'ios' ? 'padding' : 'height'
                        }
                        pointerEvents="box-none"
                    >
                        <View
                            style={[
                                styles.modalBox,
                                { backgroundColor: theme.colors.background }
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
                                icon="bookshelf"
                            />

                            <Button
                                mode="contained"
                                onPress={criarEstante}
                                style={styles.modalButton}
                            >
                                Criar
                            </Button>
                        </View>
                    </KeyboardAvoidingView>
                </View>
            </Modal>

            <Portal>
                <Dialog
                    visible={Boolean(estanteExcluir)}
                    onDismiss={() => {
                        if (!excluindo) setEstanteExcluir(null);
                    }}
                    style={{ backgroundColor: theme.colors.surface }}
                >
                    <Dialog.Title
                        style={{ color: theme.colors.text }}
                    >
                        Excluir prateleira?
                    </Dialog.Title>

                    <Dialog.Content>
                        <Text
                            variant="bodyMedium"
                            style={{ color: theme.colors.textSecondary }}
                        >
                            A prateleira "{estanteExcluir?.nome}" será
                            excluída. Os livros continuarão na sua biblioteca.
                        </Text>
                    </Dialog.Content>

                    <Dialog.Actions>
                        <Button
                            disabled={excluindo}
                            onPress={() => setEstanteExcluir(null)}
                            textColor={theme.colors.textSecondary}
                        >
                            Cancelar
                        </Button>

                        <Button
                            loading={excluindo}
                            disabled={excluindo}
                            onPress={excluirEstante}
                            textColor={theme.colors.error}
                        >
                            Excluir
                        </Button>
                    </Dialog.Actions>
                </Dialog>

                <Dialog
                    visible={Boolean(erro)}
                    onDismiss={() => setErro('')}
                    style={{ backgroundColor: theme.colors.surface }}
                >
                    <Dialog.Title
                        style={{ color: theme.colors.text }}
                    >
                        Não foi possível concluir
                    </Dialog.Title>

                    <Dialog.Content>
                        <Text
                            variant="bodyMedium"
                            style={{ color: theme.colors.textSecondary }}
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
    content: {
        paddingTop: 18,
        paddingBottom: 120
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 22
    },
    back: {
        width: 52,
        height: 52,
        borderRadius: 21,
        justifyContent: 'center',
        alignItems: 'center'
    },
    titleBox: {
        flex: 1,
        height: 52,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center'
    },
    title: {
        fontWeight: '700'
    },
    salvar: {
        minWidth: 66,
        height: 52,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 10
    },
    instrucao: {
        fontSize: 12,
        lineHeight: 18,
        marginHorizontal: 22,
        marginTop: 17,
        marginBottom: 4
    },
    estante: {
        marginTop: 30
    },
    estanteHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 22,
        gap: 12,
        marginBottom: 9
    },
    nomeBox: {
        minHeight: 45,
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
        borderRadius: 17,
        paddingHorizontal: 13
    },
    nome: {
        flex: 1,
        fontSize: 15,
        fontWeight: '700'
    },
    controles: {
        height: 45,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: 15
    },
    controle: {
        width: 36,
        height: 42,
        justifyContent: 'center',
        alignItems: 'center'
    },
    controleDivisor: {
        width: 1,
        height: 23
    },
    livros: {
        minHeight: ALTURA_LIVRO + 10,
        alignItems: 'flex-end',
        paddingHorizontal: 22,
        gap: ESPACO_LIVROS
    },
    itemLayout: {
        justifyContent: 'flex-end'
    },
    dragItem: {
        justifyContent: 'flex-end',
        alignItems: 'center'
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
    semCapa: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 4
    },
    semCapaTexto: {
        color: '#FFFFFF',
        fontSize: 9,
        fontWeight: '600',
        textAlign: 'center',
        marginTop: 5
    },
    lombada: {
        width: LARGURA_LOMBADA,
        height: ALTURA_LIVRO,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden'
    },
    lombadaImagem: {
        width: '100%',
        height: '100%'
    },
    lombadaTexto: {
        width: ALTURA_LIVRO - 10,
        color: '#FFFFFF',
        fontSize: 9,
        textAlign: 'center',
        transform: [{ rotate: '-90deg' }]
    },
    pilha: {
        width: LARGURA_DEITADO,
        height: ALTURA_LIVRO,
        alignItems: 'center',
        justifyContent: 'flex-end'
    },
    deitado: {
        width: LARGURA_DEITADO,
        height: ALTURA_DEITADO,
        backgroundColor: '#9276B5',
        borderRadius: 2,
        overflow: 'hidden',
        marginTop: 1
    },
    deitadoImagem: {
        width: '100%',
        height: '100%'
    },
    deitadoTexto: {
        color: '#FFFFFF',
        fontSize: 9,
        fontWeight: '600',
        paddingHorizontal: 5
    },
    plus: {
        width: 37,
        height: 48,
        alignSelf: 'flex-end',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 13,
        marginLeft: 12,
        marginBottom: 8
    },
    prateleira: {
        height: 24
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
    adicionarPrateleira: {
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
    adicionarPrateleiraTexto: {
        fontSize: 16,
        fontWeight: '700'
    },
    sheetRoot: {
        flex: 1,
        justifyContent: 'flex-end'
    },
    overlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.4)'
    },
    bottomSheet: {
        maxHeight: SCREEN_HEIGHT * 0.76,
        minHeight: 340,
        paddingHorizontal: 22,
        paddingBottom: 28,
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        overflow: 'hidden'
    },
    handleArea: {
        height: 42,
        alignItems: 'center',
        justifyContent: 'center'
    },
    handle: {
        width: 45,
        height: 5,
        borderRadius: 6
    },
    sheetContent: {
        paddingBottom: 22
    },
    opcoesTitulo: {
        fontWeight: '700'
    },
    livroTitulo: {
        fontSize: 13,
        marginTop: 7,
        marginBottom: 14
    },
    opcao: {
        minHeight: 51,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12
    },
    opcaoTexto: {
        fontSize: 16,
        fontWeight: '600'
    },
    moverTitulo: {
        marginTop: 14,
        marginBottom: 5,
        fontWeight: '700'
    },
    moverLinha: {
        minHeight: 51,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between'
    },
    moverNome: {
        fontSize: 16,
        fontWeight: '600'
    },
    remover: {
        marginTop: 20,
        borderRadius: 18
    },
    modalRoot: {
        flex: 1,
        justifyContent: 'center'
    },
    modalCentro: {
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
    },
    loading: {
        paddingVertical: 100
    }
});