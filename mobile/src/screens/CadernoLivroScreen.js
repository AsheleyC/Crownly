import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Button, Dialog, Portal, Text, useTheme } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import BookCover from '../components/BookCover';
import CrownlyInput from '../components/CrownlyInput';

const filtros = [
    { id: 'todos', label: 'Todos' },
    { id: 'trecho', label: 'Trechos' },
    { id: 'observacao', label: 'Observações' }
];

const statusLeitura = [
    { id: 'quero_ler', label: 'Quero ler' },
    { id: 'lendo', label: 'Lendo' },
    { id: 'pausado', label: 'Pausado' },
    { id: 'lido', label: 'Lido' },
    { id: 'abandonado', label: 'Abandonado' }
];

export default function CadernoLivroScreen({ route, navigation }) {
    const theme = useTheme();
    const { token } = useAuth();
    const { livroId } = route.params;

    const [livro, setLivro] = useState(null);
    const [anotacoes, setAnotacoes] = useState([]);
    const [filtro, setFiltro] = useState('todos');
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState('');

    const [modalRegistro, setModalRegistro] = useState(false);
    const [registroEditando, setRegistroEditando] = useState(null);
    const [tipo, setTipo] = useState('trecho');
    const [texto, setTexto] = useState('');
    const [pagina, setPagina] = useState('');

    const [salvandoRegistro, setSalvandoRegistro] = useState(false);
    const [salvandoNota, setSalvandoNota] = useState(false);
    const [salvandoStatus, setSalvandoStatus] = useState(false);
    const [excluindo, setExcluindo] = useState(false);
    const [registroExcluir, setRegistroExcluir] = useState(null);

    const sheetTranslateY = useRef(new Animated.Value(0)).current;

    const panResponder = useMemo(
        () =>
            PanResponder.create({
                onMoveShouldSetPanResponder: (_, gesture) => {
                    return !salvandoRegistro && gesture.dy > 6 && Math.abs(gesture.dy) > Math.abs(gesture.dx);
                },

                onPanResponderMove: (_, gesture) => {
                    if (gesture.dy > 0) {
                        sheetTranslateY.setValue(gesture.dy);
                    }
                },

                onPanResponderRelease: (_, gesture) => {
                    if (gesture.dy > 110 || gesture.vy > 1.1) {
                        Animated.timing(sheetTranslateY, {
                            toValue: 650,
                            duration: 190,
                            useNativeDriver: true
                        }).start(() => {
                            fecharModal(true);
                        });

                        return;
                    }

                    Animated.spring(sheetTranslateY, {
                        toValue: 0,
                        useNativeDriver: true,
                        tension: 75,
                        friction: 10
                    }).start();
                },

                onPanResponderTerminate: () => {
                    Animated.spring(sheetTranslateY, {
                        toValue: 0,
                        useNativeDriver: true
                    }).start();
                }
            }),
        [salvandoRegistro, sheetTranslateY]
    );

    useFocusEffect(
        useCallback(() => {
            carregar();
        }, [token, livroId])
    );

    async function carregar() {
        if (!token) return;

        try {
            setErro('');
            setCarregando(true);

            const dados = await api(`/anotacoes/livro/${livroId}`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            setLivro(dados.livro);
            setAnotacoes(dados.anotacoes || []);
        } catch (error) {
            setErro(error?.message || 'Não foi possível carregar o caderno deste livro.');
        } finally {
            setCarregando(false);
        }
    }

    const anotacoesFiltradas = useMemo(() => {
        if (filtro === 'todos') {
            return anotacoes;
        }

        return anotacoes.filter(item => item.tipo === filtro);
    }, [anotacoes, filtro]);

    function abrirNovo(tipoInicial = 'trecho') {
        sheetTranslateY.setValue(0);
        setRegistroEditando(null);
        setTipo(tipoInicial);
        setTexto('');
        setPagina('');
        setModalRegistro(true);
    }

    function abrirEdicao(registro) {
        sheetTranslateY.setValue(0);
        setRegistroEditando(registro);
        setTipo(registro.tipo);
        setTexto(registro.texto);
        setPagina(
            registro.pagina === null || registro.pagina === undefined
                ? ''
                : String(registro.pagina)
        );
        setModalRegistro(true);
    }

    function fecharModal(forcar = false) {
        if (salvandoRegistro && !forcar) {
            return;
        }

        setModalRegistro(false);
        setRegistroEditando(null);
        setTexto('');
        setPagina('');
        setTipo('trecho');
        sheetTranslateY.setValue(0);
    }

    async function salvarRegistro() {
        if (!texto.trim()) {
            setErro('Escreva o conteúdo do registro.');
            return;
        }

        try {
            setSalvandoRegistro(true);
            setErro('');

            const corpo = {
                tipo,
                texto: texto.trim(),
                pagina: pagina.trim() || null
            };

            if (registroEditando) {
                await api(`/anotacoes/${registroEditando.id}`, {
                    method: 'PUT',
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify(corpo)
                });
            } else {
                await api(`/anotacoes/livro/${livroId}`, {
                    method: 'POST',
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify(corpo)
                });
            }

            fecharModal(true);
            await carregar();
        } catch (error) {
            setErro(error?.message || 'Não foi possível salvar o registro.');
        } finally {
            setSalvandoRegistro(false);
        }
    }

    async function excluirRegistro() {
        if (!registroExcluir) return;

        try {
            setExcluindo(true);
            setErro('');

            await api(`/anotacoes/${registroExcluir.id}`, {
                method: 'DELETE',
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            setRegistroExcluir(null);
            await carregar();
        } catch (error) {
            setErro(error?.message || 'Não foi possível excluir o registro.');
        } finally {
            setExcluindo(false);
        }
    }

    async function salvarNota(valor) {
        if (!livro || salvandoNota) {
            return;
        }

        try {
            setSalvandoNota(true);
            setErro('');

            await api(`/anotacoes/livro/${livroId}/nota`, {
                method: 'PUT',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    nota: valor
                })
            });

            setLivro(atual => ({
                ...atual,
                nota: valor
            }));
        } catch (error) {
            setErro(error?.message || 'Não foi possível atualizar sua nota.');
        } finally {
            setSalvandoNota(false);
        }
    }

    async function salvarStatus(valor) {
        if (!livro || salvandoStatus || livro.status === valor) {
            return;
        }

        try {
            setSalvandoStatus(true);
            setErro('');

            await api(`/anotacoes/livro/${livroId}/status`, {
                method: 'PUT',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    status: valor
                })
            });

            await carregar();
        } catch (error) {
            setErro(error?.message || 'Não foi possível atualizar o status do livro.');
        } finally {
            setSalvandoStatus(false);
        }
    }

    function formatarData(valor) {
        if (!valor) return '';

        const data = new Date(valor);

        if (Number.isNaN(data.getTime())) {
            return '';
        }

        return data.toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        });
    }

    function formatarNota(valor) {
        if (valor === null || valor === undefined) {
            return 'Sem avaliação';
        }

        return String(Number(valor)).replace('.', ',');
    }

    function iconeEstrela(posicao) {
        const nota = Number(livro?.nota);

        if (livro?.nota === null || livro?.nota === undefined) {
            return 'star-outline';
        }

        if (nota >= posicao) {
            return 'star';
        }

        if (nota >= posicao - 0.5) {
            return 'star-half';
        }

        return 'star-outline';
    }

    function EstrelaAvaliacao({ posicao }) {
        return (
            <View style={styles.starTouch}>
                <Ionicons
                    name={iconeEstrela(posicao)}
                    size={32}
                    color={theme.colors.secondary}
                />

                <Pressable
                    disabled={salvandoNota}
                    onPress={() => salvarNota(posicao - 0.5)}
                    style={styles.starLeft}
                />

                <Pressable
                    disabled={salvandoNota}
                    onPress={() => salvarNota(posicao)}
                    style={styles.starRight}
                />
            </View>
        );
    }

    function RegistroCard({ registro }) {
        const trecho = registro.tipo === 'trecho';

        return (
            <View
                style={[
                    styles.recordCard,
                    {
                        backgroundColor: theme.colors.surface,
                        borderColor: theme.colors.outline
                    }
                ]}
            >
                <View style={styles.recordHeader}>
                    <View
                        style={[
                            styles.recordType,
                            {
                                backgroundColor: theme.colors.surfaceVariant
                            }
                        ]}
                    >
                        <Ionicons
                            name={trecho ? 'bookmark-outline' : 'document-text-outline'}
                            size={16}
                            color={theme.colors.primary}
                        />

                        <Text style={[styles.recordTypeText, { color: theme.colors.primary }]}>
                            {trecho ? 'Trecho' : 'Observação'}
                        </Text>
                    </View>

                    <View style={styles.recordActions}>
                        <Pressable
                            onPress={() => abrirEdicao(registro)}
                            style={styles.actionButton}
                        >
                            <Ionicons
                                name="pencil-outline"
                                size={18}
                                color={theme.colors.textSecondary}
                            />
                        </Pressable>

                        <Pressable
                            onPress={() => setRegistroExcluir(registro)}
                            style={styles.actionButton}
                        >
                            <Ionicons
                                name="trash-outline"
                                size={18}
                                color={theme.colors.error}
                            />
                        </Pressable>
                    </View>
                </View>

                <Text
                    style={[
                        trecho ? styles.quoteText : styles.noteText,
                        {
                            color: theme.colors.text
                        }
                    ]}
                >
                    {trecho ? `“${registro.texto}”` : registro.texto}
                </Text>

                <View style={styles.recordFooter}>
                    {registro.pagina !== null ? (
                        <View style={styles.page}>
                            <Ionicons
                                name="book-outline"
                                size={13}
                                color={theme.colors.textSecondary}
                            />

                            <Text style={[styles.pageText, { color: theme.colors.textSecondary }]}>
                                Página {registro.pagina}
                            </Text>
                        </View>
                    ) : (
                        <View />
                    )}

                    <Text style={[styles.dateText, { color: theme.colors.textSecondary }]}>
                        {formatarData(registro.criadaEm)}
                    </Text>
                </View>
            </View>
        );
    }

    if (carregando && !livro) {
        return (
            <SafeAreaView
                style={[
                    styles.loadingScreen,
                    {
                        backgroundColor: theme.colors.background
                    }
                ]}
            >
                <ActivityIndicator
                    size="large"
                    color={theme.colors.primary}
                />
            </SafeAreaView>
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
                contentContainerStyle={styles.content}
            >
                <View style={styles.header}>
                    <Pressable
                        onPress={() => navigation.goBack()}
                        style={({ pressed }) => [
                            styles.headerButton,
                            {
                                backgroundColor: theme.colors.surface,
                                opacity: pressed ? 0.7 : 1
                            }
                        ]}
                    >
                        <Ionicons
                            name="chevron-back"
                            size={27}
                            color={theme.colors.text}
                        />
                    </Pressable>

                    <Text
                        variant="headlineSmall"
                        style={[
                            styles.title,
                            {
                                color: theme.colors.text
                            }
                        ]}
                    >
                        Caderno
                    </Text>

                    <Pressable
                        onPress={() => abrirNovo()}
                        style={({ pressed }) => [
                            styles.headerButton,
                            {
                                backgroundColor: theme.colors.primary,
                                opacity: pressed ? 0.75 : 1
                            }
                        ]}
                    >
                        <Ionicons
                            name="add"
                            size={27}
                            color={theme.colors.onPrimary}
                        />
                    </Pressable>
                </View>

                {livro && (
                    <>
                        <View
                            style={[
                                styles.bookCard,
                                {
                                    backgroundColor: theme.colors.surface,
                                    borderColor: theme.colors.outline
                                }
                            ]}
                        >
                            <BookCover
                                uri={livro.capa_url}
                                isbn={livro.isbn}
                                titulo={livro.titulo}
                                style={styles.cover}
                                iconSize={25}
                            />

                            <View style={styles.bookInfo}>
                                <Text
                                    numberOfLines={3}
                                    style={[
                                        styles.bookTitle,
                                        {
                                            color: theme.colors.text
                                        }
                                    ]}
                                >
                                    {livro.titulo}
                                </Text>

                                <Text
                                    style={[
                                        styles.bookAuthor,
                                        {
                                            color: theme.colors.textSecondary
                                        }
                                    ]}
                                >
                                    {livro.autor || 'Autor não informado'}
                                </Text>

                                {!!livro.totalPaginas && (
                                    <Text
                                        style={[
                                            styles.bookProgress,
                                            {
                                                color: theme.colors.textSecondary
                                            }
                                        ]}
                                    >
                                        Página {livro.paginaAtual} de {livro.totalPaginas}
                                    </Text>
                                )}
                            </View>
                        </View>

                        <View
                            style={[
                                styles.statusCard,
                                {
                                    backgroundColor: theme.colors.surface,
                                    borderColor: theme.colors.outline
                                }
                            ]}
                        >
                            <View style={styles.statusHeader}>
                                <View>
                                    <Text
                                        style={[
                                            styles.statusTitle,
                                            {
                                                color: theme.colors.text
                                            }
                                        ]}
                                    >
                                        Status de leitura
                                    </Text>

                                    <Text
                                        style={[
                                            styles.statusDescription,
                                            {
                                                color: theme.colors.textSecondary
                                            }
                                        ]}
                                    >
                                        Altere manualmente quando quiser.
                                    </Text>
                                </View>

                                {salvandoStatus && (
                                    <ActivityIndicator
                                        size="small"
                                        color={theme.colors.primary}
                                    />
                                )}
                            </View>

                            <View style={styles.statusOptions}>
                                {statusLeitura.map(item => {
                                    const ativo = livro.status === item.id;

                                    return (
                                        <Pressable
                                            key={item.id}
                                            disabled={salvandoStatus}
                                            onPress={() => salvarStatus(item.id)}
                                            style={[
                                                styles.statusButton,
                                                {
                                                    backgroundColor: ativo
                                                        ? theme.colors.primary
                                                        : theme.colors.surfaceVariant,
                                                    opacity: salvandoStatus ? 0.65 : 1
                                                }
                                            ]}
                                        >
                                            <Text
                                                style={[
                                                    styles.statusButtonText,
                                                    {
                                                        color: ativo
                                                            ? theme.colors.onPrimary
                                                            : theme.colors.textSecondary
                                                    }
                                                ]}
                                            >
                                                {item.label}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                            </View>
                        </View>

                        <View
                            style={[
                                styles.ratingCard,
                                {
                                    backgroundColor: theme.colors.surface,
                                    borderColor: theme.colors.outline
                                }
                            ]}
                        >
                            <View>
                                <Text
                                    style={[
                                        styles.ratingTitle,
                                        {
                                            color: theme.colors.text
                                        }
                                    ]}
                                >
                                    Sua nota
                                </Text>

                                <Text
                                    style={[
                                        styles.ratingDescription,
                                        {
                                            color: theme.colors.textSecondary
                                        }
                                    ]}
                                >
                                    Toque na metade esquerda ou direita de cada estrela.
                                </Text>
                            </View>

                            <View style={styles.ratingArea}>
                                <View style={styles.stars}>
                                    {Array.from({ length: 5 }, (_, index) => (
                                        <EstrelaAvaliacao
                                            key={index}
                                            posicao={index + 1}
                                        />
                                    ))}
                                </View>

                                <View style={styles.ratingInfo}>
                                    <Text
                                        style={[
                                            styles.ratingValue,
                                            {
                                                color: theme.colors.text
                                            }
                                        ]}
                                    >
                                        {livro.nota === null
                                            ? 'Sem avaliação'
                                            : `${formatarNota(livro.nota)} / 5`}
                                    </Text>

                                    {salvandoNota && (
                                        <ActivityIndicator
                                            size="small"
                                            color={theme.colors.primary}
                                        />
                                    )}
                                </View>

                                {livro.nota !== null && (
                                    <Pressable
                                        disabled={salvandoNota}
                                        onPress={() => salvarNota(null)}
                                        style={styles.removeRating}
                                    >
                                        <Text
                                            style={[
                                                styles.removeRatingText,
                                                {
                                                    color: theme.colors.textSecondary
                                                }
                                            ]}
                                        >
                                            Remover avaliação
                                        </Text>
                                    </Pressable>
                                )}
                            </View>
                        </View>

                        <View style={styles.sectionHeader}>
                            <Text
                                style={[
                                    styles.sectionTitle,
                                    {
                                        color: theme.colors.text
                                    }
                                ]}
                            >
                                Seus registros
                            </Text>

                            <Button
                                mode="contained-tonal"
                                icon="plus"
                                onPress={() => abrirNovo()}
                                style={styles.newButton}
                            >
                                Novo
                            </Button>
                        </View>

                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.filters}
                        >
                            {filtros.map(item => {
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
                                                    : theme.colors.surfaceVariant
                                            }
                                        ]}
                                    >
                                        <Text
                                            style={[
                                                styles.filterText,
                                                {
                                                    color: ativo
                                                        ? theme.colors.onPrimary
                                                        : theme.colors.textSecondary
                                                }
                                            ]}
                                        >
                                            {item.label}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </ScrollView>

                        {anotacoesFiltradas.length ? (
                            <View style={styles.records}>
                                {anotacoesFiltradas.map(registro => (
                                    <RegistroCard
                                        key={registro.id}
                                        registro={registro}
                                    />
                                ))}
                            </View>
                        ) : (
                            <View
                                style={[
                                    styles.empty,
                                    {
                                        backgroundColor: theme.colors.surface,
                                        borderColor: theme.colors.outline
                                    }
                                ]}
                            >
                                <View
                                    style={[
                                        styles.emptyIcon,
                                        {
                                            backgroundColor: theme.colors.surfaceVariant
                                        }
                                    ]}
                                >
                                    <Ionicons
                                        name={
                                            filtro === 'trecho'
                                                ? 'bookmark-outline'
                                                : filtro === 'observacao'
                                                    ? 'document-text-outline'
                                                    : 'journal-outline'
                                        }
                                        size={30}
                                        color={theme.colors.primary}
                                    />
                                </View>

                                <Text
                                    style={[
                                        styles.emptyTitle,
                                        {
                                            color: theme.colors.text
                                        }
                                    ]}
                                >
                                    Nenhum registro ainda
                                </Text>

                                <Text
                                    style={[
                                        styles.emptyText,
                                        {
                                            color: theme.colors.textSecondary
                                        }
                                    ]}
                                >
                                    Salve um trecho que gostou ou escreva uma observação sobre sua leitura.
                                </Text>

                                <Button
                                    mode="contained"
                                    onPress={() =>
                                        abrirNovo(
                                            filtro === 'observacao'
                                                ? 'observacao'
                                                : 'trecho'
                                        )
                                    }
                                    style={styles.emptyButton}
                                >
                                    Criar registro
                                </Button>
                            </View>
                        )}
                    </>
                )}
            </ScrollView>

            <Modal
                transparent
                visible={modalRegistro}
                animationType="fade"
                onRequestClose={() => fecharModal()}
            >
                <View style={styles.modalRoot}>
                    <Pressable
                        style={styles.modalOverlay}
                        onPress={() => fecharModal()}
                    />

                    <KeyboardAvoidingView
                        style={styles.modalKeyboard}
                        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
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
                            <View
                                style={styles.dragArea}
                                {...panResponder.panHandlers}
                            >
                                <View
                                    style={[
                                        styles.handle,
                                        {
                                            backgroundColor: theme.colors.outline
                                        }
                                    ]}
                                />
                            </View>

                            <ScrollView
                                showsVerticalScrollIndicator={false}
                                keyboardShouldPersistTaps="handled"
                                keyboardDismissMode="on-drag"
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
                                    {registroEditando
                                        ? 'Editar registro'
                                        : 'Novo registro'}
                                </Text>

                                <Text
                                    style={[
                                        styles.modalDescription,
                                        {
                                            color: theme.colors.textSecondary
                                        }
                                    ]}
                                >
                                    Registre algo que chamou sua atenção durante a leitura.
                                </Text>

                                <View style={styles.typeSelector}>
                                    <Pressable
                                        onPress={() => setTipo('trecho')}
                                        style={[
                                            styles.typeButton,
                                            {
                                                backgroundColor: tipo === 'trecho'
                                                    ? theme.colors.primary
                                                    : theme.colors.surfaceVariant
                                            }
                                        ]}
                                    >
                                        <Ionicons
                                            name="bookmark-outline"
                                            size={18}
                                            color={
                                                tipo === 'trecho'
                                                    ? theme.colors.onPrimary
                                                    : theme.colors.textSecondary
                                            }
                                        />

                                        <Text
                                            style={[
                                                styles.typeText,
                                                {
                                                    color: tipo === 'trecho'
                                                        ? theme.colors.onPrimary
                                                        : theme.colors.textSecondary
                                                }
                                            ]}
                                        >
                                            Trecho
                                        </Text>
                                    </Pressable>

                                    <Pressable
                                        onPress={() => setTipo('observacao')}
                                        style={[
                                            styles.typeButton,
                                            {
                                                backgroundColor: tipo === 'observacao'
                                                    ? theme.colors.primary
                                                    : theme.colors.surfaceVariant
                                            }
                                        ]}
                                    >
                                        <Ionicons
                                            name="document-text-outline"
                                            size={18}
                                            color={
                                                tipo === 'observacao'
                                                    ? theme.colors.onPrimary
                                                    : theme.colors.textSecondary
                                            }
                                        />

                                        <Text
                                            style={[
                                                styles.typeText,
                                                {
                                                    color: tipo === 'observacao'
                                                        ? theme.colors.onPrimary
                                                        : theme.colors.textSecondary
                                                }
                                            ]}
                                        >
                                            Observação
                                        </Text>
                                    </Pressable>
                                </View>

                                <CrownlyInput
                                    label={tipo === 'trecho' ? 'Trecho' : 'Observação'}
                                    value={texto}
                                    onChangeText={setTexto}
                                    placeholder={
                                        tipo === 'trecho'
                                            ? 'Digite o trecho que deseja guardar...'
                                            : 'Escreva sua observação...'
                                    }
                                    icon={
                                        tipo === 'trecho'
                                            ? 'bookmark-outline'
                                            : 'document-text-outline'
                                    }
                                    multiline
                                    numberOfLines={6}
                                    style={styles.input}
                                />

                                <CrownlyInput
                                    label="Página"
                                    value={pagina}
                                    onChangeText={valor =>
                                        setPagina(valor.replace(/[^0-9]/g, ''))
                                    }
                                    placeholder="Opcional"
                                    icon="book-outline"
                                    keyboardType="number-pad"
                                    style={styles.input}
                                />

                                <Button
                                    mode="contained"
                                    onPress={salvarRegistro}
                                    loading={salvandoRegistro}
                                    disabled={salvandoRegistro}
                                    style={styles.saveButton}
                                    contentStyle={styles.saveButtonContent}
                                >
                                    {registroEditando
                                        ? 'Salvar alterações'
                                        : 'Salvar registro'}
                                </Button>
                            </ScrollView>
                        </Animated.View>
                    </KeyboardAvoidingView>
                </View>
            </Modal>

            <Portal>
                <Dialog
                    visible={Boolean(registroExcluir)}
                    onDismiss={() => {
                        if (!excluindo) {
                            setRegistroExcluir(null);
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
                        Excluir registro?
                    </Dialog.Title>

                    <Dialog.Content>
                        <Text
                            style={{
                                color: theme.colors.textSecondary
                            }}
                        >
                            Esse trecho ou observação será removido do seu caderno.
                        </Text>
                    </Dialog.Content>

                    <Dialog.Actions>
                        <Button
                            disabled={excluindo}
                            onPress={() => setRegistroExcluir(null)}
                        >
                            Cancelar
                        </Button>

                        <Button
                            loading={excluindo}
                            disabled={excluindo}
                            textColor={theme.colors.error}
                            onPress={excluirRegistro}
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
                            style={{
                                color: theme.colors.textSecondary
                            }}
                        >
                            {erro}
                        </Text>
                    </Dialog.Content>

                    <Dialog.Actions>
                        <Button onPress={() => setErro('')}>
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

    loadingScreen: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center'
    },

    content: {
        paddingHorizontal: 20,
        paddingTop: 12,
        paddingBottom: 80
    },

    header: {
        height: 52,
        flexDirection: 'row',
        alignItems: 'center'
    },

    headerButton: {
        width: 48,
        height: 48,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center'
    },

    title: {
        flex: 1,
        textAlign: 'center',
        fontWeight: '700'
    },

    bookCard: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: 24,
        padding: 15,
        marginTop: 23
    },

    cover: {
        width: 76,
        height: 112,
        borderRadius: 8
    },

    bookInfo: {
        flex: 1,
        marginLeft: 15
    },

    bookTitle: {
        fontSize: 18,
        lineHeight: 23,
        fontWeight: '700'
    },

    bookAuthor: {
        fontSize: 12,
        marginTop: 5
    },

    bookProgress: {
        fontSize: 11,
        marginTop: 13
    },

    statusCard: {
        borderWidth: 1,
        borderRadius: 24,
        padding: 18,
        marginTop: 14
    },

    statusHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between'
    },

    statusTitle: {
        fontSize: 17,
        fontWeight: '700'
    },

    statusDescription: {
        fontSize: 11,
        marginTop: 4
    },

    statusOptions: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginTop: 16
    },

    statusButton: {
        minHeight: 36,
        borderRadius: 18,
        paddingHorizontal: 13,
        alignItems: 'center',
        justifyContent: 'center'
    },

    statusButtonText: {
        fontSize: 10,
        fontWeight: '700'
    },

    ratingCard: {
        borderWidth: 1,
        borderRadius: 24,
        padding: 18,
        marginTop: 14
    },

    ratingTitle: {
        fontSize: 17,
        fontWeight: '700'
    },

    ratingDescription: {
        fontSize: 11,
        lineHeight: 16,
        marginTop: 4
    },

    ratingArea: {
        alignItems: 'center',
        marginTop: 17
    },

    stars: {
        flexDirection: 'row',
        gap: 5
    },

    starTouch: {
        width: 36,
        height: 36,
        position: 'relative',
        alignItems: 'center',
        justifyContent: 'center'
    },

    starLeft: {
        position: 'absolute',
        top: 0,
        bottom: 0,
        left: 0,
        width: '50%'
    },

    starRight: {
        position: 'absolute',
        top: 0,
        bottom: 0,
        right: 0,
        width: '50%'
    },

    ratingInfo: {
        minHeight: 28,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginTop: 10
    },

    ratingValue: {
        fontSize: 12,
        fontWeight: '700'
    },

    removeRating: {
        minHeight: 30,
        justifyContent: 'center',
        marginTop: 5
    },

    removeRatingText: {
        fontSize: 10,
        textDecorationLine: 'underline'
    },

    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 29
    },

    sectionTitle: {
        fontSize: 19,
        fontWeight: '700'
    },

    newButton: {
        borderRadius: 15
    },

    filters: {
        gap: 8,
        marginTop: 17,
        paddingRight: 10
    },

    filter: {
        minHeight: 37,
        paddingHorizontal: 15,
        borderRadius: 19,
        alignItems: 'center',
        justifyContent: 'center'
    },

    filterText: {
        fontSize: 11,
        fontWeight: '700'
    },

    records: {
        gap: 11,
        marginTop: 17
    },

    recordCard: {
        borderWidth: 1,
        borderRadius: 22,
        padding: 16
    },

    recordHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between'
    },

    recordType: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        borderRadius: 13,
        paddingHorizontal: 9,
        paddingVertical: 6
    },

    recordTypeText: {
        fontSize: 10,
        fontWeight: '700'
    },

    recordActions: {
        flexDirection: 'row',
        gap: 3
    },

    actionButton: {
        width: 34,
        height: 34,
        alignItems: 'center',
        justifyContent: 'center'
    },

    quoteText: {
        fontSize: 15,
        lineHeight: 23,
        fontStyle: 'italic',
        marginTop: 16
    },

    noteText: {
        fontSize: 14,
        lineHeight: 22,
        marginTop: 16
    },

    recordFooter: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 15
    },

    page: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4
    },

    pageText: {
        fontSize: 10
    },

    dateText: {
        fontSize: 9
    },

    empty: {
        borderWidth: 1,
        borderRadius: 24,
        alignItems: 'center',
        padding: 25,
        marginTop: 18
    },

    emptyIcon: {
        width: 65,
        height: 65,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center'
    },

    emptyTitle: {
        fontSize: 17,
        fontWeight: '700',
        marginTop: 14
    },

    emptyText: {
        textAlign: 'center',
        fontSize: 12,
        lineHeight: 18,
        marginTop: 6
    },

    emptyButton: {
        borderRadius: 17,
        marginTop: 18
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
        justifyContent: 'flex-end'
    },

    bottomSheet: {
        maxHeight: '88%',
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        paddingHorizontal: 22,
        paddingBottom: 30
    },

    dragArea: {
        height: 34,
        alignItems: 'center',
        justifyContent: 'center'
    },

    handle: {
        width: 42,
        height: 5,
        borderRadius: 5
    },

    modalTitle: {
        fontWeight: '700'
    },

    modalDescription: {
        fontSize: 12,
        lineHeight: 18,
        marginTop: 5,
        marginBottom: 18
    },

    typeSelector: {
        flexDirection: 'row',
        gap: 9,
        marginBottom: 15
    },

    typeButton: {
        flex: 1,
        minHeight: 47,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        borderRadius: 17
    },

    typeText: {
        fontSize: 12,
        fontWeight: '700'
    },

    input: {
        marginTop: 12
    },

    saveButton: {
        borderRadius: 18,
        marginTop: 22
    },

    saveButtonContent: {
        minHeight: 52
    }
});