import React, {
    useCallback,
    useRef,
    useState
} from 'react';

import {
    Modal,
    PanResponder,
    Pressable,
    ScrollView,
    StyleSheet,
    View
} from 'react-native';

import {
    ActivityIndicator,
    Button,
    Text,
    useTheme
} from 'react-native-paper';

import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';

const TAMANHO_DECORACAO = 40;

const POSICOES_INICIAIS = [9, 25, 41, 57, 73, 90];

const CORES_DECORACAO = [
    '#9C78B0',
    '#D5A6BD',
    '#8AAE9D',
    '#E5BB72',
    '#88A7CE',
    '#B7A0E2',
    '#E48D8D',
    '#5B3A6E',
    '#FFFFFF',
    '#555555'
];

function limitar(valor, minimo, maximo) {
    return Math.max(minimo, Math.min(maximo, valor));
}

function obterPosicao(registro) {
    const numero = Number(registro.xPercent);

    if (
        registro.xPercent !== null &&
        registro.xPercent !== undefined &&
        registro.xPercent !== '' &&
        Number.isFinite(numero)
    ) {
        return limitar(numero, 0, 100);
    }

    return POSICOES_INICIAIS[
        Number(registro.posicao) || 0
    ] ?? 50;
}

function corDaUnidade(registro, theme) {
    return registro.corHex || theme.colors.primary;
}

/*
 * Editor da posição horizontal.
 * Mantém o arraste e os botões já utilizados
 * pelo Crownly.
 */
function TrilhaPosicao({
    registro,
    item,
    bloqueado,
    aoMover,
    theme
}) {
    const [largura, setLargura] = useState(0);

    const [percentual, setPercentual] = useState(
        obterPosicao(registro)
    );

    const dadosRef = useRef({
        percentual: obterPosicao(registro),
        inicial: obterPosicao(registro),
        largura: 0,
        bloqueado: false,
        aoMover: null,
        unidadeId: registro.unidadeId
    });

    dadosRef.current.largura = largura;
    dadosRef.current.bloqueado = bloqueado;
    dadosRef.current.aoMover = aoMover;
    dadosRef.current.unidadeId = registro.unidadeId;

    function mudarVisual(valor) {
        const novo = limitar(valor, 0, 100);

        dadosRef.current.percentual = novo;
        setPercentual(novo);

        return novo;
    }

    const responder = useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () =>
                !dadosRef.current.bloqueado,

            onMoveShouldSetPanResponder: (_, gesto) =>
                !dadosRef.current.bloqueado &&
                Math.abs(gesto.dx) > 3,

            onPanResponderGrant: () => {
                dadosRef.current.inicial =
                    dadosRef.current.percentual;
            },

            onPanResponderMove: (_, gesto) => {
                if (dadosRef.current.bloqueado) return;

                const percurso = Math.max(
                    1,
                    dadosRef.current.largura -
                        TAMANHO_DECORACAO
                );

                mudarVisual(
                    dadosRef.current.inicial +
                        (gesto.dx * 100) / percurso
                );
            },

            onPanResponderRelease: (_, gesto) => {
                if (dadosRef.current.bloqueado) return;

                const percurso = Math.max(
                    1,
                    dadosRef.current.largura -
                        TAMANHO_DECORACAO
                );

                const novo = mudarVisual(
                    dadosRef.current.inicial +
                        (gesto.dx * 100) / percurso
                );

                if (
                    Math.abs(
                        novo - dadosRef.current.inicial
                    ) >= 0.01
                ) {
                    dadosRef.current.aoMover?.(
                        dadosRef.current.unidadeId,
                        Number(novo.toFixed(2))
                    );
                }
            },

            onPanResponderTerminate: () => {
                mudarVisual(
                    dadosRef.current.inicial
                );
            },

            onPanResponderTerminationRequest: () => false
        })
    ).current;

    function moverPorBotao(passo) {
        if (bloqueado) return;

        const anterior = dadosRef.current.percentual;
        const novo = mudarVisual(anterior + passo);

        if (Math.abs(novo - anterior) >= 0.01) {
            aoMover(
                registro.unidadeId,
                Number(novo.toFixed(2))
            );
        }
    }

    const posicaoPixels =
        Math.max(0, largura - TAMANHO_DECORACAO) *
        percentual /
        100;

    const cor = corDaUnidade(registro, theme);

    return (
        <View
            style={[
                styles.trilhaContainer,
                {
                    backgroundColor:
                        theme.colors.surfaceVariant
                }
            ]}
        >
            <View style={styles.trilhaCabecalho}>
                <View style={styles.nomeDecoracao}>
                    <Ionicons
                        name={item.icone || 'star-outline'}
                        size={22}
                        color={cor}
                    />

                    <Text
                        variant="titleSmall"
                        numberOfLines={1}
                        style={styles.nomeTexto}
                    >
                        {item.nome || 'Decoração'}
                    </Text>
                </View>

                <Text
                    variant="labelMedium"
                    style={{
                        color: theme.colors.primary
                    }}
                >
                    {percentual.toFixed(1)}%
                </Text>
            </View>

            <View
                style={styles.trilha}
                onLayout={evento =>
                    setLargura(
                        evento.nativeEvent.layout.width
                    )
                }
            >
                <View
                    style={[
                        styles.linhaTrilha,
                        {
                            backgroundColor:
                                theme.colors.outlineVariant
                        }
                    ]}
                />

                <View
                    {...responder.panHandlers}
                    style={[
                        styles.enfeiteArrastavel,
                        {
                            left: posicaoPixels,
                            backgroundColor:
                                theme.colors.surface,
                            borderColor: cor
                        }
                    ]}
                >
                    <Ionicons
                        name={item.icone || 'star-outline'}
                        size={26}
                        color={cor}
                    />
                </View>
            </View>

            <View style={styles.controlesTrilha}>
                <Pressable
                    disabled={bloqueado}
                    onPress={() => moverPorBotao(-5)}
                    hitSlop={6}
                >
                    <Ionicons
                        name="chevron-back-circle-outline"
                        size={32}
                        color={theme.colors.primary}
                    />
                </Pressable>

                <Text variant="bodySmall">
                    Arraste ou use as setas
                </Text>

                <Pressable
                    disabled={bloqueado}
                    onPress={() => moverPorBotao(5)}
                    hitSlop={6}
                >
                    <Ionicons
                        name="chevron-forward-circle-outline"
                        size={32}
                        color={theme.colors.primary}
                    />
                </Pressable>
            </View>
        </View>
    );
}

/*
 * Paleta individual de cada decoração.
 * null significa utilizar a cor original do tema.
 */
function SeletorCor({
    registro,
    bloqueado,
    aoAlterar,
    theme
}) {
    const corAtual = registro.corHex;

    return (
        <View
            style={[
                styles.seletorCor,
                {
                    borderColor:
                        theme.colors.outlineVariant
                }
            ]}
        >
            <View style={styles.cabecalhoCor}>
                <Text variant="labelLarge">
                    Cor da decoração
                </Text>

                <Text
                    variant="labelSmall"
                    style={{
                        color:
                            theme.colors.onSurfaceVariant
                    }}
                >
                    {corAtual || 'Cor original'}
                </Text>
            </View>

            <View style={styles.paletaCores}>
                {CORES_DECORACAO.map(cor => {
                    const selecionada = corAtual === cor;

                    return (
                        <Pressable
                            key={cor}
                            disabled={bloqueado}
                            onPress={() =>
                                aoAlterar(
                                    registro.unidadeId,
                                    cor
                                )
                            }
                            accessibilityRole="button"
                            accessibilityLabel={
                                `Selecionar cor ${cor}`
                            }
                            style={[
                                styles.areaCor,
                                {
                                    borderColor: selecionada
                                        ? theme.colors.primary
                                        : 'transparent',
                                    opacity: bloqueado
                                        ? 0.5
                                        : 1
                                }
                            ]}
                        >
                            <View
                                style={[
                                    styles.circuloCor,
                                    {
                                        backgroundColor: cor,
                                        borderColor:
                                            theme.colors.outline
                                    }
                                ]}
                            >
                                {selecionada && (
                                    <Ionicons
                                        name="checkmark"
                                        size={18}
                                        color={
                                            cor === '#FFFFFF'
                                                ? '#333333'
                                                : '#FFFFFF'
                                        }
                                    />
                                )}
                            </View>
                        </Pressable>
                    );
                })}
            </View>

            <Pressable
                disabled={bloqueado || !corAtual}
                onPress={() =>
                    aoAlterar(
                        registro.unidadeId,
                        null
                    )
                }
                style={[
                    styles.restaurarCor,
                    {
                        opacity: bloqueado || !corAtual
                            ? 0.45
                            : 1
                    }
                ]}
            >
                <Ionicons
                    name="refresh-outline"
                    size={17}
                    color={theme.colors.primary}
                />

                <Text
                    variant="labelMedium"
                    style={{
                        color: theme.colors.primary
                    }}
                >
                    Restaurar cor original
                </Text>
            </Pressable>
        </View>
    );
}

export default function DecoracoesPrateleira({
    estanteId,
    editavel = false
}) {
    const theme = useTheme();
    const { token } = useAuth();

    const [loja, setLoja] = useState([]);
    const [unidades, setUnidades] = useState([]);
    const [colocados, setColocados] = useState([]);

    const [
        larguraPrateleira,
        setLarguraPrateleira
    ] = useState(0);

    const [aberto, setAberto] = useState(false);
    const [carregando, setCarregando] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState('');

    const salvandoRef = useRef(false);

    const carregar = useCallback(async () => {
        if (!token || !estanteId) {
            setLoja([]);
            setUnidades([]);
            setColocados([]);
            return;
        }

        setCarregando(true);

        try {
            const headers = {
                Authorization: `Bearer ${token}`
            };

            const [dadosLoja, dadosEstante] =
                await Promise.all([
                    api('/conquistas/loja', {
                        headers
                    }),
                    api(
                        `/conquistas/decoracoes/${estanteId}`,
                        {
                            headers
                        }
                    )
                ]);

            setLoja(
                (dadosLoja?.itens || []).filter(
                    item => item.tipo === 'decoracao'
                )
            );

            setUnidades(
                Array.isArray(dadosEstante?.unidades)
                    ? dadosEstante.unidades
                    : []
            );

            setColocados(
                Array.isArray(dadosEstante?.colocados)
                    ? dadosEstante.colocados
                    : []
            );

            setErro('');
        } catch (error) {
            setErro(
                error?.mensagem ||
                error?.message ||
                'Não foi possível carregar as decorações.'
            );
        } finally {
            setCarregando(false);
        }
    }, [token, estanteId]);

    useFocusEffect(
        useCallback(() => {
            carregar();
        }, [carregar])
    );

    function encontrarItem(itemId) {
        return loja.find(
            item =>
                Number(item.id) === Number(itemId)
        );
    }

    function totalDoItem(itemId) {
        return unidades.filter(
            unidade =>
                Number(unidade.itemId) ===
                Number(itemId)
        ).length;
    }

    function disponiveisDoItem(itemId) {
        return unidades.filter(
            unidade =>
                Number(unidade.itemId) ===
                    Number(itemId) &&
                unidade.estanteId == null
        ).length;
    }

    async function executarAlteracao(
        operacao,
        mensagemErro
    ) {
        if (salvandoRef.current) return;

        salvandoRef.current = true;
        setSalvando(true);
        setErro('');

        try {
            await operacao();
            await carregar();
        } catch (error) {
            setErro(
                error?.mensagem ||
                error?.message ||
                mensagemErro
            );
        } finally {
            salvandoRef.current = false;
            setSalvando(false);
        }
    }

    function adicionar(item) {
        executarAlteracao(
            () =>
                api(
                    `/conquistas/decoracoes/${estanteId}`,
                    {
                        method: 'POST',
                        headers: {
                            Authorization:
                                `Bearer ${token}`
                        },
                        body: JSON.stringify({
                            itemId: Number(item.id)
                        })
                    }
                ),
            'Não foi possível adicionar a decoração.'
        );
    }

    function remover(unidadeId) {
        executarAlteracao(
            () =>
                api(
                    `/conquistas/decoracoes/${estanteId}/unidades/${unidadeId}`,
                    {
                        method: 'DELETE',
                        headers: {
                            Authorization:
                                `Bearer ${token}`
                        }
                    }
                ),
            'Não foi possível retirar a decoração.'
        );
    }

    async function mover(unidadeId, xPercent) {
        if (salvandoRef.current) return false;

        const valor = Number(
            limitar(xPercent, 0, 100).toFixed(2)
        );

        const anteriores = colocados.map(
            registro => ({ ...registro })
        );

        salvandoRef.current = true;
        setSalvando(true);
        setErro('');

        setColocados(lista =>
            lista.map(registro =>
                Number(registro.unidadeId) ===
                Number(unidadeId)
                    ? {
                        ...registro,
                        xPercent: valor
                    }
                    : registro
            )
        );

        try {
            await api(
                `/conquistas/decoracoes/${estanteId}/unidades/${unidadeId}`,
                {
                    method: 'PATCH',
                    headers: {
                        Authorization:
                            `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        xPercent: valor
                    })
                }
            );

            await carregar();
            return true;
        } catch (error) {
            setColocados(anteriores);

            setErro(
                error?.mensagem ||
                error?.message ||
                'Não foi possível salvar a posição.'
            );

            return false;
        } finally {
            salvandoRef.current = false;
            setSalvando(false);
        }
    }

    async function alterarCor(unidadeId, corHex) {
        if (salvandoRef.current) return false;

        const atual = colocados.find(
            registro =>
                Number(registro.unidadeId) ===
                Number(unidadeId)
        );

        if (!atual) return false;
        if (atual.corHex === corHex) return true;

        const anteriores = colocados.map(
            registro => ({ ...registro })
        );

        salvandoRef.current = true;
        setSalvando(true);
        setErro('');

        // Mostra a cor escolhida imediatamente.
        setColocados(lista =>
            lista.map(registro =>
                Number(registro.unidadeId) ===
                Number(unidadeId)
                    ? {
                        ...registro,
                        corHex
                    }
                    : registro
            )
        );

        try {
            await api(
                `/conquistas/decoracoes/${estanteId}/unidades/${unidadeId}/cor`,
                {
                    method: 'PATCH',
                    headers: {
                        Authorization:
                            `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        corHex
                    })
                }
            );

            await carregar();
            return true;
        } catch (error) {
            setColocados(anteriores);

            setErro(
                error?.mensagem ||
                error?.message ||
                'Não foi possível salvar a cor.'
            );

            return false;
        } finally {
            salvandoRef.current = false;
            setSalvando(false);
        }
    }

    const exibidos = [...colocados]
        .filter(registro =>
            Boolean(encontrarItem(registro.itemId))
        )
        .sort(
            (a, b) =>
                Number(a.posicao) - Number(b.posicao)
        );

    const possuidos = loja.filter(
        item => totalDoItem(item.id) > 0
    );

    return (
        <>
            <View
                pointerEvents="box-none"
                style={styles.camada}
                onLayout={evento =>
                    setLarguraPrateleira(
                        evento.nativeEvent.layout.width
                    )
                }
            >
                <View
                    pointerEvents="none"
                    style={StyleSheet.absoluteFill}
                >
                    {exibidos.map(registro => {
                        const item = encontrarItem(
                            registro.itemId
                        );

                        const posicao = obterPosicao(
                            registro
                        );

                        const percurso = Math.max(
                            0,
                            larguraPrateleira -
                            TAMANHO_DECORACAO
                        );

                        return (
                            <View
                                key={String(
                                    registro.unidadeId
                                )}
                                style={[
                                    styles.decoracaoPrateleira,
                                    {
                                        left:
                                            percurso *
                                            posicao / 100
                                    }
                                ]}
                            >
                                <Ionicons
                                    name={
                                        item.icone ||
                                        'star-outline'
                                    }
                                    size={32}
                                    color={corDaUnidade(
                                        registro,
                                        theme
                                    )}
                                />
                            </View>
                        );
                    })}
                </View>

                {editavel && (
                    <Pressable
                        onPress={() => {
                            setAberto(true);
                            carregar();
                        }}
                        hitSlop={4}
                        style={[
                            styles.botaoDecorar,
                            {
                                backgroundColor:
                                    theme.colors.surface,
                                borderColor:
                                    theme.colors.outlineVariant
                            }
                        ]}
                    >
                        <Ionicons
                            name="color-palette-outline"
                            size={17}
                            color={theme.colors.primary}
                        />

                        <Text
                            variant="labelSmall"
                            style={{
                                color: theme.colors.primary
                            }}
                        >
                            Decorar
                        </Text>
                    </Pressable>
                )}
            </View>

            <Modal
                visible={aberto}
                animationType="slide"
                transparent
                onRequestClose={() => {
                    if (!salvando) {
                        setAberto(false);
                    }
                }}
            >
                <View style={styles.modalFundo}>
                    <View
                        style={[
                            styles.modalConteudo,
                            {
                                backgroundColor:
                                    theme.colors.surface
                            }
                        ]}
                    >
                        <View style={styles.modalCabecalho}>
                            <View style={styles.tituloModal}>
                                <Ionicons
                                    name="color-palette-outline"
                                    size={25}
                                    color={theme.colors.primary}
                                />

                                <View style={styles.tituloTexto}>
                                    <Text variant="titleLarge">
                                        Decorar prateleira
                                    </Text>

                                    <Text variant="bodySmall">
                                        Organize e personalize seus enfeites
                                    </Text>
                                </View>
                            </View>

                            <Pressable
                                disabled={salvando}
                                onPress={() =>
                                    setAberto(false)
                                }
                            >
                                <Ionicons
                                    name="close"
                                    size={25}
                                    color={
                                        theme.colors.onSurface
                                    }
                                />
                            </Pressable>
                        </View>

                        {salvando && (
                            <View
                                style={styles.indicadorSalvando}
                            >
                                <ActivityIndicator
                                    size="small"
                                    color={
                                        theme.colors.primary
                                    }
                                />

                                <Text variant="bodySmall">
                                    Salvando alteração...
                                </Text>
                            </View>
                        )}

                        {Boolean(erro) && (
                            <View
                                style={[
                                    styles.caixaErro,
                                    {
                                        backgroundColor:
                                            theme.colors.errorContainer
                                    }
                                ]}
                            >
                                <Text
                                    style={{
                                        color: theme.colors.error
                                    }}
                                >
                                    {erro}
                                </Text>
                            </View>
                        )}

                        <ScrollView
                            style={styles.conteudoRolavel}
                            contentContainerStyle={
                                styles.conteudoInterno
                            }
                            keyboardShouldPersistTaps="handled"
                        >
                            <View style={styles.secao}>
                                <Text variant="titleMedium">
                                    Enfeites na prateleira
                                </Text>

                                <Text variant="bodySmall">
                                    Arraste, use as setas ou escolha
                                    uma cor para cada enfeite.
                                </Text>

                                {carregando &&
                                    exibidos.length === 0 && (
                                        <ActivityIndicator
                                            color={
                                                theme.colors.primary
                                            }
                                        />
                                    )}

                                {!carregando &&
                                    exibidos.length === 0 && (
                                        <View
                                            style={[
                                                styles.estadoVazio,
                                                {
                                                    backgroundColor:
                                                        theme.colors.surfaceVariant
                                                }
                                            ]}
                                        >
                                            <Ionicons
                                                name="sparkles-outline"
                                                size={30}
                                                color={
                                                    theme.colors.primary
                                                }
                                            />

                                            <Text>
                                                Esta prateleira ainda
                                                não possui enfeites.
                                            </Text>
                                        </View>
                                    )}

                                {exibidos.map(registro => (
                                    <View
                                        key={String(
                                            registro.unidadeId
                                        )}
                                        style={styles.editorItem}
                                    >
                                        <TrilhaPosicao
                                            key={
                                                `${registro.unidadeId}-${obterPosicao(registro)}`
                                            }
                                            registro={registro}
                                            item={
                                                encontrarItem(
                                                    registro.itemId
                                                )
                                            }
                                            bloqueado={salvando}
                                            aoMover={mover}
                                            theme={theme}
                                        />

                                        <SeletorCor
                                            registro={registro}
                                            bloqueado={salvando}
                                            aoAlterar={alterarCor}
                                            theme={theme}
                                        />

                                        <Pressable
                                            disabled={salvando}
                                            onPress={() =>
                                                remover(
                                                    registro.unidadeId
                                                )
                                            }
                                            style={styles.botaoRemover}
                                        >
                                            <Ionicons
                                                name="remove-circle-outline"
                                                size={18}
                                                color={
                                                    theme.colors.error
                                                }
                                            />

                                            <Text
                                                variant="labelMedium"
                                                style={{
                                                    color:
                                                        theme.colors.error
                                                }}
                                            >
                                                Retirar da prateleira
                                            </Text>
                                        </Pressable>
                                    </View>
                                ))}
                            </View>

                            <View style={styles.secao}>
                                <Text variant="titleMedium">
                                    Minhas decorações
                                </Text>

                                {possuidos.map(item => {
                                    const total =
                                        totalDoItem(item.id);

                                    const disponiveis =
                                        disponiveisDoItem(
                                            item.id
                                        );

                                    return (
                                        <View
                                            key={String(item.id)}
                                            style={[
                                                styles.itemInventario,
                                                {
                                                    borderColor:
                                                        theme.colors.outlineVariant
                                                }
                                            ]}
                                        >
                                            <Ionicons
                                                name={
                                                    item.icone ||
                                                    'star-outline'
                                                }
                                                size={29}
                                                color={
                                                    theme.colors.primary
                                                }
                                            />

                                            <View
                                                style={
                                                    styles.dadosInventario
                                                }
                                            >
                                                <Text variant="titleSmall">
                                                    {item.nome}
                                                </Text>

                                                <Text variant="bodySmall">
                                                    {disponiveis} disponíveis
                                                    {' '}de {total}
                                                </Text>
                                            </View>

                                            <Pressable
                                                disabled={
                                                    salvando ||
                                                    disponiveis <= 0
                                                }
                                                onPress={() =>
                                                    adicionar(item)
                                                }
                                                style={[
                                                    styles.botaoAdicionar,
                                                    {
                                                        backgroundColor:
                                                            disponiveis > 0
                                                                ? theme.colors.primary
                                                                : theme.colors.surfaceDisabled
                                                    }
                                                ]}
                                            >
                                                <Ionicons
                                                    name="add"
                                                    size={23}
                                                    color={
                                                        theme.colors.onPrimary
                                                    }
                                                />
                                            </Pressable>
                                        </View>
                                    );
                                })}

                                {!carregando &&
                                    possuidos.length === 0 && (
                                        <Text>
                                            Você ainda não possui
                                            decorações. Veja a loja
                                            de conquistas.
                                        </Text>
                                    )}
                            </View>
                        </ScrollView>

                        <View
                            style={[
                                styles.modalRodape,
                                {
                                    borderTopColor:
                                        theme.colors.outlineVariant
                                }
                            ]}
                        >
                            <Button
                                mode="contained"
                                disabled={salvando}
                                onPress={() =>
                                    setAberto(false)
                                }
                            >
                                Concluir
                            </Button>
                        </View>
                    </View>
                </View>
            </Modal>
        </>
    );
}

const styles = StyleSheet.create({
    camada: {
        ...StyleSheet.absoluteFillObject,
        overflow: 'visible'
    },

    decoracaoPrateleira: {
        position: 'absolute',
        bottom: 8,
        width: TAMANHO_DECORACAO,
        height: TAMANHO_DECORACAO,
        alignItems: 'center',
        justifyContent: 'center'
    },

    botaoDecorar: {
        position: 'absolute',
        top: 5,
        right: 5,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 16,
        borderWidth: 1,
        elevation: 3,
        zIndex: 5
    },

    modalFundo: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.45)',
        justifyContent: 'flex-end'
    },

    modalConteudo: {
        width: '100%',
        height: '87%',
        borderTopLeftRadius: 26,
        borderTopRightRadius: 26,
        overflow: 'hidden'
    },

    modalCabecalho: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 20,
        paddingBottom: 14
    },

    tituloModal: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        flex: 1
    },

    tituloTexto: {
        flex: 1
    },

    indicadorSalvando: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 8
    },

    caixaErro: {
        marginHorizontal: 18,
        marginBottom: 9,
        borderRadius: 10,
        padding: 12
    },

    conteudoRolavel: {
        flex: 1
    },

    conteudoInterno: {
        paddingHorizontal: 18,
        paddingBottom: 30
    },

    secao: {
        marginTop: 14,
        marginBottom: 20,
        gap: 12
    },

    estadoVazio: {
        minHeight: 110,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        padding: 15
    },

    editorItem: {
        marginBottom: 12
    },

    trilhaContainer: {
        borderRadius: 16,
        padding: 14,
        gap: 12
    },

    trilhaCabecalho: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10
    },

    nomeDecoracao: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
        gap: 9
    },

    nomeTexto: {
        flexShrink: 1
    },

    trilha: {
        height: 57,
        justifyContent: 'center'
    },

    linhaTrilha: {
        position: 'absolute',
        left: 18,
        right: 18,
        height: 5,
        borderRadius: 4
    },

    enfeiteArrastavel: {
        position: 'absolute',
        height: TAMANHO_DECORACAO,
        width: TAMANHO_DECORACAO,
        borderRadius: 12,
        borderWidth: 1.5,
        alignItems: 'center',
        justifyContent: 'center',
        elevation: 2
    },

    controlesTrilha: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between'
    },

    seletorCor: {
        marginTop: 8,
        paddingHorizontal: 12,
        paddingVertical: 12,
        borderWidth: 1,
        borderRadius: 15,
        gap: 10
    },

    cabecalhoCor: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8
    },

    paletaCores: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 8
    },

    areaCor: {
        width: 42,
        height: 42,
        borderRadius: 21,
        borderWidth: 2,
        alignItems: 'center',
        justifyContent: 'center'
    },

    circuloCor: {
        width: 32,
        height: 32,
        borderRadius: 16,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center'
    },

    restaurarCor: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: 7,
        paddingVertical: 7
    },

    botaoRemover: {
        alignSelf: 'flex-end',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginTop: 7,
        padding: 7
    },

    itemInventario: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: 14,
        padding: 12,
        gap: 12
    },

    dadosInventario: {
        flex: 1,
        gap: 4
    },

    botaoAdicionar: {
        width: 38,
        height: 38,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center'
    },

    modalRodape: {
        borderTopWidth: 1,
        paddingHorizontal: 20,
        paddingVertical: 14
    }
});