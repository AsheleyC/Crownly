import React, { useCallback, useRef, useState } from 'react';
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

const ANCORAS = [
    0.09,
    0.25,
    0.41,
    0.57,
    0.73,
    0.90
];

function posicaoMaisProxima(x, largura) {
    if (!largura || largura <= 0) {
        return 0;
    }

    let melhor = 0;
    let distancia = Infinity;

    ANCORAS.forEach((ancora, indice) => {
        const diferenca = Math.abs(
            x - ancora * largura
        );

        if (diferenca < distancia) {
            distancia = diferenca;
            melhor = indice;
        }
    });

    return melhor;
}

function DecoracaoMovel({
    registro,
    item,
    largura,
    editavel,
    bloqueado,
    aoMover,
    cor
}) {
    const deslocamento = useRef(
        new Animated.ValueXY()
    ).current;

    const dadosRef = useRef({});

    dadosRef.current = {
        registro,
        largura,
        editavel,
        bloqueado,
        aoMover
    };

    const panResponder = useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () =>
                Boolean(
                    dadosRef.current.editavel &&
                    !dadosRef.current.bloqueado
                ),

            onMoveShouldSetPanResponder: () =>
                Boolean(
                    dadosRef.current.editavel &&
                    !dadosRef.current.bloqueado
                ),

            onPanResponderTerminationRequest: () => false,

            onPanResponderMove: (_, gesto) => {
                deslocamento.setValue({
                    x: gesto.dx,
                    y: 0
                });
            },

            onPanResponderRelease: (_, gesto) => {
                const dados = dadosRef.current;

                deslocamento.setValue({
                    x: 0,
                    y: 0
                });

                if (Math.abs(gesto.dx) < 8) {
                    return;
                }

                const origem = Number(
                    dados.registro.posicao
                );

                const centroInicial =
                    ANCORAS[origem] * dados.largura;

                const centroFinal =
                    centroInicial + gesto.dx;

                const destino = posicaoMaisProxima(
                    centroFinal,
                    dados.largura
                );

                if (destino !== origem) {
                    dados.aoMover(
                        dados.registro.unidadeId,
                        destino
                    );
                }
            },

            onPanResponderTerminate: () => {
                deslocamento.setValue({
                    x: 0,
                    y: 0
                });
            }
        })
    ).current;

    const posicao = Number(registro.posicao);

    return (
        <Animated.View
            {...panResponder.panHandlers}
            style={[
                styles.decoracao,
                {
                    left: `${ANCORAS[posicao] * 100}%`,
                    transform:
                        deslocamento.getTranslateTransform()
                }
            ]}
        >
            <Ionicons
                name={item.icone || 'star-outline'}
                size={32}
                color={cor}
                style={styles.iconeDecoracao}
            />
        </Animated.View>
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
    const [largura, setLargura] = useState(0);
    const [aberto, setAberto] = useState(false);
    const [carregando, setCarregando] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState('');

    const carregar = useCallback(async () => {
        if (!token || !estanteId) {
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
                (dadosLoja.itens || []).filter(
                    item => item.tipo === 'decoracao'
                )
            );

            setUnidades(
                Array.isArray(dadosEstante.unidades)
                    ? dadosEstante.unidades
                    : []
            );

            setColocados(
                Array.isArray(dadosEstante.colocados)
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
                Number(unidade.itemId) === Number(itemId)
        ).length;
    }

    function disponiveisDoItem(itemId) {
        return unidades.filter(
            unidade =>
                Number(unidade.itemId) === Number(itemId) &&
                unidade.estanteId === null
        ).length;
    }

    async function adicionar(item) {
        if (salvando) {
            return;
        }

        setSalvando(true);
        setErro('');

        try {
            await api(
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
            );

            await carregar();
        } catch (error) {
            setErro(
                error?.mensagem ||
                error?.message ||
                'Não foi possível adicionar a decoração.'
            );
        } finally {
            setSalvando(false);
        }
    }

    async function remover(unidadeId) {
        if (salvando) {
            return;
        }

        setSalvando(true);
        setErro('');

        try {
            await api(
                `/conquistas/decoracoes/${estanteId}/unidades/${unidadeId}`,
                {
                    method: 'DELETE',
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            await carregar();
        } catch (error) {
            setErro(
                error?.mensagem ||
                error?.message ||
                'Não foi possível retirar a decoração.'
            );
        } finally {
            setSalvando(false);
        }
    }

    async function mover(unidadeId, posicao) {
        if (salvando) {
            return;
        }

        setSalvando(true);
        setErro('');

        try {
            await api(
                `/conquistas/decoracoes/${estanteId}/unidades/${unidadeId}`,
                {
                    method: 'PATCH',
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        posicao
                    })
                }
            );

            await carregar();
        } catch (error) {
            setErro(
                error?.mensagem ||
                error?.message ||
                'Não foi possível mover a decoração.'
            );

            await carregar();
        } finally {
            setSalvando(false);
        }
    }

    const exibidos = colocados
        .filter(registro =>
            Number.isInteger(Number(registro.posicao)) &&
            Number(registro.posicao) >= 0 &&
            Number(registro.posicao) < 6 &&
            Boolean(encontrarItem(registro.itemId))
        )
        .sort((a, b) =>
            Number(a.posicao) - Number(b.posicao)
        );

    return (
        <>
            <View
                pointerEvents="box-none"
                style={styles.camada}
                onLayout={evento => {
                    setLargura(
                        evento.nativeEvent.layout.width
                    );
                }}
            >
                {exibidos.map(registro => (
                    <DecoracaoMovel
                        key={String(registro.unidadeId)}
                        registro={registro}
                        item={encontrarItem(registro.itemId)}
                        largura={largura}
                        editavel={editavel}
                        bloqueado={salvando}
                        aoMover={mover}
                        cor={theme.colors.primary}
                    />
                ))}

                {editavel && (
                    <Pressable
                        onPress={() => setAberto(true)}
                        style={[
                            styles.botaoDecorar,
                            {
                                backgroundColor:
                                    theme.colors.surface,
                                borderColor:
                                    theme.colors.outline
                            }
                        ]}
                    >
                        <Ionicons
                            name="color-palette-outline"
                            size={17}
                            color={theme.colors.primary}
                        />

                        <Text
                            style={[
                                styles.botaoDecorarTexto,
                                {
                                    color: theme.colors.primary
                                }
                            ]}
                        >
                            Decorar
                        </Text>
                    </Pressable>
                )}
            </View>

            <Modal
                visible={aberto}
                transparent
                animationType="fade"
                onRequestClose={() => setAberto(false)}
            >
                <View style={styles.modalRoot}>
                    <Pressable
                        style={styles.modalFundo}
                        onPress={() => setAberto(false)}
                    />

                    <View
                        style={[
                            styles.modalPainel,
                            {
                                backgroundColor:
                                    theme.colors.surface
                            }
                        ]}
                    >
                        <View style={styles.modalHeader}>
                            <View style={styles.modalTituloArea}>
                                <Text
                                    variant="titleLarge"
                                    style={[
                                        styles.modalTitulo,
                                        {
                                            color:
                                                theme.colors.text
                                        }
                                    ]}
                                >
                                    Decorar prateleira
                                </Text>

                                <Text
                                    style={[
                                        styles.modalSubtitulo,
                                        {
                                            color:
                                                theme.colors.textSecondary
                                        }
                                    ]}
                                >
                                    Arraste os enfeites na prateleira para mudar suas posições.
                                </Text>
                            </View>

                            <Pressable
                                onPress={() =>
                                    setAberto(false)
                                }
                                style={styles.botaoFechar}
                            >
                                <Ionicons
                                    name="close"
                                    size={25}
                                    color={theme.colors.text}
                                />
                            </Pressable>
                        </View>

                        <View
                            style={[
                                styles.contadorArea,
                                {
                                    backgroundColor:
                                        theme.colors.surfaceVariant
                                }
                            ]}
                        >
                            <Ionicons
                                name="sparkles-outline"
                                size={18}
                                color={theme.colors.primary}
                            />

                            <Text
                                style={[
                                    styles.contadorTexto,
                                    {
                                        color: theme.colors.text
                                    }
                                ]}
                            >
                                {colocados.length} de 6 enfeites
                            </Text>
                        </View>

                        {carregando && (
                            <ActivityIndicator
                                color={theme.colors.primary}
                            />
                        )}

                        <ScrollView
                            style={styles.lista}
                            showsVerticalScrollIndicator={false}
                            contentContainerStyle={styles.listaConteudo}
                        >
                            {loja.map(item => {
                                const total =
                                    totalDoItem(item.id);

                                const livres =
                                    disponiveisDoItem(item.id);

                                if (total === 0) {
                                    return null;
                                }

                                const podeAdicionar =
                                    livres > 0 &&
                                    colocados.length < 6;

                                return (
                                    <View
                                        key={String(item.id)}
                                        style={[
                                            styles.itemCard,
                                            {
                                                backgroundColor:
                                                    theme.colors.surfaceVariant
                                            }
                                        ]}
                                    >
                                        <View
                                            style={[
                                                styles.itemIcone,
                                                {
                                                    backgroundColor:
                                                        theme.colors.surface
                                                }
                                            ]}
                                        >
                                            <Ionicons
                                                name={
                                                    item.icone ||
                                                    'star-outline'
                                                }
                                                size={28}
                                                color={theme.colors.primary}
                                            />
                                        </View>

                                        <View style={styles.itemTextos}>
                                            <Text
                                                style={[
                                                    styles.itemNome,
                                                    {
                                                        color:
                                                            theme.colors.text
                                                    }
                                                ]}
                                            >
                                                {item.nome}
                                            </Text>

                                            <Text
                                                style={[
                                                    styles.itemQuantidade,
                                                    {
                                                        color:
                                                            theme.colors.textSecondary
                                                    }
                                                ]}
                                            >
                                                {total} comprada(s) • {livres} disponível(is)
                                            </Text>
                                        </View>

                                        <Button
                                            compact
                                            disabled={
                                                !podeAdicionar ||
                                                salvando
                                            }
                                            onPress={() =>
                                                adicionar(item)
                                            }
                                        >
                                            Adicionar
                                        </Button>
                                    </View>
                                );
                            })}

                            {unidades.length === 0 && (
                                <Text
                                    style={[
                                        styles.vazio,
                                        {
                                            color:
                                                theme.colors.textSecondary
                                        }
                                    ]}
                                >
                                    Você ainda não comprou decorações na loja.
                                </Text>
                            )}

                            {exibidos.length > 0 && (
                                <>
                                    <Text
                                        style={[
                                            styles.secaoTitulo,
                                            {
                                                color:
                                                    theme.colors.text
                                            }
                                        ]}
                                    >
                                        Nesta prateleira
                                    </Text>

                                    {exibidos.map(registro => {
                                        const item =
                                            encontrarItem(registro.itemId);

                                        return (
                                            <View
                                                key={String(registro.unidadeId)}
                                                style={[
                                                    styles.itemCard,
                                                    {
                                                        backgroundColor:
                                                            theme.colors.surfaceVariant
                                                    }
                                                ]}
                                            >
                                                <Ionicons
                                                    name={
                                                        item.icone ||
                                                        'star-outline'
                                                    }
                                                    size={26}
                                                    color={theme.colors.primary}
                                                />

                                                <View style={styles.itemTextos}>
                                                    <Text
                                                        style={[
                                                            styles.itemNome,
                                                            {
                                                                color:
                                                                    theme.colors.text
                                                            }
                                                        ]}
                                                    >
                                                        {item.nome}
                                                    </Text>

                                                    <Text
                                                        style={[
                                                            styles.itemQuantidade,
                                                            {
                                                                color:
                                                                    theme.colors.textSecondary
                                                            }
                                                        ]}
                                                    >
                                                        Posição {Number(registro.posicao) + 1}
                                                    </Text>
                                                </View>

                                                <Button
                                                    compact
                                                    disabled={salvando}
                                                    onPress={() =>
                                                        remover(
                                                            registro.unidadeId
                                                        )
                                                    }
                                                >
                                                    Retirar
                                                </Button>
                                            </View>
                                        );
                                    })}
                                </>
                            )}
                        </ScrollView>

                        {!!erro && (
                            <Pressable
                                onPress={carregar}
                                style={styles.erroArea}
                            >
                                <Text
                                    style={[
                                        styles.erroTexto,
                                        {
                                            color: theme.colors.error
                                        }
                                    ]}
                                >
                                    {erro}
                                </Text>
                            </Pressable>
                        )}

                        <Button
                            mode="contained"
                            onPress={() =>
                                setAberto(false)
                            }
                            style={styles.botaoConcluir}
                        >
                            Concluir
                        </Button>
                    </View>
                </View>
            </Modal>
        </>
    );
}

const styles = StyleSheet.create({
    camada: {
        ...StyleSheet.absoluteFillObject,
        zIndex: 5
    },
    decoracao: {
        position: 'absolute',
        bottom: 0,
        width: 39,
        height: 39,
        marginLeft: -19,
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 6,
        elevation: 4
    },
    iconeDecoracao: {
        textShadowColor: 'rgba(0,0,0,0.18)',
        textShadowOffset: {
            width: 0,
            height: 2
        },
        textShadowRadius: 3
    },
    botaoDecorar: {
        position: 'absolute',
        top: 4,
        right: 12,
        zIndex: 10,
        elevation: 5,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        borderWidth: 1,
        borderRadius: 14,
        paddingHorizontal: 10,
        paddingVertical: 7
    },
    botaoDecorarTexto: {
        fontSize: 12,
        fontWeight: '700'
    },
    modalRoot: {
        flex: 1,
        justifyContent: 'center',
        paddingHorizontal: 19
    },
    modalFundo: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.5)'
    },
    modalPainel: {
        maxHeight: '82%',
        borderRadius: 25,
        padding: 18,
        gap: 14
    },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between'
    },
    modalTituloArea: {
        flex: 1
    },
    modalTitulo: {
        fontWeight: '700'
    },
    modalSubtitulo: {
        fontSize: 12,
        marginTop: 4,
        lineHeight: 17
    },
    botaoFechar: {
        width: 35,
        height: 35,
        alignItems: 'center',
        justifyContent: 'center'
    },
    contadorArea: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: 8,
        borderRadius: 14,
        paddingHorizontal: 12,
        paddingVertical: 9
    },
    contadorTexto: {
        fontSize: 12,
        fontWeight: '700'
    },
    lista: {
        flexGrow: 0
    },
    listaConteudo: {
        gap: 9,
        paddingBottom: 10
    },
    itemCard: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 16,
        padding: 10,
        gap: 10
    },
    itemIcone: {
        width: 46,
        height: 46,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center'
    },
    itemTextos: {
        flex: 1,
        gap: 4
    },
    itemNome: {
        fontSize: 12,
        fontWeight: '700'
    },
    itemQuantidade: {
        fontSize: 10
    },
    vazio: {
        textAlign: 'center',
        fontSize: 12,
        padding: 20
    },
    secaoTitulo: {
        fontSize: 14,
        fontWeight: '700',
        marginTop: 12
    },
    erroArea: {
        paddingVertical: 8
    },
    erroTexto: {
        fontSize: 11
    },
    botaoConcluir: {
        marginTop: 4,
        borderRadius: 16
    }
});