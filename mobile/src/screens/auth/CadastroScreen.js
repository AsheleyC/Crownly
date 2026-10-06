import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Dialog, Portal, Text, useTheme } from 'react-native-paper';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../../contexts/AuthContext';
import CrownlyInput from '../../components/CrownlyInput';

export default function CadastroScreen({ navigation }) {
    const theme = useTheme();
    const { cadastrar } = useAuth();

    const [nome, setNome] = useState('');
    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');
    const [confirmarSenha, setConfirmarSenha] = useState('');
    const [erro, setErro] = useState('');
    const [carregando, setCarregando] = useState(false);

    async function criarConta() {
        if (carregando) return;

        try {
            setErro('');
            setCarregando(true);

            await cadastrar({
                nome: nome.trim(),
                username: username.trim(),
                email: email.trim(),
                senha,
                confirmarSenha
            });
        } catch (error) {
            setErro(error?.message || 'Não foi possível criar sua conta.');
        } finally {
            setCarregando(false);
        }
    }

    return (
        <KeyboardAvoidingView style={[styles.container, { backgroundColor: theme.colors.background }]} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
            <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
                <View style={styles.header}>
                    <Button compact onPress={() => navigation.goBack()} style={styles.backButton}>
                        <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
                    </Button>

                    <View style={styles.headerCenter}>
                        <View style={[styles.iconContainer, { backgroundColor: theme.colors.surfaceVariant }]}>
                            <MaterialCommunityIcons name="crown-outline" size={35} color={theme.colors.primary} />
                        </View>

                        <Text variant="headlineMedium" style={[styles.title, { color: theme.colors.text }]}>
                            Crie sua conta
                        </Text>

                        <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
                            Comece a organizar seu reino de leitura
                        </Text>
                    </View>

                    <View style={styles.headerSpace} />
                </View>

                <View style={styles.form}>
                    <CrownlyInput label="Nome" value={nome} onChangeText={setNome} placeholder="Como podemos te chamar?" icon="person-outline" returnKeyType="next" />

                    <CrownlyInput label="Nome de usuário" value={username} onChangeText={setUsername} placeholder="Escolha seu @" icon="at-outline" autoCapitalize="none" autoCorrect={false} returnKeyType="next" />

                    <CrownlyInput label="E-mail" value={email} onChangeText={setEmail} placeholder="seu@email.com" icon="mail-outline" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} returnKeyType="next" />

                    <CrownlyInput label="Senha" value={senha} onChangeText={setSenha} placeholder="Pelo menos 6 caracteres" icon="lock-closed-outline" secureTextEntry autoCapitalize="none" autoCorrect={false} returnKeyType="next" />

                    <CrownlyInput label="Confirmar senha" value={confirmarSenha} onChangeText={setConfirmarSenha} placeholder="Digite novamente" icon="shield-checkmark-outline" secureTextEntry autoCapitalize="none" autoCorrect={false} returnKeyType="done" onSubmitEditing={criarConta} />

                    <Button mode="contained" onPress={criarConta} loading={carregando} disabled={carregando} style={styles.createButton} contentStyle={styles.buttonContent}>
                        Criar conta
                    </Button>

                    <View style={styles.loginArea}>
                        <Text style={{ color: theme.colors.textSecondary }}>Já tem uma conta?</Text>

                        <Button compact onPress={() => navigation.goBack()}>
                            Entrar
                        </Button>
                    </View>
                </View>
            </ScrollView>

            <Portal>
                <Dialog visible={Boolean(erro)} onDismiss={() => setErro('')} style={{ backgroundColor: theme.colors.surface }}>
                    <Dialog.Title style={{ color: theme.colors.text }}>
                        Não foi possível criar sua conta
                    </Dialog.Title>

                    <Dialog.Content>
                        <Text variant="bodyMedium" style={{ color: theme.colors.textSecondary }}>
                            {erro}
                        </Text>
                    </Dialog.Content>

                    <Dialog.Actions>
                        <Button onPress={() => setErro('')} textColor={theme.colors.primary}>
                            OK
                        </Button>
                    </Dialog.Actions>
                </Dialog>
            </Portal>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1
    },

    content: {
        flexGrow: 1,
        paddingHorizontal: 28,
        paddingTop: 25,
        paddingBottom: 45
    },

    header: {
        flexDirection: 'row',
        alignItems: 'flex-start'
    },

    backButton: {
        width: 45,
        marginTop: 5
    },

    headerCenter: {
        flex: 1,
        alignItems: 'center'
    },

    headerSpace: {
        width: 45
    },

    iconContainer: {
        width: 70,
        height: 70,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 16
    },

    title: {
        textAlign: 'center',
        fontWeight: 'bold'
    },

    subtitle: {
        textAlign: 'center',
        marginTop: 7,
        lineHeight: 20
    },

    form: {
        marginTop: 20
    },

    createButton: {
        marginTop: 24,
        borderRadius: 18
    },

    buttonContent: {
        minHeight: 54
    },

    loginArea: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 18
    }
});