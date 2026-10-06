import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Button, Dialog, Portal, Text, useTheme } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import BookCover from '../components/BookCover';

const nomesMeses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const nomesDias = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

export default function CalendarioLeituraScreen({ navigation }) {
    const theme = useTheme();
    const { token } = useAuth();

    const hoje = useMemo(() => new Date(), []);

    const [ano, setAno] = useState(hoje.getFullYear());
    const [mes, setMes] = useState(hoje.getMonth());
    const [modo, setModo] = useState('mes');

    const [dias, setDias] = useState([]);
    const [ofensivaAtual, setOfensivaAtual] = useState(0);
    const [melhorOfensiva, setMelhorOfensiva] = useState(0);
    const [diasAtivosAno, setDiasAtivosAno] = useState(0);

    const [dataSelecionada, setDataSelecionada] = useState(
        chaveData(hoje)
    );

    const [detalheDia, setDetalheDia] = useState(null);

    const [carregando, setCarregando] = useState(true);
    const [carregandoDia, setCarregandoDia] = useState(false);
    const [erro, setErro] = useState('');

    useFocusEffect(
        useCallback(() => {
            carregarCalendario();
        }, [token, ano])
    );

    function chaveData(data) {
        const anoValor = data.getFullYear();
        const mesValor = String(data.getMonth() + 1).padStart(2, '0');
        const diaValor = String(data.getDate()).padStart(2, '0');

        return `${anoValor}-${mesValor}-${diaValor}`;
    }

    function criarData(chave) {
        const partes = String(chave).split('-').map(Number);

        if (partes.length !== 3) return null;

        return new Date(
            partes[0],
            partes[1] - 1,
            partes[2],
            12
        );
    }

    async function carregarCalendario() {
        if (!token) return;

        try {
            setErro('');
            setCarregando(true);

            const dados = await api(
                `/perfil/calendario?ano=${ano}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            setDias(dados.dias || []);
            setOfensivaAtual(Number(dados.ofensivaAtual) || 0);
            setMelhorOfensiva(Number(dados.melhorOfensiva) || 0);
            setDiasAtivosAno(Number(dados.diasAtivosAno) || 0);

            if (
                dataSelecionada &&
                Number(dataSelecionada.slice(0, 4)) === ano
            ) {
                carregarDia(dataSelecionada);
            } else {
                setDetalheDia(null);
            }
        } catch (error) {
            setErro(
                error?.message ||
                'Não foi possível carregar seu calendário.'
            );
        } finally {
            setCarregando(false);
        }
    }

    async function carregarDia(data) {
        if (!token || !data) return;

        try {
            setErro('');
            setCarregandoDia(true);

            const dados = await api(
                `/perfil/calendario/dia?data=${data}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            setDetalheDia(dados);
        } catch (error) {
            setErro(
                error?.message ||
                'Não foi possível carregar as leituras deste dia.'
            );
        } finally {
            setCarregandoDia(false);
        }
    }

    function selecionarDia(data) {
        const chave = chaveData(data);

        setDataSelecionada(chave);
        carregarDia(chave);
    }

    function mudarMes(direcao) {
        const novaData = new Date(
            ano,
            mes + direcao,
            1,
            12
        );

        const novoAno = novaData.getFullYear();
        const novoMes = novaData.getMonth();

        setMes(novoMes);

        if (novoAno !== ano) {
            setAno(novoAno);
        }

        setDataSelecionada(null);
        setDetalheDia(null);
    }

    function mudarAno(direcao) {
        setAno(atual => atual + direcao);
        setDataSelecionada(null);
        setDetalheDia(null);
    }

    function abrirMes(indice) {
        setMes(indice);
        setModo('mes');
        setDataSelecionada(null);
        setDetalheDia(null);
    }

    function formatarTempo(segundos) {
        const total = Math.max(
            Number(segundos) || 0,
            0
        );

        if (total < 60) {
            return `${total}s`;
        }

        const horas = Math.floor(total / 3600);
        const minutos = Math.floor((total % 3600) / 60);

        if (horas > 0) {
            return minutos > 0
                ? `${horas}h ${minutos}min`
                : `${horas}h`;
        }

        return `${minutos} min`;
    }

    function formatarHora(valor) {
        if (!valor) return '--:--';

        const data = new Date(valor);

        if (Number.isNaN(data.getTime())) {
            return '--:--';
        }

        return data.toLocaleTimeString(
            'pt-BR',
            {
                hour: '2-digit',
                minute: '2-digit'
            }
        );
    }

    function formatarDataCompleta(valor) {
        const data = criarData(valor);

        if (!data) return '';

        return data.toLocaleDateString(
            'pt-BR',
            {
                weekday: 'long',
                day: '2-digit',
                month: 'long'
            }
        );
    }

    const mapaDias = useMemo(() => {
        return new Map(
            dias.map(item => [
                item.data,
                item
            ])
        );
    }, [dias]);

    const diasMes = useMemo(() => {
        const primeiro = new Date(
            ano,
            mes,
            1,
            12
        );

        const totalDias = new Date(
            ano,
            mes + 1,
            0,
            12
        ).getDate();

        const deslocamento =
            (primeiro.getDay() + 6) % 7;

        const celulas = [];

        for (let index = 0; index < deslocamento; index++) {
            celulas.push(null);
        }

        for (let dia = 1; dia <= totalDias; dia++) {
            celulas.push(
                new Date(
                    ano,
                    mes,
                    dia,
                    12
                )
            );
        }

        while (celulas.length % 7 !== 0) {
            celulas.push(null);
        }

        return celulas;
    }, [ano, mes]);

    const resumoMes = useMemo(() => {
        const prefixo = `${ano}-${String(mes + 1).padStart(2, '0')}`;

        const diasDoMes = dias.filter(
            item => item.data.startsWith(prefixo)
        );

        return {
            diasAtivos: diasDoMes.length,

            paginas: diasDoMes.reduce(
                (total, item) =>
                    total + Number(item.paginasLidas || 0),
                0
            ),

            tempo: diasDoMes.reduce(
                (total, item) =>
                    total + Number(item.tempoSegundos || 0),
                0
            ),

            sessoes: diasDoMes.reduce(
                (total, item) =>
                    total + Number(item.sessoes || 0),
                0
            )
        };
    }, [dias, ano, mes]);

    const resumoMesesAno = useMemo(() => {
        return nomesMeses.map((nome, indice) => {
            const prefixo =
                `${ano}-${String(indice + 1).padStart(2, '0')}`;

            const itens = dias.filter(
                dia => dia.data.startsWith(prefixo)
            );

            return {
                nome,
                indice,
                dias: itens.length,
                paginas: itens.reduce(
                    (total, item) =>
                        total + Number(item.paginasLidas || 0),
                    0
                ),
                tempo: itens.reduce(
                    (total, item) =>
                        total + Number(item.tempoSegundos || 0),
                    0
                )
            };
        });
    }, [dias, ano]);

    function DiaCalendario({ data }) {
        if (!data) {
            return (
                <View style={styles.dayCell} />
            );
        }

        const chave = chaveData(data);
        const leitura = mapaDias.get(chave);
        const ativo = Boolean(leitura);
        const hojeAtivo =
            chave === chaveData(hoje);
        const selecionado =
            chave === dataSelecionada;

        return (
            <Pressable
                onPress={() => selecionarDia(data)}
                style={styles.dayCell}
            >
                <View
                    style={[
                        styles.dayCircle,
                        {
                            backgroundColor: ativo
                                ? theme.colors.primary
                                : 'transparent',

                            borderColor: selecionado
                                ? theme.colors.secondary
                                : hojeAtivo
                                    ? theme.colors.secondary
                                    : 'transparent',

                            borderWidth:
                                selecionado || hojeAtivo
                                    ? 2.5
                                    : 0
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
                        {data.getDate()}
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
            </Pressable>
        );
    }

    function renderSessao(sessao) {
        return (
            <View
                key={sessao.id}
                style={[
                    styles.sessionCard,
                    {
                        backgroundColor: theme.colors.surface,
                        borderColor: theme.colors.outline
                    }
                ]}
            >
                <BookCover
                    uri={sessao.capa_url}
                    isbn={sessao.isbn}
                    titulo={sessao.titulo}
                    style={styles.sessionCover}
                    iconSize={21}
                />

                <View style={styles.sessionInfo}>
                    <View style={styles.sessionHeader}>
                        <View style={styles.sessionTitleArea}>
                            <Text
                                numberOfLines={1}
                                style={[
                                    styles.sessionTitle,
                                    {
                                        color: theme.colors.text
                                    }
                                ]}
                            >
                                {sessao.titulo}
                            </Text>

                            <Text
                                numberOfLines={1}
                                style={[
                                    styles.sessionAuthor,
                                    {
                                        color: theme.colors.textSecondary
                                    }
                                ]}
                            >
                                {sessao.autor || 'Autor não informado'}
                            </Text>
                        </View>

                        <Text
                            style={[
                                styles.sessionTime,
                                {
                                    color: theme.colors.textSecondary
                                }
                            ]}
                        >
                            {formatarHora(sessao.iniciadoEm)}
                        </Text>
                    </View>

                    <View style={styles.sessionBottom}>
                        <View
                            style={[
                                styles.pageBadge,
                                {
                                    backgroundColor: theme.colors.surfaceVariant
                                }
                            ]}
                        >
                            <Ionicons
                                name="bookmark-outline"
                                size={14}
                                color={theme.colors.primary}
                            />

                            <Text
                                style={[
                                    styles.pageBadgeText,
                                    {
                                        color: theme.colors.text
                                    }
                                ]}
                            >
                                {sessao.paginaInicial} → {sessao.paginaFinal}
                            </Text>
                        </View>

                        <Text
                            style={[
                                styles.sessionMeta,
                                {
                                    color: theme.colors.textSecondary
                                }
                            ]}
                        >
                            {sessao.paginasLidas} pág · {formatarTempo(sessao.duracaoSegundos)}
                        </Text>
                    </View>
                </View>
            </View>
        );
    }

    if (carregando && !dias.length) {
        return (
            <SafeAreaView
                style={[
                    styles.loading,
                    {
                        backgroundColor:
                            theme.colors.background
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
                    backgroundColor:
                        theme.colors.background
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
                                backgroundColor:
                                    theme.colors.surface,
                                opacity: pressed
                                    ? 0.7
                                    : 1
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
                        Calendário
                    </Text>

                    <View style={styles.headerSpace} />
                </View>

                <View style={styles.streakRow}>
                    <View
                        style={[
                            styles.streakCard,
                            {
                                backgroundColor:
                                    theme.colors.surface,
                                borderColor:
                                    theme.colors.outline
                            }
                        ]}
                    >
                        <View
                            style={[
                                styles.streakIcon,
                                {
                                    backgroundColor:
                                        theme.colors.surfaceVariant
                                }
                            ]}
                        >
                            <Ionicons
                                name="flame-outline"
                                size={24}
                                color={theme.colors.secondary}
                            />
                        </View>

                        <Text
                            style={[
                                styles.streakValue,
                                {
                                    color: theme.colors.text
                                }
                            ]}
                        >
                            {ofensivaAtual}
                        </Text>

                        <Text
                            style={[
                                styles.streakLabel,
                                {
                                    color:
                                        theme.colors.textSecondary
                                }
                            ]}
                        >
                            Sequência atual
                        </Text>
                    </View>

                    <View
                        style={[
                            styles.streakCard,
                            {
                                backgroundColor:
                                    theme.colors.surface,
                                borderColor:
                                    theme.colors.outline
                            }
                        ]}
                    >
                        <View
                            style={[
                                styles.streakIcon,
                                {
                                    backgroundColor:
                                        theme.colors.surfaceVariant
                                }
                            ]}
                        >
                            <Ionicons
                                name="trophy-outline"
                                size={24}
                                color={theme.colors.primary}
                            />
                        </View>

                        <Text
                            style={[
                                styles.streakValue,
                                {
                                    color: theme.colors.text
                                }
                            ]}
                        >
                            {melhorOfensiva}
                        </Text>

                        <Text
                            style={[
                                styles.streakLabel,
                                {
                                    color:
                                        theme.colors.textSecondary
                                }
                            ]}
                        >
                            Recorde
                        </Text>
                    </View>
                </View>

                <View
                    style={[
                        styles.modeSelector,
                        {
                            backgroundColor:
                                theme.colors.surfaceVariant
                        }
                    ]}
                >
                    <Pressable
                        onPress={() => setModo('mes')}
                        style={[
                            styles.modeButton,
                            modo === 'mes' && {
                                backgroundColor:
                                    theme.colors.primary
                            }
                        ]}
                    >
                        <Text
                            style={[
                                styles.modeText,
                                {
                                    color: modo === 'mes'
                                        ? theme.colors.onPrimary
                                        : theme.colors.textSecondary
                                }
                            ]}
                        >
                            Mês
                        </Text>
                    </Pressable>

                    <Pressable
                        onPress={() => setModo('ano')}
                        style={[
                            styles.modeButton,
                            modo === 'ano' && {
                                backgroundColor:
                                    theme.colors.primary
                            }
                        ]}
                    >
                        <Text
                            style={[
                                styles.modeText,
                                {
                                    color: modo === 'ano'
                                        ? theme.colors.onPrimary
                                        : theme.colors.textSecondary
                                }
                            ]}
                        >
                            Ano
                        </Text>
                    </Pressable>
                </View>

                {modo === 'mes' ? (
                    <>
                        <View style={styles.monthNavigation}>
                            <Pressable
                                onPress={() => mudarMes(-1)}
                                style={({ pressed }) => [
                                    styles.navButton,
                                    {
                                        backgroundColor:
                                            theme.colors.surface,
                                        opacity: pressed ? 0.7 : 1
                                    }
                                ]}
                            >
                                <Ionicons
                                    name="chevron-back"
                                    size={22}
                                    color={theme.colors.text}
                                />
                            </Pressable>

                            <View style={styles.monthTitleArea}>
                                <Text
                                    style={[
                                        styles.monthTitle,
                                        {
                                            color: theme.colors.text
                                        }
                                    ]}
                                >
                                    {nomesMeses[mes]}
                                </Text>

                                <Text
                                    style={[
                                        styles.yearText,
                                        {
                                            color:
                                                theme.colors.textSecondary
                                        }
                                    ]}
                                >
                                    {ano}
                                </Text>
                            </View>

                            <Pressable
                                onPress={() => mudarMes(1)}
                                style={({ pressed }) => [
                                    styles.navButton,
                                    {
                                        backgroundColor:
                                            theme.colors.surface,
                                        opacity: pressed ? 0.7 : 1
                                    }
                                ]}
                            >
                                <Ionicons
                                    name="chevron-forward"
                                    size={22}
                                    color={theme.colors.text}
                                />
                            </Pressable>
                        </View>

                        <View
                            style={[
                                styles.calendarCard,
                                {
                                    backgroundColor:
                                        theme.colors.surface,
                                    borderColor:
                                        theme.colors.outline
                                }
                            ]}
                        >
                            <View style={styles.weekHeader}>
                                {nomesDias.map(nome => (
                                    <Text
                                        key={nome}
                                        style={[
                                            styles.weekDay,
                                            {
                                                color:
                                                    theme.colors.textSecondary
                                            }
                                        ]}
                                    >
                                        {nome}
                                    </Text>
                                ))}
                            </View>

                            <View style={styles.calendarGrid}>
                                {diasMes.map((data, index) => (
                                    <DiaCalendario
                                        key={
                                            data
                                                ? chaveData(data)
                                                : `vazio-${index}`
                                        }
                                        data={data}
                                    />
                                ))}
                            </View>
                        </View>

                        <View style={styles.monthSummary}>
                            <View style={styles.monthSummaryItem}>
                                <Text
                                    style={[
                                        styles.monthSummaryValue,
                                        {
                                            color: theme.colors.text
                                        }
                                    ]}
                                >
                                    {resumoMes.diasAtivos}
                                </Text>

                                <Text
                                    style={[
                                        styles.monthSummaryLabel,
                                        {
                                            color:
                                                theme.colors.textSecondary
                                        }
                                    ]}
                                >
                                    dias ativos
                                </Text>
                            </View>

                            <View style={styles.monthSummaryItem}>
                                <Text
                                    style={[
                                        styles.monthSummaryValue,
                                        {
                                            color: theme.colors.text
                                        }
                                    ]}
                                >
                                    {resumoMes.paginas}
                                </Text>

                                <Text
                                    style={[
                                        styles.monthSummaryLabel,
                                        {
                                            color:
                                                theme.colors.textSecondary
                                        }
                                    ]}
                                >
                                    páginas
                                </Text>
                            </View>

                            <View style={styles.monthSummaryItem}>
                                <Text
                                    style={[
                                        styles.monthSummaryValueSmall,
                                        {
                                            color: theme.colors.text
                                        }
                                    ]}
                                >
                                    {formatarTempo(resumoMes.tempo)}
                                </Text>

                                <Text
                                    style={[
                                        styles.monthSummaryLabel,
                                        {
                                            color:
                                                theme.colors.textSecondary
                                        }
                                    ]}
                                >
                                    leitura
                                </Text>
                            </View>
                        </View>

                        {!!dataSelecionada && (
                            <View style={styles.daySection}>
                                <Text
                                    style={[
                                        styles.daySectionTitle,
                                        {
                                            color: theme.colors.text
                                        }
                                    ]}
                                >
                                    {formatarDataCompleta(dataSelecionada)}
                                </Text>

                                {carregandoDia ? (
                                    <ActivityIndicator
                                        style={styles.dayLoading}
                                        color={theme.colors.primary}
                                    />
                                ) : detalheDia ? (
                                    <>
                                        <View style={styles.dayStats}>
                                            <View
                                                style={[
                                                    styles.dayStatCard,
                                                    {
                                                        backgroundColor:
                                                            theme.colors.surface,
                                                        borderColor:
                                                            theme.colors.outline
                                                    }
                                                ]}
                                            >
                                                <Text
                                                    style={[
                                                        styles.dayStatValue,
                                                        {
                                                            color:
                                                                theme.colors.text
                                                        }
                                                    ]}
                                                >
                                                    {detalheDia.paginasLidas}
                                                </Text>

                                                <Text
                                                    style={[
                                                        styles.dayStatLabel,
                                                        {
                                                            color:
                                                                theme.colors.textSecondary
                                                        }
                                                    ]}
                                                >
                                                    páginas
                                                </Text>
                                            </View>

                                            <View
                                                style={[
                                                    styles.dayStatCard,
                                                    {
                                                        backgroundColor:
                                                            theme.colors.surface,
                                                        borderColor:
                                                            theme.colors.outline
                                                    }
                                                ]}
                                            >
                                                <Text
                                                    style={[
                                                        styles.dayStatValueSmall,
                                                        {
                                                            color:
                                                                theme.colors.text
                                                        }
                                                    ]}
                                                >
                                                    {formatarTempo(detalheDia.tempoSegundos)}
                                                </Text>

                                                <Text
                                                    style={[
                                                        styles.dayStatLabel,
                                                        {
                                                            color:
                                                                theme.colors.textSecondary
                                                        }
                                                    ]}
                                                >
                                                    leitura
                                                </Text>
                                            </View>

                                            <View
                                                style={[
                                                    styles.dayStatCard,
                                                    {
                                                        backgroundColor:
                                                            theme.colors.surface,
                                                        borderColor:
                                                            theme.colors.outline
                                                    }
                                                ]}
                                            >
                                                <Text
                                                    style={[
                                                        styles.dayStatValue,
                                                        {
                                                            color:
                                                                theme.colors.text
                                                        }
                                                    ]}
                                                >
                                                    {detalheDia.totalSessoes}
                                                </Text>

                                                <Text
                                                    style={[
                                                        styles.dayStatLabel,
                                                        {
                                                            color:
                                                                theme.colors.textSecondary
                                                        }
                                                    ]}
                                                >
                                                    sessões
                                                </Text>
                                            </View>
                                        </View>

                                        {detalheDia.sessoes?.length > 0 ? (
                                            <View style={styles.sessions}>
                                                {detalheDia.sessoes.map(renderSessao)}
                                            </View>
                                        ) : (
                                            <View
                                                style={[
                                                    styles.emptyDay,
                                                    {
                                                        backgroundColor:
                                                            theme.colors.surfaceVariant
                                                    }
                                                ]}
                                            >
                                                <Ionicons
                                                    name="moon-outline"
                                                    size={22}
                                                    color={theme.colors.primary}
                                                />

                                                <Text
                                                    style={[
                                                        styles.emptyDayText,
                                                        {
                                                            color:
                                                                theme.colors.textSecondary
                                                        }
                                                    ]}
                                                >
                                                    Nenhuma leitura registrada neste dia.
                                                </Text>
                                            </View>
                                        )}
                                    </>
                                ) : null}
                            </View>
                        )}
                    </>
                ) : (
                    <>
                        <View style={styles.yearNavigation}>
                            <Pressable
                                onPress={() => mudarAno(-1)}
                                style={({ pressed }) => [
                                    styles.navButton,
                                    {
                                        backgroundColor:
                                            theme.colors.surface,
                                        opacity: pressed ? 0.7 : 1
                                    }
                                ]}
                            >
                                <Ionicons
                                    name="chevron-back"
                                    size={22}
                                    color={theme.colors.text}
                                />
                            </Pressable>

                            <View style={styles.yearTitleArea}>
                                <Text
                                    style={[
                                        styles.yearTitle,
                                        {
                                            color: theme.colors.text
                                        }
                                    ]}
                                >
                                    {ano}
                                </Text>

                                <Text
                                    style={[
                                        styles.yearSubtitle,
                                        {
                                            color:
                                                theme.colors.textSecondary
                                        }
                                    ]}
                                >
                                    {diasAtivosAno} dias de leitura
                                </Text>
                            </View>

                            <Pressable
                                onPress={() => mudarAno(1)}
                                style={({ pressed }) => [
                                    styles.navButton,
                                    {
                                        backgroundColor:
                                            theme.colors.surface,
                                        opacity: pressed ? 0.7 : 1
                                    }
                                ]}
                            >
                                <Ionicons
                                    name="chevron-forward"
                                    size={22}
                                    color={theme.colors.text}
                                />
                            </Pressable>
                        </View>

                        <View style={styles.yearGrid}>
                            {resumoMesesAno.map(item => (
                                <Pressable
                                    key={item.indice}
                                    onPress={() => abrirMes(item.indice)}
                                    style={({ pressed }) => [
                                        styles.yearMonthCard,
                                        {
                                            backgroundColor:
                                                theme.colors.surface,
                                            borderColor:
                                                item.dias > 0
                                                    ? theme.colors.primary
                                                    : theme.colors.outline,
                                            opacity: pressed ? 0.72 : 1
                                        }
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.yearMonthName,
                                            {
                                                color: theme.colors.text
                                            }
                                        ]}
                                    >
                                        {item.nome.slice(0, 3)}
                                    </Text>

                                    <Text
                                        style={[
                                            styles.yearMonthValue,
                                            {
                                                color:
                                                    item.dias > 0
                                                        ? theme.colors.primary
                                                        : theme.colors.textSecondary
                                            }
                                        ]}
                                    >
                                        {item.dias}
                                    </Text>

                                    <Text
                                        style={[
                                            styles.yearMonthLabel,
                                            {
                                                color:
                                                    theme.colors.textSecondary
                                            }
                                        ]}
                                    >
                                        dias ativos
                                    </Text>

                                    <Text
                                        style={[
                                            styles.yearMonthPages,
                                            {
                                                color:
                                                    theme.colors.textSecondary
                                            }
                                        ]}
                                    >
                                        {item.paginas} pág
                                    </Text>
                                </Pressable>
                            ))}
                        </View>
                    </>
                )}
            </ScrollView>

            <Portal>
                <Dialog
                    visible={Boolean(erro)}
                    onDismiss={() => setErro('')}
                    style={{
                        backgroundColor:
                            theme.colors.surface
                    }}
                >
                    <Dialog.Title
                        style={{
                            color: theme.colors.text
                        }}
                    >
                        Não foi possível carregar o calendário
                    </Dialog.Title>

                    <Dialog.Content>
                        <Text
                            style={{
                                color:
                                    theme.colors.textSecondary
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

    loading: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center'
    },

    content: {
        paddingHorizontal: 20,
        paddingTop: 12,
        paddingBottom: 70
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

    headerSpace: {
        width: 48
    },

    streakRow: {
        flexDirection: 'row',
        gap: 11,
        marginTop: 22
    },

    streakCard: {
        flex: 1,
        minHeight: 146,
        borderWidth: 1,
        borderRadius: 24,
        padding: 15
    },

    streakIcon: {
        width: 44,
        height: 44,
        borderRadius: 15,
        alignItems: 'center',
        justifyContent: 'center'
    },

    streakValue: {
        fontSize: 29,
        fontWeight: '800',
        marginTop: 12
    },

    streakLabel: {
        fontSize: 11,
        marginTop: 2
    },

    modeSelector: {
        flexDirection: 'row',
        borderRadius: 18,
        padding: 4,
        marginTop: 22
    },

    modeButton: {
        flex: 1,
        height: 40,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center'
    },

    modeText: {
        fontSize: 12,
        fontWeight: '700'
    },

    monthNavigation: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 23,
        marginBottom: 14
    },

    navButton: {
        width: 42,
        height: 42,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center'
    },

    monthTitleArea: {
        alignItems: 'center'
    },

    monthTitle: {
        fontSize: 20,
        fontWeight: '700'
    },

    yearText: {
        fontSize: 11,
        marginTop: 2
    },

    calendarCard: {
        borderWidth: 1,
        borderRadius: 25,
        paddingHorizontal: 10,
        paddingTop: 16,
        paddingBottom: 14
    },

    weekHeader: {
        flexDirection: 'row'
    },

    weekDay: {
        width: `${100 / 7}%`,
        textAlign: 'center',
        fontSize: 10,
        fontWeight: '700'
    },

    calendarGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        marginTop: 11
    },

    dayCell: {
        width: `${100 / 7}%`,
        height: 58,
        alignItems: 'center',
        justifyContent: 'center'
    },

    dayCircle: {
        width: 38,
        height: 38,
        borderRadius: 19,
        alignItems: 'center',
        justifyContent: 'center'
    },

    dayNumber: {
        fontSize: 13,
        fontWeight: '700'
    },

    dayDot: {
        width: 5,
        height: 5,
        borderRadius: 3,
        marginTop: 3
    },

    monthSummary: {
        flexDirection: 'row',
        marginTop: 14
    },

    monthSummaryItem: {
        flex: 1,
        alignItems: 'center'
    },

    monthSummaryValue: {
        fontSize: 20,
        fontWeight: '800'
    },

    monthSummaryValueSmall: {
        fontSize: 14,
        fontWeight: '800',
        marginTop: 4
    },

    monthSummaryLabel: {
        fontSize: 9,
        marginTop: 2
    },

    daySection: {
        marginTop: 29
    },

    daySectionTitle: {
        fontSize: 19,
        fontWeight: '700',
        textTransform: 'capitalize'
    },

    dayLoading: {
        marginTop: 25
    },

    dayStats: {
        flexDirection: 'row',
        gap: 8,
        marginTop: 13
    },

    dayStatCard: {
        flex: 1,
        minHeight: 85,
        borderWidth: 1,
        borderRadius: 18,
        padding: 11
    },

    dayStatValue: {
        fontSize: 20,
        fontWeight: '800'
    },

    dayStatValueSmall: {
        fontSize: 13,
        fontWeight: '800',
        marginTop: 5
    },

    dayStatLabel: {
        fontSize: 9,
        marginTop: 3
    },

    sessions: {
        marginTop: 13
    },

    sessionCard: {
        flexDirection: 'row',
        borderWidth: 1,
        borderRadius: 21,
        padding: 12,
        marginBottom: 10
    },

    sessionCover: {
        width: 52,
        height: 78,
        borderRadius: 7,
        overflow: 'hidden'
    },

    sessionInfo: {
        flex: 1,
        marginLeft: 12
    },

    sessionHeader: {
        flexDirection: 'row'
    },

    sessionTitleArea: {
        flex: 1,
        paddingRight: 7
    },

    sessionTitle: {
        fontSize: 14,
        fontWeight: '700'
    },

    sessionAuthor: {
        fontSize: 10,
        marginTop: 2
    },

    sessionTime: {
        fontSize: 9
    },

    sessionBottom: {
        marginTop: 11
    },

    pageBadge: {
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        borderRadius: 9,
        paddingVertical: 4,
        paddingHorizontal: 7
    },

    pageBadgeText: {
        fontSize: 9,
        fontWeight: '600'
    },

    sessionMeta: {
        fontSize: 9,
        marginTop: 6
    },

    emptyDay: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
        borderRadius: 18,
        padding: 14,
        marginTop: 13
    },

    emptyDayText: {
        flex: 1,
        fontSize: 11
    },

    yearNavigation: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 23,
        marginBottom: 16
    },

    yearTitleArea: {
        alignItems: 'center'
    },

    yearTitle: {
        fontSize: 25,
        fontWeight: '800'
    },

    yearSubtitle: {
        fontSize: 10,
        marginTop: 2
    },

    yearGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        gap: 10
    },

    yearMonthCard: {
        width: '31%',
        minHeight: 125,
        borderWidth: 1,
        borderRadius: 20,
        padding: 12
    },

    yearMonthName: {
        fontSize: 13,
        fontWeight: '700'
    },

    yearMonthValue: {
        fontSize: 25,
        fontWeight: '800',
        marginTop: 12
    },

    yearMonthLabel: {
        fontSize: 8,
        marginTop: 1
    },

    yearMonthPages: {
        fontSize: 9,
        marginTop: 8
    }
});