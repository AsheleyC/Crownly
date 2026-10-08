import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Button, Dialog, Portal, Text, useTheme } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';

export default function BoasVindasScreen() {
    const theme = useTheme();
    const { usuario, token, atualizarUsuario, logout } = useAuth();

    const [etapa, setEtapa] = useState(0);
    const [generos, setGeneros] = useState([]);
    const [selecionados, setSelecionados] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState('');

    useEffect(() => {
        carregarGeneros();
    }, []);

    async function carregarGeneros() {
        try {
            setCarregando(true);
            setErro('');

            const dados = await api('/preferencias/generos');

            setGeneros(dados.generos || []);
        } catch (error) {
            setErro(error?.message || 'Não foi possível carregar os gêneros literários.');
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

    async function finalizar(pular = false) {
        if (salvando) return;

        try {
            setSalvando(true);
            setErro('');

            const dados = await api('/preferencias', {
                method: 'PUT',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    generos: pular ? [] : selecionados,
                    concluirOnboarding: true
                })
            });

            if (!dados.onboarding_concluido) {
                throw new Error('Não foi possível concluir suas preferências.');
            }

            await atualizarUsuario({
                onboarding_concluido: true
            });
        } catch (error) {
            setErro(error?.message || 'Não foi possível salvar suas preferências.');
        } finally {
            setSalvando(false);
        }
    }

    function renderBoasVindas() {
        return (
            <View style={styles.welcomeContent}>
                <View style={[styles.illustration, { backgroundColor: theme.colors.surfaceVariant }]}>
                    <Ionicons name="book-outline" size={76} color={theme.colors.primary} />

                    <View style={[styles.illustrationBadge, { backgroundColor: theme.colors.secondary }]}>
                        <Ionicons name="heart" size={22} color={theme.colors.onSecondary} />
                    </View>
                </View>

                <Text style={[styles.welcomeSmall, { color: theme.colors.primary }]}>
                    SEJA BEM-VINDO AO CROWNLY
                </Text>

                <Text style={[styles.welcomeTitle, { color: theme.colors.text }]}>
                    Sua próxima história começa aqui!
                </Text>

                <Text style={[styles.welcomeDescription, { color: theme.colors.textSecondary }]}>
                    Olá, {usuario?.nome?.split(' ')[0] || 'leitor'}! Vamos deixar seu cantinho de leitura ainda mais especial?
                </Text>

                <Text style={[styles.welcomeDescription, { color: theme.colors.textSecondary }]}>
                    Conte quais histórias você mais gosta para que o Crownly possa destacar livros que combinam com você.
                </Text>

                <Button
                    mode="contained"
                    onPress={() => setEtapa(1)}
                    style={styles.mainButton}
                    contentStyle={styles.mainButtonContent}
                    icon="arrow-right"
                >
                    Vamos começar
                </Button>
            </View>
        );
    }

    function renderGeneros() {
        return (
            <View style={styles.preferencesContent}>
                <View style={[styles.sectionIcon, { backgroundColor: theme.colors.surfaceVariant }]}>
                    <Ionicons name="heart-outline" size={27} color={theme.colors.primary} />
                </View>

                <Text style={[styles.questionTitle, { color: theme.colors.text }]}>
                    Quais gêneros você mais gosta?
                </Text>

                <Text style={[styles.questionDescription, { color: theme.colors.textSecondary }]}>
                    Selecione quantos quiser. Depois você poderá mudar suas escolhas nas Configurações.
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

                <Text style={[styles.selectionCount, { color: theme.colors.textSecondary }]}>
                    {selecionados.length} {selecionados.length === 1 ? 'gênero selecionado' : 'gêneros selecionados'}
                </Text>

                <Button
                    mode="contained"
                    onPress={() => finalizar(false)}
                    disabled={carregando || salvando || generos.length === 0}
                    loading={salvando}
                    style={styles.mainButton}
                    contentStyle={styles.mainButtonContent}
                >
                    Finalizar
                </Button>

                <Button
                    mode="text"
                    onPress={() => finalizar(true)}
                    disabled={salvando || carregando}
                    textColor={theme.colors.textSecondary}
                    style={styles.skipButton}
                >
                    Prefiro escolher depois
                </Button>
            </View>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.content}
            >

                <View style={styles.top}>
                    <Text style={[styles.logo, { color: theme.colors.primary }]}>
                        Crownly
                    </Text>

                    <View style={styles.topRight}>
                        <Text style={[styles.step, { color: theme.colors.textSecondary }]}>
                            {etapa + 1} de 2
                        </Text>

                        {etapa === 1 && (
                            <Pressable
                                onPress={() => setEtapa(0)}
                                disabled={salvando}
                                hitSlop={10}
                                style={[styles.backButton, { backgroundColor: theme.colors.surfaceVariant }]}
                            >
                                <Ionicons
                                    name="arrow-back"
                                    size={23}
                                    color={theme.colors.primary}
                                />
                            </Pressable>
                        )}
                    </View>
                </View>


                <View style={styles.progressTrack}>
                    <View
                        style={[
                            styles.progressFill,
                            {
                                backgroundColor: theme.colors.primary,
                                width: etapa === 0 ? '50%' : '100%'
                            }
                        ]}
                    />
                </View>

                {etapa === 0 ? renderBoasVindas() : renderGeneros()}
            </ScrollView>

            <Portal>
                <Dialog
                    visible={Boolean(erro)}
                    onDismiss={() => setErro('')}
                    style={{ backgroundColor: theme.colors.surface }}
                >
                    <Dialog.Title>Não foi possível continuar</Dialog.Title>

                    <Dialog.Content>
                        <Text style={{ color: theme.colors.textSecondary }}>{erro}</Text>
                    </Dialog.Content>

                    <Dialog.Actions>
                        <Button onPress={() => setErro('')}>OK</Button>
                        {!carregando && generos.length === 0 && (
                            <Button onPress={() => {
                                setErro('');
                                carregarGeneros();
                            }}>
                                Tentar novamente
                            </Button>
                        )}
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
        flexGrow: 1,
        paddingHorizontal: 24,
        paddingTop: 20,
        paddingBottom: 60
    },

    top: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between'
    },

    logo: {
        fontSize: 25,
        fontWeight: '800'
    },

    step: {
        fontSize: 12,
        fontWeight: '600'
    },

    progressTrack: {
        height: 5,
        borderRadius: 10,
        backgroundColor: '#E8DEEF',
        overflow: 'hidden',
        marginTop: 20
    },

    progressFill: {
        height: '100%',
        borderRadius: 10
    },

    welcomeContent: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 35
    },

    illustration: {
        width: 175,
        height: 175,
        borderRadius: 55,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 38
    },

    illustrationBadge: {
        position: 'absolute',
        bottom: 14,
        right: 8,
        width: 45,
        height: 45,
        borderRadius: 23,
        alignItems: 'center',
        justifyContent: 'center'
    },

    welcomeSmall: {
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 1.4,
        textAlign: 'center'
    },

    welcomeTitle: {
        fontSize: 28,
        lineHeight: 35,
        fontWeight: '800',
        textAlign: 'center',
        marginTop: 15
    },

    welcomeDescription: {
        fontSize: 14,
        lineHeight: 23,
        textAlign: 'center',
        marginTop: 18
    },

    preferencesContent: {
        paddingTop: 42
    },

    sectionIcon: {
        width: 58,
        height: 58,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 20
    },

    questionTitle: {
        fontSize: 26,
        lineHeight: 33,
        fontWeight: '800'
    },

    questionDescription: {
        fontSize: 14,
        lineHeight: 21,
        marginTop: 12,
        marginBottom: 26
    },

    loading: {
        minHeight: 120,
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


    topRight: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12
    },

    backButton: {
        width: 40,
        height: 40,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center'
    },


    generoText: {
        fontSize: 12,
        fontWeight: '700'
    },

    selectionCount: {
        fontSize: 12,
        marginTop: 24
    },

    mainButton: {
        borderRadius: 18,
        marginTop: 24
    },

    mainButtonContent: {
        minHeight: 54
    },

    skipButton: {
        marginTop: 13
    }
}); 