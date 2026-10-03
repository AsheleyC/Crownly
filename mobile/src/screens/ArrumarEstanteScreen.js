import React, { useCallback, useState } from 'react';
import { Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Button, Dialog, Portal, Text, useTheme } from 'react-native-paper';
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

    const [estanteExcluir, setEstanteExcluir] = useState(null);
    const [excluindo, setExcluindo] = useState(false);

    useFocusEffect(
        useCallback(() => {
            carregar();
        }, [token])
    );

    async function carregar() {
        if (!token) return;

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
            setErro(error?.message || 'Não foi possível carregar as prateleiras.');
        } finally {
            setCarregando(false);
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
            setErro(error?.message || 'Não foi possível renomear a prateleira.');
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
            setErro(error?.message || 'Não foi possível criar a prateleira.');
        }
    }

    function confirmarExcluir(estante) {
        setEstanteExcluir(estante);
    }

    async function excluirEstante() {
        if (!estanteExcluir || excluindo) return;

        try {
            setErro('');
            setExcluindo(true);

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
            setErro(error?.message || 'Não foi possível excluir a prateleira.');
        } finally {
            setExcluindo(false);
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
            setErro('');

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
            setErro(error?.message || 'Não foi possível reordenar as prateleiras.');
            await carregar();
        }
    }

    function abrirLivro(livro, estante) {
        setLivroSelecionado(livro);
        setEstanteLivro(estante);
    }

    function fecharLivro() {
        setLivroSelecionado(null);
        setEstanteLivro(null);
    }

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
            setErro(error?.message || 'Não foi possível alterar a visualização do livro.');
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
            setErro(error?.message || 'Não foi possível mover o livro.');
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
            setErro(error?.message || 'Não foi possível tirar o livro da prateleira.');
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
                    style={({ pressed }) => [
                        styles.deitado,
                        {
                            backgroundColor: corLivro(livro),
                            opacity: pressed ? 0.75 : 1
                        }
                    ]}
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
                    style={({ pressed }) => [
                        styles.lombada,
                        {
                            backgroundColor: corLivro(livro),
                            opacity: pressed ? 0.75 : 1
                        }
                    ]}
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
                style={({ pressed }) => ({
                    opacity: pressed ? 0.75 : 1
                })}
            >
                {livro.capa_url ? (
                    <Image
                        source={{
                            uri: livro.capa_url
                        }}
                        style={styles.capa}
                    />
                ) : (
                    <View
                        style={[
                            styles.capa,
                            styles.semCapa,
                            {
                                backgroundColor: corLivro(livro)
                            }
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
                        style={({ pressed }) => [
                            styles.nomeBox,
                            {
                                backgroundColor: theme.colors.surface,
                                opacity: pressed ? 0.7 : 1
                            }
                        ]}
                    >
                        <Text
                            numberOfLines={1}
                            style={[
                                styles.nome,
                                {
                                    color: theme.colors.text
                                }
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
                            disabled={index === 0}
                            onPress={() => moverEstante(index, -1)}
                            style={({ pressed }) => [
                                styles.controle,
                                {
                                    opacity: index === 0
                                        ? 0.3
                                        : pressed
                                            ? 0.55
                                            : 1
                                }
                            ]}
                        >
                            <Ionicons
                                name="chevron-up"
                                size={23}
                                color={theme.colors.text}
                            />
                        </Pressable>

                        <View
                            style={[
                                styles.controleDivisor,
                                {
                                    backgroundColor: theme.colors.outline
                                }
                            ]}
                        />

                        <Pressable
                            disabled={index === estantes.length - 1}
                            onPress={() => moverEstante(index, 1)}
                            style={({ pressed }) => [
                                styles.controle,
                                {
                                    opacity: index === estantes.length - 1
                                        ? 0.3
                                        : pressed
                                            ? 0.55
                                            : 1
                                }
                            ]}
                        >
                            <Ionicons
                                name="chevron-down"
                                size={23}
                                color={theme.colors.text}
                            />
                        </Pressable>

                        <View
                            style={[
                                styles.controleDivisor,
                                {
                                    backgroundColor: theme.colors.outline
                                }
                            ]}
                        />

                        <Pressable
                            onPress={() => confirmarExcluir(estante)}
                            style={({ pressed }) => [
                                styles.controle,
                                {
                                    opacity: pressed ? 0.5 : 1
                                }
                            ]}
                        >
                            <Ionicons
                                name="trash-outline"
                                size={21}
                                color={theme.colors.error}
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
                        style={({ pressed }) => [
                            styles.plus,
                            {
                                backgroundColor: theme.colors.surface,
                                opacity: pressed ? 0.65 : 1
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
                {
                    backgroundColor: theme.colors.background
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
                        onPress={() => navigation.goBack()}
                        style={({ pressed }) => [
                            styles.back,
                            {
                                backgroundColor: theme.colors.surface,
                                opacity: pressed ? 0.7 : 1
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
                                backgroundColor: theme.colors.surface
                            }
                        ]}
                    >
                        <Text
                            variant="headlineSmall"
                            style={[
                                styles.title,
                                {
                                    color: theme.colors.text
                                }
                            ]}
                        >
                            Arrumar estante
                        </Text>
                    </View>

                    <Pressable
                        onPress={() => navigation.goBack()}
                        style={({ pressed }) => [
                            styles.salvar,
                            {
                                backgroundColor: theme.colors.surface,
                                opacity: pressed ? 0.7 : 1
                            }
                        ]}
                    >
                        <Text
                            style={{
                                color: theme.colors.primary,
                                fontWeight: '700'
                            }}
                        >
                            Salvar
                        </Text>
                    </Pressable>
                </View>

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
                            style={({ pressed }) => [
                                styles.adicionarPrateleira,
                                {
                                    backgroundColor: theme.colors.surface,
                                    borderColor: theme.colors.outline,
                                    opacity: pressed ? 0.7 : 1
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
                                    {
                                        color: theme.colors.text
                                    }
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
                animationType="slide"
                onRequestClose={fecharLivro}
            >
                <Pressable
                    style={styles.overlay}
                    onPress={fecharLivro}
                />

                <View
                    style={[
                        styles.bottomSheet,
                        {
                            backgroundColor: theme.colors.background
                        }
                    ]}
                >
                    <View
                        style={[
                            styles.handle,
                            {
                                backgroundColor: theme.colors.outline
                            }
                        ]}
                    />

                    <Text
                        variant="headlineSmall"
                        style={[
                            styles.opcoesTitulo,
                            {
                                color: theme.colors.text
                            }
                        ]}
                    >
                        Opções do livro
                    </Text>

                    <Text
                        numberOfLines={2}
                        style={[
                            styles.livroTitulo,
                            {
                                color: theme.colors.textSecondary
                            }
                        ]}
                    >
                        {livroSelecionado?.titulo}
                    </Text>

                    <Pressable
                        onPress={() => mudarVisualizacao('capa')}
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
                                {
                                    color: theme.colors.text
                                }
                            ]}
                        >
                            Mostrar capa
                        </Text>
                    </Pressable>

                    <Pressable
                        onPress={() => mudarVisualizacao('lombada')}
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
                                {
                                    color: theme.colors.text
                                }
                            ]}
                        >
                            Mostrar lombada
                        </Text>
                    </Pressable>

                    <Pressable
                        onPress={() => mudarVisualizacao('deitado')}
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
                                {
                                    color: theme.colors.text
                                }
                            ]}
                        >
                            Pôr de lado
                        </Text>
                    </Pressable>

                    <Text
                        style={[
                            styles.moverTitulo,
                            {
                                color: theme.colors.textSecondary
                            }
                        ]}
                    >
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
                                <Text
                                    style={[
                                        styles.moverNome,
                                        {
                                            color: theme.colors.text
                                        }
                                    ]}
                                >
                                    {estante.nome}
                                </Text>

                                <Text
                                    style={{
                                        color: theme.colors.textSecondary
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
                    <View
                        style={[
                            styles.modalBox,
                            {
                                backgroundColor: theme.colors.background
                            }
                        ]}
                    >
                        <Text
                            variant="titleLarge"
                            style={[
                                styles.modalTitle,
                                {
                                    color: theme.colors.text
                                }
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
                    <View
                        style={[
                            styles.modalBox,
                            {
                                backgroundColor: theme.colors.background
                            }
                        ]}
                    >
                        <Text
                            variant="titleLarge"
                            style={[
                                styles.modalTitle,
                                {
                                    color: theme.colors.text
                                }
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
                        backgroundColor: theme.colors.surface
                    }}
                >
                    <Dialog.Title
                        style={{
                            color: theme.colors.text
                        }}
                    >
                        Excluir prateleira?
                    </Dialog.Title>

                    <Dialog.Content>
                        <Text
                            variant="bodyMedium"
                            style={{
                                color: theme.colors.textSecondary
                            }}
                        >
                            A prateleira "{estanteExcluir?.nome}" será excluída. Os livros continuarão na sua biblioteca.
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
                            variant="bodyMedium"
                            style={{
                                color: theme.colors.textSecondary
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
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        paddingHorizontal: 22,
        marginBottom: 10
    },

    nomeBox: {
        maxWidth: '55%',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 15,
        paddingVertical: 9,
        borderRadius: 16
    },

    nome: {
        flexShrink: 1,
        fontSize: 16,
        fontWeight: '700'
    },

    controles: {
        flexDirection: 'row',
        alignItems: 'center',
        overflow: 'hidden',
        borderWidth: 1,
        borderRadius: 17
    },

    controle: {
        width: 40,
        height: 42,
        justifyContent: 'center',
        alignItems: 'center'
    },

    controleExcluir: {
        width: 43
    },

    controleDivisor: {
        width: StyleSheet.hairlineWidth,
        height: 22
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
        transform: [
            {
                rotate: '-90deg'
            }
        ]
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

    modalTitle: {
        color: '#000000',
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