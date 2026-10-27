import React, { useCallback, useState } from 'react';
import {
    Pressable,
    ScrollView,
    View
} from 'react-native';
import { Button, Text, useTheme } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';

export default function DecoracoesPrateleira({
    estanteId,
    editavel = false
}) {
    const theme = useTheme();
    const { token } = useAuth();

    const [loja, setLoja] = useState([]);
    const [inventario, setInventario] = useState([]);
    const [colocados, setColocados] = useState([]);
    const [aberto, setAberto] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState('');

    const headers = {
        Authorization: `Bearer ${token}`
    };

    const carregar = useCallback(async () => {
        if (!token) return;

        try {
            const [dadosLoja, dadosEstante] = await Promise.all([
                api('/conquistas/loja', { headers }),
                api(`/conquistas/decoracoes/${estanteId}`, {
                    headers
                })
            ]);

            setLoja(
                (dadosLoja.itens || []).filter(
                    item => item.tipo === 'decoracao'
                )
            );

            setInventario(dadosEstante.inventario || []);
            setColocados(dadosEstante.colocados || []);
            setErro('');
        } catch (error) {
            setErro(
                error?.mensagem ||
                error?.message ||
                'Não foi possível carregar as decorações.'
            );
        }
    }, [token, estanteId]);

    useFocusEffect(
        useCallback(() => {
            carregar();
        }, [carregar])
    );

    async function alternar(item) {
        if (salvando) return;

        const colocado = colocados.some(
            registro => registro.itemId === item.id
        );

        setSalvando(true);
        setErro('');

        try {
            await api(
                colocado
                    ? `/conquistas/decoracoes/${estanteId}/${item.id}`
                    : `/conquistas/decoracoes/${estanteId}`,
                {
                    method: colocado ? 'DELETE' : 'POST',
                    headers,
                    ...(!colocado
                        ? {
                            body: JSON.stringify({
                                itemId: item.id
                            })
                        }
                        : {})
                }
            );

            await carregar();
        } catch (error) {
            setErro(
                error?.mensagem ||
                error?.message ||
                'Não foi possível alterar a decoração.'
            );
        } finally {
            setSalvando(false);
        }
    }

    const exibidos = colocados
        .slice()
        .sort((a, b) => a.posicao - b.posicao)
        .map(registro => loja.find(
            item => item.id === registro.itemId
        ))
        .filter(Boolean);

    return (
        <View style={{
            paddingHorizontal: 12,
            paddingVertical: 7,
            gap: 8
        }}>
            {(exibidos.length > 0 || editavel) && (
                <View style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                }}>
                    <Text style={{
                        fontSize: 10,
                        color: theme.colors.textSecondary,
                        fontWeight: '600'
                    }}>
                        DECORAÇÕES
                    </Text>

                    {editavel && (
                        <Pressable
                            onPress={() => setAberto(valor => !valor)}
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 5,
                                padding: 5
                            }}
                        >
                            <Ionicons
                                name="color-palette-outline"
                                size={17}
                                color={theme.colors.primary}
                            />
                            <Text style={{
                                fontSize: 12,
                                fontWeight: '700',
                                color: theme.colors.primary
                            }}>
                                {aberto ? 'Fechar' : 'Decorar'}
                            </Text>
                        </Pressable>
                    )}
                </View>
            )}

            {exibidos.length > 0 && (
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{
                        gap: 10,
                        alignItems: 'center',
                        paddingVertical: 5
                    }}
                >
                    {exibidos.map(item => (
                        <View
                            key={item.id}
                            style={{
                                width: 48,
                                height: 48,
                                borderRadius: 15,
                                alignItems: 'center',
                                justifyContent: 'center',
                                backgroundColor:
                                    theme.colors.surfaceVariant
                            }}
                        >
                            <Ionicons
                                name={item.icone || 'star-outline'}
                                size={27}
                                color={theme.colors.primary}
                            />
                        </View>
                    ))}
                </ScrollView>
            )}

            {editavel && aberto && (
                <View style={{
                    borderRadius: 17,
                    borderWidth: 1,
                    borderColor: theme.colors.outline,
                    padding: 12,
                    backgroundColor: theme.colors.surface,
                    gap: 10
                }}>
                    <Text style={{
                        color: theme.colors.text,
                        fontWeight: '700',
                        fontSize: 13
                    }}>
                        Seu inventário
                    </Text>

                    <Text style={{
                        color: theme.colors.textSecondary,
                        fontSize: 11
                    }}>
                        Toque para colocar ou retirar.
                        Até 6 enfeites por prateleira.
                    </Text>

                    {loja.filter(item =>
                        inventario.includes(item.id)
                    ).length === 0 && (
                        <Text style={{
                            color: theme.colors.textSecondary,
                            fontSize: 12
                        }}>
                            Compre decorações na Loja de Recompensas.
                        </Text>
                    )}

                    <View style={{
                        flexDirection: 'row',
                        flexWrap: 'wrap',
                        gap: 8
                    }}>
                        {loja.filter(item =>
                            inventario.includes(item.id)
                        ).map(item => {
                            const ativo = colocados.some(
                                registro => registro.itemId === item.id
                            );

                            return (
                                <Pressable
                                    key={item.id}
                                    disabled={salvando}
                                    onPress={() => alternar(item)}
                                    style={{
                                        width: '47%',
                                        padding: 10,
                                        gap: 5,
                                        borderWidth: 1,
                                        borderRadius: 14,
                                        alignItems: 'center',
                                        borderColor: ativo
                                            ? theme.colors.primary
                                            : theme.colors.outline,
                                        backgroundColor:
                                            theme.colors.surfaceVariant,
                                        opacity: salvando ? 0.6 : 1
                                    }}
                                >
                                    <Ionicons
                                        name={item.icone || 'star-outline'}
                                        size={25}
                                        color={theme.colors.primary}
                                    />

                                    <Text
                                        numberOfLines={2}
                                        style={{
                                            fontSize: 10,
                                            textAlign: 'center',
                                            color: theme.colors.text
                                        }}
                                    >
                                        {item.nome}
                                    </Text>

                                    <Text style={{
                                        fontSize: 10,
                                        fontWeight: '700',
                                        color: ativo
                                            ? theme.colors.primary
                                            : theme.colors.textSecondary
                                    }}>
                                        {ativo ? 'Retirar' : 'Adicionar'}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>

                    <Button
                        mode="text"
                        onPress={() => setAberto(false)}
                    >
                        Concluir
                    </Button>
                </View>
            )}

            {!!erro && (
                <Pressable onPress={carregar}>
                    <Text style={{
                        fontSize: 11,
                        color: theme.colors.error
                    }}>
                        {erro} Toque para tentar novamente.
                    </Text>
                </Pressable>
            )}
        </View>
    );
}