import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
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
    const { width: larguraJanela } = useWindowDimensions();
    const [larguraCarrossel, setLarguraCarrossel] = useState(larguraJanela);
    const [paginaMeta, setPaginaMeta] = useState(0);
    const carrosselRef = useRef(null);
    const [livros, setLivros] = useState([]);
    const [livroSelecionado, setLivroSelecionado] = useState(null);
    const [metaMinutos, setMetaMinutos] = useState(40);
    const [tempoSemanaSegundos, setTempoSemanaSegundos] = useState(0);
    const [tempoHojeSegundos, setTempoHojeSegundos] = useState(0);
    const [diasAtivosSemana, setDiasAtivosSemana] = useState([]);
    const [sessaoAtiva, setSessaoAtiva] = useState(null);
    const [segundosSessao, setSegundosSessao] = useState(0);
    const [carregando, setCarregando] = useState(true);
    const [iniciando, setIniciando] = useState(false);
    const [salvandoMeta, setSalvandoMeta] = useState(false);
    const [dialogMeta, setDialogMeta] = useState(false);
    const [metaNova, setMetaNova] = useState('');
    const ultimaFalhaResumoRef = useRef(null);
    const [erro, setErro] = useState('');

    useFocusEffect(
        useCallback(() => {
            let focoAtivo = true;
            carregar(() => focoAtivo);

            return () => {
                focoAtivo = false;
            };
        }, [token, route?.params?.livroId])
    );

    useEffect(() => {
        if (!sessaoAtiva) {
            setSegundosSessao(0);
            return;
        }

        const base = Math.max(
            Number(sessaoAtiva.tempo_decorrido_segundos) || 0,
            0
        );

        setSegundosSessao(base);

        if (sessaoAtiva.pausada_em) return;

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
        sessaoAtiva?.id,
        sessaoAtiva?.pausada_em,
        sessaoAtiva?.tempo_decorrido_segundos
    ]);

    const semana = useMemo(() => {
        const hoje = new Date();
        const diaSemana = hoje.getDay();
        const distanciaSegunda = diaSemana === 0 ? -6 : 1 - diaSemana;
        const segunda = new Date(hoje);

        segunda.setDate(hoje.getDate() + distanciaSegunda);
        segunda.setHours(0, 0, 0, 0);

        return Array.from({ length: 7 }, (_, index) => {
            const data = new Date(segunda);

            data.setDate(segunda.getDate() + index);

            return {
                nome: nomesDias[index],
                data
            };
        });
    }, []);

    async function carregar(estaAtiva = () => true) {
        if (!token) {
            if (estaAtiva()) {
                setLivros([]);
                setLivroSelecionado(null);
                setCarregando(false);
            }

            return;
        }

        try {
            setCarregando(true);

            const dados = await api('/leitura/resumo', {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            if (!estaAtiva()) return;

            ultimaFalhaResumoRef.current = null;
            setErro('');

            const livrosRecebidos = Array.isArray(dados.livrosLendo)
                ? dados.livrosLendo
                : [];

            const ativa = dados.sessaoAtiva || null;

            setLivros(livrosRecebidos);
            setMetaMinutos(Number(dados.metaMinutos) || 40);
            setTempoSemanaSegundos(Number(dados.tempoSemanaSegundos) || 0);
            setTempoHojeSegundos(Number(dados.tempoHojeSegundos) || 0);
            setDiasAtivosSemana(dados.diasAtivosSemana || []);
            setSessaoAtiva(ativa);

            if (ativa) {
                const livroSessao = livrosRecebidos.find(
                    livro => Number(livro.livro_id) === Number(ativa.livro_id)
                );

                setLivroSelecionado(
                    livroSessao || {
                        livro_id: ativa.livro_id,
                        titulo: ativa.titulo,
                        autor: ativa.autor,
                        capa_url: ativa.capa_url,
                        total_paginas: ativa.total_paginas,
                        isbn: ativa.isbn,
                        pagina_atual: ativa.pagina_atual ?? ativa.pagina_inicial
                    }
                );

                return;
            }

            if (route?.params?.livroId) {
                const recebido = livrosRecebidos.find(
                    livro =>
                        Number(livro.livro_id) ===
                        Number(route.params.livroId)
                );

                setLivroSelecionado(
                    recebido || livrosRecebidos[0] || null
                );

                return;
            }

            setLivroSelecionado(atual => {
                if (atual) {
                    return livrosRecebidos.find(
                        livro =>
                            Number(livro.livro_id) ===
                            Number(atual.livro_id)
                    ) || livrosRecebidos[0] || null;
                }

                return livrosRecebidos[0] || null;
            });
        } catch (error) {
            if (!estaAtiva()) return;

            const mensagem =
                error?.message ||
                'Não foi possível carregar a área de leitura.';

            if (ultimaFalhaResumoRef.current !== mensagem) {
                setErro(mensagem);
                ultimaFalhaResumoRef.current = mensagem;
            }
        } finally {
            if (estaAtiva()) {
                setCarregando(false);
            }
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
        return diasAtivosSemana.includes(chaveData(data));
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

    function formatarTempoHoje(segundos) {
        const total = Number(segundos) || 0;
        const horas = Math.floor(total / 3600);
        const minutos = Math.floor((total % 3600) / 60);

        if (horas > 0) {
            return `${horas}h ${String(minutos).padStart(2, '0')}min`;
        }

        return `${minutos} min`;
    }

    function abrirBiblioteca() {
        const rotasPreferidas = [
            'Biblioteca',
            'BibliotecaTab',
            'BibliotecaStack',
            'TodosLivros'
        ];

        let navegador = navigation;

        while (navegador) {
            const nomes = navegador.getState?.()?.routeNames || [];
            const rota = rotasPreferidas.find(
                nome => nomes.includes(nome)
            );

            if (rota) {
                navegador.navigate(rota);
                return;
            }

            navegador = navegador.getParent?.();
        }

        setErro(
            'Não foi possível localizar a tela da Biblioteca na navegação.'
        );
    }

    function abrirDetalhesLivro(livro) {
        if (!livro?.livro_id) return;

        navigation.navigate('DetalhesLivro', {
            livroId: livro.livro_id
        });
    }

    function abrirTelaSessao() {
        const parent = navigation.getParent();

        if (parent) {
            parent.navigate('SessaoLeitura');
            return;
        }

        navigation.navigate('SessaoLeitura');
    }

    async function iniciarOuAbrirSessao() {
        if (sessaoAtiva) {
            abrirTelaSessao();
            return;
        }

        if (!livroSelecionado) {
            abrirBiblioteca();
            return;
        }

        if (iniciando) return;

        try {
            setErro('');
            setIniciando(true);

            await api('/leitura/iniciar', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    livro_id: livroSelecionado.livro_id
                })
            });

            abrirTelaSessao();
        } catch (error) {
            setErro(
                error?.message ||
                'Não foi possível iniciar a leitura.'
            );
        } finally {
            setIniciando(false);
        }
    }

    function abrirMeta() {
        setMetaNova(String(metaMinutos));
        setDialogMeta(true);
    }

    async function salvarMeta() {
        if (salvandoMeta) return;

        try {
            setErro('');
            setSalvandoMeta(true);

            const dados = await api('/leitura/meta', {
                method: 'PUT',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    meta_minutos: Number(metaNova)
                })
            });

            setMetaMinutos(Number(dados.metaMinutos) || 40);
            setDialogMeta(false);
        } catch (error) {
            setErro(
                error?.message ||
                'Não foi possível atualizar sua meta diária.'
            );
        } finally {
            setSalvandoMeta(false);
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

    // A meta semanal equivale automaticamente a oito vezes a diária.
    const metaSemanalMinutos = metaMinutos * 8;

    const tempoTotalSemana =
        tempoSemanaSegundos + segundosSessao;

    const progressoMetaSemanal = Math.min(
        (
            tempoTotalSemana /
            Math.max(metaSemanalMinutos * 60, 1)
        ) * 100,
        100
    );

    function atualizarPaginaMeta(evento) {
        const deslocamento = evento.nativeEvent.contentOffset.x;
        const pagina = Math.round(
            deslocamento / Math.max(larguraCarrossel, 1)
        );

        setPaginaMeta(
            Math.min(Math.max(pagina, 0), 1)
        );
    }

    function navegarParaMeta(pagina) {
        setPaginaMeta(pagina);

        carrosselRef.current?.scrollTo({
            x: larguraCarrossel * pagina,
            animated: true
        });
    }

    const progressoLivro =
        calcularProgressoLivro(livroSelecionado);

    const livrosExibidos = livros.length > 0
        ? livros
        : sessaoAtiva && livroSelecionado
            ? [livroSelecionado]
            : [];

    function renderLivro(livro) {
        const selecionado =
            Number(livroSelecionado?.livro_id) ===
            Number(livro.livro_id);

        const bloqueado =
            Boolean(sessaoAtiva) &&
            !selecionado;

        return (
            <Pressable
                key={livro.livro_id}
                accessibilityRole="button"
                accessibilityLabel={livro.titulo}
                accessibilityHint="Toque para selecionar. Segure para abrir os detalhes do livro."
                delayLongPress={400}
                onPress={() => {
                    if (!bloqueado) {
                        setLivroSelecionado(livro);
                    }
                }}
                onLongPress={() => abrirDetalhesLivro(livro)}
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
                            { color: theme.colors.primary }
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
                    { backgroundColor: theme.colors.background }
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
                { backgroundColor: theme.colors.background }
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
                                { color: theme.colors.text }
                            ]}
                        >
                            Crownly
                        </Text>
                    </View>

                    <Pressable
                        onPress={() =>
                            navigation.navigate('CalendarioLeitura')
                        }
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
                    onPress={() =>
                        navigation.navigate('CalendarioLeitura')
                    }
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
                                            { color: theme.colors.textSecondary }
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
                                                borderWidth: hoje ? 2.5 : 1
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

                <View
                    style={styles.metasArea}
                    onLayout={evento => {
                        const largura = Math.round(
                            evento.nativeEvent.layout.width
                        );

                        if (
                            largura > 0 &&
                            largura !== larguraCarrossel
                        ) {
                            setLarguraCarrossel(largura);
                        }
                    }}
                >
                    <ScrollView
                        ref={carrosselRef}
                        horizontal
                        pagingEnabled
                        nestedScrollEnabled
                        decelerationRate="fast"
                        showsHorizontalScrollIndicator={false}
                        onMomentumScrollEnd={atualizarPaginaMeta}
                        style={styles.metasCarrossel}
                    >
                        <View
                            style={[
                                styles.paginaMeta,
                                { width: larguraCarrossel }
                            ]}
                        >
                            <View
                                style={[
                                    styles.arcOuter,
                                    {
                                        borderColor:
                                            theme.colors.surfaceVariant
                                    }
                                ]}
                            >
                                <View style={styles.todayInside}>
                                    <Text
                                        style={[
                                            styles.todayTitle,
                                            { color: theme.colors.text }
                                        ]}
                                    >
                                        Leitura de hoje
                                    </Text>

                                    <Text
                                        style={[
                                            styles.todayTime,
                                            { color: theme.colors.text }
                                        ]}
                                    >
                                        {formatarTempoHoje(tempoTotalHoje)}
                                    </Text>

                                    <Text
                                        style={[
                                            styles.goalText,
                                            { color: theme.colors.textSecondary }
                                        ]}
                                    >
                                        da sua meta de {metaMinutos} minutos
                                    </Text>

                                    <Pressable
                                        onPress={abrirMeta}
                                        hitSlop={8}
                                    >
                                        <Text
                                            style={[
                                                styles.editGoal,
                                                { color: theme.colors.primary }
                                            ]}
                                        >
                                            Ajustar meta
                                        </Text>
                                    </Pressable>

                                    <View
                                        style={[
                                            styles.progressTrack,
                                            {
                                                backgroundColor:
                                                    theme.colors.surfaceVariant
                                            }
                                        ]}
                                    >
                                        <View
                                            style={[
                                                styles.progressFill,
                                                {
                                                    width: `${progressoMeta}%`,
                                                    backgroundColor:
                                                        theme.colors.secondary
                                                }
                                            ]}
                                        />
                                    </View>

                                    <Text
                                        style={[
                                            styles.goalPercent,
                                            { color: theme.colors.primary }
                                        ]}
                                    >
                                        {Math.round(progressoMeta)}%
                                    </Text>
                                </View>
                            </View>
                        </View>

                        <View
                            style={[
                                styles.paginaMeta,
                                { width: larguraCarrossel }
                            ]}
                        >
                            <View
                                style={[
                                    styles.arcOuter,
                                    {
                                        borderColor:
                                            theme.colors.surfaceVariant
                                    }
                                ]}
                            >
                                <View style={styles.todayInside}>
                                    <Text
                                        style={[
                                            styles.todayTitle,
                                            { color: theme.colors.text }
                                        ]}
                                    >
                                        Leitura da semana
                                    </Text>

                                    <Text
                                        style={[
                                            styles.todayTime,
                                            { color: theme.colors.text }
                                        ]}
                                    >
                                        {formatarTempoHoje(tempoTotalSemana)}
                                    </Text>

                                    <Text
                                        style={[
                                            styles.goalText,
                                            { color: theme.colors.textSecondary }
                                        ]}
                                    >
                                        da sua meta de {formatarTempoHoje(metaSemanalMinutos * 60)}
                                    </Text>

                                    <Text
                                        style={[
                                            styles.weeklyExplanation,
                                            { color: theme.colors.primary }
                                        ]}
                                    >
                                        8× a meta diária · seg a dom
                                    </Text>

                                    <View
                                        style={[
                                            styles.progressTrack,
                                            {
                                                backgroundColor:
                                                    theme.colors.surfaceVariant
                                            }
                                        ]}
                                    >
                                        <View
                                            style={[
                                                styles.progressFill,
                                                {
                                                    width: `${progressoMetaSemanal}%`,
                                                    backgroundColor:
                                                        theme.colors.secondary
                                                }
                                            ]}
                                        />
                                    </View>

                                    <Text
                                        style={[
                                            styles.goalPercent,
                                            { color: theme.colors.primary }
                                        ]}
                                    >
                                        {Math.round(progressoMetaSemanal)}%
                                    </Text>
                                </View>
                            </View>
                        </View>
                    </ScrollView>

                    <View style={styles.indicadoresMetas}>
                        {[0, 1].map(indice => (
                            <Pressable
                                key={indice}
                                accessibilityRole="button"
                                accessibilityLabel={
                                    indice === 0
                                        ? 'Mostrar meta diária'
                                        : 'Mostrar meta semanal'
                                }
                                accessibilityState={{
                                    selected: paginaMeta === indice
                                }}
                                onPress={() => navegarParaMeta(indice)}
                                hitSlop={9}
                                style={[
                                    styles.indicadorMeta,
                                    {
                                        width: paginaMeta === indice ? 23 : 8,
                                        backgroundColor: paginaMeta === indice
                                            ? theme.colors.primary
                                            : theme.colors.outline
                                    }
                                ]}
                            />
                        ))}
                    </View>

                    <Text
                        style={[
                            styles.dicaMetas,
                            { color: theme.colors.textSecondary }
                        ]}
                    >
                        {paginaMeta === 0
                            ? 'Deslize para a esquerda para ver a meta semanal'
                            : 'Deslize para a direita para voltar à meta diária'}
                    </Text>
                </View>

                <View style={styles.continueHeader}>
                    <Text
                        variant="headlineSmall"
                        style={[
                            styles.continueTitle,
                            { color: theme.colors.text }
                        ]}
                    >
                        Continue lendo
                    </Text>

                    {sessaoAtiva && (
                        <View
                            style={[
                                styles.sessionBadge,
                                {
                                    backgroundColor:
                                        theme.colors.surfaceVariant
                                }
                            ]}
                        >
                            <View
                                style={[
                                    styles.sessionDot,
                                    {
                                        backgroundColor:
                                            sessaoAtiva.pausada_em
                                                ? theme.colors.secondary
                                                : theme.colors.primary
                                    }
                                ]}
                            />

                            <Text
                                style={[
                                    styles.sessionBadgeText,
                                    {
                                        color: sessaoAtiva.pausada_em
                                            ? theme.colors.secondary
                                            : theme.colors.primary
                                    }
                                ]}
                            >
                                {sessaoAtiva.pausada_em
                                    ? 'Pausada'
                                    : 'Sessão ativa'}
                            </Text>
                        </View>
                    )}
                </View>

                {livrosExibidos.length > 0 ? (
                    <>
                        <Text
                            style={[
                                styles.bookGestureHint,
                                { color: theme.colors.textSecondary }
                            ]}
                        >
                            Segure a capa para ver os detalhes do livro.
                        </Text>

                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.booksRow}
                        >
                            {livrosExibidos.map(renderLivro)}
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
                                        abrirDetalhesLivro(livroSelecionado)
                                    }
                                >
                                    <Text
                                        numberOfLines={1}
                                        style={[
                                            styles.selectedTitle,
                                            { color: theme.colors.text }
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
                                            color:
                                                theme.colors.textSecondary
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
                                                color:
                                                    theme.colors.textSecondary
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
                                            { color: theme.colors.primary }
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
                                { color: theme.colors.text }
                            ]}
                        >
                            Nenhum livro em andamento
                        </Text>

                        <Text
                            style={[
                                styles.emptyText,
                                { color: theme.colors.textSecondary }
                            ]}
                        >
                            Escolha um livro da sua biblioteca e marque
                            o status como “Lendo” para começar.
                        </Text>

                        <Pressable
                            accessibilityRole="button"
                            onPress={abrirBiblioteca}
                            style={({ pressed }) => [
                                styles.emptyButton,
                                {
                                    backgroundColor: theme.colors.primary,
                                    opacity: pressed ? 0.78 : 1
                                }
                            ]}
                        >
                            <Ionicons
                                name="library-outline"
                                size={19}
                                color={theme.colors.onPrimary}
                            />

                            <Text
                                style={[
                                    styles.emptyButtonText,
                                    { color: theme.colors.onPrimary }
                                ]}
                            >
                                Escolher na biblioteca
                            </Text>
                        </Pressable>
                    </View>
                )}
            </ScrollView>

            {!!livroSelecionado && (
                <View
                    style={[
                        styles.fixedAction,
                        { backgroundColor: theme.colors.background }
                    ]}
                >
                    <Pressable
                        onPress={iniciarOuAbrirSessao}
                        disabled={iniciando}
                        style={({ pressed }) => [
                            styles.mainButton,
                            {
                                backgroundColor: theme.colors.primary,
                                opacity: iniciando
                                    ? 0.55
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
                                name={
                                    sessaoAtiva
                                        ? 'timer-outline'
                                        : 'play'
                                }
                                size={20}
                                color={theme.colors.onPrimary}
                            />
                        )}

                        <Text
                            style={[
                                styles.mainButtonText,
                                { color: theme.colors.onPrimary }
                            ]}
                        >
                            {sessaoAtiva
                                ? 'Voltar para sessão'
                                : 'Começar leitura'}
                        </Text>
                    </Pressable>
                </View>
            )}

            <Portal>
                <Dialog
                    visible={dialogMeta}
                    onDismiss={() => {
                        if (!salvandoMeta) {
                            setDialogMeta(false);
                        }
                    }}
                    style={{
                        backgroundColor: theme.colors.surface
                    }}
                >
                    <Dialog.Title
                        style={{ color: theme.colors.text }}
                    >
                        Meta diária
                    </Dialog.Title>

                    <Dialog.Content>
                        <Text
                            style={[
                                styles.metaDescription,
                                { color: theme.colors.textSecondary }
                            ]}
                        >
                            Quantos minutos você quer ler por dia?
                        </Text>

                        <CrownlyInput
                            label="Minutos por dia"
                            value={metaNova}
                            onChangeText={setMetaNova}
                            placeholder="40"
                            icon="time-outline"
                            keyboardType="number-pad"
                        />
                    </Dialog.Content>

                    <Dialog.Actions>
                        <Button
                            onPress={() => setDialogMeta(false)}
                            disabled={salvandoMeta}
                            textColor={theme.colors.textSecondary}
                        >
                            Cancelar
                        </Button>

                        <Button
                            onPress={salvarMeta}
                            loading={salvandoMeta}
                            disabled={salvandoMeta}
                        >
                            Salvar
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
                        style={{ color: theme.colors.text }}
                    >
                        Aviso
                    </Dialog.Title>

                    <Dialog.Content>
                        <Text
                            style={{ color: theme.colors.textSecondary }}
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
        paddingTop: 16,
        paddingBottom: 105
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
    metasArea: {
        width: '100%',
        marginTop: 34
    },
    metasCarrossel: {
        width: '100%'
    },
    paginaMeta: {
        alignItems: 'center',
        justifyContent: 'flex-start'
    },
    indicadoresMetas: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 9,
        marginTop: 4
    },
    indicadorMeta: {
        height: 8,
        borderRadius: 4
    },
    dicaMetas: {
        fontSize: 12,
        textAlign: 'center',
        marginTop: 10
    },
    weeklyExplanation: {
        fontSize: 12,
        fontWeight: '700',
        marginTop: 8
    },
    arcOuter: {
        width: 310,
        minHeight: 250,
        borderWidth: 14,
        borderBottomWidth: 0,
        borderTopLeftRadius: 170,
        borderTopRightRadius: 170,
        borderBottomLeftRadius: 48,
        borderBottomRightRadius: 48,
        paddingTop: 43,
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
        fontSize: 45,
        fontWeight: '700',
        marginTop: 10,
        fontVariant: ['tabular-nums']
    },
    goalText: {
        fontSize: 14,
        marginTop: 3
    },
    editGoal: {
        fontSize: 12,
        fontWeight: '700',
        marginTop: 8
    },
    progressTrack: {
        width: '90%',
        height: 9,
        borderRadius: 10,
        overflow: 'hidden',
        marginTop: 18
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
        paddingHorizontal: 22,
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
    fixedAction: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        paddingHorizontal: 22,
        paddingTop: 8,
        paddingBottom: 9
    },
    mainButton: {
        width: '100%',
        minHeight: 55,
        borderRadius: 19,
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
    metaDescription: {
        fontSize: 13,
        lineHeight: 19,
        marginBottom: 18
    },
    bookGestureHint: {
        fontSize: 12,
        textAlign: 'center',
        marginTop: 5,
        marginBottom: 4,
        paddingHorizontal: 22
    },
    emptyButton: {
        minHeight: 48,
        borderRadius: 17,
        paddingHorizontal: 18,
        marginTop: 20,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 9
    },
    emptyButtonText: {
        fontSize: 14,
        fontWeight: '700'
    }
});