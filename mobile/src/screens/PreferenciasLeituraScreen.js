import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Button, Dialog, Portal, Text, useTheme } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';

export default function PreferenciasLeituraScreen({ navigation }) {
    const theme = useTheme();
    const { token } = useAuth();

    const [generos, setGeneros] = useState([]);
    const [selecionados, setSelecionados] = useState([]);
    const [originais, setOriginais] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [salvando, setSalvando] = useState(false);
    const [dialogMensagem, setDialogMensagem] = useState({
        visible: false,
        titulo: '',
        mensagem: ''
    });

    useFocusEffect(useCallback(() => {
        carregarPreferencias();
    }, [token]));

    function mostrarMensagem(titulo, mensagem) {
        setDialogMensagem({
            visible: true,
            titulo,
            mensagem
        });
    }

    function fecharMensagem() {
        setDialogMensagem({
            visible: false,
            titulo: '',
            mensagem: ''
        });
    }

    async function carregarPreferencias() {
        if (!token) return;

        try {
            setCarregando(true);

            const [dadosGeneros, dadosPreferencias] = await Promise.all([
                api('/preferencias/generos'),
                api('/preferencias', {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                })
            ]);

            const lista = dadosPreferencias.generos || [];
            const ids = lista.map(item => item.id);

            setGeneros(dadosGeneros.generos || []);
            setSelecionados(ids);
            setOriginais(ids);
        } catch (error) {
            mostrarMensagem(
                'Não foi possível carregar',
                error?.message || 'Não foi possível carregar suas preferências.'
            );
        } finally {
            setCarregando(false);
        }
    }

    function alternarGenero(id) {
        setSelecionados(atual => {
            if (atual.includes(id)) {
                return atual.filter(item => item !== id);
            }

            return [...atual, id];
        });
    }

    const alterado = (
        selecionados.length !== originais.length ||
        selecionados.some(id => !originais.includes(id))
    );

    async function salvar() {
        if (!alterado || salvando) return;

        try {
            setSalvando(true);

            const dados = await api('/preferencias', {
                method: 'PUT',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    generos: selecionados,
                    concluirOnboarding: false
                })
            });

            const idsSalvos = (dados.generos || []).map(item => item.id);

            setSelecionados(idsSalvos);
            setOriginais(idsSalvos);

            mostrarMensagem(
                'Preferências atualizadas',
                'Seus gêneros favoritos foram salvos. Eles poderão ser utilizados nas recomendações do catálogo.'
            );
        } catch (error) {
            mostrarMensagem(
                'Não foi possível salvar',
                error?.message || 'Não foi possível atualizar suas preferências.'
            );
        } finally {
            setSalvando(false);
        }
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.content}
            >
                <View style={styles.header}>
                    <Pressable
                        onPress={() => navigation.goBack()}
                        style={[styles.backButton, { backgroundColor: theme.colors.surface }]}
                    >
                        <Ionicons name="chevron-back" size={28} color={theme.colors.text} />
                    </Pressable>

                    <Text variant="headlineSmall" style={[styles.title, { color: theme.colors.text }]}>
                        Preferências
                    </Text>

                    <View style={styles.headerSpace} />
                </View>

                <View style={[styles.banner, { backgroundColor: theme.colors.surfaceVariant }]}>
                    <View style={[styles.bannerIcon, { backgroundColor: theme.colors.surface }]}>
                        <Ionicons name="book-outline" size={27} color={theme.colors.primary} />
                    </View>

                    <Text style={[styles.bannerTitle, { color: theme.colors.text }]}>
                        Seu universo literário
                    </Text>

                    <Text style={[styles.bannerText, { color: theme.colors.textSecondary }]}>
                        Escolha os gêneros que combinam com você. Essas preferências ajudarão o Crownly a destacar livros de seu interesse.
                    </Text>
                </View>

                <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
                    Gêneros favoritos
                </Text>

                <Text style={[styles.sectionDescription, { color: theme.colors.textSecondary }]}>
                    Você pode selecionar vários gêneros ou deixar todos desmarcados.
                </Text>

                {carregando ? (
                    <View style={styles.loading}>
                        <ActivityIndicator size="large" color={theme.colors.primary} />
                    </View>
                ) : (
                    <View style={styles.generos}>
                        {generos.map(genero => {
                            const ativo = selecionados.includes(genero.id);

                            return (
                                <Pressable
                                    key={genero.id}
                                    onPress={() => alternarGenero(genero.id)}
                                    disabled={salvando}
                                    style={[
                                        styles.generoButton,
                                        {
                                            backgroundColor: ativo ? theme.colors.primary : theme.colors.surface,
                                            borderColor: ativo ? theme.colors.primary : theme.colors.outline
                                        }
                                    ]}
                                >
                                    {ativo && (
                                        <Ionicons name="checkmark" size={16} color={theme.colors.onPrimary} />
                                    )}

                                    <Text style={[styles.generoText, { color: ativo ? theme.colors.onPrimary : theme.colors.text }]}>
                                        {genero.nome}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>
                )}

                {!carregando && (
                    <>
                        <Text style={[styles.selectionCount, { color: theme.colors.textSecondary }]}>
                            {selecionados.length} {selecionados.length === 1 ? 'gênero selecionado' : 'gêneros selecionados'}
                        </Text>

                        <Button
                            mode="contained"
                            onPress={salvar}
                            loading={salvando}
                            disabled={!alterado || salvando}
                            style={styles.saveButton}
                            contentStyle={styles.saveButtonContent}
                        >
                            Salvar preferências
                        </Button>
                    </>
                )}
            </ScrollView>

            <Portal>
                <Dialog
                    visible={dialogMensagem.visible}
                    onDismiss={fecharMensagem}
                    style={{ backgroundColor: theme.colors.surface }}
                >
                    <Dialog.Title style={{ color: theme.colors.text }}>
                        {dialogMensagem.titulo}
                    </Dialog.Title>

                    <Dialog.Content>
                        <Text style={{ color: theme.colors.textSecondary }}>
                            {dialogMensagem.mensagem}
                        </Text>
                    </Dialog.Content>

                    <Dialog.Actions>
                        <Button onPress={fecharMensagem}>OK</Button>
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
        paddingBottom: 70
    },

    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 28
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

    banner: {
        borderRadius: 26,
        padding: 22,
        alignItems: 'center'
    },

    bannerIcon: {
        width: 62,
        height: 62,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 14
    },

    bannerTitle: {
        fontSize: 20,
        fontWeight: '800',
        textAlign: 'center'
    },

    bannerText: {
        fontSize: 13,
        lineHeight: 20,
        marginTop: 9,
        textAlign: 'center'
    },

    sectionTitle: {
        fontSize: 19,
        fontWeight: '700',
        marginTop: 28
    },

    sectionDescription: {
        fontSize: 13,
        lineHeight: 20,
        marginTop: 7,
        marginBottom: 20
    },

    loading: {
        minHeight: 130,
        alignItems: 'center',
        justifyContent: 'center'
    },

    generos: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10
    },

    generoButton: {
        minHeight: 43,
        borderWidth: 1,
        borderRadius: 22,
        paddingHorizontal: 15,
        paddingVertical: 9,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5
    },

    generoText: {
        fontSize: 12,
        fontWeight: '700'
    },

    selectionCount: {
        fontSize: 12,
        marginTop: 23
    },

    saveButton: {
        borderRadius: 18,
        marginTop: 26
    },

    saveButtonContent: {
        minHeight: 54
    }
});