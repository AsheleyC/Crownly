import React, { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Button, Dialog, Portal, Text, useTheme } from 'react-native-paper';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import BookCover from '../components/BookCover';
import CrownlyInput from '../components/CrownlyInput';

export default function SessaoLeituraScreen({ navigation }) {
    const theme = useTheme();
    const { token } = useAuth();

    const [sessao, setSessao] = useState(null);
    const [tempoHojeSegundos, setTempoHojeSegundos] = useState(0);
    const [segundosSessao, setSegundosSessao] = useState(0);
    const [resultadoSessao, setResultadoSessao] = useState(null);

    const [carregando, setCarregando] = useState(true);
    const [pausando, setPausando] = useState(false);
    const [continuando, setContinuando] = useState(false);
    const [finalizando, setFinalizando] = useState(false);

    const [modalFinalizar, setModalFinalizar] = useState(false);
    const [paginaFinal, setPaginaFinal] = useState('');
    const [erro, setErro] = useState('');

    useFocusEffect(
        useCallback(() => {
            if (!resultadoSessao) {
                carregar();
            }
        }, [token, resultadoSessao])
    );

    useEffect(() => {
        if (!sessao || resultadoSessao) {
            return;
        }

        const base = Math.max(
            Number(sessao.tempo_decorrido_segundos) || 0,
            0
        );

        setSegundosSessao(base);

        if (sessao.pausada_em) return;

        const inicioLocal = Date.now();

        const intervalo = setInterval(() => {
            const adicionais = Math.max(
                Math.floor((Date.now() - inicioLocal) / 1000),
                0
            );

            setSegundosSessao(base + adicionais);
        }, 1000);

        return () => clearInterval(intervalo);
    }, [
        sessao?.id,
        sessao?.pausada_em,
        sessao?.tempo_decorrido_segundos,
        resultadoSessao
    ]);

    async function carregar() {
        if (!token) return;

        try {
            setErro('');
            setCarregando(true);

            const dados = await api('/leitura/resumo', {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            setSessao(dados.sessaoAtiva || null);
            setTempoHojeSegundos(Number(dados.tempoHojeSegundos) || 0);
        } catch (error) {
            setErro(
                error?.message ||
                'Não foi possível carregar sua sessão.'
            );
        } finally {
            setCarregando(false);
        }
    }

    function formatarCronometro(segundos) {
        const total = Math.max(
            Number(segundos) || 0,
            0
        );

        const horas = Math.floor(total / 3600);
        const minutos = Math.floor((total % 3600) / 60);
        const segundosRestantes = total % 60;

        return `${String(horas).padStart(2, '0')}:${String(minutos).padStart(2, '0')}:${String(segundosRestantes).padStart(2, '0')}`;
    }

    function formatarTempoResumo(segundos) {
        const total = Math.max(
            Number(segundos) || 0,
            0
        );

        if (total < 60) {
            return `${total}s`;
        }

        const horas = Math.floor(total / 3600);
        const minutos = Math.floor((total % 3600) / 60);
        const segundosRestantes = total % 60;

        if (horas > 0) {
            return `${horas}h ${minutos}min`;
        }

        if (segundosRestantes > 0) {
            return `${minutos}min ${segundosRestantes}s`;
        }

        return `${minutos} min`;
    }

    function calcularPaginasPorMinuto() {
        const paginas = Number(resultadoSessao?.paginasLidas) || 0;
        const segundos = Number(resultadoSessao?.duracaoSegundos) || 0;

        if (paginas <= 0 || segundos <= 0) {
            return '0';
        }

        const valor = (paginas * 60) / segundos;

        if (valor >= 10) {
            return valor.toFixed(1).replace('.', ',');
        }

        return valor.toFixed(2).replace('.', ',');
    }

    function calcularProgresso() {
        if (!sessao?.total_paginas || Number(sessao.total_paginas) <= 0) {
            return 0;
        }

        return Math.min(
            Math.round(
                (
                    Number(sessao.pagina_atual || sessao.pagina_inicial || 0) /
                    Number(sessao.total_paginas)
                ) * 100
            ),
            100
        );
    }

    async function pausar() {
        if (!sessao || pausando) return;

        try {
            setErro('');
            setPausando(true);

            const dados = await api('/leitura/pausar', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    sessao_id: sessao.id
                })
            });

            setSessao(dados.sessao);
        } catch (error) {
            setErro(
                error?.message ||
                'Não foi possível pausar a sessão.'
            );
        } finally {
            setPausando(false);
        }
    }

    async function continuar() {
        if (!sessao || continuando) return;

        try {
            setErro('');
            setContinuando(true);

            const dados = await api('/leitura/continuar', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    sessao_id: sessao.id
                })
            });

            setSessao(dados.sessao);
        } catch (error) {
            setErro(
                error?.message ||
                'Não foi possível continuar a sessão.'
            );
        } finally {
            setContinuando(false);
        }
    }

    function abrirFinalizacao() {
        if (!sessao) return;

        setPaginaFinal(
            String(
                sessao.pagina_atual ??
                sessao.pagina_inicial ??
                0
            )
        );

        setModalFinalizar(true);
    }

    async function finalizar() {
        if (!sessao || finalizando) return;

        try {
            setErro('');
            setFinalizando(true);

            const dados = await api('/leitura/finalizar', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    sessao_id: sessao.id,
                    pagina_final: paginaFinal
                })
            });

            setModalFinalizar(false);
            setSegundosSessao(Number(dados.duracaoSegundos) || 0);
            setResultadoSessao(dados);
        } catch (error) {
            setErro(
                error?.message ||
                'Não foi possível finalizar a sessão.'
            );
        } finally {
            setFinalizando(false);
        }
    }

    function concluirResumo() {
        navigation.goBack();
    }

    function ResumoCard({ icon, titulo, valor, descricao }) {
        return (
            <View style={[styles.summaryCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outline }]}>
                <View style={[styles.summaryIcon, { backgroundColor: theme.colors.surfaceVariant }]}>
                    <Ionicons name={icon} size={21} color={theme.colors.primary} />
                </View>

                <Text style={[styles.summaryValue, { color: theme.colors.text }]}>
                    {valor}
                </Text>

                <Text style={[styles.summaryTitle, { color: theme.colors.textSecondary }]}>
                    {titulo}
                </Text>

                {!!descricao && (
                    <Text style={[styles.summaryDescription, { color: theme.colors.textSecondary }]}>
                        {descricao}
                    </Text>
                )}
            </View>
        );
    }

    if (carregando && !resultadoSessao) {
        return (
            <SafeAreaView style={[styles.loading, { backgroundColor: theme.colors.background }]}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
            </SafeAreaView>
        );
    }

    if (resultadoSessao) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
                <View style={styles.summaryContainer}>
                    <View style={[styles.summaryCrown, { backgroundColor: theme.colors.surfaceVariant }]}>
                        {resultadoSessao.concluido ? (
                            <MaterialCommunityIcons name="crown" size={40} color={theme.colors.secondary} />
                        ) : (
                            <Ionicons name="checkmark" size={42} color={theme.colors.primary} />
                        )}
                    </View>

                    <Text style={[styles.summaryHeading, { color: theme.colors.text }]}>
                        {resultadoSessao.concluido
                            ? 'Livro concluído'
                            : 'Sessão concluída'}
                    </Text>

                    <Text numberOfLines={2} style={[styles.summaryBook, { color: theme.colors.textSecondary }]}>
                        {sessao?.titulo}
                    </Text>

                    <Text style={[styles.summaryAdvance, { color: theme.colors.text }]}>
                        Página {resultadoSessao.paginaInicial} → {resultadoSessao.paginaFinal}
                    </Text>

                    <View style={styles.summaryGrid}>
                        <ResumoCard
                            icon="book-outline"
                            valor={resultadoSessao.paginasLidas}
                            titulo="Páginas lidas"
                        />

                        <ResumoCard
                            icon="time-outline"
                            valor={formatarTempoResumo(resultadoSessao.duracaoSegundos)}
                            titulo="Tempo de sessão"
                        />

                        <ResumoCard
                            icon="speedometer-outline"
                            valor={calcularPaginasPorMinuto()}
                            titulo="Páginas/min"
                        />

                        <ResumoCard
                            icon="bookmark-outline"
                            valor={resultadoSessao.paginaFinal}
                            titulo="Página atual"
                        />
                    </View>

                    {Number(resultadoSessao.tempoPausadoSegundos) > 0 && (
                        <View style={[styles.pauseInfo, { backgroundColor: theme.colors.surfaceVariant }]}>
                            <Ionicons name="pause-circle-outline" size={20} color={theme.colors.textSecondary} />

                            <Text style={[styles.pauseInfoText, { color: theme.colors.textSecondary }]}>
                                {formatarTempoResumo(resultadoSessao.tempoPausadoSegundos)} em pausa não foram contabilizados no tempo de leitura.
                            </Text>
                        </View>
                    )}

                    <Button
                        mode="contained"
                        onPress={concluirResumo}
                        style={styles.summaryButton}
                        contentStyle={styles.summaryButtonContent}
                    >
                        Concluir
                    </Button>
                </View>
            </SafeAreaView>
        );
    }

    if (!sessao) {
        return (
            <SafeAreaView style={[styles.loading, { backgroundColor: theme.colors.background }]}>
                <View style={[styles.emptyIcon, { backgroundColor: theme.colors.surfaceVariant }]}>
                    <Ionicons name="book-outline" size={34} color={theme.colors.primary} />
                </View>

                <Text variant="titleLarge" style={[styles.emptyTitle, { color: theme.colors.text }]}>
                    Nenhuma sessão ativa
                </Text>

                <Button onPress={() => navigation.goBack()}>
                    Voltar
                </Button>
            </SafeAreaView>
        );
    }

    const pausada = Boolean(sessao.pausada_em);
    const progresso = calcularProgresso();

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
            <View style={styles.header}>
                <Pressable
                    onPress={() => navigation.goBack()}
                    style={({ pressed }) => [
                        styles.closeButton,
                        {
                            backgroundColor: theme.colors.surface,
                            opacity: pressed ? 0.7 : 1
                        }
                    ]}
                >
                    <Ionicons name="chevron-down" size={28} color={theme.colors.text} />
                </Pressable>

                <Text style={[styles.headerTitle, { color: theme.colors.text }]}>
                    Sessão de leitura
                </Text>

                <View style={styles.headerSpace} />
            </View>

            <View style={styles.bookArea}>
                <BookCover
                    uri={sessao.capa_url}
                    isbn={sessao.isbn}
                    titulo={sessao.titulo}
                    style={styles.cover}
                    iconSize={32}
                />

                <View style={styles.bookText}>
                    <Text numberOfLines={2} style={[styles.bookTitle, { color: theme.colors.text }]}>
                        {sessao.titulo}
                    </Text>

                    <Text numberOfLines={1} style={[styles.bookAuthor, { color: theme.colors.textSecondary }]}>
                        {sessao.autor || 'Autor não informado'}
                    </Text>
                </View>
            </View>

            <View style={styles.timerArea}>
                <View style={[styles.statusBadge, { backgroundColor: theme.colors.surfaceVariant }]}>
                    <View
                        style={[
                            styles.statusDot,
                            {
                                backgroundColor: pausada
                                    ? theme.colors.secondary
                                    : theme.colors.primary
                            }
                        ]}
                    />

                    <Text
                        style={[
                            styles.statusText,
                            {
                                color: pausada
                                    ? theme.colors.secondary
                                    : theme.colors.primary
                            }
                        ]}
                    >
                        {pausada ? 'Pausada' : 'Lendo'}
                    </Text>
                </View>

                <Text style={[styles.timer, { color: theme.colors.text }]}>
                    {formatarCronometro(segundosSessao)}
                </Text>

                <Text style={[styles.timerLabel, { color: theme.colors.textSecondary }]}>
                    tempo desta sessão
                </Text>
            </View>

            <View style={[styles.progressCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outline }]}>
                <View style={styles.progressHeader}>
                    <View>
                        <Text style={[styles.progressLabel, { color: theme.colors.textSecondary }]}>
                            PROGRESSO
                        </Text>

                        <Text style={[styles.pageText, { color: theme.colors.text }]}>
                            Página {sessao.pagina_atual ?? sessao.pagina_inicial ?? 0}
                            {sessao.total_paginas ? ` de ${sessao.total_paginas}` : ''}
                        </Text>
                    </View>

                    <Text style={[styles.progressPercent, { color: theme.colors.primary }]}>
                        {progresso}%
                    </Text>
                </View>

                <View style={[styles.progressTrack, { backgroundColor: theme.colors.surfaceVariant }]}>
                    <View
                        style={[
                            styles.progressFill,
                            {
                                width: `${progresso}%`,
                                backgroundColor: theme.colors.primary
                            }
                        ]}
                    />
                </View>

                <View style={styles.startPageRow}>
                    <Ionicons name="bookmark-outline" size={18} color={theme.colors.textSecondary} />

                    <Text style={[styles.startPage, { color: theme.colors.textSecondary }]}>
                        Sessão iniciada na página {sessao.pagina_inicial ?? 0}
                    </Text>
                </View>
            </View>

            <View style={styles.todayArea}>
                <MaterialCommunityIcons name="crown-outline" size={22} color={theme.colors.secondary} />

                <Text style={[styles.todayText, { color: theme.colors.textSecondary }]}>
                    Hoje: {formatarCronometro(tempoHojeSegundos + segundosSessao)}
                </Text>
            </View>

            <View style={styles.bottom}>
                <Text style={[styles.keepRunning, { color: theme.colors.textSecondary }]}>
                    Você pode sair desta tela. Sua sessão continuará ativa.
                </Text>

                <View style={styles.actions}>
                    <Pressable
                        onPress={pausada ? continuar : pausar}
                        disabled={pausando || continuando}
                        style={({ pressed }) => [
                            styles.pauseButton,
                            {
                                backgroundColor: theme.colors.primary,
                                opacity: pausando || continuando
                                    ? 0.55
                                    : pressed
                                        ? 0.8
                                        : 1
                            }
                        ]}
                    >
                        {pausando || continuando ? (
                            <ActivityIndicator size="small" color={theme.colors.onPrimary} />
                        ) : (
                            <Ionicons
                                name={pausada ? 'play' : 'pause'}
                                size={21}
                                color={theme.colors.onPrimary}
                            />
                        )}

                        <Text style={[styles.actionText, { color: theme.colors.onPrimary }]}>
                            {pausada ? 'Continuar' : 'Pausar'}
                        </Text>
                    </Pressable>

                    <Pressable
                        onPress={abrirFinalizacao}
                        style={({ pressed }) => [
                            styles.finishOutline,
                            {
                                borderColor: theme.colors.outline,
                                backgroundColor: theme.colors.surface,
                                opacity: pressed ? 0.75 : 1
                            }
                        ]}
                    >
                        <Ionicons name="stop-outline" size={21} color={theme.colors.text} />

                        <Text style={[styles.actionText, { color: theme.colors.text }]}>
                            Finalizar
                        </Text>
                    </Pressable>
                </View>
            </View>

            <Modal
                transparent
                visible={modalFinalizar}
                animationType="slide"
                onRequestClose={() => !finalizando && setModalFinalizar(false)}
            >
                <View style={styles.modalRoot}>
                    <Pressable
                        style={styles.modalOverlay}
                        onPress={() => !finalizando && setModalFinalizar(false)}
                    />

                    <KeyboardAvoidingView style={styles.modalKeyboard} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
                        <View style={[styles.bottomSheet, { backgroundColor: theme.colors.background }]}>
                            <View style={[styles.handle, { backgroundColor: theme.colors.outline }]} />

                            <Text variant="headlineSmall" style={[styles.modalTitle, { color: theme.colors.text }]}>
                                Finalizar leitura
                            </Text>

                            <Text style={[styles.modalBook, { color: theme.colors.text }]}>
                                {sessao.titulo}
                            </Text>

                            <Text style={[styles.modalDescription, { color: theme.colors.textSecondary }]}>
                                Você começou na página {sessao.pagina_inicial ?? 0}. Em qual página parou?
                            </Text>

                            <CrownlyInput
                                label="Página atual"
                                value={paginaFinal}
                                onChangeText={setPaginaFinal}
                                placeholder={String(sessao.pagina_inicial ?? 0)}
                                icon="bookmark-outline"
                                keyboardType="number-pad"
                            />

                            {!!sessao.total_paginas && (
                                <Text style={[styles.totalPages, { color: theme.colors.textSecondary }]}>
                                    Total: {sessao.total_paginas} páginas
                                </Text>
                            )}

                            <Text style={[styles.sessionTime, { color: theme.colors.textSecondary }]}>
                                Tempo da sessão: {formatarCronometro(segundosSessao)}
                            </Text>

                            <Button
                                mode="contained"
                                onPress={finalizar}
                                loading={finalizando}
                                disabled={finalizando}
                                style={styles.finishButton}
                                contentStyle={styles.finishButtonContent}
                            >
                                Salvar sessão
                            </Button>
                        </View>
                    </KeyboardAvoidingView>
                </View>
            </Modal>

            <Portal>
                <Dialog visible={Boolean(erro)} onDismiss={() => setErro('')} style={{ backgroundColor: theme.colors.surface }}>
                    <Dialog.Title style={{ color: theme.colors.text }}>
                        Aviso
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
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        paddingHorizontal: 22,
        paddingTop: 10,
        paddingBottom: 20
    },

    loading: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 30
    },

    header: {
        height: 54,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between'
    },

    closeButton: {
        width: 48,
        height: 48,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center'
    },

    headerTitle: {
        fontSize: 17,
        fontWeight: '700'
    },

    headerSpace: {
        width: 48
    },

    bookArea: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 24
    },

    cover: {
        width: 76,
        height: 114,
        borderRadius: 9,
        overflow: 'hidden'
    },

    bookText: {
        flex: 1,
        marginLeft: 17
    },

    bookTitle: {
        fontSize: 20,
        fontWeight: '700',
        lineHeight: 25
    },

    bookAuthor: {
        fontSize: 13,
        marginTop: 7
    },

    timerArea: {
        alignItems: 'center',
        marginTop: 38
    },

    statusBadge: {
        minHeight: 30,
        paddingHorizontal: 13,
        borderRadius: 15,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7
    },

    statusDot: {
        width: 7,
        height: 7,
        borderRadius: 4
    },

    statusText: {
        fontSize: 11,
        fontWeight: '700'
    },

    timer: {
        fontSize: 56,
        fontWeight: '700',
        marginTop: 15,
        fontVariant: ['tabular-nums']
    },

    timerLabel: {
        fontSize: 13,
        marginTop: 2
    },

    progressCard: {
        borderWidth: 1,
        borderRadius: 22,
        padding: 17,
        marginTop: 32
    },

    progressHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center'
    },

    progressLabel: {
        fontSize: 10,
        fontWeight: '700'
    },

    pageText: {
        fontSize: 14,
        fontWeight: '600',
        marginTop: 4
    },

    progressPercent: {
        fontSize: 17,
        fontWeight: '800'
    },

    progressTrack: {
        height: 8,
        borderRadius: 8,
        overflow: 'hidden',
        marginTop: 14
    },

    progressFill: {
        height: '100%',
        borderRadius: 8
    },

    startPageRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        marginTop: 13
    },

    startPage: {
        fontSize: 11
    },

    todayArea: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 7,
        marginTop: 19
    },

    todayText: {
        fontSize: 12,
        fontWeight: '600'
    },

    bottom: {
        marginTop: 'auto'
    },

    keepRunning: {
        textAlign: 'center',
        fontSize: 11,
        marginBottom: 13
    },

    actions: {
        flexDirection: 'row',
        gap: 10
    },

    pauseButton: {
        flex: 1,
        height: 58,
        borderRadius: 20,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8
    },

    finishOutline: {
        flex: 1,
        height: 58,
        borderWidth: 1,
        borderRadius: 20,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8
    },

    actionText: {
        fontSize: 14,
        fontWeight: '700'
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
        justifyContent: 'flex-end'
    },

    bottomSheet: {
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        paddingHorizontal: 22,
        paddingTop: 11,
        paddingBottom: 30
    },

    handle: {
        width: 42,
        height: 5,
        borderRadius: 5,
        alignSelf: 'center',
        marginBottom: 20
    },

    modalTitle: {
        fontWeight: '700'
    },

    modalBook: {
        fontSize: 16,
        fontWeight: '700',
        marginTop: 15
    },

    modalDescription: {
        fontSize: 13,
        lineHeight: 19,
        marginTop: 5
    },

    totalPages: {
        fontSize: 12,
        marginTop: 8
    },

    sessionTime: {
        fontSize: 12,
        marginTop: 7
    },

    finishButton: {
        marginTop: 22,
        borderRadius: 18
    },

    finishButtonContent: {
        minHeight: 53
    },

    emptyIcon: {
        width: 70,
        height: 70,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center'
    },

    emptyTitle: {
        marginTop: 18,
        marginBottom: 12,
        fontWeight: '700'
    },

    summaryContainer: {
        flex: 1,
        alignItems: 'center',
        paddingTop: 52
    },

    summaryCrown: {
        width: 82,
        height: 82,
        borderRadius: 28,
        alignItems: 'center',
        justifyContent: 'center'
    },

    summaryHeading: {
        fontSize: 27,
        fontWeight: '800',
        marginTop: 20
    },

    summaryBook: {
        fontSize: 14,
        textAlign: 'center',
        marginTop: 6,
        paddingHorizontal: 20
    },

    summaryAdvance: {
        fontSize: 15,
        fontWeight: '700',
        marginTop: 18
    },

    summaryGrid: {
        width: '100%',
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        gap: 10,
        marginTop: 28
    },

    summaryCard: {
        width: '48%',
        minHeight: 130,
        borderWidth: 1,
        borderRadius: 22,
        padding: 15
    },

    summaryIcon: {
        width: 40,
        height: 40,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center'
    },

    summaryValue: {
        fontSize: 22,
        fontWeight: '800',
        marginTop: 12
    },

    summaryTitle: {
        fontSize: 11,
        fontWeight: '700',
        marginTop: 2
    },

    summaryDescription: {
        fontSize: 10,
        marginTop: 3
    },

    pauseInfo: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 18,
        padding: 13,
        gap: 10,
        marginTop: 16
    },

    pauseInfoText: {
        flex: 1,
        fontSize: 11,
        lineHeight: 16
    },

    summaryButton: {
        width: '100%',
        borderRadius: 19,
        marginTop: 'auto'
    },

    summaryButtonContent: {
        minHeight: 56
    }
});