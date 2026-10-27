import React, { useCallback, useState } from 'react';
import {
    Pressable,
    ScrollView,
    StyleSheet,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
    ActivityIndicator,
    Avatar,
    Button,
    Dialog,
    Menu,
    Portal,
    Text,
    useTheme
} from 'react-native-paper';
import {
    Ionicons,
    MaterialCommunityIcons
} from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';

const CORES_COROAS = {
    1: {
        principal: '#AE88D8',
        clara: '#F0E5FA'
    },
    2: {
        principal: '#7E91D6',
        clara: '#E4EAFC'
    },
    3: {
        principal: '#D1A44E',
        clara: '#FBF0D6'
    }
};

export default function PerfilScreen({ navigation }) {
    const theme = useTheme();
    const { usuario, token } = useAuth();

    const [menuAberto, setMenuAberto] = useState(false);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState('');
    const [novasConquistas, setNovasConquistas] = useState([]);
    const [coroaEquipada, setCoroaEquipada] = useState(null);

    const [estatisticas, setEstatisticas] = useState({
        livrosFinalizados: 0,
        totalSessoes: 0,
        tempoTotalSegundos: 0,
        paginasLidas: 0,
        ofensivaAtual: 0
    });

    const [gamificacao, setGamificacao] = useState({
        saldoTokens: 0,
        desbloqueadas: 0,
        totalConquistas: 0
    });

    useFocusEffect(
        useCallback(() => {
            let ativo = true;

            async function carregar() {
                if (!token) {
                    setCarregando(false);
                    return;
                }

                try {
                    setCarregando(true);
                    setErro('');

                    const resultados = await Promise.allSettled([
                        api('/perfil/estatisticas', {
                            headers: {
                                Authorization: `Bearer ${token}`
                            }
                        }),
                        api('/conquistas/sincronizar', {
                            method: 'POST',
                            headers: {
                                Authorization: `Bearer ${token}`
                            }
                        })
                    ]);

                    if (!ativo) return;

                    if (resultados[0].status === 'fulfilled') {
                        setEstatisticas(resultados[0].value);
                    }

                    if (resultados[1].status === 'fulfilled') {
                        const dados = resultados[1].value;

                        setGamificacao({
                            saldoTokens: Number(dados.saldoTokens) || 0,
                            desbloqueadas: Number(dados.desbloqueadas) || 0,
                            totalConquistas: Number(dados.totalConquistas) || 0
                        });

                        if (dados.novasConquistas?.length) {
                            setNovasConquistas(dados.novasConquistas);
                        }
                    }

                    if (
                        resultados[0].status === 'rejected' &&
                        resultados[1].status === 'rejected'
                    ) {
                        setErro(
                            'Não foi possível carregar os dados do perfil.'
                        );
                    }

                    try {
                        const loja = await api('/conquistas/loja', {
                            headers: {
                                Authorization: `Bearer ${token}`
                            }
                        });

                        if (!ativo) return;

                        const itens = Array.isArray(loja?.itens)
                            ? loja.itens
                            : [];

                        const equipada = itens.find(item =>
                            Number(item.id) <= 3 &&
                            Boolean(item.equipado)
                        );

                        setCoroaEquipada(equipada || null);

                        if (loja?.saldoTokens != null) {
                            setGamificacao(anterior => ({
                                ...anterior,
                                saldoTokens:
                                    Number(loja.saldoTokens) || 0
                            }));
                        }
                    } catch (error) {
                        console.warn(
                            'Não foi possível carregar a moldura:',
                            error?.message || error
                        );

                        if (ativo) {
                            setCoroaEquipada(null);
                        }
                    }
                } catch (error) {
                    if (ativo) {
                        setErro(
                            error?.message ||
                            'Não foi possível carregar o perfil.'
                        );
                    }
                } finally {
                    if (ativo) {
                        setCarregando(false);
                    }
                }
            }

            carregar();

            return () => {
                ativo = false;
            };
        }, [token])
    );

    function iniciais() {
        if (!usuario?.nome) return 'C';

        return usuario.nome
            .split(' ')
            .filter(Boolean)
            .slice(0, 2)
            .map(nome => nome[0])
            .join('')
            .toUpperCase();
    }

    function formatarTempo(segundos) {
        const total = Number(segundos) || 0;
        const horas = Math.floor(total / 3600);
        const minutos = Math.floor((total % 3600) / 60);

        if (!horas) return `${minutos} min`;

        return `${horas}h ${minutos}min`;
    }

    function totalTokensNovos() {
        return novasConquistas.reduce(
            (total, item) =>
                total + Number(item.recompensaTokens || 0),
            0
        );
    }

    const cores = coroaEquipada
        ? CORES_COROAS[Number(coroaEquipada.id)] || {
            principal: theme.colors.primary,
            clara: theme.colors.surfaceVariant
        }
        : null;

    function renderMenuCard(titulo, descricao, icone, destino, cor) {
        return (
            <Pressable
                onPress={() => navigation.navigate(destino)}
                style={({ pressed }) => [
                    styles.menuCard,
                    {
                        backgroundColor: theme.colors.surface,
                        borderColor: theme.colors.outline,
                        opacity: pressed ? 0.75 : 1
                    }
                ]}
            >
                <View
                    style={[
                        styles.menuCardIcon,
                        {
                            backgroundColor:
                                theme.colors.surfaceVariant
                        }
                    ]}
                >
                    <Ionicons
                        name={icone}
                        size={25}
                        color={cor || theme.colors.primary}
                    />
                </View>

                <View style={styles.menuCardText}>
                    <Text
                        style={[
                            styles.menuCardTitle,
                            { color: theme.colors.text }
                        ]}
                    >
                        {titulo}
                    </Text>

                    <Text
                        style={[
                            styles.menuCardDescription,
                            { color: theme.colors.textSecondary }
                        ]}
                    >
                        {descricao}
                    </Text>
                </View>

                <Ionicons
                    name="chevron-forward"
                    size={22}
                    color={theme.colors.textSecondary}
                />
            </Pressable>
        );
    }

    function renderStatCard(icone, valor, legenda, pequeno = false, cor) {
        return (
            <View
                style={[
                    styles.statCard,
                    {
                        backgroundColor: theme.colors.surface,
                        borderColor: theme.colors.outline
                    }
                ]}
            >
                <View
                    style={[
                        styles.statIcon,
                        {
                            backgroundColor:
                                theme.colors.surfaceVariant
                        }
                    ]}
                >
                    <Ionicons
                        name={icone}
                        size={22}
                        color={cor || theme.colors.primary}
                    />
                </View>

                <Text
                    style={[
                        pequeno
                            ? styles.statValueSmall
                            : styles.statValue,
                        { color: theme.colors.text }
                    ]}
                >
                    {valor}
                </Text>

                <Text
                    style={[
                        styles.statLabel,
                        { color: theme.colors.textSecondary }
                    ]}
                >
                    {legenda}
                </Text>
            </View>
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
                    <Text
                        variant="headlineMedium"
                        style={[
                            styles.headerTitle,
                            { color: theme.colors.text }
                        ]}
                    >
                        Perfil
                    </Text>

                    <Menu
                        visible={menuAberto}
                        onDismiss={() => setMenuAberto(false)}
                        anchor={
                            <Pressable
                                onPress={() => setMenuAberto(true)}
                                style={({ pressed }) => [
                                    styles.menuButton,
                                    {
                                        backgroundColor:
                                            theme.colors.surface,
                                        opacity: pressed ? 0.7 : 1
                                    }
                                ]}
                            >
                                <Ionicons
                                    name="ellipsis-horizontal"
                                    size={25}
                                    color={theme.colors.text}
                                />
                            </Pressable>
                        }
                        contentStyle={[
                            styles.menuContent,
                            {
                                backgroundColor:
                                    theme.colors.surface
                            }
                        ]}
                    >
                        <Menu.Item
                            leadingIcon="cog-outline"
                            title="Configurações"
                            onPress={() => {
                                setMenuAberto(false);
                                navigation.navigate('Configuracoes');
                            }}
                        />
                    </Menu>
                </View>

                <View style={styles.profileArea}>
                    <View
                        style={[
                            styles.avatarFrame,
                            {
                                borderColor: cores
                                    ? cores.principal
                                    : 'transparent',
                                backgroundColor: cores
                                    ? cores.clara
                                    : 'transparent'
                            }
                        ]}
                    >
                        {usuario?.foto_url ? (
                            <Avatar.Image
                                size={96}
                                source={{ uri: usuario.foto_url }}
                            />
                        ) : (
                            <Avatar.Text
                                size={96}
                                label={iniciais()}
                                style={{
                                    backgroundColor:
                                        theme.colors.surfaceVariant
                                }}
                                color={theme.colors.primary}
                            />
                        )}

                        {coroaEquipada && (
                            <View
                                pointerEvents="none"
                                style={[
                                    styles.avatarCrown,
                                    {
                                        backgroundColor: cores.clara,
                                        borderColor: cores.principal
                                    }
                                ]}
                            >
                                <MaterialCommunityIcons
                                    name="crown"
                                    size={23}
                                    color={cores.principal}
                                />
                            </View>
                        )}
                    </View>

                    <Text
                        variant="headlineSmall"
                        style={[
                            styles.name,
                            { color: theme.colors.text }
                        ]}
                    >
                        {usuario?.nome || 'Leitor'}
                    </Text>

                    <Text
                        style={[
                            styles.username,
                            { color: theme.colors.textSecondary }
                        ]}
                    >
                        @{usuario?.username || 'usuario'}
                    </Text>

                    {coroaEquipada && (
                        <Pressable
                            onPress={() =>
                                navigation.navigate('Conquistas')
                            }
                            style={[
                                styles.crownLabel,
                                {
                                    backgroundColor: cores.clara
                                }
                            ]}
                        >
                            <MaterialCommunityIcons
                                name="crown-outline"
                                size={15}
                                color={cores.principal}
                            />

                            <Text
                                style={[
                                    styles.crownLabelText,
                                    { color: cores.principal }
                                ]}
                            >
                                {coroaEquipada.nome}
                            </Text>

                            <Ionicons
                                name="chevron-forward"
                                size={13}
                                color={cores.principal}
                            />
                        </Pressable>
                    )}

                    <View
                        style={[
                            styles.tokenBalance,
                            {
                                backgroundColor:
                                    theme.colors.surfaceVariant
                            }
                        ]}
                    >
                        <MaterialCommunityIcons
                            name="crown-outline"
                            size={18}
                            color={theme.colors.secondary}
                        />

                        <Text
                            style={[
                                styles.tokenBalanceText,
                                { color: theme.colors.text }
                            ]}
                        >
                            {gamificacao.saldoTokens} tokens
                        </Text>
                    </View>
                </View>

                {renderMenuCard(
                    'Meu caderno',
                    'Trechos, observações e notas dos seus livros',
                    'journal-outline',
                    'CadernoLeitura'
                )}

                {renderMenuCard(
                    'Conquistas',
                    `${gamificacao.desbloqueadas} de ${gamificacao.totalConquistas} desbloqueadas`,
                    'trophy-outline',
                    'Conquistas',
                    theme.colors.secondary
                )}

                {renderMenuCard(
                    'Adicionar livro',
                    'Adicione um novo livro à sua biblioteca',
                    'add',
                    'AdicionarLivro'
                )}

                <View style={styles.sectionHeader}>
                    <Text
                        variant="titleLarge"
                        style={[
                            styles.sectionTitle,
                            { color: theme.colors.text }
                        ]}
                    >
                        Sua leitura
                    </Text>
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
                        <View style={styles.statsGrid}>
                            {renderStatCard(
                                'book-outline',
                                estatisticas.livrosFinalizados,
                                'Livros lidos'
                            )}

                            {renderStatCard(
                                'reader-outline',
                                estatisticas.paginasLidas,
                                'Páginas'
                            )}

                            {renderStatCard(
                                'time-outline',
                                formatarTempo(
                                    estatisticas.tempoTotalSegundos
                                ),
                                'Tempo de leitura',
                                true
                            )}

                            {renderStatCard(
                                'flame-outline',
                                estatisticas.ofensivaAtual,
                                'Dias seguidos',
                                false,
                                theme.colors.secondary
                            )}
                        </View>

                        <View
                            style={[
                                styles.sessionCard,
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
                                    styles.sessionIcon,
                                    {
                                        backgroundColor:
                                            theme.colors.surfaceVariant
                                    }
                                ]}
                            >
                                <Ionicons
                                    name="repeat-outline"
                                    size={24}
                                    color={theme.colors.primary}
                                />
                            </View>

                            <View style={styles.sessionText}>
                                <Text
                                    style={[
                                        styles.sessionValue,
                                        { color: theme.colors.text }
                                    ]}
                                >
                                    {estatisticas.totalSessoes}
                                </Text>

                                <Text
                                    style={{
                                        color:
                                            theme.colors.textSecondary
                                    }}
                                >
                                    sessões de leitura registradas
                                </Text>
                            </View>
                        </View>
                    </>
                )}
            </ScrollView>

            <Portal>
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
                        <View style={styles.dialogCrown}>
                            <MaterialCommunityIcons
                                name="crown"
                                size={38}
                                color={theme.colors.secondary}
                            />
                        </View>

                        {novasConquistas.map(item => (
                            <View
                                key={item.id}
                                style={styles.dialogAchievement}
                            >
                                <Ionicons
                                    name={item.icone || 'trophy-outline'}
                                    size={20}
                                    color={theme.colors.primary}
                                />

                                <View style={styles.dialogAchievementText}>
                                    <Text
                                        style={[
                                            styles.dialogAchievementName,
                                            { color: theme.colors.text }
                                        ]}
                                    >
                                        {item.nome}
                                    </Text>

                                    <Text
                                        style={{
                                            color:
                                                theme.colors.textSecondary
                                        }}
                                    >
                                        +{item.recompensaTokens} tokens
                                    </Text>
                                </View>
                            </View>
                        ))}

                        <Text
                            style={[
                                styles.dialogTotal,
                                { color: theme.colors.primary }
                            ]}
                        >
                            Total recebido: {totalTokensNovos()} tokens
                        </Text>
                    </Dialog.Content>

                    <Dialog.Actions>
                        <Button
                            onPress={() => setNovasConquistas([])}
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
                        Erro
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
    content: {
        paddingHorizontal: 22,
        paddingTop: 15,
        paddingBottom: 120
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between'
    },
    headerTitle: {
        fontWeight: '700'
    },
    menuButton: {
        width: 46,
        height: 46,
        borderRadius: 17,
        alignItems: 'center',
        justifyContent: 'center'
    },
    menuContent: {
        borderRadius: 18
    },
    profileArea: {
        alignItems: 'center',
        marginTop: 26
    },
    avatarFrame: {
        width: 116,
        height: 116,
        borderWidth: 4,
        borderRadius: 58,
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        overflow: 'visible'
    },
    avatarCrown: {
        position: 'absolute',
        top: -17,
        right: -4,
        width: 38,
        height: 38,
        borderWidth: 2,
        borderRadius: 19,
        alignItems: 'center',
        justifyContent: 'center'
    },
    name: {
        fontWeight: '700',
        marginTop: 19,
        textAlign: 'center'
    },
    username: {
        fontSize: 15,
        marginTop: 4
    },
    crownLabel: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        borderRadius: 15,
        paddingHorizontal: 11,
        paddingVertical: 7,
        marginTop: 11
    },
    crownLabelText: {
        fontSize: 11,
        fontWeight: '700'
    },
    tokenBalance: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        borderRadius: 16,
        paddingHorizontal: 12,
        paddingVertical: 7,
        marginTop: 11
    },
    tokenBalanceText: {
        fontSize: 12,
        fontWeight: '700'
    },
    menuCard: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: 22,
        padding: 14,
        marginTop: 11
    },
    menuCardIcon: {
        width: 48,
        height: 48,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center'
    },
    menuCardText: {
        flex: 1,
        marginLeft: 13
    },
    menuCardTitle: {
        fontSize: 16,
        fontWeight: '700'
    },
    menuCardDescription: {
        fontSize: 12,
        marginTop: 3
    },
    sectionHeader: {
        marginTop: 32,
        marginBottom: 14
    },
    sectionTitle: {
        fontWeight: '700'
    },
    loading: {
        paddingVertical: 50
    },
    statsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        gap: 12
    },
    statCard: {
        width: '48%',
        minHeight: 155,
        borderWidth: 1,
        borderRadius: 22,
        padding: 16
    },
    statIcon: {
        width: 42,
        height: 42,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center'
    },
    statValue: {
        fontSize: 28,
        fontWeight: '700',
        marginTop: 16
    },
    statValueSmall: {
        fontSize: 21,
        fontWeight: '700',
        marginTop: 18
    },
    statLabel: {
        fontSize: 13,
        marginTop: 3
    },
    sessionCard: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: 22,
        padding: 16,
        marginTop: 12
    },
    sessionIcon: {
        width: 50,
        height: 50,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center'
    },
    sessionText: {
        marginLeft: 14
    },
    sessionValue: {
        fontSize: 23,
        fontWeight: '700'
    },
    dialogCrown: {
        alignItems: 'center',
        marginBottom: 15
    },
    dialogAchievement: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12
    },
    dialogAchievementText: {
        flex: 1,
        marginLeft: 10
    },
    dialogAchievementName: {
        fontSize: 14,
        fontWeight: '700'
    },
    dialogTotal: {
        textAlign: 'center',
        fontSize: 13,
        fontWeight: '700',
        marginTop: 10
    }
});