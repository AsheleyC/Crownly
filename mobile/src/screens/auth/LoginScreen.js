import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Text, useTheme } from 'react-native-paper';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

import { useAuth } from '../../contexts/AuthContext';
import CrownlyInput from '../../components/CrownlyInput';

export default function LoginScreen({ navigation }) {
    const theme = useTheme();
    const { login } = useAuth();

    const [loginUsuario, setLoginUsuario] = useState('');
    const [senha, setSenha] = useState('');
    const [erro, setErro] = useState('');
    const [carregando, setCarregando] = useState(false);

    async function entrar() {
        if (!loginUsuario.trim() || !senha) {
            setErro('Preencha seu usuário ou e-mail e sua senha.');
            return;
        }

        try {
            setErro('');
            setCarregando(true);
            await login(loginUsuario, senha);
        } catch (error) {
            setErro(error.message);
        } finally {
            setCarregando(false);
        }
    }

    return (
        <KeyboardAvoidingView
            style={[styles.container, { backgroundColor: theme.colors.background }]}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
            <ScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.content}
            >
                <View style={[styles.iconContainer, { backgroundColor: theme.colors.surfaceVariant }]}>
                    <MaterialCommunityIcons name="crown-outline" size={42} color={theme.colors.primary} />
                </View>

                <Text variant="headlineLarge" style={[styles.logo, { color: theme.colors.text }]}>
                    Crownly
                </Text>

                <Text variant="titleMedium" style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
                    Entre no seu reino de leitura
                </Text>

                <View style={styles.form}>
                    <CrownlyInput
                        label="E-mail ou usuário"
                        value={loginUsuario}
                        onChangeText={setLoginUsuario}
                        placeholder="seu@email.com ou @usuário"
                        icon="person-outline"
                        autoCapitalize="none"
                        autoCorrect={false}
                    />

                    <CrownlyInput
                        label="Senha"
                        value={senha}
                        onChangeText={setSenha}
                        placeholder="Digite sua senha"
                        icon="lock-closed-outline"
                        secureTextEntry
                        autoCapitalize="none"
                        autoCorrect={false}
                    />

                    {!!erro && (
                        <View style={[styles.errorBox, { backgroundColor: `${theme.colors.error}12` }]}>
                            <Ionicons name="alert-circle-outline" size={20} color={theme.colors.error} />
                            <Text style={[styles.errorText, { color: theme.colors.error }]}>
                                {erro}
                            </Text>
                        </View>
                    )}

                    <Button
                        mode="contained"
                        onPress={entrar}
                        loading={carregando}
                        disabled={carregando}
                        style={styles.loginButton}
                        contentStyle={styles.buttonContent}
                    >
                        Entrar
                    </Button>

                    <View style={styles.registerArea}>
                        <Text style={{ color: theme.colors.textSecondary }}>
                            Ainda não tem uma conta?
                        </Text>

                        <Button compact onPress={() => navigation.navigate('Cadastro')}>
                            Criar conta
                        </Button>
                    </View>
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1
    },

    content: {
        flexGrow: 1,
        justifyContent: 'center',
        paddingHorizontal: 28,
        paddingVertical: 45
    },

    iconContainer: {
        width: 82,
        height: 82,
        borderRadius: 28,
        alignSelf: 'center',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 18
    },

    logo: {
        textAlign: 'center',
        fontWeight: 'bold'
    },

    subtitle: {
        textAlign: 'center',
        marginTop: 8
    },

    form: {
        marginTop: 30
    },

    errorBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
        padding: 14,
        borderRadius: 16,
        marginTop: 18
    },

    errorText: {
        flex: 1
    },

    loginButton: {
        marginTop: 24,
        borderRadius: 18
    },

    buttonContent: {
        minHeight: 54
    },

    registerArea: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 18
    }
});