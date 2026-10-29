import React, { useCallback, useMemo, useState } from 'react';
import {
    Pressable,
    ScrollView,
    StyleSheet,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
    ActivityIndicator,
    Button,
    Dialog,
    Portal,
    Text,
    useTheme
} from 'react-native-paper';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';

const filtros = [
    { id: 'todas', label: 'Todas' },
    { id: 'andamento', label: 'Em andamento' },
    { id: 'concluidas', label: 'Concluídas' }
];

const categoriasLoja = [
    {
        id: 'coroa',
        nome: 'Coroas',
        icone: 'ribbon-outline'
    },
    {
        id: 'decoracao',
        nome: 'Decorações',
        icone: 'flower-outline'
    }
];

export default function ConquistasScreen({ navigation }) {
    const theme = useTheme();
    const { token } = useAuth();

    const [dados, setDados] = useState(null);
    const [filtro, setFiltro] = useState('todas');
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState('');
    const [novasConquistas, setNovasConquistas] = useState([]);

    const [loja, setLoja] = useState(null);
    const [mostrandoLoja, setMostrandoLoja] = useState(false);
    const [categoriaLoja, setCategoriaLoja] = useState('coroa');
    const [processandoItem, setProcessandoItem] = useState(null);
    const [mensagemLoja, setMensagemLoja] = useState('');

    const carregarLoja = useCallback(async () => {
        if (!token) return null;

        const resposta = await api('/conquistas/loja', {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        setLoja(resposta);
        return resposta;
    }, [token]);

    const carregar = useCallback(async () => {
        if (!token) {
            setCarregando(false);
            return;
        }

        try {
            setErro('');
            setCarregando(true);

            const resposta = await api('/conquistas/sincronizar', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            setDados(resposta);

            try {
                await carregarLoja();
            } catch (error) {
                console.warn(
                    'Não foi possível carregar a loja:',
                    error?.message
                );
            }

            if (resposta.novasConquistas?.length) {
                setNovasConquistas(resposta.novasConquistas);
            }
        } catch (error) {
            setErro(
                error?.message ||
                'Não foi possível carregar suas conquistas.'
            );
        } finally {
            setCarregando(false);
        }
    }, [token, carregarLoja]);

    useFocusEffect(
        useCallback(() => {
            carregar();
        }, [carregar])
    );

    async function comprarRecompensa(item) {
        if (processandoItem !== null) return;

        setProcessandoItem(item.id);

        try {
            await api('/conquistas/loja/comprar', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    itemId: item.id
                })
            });

            const atualizada = await carregarLoja();

            setDados(anterior =>
                anterior
                    ? {
                        ...anterior,
                        saldoTokens: atualizada.saldoTokens
                    }
                    : anterior
            );

            setMensagemLoja(
                `${item.nome} desbloqueada!`
            );
        } catch (error) {
            setErro(
                error?.mensagem ||
                error?.message ||
                'Não foi possível resgatar esta recompensa.'
            );

            try {
                await carregarLoja();
            } catch { }
        } finally {
            setProcessandoItem(null);
        }
    }

    async function equiparRecompensa(item) {
        if (processandoItem !== null) return;

        setProcessandoItem(item.id);

        try {
            await api('/conquistas/loja/equipar', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    itemId: item.id
                })
            });

            await carregarLoja();
            setMensagemLoja(`${item.nome} equipada!`);
        } catch (error) {
            setErro(
                error?.mensagem ||
                error?.message ||
                'Não foi possível equipar esta recompensa.'
            );
        } finally {
            setProcessandoItem(null);
        }
    }

    const conquistasFiltradas = useMemo(() => {
        const lista = dados?.conquistas || [];

        if (filtro === 'andamento') {
            return lista.filter(item => !item.desbloqueada);
        }

        if (filtro === 'concluidas') {
            return lista.filter(item => item.desbloqueada);
        }

        return lista;
    }, [dados, filtro]);

    const itensLoja = useMemo(() => {
        const itens = Array.isArray(loja?.itens)
            ? loja.itens
            : [];

        return itens.filter(item => {
            const tipo = String(item.tipo || '').toLowerCase();

            if (categoriaLoja === 'coroa') {
                return tipo === 'coroa';
            }

            return tipo === 'decoracao';
        });
    }, [loja, categoriaLoja]);

    const coroaAtiva = useMemo(() => {
        return (loja?.itens || []).find(item =>
            item.tipo === 'coroa' && item.equipado
        );
    }, [loja]);

    function formatarData(valor) {
        if (!valor) return '';

        const data = new Date(valor);

        if (Number.isNaN(data.getTime())) return '';

        return data.toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    }

    function formatarProgresso(conquista) {
        const progresso = Math.min(
            Number(conquista.progresso) || 0,
            Number(conquista.meta) || 0
        );

        const meta = Number(conquista.meta) || 0;

        const unidades = {
            total_sessoes: 'sessões',
            paginas_lidas: 'páginas',
            dias_ativos: 'dias',
            melhor_ofensiva: 'dias',
            livros_concluidos: 'livros',
            max_sessao_minutos: 'min',
            tempo_total_minutos: 'min'
        };

        return `${progresso} / ${meta} ${unidades[conquista.criterio] || ''}`;
    }

    function porcentagem(conquista) {
        const meta = Number(conquista.meta) || 0;

        if (meta <= 0) return 0;

        return Math.min(
            ((Number(conquista.progresso) || 0) / meta) * 100,
            100
        );
    }

    function totalTokensNovos() {
        return novasConquistas.reduce(
            (total, item) =>
                total + Number(item.recompensaTokens || 0),
            0
        );
    }

    function renderConquista(conquista) {
        const concluida = conquista.desbloqueada;
        const progresso = porcentagem(conquista);

        return (
            <View
                key={String(conquista.id)}
                style={[
                    styles.card,
                    {
                        backgroundColor: theme.colors.surface,
                        borderColor: concluida
                            ? theme.colors.primary
                            : theme.colors.outline
                    }
                ]}
            >
                <View style={styles.cardTop}>
                    <View
                        style={[
                            styles.iconBox,
                            {
                                backgroundColor: concluida
                                    ? theme.colors.surfaceVariant
                                    : theme.colors.background
                            }
                        ]}
                    >
                        <Ionicons
                            name={conquista.icone || 'trophy-outline'}
                            size={28}
                            color={concluida
                                ? theme.colors.primary
                                : theme.colors.textSecondary}
                        />
                    </View>

                    <View style={styles.cardText}>
                        <View style={styles.nameRow}>
                            <Text
                                style={[
                                    styles.cardName,
                                    { color: theme.colors.text }
                                ]}
                            >
                                {conquista.nome}
                            </Text>

                            {concluida && (
                                <Ionicons
                                    name="checkmark-circle"
                                    size={19}
                                    color={theme.colors.primary}
                                />
                            )}
                        </View>

                        <Text
                            style={[
                                styles.description,
                                {
                                    color: theme.colors.textSecondary
                                }
                            ]}
                        >
                            {conquista.descricao}
                        </Text>
                    </View>
                </View>

                <View style={styles.progressHeader}>
                    <Text
                        style={[
                            styles.progressText,
                            { color: theme.colors.textSecondary }
                        ]}
                    >
                        {concluida
                            ? `Concluída em ${formatarData(conquista.desbloqueadaEm)}`
                            : formatarProgresso(conquista)}
                    </Text>

                    <View
                        style={[
                            styles.reward,
                            {
                                backgroundColor:
                                    theme.colors.surfaceVariant
                            }
                        ]}
                    >
                        <MaterialCommunityIcons
                            name="crown-outline"
                            size={15}
                            color={theme.colors.secondary}
                        />
                        <Text
                            style={[
                                styles.rewardText,
                                { color: theme.colors.text }
                            ]}
                        >
                            +{conquista.recompensaTokens}
                        </Text>
                    </View>
                </View>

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
                                width: `${progresso}%`,
                                backgroundColor: concluida
                                    ? theme.colors.secondary
                                    : theme.colors.primary
                            }
                        ]}
                    />
                </View>
            </View>
        );
    }

    function renderRecompensa(item) {
        const ehCoroa = item.tipo === 'coroa';
        const adquirido = Boolean(item.adquirido);
        const equipado = ehCoroa && Boolean(item.equipado);
        const ocupado = processandoItem !== null;
        const saldo = Number(loja?.saldoTokens) || 0;
        const preco = Number(item.preco) || 0;
        const quantidade = Number(item.quantidade) || 0;
        const semSaldo = saldo < preco;

        let textoBotao = 'Resgatar';

        if (ehCoroa && equipado) {
            textoBotao = 'Equipada';
        } else if (ehCoroa && adquirido) {
            textoBotao = 'Equipar';
        } else if (!ehCoroa) {
            textoBotao = semSaldo
                ? 'Sem saldo'
                : 'Comprar';
        } else if (semSaldo) {
            textoBotao = 'Sem saldo';
        }

        return (
            <View
                key={String(item.id)}
                style={[
                    styles.itemLoja,
                    {
                        backgroundColor: theme.colors.surface,
                        borderColor: equipado
                            ? theme.colors.primary
                            : theme.colors.outline
                    }
                ]}
            >
                <View
                    style={[
                        styles.itemLojaIcone,
                        {
                            backgroundColor:
                                theme.colors.surfaceVariant
                        }
                    ]}
                >
                    {ehCoroa ? (
                        <MaterialCommunityIcons
                            name="crown-outline"
                            size={29}
                            color={theme.colors.primary}
                        />
                    ) : (
                        <Ionicons
                            name={item.icone || 'flower-outline'}
                            size={28}
                            color={theme.colors.primary}
                        />
                    )}
                </View>

                <View style={styles.itemLojaInformacoes}>
                    <Text
                        style={[
                            styles.itemLojaNome,
                            { color: theme.colors.text }
                        ]}
                    >
                        {item.nome}
                    </Text>

                    <Text
                        style={[
                            styles.itemLojaDescricao,
                            {
                                color: theme.colors.textSecondary
                            }
                        ]}
                    >
                        {item.descricao}
                    </Text>

                    <Text
                        style={[
                            styles.itemLojaPreco,
                            { color: theme.colors.primary }
                        ]}
                    >
                        {ehCoroa && adquirido
                            ? 'Desbloqueada'
                            : `${preco} tokens`}
                    </Text>

                    {!ehCoroa && (
                        <Text
                            style={[
                                styles.itemLojaPreco,
                                {
                                    color:
                                        theme.colors.textSecondary
                                }
                            ]}
                        >
                            Você possui: {quantidade}
                        </Text>
                    )}
                </View>

                <Button
                    compact
                    mode={equipado ? 'outlined' : 'contained'}
                    disabled={
                        ocupado ||
                        (ehCoroa && equipado) ||
                        ((!ehCoroa || !adquirido) && semSaldo)
                    }
                    loading={
                        Number(processandoItem) === Number(item.id)
                    }
                    onPress={() => {
                        if (!ehCoroa) {
                            comprarRecompensa(item);
                        } else if (!adquirido) {
                            comprarRecompensa(item);
                        } else {
                            equiparRecompensa(item);
                        }
                    }}
                    labelStyle={styles.itemLojaBotaoTexto}
                >
                    {textoBotao}
                </Button>
            </View>
        );
    }

    if (carregando && !dados) {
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
                        style={[
                            styles.headerButton,
                            {
                                backgroundColor:
                                    theme.colors.surface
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
                            { color: theme.colors.text }
                        ]}
                    >
                        Conquistas
                    </Text>

                    <View style={styles.headerSpace} />
                </View>

                <View
                    style={[
                        styles.hero,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.outline
                        }
                    ]}
                >
                    <View
                        style={[
                            styles.heroCrown,
                            {
                                backgroundColor:
                                    theme.colors.surfaceVariant
                            }
                        ]}
                    >
                        <MaterialCommunityIcons
                            name="crown-outline"
                            size={34}
                            color={theme.colors.secondary}
                        />
                    </View>

                    <View style={styles.heroText}>
                        <Text
                            style={[
                                styles.balanceLabel,
                                {
                                    color: theme.colors.textSecondary
                                }
                            ]}
                        >
                            SEUS TOKENS
                        </Text>

                        <Text
                            style={[
                                styles.balance,
                                { color: theme.colors.text }
                            ]}
                        >
                            {loja?.saldoTokens ?? dados?.saldoTokens ?? 0}
                        </Text>

                        <Text
                            style={[
                                styles.heroDescription,
                                {
                                    color: theme.colors.textSecondary
                                }
                            ]}
                        >
                            Conquiste tokens lendo e personalize seu perfil e suas prateleiras.
                        </Text>
                    </View>
                </View>

                <Pressable
                    onPress={() =>
                        setMostrandoLoja(valor => !valor)
                    }
                    style={[
                        styles.lojaToggle,
                        {
                            backgroundColor:
                                theme.colors.primary
                        }
                    ]}
                >
                    <Ionicons
                        name="storefront-outline"
                        size={22}
                        color={theme.colors.onPrimary}
                    />

                    <Text
                        style={[
                            styles.lojaToggleTexto,
                            {
                                color: theme.colors.onPrimary
                            }
                        ]}
                    >
                        {mostrandoLoja
                            ? 'Fechar loja'
                            : 'Loja de Recompensas'}
                    </Text>

                    <Ionicons
                        name={mostrandoLoja
                            ? 'chevron-up'
                            : 'chevron-down'}
                        size={18}
                        color={theme.colors.onPrimary}
                    />
                </Pressable>

                {mostrandoLoja && (
                    <View style={styles.lojaArea}>
                        <Text
                            style={[
                                styles.lojaTitulo,
                                { color: theme.colors.text }
                            ]}
                        >
                            Loja de Recompensas
                        </Text>

                        <Text
                            style={[
                                styles.lojaSubtitulo,
                                {
                                    color: theme.colors.textSecondary
                                }
                            ]}
                        >
                            Escolha a categoria de recompensas que deseja explorar.
                        </Text>

                        <View style={styles.categoriasRow}>
                            {categoriasLoja.map(categoria => {
                                const ativa =
                                    categoriaLoja === categoria.id;

                                return (
                                    <Pressable
                                        key={categoria.id}
                                        onPress={() =>
                                            setCategoriaLoja(categoria.id)
                                        }
                                        style={[
                                            styles.categoriaBotao,
                                            {
                                                backgroundColor: ativa
                                                    ? theme.colors.primary
                                                    : theme.colors.surfaceVariant
                                            }
                                        ]}
                                    >
                                        <Ionicons
                                            name={categoria.icone}
                                            size={17}
                                            color={ativa
                                                ? theme.colors.onPrimary
                                                : theme.colors.textSecondary}
                                        />

                                        <Text
                                            style={[
                                                styles.categoriaTexto,
                                                {
                                                    color: ativa
                                                        ? theme.colors.onPrimary
                                                        : theme.colors.text
                                                }
                                            ]}
                                        >
                                            {categoria.nome}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </View>

                        <View
                            style={[
                                styles.categoriaDescricao,
                                {
                                    backgroundColor:
                                        theme.colors.surfaceVariant
                                }
                            ]}
                        >
                            <Ionicons
                                name={categoriaLoja === 'coroa'
                                    ? 'ribbon-outline'
                                    : 'flower-outline'}
                                size={22}
                                color={theme.colors.primary}
                            />

                            <View style={styles.categoriaDescricaoTexto}>
                                <Text
                                    style={[
                                        styles.categoriaDescricaoTitulo,
                                        { color: theme.colors.text }
                                    ]}
                                >
                                    {categoriaLoja === 'coroa'
                                        ? 'Coroas colecionáveis'
                                        : 'Decorações de prateleira'}
                                </Text>

                                <Text
                                    style={[
                                        styles.categoriaDescricaoSubtitulo,
                                        {
                                            color: theme.colors.textSecondary
                                        }
                                    ]}
                                >
                                    {categoriaLoja === 'coroa'
                                        ? 'Personalize sua foto de perfil com uma coroa especial.'
                                        : 'Adquira enfeites e coloque-os nas prateleiras da sua biblioteca.'}
                                </Text>
                            </View>
                        </View>

                        {itensLoja.map(renderRecompensa)}

                        {!!loja && itensLoja.length === 0 && (
                            <Text
                                style={[
                                    styles.mensagemVazia,
                                    {
                                        color:
                                            theme.colors.textSecondary
                                    }
                                ]}
                            >
                                Nenhuma recompensa disponível nesta categoria.
                            </Text>
                        )}

                        {!loja && (
                            <Button
                                mode="outlined"
                                onPress={() =>
                                    carregarLoja().catch(error =>
                                        setErro(error?.message ||
                                            'Não foi possível carregar a loja.')
                                    )
                                }
                            >
                                Carregar recompensas
                            </Button>
                        )}

                        {categoriaLoja === 'coroa' && coroaAtiva && (
                            <Text
                                style={[
                                    styles.coroaAtiva,
                                    { color: theme.colors.primary }
                                ]}
                            >
                                Coroa ativa: {coroaAtiva.nome}
                            </Text>
                        )}

                        {categoriaLoja === 'decoracao' && (
                            <Text
                                style={[
                                    styles.avisoDecoracoes,
                                    {
                                        color:
                                            theme.colors.textSecondary
                                    }
                                ]}
                            >
                                Para colocar uma decoração adquirida, entre em Biblioteca, abra Arrumar Estante e toque em Decorar.
                            </Text>
                        )}
                    </View>
                )}

                <View style={styles.generalProgress}>
                    <View style={styles.generalProgressHeader}>
                        <Text
                            style={[
                                styles.sectionTitle,
                                { color: theme.colors.text }
                            ]}
                        >
                            Seu progresso
                        </Text>

                        <Text
                            style={[
                                styles.generalProgressValue,
                                { color: theme.colors.primary }
                            ]}
                        >
                            {dados?.desbloqueadas || 0} de {dados?.totalConquistas || 0}
                        </Text>
                    </View>

                    <View
                        style={[
                            styles.generalTrack,
                            {
                                backgroundColor:
                                    theme.colors.surfaceVariant
                            }
                        ]}
                    >
                        <View
                            style={[
                                styles.generalFill,
                                {
                                    width: dados?.totalConquistas > 0
                                        ? `${Math.min((dados.desbloqueadas / dados.totalConquistas) * 100, 100)}%`
                                        : '0%',
                                    backgroundColor:
                                        theme.colors.primary
                                }
                            ]}
                        />
                    </View>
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
                                onPress={() =>
                                    setFiltro(item.id)
                                }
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

                <View style={styles.cards}>
                    {conquistasFiltradas.map(renderConquista)}
                </View>
            </ScrollView>

            <Portal>
                <Dialog
                    visible={Boolean(mensagemLoja)}
                    onDismiss={() => setMensagemLoja('')}
                    style={{
                        backgroundColor: theme.colors.surface
                    }}
                >
                    <Dialog.Title
                        style={{ color: theme.colors.text }}
                    >
                        Recompensa Crownly
                    </Dialog.Title>

                    <Dialog.Content>
                        <View style={styles.unlockCrown}>
                            <MaterialCommunityIcons
                                name="crown"
                                size={42}
                                color={theme.colors.primary}
                            />
                        </View>

                        <Text
                            style={[
                                styles.dialogText,
                                { color: theme.colors.text }
                            ]}
                        >
                            {mensagemLoja}
                        </Text>
                    </Dialog.Content>

                    <Dialog.Actions>
                        <Button
                            onPress={() => setMensagemLoja('')}
                        >
                            Continuar
                        </Button>
                    </Dialog.Actions>
                </Dialog>

                <Dialog
                    visible={novasConquistas.length > 0}
                    onDismiss={() => setNovasConquistas([])}
                    style={{
                        backgroundColor: theme.colors.surface
                    }}
                >
                    <Dialog.Title
                        style={{ color: theme.colors.text }}
                    >
                        Novas conquistas
                    </Dialog.Title>

                    <Dialog.Content>
                        <View style={styles.unlockCrown}>
                            <MaterialCommunityIcons
                                name="crown"
                                size={38}
                                color={theme.colors.secondary}
                            />
                        </View>

                        {novasConquistas.map(item => (
                            <View
                                key={String(item.id)}
                                style={styles.unlockItem}
                            >
                                <Ionicons
                                    name={item.icone || 'trophy-outline'}
                                    size={20}
                                    color={theme.colors.primary}
                                />

                                <View style={styles.unlockText}>
                                    <Text
                                        style={[
                                            styles.unlockName,
                                            { color: theme.colors.text }
                                        ]}
                                    >
                                        {item.nome}
                                    </Text>

                                    <Text
                                        style={[
                                            styles.unlockReward,
                                            {
                                                color:
                                                    theme.colors.textSecondary
                                            }
                                        ]}
                                    >
                                        +{item.recompensaTokens} tokens
                                    </Text>
                                </View>
                            </View>
                        ))}

                        <Text
                            style={[
                                styles.totalReward,
                                { color: theme.colors.primary }
                            ]}
                        >
                            Total recebido: {totalTokensNovos()} tokens
                        </Text>
                    </Dialog.Content>

                    <Dialog.Actions>
                        <Button
                            onPress={() =>
                                setNovasConquistas([])
                            }
                        >
                            Continuar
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
    loading: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center'
    },
    content: {
        paddingHorizontal: 20,
        paddingTop: 15,
        paddingBottom: 100
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 20
    },
    headerButton: {
        width: 48,
        height: 48,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center'
    },
    headerSpace: {
        width: 48
    },
    title: {
        fontWeight: '700'
    },
    hero: {
        borderWidth: 1,
        borderRadius: 24,
        padding: 19,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 15
    },
    heroCrown: {
        width: 68,
        height: 68,
        borderRadius: 23,
        alignItems: 'center',
        justifyContent: 'center'
    },
    heroText: {
        flex: 1,
        gap: 3
    },
    balanceLabel: {
        fontSize: 10,
        fontWeight: '700',
        letterSpacing: 1
    },
    balance: {
        fontSize: 29,
        fontWeight: '800'
    },
    heroDescription: {
        fontSize: 11,
        lineHeight: 16
    },
    lojaToggle: {
        marginTop: 17,
        paddingVertical: 15,
        paddingHorizontal: 18,
        borderRadius: 18,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10
    },
    lojaToggleTexto: {
        fontSize: 14,
        fontWeight: '700'
    },
    lojaArea: {
        marginTop: 20,
        gap: 12
    },
    lojaTitulo: {
        fontSize: 19,
        fontWeight: '700'
    },
    lojaSubtitulo: {
        fontSize: 12,
        lineHeight: 18,
        marginBottom: 3
    },
    categoriasRow: {
        flexDirection: 'row',
        gap: 9
    },
    categoriaBotao: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        paddingHorizontal: 8,
        paddingVertical: 13,
        borderRadius: 16
    },
    categoriaTexto: {
        fontSize: 12,
        fontWeight: '700'
    },
    categoriaDescricao: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 13,
        padding: 13,
        borderRadius: 16
    },
    categoriaDescricaoTexto: {
        flex: 1,
        gap: 4
    },
    categoriaDescricaoTitulo: {
        fontSize: 13,
        fontWeight: '700'
    },
    categoriaDescricaoSubtitulo: {
        fontSize: 11,
        lineHeight: 16
    },
    itemLoja: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 12,
        gap: 10,
        borderWidth: 1,
        borderRadius: 19
    },
    itemLojaIcone: {
        width: 49,
        height: 49,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center'
    },
    itemLojaInformacoes: {
        flex: 1,
        gap: 4
    },
    itemLojaNome: {
        fontSize: 13,
        fontWeight: '700'
    },
    itemLojaDescricao: {
        fontSize: 10,
        lineHeight: 15
    },
    itemLojaPreco: {
        fontSize: 11,
        fontWeight: '700'
    },
    itemLojaBotaoTexto: {
        fontSize: 10,
        marginHorizontal: 7
    },
    mensagemVazia: {
        textAlign: 'center',
        paddingVertical: 15,
        fontSize: 12
    },
    coroaAtiva: {
        textAlign: 'center',
        fontWeight: '700',
        fontSize: 12,
        marginTop: 6
    },
    avisoDecoracoes: {
        textAlign: 'center',
        fontSize: 11,
        lineHeight: 17,
        marginTop: 5
    },
    generalProgress: {
        marginTop: 27,
        gap: 11
    },
    generalProgressHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center'
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '700'
    },
    generalProgressValue: {
        fontSize: 13,
        fontWeight: '700'
    },
    generalTrack: {
        width: '100%',
        height: 10,
        borderRadius: 10,
        overflow: 'hidden'
    },
    generalFill: {
        height: '100%',
        borderRadius: 10
    },
    filters: {
        flexDirection: 'row',
        gap: 8,
        paddingVertical: 20
    },
    filter: {
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 14
    },
    filterText: {
        fontSize: 12,
        fontWeight: '700'
    },
    cards: {
        gap: 13
    },
    card: {
        borderWidth: 1,
        borderRadius: 20,
        padding: 15,
        gap: 13
    },
    cardTop: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12
    },
    iconBox: {
        width: 52,
        height: 52,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center'
    },
    cardText: {
        flex: 1,
        gap: 6
    },
    nameRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6
    },
    cardName: {
        flexShrink: 1,
        fontSize: 14,
        fontWeight: '700'
    },
    description: {
        fontSize: 11,
        lineHeight: 17
    },
    progressHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 8
    },
    progressText: {
        flex: 1,
        fontSize: 11
    },
    reward: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 9,
        paddingVertical: 6,
        borderRadius: 12
    },
    rewardText: {
        fontSize: 11,
        fontWeight: '700'
    },
    progressTrack: {
        height: 8,
        borderRadius: 8,
        overflow: 'hidden'
    },
    progressFill: {
        height: '100%',
        borderRadius: 8
    },
    dialogText: {
        textAlign: 'center'
    },
    unlockCrown: {
        alignItems: 'center',
        marginBottom: 14
    },
    unlockItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 12
    },
    unlockText: {
        flex: 1,
        gap: 3
    },
    unlockName: {
        fontSize: 13,
        fontWeight: '700'
    },
    unlockReward: {
        fontSize: 11
    },
    totalReward: {
        textAlign: 'center',
        fontSize: 13,
        fontWeight: '700',
        marginTop: 12
    }
});