import React, {
    useCallback,
    useRef,
    useState
} from 'react';
import {
    Animated,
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

function limitar(valor, minimo, maximo) {
    return Math.max(minimo, Math.min(maximo, valor));
}

function obterPosicao(registro) {
    if (
        registro.xPercent !== null &&
        registro.xPercent !== undefined &&
        registro.xPercent !== ''
    ) {
        const numero = Number(registro.xPercent);

        if (Number.isFinite(numero)) {
            return limitar(numero, 0, 100);
        }
    }

    const indice = Number(registro.posicao) || 0;

    return POSICOES_INICIAIS[indice] ?? 50;
}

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

    const deslocamento = useRef(
        new Animated.Value(0)
    ).current;

    const dadosRef = useRef({
        largura: 0,
        percentual: obterPosicao(registro),
        inicial: obterPosicao(registro),
        bloqueado: false,
        aoMover: null,
        unidadeId: registro.unidadeId
    });

    const posicaoBanco = obterPosicao(registro);

    dadosRef.current.largura = largura;
    dadosRef.current.bloqueado = bloqueado;
    dadosRef.current.aoMover = aoMover;
    dadosRef.current.unidadeId = registro.unidadeId;

    function atualizarPercentual(valor) {
        const novo = limitar(valor, 0, 100);

        dadosRef.current.percentual = novo;
        setPercentual(novo);

        return novo;
    }

    const panResponder = useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () => {
                return !dadosRef.current.bloqueado;
            },
            onMoveShouldSetPanResponder: (_, gesto) => {
                return (
                    !dadosRef.current.bloqueado &&
                    Math.abs(gesto.dx) > 3 &&
                    Math.abs(gesto.dx) >
                    Math.abs(gesto.dy)
                );
            },
            onPanResponderGrant: () => {
                dadosRef.current.inicial =
                    dadosRef.current.percentual;

                deslocamento.setValue(0);
            },
            onPanResponderMove: (_, gesto) => {
                const larguraAtual =
                    dadosRef.current.largura;

                const percurso = Math.max(
                    1,
                    larguraAtual - TAMANHO_DECORACAO
                );

                if (larguraAtual <= 0) return;

                const variacao =
                    gesto.dx / percurso * 100;

                const novo = limitar(
                    dadosRef.current.inicial + variacao,
                    0,
                    100
                );

                deslocamento.setValue(
                    gesto.dx
                );

                atualizarPercentual(novo);
            },
            onPanResponderRelease: (_, gesto) => {
                const larguraAtual =
                    dadosRef.current.largura;

                const percurso = Math.max(
                    1,
                    larguraAtual - TAMANHO_DECORACAO
                );

                if (larguraAtual <= 0) return;

                const variacao =
                    gesto.dx / percurso * 100;

                const novo = limitar(
                    dadosRef.current.inicial + variacao,
                    0,
                    100
                );

                deslocamento.setValue(0);

                atualizarPercentual(novo);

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
                deslocamento.setValue(0);

                atualizarPercentual(
                    dadosRef.current.inicial
                );
            },
            onPanResponderTerminationRequest: () => false
        })
    ).current;

    function moverPorBotao(diferenca) {
        if (bloqueado) return;

        const novo = atualizarPercentual(
            dadosRef.current.percentual + diferenca
        );

        if (
            Math.abs(
                novo - dadosRef.current.percentualSalvo
            ) < 0.01
        ) {
            return;
        }

        aoMover(
            registro.unidadeId,
            Number(novo.toFixed(2))
        );
    }

    dadosRef.current.percentualSalvo = posicaoBanco;

    const percurso = Math.max(
        0,
        largura - TAMANHO_DECORACAO
    );

    const posicaoPixels =
        percurso * percentual / 100;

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
                        color={theme.colors.primary}
                    />
                    <Text
                        variant="titleSmall"
                        style={styles.nomeTexto}
                        numberOfLines={1}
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
                onLayout={evento => {
                    const novaLargura =
                        evento.nativeEvent.layout.width;

                    setLargura(novaLargura);
                }}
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
                <Animated.View
                    {...panResponder.panHandlers}
                    style={[
                        styles.enfeiteArrastavel,
                        {
                            left: posicaoPixels,
                            backgroundColor:
                                theme.colors.surface,
                            borderColor:
                                theme.colors.primary
                        }
                    ]}
                >
                    <Ionicons
                        name={item.icone || 'star-outline'}
                        size={27}
                        color={theme.colors.primary}
                    />
                </Animated.View>
            </View>

            <View style={styles.controlesTrilha}>
                <Pressable
                    disabled={bloqueado}
                    onPress={() => moverPorBotao(-5)}
                    style={styles.botaoAjuste}
                >
                    <Ionicons
                        name="chevron-back-circle-outline"
                        size={29}
                        color={
                            bloqueado
                                ? theme.colors.outline
                                : theme.colors.primary
                        }
                    />
                </Pressable>
                <Text
                    variant="bodySmall"
                    style={{
                        color: theme.colors.onSurfaceVariant
                    }}
                >
                    Arraste ou ajuste a posição
                </Text>
                <Pressable
                    disabled={bloqueado}
                    onPress={() => moverPorBotao(5)}
                    style={styles.botaoAjuste}
                >
                    <Ionicons
                        name="chevron-forward-circle-outline"
                        size={29}
                        color={
                            bloqueado
                                ? theme.colors.outline
                                : theme.colors.primary
                        }
                    />
                </Pressable>
            </View>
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
    const [larguraPrateleira, setLarguraPrateleira] =
        useState(0);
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

        try {
            setCarregando(true);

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
            item => Number(item.id) === Number(itemId)
        );
    }

    function totalDoItem(itemId) {
        return unidades.filter(
            unidade =>
                Number(unidade.itemId) === Number(itemId)
        ).length;
    }

    function disponiveisDoItem(itemId) {
        return unidades.filter(
            unidade =>
                Number(unidade.itemId) === Number(itemId) &&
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
                            Authorization: `Bearer ${token}`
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
                            Authorization: `Bearer ${token}`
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

        salvandoRef.current = true;
        setSalvando(true);
        setErro('');

        const anteriores = colocados.map(
            registro => ({ ...registro })
        );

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
                        Authorization: `Bearer ${token}`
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

    const exibidos = [...colocados]
        .filter(registro =>
            Boolean(encontrarItem(registro.itemId))
        )
        .sort(
            (a, b) =>
                Number(a.posicao) - Number(b.posicao)
        );

    return (
        <>
            <View
                pointerEvents="box-none"
                style={styles.camada}
                onLayout={evento => {
                    const novaLargura =
                        evento.nativeEvent.layout.width;

                    setLarguraPrateleira(anterior =>
                        anterior === novaLargura
                            ? anterior
                            : novaLargura
                    );
                }}
            >
                {exibidos.map(registro => {
                    const item = encontrarItem(
                        registro.itemId
                    );

                    const percentual = obterPosicao(
                        registro
                    );

                    const percurso = Math.max(
                        0,
                        larguraPrateleira -
                        TAMANHO_DECORACAO
                    );

                    const esquerda =
                        percurso * percentual / 100;

                    return (
                        <View
                            key={String(registro.unidadeId)}
                            pointerEvents="none"
                            style={[
                                styles.decoracaoPrateleira,
                                {
                                    left: esquerda
                                }
                            ]}
                        >
                            <Ionicons
                                name={
                                    item.icone ||
                                    'star-outline'
                                }
                                size={32}
                                color={theme.colors.primary}
                                style={styles.iconeDecoracao}
                            />
                        </View>
                    );
                })}

                {editavel && (
                    <Pressable
                        onPress={() => {
                            setAberto(true);
                            carregar();
                        }}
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
                            size={16}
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
                                <View>
                                    <Text variant="titleLarge">
                                        Decorar prateleira
                                    </Text>
                                    <Text
                                        variant="bodySmall"
                                        style={{
                                            color:
                                                theme.colors
                                                    .onSurfaceVariant
                                        }}
                                    >
                                        Organize seus enfeites
                                    </Text>
                                </View>
                            </View>

                            <Pressable
                                disabled={salvando}
                                onPress={() => setAberto(false)}
                                style={styles.fecharModal}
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
                                    color={theme.colors.primary}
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
                                <Ionicons
                                    name="alert-circle-outline"
                                    size={20}
                                    color={
                                        theme.colors.error
                                    }
                                />
                                <Text
                                    variant="bodySmall"
                                    style={{
                                        flex: 1,
                                        color:
                                            theme.colors.error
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
                                <Text
                                    variant="bodySmall"
                                    style={{
                                        color:
                                            theme.colors
                                                .onSurfaceVariant
                                    }}
                                >
                                    Arraste para os lados ou use
                                    as setas para ajustar.
                                </Text>

                                {carregando &&
                                    exibidos.length === 0 && (
                                        <ActivityIndicator
                                            style={styles.carregamento}
                                            color={theme.colors.primary}
                                        />
                                    )}

                                {!carregando &&
                                    exibidos.length === 0 && (
                                        <View
                                            style={[
                                                styles.estadoVazio,
                                                {
                                                    backgroundColor:
                                                        theme.colors
                                                            .surfaceVariant
                                                }
                                            ]}
                                        >
                                            <Ionicons
                                                name="sparkles-outline"
                                                size={32}
                                                color={
                                                    theme.colors.primary
                                                }
                                            />
                                            <Text
                                                variant="bodyMedium"
                                                style={
                                                    styles.textoCentral
                                                }
                                            >
                                                Sua prateleira ainda
                                                não possui enfeites.
                                            </Text>
                                        </View>
                                    )}

                                {exibidos.map(registro => {
                                    const item = encontrarItem(
                                        registro.itemId
                                    );

                                    return (
                                        <View
                                            key={
                                                String(
                                                    registro.unidadeId
                                                )
                                            }
                                            style={styles.editorItem}
                                        >
                                            <TrilhaPosicao
                                                key={
                                                    `${registro.unidadeId}-${obterPosicao(registro)}`
                                                }
                                                registro={registro}
                                                item={item}
                                                bloqueado={salvando}
                                                aoMover={mover}
                                                theme={theme}
                                            />

                                            <Pressable
                                                disabled={salvando}
                                                onPress={() =>
                                                    remover(
                                                        registro.unidadeId
                                                    )
                                                }
                                                style={[
                                                    styles.botaoRemover,
                                                    {
                                                        borderColor:
                                                            theme.colors
                                                                .outlineVariant
                                                    }
                                                ]}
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
                                                            theme.colors
                                                                .error
                                                    }}
                                                >
                                                    Retirar da prateleira
                                                </Text>
                                            </Pressable>
                                        </View>
                                    );
                                })}
                            </View>

                            <View style={styles.secao}>
                                <Text variant="titleMedium">
                                    Minhas decorações
                                </Text>
                                <Text
                                    variant="bodySmall"
                                    style={{
                                        color:
                                            theme.colors
                                                .onSurfaceVariant
                                    }}
                                >
                                    Escolha quais enfeites deseja
                                    colocar nesta prateleira.
                                </Text>

                                {loja
                                    .filter(item =>
                                        totalDoItem(item.id) > 0
                                    )
                                    .map(item => {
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
                                                            theme.colors
                                                                .outlineVariant
                                                    }
                                                ]}
                                            >
                                                <View
                                                    style={[
                                                        styles.iconeInventario,
                                                        {
                                                            backgroundColor:
                                                                theme.colors
                                                                    .surfaceVariant
                                                        }
                                                    ]}
                                                >
                                                    <Ionicons
                                                        name={
                                                            item.icone ||
                                                            'star-outline'
                                                        }
                                                        size={28}
                                                        color={
                                                            theme.colors
                                                                .primary
                                                        }
                                                    />
                                                </View>

                                                <View
                                                    style={
                                                        styles.dadosInventario
                                                    }
                                                >
                                                    <Text
                                                        variant="titleSmall"
                                                        numberOfLines={1}
                                                    >
                                                        {item.nome}
                                                    </Text>
                                                    <Text
                                                        variant="bodySmall"
                                                        style={{
                                                            color:
                                                                theme.colors
                                                                    .onSurfaceVariant
                                                        }}
                                                    >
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
                                                                    ? theme.colors
                                                                        .primary
                                                                    : theme.colors
                                                                        .surfaceDisabled
                                                        }
                                                    ]}
                                                >
                                                    <Ionicons
                                                        name="add"
                                                        size={23}
                                                        color={
                                                            disponiveis > 0
                                                                ? theme.colors
                                                                    .onPrimary
                                                                : theme.colors
                                                                    .onSurfaceDisabled
                                                        }
                                                    />
                                                </Pressable>
                                            </View>
                                        );
                                    })}

                                {!carregando &&
                                    loja.filter(item =>
                                        totalDoItem(item.id) > 0
                                    ).length === 0 && (
                                        <View
                                            style={styles.estadoInventarioVazio}
                                        >
                                            <Ionicons
                                                name="bag-outline"
                                                size={30}
                                                color={
                                                    theme.colors.outline
                                                }
                                            />
                                            <Text
                                                variant="bodyMedium"
                                                style={styles.textoCentral}
                                            >
                                                Você ainda não possui
                                                decorações.
                                            </Text>
                                            <Text
                                                variant="bodySmall"
                                                style={{
                                                    color:
                                                        theme.colors
                                                            .onSurfaceVariant,
                                                    textAlign: 'center'
                                                }}
                                            >
                                                Adquira enfeites na loja
                                                de conquistas.
                                            </Text>
                                        </View>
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
                                onPress={() => setAberto(false)}
                                style={styles.botaoConcluir}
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
    iconeDecoracao: {
        textAlign: 'center'
    },
    botaoDecorar: {
        position: 'absolute',
        right: 5,
        top: 5,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 18,
        borderWidth: 1,
        elevation: 2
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
        paddingTop: 21,
        paddingBottom: 15
    },
    tituloModal: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        flex: 1
    },
    fecharModal: {
        width: 36,
        height: 36,
        alignItems: 'center',
        justifyContent: 'center'
    },
    indicadorSalvando: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 9,
        paddingVertical: 8
    },
    caixaErro: {
        marginHorizontal: 18,
        marginBottom: 9,
        borderRadius: 10,
        padding: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8
    },
    conteudoRolavel: {
        flex: 1
    },
    conteudoInterno: {
        paddingHorizontal: 18,
        paddingBottom: 30
    },
    secao: {
        marginTop: 12,
        marginBottom: 21,
        gap: 12
    },
    carregamento: {
        marginVertical: 25
    },
    estadoVazio: {
        minHeight: 115,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 18,
        gap: 10
    },
    textoCentral: {
        textAlign: 'center'
    },
    editorItem: {
        marginBottom: 7
    },
    trilhaContainer: {
        borderRadius: 16,
        padding: 14,
        gap: 13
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
        gap: 9,
        flex: 1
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
        borderRadius: 5
    },
    enfeiteArrastavel: {
        position: 'absolute',
        width: TAMANHO_DECORACAO,
        height: TAMANHO_DECORACAO,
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
    botaoAjuste: {
        width: 40,
        height: 36,
        alignItems: 'center',
        justifyContent: 'center'
    },
    botaoRemover: {
        alignSelf: 'flex-end',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginTop: 7,
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderWidth: 1,
        borderRadius: 10
    },
    itemInventario: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: 14,
        padding: 11,
        gap: 12
    },
    iconeInventario: {
        width: 48,
        height: 48,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center'
    },
    dadosInventario: {
        flex: 1,
        gap: 3
    },
    botaoAdicionar: {
        width: 38,
        height: 38,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center'
    },
    estadoInventarioVazio: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 25,
        gap: 9
    },
    modalRodape: {
        borderTopWidth: 1,
        paddingHorizontal: 20,
        paddingVertical: 14
    },
    botaoConcluir: {
        borderRadius: 11
    }
});