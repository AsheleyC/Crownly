
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GestureHandlerRootView, Swipeable } from 'react-native-gesture-handler';
import BottomSheet, { BottomSheetBackdrop, BottomSheetScrollView } from '@gorhom/bottom-sheet';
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

const LARGURA_ACOES = 132;

function RegistroCardDeslizavel({ registro, theme, aberto, onAbrir, onFechar, onEditar, onExcluir, formatarData }) {
    const swipeRef = useRef(null);
    const trecho = registro.tipo === 'trecho';

    useEffect(() => {
        if (!aberto) {
            swipeRef.current?.close();
        }
    }, [aberto]);

    function editar() {
        swipeRef.current?.close();
        onFechar();
        onEditar(registro);
    }

    function excluir() {
        swipeRef.current?.close();
        onFechar();
        onExcluir(registro);
    }

    function renderAcoes() {
        return (
            <View style={[styles.swipeActions, { backgroundColor: theme.colors.surfaceVariant }]}>
                <Pressable onPress={editar} style={styles.swipeAction}>
                    <Ionicons name="pencil-outline" size={21} color={theme.colors.primary} />
                    <Text style={[styles.swipeActionText, { color: theme.colors.primary }]}>Editar</Text>
                </Pressable>

                <View style={[styles.swipeDivider, { backgroundColor: theme.colors.outline }]} />

                <Pressable onPress={excluir} style={styles.swipeAction}>
                    <Ionicons name="trash-outline" size={21} color={theme.colors.error} />
                    <Text style={[styles.swipeActionText, { color: theme.colors.error }]}>Excluir</Text>
                </Pressable>
            </View>
        );
    }

    return (
        <Swipeable
            ref={swipeRef}
            renderRightActions={renderAcoes}
            rightThreshold={45}
            friction={1.5}
            overshootRight={false}
            onSwipeableWillOpen={onAbrir}
            onSwipeableClose={onFechar}
            containerStyle={styles.swipeWrapper}
        >
            <View style={[styles.recordCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outline }]}>
                <View style={styles.recordHeader}>
                    <View style={[styles.recordType, { backgroundColor: theme.colors.surfaceVariant }]}>
                        <Ionicons name={trecho ? 'bookmark-outline' : 'document-text-outline'} size={16} color={theme.colors.primary} />
                        <Text style={[styles.recordTypeText, { color: theme.colors.primary }]}>
                            {trecho ? 'Trecho' : 'Observação'}
                        </Text>
                    </View>

                    <Ionicons name="chevron-back-outline" size={17} color={theme.colors.textSecondary} />
                </View>

                <Text style={[trecho ? styles.quoteText : styles.noteText, { color: theme.colors.text }]}>
                    {trecho ? `“${registro.texto}”` : registro.texto}
                </Text>

                <View style={styles.recordFooter}>
                    {registro.pagina !== null && registro.pagina !== undefined ? (
                        <View style={styles.page}>
                            <Ionicons name="book-outline" size={13} color={theme.colors.textSecondary} />
                            <Text style={[styles.pageText, { color: theme.colors.textSecondary }]}>
                                Página {registro.pagina}
                            </Text>
                        </View>
                    ) : <View />}

                    <Text style={[styles.dateText, { color: theme.colors.textSecondary }]}>
                        {formatarData(registro.criadaEm)}
                    </Text>
                </View>
            </View>
        </Swipeable>
    );
}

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
    const [cardAbertoId, setCardAbertoId] = useState(null);

    const bottomSheetRef = useRef(null);
    const salvandoRegistroRef = useRef(false);
    const snapPoints = useMemo(() => ['65%', '90%'], []);

    useFocusEffect(useCallback(() => {
        carregar();
    }, [token, livroId]));

    async function carregar() {
        if (!token) return;

        try {
            setErro('');
            setCarregando(true);

            const dados = await api(`/anotacoes/livro/${livroId}`, {
                headers: { Authorization: `Bearer ${token}` }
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
        if (filtro === 'todos') return anotacoes;
        return anotacoes.filter(item => item.tipo === filtro);
    }, [anotacoes, filtro]);

    function abrirNovo(tipoInicial = 'trecho') {
        Keyboard.dismiss();
        setCardAbertoId(null);
        setRegistroEditando(null);
        setTipo(tipoInicial);
        setTexto('');
        setPagina('');
        setModalRegistro(true);
    }

    function abrirEdicao(registro) {
        Keyboard.dismiss();
        setCardAbertoId(null);
        setRegistroEditando(registro);
        setTipo(registro.tipo);
        setTexto(registro.texto);
        setPagina(registro.pagina === null || registro.pagina === undefined ? '' : String(registro.pagina));
        setModalRegistro(true);
    }

    function limparModal() {
        Keyboard.dismiss();
        setModalRegistro(false);
        setRegistroEditando(null);
        setTipo('trecho');
        setTexto('');
        setPagina('');
    }

    function fecharModal() {
        if (salvandoRegistroRef.current) return;

        Keyboard.dismiss();
        bottomSheetRef.current?.close();
    }

    function renderBackdrop(props) {
        return (
            <BottomSheetBackdrop
                {...props}
                appearsOnIndex={0}
                disappearsOnIndex={-1}
                pressBehavior="close"
                opacity={0.45}
            />
        );
    }

    async function salvarRegistro() {
        if (!texto.trim()) {
            setErro('Escreva o conteúdo do registro.');
            return;
        }

        if (salvandoRegistroRef.current) return;

        salvandoRegistroRef.current = true;
        setSalvandoRegistro(true);
        setErro('');

        try {
            const corpo = {
                tipo,
                texto: texto.trim(),
                pagina: pagina.trim() || null
            };

            if (registroEditando) {
                await api(`/anotacoes/${registroEditando.id}`, {
                    method: 'PUT',
                    headers: { Authorization: `Bearer ${token}` },
                    body: JSON.stringify(corpo)
                });
            } else {
                await api(`/anotacoes/livro/${livroId}`, {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${token}` },
                    body: JSON.stringify(corpo)
                });
            }

            limparModal();
            await carregar();
        } catch (error) {
            setErro(error?.message || 'Não foi possível salvar o registro.');
        } finally {
            salvandoRegistroRef.current = false;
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
                headers: { Authorization: `Bearer ${token}` }
            });

            setRegistroExcluir(null);
            setCardAbertoId(null);
            await carregar();
        } catch (error) {
            setErro(error?.message || 'Não foi possível excluir o registro.');
        } finally {
            setExcluindo(false);
        }
    }

    async function salvarNota(valor) {
        if (!livro || salvandoNota) return;

        try {
            setSalvandoNota(true);
            setErro('');

            await api(`/anotacoes/livro/${livroId}/nota`, {
                method: 'PUT',
                headers: { Authorization: `Bearer ${token}` },
                body: JSON.stringify({ nota: valor })
            });

            setLivro(atual => ({ ...atual, nota: valor }));
        } catch (error) {
            setErro(error?.message || 'Não foi possível atualizar sua nota.');
        } finally {
            setSalvandoNota(false);
        }
    }

    async function salvarStatus(valor) {
        if (!livro || salvandoStatus || livro.status === valor) return;

        try {
            setSalvandoStatus(true);
            setErro('');

            await api(`/anotacoes/livro/${livroId}/status`, {
                method: 'PUT',
                headers: { Authorization: `Bearer ${token}` },
                body: JSON.stringify({ status: valor })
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
        if (Number.isNaN(data.getTime())) return '';

        return data.toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        });
    }

    function formatarNota(valor) {
        if (valor === null || valor === undefined) return 'Sem avaliação';
        return String(Number(valor)).replace('.', ',');
    }

    function iconeEstrela(posicao) {
        if (livro?.nota === null || livro?.nota === undefined) return 'star-outline';

        const nota = Number(livro.nota);
        if (nota >= posicao) return 'star';
        if (nota >= posicao - 0.5) return 'star-half';
        return 'star-outline';
    }

    function alterarFiltro(valor) {
        setCardAbertoId(null);
        setFiltro(valor);
    }

    function renderFormulario() {
        return (
            <BottomSheetScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                contentContainerStyle={styles.sheetContent}
            >
                <Text variant="titleLarge" style={[styles.modalTitle, { color: theme.colors.text }]}>
                    {registroEditando ? 'Editar registro' : 'Novo registro'}
                </Text>

                <Text style={[styles.modalDescription, { color: theme.colors.textSecondary }]}>
                    Registre algo que chamou sua atenção durante a leitura.
                </Text>

                <View style={styles.typeSelector}>
                    {[
                        { id: 'trecho', label: 'Trecho', icon: 'bookmark-outline' },
                        { id: 'observacao', label: 'Observação', icon: 'document-text-outline' }
                    ].map(item => {
                        const ativo = tipo === item.id;

                        return (
                            <Pressable
                                key={item.id}
                                onPress={() => setTipo(item.id)}
                                style={[styles.typeButton, { backgroundColor: ativo ? theme.colors.primary : theme.colors.surfaceVariant }]}
                            >
                                <Ionicons name={item.icon} size={18} color={ativo ? theme.colors.onPrimary : theme.colors.textSecondary} />

                                <Text style={[styles.typeText, { color: ativo ? theme.colors.onPrimary : theme.colors.textSecondary }]}>
                                    {item.label}
                                </Text>
                            </Pressable>
                        );
                    })}
                </View>

                <CrownlyInput
                    label={tipo === 'trecho' ? 'Trecho' : 'Observação'}
                    value={texto}
                    onChangeText={setTexto}
                    placeholder={tipo === 'trecho' ? 'Digite o trecho que deseja guardar...' : 'Escreva sua observação...'}
                    icon={tipo === 'trecho' ? 'bookmark-outline' : 'document-text-outline'}
                    multiline
                    numberOfLines={6}
                    style={styles.input}
                />

                <CrownlyInput
                    label="Página"
                    value={pagina}
                    onChangeText={valor => setPagina(valor.replace(/[^0-9]/g, ''))}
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
                    {registroEditando ? 'Salvar alterações' : 'Salvar registro'}
                </Button>
            </BottomSheetScrollView>
        );
    }

    return (
        <GestureHandlerRootView style={styles.container}>
            <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
                {carregando && !livro ? (
                    <View style={styles.loadingScreen}>
                        <ActivityIndicator size="large" color={theme.colors.primary} />
                    </View>
                ) : (
                    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
                        <View style={styles.header}>
                            <Pressable onPress={() => navigation.goBack()} style={[styles.headerButton, { backgroundColor: theme.colors.surface }]}>
                                <Ionicons name="chevron-back" size={27} color={theme.colors.text} />
                            </Pressable>

                            <Text variant="headlineSmall" style={[styles.title, { color: theme.colors.text }]}>Caderno</Text>

                            <Pressable onPress={() => abrirNovo()} style={[styles.headerButton, { backgroundColor: theme.colors.primary }]}>
                                <Ionicons name="add" size={27} color={theme.colors.onPrimary} />
                            </Pressable>
                        </View>

                        {livro && (
                            <>
                                <View style={[styles.bookCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outline }]}>
                                    <BookCover uri={livro.capa_url} isbn={livro.isbn} titulo={livro.titulo} style={styles.cover} iconSize={25} />

                                    <View style={styles.bookInfo}>
                                        <Text numberOfLines={3} style={[styles.bookTitle, { color: theme.colors.text }]}>{livro.titulo}</Text>

                                        <Text style={[styles.bookAuthor, { color: theme.colors.textSecondary }]}>
                                            {livro.autor || 'Autor não informado'}
                                        </Text>

                                        {!!livro.totalPaginas && (
                                            <Text style={[styles.bookProgress, { color: theme.colors.textSecondary }]}>
                                                Página {livro.paginaAtual} de {livro.totalPaginas}
                                            </Text>
                                        )}
                                    </View>
                                </View>

                                <View style={[styles.statusCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outline }]}>
                                    <View style={styles.statusHeader}>
                                        <View>
                                            <Text style={[styles.statusTitle, { color: theme.colors.text }]}>Status de leitura</Text>
                                            <Text style={[styles.statusDescription, { color: theme.colors.textSecondary }]}>
                                                Altere manualmente quando quiser.
                                            </Text>
                                        </View>

                                        {salvandoStatus && <ActivityIndicator size="small" color={theme.colors.primary} />}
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
                                                            backgroundColor: ativo ? theme.colors.primary : theme.colors.surfaceVariant,
                                                            opacity: salvandoStatus ? 0.65 : 1
                                                        }
                                                    ]}
                                                >
                                                    <Text style={[styles.statusButtonText, { color: ativo ? theme.colors.onPrimary : theme.colors.textSecondary }]}>
                                                        {item.label}
                                                    </Text>
                                                </Pressable>
                                            );
                                        })}
                                    </View>
                                </View>

                                <View style={[styles.ratingCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outline }]}>
                                    <Text style={[styles.ratingTitle, { color: theme.colors.text }]}>Sua nota</Text>

                                    <Text style={[styles.ratingDescription, { color: theme.colors.textSecondary }]}>
                                        Toque na metade esquerda ou direita de cada estrela.
                                    </Text>

                                    <View style={styles.ratingArea}>
                                        <View style={styles.stars}>
                                            {Array.from({ length: 5 }, (_, index) => {
                                                const posicao = index + 1;

                                                return (
                                                    <View key={posicao} style={styles.starTouch}>
                                                        <Ionicons name={iconeEstrela(posicao)} size={32} color={theme.colors.secondary} />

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
                                            })}
                                        </View>

                                        <View style={styles.ratingInfo}>
                                            <Text style={[styles.ratingValue, { color: theme.colors.text }]}>
                                                {livro.nota === null || livro.nota === undefined ? 'Sem avaliação' : `${formatarNota(livro.nota)} / 5`}
                                            </Text>

                                            {salvandoNota && <ActivityIndicator size="small" color={theme.colors.primary} />}
                                        </View>

                                        {livro.nota !== null && livro.nota !== undefined && (
                                            <Pressable disabled={salvandoNota} onPress={() => salvarNota(null)} style={styles.removeRating}>
                                                <Text style={[styles.removeRatingText, { color: theme.colors.textSecondary }]}>
                                                    Remover avaliação
                                                </Text>
                                            </Pressable>
                                        )}
                                    </View>
                                </View>

                                <View style={styles.sectionHeader}>
                                    <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Seus registros</Text>

                                    <Button mode="contained-tonal" icon="plus" onPress={() => abrirNovo()} style={styles.newButton}>
                                        Novo
                                    </Button>
                                </View>

                                <Text style={[styles.swipeHint, { color: theme.colors.textSecondary }]}>
                                    Deslize um registro para a esquerda para ver as ações.
                                </Text>

                                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
                                    {filtros.map(item => {
                                        const ativo = filtro === item.id;

                                        return (
                                            <Pressable
                                                key={item.id}
                                                onPress={() => alterarFiltro(item.id)}
                                                style={[styles.filter, { backgroundColor: ativo ? theme.colors.primary : theme.colors.surfaceVariant }]}
                                            >
                                                <Text style={[styles.filterText, { color: ativo ? theme.colors.onPrimary : theme.colors.textSecondary }]}>
                                                    {item.label}
                                                </Text>
                                            </Pressable>
                                        );
                                    })}
                                </ScrollView>

                                {anotacoesFiltradas.length ? (
                                    <View style={styles.records}>
                                        {anotacoesFiltradas.map(registro => (
                                            <RegistroCardDeslizavel
                                                key={registro.id}
                                                registro={registro}
                                                theme={theme}
                                                aberto={cardAbertoId === registro.id}
                                                onAbrir={() => setCardAbertoId(registro.id)}
                                                onFechar={() => setCardAbertoId(atual => atual === registro.id ? null : atual)}
                                                onEditar={abrirEdicao}
                                                onExcluir={setRegistroExcluir}
                                                formatarData={formatarData}
                                            />
                                        ))}
                                    </View>
                                ) : (
                                    <View style={[styles.empty, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outline }]}>
                                        <View style={[styles.emptyIcon, { backgroundColor: theme.colors.surfaceVariant }]}>
                                            <Ionicons
                                                name={filtro === 'trecho' ? 'bookmark-outline' : filtro === 'observacao' ? 'document-text-outline' : 'journal-outline'}
                                                size={30}
                                                color={theme.colors.primary}
                                            />
                                        </View>

                                        <Text style={[styles.emptyTitle, { color: theme.colors.text }]}>
                                            Nenhum registro ainda
                                        </Text>

                                        <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>
                                            Salve um trecho que gostou ou escreva uma observação sobre sua leitura.
                                        </Text>

                                        <Button
                                            mode="contained"
                                            onPress={() => abrirNovo(filtro === 'observacao' ? 'observacao' : 'trecho')}
                                            style={styles.emptyButton}
                                        >
                                            Criar registro
                                        </Button>
                                    </View>
                                )}
                            </>
                        )}
                    </ScrollView>
                )}

                {modalRegistro && (
                    <BottomSheet
                        ref={bottomSheetRef}
                        index={0}
                        snapPoints={snapPoints}
                        enableDynamicSizing={false}
                        enablePanDownToClose={!salvandoRegistro}
                        enableHandlePanningGesture={!salvandoRegistro}
                        enableContentPanningGesture={!salvandoRegistro}
                        enableOverDrag={false}
                        keyboardBehavior="interactive"
                        keyboardBlurBehavior="restore"
                        android_keyboardInputMode="adjustResize"
                        backgroundStyle={[styles.bottomSheet, { backgroundColor: theme.colors.background }]}
                        handleIndicatorStyle={[styles.handle, { backgroundColor: theme.colors.outline }]}
                        backdropComponent={renderBackdrop}
                        onClose={limparModal}
                        style={styles.bottomSheetContainer}
                    >
                        {renderFormulario()}
                    </BottomSheet>
                )}

                <Portal>
                    <Dialog
                        visible={Boolean(registroExcluir)}
                        onDismiss={() => {
                            if (!excluindo) setRegistroExcluir(null);
                        }}
                        style={{ backgroundColor: theme.colors.surface }}
                    >
                        <Dialog.Title style={{ color: theme.colors.text }}>
                            Excluir registro?
                        </Dialog.Title>

                        <Dialog.Content>
                            <Text style={{ color: theme.colors.textSecondary }}>
                                Esse trecho ou observação será removido do seu caderno.
                            </Text>
                        </Dialog.Content>

                        <Dialog.Actions>
                            <Button disabled={excluindo} onPress={() => setRegistroExcluir(null)}>
                                Cancelar
                            </Button>

                            <Button loading={excluindo} disabled={excluindo} textColor={theme.colors.error} onPress={excluirRegistro}>
                                Excluir
                            </Button>
                        </Dialog.Actions>
                    </Dialog>

                    <Dialog
                        visible={Boolean(erro)}
                        onDismiss={() => setErro('')}
                        style={{ backgroundColor: theme.colors.surface }}
                    >
                        <Dialog.Title style={{ color: theme.colors.text }}>
                            Não foi possível concluir
                        </Dialog.Title>

                        <Dialog.Content>
                            <Text style={{ color: theme.colors.textSecondary }}>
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
        </GestureHandlerRootView>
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

    swipeHint: {
        fontSize: 9,
        marginTop: 6
    },

    filters: {
        gap: 8,
        marginTop: 13,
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

    swipeWrapper: {
        borderRadius: 22,
        overflow: 'hidden'
    },

    swipeActions: {
        width: LARGURA_ACOES,
        flexDirection: 'row',
        height: '100%'
    },

    swipeAction: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5
    },

    swipeActionText: {
        fontSize: 9,
        fontWeight: '700'
    },

    swipeDivider: {
        width: StyleSheet.hairlineWidth,
        marginVertical: 14
    },

    recordCard: {
        minHeight: 125,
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

    bottomSheetContainer: {
        zIndex: 10,
        elevation: 10
    },

    bottomSheet: {
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30
    },

    handle: {
        width: 42,
        height: 5,
        borderRadius: 5
    },

    sheetContent: {
        paddingHorizontal: 22,
        paddingTop: 8,
        paddingBottom: 45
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