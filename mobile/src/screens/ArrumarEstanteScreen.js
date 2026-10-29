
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
import DecoracoesPrateleira from '../components/DecoracoesPrateleira';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

const LARGURA_CAPA = 80;
const ALTURA_CAPA = 120;
const LARGURA_LOMBADA = 29;
const ALTURA_LIVRO = 120;
const ALTURA_DEITADO = 21;
const LARGURA_DEITADO = 100;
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
            if (
                pilha.length &&
                Number(livro.inicio_pilha) === 1
            ) {
                finalizarPilha();
            }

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

function GrupoArrastavel({
    grupo,
    estanteId,
    habilitado,
    aoSelecionar,
    aoIniciar,
    aoMover,
    aoSoltar,
    aoPressionar
}) {
    const theme = useTheme();

    const grupoRef = useRef(null);
    const livrosRef = useRef({});
    const arrasteAtivoRef = useRef(false);
    const modoRef = useRef(null);
    const ignorarCliqueRef = useRef(false);
    const dadosRef = useRef({});

    dadosRef.current = {
        grupo,
        estanteId,
        habilitado,
        aoSelecionar,
        aoIniciar,
        aoMover,
        aoSoltar,
        aoPressionar
    };

    const panResponder = useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () => false,

            onMoveShouldSetPanResponder: () =>
                arrasteAtivoRef.current,

            onMoveShouldSetPanResponderCapture: () =>
                arrasteAtivoRef.current,

            onPanResponderTerminationRequest: () => false,

            onPanResponderMove: (_, gesto) => {
                if (!arrasteAtivoRef.current) return;

                dadosRef.current.aoMover?.(
                    dadosRef.current.estanteId,
                    gesto
                );
            },

            onPanResponderRelease: (_, gesto) => {
                if (arrasteAtivoRef.current) {
                    if (
                        Math.abs(gesto.dx) >= 12 ||
                        Math.abs(gesto.dy) >= 12
                    ) {
                        dadosRef.current.aoSoltar?.(
                            {
                                ...modoRef.current,
                                grupoId: dadosRef.current.grupo.id
                            },
                            dadosRef.current.estanteId,
                            gesto
                        );
                    } else {
                        dadosRef.current.aoSoltar?.(null);
                    }
                }

                arrasteAtivoRef.current = false;
                modoRef.current = null;
                dadosRef.current.aoPressionar?.(false);
            },

            onPanResponderTerminate: () => {
                arrasteAtivoRef.current = false;
                modoRef.current = null;

                dadosRef.current.aoSoltar?.(null);
                dadosRef.current.aoPressionar?.(false);
            }
        })
    ).current;

    function iniciar(tipo, livroId, evento) {
        if (
            !dadosRef.current.habilitado ||
            arrasteAtivoRef.current
        ) {
            return;
        }

        arrasteAtivoRef.current = true;
        modoRef.current = { tipo, livroId };
        ignorarCliqueRef.current = true;

        const grupoAtual = dadosRef.current.grupo;

        const livroAtual = tipo === 'livro'
            ? grupoAtual.livros.find(
                livro =>
                    String(livro.livro_id) === String(livroId)
            )
            : null;

        const largura = tipo === 'livro'
            ? larguraLivro(livroAtual)
            : grupoAtual.tipo === 'pilha'
                ? LARGURA_DEITADO
                : larguraLivro(grupoAtual.livro);

        const altura = tipo === 'livro'
            ? ALTURA_DEITADO + 1
            : ALTURA_LIVRO;

        const paginaX = evento?.nativeEvent?.pageX ?? 0;
        const paginaY = evento?.nativeEvent?.pageY ?? 0;

        const medirOrigem = callback => {
            const referencia = tipo === 'livro'
                ? livrosRef.current[String(livroId)]
                : grupoRef.current;

            if (!referencia?.measureInWindow) {
                callback({
                    x: paginaX - largura / 2,
                    y: paginaY - altura / 2,
                    width: largura,
                    height: altura
                });

                return;
            }

            referencia.measureInWindow(
                (x, y, width, height) => {
                    callback({
                        x,
                        y,
                        width: width || largura,
                        height: height || altura
                    });
                }
            );
        };

        dadosRef.current.aoIniciar?.(
            {
                tipo,
                livroId,
                grupoId: grupoAtual.id
            },
            dadosRef.current.estanteId,
            medirOrigem
        );
    }

    function selecionar(livro) {
        if (ignorarCliqueRef.current) {
            ignorarCliqueRef.current = false;
            return;
        }

        dadosRef.current.aoSelecionar?.(livro);
    }

    const pilha = grupo.tipo === 'pilha';
    const livros = pilha ? grupo.livros : [grupo.livro];

    return (
        <View
            ref={grupoRef}
            collapsable={false}
            {...panResponder.panHandlers}
            style={[
                styles.dragItem,
                {
                    width: pilha
                        ? LARGURA_DEITADO
                        : larguraLivro(grupo.livro),
                    height: ALTURA_LIVRO
                }
            ]}
        >
            <View
                style={
                    pilha
                        ? styles.pilha
                        : styles.itemLayout
                }
            >
                {pilha && (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Segure para mover a pilha inteira"
                        delayLongPress={300}
                        onPressIn={() =>
                            dadosRef.current.aoPressionar?.(true)
                        }
                        onPressOut={() => {
                            if (!arrasteAtivoRef.current) {
                                dadosRef.current.aoPressionar?.(false);
                            }
                        }}
                        onLongPress={evento =>
                            iniciar('grupo', null, evento)
                        }
                        style={[
                            styles.alcaPilha,
                            {
                                backgroundColor:
                                    theme.colors.surfaceVariant,
                                borderColor:
                                    theme.colors.outline
                            }
                        ]}
                    >
                        <Ionicons
                            name="move-outline"
                            size={14}
                            color={theme.colors.text}
                        />

                        <Text
                            style={[
                                styles.alcaPilhaTexto,
                                { color: theme.colors.text }
                            ]}
                        >
                            Pilha
                        </Text>
                    </Pressable>
                )}

                {livros.map(livro => (
                    <View
                        ref={ref => {
                            livrosRef.current[
                                String(livro.livro_id)
                            ] = ref;
                        }}
                        collapsable={false}
                        key={String(livro.livro_id)}
                    >
                        <Pressable
                            delayLongPress={300}
                            onPressIn={() => {
                                ignorarCliqueRef.current = false;
                                dadosRef.current.aoPressionar?.(true);
                            }}
                            onPressOut={() => {
                                if (!arrasteAtivoRef.current) {
                                    dadosRef.current.aoPressionar?.(false);
                                }
                            }}
                            onLongPress={evento =>
                                iniciar(
                                    pilha ? 'livro' : 'grupo',
                                    livro.livro_id,
                                    evento
                                )
                            }
                            onPress={() =>
                                selecionar(livro)
                            }
                        >
                            <LivroVisual livro={livro} />
                        </Pressable>
                    </View>
                ))}
            </View>
        </View>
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
    const [prateleiraDestacada, setPrateleiraDestacada] = useState(null);
    const [visualFlutuante, setVisualFlutuante] = useState(null);
    const [interagindoLivro, setInteragindoLivro] = useState(false);

    const medidasRef = useRef({});
    const bloqueioRef = useRef(false);
    const regioesRef = useRef({});
    const offsetsHorizontaisRef = useRef({});
    const areasRef = useRef([]);
    const raizRef = useRef(null);
    const arrasteRef = useRef(null);
    const destinoAtualRef = useRef(null);

    const posicaoFlutuante = useRef(
        new Animated.ValueXY()
    ).current;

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

    async function carregar() {
        if (!token) return;

        try {
            const dados = await api('/estantes', {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            setEstantes(
                (Array.isArray(dados) ? dados : [])
                    .map(estante => ({
                        ...estante,
                        livros: ordenarLivros(
                            estante.livros || []
                        )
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

        if (
            destino < 0 ||
            destino >= estantes.length
        ) {
            return;
        }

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
                if (
                    gesto.dy > 100 ||
                    gesto.vy > 1.1
                ) {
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
        if (!livroSelecionado || !estanteLivro) return;

        const origem = estantes.find(
            estante =>
                String(estante.id) === String(estanteLivro.id)
        );

        if (!origem) return;

        const grupo = criarGrupos(origem.livros).find(
            item =>
                item.tipo === 'pilha'
                    ? item.livros.some(
                        livro =>
                            String(livro.livro_id) ===
                            String(livroSelecionado.livro_id)
                    )
                    : String(item.livro.livro_id) ===
                    String(livroSelecionado.livro_id)
        );

        if (!grupo) return;

        const selecionado = livroSelecionado;

        fecharLivro();

        await transferirEntreEstantes(
            origem,
            estanteDestino,
            {
                tipo: 'livro',
                grupoId: grupo.id,
                livroId: selecionado.livro_id
            },
            {
                tipo: 'lateral',
                indice: criarGrupos(
                    estanteDestino.livros
                ).length - 1,
                lado: 'depois'
            }
        );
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

    function medirNaJanela(ref) {
        return new Promise(resolve => {
            if (
                !ref ||
                typeof ref.measureInWindow !== 'function'
            ) {
                resolve(null);
                return;
            }

            ref.measureInWindow((x, y, width, height) => {
                resolve(
                    width > 0 && height > 0
                        ? { x, y, width, height }
                        : null
                );
            });
        });
    }

    async function medirRegioes() {
        const regioes = await Promise.all(
            estantes.map(async estante => ({
                estanteId: estante.id,
                area: await medirNaJanela(
                    regioesRef.current[String(estante.id)]
                )
            }))
        );

        areasRef.current = regioes.filter(
            regiao => regiao.area
        );

        return areasRef.current;
    }

    function identificarRegiao(areas, origemId, gesto) {
        return areas.find(
            regiao =>
                String(regiao.estanteId) !== String(origemId) &&
                gesto.moveX >= regiao.area.x - 8 &&
                gesto.moveX <=
                regiao.area.x + regiao.area.width + 8 &&
                gesto.moveY >= regiao.area.y - 8 &&
                gesto.moveY <=
                regiao.area.y + regiao.area.height + 8
        ) || null;
    }

    function acompanharArraste(estanteOrigemId, gesto) {
        posicaoFlutuante.setValue({
            x: gesto.dx,
            y: gesto.dy
        });

        const alvo = identificarRegiao(
            areasRef.current,
            estanteOrigemId,
            gesto
        );

        const novoId = alvo?.estanteId ?? null;

        destinoAtualRef.current = novoId;

        setPrateleiraDestacada(
            anterior =>
                String(anterior) === String(novoId)
                    ? anterior
                    : novoId
        );
    }

    function extrairMovimento(grupos, item) {
        const novos = grupos.map(
            grupo =>
                grupo.tipo === 'pilha'
                    ? {
                        ...grupo,
                        livros: [...grupo.livros]
                    }
                    : { ...grupo }
        );

        const origem = novos.findIndex(
            grupo => grupo.id === item.grupoId
        );

        if (origem < 0) return null;

        let movido;

        if (
            item.tipo === 'livro' &&
            novos[origem].tipo === 'pilha'
        ) {
            const indice = novos[origem].livros.findIndex(
                livro =>
                    String(livro.livro_id) ===
                    String(item.livroId)
            );

            if (indice < 0) return null;

            const [livro] = novos[origem].livros.splice(
                indice,
                1
            );

            movido = {
                tipo: 'pilha',
                id: `pilha-${livro.livro_id}`,
                livros: [livro]
            };

            if (!novos[origem].livros.length) {
                novos.splice(origem, 1);
            } else {
                novos[origem].id =
                    `pilha-${novos[origem].livros[0].livro_id}`;
            }
        } else {
            [movido] = novos.splice(origem, 1);
        }

        return { novos, movido };
    }

    function identificarColocacaoNaOutraEstante(
        estante,
        regiao,
        gesto,
        movido
    ) {
        const grupos = criarGrupos(estante.livros || []);

        if (!grupos.length) {
            return {
                tipo: 'lateral',
                indice: -1,
                lado: 'depois'
            };
        }

        const medidaGrupo =
            medidasRef.current[String(estante.id)] || {};

        const xConteudo =
            gesto.moveX -
            regiao.area.x +
            (
                offsetsHorizontaisRef.current[
                String(estante.id)
                ] || 0
            );

        let xEstimado = 22;
        let proximo = null;

        grupos.forEach((grupo, indice) => {
            const largura =
                grupo.tipo === 'pilha'
                    ? LARGURA_DEITADO
                    : larguraLivro(grupo.livro);

            const medida = medidaGrupo[grupo.id];
            const x = medida?.x ?? xEstimado;

            const centro =
                x + (medida?.width ?? largura) / 2;

            const distancia = Math.abs(
                xConteudo - centro
            );

            if (
                !proximo ||
                distancia < proximo.distancia
            ) {
                proximo = {
                    indice,
                    centro,
                    distancia,
                    largura: medida?.width ?? largura
                };
            }

            xEstimado += largura + ESPACO_LIVROS;
        });

        if (
            movido.tipo === 'pilha' &&
            grupos[proximo.indice].tipo === 'pilha' &&
            proximo.distancia <= proximo.largura * 0.27
        ) {
            return {
                tipo: 'empilhar',
                indice: proximo.indice
            };
        }

        return {
            tipo: 'lateral',
            indice: proximo.indice,
            lado:
                xConteudo < proximo.centro
                    ? 'antes'
                    : 'depois'
        };
    }

    async function transferirEntreEstantes(
        origem,
        destino,
        item,
        colocacao
    ) {
        if (
            bloqueioRef.current ||
            String(origem.id) === String(destino.id)
        ) {
            return;
        }

        const origemGrupos = criarGrupos(
            origem.livros || []
        );

        const extraido = extrairMovimento(
            origemGrupos,
            item
        );

        if (!extraido) return;

        const destinoGrupos = criarGrupos(
            destino.livros || []
        ).map(
            grupo =>
                grupo.tipo === 'pilha'
                    ? {
                        ...grupo,
                        livros: [...grupo.livros]
                    }
                    : { ...grupo }
        );

        const { movido } = extraido;

        if (colocacao.tipo === 'empilhar') {
            const alvo = destinoGrupos[colocacao.indice];

            if (
                !alvo ||
                alvo.tipo !== 'pilha' ||
                movido.tipo !== 'pilha'
            ) {
                return;
            }

            if (
                alvo.livros.length +
                movido.livros.length > 4
            ) {
                setErro(
                    'Essa pilha ultrapassaria 4 livros. ' +
                    'Solte na lateral para deixá-los separados.'
                );
                return;
            }

            destinoGrupos[colocacao.indice] = {
                ...alvo,
                livros: [
                    ...alvo.livros,
                    ...movido.livros
                ]
            };
        } else {
            const indice = Math.max(
                0,
                Math.min(
                    destinoGrupos.length,
                    colocacao.indice +
                    (colocacao.lado === 'depois' ? 1 : 0)
                )
            );

            destinoGrupos.splice(
                indice,
                0,
                movido
            );
        }

        const atualizadosOrigem = livrosDosGrupos(
            extraido.novos
        );

        const atualizadosDestino = livrosDosGrupos(
            destinoGrupos
        );

        const livroIds =
            movido.tipo === 'pilha'
                ? movido.livros.map(
                    livro => Number(livro.livro_id)
                )
                : [Number(movido.livro.livro_id)];

        const anteriores = [...estantes];

        bloqueioRef.current = true;
        setSalvandoOrdem(true);

        setEstantes(
            lista =>
                lista.map(estante => {
                    if (
                        String(estante.id) ===
                        String(origem.id)
                    ) {
                        return {
                            ...estante,
                            livros: atualizadosOrigem
                        };
                    }

                    if (
                        String(estante.id) ===
                        String(destino.id)
                    ) {
                        return {
                            ...estante,
                            livros: atualizadosDestino
                        };
                    }

                    return estante;
                })
        );

        const inicios = lista =>
            lista
                .filter(
                    livro =>
                        livro.visualizacao === 'deitado' &&
                        Number(livro.inicio_pilha) === 1
                )
                .map(
                    livro => Number(livro.livro_id)
                );

        try {
            setErro('');

            await api(
                `/estantes/${destino.id}/livros/transferir`,
                {
                    method: 'POST',
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        origem_id: Number(origem.id),
                        livro_ids: livroIds,
                        ordem_origem: atualizadosOrigem.map(
                            livro => Number(livro.livro_id)
                        ),
                        ordem_destino: atualizadosDestino.map(
                            livro => Number(livro.livro_id)
                        ),
                        inicio_pilhas_origem:
                            inicios(atualizadosOrigem),
                        inicio_pilhas_destino:
                            inicios(atualizadosDestino)
                    })
                }
            );
        } catch (error) {
            setEstantes(anteriores);

            setErro(
                error?.message ||
                'Não foi possível transferir os livros. ' +
                'A posição anterior foi restaurada.'
            );
        } finally {
            bloqueioRef.current = false;
            setSalvandoOrdem(false);

            medidasRef.current[String(origem.id)] = {};
            medidasRef.current[String(destino.id)] = {};
        }
    }

    function registrarMedida(
        estanteId,
        grupoId,
        evento
    ) {
        const { x, width } = evento.nativeEvent.layout;
        const chave = String(estanteId);

        if (!medidasRef.current[chave]) {
            medidasRef.current[chave] = {};
        }

        medidasRef.current[chave][grupoId] = {
            x,
            width
        };
    }

    function iniciarArraste(item, estanteId, medirOrigem) {
        if (bloqueioRef.current) return;

        const estante = estantes.find(
            valor =>
                String(valor.id) === String(estanteId)
        );

        const grupo = criarGrupos(
            estante?.livros || []
        ).find(
            valor => valor.id === item.grupoId
        );

        if (!grupo) return;

        const livro = item.tipo === 'livro'
            ? grupo.livros.find(
                valor =>
                    String(valor.livro_id) ===
                    String(item.livroId)
            )
            : grupo.tipo === 'livro'
                ? grupo.livro
                : null;

        const identificador =
            `${estanteId}:${item.grupoId}:${item.tipo}:${item.livroId}`;

        arrasteRef.current = identificador;
        destinoAtualRef.current = null;

        posicaoFlutuante.setValue({
            x: 0,
            y: 0
        });

        setVisualFlutuante(null);

        setArrastando({
            ...item,
            estanteId
        });

        setPrateleiraDestacada(null);

        medirRegioes();

        medirOrigem?.(medida => {
            raizRef.current?.measureInWindow(
                (raizX, raizY) => {
                    if (
                        arrasteRef.current !== identificador
                    ) {
                        return;
                    }

                    setVisualFlutuante({
                        x: medida.x - raizX,
                        y: medida.y - raizY,
                        width: medida.width,
                        height: medida.height,
                        tipo: item.tipo,
                        grupo,
                        livro
                    });
                }
            );
        });
    }

    function livrosDosGrupos(grupos) {
        return grupos
            .flatMap(grupo => {
                if (grupo.tipo === 'livro') {
                    return [{
                        ...grupo.livro,
                        inicio_pilha: 0
                    }];
                }

                return grupo.livros.map(
                    (livro, indice) => ({
                        ...livro,
                        inicio_pilha:
                            indice === 0 ? 1 : 0
                    })
                );
            })
            .map(
                (livro, indice) => ({
                    ...livro,
                    ordem: indice
                })
            );
    }

    async function salvarOrganizacao(
        estanteId,
        atualizados,
        anteriores
    ) {
        if (bloqueioRef.current) return;

        bloqueioRef.current = true;
        setSalvandoOrdem(true);

        setEstantes(
            lista =>
                lista.map(
                    estante =>
                        String(estante.id) === String(estanteId)
                            ? {
                                ...estante,
                                livros: atualizados
                            }
                            : estante
                )
        );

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
                        ordem: atualizados.map(
                            item => Number(item.livro_id)
                        ),
                        inicio_pilhas: atualizados
                            .filter(
                                item =>
                                    item.visualizacao === 'deitado' &&
                                    Number(item.inicio_pilha) === 1
                            )
                            .map(
                                item => Number(item.livro_id)
                            )
                    })
                }
            );
        } catch (error) {
            setEstantes(anteriores);

            setErro(
                error?.message ||
                'Não foi possível salvar a organização.'
            );
        } finally {
            bloqueioRef.current = false;
            setSalvandoOrdem(false);
        }
    }

    function identificarSoltura(
        estanteId,
        grupos,
        origem,
        item,
        dx,
        dy = 0
    ) {
        if (Math.abs(dy) > ALTURA_LIVRO) {
            return null;
        }

        const medidas =
            medidasRef.current[String(estanteId)] || {};

        const posicoes = {};
        let xEstimado = 22;

        for (const grupo of grupos) {
            const largura =
                grupo.tipo === 'pilha'
                    ? LARGURA_DEITADO
                    : larguraLivro(grupo.livro);

            const medida = medidas[grupo.id];

            posicoes[grupo.id] = {
                x: medida?.x ?? xEstimado,
                width: medida?.width ?? largura
            };

            xEstimado += largura + ESPACO_LIVROS;
        }

        const atual = posicoes[
            grupos[origem]?.id
        ];

        if (!atual) return null;

        const centroArrastado =
            atual.x + atual.width / 2 + dx;

        let melhor = null;

        for (let i = 0; i < grupos.length; i++) {
            if (
                i === origem &&
                item.tipo !== 'livro'
            ) {
                continue;
            }

            const alvo = posicoes[grupos[i].id];

            const centro =
                alvo.x + alvo.width / 2;

            const distancia = Math.abs(
                centroArrastado - centro
            );

            if (
                !melhor ||
                distancia < melhor.distancia
            ) {
                melhor = {
                    indice: i,
                    centro,
                    largura: alvo.width,
                    distancia
                };
            }
        }

        if (!melhor) return null;

        if (melhor.indice === origem) {
            if (Math.abs(dx) < 20) {
                return null;
            }

            return {
                tipo: 'lateral',
                indice: origem,
                lado:
                    dx < 0
                        ? 'antes'
                        : 'depois'
            };
        }

        const arrastadoEhPilha =
            grupos[origem].tipo === 'pilha';

        const alvo = grupos[melhor.indice];

        const sobreCentro =
            melhor.distancia <= melhor.largura * 0.27;

        if (
            sobreCentro &&
            arrastadoEhPilha &&
            alvo.tipo === 'pilha'
        ) {
            const quantidadeArrastada =
                item.tipo === 'livro'
                    ? 1
                    : grupos[origem].livros.length;

            const quantidadeAlvo =
                alvo.livros.length;

            return quantidadeArrastada + quantidadeAlvo > 4
                ? { tipo: 'limite' }
                : {
                    tipo: 'empilhar',
                    indice: melhor.indice
                };
        }

        return {
            tipo: 'lateral',
            indice: melhor.indice,
            lado:
                centroArrastado < melhor.centro
                    ? 'antes'
                    : 'depois'
        };
    }

    async function soltarGrupo(item, estanteId, gesto) {
        arrasteRef.current = null;
        setVisualFlutuante(null);
        setArrastando(null);

        const destinoSalvo = destinoAtualRef.current;

        destinoAtualRef.current = null;
        setPrateleiraDestacada(null);

        if (
            !item ||
            bloqueioRef.current
        ) {
            return;
        }

        const regiao = identificarRegiao(
            areasRef.current,
            estanteId,
            gesto
        ) || areasRef.current.find(
            area =>
                String(area.estanteId) ===
                String(destinoSalvo)
        );

        if (regiao) {
            const origem = estantes.find(
                estante =>
                    String(estante.id) ===
                    String(estanteId)
            );

            const destino = estantes.find(
                estante =>
                    String(estante.id) ===
                    String(regiao.estanteId)
            );

            if (origem && destino) {
                const extraido = extrairMovimento(
                    criarGrupos(origem.livros),
                    item
                );

                if (extraido) {
                    const colocacao =
                        identificarColocacaoNaOutraEstante(
                            destino,
                            regiao,
                            gesto,
                            extraido.movido
                        );

                    await transferirEntreEstantes(
                        origem,
                        destino,
                        item,
                        colocacao
                    );
                }
            }

            return;
        }

        const estante = estantes.find(
            valor =>
                String(valor.id) ===
                String(estanteId)
        );

        if (!estante) return;

        const grupos = criarGrupos(
            estante.livros || []
        );

        const origem = grupos.findIndex(
            valor => valor.id === item.grupoId
        );

        if (origem < 0) return;

        const soltura = identificarSoltura(
            estanteId,
            grupos,
            origem,
            item,
            gesto.dx,
            gesto.dy
        );

        if (!soltura) return;

        if (soltura.tipo === 'limite') {
            setErro(
                'Uma pilha pode ter no máximo 4 livros. ' +
                'Solte na lateral para colocá-lo ao lado.'
            );

            return;
        }

        const novos = grupos.map(
            valor =>
                valor.tipo === 'pilha'
                    ? {
                        ...valor,
                        livros: [...valor.livros]
                    }
                    : { ...valor }
        );

        let movido;
        let removeuGrupo = false;

        if (
            item.tipo === 'livro' &&
            novos[origem].tipo === 'pilha'
        ) {
            const indiceLivro =
                novos[origem].livros.findIndex(
                    livro =>
                        String(livro.livro_id) ===
                        String(item.livroId)
                );

            if (indiceLivro < 0) return;

            const [livro] =
                novos[origem].livros.splice(
                    indiceLivro,
                    1
                );

            movido = {
                tipo: 'pilha',
                id: `pilha-${livro.livro_id}`,
                livros: [livro]
            };

            if (!novos[origem].livros.length) {
                novos.splice(origem, 1);
                removeuGrupo = true;
            } else {
                novos[origem].id =
                    `pilha-${novos[origem].livros[0].livro_id}`;
            }
        } else {
            [movido] = novos.splice(
                origem,
                1
            );

            removeuGrupo = true;
        }

        const indiceAlvo =
            removeuGrupo &&
                soltura.indice > origem
                ? soltura.indice - 1
                : soltura.indice;

        if (soltura.tipo === 'empilhar') {
            const alvo = novos[indiceAlvo];

            if (
                !alvo ||
                alvo.tipo !== 'pilha'
            ) {
                return;
            }

            alvo.livros = [
                ...alvo.livros,
                ...movido.livros
            ];
        } else {
            const destino =
                indiceAlvo +
                (
                    soltura.lado === 'depois'
                        ? 1
                        : 0
                );

            novos.splice(
                destino,
                0,
                movido
            );
        }

        const anterioresLinearizados =
            livrosDosGrupos(grupos);

        const atualizados =
            livrosDosGrupos(novos);

        const assinatura = lista =>
            lista
                .map(
                    livro =>
                        `${livro.livro_id}:${livro.inicio_pilha}`
                )
                .join('|');

        if (
            assinatura(atualizados) ===
            assinatura(anterioresLinearizados)
        ) {
            return;
        }

        medidasRef.current[String(estanteId)] = {};

        await salvarOrganizacao(
            estanteId,
            atualizados,
            [...estantes]
        );
    }

    function obterContextoPilha() {
        if (
            !livroSelecionado ||
            !estanteLivro ||
            livroSelecionado.visualizacao !== 'deitado'
        ) {
            return null;
        }

        const grupos = criarGrupos(
            estanteLivro.livros || []
        );

        const indiceGrupo = grupos.findIndex(
            grupo =>
                grupo.tipo === 'pilha' &&
                grupo.livros.some(
                    livro =>
                        String(livro.livro_id) ===
                        String(livroSelecionado.livro_id)
                )
        );

        if (indiceGrupo < 0) return null;

        const grupo = grupos[indiceGrupo];

        const indiceLivro = grupo.livros.findIndex(
            livro =>
                String(livro.livro_id) ===
                String(livroSelecionado.livro_id)
        );

        return {
            grupos,
            indiceGrupo,
            grupo,
            indiceLivro,
            anterior: grupos[indiceGrupo - 1]
        };
    }

    async function separarPilha() {
        if (bloqueioRef.current) return;

        const contexto = obterContextoPilha();

        if (
            !contexto ||
            contexto.indiceLivro <= 0
        ) {
            return;
        }

        const {
            grupos,
            indiceGrupo,
            grupo,
            indiceLivro
        } = contexto;

        const novos = [...grupos];

        novos.splice(
            indiceGrupo,
            1,
            {
                tipo: 'pilha',
                id: `pilha-${grupo.livros[0].livro_id}`,
                livros: grupo.livros.slice(
                    0,
                    indiceLivro
                )
            },
            {
                tipo: 'pilha',
                id: `pilha-${grupo.livros[indiceLivro].livro_id}`,
                livros: grupo.livros.slice(indiceLivro)
            }
        );

        const estanteId = estanteLivro.id;

        fecharLivro();

        medidasRef.current[String(estanteId)] = {};

        await salvarOrganizacao(
            estanteId,
            livrosDosGrupos(novos),
            [...estantes]
        );
    }

    async function unirPilhaAnterior() {
        if (bloqueioRef.current) return;

        const contexto = obterContextoPilha();

        if (
            !contexto ||
            contexto.indiceLivro !== 0 ||
            contexto.anterior?.tipo !== 'pilha' ||
            contexto.anterior.livros.length +
            contexto.grupo.livros.length > 4
        ) {
            return;
        }

        const {
            grupos,
            indiceGrupo,
            grupo,
            anterior
        } = contexto;

        const novos = [...grupos];

        novos.splice(
            indiceGrupo - 1,
            2,
            {
                tipo: 'pilha',
                id: anterior.id,
                livros: [
                    ...anterior.livros,
                    ...grupo.livros
                ]
            }
        );

        const estanteId = estanteLivro.id;

        fecharLivro();

        medidasRef.current[String(estanteId)] = {};

        await salvarOrganizacao(
            estanteId,
            livrosDosGrupos(novos),
            [...estantes]
        );
    }

    function renderGrupoArrastavel(grupo, estante) {
        const arrastandoGrupo =
            arrastando?.grupoId === grupo.id &&
            String(arrastando?.estanteId) ===
            String(estante.id) &&
            arrastando?.tipo === 'grupo';

        return (
            <View
                key={grupo.id}
                onLayout={evento =>
                    registrarMedida(
                        estante.id,
                        grupo.id,
                        evento
                    )
                }
                style={[
                    styles.itemLayout,
                    arrastandoGrupo
                        ? { opacity: 0.28 }
                        : null
                ]}
            >
                <GrupoArrastavel
                    grupo={grupo}
                    estanteId={estante.id}
                    habilitado={!salvandoOrdem}
                    aoSelecionar={livro =>
                        abrirLivro(livro, estante)
                    }
                    aoIniciar={iniciarArraste}
                    aoMover={acompanharArraste}
                    aoSoltar={soltarGrupo}
                    aoPressionar={setInteragindoLivro}
                />
            </View>
        );
    }

    function renderEstante(estante, index) {
        const grupos = criarGrupos(estante.livros);

        return (
            <View
                key={String(estante.id)}
                style={[
                    styles.estante,
                    String(prateleiraDestacada) ===
                        String(estante.id)
                        ? {
                            backgroundColor:
                                theme.colors.surfaceVariant,
                            borderRadius: 16
                        }
                        : null
                ]}
            >
                <View style={styles.estanteHeader}>
                    <Pressable
                        onPress={() => {
                            setEstanteRenomeando(estante);
                            setNovoNome(estante.nome);
                        }}
                        style={[
                            styles.nomeBox,
                            {
                                backgroundColor:
                                    theme.colors.surface
                            }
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
                                backgroundColor:
                                    theme.colors.surface,
                                borderColor:
                                    theme.colors.outline
                            }
                        ]}
                    >
                        <Pressable
                            disabled={
                                index === 0 ||
                                salvandoOrdem
                            }
                            onPress={() =>
                                moverEstante(index, -1)
                            }
                            style={[
                                styles.controle,
                                {
                                    opacity:
                                        index === 0 ? 0.3 : 1
                                }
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
                                {
                                    backgroundColor:
                                        theme.colors.outline
                                }
                            ]}
                        />

                        <Pressable
                            disabled={
                                index === estantes.length - 1 ||
                                salvandoOrdem
                            }
                            onPress={() =>
                                moverEstante(index, 1)
                            }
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
                                {
                                    backgroundColor:
                                        theme.colors.outline
                                }
                            ]}
                        />

                        <Pressable
                            disabled={salvandoOrdem}
                            onPress={() =>
                                setEstanteExcluir(estante)
                            }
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

                <View
                    ref={ref => {
                        regioesRef.current[
                            String(estante.id)
                        ] = ref;
                    }}
                    collapsable={false}
                    style={styles.areaDeLivros}
                >
                    <View style={styles.areaDecoravel}>
                        <ScrollView
                            horizontal
                            scrollEnabled={
                                !arrastando &&
                                !interagindoLivro
                            }
                            showsHorizontalScrollIndicator={false}
                            scrollEventThrottle={16}
                            onScroll={evento => {
                                offsetsHorizontaisRef.current[
                                    String(estante.id)
                                ] = evento.nativeEvent.contentOffset.x;
                            }}
                            contentContainerStyle={styles.livros}
                        >
                            {grupos.map(grupo =>
                                renderGrupoArrastavel(
                                    grupo,
                                    estante
                                )
                            )}

                            <Pressable
                                onPress={() =>
                                    navigation.navigate(
                                        'TodosLivros',
                                        {
                                            estanteId: estante.id,
                                            estanteNome: estante.nome
                                        }
                                    )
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

                        <DecoracoesPrateleira
                            estanteId={estante.id}
                            editavel
                        />
                    </View>

                    <View style={styles.prateleira}>
                        <View style={styles.tabuado} />

                        <View style={styles.suportes}>
                            <View style={styles.suporte} />
                            <View style={styles.suporte} />
                        </View>
                    </View>
                </View>
            </View>
        );
    }

    const contextoPilha = obterContextoPilha();

    const permiteSeparar = Boolean(
        contextoPilha &&
        contextoPilha.indiceLivro > 0
    );

    const permiteUnir = Boolean(
        contextoPilha &&
        contextoPilha.indiceLivro === 0 &&
        contextoPilha.anterior?.tipo === 'pilha' &&
        contextoPilha.anterior.livros.length +
        contextoPilha.grupo.livros.length <= 4
    );

    return (
        <SafeAreaView
            ref={raizRef}
            collapsable={false}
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
                scrollEnabled={!arrastando && !interagindoLivro}
                contentContainerStyle={styles.content}
            >
                <View style={styles.header}>
                    <Pressable
                        onPress={() =>
                            navigation.goBack()
                        }
                        style={[
                            styles.back,
                            {
                                backgroundColor:
                                    theme.colors.surface
                            }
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
                                { color: theme.colors.text }
                            ]}
                        >
                            Arrumar estante
                        </Text>
                    </View>

                    <Pressable
                        disabled={salvandoOrdem}
                        onPress={() =>
                            navigation.goBack()
                        }
                        style={[
                            styles.salvar,
                            {
                                backgroundColor:
                                    theme.colors.surface
                            }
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
                        {
                            color:
                                theme.colors.textSecondary
                        }
                    ]}
                >
                    Segure um livro para mover só ele. Para mover a pilha
                    inteira, segure a alça "Pilha". Solte no centro de
                    outra pilha para empilhar ou na lateral para separar.
                    Toque em um livro para abrir as opções.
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
                            onPress={() =>
                                setModalNovaEstante(true)
                            }
                            style={[
                                styles.adicionarPrateleira,
                                {
                                    backgroundColor:
                                        theme.colors.surface,
                                    borderColor:
                                        theme.colors.outline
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

            {visualFlutuante && (
                <Animated.View
                    pointerEvents="none"
                    style={[
                        styles.visualFlutuante,
                        {
                            left: visualFlutuante.x,
                            top: visualFlutuante.y,
                            width: visualFlutuante.width,
                            height: visualFlutuante.height,
                            transform: [
                                ...posicaoFlutuante.getTranslateTransform(),
                                { scale: 1.04 }
                            ]
                        }
                    ]}
                >
                    {visualFlutuante.tipo === 'grupo' &&
                        visualFlutuante.grupo.tipo === 'pilha' ? (
                        <View style={styles.pilha}>
                            {visualFlutuante.grupo.livros.map(
                                livro => (
                                    <LivroVisual
                                        key={String(livro.livro_id)}
                                        livro={livro}
                                    />
                                )
                            )}
                        </View>
                    ) : (
                        <LivroVisual
                            livro={visualFlutuante.livro}
                        />
                    )}
                </Animated.View>
            )}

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
                        <View style={styles.handleArea}>
                            <View
                                style={[
                                    styles.handle,
                                    {
                                        backgroundColor:
                                            theme.colors.outline
                                    }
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
                                    {
                                        color:
                                            theme.colors.textSecondary
                                    }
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

                            {permiteSeparar && (
                                <Pressable
                                    onPress={separarPilha}
                                    disabled={salvandoOrdem}
                                    style={styles.opcao}
                                >
                                    <Ionicons
                                        name="copy-outline"
                                        size={22}
                                        color={theme.colors.text}
                                    />

                                    <Text
                                        style={[
                                            styles.opcaoTexto,
                                            { color: theme.colors.text }
                                        ]}
                                    >
                                        Criar nova pilha a partir deste livro
                                    </Text>
                                </Pressable>
                            )}

                            {permiteUnir && (
                                <Pressable
                                    onPress={unirPilhaAnterior}
                                    disabled={salvandoOrdem}
                                    style={styles.opcao}
                                >
                                    <Ionicons
                                        name="layers-outline"
                                        size={22}
                                        color={theme.colors.text}
                                    />

                                    <Text
                                        style={[
                                            styles.opcaoTexto,
                                            { color: theme.colors.text }
                                        ]}
                                    >
                                        Juntar à pilha anterior
                                    </Text>
                                </Pressable>
                            )}

                            <Text
                                style={[
                                    styles.moverTitulo,
                                    {
                                        color:
                                            theme.colors.textSecondary
                                    }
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
                                        onPress={() =>
                                            moverLivro(estante)
                                        }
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
                onRequestClose={() =>
                    setEstanteRenomeando(null)
                }
            >
                <View style={styles.modalRoot}>
                    <Pressable
                        style={styles.overlay}
                        onPress={() =>
                            setEstanteRenomeando(null)
                        }
                    />

                    <KeyboardAvoidingView
                        style={styles.modalCentro}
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
                onRequestClose={() =>
                    setModalNovaEstante(false)
                }
            >
                <View style={styles.modalRoot}>
                    <Pressable
                        style={styles.overlay}
                        onPress={() =>
                            setModalNovaEstante(false)
                        }
                    />

                    <KeyboardAvoidingView
                        style={styles.modalCentro}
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
                                    { color: theme.colors.text }
                                ]}
                            >
                                Nova prateleira
                            </Text>

                            <CrownlyInput
                                label="Nome"
                                value={nomeNovaEstante}
                                onChangeText={setNomeNovaEstante}
                                icon="albums-outline"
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
                        if (!excluindo) {
                            setEstanteExcluir(null);
                        }
                    }}
                    style={{
                        backgroundColor:
                            theme.colors.surface
                    }}
                >
                    <Dialog.Title
                        style={{ color: theme.colors.text }}
                    >
                        Excluir prateleira?
                    </Dialog.Title>

                    <Dialog.Content>
                        <Text
                            variant="bodyMedium"
                            style={{
                                color:
                                    theme.colors.textSecondary
                            }}
                        >
                            A prateleira "{estanteExcluir?.nome}" será
                            excluída. Os livros continuarão na sua biblioteca.
                        </Text>
                    </Dialog.Content>

                    <Dialog.Actions>
                        <Button
                            disabled={excluindo}
                            onPress={() =>
                                setEstanteExcluir(null)
                            }
                            textColor={
                                theme.colors.textSecondary
                            }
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
                    style={{
                        backgroundColor:
                            theme.colors.surface
                    }}
                >
                    <Dialog.Title
                        style={{ color: theme.colors.text }}
                    >
                        Não foi possível concluir
                    </Dialog.Title>

                    <Dialog.Content>
                        <Text
                            variant="bodyMedium"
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
    areaDeLivros: {
        width: '100%'
    },
    areaDecoravel: {
        position: 'relative',
        width: '100%',
        height: ALTURA_LIVRO + 10
    },
    visualFlutuante: {
        position: 'absolute',
        zIndex: 9999,
        elevation: 99,
        overflow: 'visible',
        alignItems: 'center',
        justifyContent: 'flex-end',
        opacity: 0.95
    },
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
    alcaPilha: {
        position: 'absolute',
        top: 2,
        height: 26,
        minWidth: 76,
        borderWidth: 1,
        borderRadius: 10,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5,
        zIndex: 3
    },
    alcaPilhaTexto: {
        fontSize: 11,
        fontWeight: '700'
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
        borderTopWidth: 2,
        borderTopColor: '#C79A76',
        borderBottomWidth: 2,
        borderBottomColor: '#79523E'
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