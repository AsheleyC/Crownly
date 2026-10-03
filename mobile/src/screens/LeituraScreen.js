import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Button, Dialog, Portal, Text, useTheme } from 'react-native-paper';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import BookCover from '../components/BookCover';
import CrownlyInput from '../components/CrownlyInput';

const nomesDias = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

export default function LeituraScreen({ navigation, route }) {
    const theme = useTheme();
    const { token } = useAuth();

    const [livros, setLivros] = useState([]);
    const [livroSelecionado, setLivroSelecionado] = useState(null);
    const [metaMinutos, setMetaMinutos] = useState(40);
    const [tempoHojeSegundos, setTempoHojeSegundos] = useState(0);
    const [diasAtivosSemana, setDiasAtivosSemana] = useState([]);
    const [sessaoAtiva, setSessaoAtiva] = useState(null);
    const [segundosSessao, setSegundosSessao] = useState(0);

    const [carregando, setCarregando] = useState(true);
    const [iniciando, setIniciando] = useState(false);
    const [finalizando, setFinalizando] = useState(false);

    const [erro, setErro] = useState('');
    const [modalFinalizar, setModalFinalizar] = useState(false);
    const [paginaFinal, setPaginaFinal] = useState('');

    useFocusEffect(
        useCallback(() => {
            carregar();
        }, [token, route?.params?.livroId])
    );

    useEffect(() => {
        if (!sessaoAtiva?.iniciado_em) {
            setSegundosSessao(0);
            return;
        }

        function atualizarCronometro() {
            const inicio = new Date(sessaoAtiva.iniciado_em).getTime();
            const agora = Date.now();

            setSegundosSessao(
                Math.max(
                    Math.floor((agora - inicio) / 1000),
                    0
                )
            );
        }

        atualizarCronometro();

        const intervalo = setInterval(
            atualizarCronometro,
            1000
        );

        return () => clearInterval(intervalo);
    }, [sessaoAtiva]);

    const semana = useMemo(() => {
        const hoje = new Date();
        const diaSemana = hoje.getDay();
        const distanciaSegunda = diaSemana === 0 ? -6 : 1 - diaSemana;

        const segunda = new Date(hoje);

        segunda.setDate(
            hoje.getDate() + distanciaSegunda
        );

        segunda.setHours(
            0,
            0,
            0,
            0
        );

        return Array.from({ length: 7 }, (_, index) => {
            const data = new Date(segunda);

            data.setDate(
                segunda.getDate() + index
            );

            return {
                nome: nomesDias[index],
                data
            };
        });
    }, []);

    async function carregar() {
        if (!token) {
            return;
        }

        try {
            setErro('');
            setCarregando(true);

            const dados = await api('/leitura/resumo', {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const livrosRecebidos = dados.livrosLendo || [];

            setLivros(livrosRecebidos);
            setMetaMinutos(Number(dados.metaMinutos) || 40);
            setTempoHojeSegundos(Number(dados.tempoHojeSegundos) || 0);
            setDiasAtivosSemana(dados.diasAtivosSemana || []);
            setSessaoAtiva(dados.sessaoAtiva || null);

            if (dados.sessaoAtiva) {
                const livroSessao = livrosRecebidos.find(
                    livro => livro.livro_id === dados.sessaoAtiva.livro_id
                );

                setLivroSelecionado(
                    livroSessao || {
                        livro_id: dados.sessaoAtiva.livro_id,
                        titulo: dados.sessaoAtiva.titulo,
                        autor: dados.sessaoAtiva.autor,
                        capa_url: dados.sessaoAtiva.capa_url,
                        total_paginas: dados.sessaoAtiva.total_paginas,
                        isbn: dados.sessaoAtiva.isbn,
                        pagina_atual: dados.sessaoAtiva.pagina_inicial
                    }
                );

                return;
            }

            if (route?.params?.livroId) {
                const recebido = livrosRecebidos.find(
                    livro => livro.livro_id === Number(route.params.livroId)
                );

                setLivroSelecionado(
                    recebido ||
                    livrosRecebidos[0] ||
                    null
                );

                return;
            }

            setLivroSelecionado(atual => {
                if (atual) {
                    return livrosRecebidos.find(
                        livro => livro.livro_id === atual.livro_id
                    ) || livrosRecebidos[0] || null;
                }

                return livrosRecebidos[0] || null;
            });
        } catch (error) {
            setErro(
                error?.message ||
                'Não foi possível carregar a área de leitura.'
            );
        } finally {
            setCarregando(false);
        }
    }

    function chaveData(data) {
        const ano = data.getFullYear();
        const mes = String(data.getMonth() + 1).padStart(2, '0');
        const dia = String(data.getDate()).padStart(2, '0');

        return `${ano}-${mes}-${dia}`;
    }

    function ehHoje(data) {
        return chaveData(data) === chaveData(new Date());
    }

    function leuNesseDia(data) {
        return diasAtivosSemana.includes(
            chaveData(data)
        );
    }

    function calcularProgressoLivro(livro) {
        if (
            !livro?.total_paginas ||
            Number(livro.total_paginas) <= 0
        ) {
            return 0;
        }

        return Math.min(
            Math.round(
                (
                    Number(livro.pagina_atual || 0) /
                    Number(livro.total_paginas)
                ) * 100
            ),
            100
        );
    }

    function formatarCronometro(segundos) {
        const total = Math.max(
            Number(segundos) || 0,
            0
        );

        const horas = Math.floor(total / 3600);
        const minutos = Math.floor((total % 3600) / 60);
        const segundosRestantes = total % 60;

        if (horas > 0) {
            return `${String(horas).padStart(2, '0')}:${String(minutos).padStart(2, '0')}:${String(segundosRestantes).padStart(2, '0')}`;
        }

        return `${String(minutos).padStart(2, '0')}:${String(segundosRestantes).padStart(2, '0')}`;
    }

    function formatarTempoHoje(segundos) {
        const total = Number(segundos) || 0;
        const horas = Math.floor(total / 3600);
        const minutos = Math.floor((total % 3600) / 60);

        if (horas > 0) {
            return `${horas}h ${String(minutos).padStart(2, '0')}min`;
        }

        return `${minutos} min`;
    }

    async function iniciarSessao() {
        if (!livroSelecionado) {
            setErro(
                'Escolha um livro para começar.'
            );

            return;
        }

        try {
            setErro('');
            setIniciando(true);

            const dados = await api('/leitura/iniciar', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    livro_id: livroSelecionado.livro_id
                })
            });

            setSessaoAtiva(dados.sessao);
            setSegundosSessao(0);
        } catch (error) {
            setErro(
                error?.message ||
                'Não foi possível iniciar a leitura.'
            );
        } finally {
            setIniciando(false);
        }
    }

    function abrirFinalizacao() {
        if (!sessaoAtiva) {
            return;
        }

        setPaginaFinal(
            String(
                livroSelecionado?.pagina_atual ||
                sessaoAtiva.pagina_inicial ||
                0
            )
        );

        setModalFinalizar(true);
    }

    async function finalizarSessao() {
        if (!sessaoAtiva) {
            return;
        }

        try {
            setErro('');
            setFinalizando(true);

            await api('/leitura/finalizar', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    sessao_id: sessaoAtiva.id,
                    pagina_final: paginaFinal
                })
            });

            setModalFinalizar(false);
            setSessaoAtiva(null);
            setSegundosSessao(0);

            await carregar();
        } catch (error) {
            setErro(
                error?.message ||
                'Não foi possível finalizar a leitura.'
            );
        } finally {
            setFinalizando(false);
        }
    }

    const tempoTotalHoje =
        tempoHojeSegundos +
        segundosSessao;

    const metaSegundos = Math.max(
        metaMinutos * 60,
        1
    );

    const progressoMeta = Math.min(
        (tempoTotalHoje / metaSegundos) * 100,
        100
    );

    const progressoLivro = calcularProgressoLivro(
        livroSelecionado
    );

    function renderLivro(livro) {
        const selecionado =
            livroSelecionado?.livro_id ===
            livro.livro_id;

        const bloqueado =
            Boolean(sessaoAtiva) &&
            !selecionado;

        return (
            <Pressable
                key={livro.livro_id}
                disabled={bloqueado}
                onPress={() => setLivroSelecionado(livro)}
                style={({ pressed }) => [
                    styles.bookItem,
                    {
                        opacity: bloqueado
                            ? 0.32
                            : pressed
                                ? 0.72
                                : 1,
                        transform: [
                            {
                                scale: selecionado
                                    ? 1.05
                                    : 0.92
                            }
                        ]
                    }
                ]}
            >
                {selecionado && (
                    <Text
                        style={[
                            styles.selectedPercent,
                            {
                                color: theme.colors.primary
                            }
                        ]}
                    >
                        {calcularProgressoLivro(livro)}%
                    </Text>
                )}

                <View
                    style={[
                        styles.coverContainer,
                        selecionado && {
                            borderColor: theme.colors.primary
                        }
                    ]}
                >
                    <BookCover
                        uri={livro.capa_url}
                        isbn={livro.isbn}
                        titulo={livro.titulo}
                        style={styles.bookCover}
                        iconSize={30}
                    />
                </View>
            </Pressable>
        );
    }

    if (carregando) {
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
                        onPress={() => navigation.navigate('Insights')}
                        style={({ pressed }) => [
                            styles.headerButton,
                            {
                                backgroundColor: theme.colors.surface,
                                opacity: pressed ? 0.7 : 1
                            }
                        ]}
                    >
                        <Ionicons
                            name="stats-chart-outline"
                            size={24}
                            color={theme.colors.text}
                        />
                    </Pressable>

                    <View style={styles.logoCenter}>
                        <MaterialCommunityIcons
                            name="crown-outline"
                            size={32}
                            color={theme.colors.secondary}
                        />

                        <Text
                            style={[
                                styles.logoText,
                                {
                                    color: theme.colors.text
                                }
                            ]}
                        >
                            Crownly
                        </Text>
                    </View>

                    <Pressable
                        onPress={() => navigation.navigate('CalendarioLeitura')}
                        style={({ pressed }) => [
                            styles.headerButton,
                            {
                                backgroundColor: theme.colors.surface,
                                opacity: pressed ? 0.7 : 1
                            }
                        ]}
                    >
                        <Ionicons
                            name="calendar-outline"
                            size={24}
                            color={theme.colors.text}
                        />
                    </Pressable>
                </View>

                <Pressable
                    onPress={() => navigation.navigate('CalendarioLeitura')}
                    style={styles.weekArea}
                >
                    <View style={styles.week}>
                        {semana.map(item => {
                            const ativo = leuNesseDia(item.data);
                            const hoje = ehHoje(item.data);

                            return (
                                <View
                                    key={chaveData(item.data)}
                                    style={styles.day}
                                >
                                    <Text
                                        style={[
                                            styles.dayName,
                                            {
                                                color: theme.colors.textSecondary
                                            }
                                        ]}
                                    >
                                        {item.nome}
                                    </Text>

                                    <View
                                        style={[
                                            styles.dayCircle,
                                            {
                                                backgroundColor: ativo
                                                    ? theme.colors.primary
                                                    : theme.colors.surface,
                                                borderColor: hoje
                                                    ? theme.colors.secondary
                                                    : ativo
                                                        ? theme.colors.primary
                                                        : theme.colors.outline,
                                                borderWidth: hoje
                                                    ? 2.5
                                                    : 1
                                            }
                                        ]}
                                    >
                                        <Text
                                            style={[
                                                styles.dayNumber,
                                                {
                                                    color: ativo
                                                        ? theme.colors.onPrimary
                                                        : theme.colors.text
                                                }
                                            ]}
                                        >
                                            {item.data.getDate()}
                                        </Text>
                                    </View>

                                    <View
                                        style={[
                                            styles.dayDot,
                                            {
                                                backgroundColor: ativo
                                                    ? theme.colors.secondary
                                                    : 'transparent'
                                            }
                                        ]}
                                    />
                                </View>
                            );
                        })}
                    </View>
                </Pressable>

                <View style={styles.todayArea}>
                    <View
                        style={[
                            styles.arcOuter,
                            {
                                borderColor: theme.colors.surfaceVariant
                            }
                        ]}
                    >
                        <View style={styles.todayInside}>
                            <Text
                                style={[
                                    styles.todayTitle,
                                    {
                                        color: theme.colors.text
                                    }
                                ]}
                            >
                                Leitura de hoje
                            </Text>

                            <Text
                                style={[
                                    styles.todayTime,
                                    {
                                        color: theme.colors.text
                                    }
                                ]}
                            >
                                {sessaoAtiva
                                    ? formatarCronometro(segundosSessao)
                                    : formatarTempoHoje(tempoHojeSegundos)}
                            </Text>

                            <Text
                                style={[
                                    styles.goalText,
                                    {
                                        color: theme.colors.textSecondary
                                    }
                                ]}
                            >
                                da sua meta de {metaMinutos} minutos
                            </Text>

                            <View
                                style={[
                                    styles.progressTrack,
                                    {
                                        backgroundColor: theme.colors.surfaceVariant
                                    }
                                ]}
                            >
                                <View
                                    style={[
                                        styles.progressFill,
                                        {
                                            width: `${progressoMeta}%`,
                                            backgroundColor: theme.colors.secondary
                                        }
                                    ]}
                                />
                            </View>

                            <Text
                                style={[
                                    styles.goalPercent,
                                    {
                                        color: theme.colors.primary
                                    }
                                ]}
                            >
                                {Math.round(progressoMeta)}%
                            </Text>
                        </View>
                    </View>
                </View>

                <View style={styles.continueHeader}>
                    <Text
                        variant="headlineSmall"
                        style={[
                            styles.continueTitle,
                            {
                                color: theme.colors.text
                            }
                        ]}
                    >
                        Continue lendo
                    </Text>

                    {sessaoAtiva && (
                        <View
                            style={[
                                styles.sessionBadge,
                                {
                                    backgroundColor: theme.colors.surfaceVariant
                                }
                            ]}
                        >
                            <View
                                style={[
                                    styles.sessionDot,
                                    {
                                        backgroundColor: theme.colors.primary
                                    }
                                ]}
                            />

                            <Text
                                style={[
                                    styles.sessionBadgeText,
                                    {
                                        color: theme.colors.primary
                                    }
                                ]}
                            >
                                Sessão ativa
                            </Text>
                        </View>
                    )}
                </View>

                {livros.length > 0 ? (
                    <>
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.booksRow}
                        >
                            {livros.map(renderLivro)}
                        </ScrollView>

                        <View style={styles.shelf}>
                            <View
                                style={[
                                    styles.shelfTop,
                                    {
                                        backgroundColor: theme.dark
                                            ? '#51382A'
                                            : '#9A6A47'
                                    }
                                ]}
                            />

                            <View style={styles.shelfSupports}>
                                <View
                                    style={[
                                        styles.shelfSupport,
                                        {
                                            borderTopColor: theme.dark
                                                ? '#51382A'
                                                : '#9A6A47'
                                        }
                                    ]}
                                />

                                <View
                                    style={[
                                        styles.shelfSupport,
                                        {
                                            borderTopColor: theme.dark
                                                ? '#51382A'
                                                : '#9A6A47'
                                        }
                                    ]}
                                />
                            </View>
                        </View>

                        {livroSelecionado && (
                            <View style={styles.selectedBookInfo}>
                                <Pressable
                                    onPress={() =>
                                        navigation.navigate(
                                            'DetalhesLivro',
                                            {
                                                livroId:
                                                    livroSelecionado.livro_id
                                            }
                                        )
                                    }
                                >
                                    <Text
                                        numberOfLines={1}
                                        style={[
                                            styles.selectedTitle,
                                            {
                                                color: theme.colors.text
                                            }
                                        ]}
                                    >
                                        {livroSelecionado.titulo}
                                    </Text>
                                </Pressable>

                                <Text
                                    numberOfLines={1}
                                    style={[
                                        styles.selectedAuthor,
                                        {
                                            color: theme.colors.textSecondary
                                        }
                                    ]}
                                >
                                    {livroSelecionado.autor ||
                                        'Autor não informado'}
                                </Text>

                                <View style={styles.pageProgressRow}>
                                    <Text
                                        style={[
                                            styles.pageProgress,
                                            {
                                                color: theme.colors.textSecondary
                                            }
                                        ]}
                                    >
                                        Página {livroSelecionado.pagina_atual || 0}
                                        {livroSelecionado.total_paginas
                                            ? ` de ${livroSelecionado.total_paginas}`
                                            : ''}
                                    </Text>

                                    <Text
                                        style={[
                                            styles.pageProgressPercent,
                                            {
                                                color: theme.colors.primary
                                            }
                                        ]}
                                    >
                                        {progressoLivro}%
                                    </Text>
                                </View>

                                <View
                                    style={[
                                        styles.bookTrack,
                                        {
                                            backgroundColor:
                                                theme.colors.surfaceVariant
                                        }
                                    ]}
                                >
                                    <View
                                        style={[
                                            styles.bookTrackFill,
                                            {
                                                width: `${progressoLivro}%`,
                                                backgroundColor:
                                                    theme.colors.primary
                                            }
                                        ]}
                                    />
                                </View>

                                {sessaoAtiva ? (
                                    <Pressable
                                        onPress={abrirFinalizacao}
                                        style={({ pressed }) => [
                                            styles.mainButton,
                                            {
                                                backgroundColor:
                                                    theme.colors.secondary,
                                                opacity: pressed
                                                    ? 0.8
                                                    : 1
                                            }
                                        ]}
                                    >
                                        <Ionicons
                                            name="stop"
                                            size={20}
                                            color={theme.colors.onSecondary}
                                        />

                                        <Text
                                            style={[
                                                styles.mainButtonText,
                                                {
                                                    color:
                                                        theme.colors.onSecondary
                                                }
                                            ]}
                                        >
                                            Finalizar leitura
                                        </Text>
                                    </Pressable>
                                ) : (
                                    <Pressable
                                        onPress={iniciarSessao}
                                        disabled={iniciando}
                                        style={({ pressed }) => [
                                            styles.mainButton,
                                            {
                                                backgroundColor:
                                                    theme.colors.primary,
                                                opacity: iniciando
                                                    ? 0.5
                                                    : pressed
                                                        ? 0.8
                                                        : 1
                                            }
                                        ]}
                                    >
                                        {iniciando ? (
                                            <ActivityIndicator
                                                size="small"
                                                color={theme.colors.onPrimary}
                                            />
                                        ) : (
                                            <Ionicons
                                                name="play"
                                                size={19}
                                                color={theme.colors.onPrimary}
                                            />
                                        )}

                                        <Text
                                            style={[
                                                styles.mainButtonText,
                                                {
                                                    color:
                                                        theme.colors.onPrimary
                                                }
                                            ]}
                                        >
                                            Começar leitura
                                        </Text>
                                    </Pressable>
                                )}
                            </View>
                        )}
                    </>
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
                                    backgroundColor:
                                        theme.colors.surfaceVariant
                                }
                            ]}
                        >
                            <Ionicons
                                name="book-outline"
                                size={34}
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
                            Nenhum livro em andamento
                        </Text>

                        <Text
                            style={[
                                styles.emptyText,
                                {
                                    color: theme.colors.textSecondary
                                }
                            ]}
                        >
                            Adicione um livro à sua biblioteca e marque o status como “Lendo”.
                        </Text>

                        <Button
                            mode="contained"
                            onPress={() => navigation.navigate('AdicionarLivro')}
                            style={styles.emptyButton}
                        >
                            Adicionar livro
                        </Button>
                    </View>
                )}
            </ScrollView>

            <Modal
                transparent
                visible={modalFinalizar}
                animationType="slide"
                onRequestClose={() => setModalFinalizar(false)}
            >
                <View style={styles.modalRoot}>
                    <Pressable
                        style={styles.modalOverlay}
                        onPress={() => setModalFinalizar(false)}
                    />

                    <KeyboardAvoidingView
                        style={styles.modalKeyboard}
                        behavior={
                            Platform.OS === 'ios'
                                ? 'padding'
                                : 'height'
                        }
                    >
                        <View
                            style={[
                                styles.bottomSheet,
                                {
                                    backgroundColor:
                                        theme.colors.background
                                }
                            ]}
                        >
                            <View
                                style={[
                                    styles.handle,
                                    {
                                        backgroundColor:
                                            theme.colors.outline
                                    }
                                ]}
                            />

                            <Text
                                variant="headlineSmall"
                                style={[
                                    styles.modalTitle,
                                    {
                                        color: theme.colors.text
                                    }
                                ]}
                            >
                                Como foi sua leitura?
                            </Text>

                            <Text
                                style={[
                                    styles.modalBook,
                                    {
                                        color: theme.colors.text
                                    }
                                ]}
                            >
                                {livroSelecionado?.titulo}
                            </Text>

                            <Text
                                style={[
                                    styles.modalDescription,
                                    {
                                        color: theme.colors.textSecondary
                                    }
                                ]}
                            >
                                Você começou na página{' '}
                                {sessaoAtiva?.pagina_inicial ||
                                    livroSelecionado?.pagina_atual ||
                                    0}
                                . Em qual página parou?
                            </Text>

                            <CrownlyInput
                                label="Página atual"
                                value={paginaFinal}
                                onChangeText={setPaginaFinal}
                                placeholder={String(
                                    sessaoAtiva?.pagina_inicial ||
                                    0
                                )}
                                icon="bookmark-outline"
                                keyboardType="number-pad"
                            />

                            {!!livroSelecionado?.total_paginas && (
                                <Text
                                    style={[
                                        styles.totalPages,
                                        {
                                            color:
                                                theme.colors.textSecondary
                                        }
                                    ]}
                                >
                                    Total: {livroSelecionado.total_paginas} páginas
                                </Text>
                            )}

                            <Button
                                mode="contained"
                                onPress={finalizarSessao}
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
                        Aviso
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

    loadingScreen: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center'
    },

    content: {
        paddingTop: 16,
        paddingBottom: 120
    },

    header: {
        paddingHorizontal: 22,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between'
    },

    headerButton: {
        width: 50,
        height: 50,
        borderRadius: 19,
        alignItems: 'center',
        justifyContent: 'center'
    },

    logoCenter: {
        alignItems: 'center'
    },

    logoText: {
        fontSize: 12,
        fontWeight: '700',
        marginTop: 2
    },

    weekArea: {
        marginTop: 24,
        paddingHorizontal: 14
    },

    week: {
        flexDirection: 'row'
    },

    day: {
        flex: 1,
        alignItems: 'center'
    },

    dayName: {
        fontSize: 12,
        fontWeight: '700',
        marginBottom: 9
    },

    dayCircle: {
        width: 46,
        height: 46,
        borderRadius: 23,
        alignItems: 'center',
        justifyContent: 'center'
    },

    dayNumber: {
        fontSize: 16,
        fontWeight: '700'
    },

    dayDot: {
        width: 5,
        height: 5,
        borderRadius: 3,
        marginTop: 8
    },

    todayArea: {
        alignItems: 'center',
        marginTop: 34
    },

    arcOuter: {
        width: 310,
        minHeight: 230,
        borderWidth: 14,
        borderBottomWidth: 0,
        borderTopLeftRadius: 170,
        borderTopRightRadius: 170,
        borderBottomLeftRadius: 48,
        borderBottomRightRadius: 48,
        paddingTop: 48,
        paddingHorizontal: 28
    },

    todayInside: {
        alignItems: 'center'
    },

    todayTitle: {
        fontSize: 21,
        fontWeight: '600'
    },

    todayTime: {
        fontSize: 48,
        fontWeight: '700',
        marginTop: 13,
        fontVariant: ['tabular-nums']
    },

    goalText: {
        fontSize: 14,
        marginTop: 3
    },

    progressTrack: {
        width: '90%',
        height: 9,
        borderRadius: 10,
        overflow: 'hidden',
        marginTop: 24
    },

    progressFill: {
        height: '100%',
        borderRadius: 10
    },

    goalPercent: {
        fontSize: 13,
        fontWeight: '700',
        marginTop: 8
    },

    continueHeader: {
        paddingHorizontal: 22,
        marginTop: 18,
        marginBottom: 5,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 10
    },

    continueTitle: {
        fontWeight: '600'
    },

    sessionBadge: {
        height: 28,
        borderRadius: 14,
        paddingHorizontal: 10,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5
    },

    sessionDot: {
        width: 6,
        height: 6,
        borderRadius: 3
    },

    sessionBadgeText: {
        fontSize: 10,
        fontWeight: '700'
    },

    booksRow: {
        minHeight: 210,
        alignItems: 'flex-end',
        justifyContent: 'center',
        gap: 4,
        paddingHorizontal: 24,
        paddingTop: 26,
        paddingBottom: 2
    },

    bookItem: {
        width: 112,
        alignItems: 'center',
        justifyContent: 'flex-end'
    },

    selectedPercent: {
        fontSize: 13,
        fontWeight: '800',
        marginBottom: 7
    },

    coverContainer: {
        borderWidth: 2,
        borderColor: 'transparent',
        borderRadius: 12,
        padding: 3
    },

    bookCover: {
        width: 102,
        height: 155,
        borderRadius: 8,
        overflow: 'hidden'
    },

    shelf: {
        paddingHorizontal: 22
    },

    shelfTop: {
        height: 9,
        borderRadius: 5
    },

    shelfSupports: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingHorizontal: 46
    },

    shelfSupport: {
        width: 0,
        height: 0,
        borderLeftWidth: 10,
        borderRightWidth: 10,
        borderTopWidth: 14,
        borderLeftColor: 'transparent',
        borderRightColor: 'transparent'
    },

    selectedBookInfo: {
        paddingHorizontal: 27,
        marginTop: 24,
        alignItems: 'center'
    },

    selectedTitle: {
        fontSize: 20,
        fontWeight: '700',
        textAlign: 'center'
    },

    selectedAuthor: {
        fontSize: 13,
        marginTop: 5,
        textAlign: 'center'
    },

    pageProgressRow: {
        width: '100%',
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 19
    },

    pageProgress: {
        fontSize: 12
    },

    pageProgressPercent: {
        fontSize: 12,
        fontWeight: '700'
    },

    bookTrack: {
        width: '100%',
        height: 7,
        borderRadius: 7,
        overflow: 'hidden',
        marginTop: 7
    },

    bookTrackFill: {
        height: '100%'
    },

    mainButton: {
        width: '100%',
        minHeight: 55,
        borderRadius: 19,
        marginTop: 22,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 9
    },

    mainButtonText: {
        fontSize: 15,
        fontWeight: '700'
    },

    empty: {
        marginHorizontal: 22,
        borderWidth: 1,
        borderRadius: 27,
        padding: 25,
        alignItems: 'center',
        marginTop: 25
    },

    emptyIcon: {
        width: 70,
        height: 70,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center'
    },

    emptyTitle: {
        fontSize: 18,
        fontWeight: '700',
        marginTop: 16
    },

    emptyText: {
        textAlign: 'center',
        fontSize: 13,
        lineHeight: 19,
        marginTop: 7
    },

    emptyButton: {
        marginTop: 20,
        borderRadius: 17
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
        marginTop: 9
    },

    finishButton: {
        borderRadius: 18,
        marginTop: 22
    },

    finishButtonContent: {
        minHeight: 53
    }
});