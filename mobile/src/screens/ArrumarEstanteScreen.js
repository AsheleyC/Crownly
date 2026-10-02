import React, { useCallback, useState } from 'react';
import {
    Alert,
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
import { ActivityIndicator, Button, Text, useTheme } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import CrownlyInput from '../components/CrownlyInput';

const coresLivros = [
    '#9276B5',
    '#BB7D8E',
    '#826C4C',
    '#728B80',
    '#667B99',
    '#A3785D',
    '#8D776F'
];

export default function ArrumarEstanteScreen({ navigation }) {
    const theme = useTheme();
    const { token } = useAuth();

    const [estantes, setEstantes] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState('');

    const [estanteRenomeando, setEstanteRenomeando] = useState(null);
    const [novoNome, setNovoNome] = useState('');

    const [livroSelecionado, setLivroSelecionado] = useState(null);
    const [estanteLivro, setEstanteLivro] = useState(null);

    const [modalNovaEstante, setModalNovaEstante] = useState(false);
    const [nomeNovaEstante, setNomeNovaEstante] = useState('');

    useFocusEffect(
        useCallback(() => {
            carregar();
        }, [token])
    );

    async function carregar() {
        try {
            setErro('');
            setCarregando(true);

            const dados = await api('/estantes', {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            setEstantes(dados);
        } catch (error) {
            setErro(error.message);
        } finally {
            setCarregando(false);
        }
    }

    async function renomear() {
        if (!novoNome.trim() || !estanteRenomeando) return;

        try {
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
            setErro(error.message);
        }
    }

    async function criarEstante() {
        if (!nomeNovaEstante.trim()) return;

        try {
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
            setErro(error.message);
        }
    }

    function confirmarExcluir(estante) {
        Alert.alert(
            'Excluir prateleira',
            `Excluir "${estante.nome}"? Os livros continuarão na sua biblioteca.`,
            [
                {
                    text: 'Cancelar',
                    style: 'cancel'
                },
                {
                    text: 'Excluir',
                    style: 'destructive',
                    onPress: () => excluirEstante(estante.id)
                }
            ]
        );
    }

    async function excluirEstante(id) {
        try {
            await api(`/estantes/${id}`, {
                method: 'DELETE',
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            await carregar();
        } catch (error) {
            setErro(error.message);
        }
    }

    async function moverEstante(index, direcao) {
        const novoIndex = index + direcao;

        if (novoIndex < 0 || novoIndex >= estantes.length) return;

        const novas = [...estantes];

        [novas[index], novas[novoIndex]] = [
            novas[novoIndex],
            novas[index]
        ];

        setEstantes(novas);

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
            setErro(error.message);
            await carregar();
        }
    }

    function abrirLivro(livro, estante) {
        setLivroSelecionado(livro);
        setEstanteLivro(estante);
    }

    async function mudarVisualizacao(visualizacao) {
        if (!livroSelecionado || !estanteLivro) return;

        try {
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

            setLivroSelecionado(null);
            setEstanteLivro(null);
            await carregar();
        } catch (error) {
            setErro(error.message);
        }
    }

    async function moverLivro(estanteDestino) {
        if (!livroSelecionado) return;

        try {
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

            setLivroSelecionado(null);
            setEstanteLivro(null);
            await carregar();
        } catch (error) {
            setErro(error.message);
        }
    }

    async function tirarDaPrateleira() {
        if (!livroSelecionado || !estanteLivro) return;

        try {
            await api(
                `/estantes/${estanteLivro.id}/livros/${livroSelecionado.livro_id}`,
                {
                    method: 'DELETE',
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            setLivroSelecionado(null);
            setEstanteLivro(null);
            await carregar();
        } catch (error) {
            setErro(error.message);
        }
    }

    function corLivro(livro) {
        return coresLivros[Number(livro.livro_id || 0) % coresLivros.length];
    }

    function renderLivro(livro, estante) {
        if (livro.visualizacao === 'deitado') {
            return (
                <Pressable
                    key={livro.livro_id}
                    onPress={() => abrirLivro(livro, estante)}
                    style={[styles.deitado, { backgroundColor: corLivro(livro) }]}
                >
                    <Text numberOfLines={1} style={styles.deitadoTexto}>
                        {livro.titulo}
                    </Text>
                </Pressable>
            );
        }

        if (livro.visualizacao === 'lombada') {
            return (
                <Pressable
                    key={livro.livro_id}
                    onPress={() => abrirLivro(livro, estante)}
                    style={[styles.lombada, { backgroundColor: corLivro(livro) }]}
                >
                    <Text numberOfLines={2} style={styles.lombadaTexto}>
                        {livro.titulo}
                    </Text>
                </Pressable>
            );
        }

        return (
            <Pressable
                key={livro.livro_id}
                onPress={() => abrirLivro(livro, estante)}
            >
                {livro.capa_url ? (
                    <Image
                        source={{ uri: livro.capa_url }}
                        style={styles.capa}
                    />
                ) : (
                    <View style={[styles.capa, styles.semCapa, { backgroundColor: corLivro(livro) }]}>
                        <Ionicons name="book-outline" size={24} color="#FFFFFF" />

                        <Text numberOfLines={4} style={styles.semCapaTexto}>
                            {livro.titulo}
                        </Text>
                    </View>
                )}
            </Pressable>
        );
    }

    function renderEstante(estante, index) {
        return (
            <View key={estante.id} style={styles.estante}>
                <View style={styles.estanteHeader}>
                    <Pressable
                        onPress={() => {
                            setEstanteRenomeando(estante);
                            setNovoNome(estante.nome);
                        }}
                        style={[styles.nomeBox, { backgroundColor: theme.colors.surface }]}
                    >
                        <Text style={[styles.nome, { color: theme.colors.text }]}>
                            {estante.nome}
                        </Text>

                        <Ionicons name="pencil" size={17} color={theme.colors.text} />
                    </Pressable>

                    <View style={[styles.controles, { backgroundColor: theme.colors.surface }]}>
                        <Pressable
                            disabled={index === 0}
                            onPress={() => moverEstante(index, -1)}
                            style={styles.controle}
                        >
                            <Ionicons
                                name="chevron-up"
                                size={25}
                                color={index === 0 ? theme.colors.outline : theme.colors.text}
                            />
                        </Pressable>

                        <Pressable
                            disabled={index === estantes.length - 1}
                            onPress={() => moverEstante(index, 1)}
                            style={styles.controle}
                        >
                            <Ionicons
                                name="chevron-down"
                                size={25}
                                color={
                                    index === estantes.length - 1
                                        ? theme.colors.outline
                                        : theme.colors.text
                                }
                            />
                        </Pressable>

                        <Pressable
                            onPress={() => confirmarExcluir(estante)}
                            style={styles.controle}
                        >
                            <Ionicons
                                name="trash-outline"
                                size={23}
                                color={theme.colors.text}
                            />
                        </Pressable>
                    </View>
                </View>

                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.livros}
                >
                    {estante.livros.map(livro => renderLivro(livro, estante))}

                    <Pressable
                        onPress={() =>
                            navigation.navigate('AdicionarLivro', {
                                estanteId: estante.id,
                                estanteNome: estante.nome
                            })
                        }
                        style={[styles.plus, { backgroundColor: theme.colors.surface }]}
                    >
                        <Ionicons name="add" size={26} color={theme.colors.text} />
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
        <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
                <View style={styles.header}>
                    <Pressable
                        onPress={() => navigation.goBack()}
                        style={[styles.back, { backgroundColor: theme.colors.surface }]}
                    >
                        <Ionicons name="chevron-back" size={29} color={theme.colors.text} />
                    </Pressable>

                    <View style={[styles.titleBox, { backgroundColor: theme.colors.surface }]}>
                        <Text variant="headlineSmall" style={[styles.title, { color: theme.colors.text }]}>
                            Arrumar estante
                        </Text>
                    </View>

                    <Pressable
                        onPress={() => navigation.goBack()}
                        style={[styles.salvar, { backgroundColor: theme.colors.surface }]}
                    >
                        <Text style={{ color: theme.colors.primary, fontWeight: '700' }}>
                            Salvar
                        </Text>
                    </Pressable>
                </View>

                {!!erro && (
                    <View style={[styles.erro, { backgroundColor: `${theme.colors.error}12` }]}>
                        <Text style={{ color: theme.colors.error }}>
                            {erro}
                        </Text>
                    </View>
                )}

                {carregando ? (
                    <View style={styles.loading}>
                        <ActivityIndicator size="large" color={theme.colors.primary} />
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
                            <Ionicons name="add" size={22} color={theme.colors.text} />

                            <Text style={[styles.adicionarPrateleiraTexto, { color: theme.colors.text }]}>
                                Adicionar prateleira
                            </Text>
                        </Pressable>
                    </>
                )}
            </ScrollView>

            <Modal
                transparent
                visible={Boolean(livroSelecionado)}
                animationType="slide"
                onRequestClose={() => setLivroSelecionado(null)}
            >
                <Pressable
                    style={styles.overlay}
                    onPress={() => setLivroSelecionado(null)}
                />

                <View style={[styles.bottomSheet, { backgroundColor: theme.colors.background }]}>
                    <View style={[styles.handle, { backgroundColor: theme.colors.outline }]} />

                    <Text variant="headlineSmall" style={[styles.opcoesTitulo, { color: theme.colors.text }]}>
                        Opções do livro
                    </Text>

                    <Text numberOfLines={2} style={[styles.livroTitulo, { color: theme.colors.textSecondary }]}>
                        {livroSelecionado?.titulo}
                    </Text>

                    <Pressable
                        onPress={() => mudarVisualizacao('capa')}
                        style={styles.opcao}
                    >
                        <Ionicons name="image-outline" size={22} color={theme.colors.text} />
                        <Text style={[styles.opcaoTexto, { color: theme.colors.text }]}>
                            Mostrar capa
                        </Text>
                    </Pressable>

                    <Pressable
                        onPress={() => mudarVisualizacao('lombada')}
                        style={styles.opcao}
                    >
                        <Ionicons name="book-outline" size={22} color={theme.colors.text} />
                        <Text style={[styles.opcaoTexto, { color: theme.colors.text }]}>
                            Mostrar lombada
                        </Text>
                    </Pressable>

                    <Pressable
                        onPress={() => mudarVisualizacao('deitado')}
                        style={styles.opcao}
                    >
                        <Ionicons name="remove-outline" size={25} color={theme.colors.text} />
                        <Text style={[styles.opcaoTexto, { color: theme.colors.text }]}>
                            Pôr de lado
                        </Text>
                    </Pressable>

                    <Text style={[styles.moverTitulo, { color: theme.colors.textSecondary }]}>
                        Mover para
                    </Text>

                    {estantes
                        .filter(estante => estante.id !== estanteLivro?.id)
                        .map(estante => (
                            <Pressable
                                key={estante.id}
                                onPress={() => moverLivro(estante)}
                                style={styles.moverLinha}
                            >
                                <Text style={[styles.moverNome, { color: theme.colors.text }]}>
                                    {estante.nome}
                                </Text>

                                <Text style={{ color: theme.colors.textSecondary }}>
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
                </View>
            </Modal>

            <Modal
                transparent
                visible={Boolean(estanteRenomeando)}
                animationType="fade"
                onRequestClose={() => setEstanteRenomeando(null)}
            >
                <Pressable
                    style={styles.overlay}
                    onPress={() => setEstanteRenomeando(null)}
                />

                <KeyboardAvoidingView
                    style={styles.modalCentro}
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    pointerEvents="box-none"
                >
                    <View style={[styles.modalBox, { backgroundColor: theme.colors.background }]}>
                        <Text variant="titleLarge" style={{ color: theme.colors.text, fontWeight: '700' }}>
                            Renomear prateleira
                        </Text>

                        <CrownlyInput
                            label="Nome"
                            value={novoNome}
                            onChangeText={setNovoNome}
                            icon="pencil-outline"
                        />

                        <Button mode="contained" onPress={renomear} style={styles.modalButton}>
                            Salvar
                        </Button>
                    </View>
                </KeyboardAvoidingView>
            </Modal>

            <Modal
                transparent
                visible={modalNovaEstante}
                animationType="fade"
                onRequestClose={() => setModalNovaEstante(false)}
            >
                <Pressable
                    style={styles.overlay}
                    onPress={() => setModalNovaEstante(false)}
                />

                <KeyboardAvoidingView
                    style={styles.modalCentro}
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    pointerEvents="box-none"
                >
                    <View style={[styles.modalBox, { backgroundColor: theme.colors.background }]}>
                        <Text variant="titleLarge" style={{ color: theme.colors.text, fontWeight: '700' }}>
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
            </Modal>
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
        height: 52,
        paddingHorizontal: 14,
        borderRadius: 20,
        justifyContent: 'center'
    },

    estante: {
        marginTop: 34
    },

    estanteHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingHorizontal: 22,
        marginBottom: 10
    },

    nomeBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 15,
        paddingVertical: 9,
        borderRadius: 16
    },

    nome: {
        fontSize: 16,
        fontWeight: '700'
    },

    controles: {
        flexDirection: 'row',
        borderRadius: 17
    },

    controle: {
        width: 42,
        height: 42,
        justifyContent: 'center',
        alignItems: 'center'
    },

    livros: {
        height: 155,
        alignItems: 'flex-end',
        paddingHorizontal: 22,
        gap: 3
    },

    capa: {
        width: 93,
        height: 140,
        borderRadius: 2
    },

    semCapa: {
        justifyContent: 'center',
        alignItems: 'center',
        padding: 8
    },

    semCapaTexto: {
        color: '#FFFFFF',
        fontSize: 10,
        textAlign: 'center',
        marginTop: 8,
        fontWeight: '700'
    },

    lombada: {
        width: 34,
        height: 140,
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden'
    },

    lombadaTexto: {
        width: 118,
        color: '#FFFFFF',
        fontSize: 10,
        textAlign: 'center',
        fontWeight: '700',
        transform: [{ rotate: '-90deg' }]
    },

    deitado: {
        width: 105,
        height: 30,
        justifyContent: 'center',
        paddingHorizontal: 8
    },

    deitadoTexto: {
        color: '#FFFFFF',
        fontSize: 9,
        fontWeight: '700'
    },

    plus: {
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

    adicionarPrateleira: {
        marginHorizontal: 22,
        marginTop: 48,
        height: 62,
        borderWidth: 1.5,
        borderStyle: 'dashed',
        borderRadius: 25,
        justifyContent: 'center',
        alignItems: 'center',
        flexDirection: 'row',
        gap: 10
    },

    adicionarPrateleiraTexto: {
        fontSize: 16,
        fontWeight: '700'
    },

    overlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.45)'
    },

    bottomSheet: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        maxHeight: '78%',
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        paddingHorizontal: 24,
        paddingTop: 11,
        paddingBottom: 30
    },

    handle: {
        width: 42,
        height: 5,
        borderRadius: 5,
        alignSelf: 'center',
        marginBottom: 18
    },

    opcoesTitulo: {
        fontWeight: '700'
    },

    livroTitulo: {
        marginTop: 5,
        marginBottom: 10
    },

    opcao: {
        minHeight: 55,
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

    modalCentro: {
        flex: 1,
        justifyContent: 'center',
        paddingHorizontal: 24
    },

    modalBox: {
        borderRadius: 28,
        padding: 22
    },

    modalButton: {
        marginTop: 22,
        borderRadius: 18
    },

    erro: {
        marginHorizontal: 22,
        marginTop: 20,
        padding: 14,
        borderRadius: 16
    },

    loading: {
        paddingVertical: 100
    }
});