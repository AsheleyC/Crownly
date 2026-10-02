import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Text, useTheme } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';

import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';

const meses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const semanas = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

export default function CalendarioLeituraScreen({ navigation }) {
    const theme = useTheme();
    const { token } = useAuth();

    const hoje = new Date();

    const [ano, setAno] = useState(hoje.getFullYear());
    const [mes, setMes] = useState(hoje.getMonth());
    const [periodo, setPeriodo] = useState('semana');
    const [diaReferencia, setDiaReferencia] = useState(new Date());
    const [dias, setDias] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState('');

    useEffect(() => {
        carregarAno();
    }, [ano, token]);

    async function carregarAno() {
        try {
            setErro('');
            setCarregando(true);

            const dados = await api(`/perfil/calendario?ano=${ano}`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            setDias(dados.dias || []);
        } catch (error) {
            setErro(error.message);
        } finally {
            setCarregando(false);
        }
    }

    function chaveData(data) {
        const a = data.getFullYear();
        const m = String(data.getMonth() + 1).padStart(2, '0');
        const d = String(data.getDate()).padStart(2, '0');

        return `${a}-${m}-${d}`;
    }

    const mapaDias = useMemo(() => {
        const mapa = {};

        dias.forEach(item => {
            mapa[item.data] = item;
        });

        return mapa;
    }, [dias]);

    const calendario = useMemo(() => {
        const primeiroDia = new Date(ano, mes, 1);
        const quantidade = new Date(ano, mes + 1, 0).getDate();
        const inicio = primeiroDia.getDay();

        const itens = [];

        for (let i = 0; i < inicio; i++) {
            itens.push(null);
        }

        for (let dia = 1; dia <= quantidade; dia++) {
            itens.push(new Date(ano, mes, dia));
        }

        while (itens.length % 7 !== 0) {
            itens.push(null);
        }

        return itens;
    }, [ano, mes]);

    const resumo = useMemo(() => {
        let inicio;
        let fim;

        if (periodo === 'ano') {
            inicio = new Date(ano, 0, 1);
            fim = new Date(ano, 11, 31, 23, 59, 59);
        } else if (periodo === 'mes') {
            inicio = new Date(ano, mes, 1);
            fim = new Date(ano, mes + 1, 0, 23, 59, 59);
        } else {
            const referencia = new Date(diaReferencia);
            inicio = new Date(referencia);
            inicio.setDate(referencia.getDate() - referencia.getDay());
            inicio.setHours(0, 0, 0, 0);

            fim = new Date(inicio);
            fim.setDate(inicio.getDate() + 6);
            fim.setHours(23, 59, 59, 999);
        }

        const selecionados = dias.filter(item => {
            const [a, m, d] = item.data.split('-').map(Number);
            const data = new Date(a, m - 1, d);

            return data >= inicio && data <= fim;
        });

        return selecionados.reduce(
            (acc, item) => {
                acc.diasAtivos++;
                acc.tempoSegundos += Number(item.tempoSegundos) || 0;
                acc.paginas += Number(item.paginas) || 0;

                return acc;
            },
            {
                diasAtivos: 0,
                tempoSegundos: 0,
                paginas: 0
            }
        );
    }, [dias, periodo, ano, mes, diaReferencia]);

    function formatarTempo(segundos) {
        const total = Number(segundos) || 0;
        const horas = Math.floor(total / 3600);
        const minutos = Math.floor((total % 3600) / 60);

        if (!horas) return `${minutos}min`;
        if (!minutos) return `${horas}h`;

        return `${horas}h ${minutos}min`;
    }

    function mudarMes(direcao) {
        let novoMes = mes + direcao;
        let novoAno = ano;

        if (novoMes < 0) {
            novoMes = 11;
            novoAno--;
        }

        if (novoMes > 11) {
            novoMes = 0;
            novoAno++;
        }

        setMes(novoMes);
        setAno(novoAno);

        const data = new Date(novoAno, novoMes, 1);
        setDiaReferencia(data);
    }

    function selecionarDia(data) {
        setDiaReferencia(data);
    }

    function ehHoje(data) {
        return data && chaveData(data) === chaveData(hoje);
    }

    function estaSelecionado(data) {
        return data && chaveData(data) === chaveData(diaReferencia);
    }

    function houveLeitura(data) {
        return Boolean(mapaDias[chaveData(data)]);
    }

    function renderDia(data, index) {
        if (!data) {
            return <View key={`vazio-${index}`} style={styles.dayCell} />;
        }

        const leu = houveLeitura(data);
        const hojeMesmo = ehHoje(data);
        const selecionado = estaSelecionado(data);

        return (
            <Pressable key={chaveData(data)} onPress={() => selecionarDia(data)} style={styles.dayCell}>
                <View
                    style={[
                        styles.dayCircle,
                        leu && {
                            backgroundColor: theme.colors.primary
                        },
                        hojeMesmo && {
                            borderWidth: 2,
                            borderColor: theme.colors.secondary
                        },
                        selecionado && !leu && {
                            backgroundColor: theme.colors.surfaceVariant
                        }
                    ]}
                >
                    <Text
                        style={[
                            styles.dayText,
                            {
                                color: leu ? theme.colors.onPrimary : theme.colors.text
                            }
                        ]}
                    >
                        {data.getDate()}
                    </Text>
                </View>
            </Pressable>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
                <View style={styles.header}>
                    <Pressable onPress={() => navigation.goBack()} style={[styles.backButton, { backgroundColor: theme.colors.surface }]}>
                        <Ionicons name="chevron-back" size={28} color={theme.colors.text} />
                    </Pressable>

                    <Text variant="headlineSmall" style={[styles.title, { color: theme.colors.text }]}>
                        Calendário de leitura
                    </Text>

                    <View style={styles.headerSpace} />
                </View>

                <View style={[styles.periodSelector, { backgroundColor: theme.colors.surface }]}>
                    {[
                        ['semana', 'Semana'],
                        ['mes', 'Mês'],
                        ['ano', 'Ano']
                    ].map(([id, nome]) => {
                        const ativo = periodo === id;

                        return (
                            <Pressable
                                key={id}
                                onPress={() => setPeriodo(id)}
                                style={[
                                    styles.periodButton,
                                    ativo && {
                                        backgroundColor: theme.colors.surfaceVariant
                                    }
                                ]}
                            >
                                <Text
                                    style={{
                                        color: ativo ? theme.colors.text : theme.colors.textSecondary,
                                        fontWeight: ativo ? '700' : '500'
                                    }}
                                >
                                    {nome}
                                </Text>
                            </Pressable>
                        );
                    })}
                </View>

                <View style={styles.summary}>
                    <View style={styles.summaryItem}>
                        <View style={[styles.summaryIcon, { backgroundColor: theme.colors.surfaceVariant }]}>
                            <Ionicons name="calendar-outline" size={24} color={theme.colors.primary} />
                        </View>

                        <Text style={[styles.summaryValue, { color: theme.colors.text }]}>
                            {resumo.diasAtivos}
                        </Text>

                        <Text style={[styles.summaryLabel, { color: theme.colors.textSecondary }]}>
                            Dias ativos
                        </Text>
                    </View>

                    <View style={styles.summaryItem}>
                        <View style={[styles.summaryIcon, { backgroundColor: theme.colors.surfaceVariant }]}>
                            <Ionicons name="time-outline" size={24} color={theme.colors.primary} />
                        </View>

                        <Text style={[styles.summaryValueSmall, { color: theme.colors.text }]}>
                            {formatarTempo(resumo.tempoSegundos)}
                        </Text>

                        <Text style={[styles.summaryLabel, { color: theme.colors.textSecondary }]}>
                            Tempo de leitura
                        </Text>
                    </View>

                    <View style={styles.summaryItem}>
                        <View style={[styles.summaryIcon, { backgroundColor: theme.colors.surfaceVariant }]}>
                            <Ionicons name="book-outline" size={24} color={theme.colors.primary} />
                        </View>

                        <Text style={[styles.summaryValue, { color: theme.colors.text }]}>
                            {resumo.paginas}
                        </Text>

                        <Text style={[styles.summaryLabel, { color: theme.colors.textSecondary }]}>
                            Páginas lidas
                        </Text>
                    </View>
                </View>

                <View style={[styles.calendarCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outline }]}>
                    <View style={styles.monthHeader}>
                        <Text variant="headlineSmall" style={[styles.monthTitle, { color: theme.colors.text }]}>
                            {meses[mes]} {ano}
                        </Text>

                        <View style={styles.monthButtons}>
                            <Pressable onPress={() => mudarMes(-1)} style={styles.monthButton}>
                                <Ionicons name="chevron-back" size={25} color={theme.colors.textSecondary} />
                            </Pressable>

                            <Pressable onPress={() => mudarMes(1)} style={styles.monthButton}>
                                <Ionicons name="chevron-forward" size={25} color={theme.colors.textSecondary} />
                            </Pressable>
                        </View>
                    </View>

                    {carregando ? (
                        <View style={styles.loading}>
                            <ActivityIndicator size="large" color={theme.colors.primary} />
                        </View>
                    ) : (
                        <>
                            <View style={styles.weekHeader}>
                                {semanas.map((dia, index) => (
                                    <View key={`${dia}-${index}`} style={styles.weekCell}>
                                        <Text style={[styles.weekText, { color: theme.colors.textSecondary }]}>
                                            {dia}
                                        </Text>
                                    </View>
                                ))}
                            </View>

                            <View style={styles.daysGrid}>
                                {calendario.map(renderDia)}
                            </View>
                        </>
                    )}

                    {!!erro && (
                        <Text style={[styles.errorText, { color: theme.colors.error }]}>
                            {erro}
                        </Text>
                    )}

                    <View style={[styles.legend, { borderTopColor: theme.colors.outline }]}>
                        <View style={styles.legendItem}>
                            <View style={[styles.legendFilled, { backgroundColor: theme.colors.primary }]} />

                            <Text style={[styles.legendText, { color: theme.colors.textSecondary }]}>
                                Leu
                            </Text>
                        </View>

                        <View style={styles.legendItem}>
                            <View style={[styles.legendToday, { borderColor: theme.colors.secondary }]} />

                            <Text style={[styles.legendText, { color: theme.colors.textSecondary }]}>
                                Hoje
                            </Text>
                        </View>
                    </View>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1
    },

    content: {
        paddingHorizontal: 22,
        paddingTop: 15,
        paddingBottom: 70
    },

    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between'
    },

    backButton: {
        width: 48,
        height: 48,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center'
    },

    title: {
        fontWeight: '700'
    },

    headerSpace: {
        width: 48
    },

    periodSelector: {
        flexDirection: 'row',
        borderRadius: 22,
        padding: 5,
        marginTop: 28
    },

    periodButton: {
        flex: 1,
        height: 48,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center'
    },

    summary: {
        flexDirection: 'row',
        marginTop: 30
    },

    summaryItem: {
        flex: 1,
        alignItems: 'center'
    },

    summaryIcon: {
        width: 55,
        height: 55,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center'
    },

    summaryValue: {
        fontSize: 25,
        fontWeight: '800',
        marginTop: 11
    },

    summaryValueSmall: {
        fontSize: 18,
        fontWeight: '800',
        marginTop: 15
    },

    summaryLabel: {
        fontSize: 11,
        textAlign: 'center',
        marginTop: 3
    },

    calendarCard: {
        borderWidth: 1,
        borderRadius: 26,
        padding: 18,
        marginTop: 34
    },

    monthHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between'
    },

    monthTitle: {
        fontWeight: '700'
    },

    monthButtons: {
        flexDirection: 'row',
        gap: 4
    },

    monthButton: {
        width: 38,
        height: 38,
        alignItems: 'center',
        justifyContent: 'center'
    },

    loading: {
        paddingVertical: 80
    },

    weekHeader: {
        flexDirection: 'row',
        marginTop: 25
    },

    weekCell: {
        width: '14.285%',
        alignItems: 'center'
    },

    weekText: {
        fontSize: 12,
        fontWeight: '700'
    },

    daysGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        marginTop: 12
    },

    dayCell: {
        width: '14.285%',
        aspectRatio: 1,
        alignItems: 'center',
        justifyContent: 'center'
    },

    dayCircle: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center'
    },

    dayText: {
        fontSize: 14,
        fontWeight: '700'
    },

    errorText: {
        textAlign: 'center',
        marginTop: 15
    },

    legend: {
        borderTopWidth: StyleSheet.hairlineWidth,
        flexDirection: 'row',
        justifyContent: 'center',
        gap: 30,
        marginTop: 20,
        paddingTop: 18
    },

    legendItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8
    },

    legendFilled: {
        width: 20,
        height: 20,
        borderRadius: 10
    },

    legendToday: {
        width: 20,
        height: 20,
        borderRadius: 10,
        borderWidth: 2
    },

    legendText: {
        fontSize: 12,
        fontWeight: '600'
    }
});