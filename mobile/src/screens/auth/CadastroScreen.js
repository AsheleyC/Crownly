import React, { useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Dialog, Portal, Text, useTheme } from 'react-native-paper';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../../contexts/AuthContext';
import CrownlyInput from '../../components/CrownlyInput';

export default function CadastroScreen({ navigation }) {
    const theme = useTheme();
    const { cadastrar } = useAuth();

    const usernameRef = useRef(null);
    const emailRef = useRef(null);
    const senhaRef = useRef(null);
    const confirmarSenhaRef = useRef(null);

    const [nome, setNome] = useState('');
    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');
    const [confirmarSenha, setConfirmarSenha] = useState('');
    const [carregando, setCarregando] = useState(false);

    const [dialog, setDialog] = useState({
        visible: false,
        titulo: '',
        mensagem: ''
    });

    function mostrarDialog(titulo, mensagem) {
        setDialog({
            visible: true,
            titulo,
            mensagem
        });
    }

    function fecharDialog() {
        setDialog({
            visible: false,
            titulo: '',
            mensagem: ''
        });
    }

    async function criarConta() {
        if (carregando) {
            return;
        }

        Keyboard.dismiss();

        try {
            setCarregando(true);

            await cadastrar({
                nome: nome.trim(),
                username: username.trim(),
                email: email.trim(),
                senha,
                confirmarSenha
            });
        } catch (error) {
            mostrarDialog(
                'Não foi possível criar sua conta',
                error?.message ||
                'Ocorreu um erro ao realizar o cadastro.'
            );
        } finally {
            setCarregando(false);
        }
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
            <KeyboardAvoidingView
                style={styles.keyboard}
                behavior={
                    Platform.OS === 'ios'
                        ? 'padding'
                        : 'height'
                }
            >
                <ScrollView
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode={
                        Platform.OS === 'ios'
                            ? 'interactive'
                            : 'on-drag'
                    }
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.content}
                >
                    <View style={styles.header}>
                        <Pressable
                            onPress={() =>
                                navigation.goBack()
                            }
                            style={({ pressed }) => [
                                styles.backButton,
                                {
                                    backgroundColor:
                                        theme.colors.surface,
                                    opacity:
                                        pressed
                                            ? 0.7
                                            : 1
                                }
                            ]}
                        >
                            <Ionicons
                                name="chevron-back"
                                size={27}
                                color={
                                    theme.colors.text
                                }
                            />
                        </Pressable>

                        <View style={styles.headerCenter}>
                            <View
                                style={[
                                    styles.iconContainer,
                                    {
                                        backgroundColor:
                                            theme.colors.surfaceVariant
                                    }
                                ]}
                            >
                                <MaterialCommunityIcons
                                    name="crown-outline"
                                    size={35}
                                    color={
                                        theme.colors.primary
                                    }
                                />
                            </View>

                            <Text
                                variant="headlineMedium"
                                style={[
                                    styles.title,
                                    {
                                        color:
                                            theme.colors.text
                                    }
                                ]}
                            >
                                Crie sua conta
                            </Text>

                            <Text
                                style={[
                                    styles.subtitle,
                                    {
                                        color:
                                            theme.colors.textSecondary
                                    }
                                ]}
                            >
                                Comece a organizar seu reino de leitura
                            </Text>
                        </View>

                        <View style={styles.headerSpace} />
                    </View>

                    <View style={styles.form}>
                        <CrownlyInput
                            label="Nome"
                            value={nome}
                            onChangeText={setNome}
                            placeholder="Como podemos te chamar?"
                            icon="person-outline"
                            autoComplete="name"
                            textContentType="name"
                            editable={!carregando}
                            returnKeyType="next"
                            blurOnSubmit={false}
                            onSubmitEditing={() =>
                                usernameRef.current?.focus()
                            }
                        />

                        <CrownlyInput
                            ref={usernameRef}
                            label="Nome de usuário"
                            value={username}
                            onChangeText={setUsername}
                            placeholder="Escolha seu @"
                            icon="at-outline"
                            autoCapitalize="none"
                            autoCorrect={false}
                            autoComplete="username"
                            textContentType="username"
                            editable={!carregando}
                            returnKeyType="next"
                            blurOnSubmit={false}
                            onSubmitEditing={() =>
                                emailRef.current?.focus()
                            }
                        />

                        <CrownlyInput
                            ref={emailRef}
                            label="E-mail"
                            value={email}
                            onChangeText={setEmail}
                            placeholder="seu@email.com"
                            icon="mail-outline"
                            keyboardType="email-address"
                            autoCapitalize="none"
                            autoCorrect={false}
                            autoComplete="email"
                            textContentType="emailAddress"
                            editable={!carregando}
                            returnKeyType="next"
                            blurOnSubmit={false}
                            onSubmitEditing={() =>
                                senhaRef.current?.focus()
                            }
                        />

                        <CrownlyInput
                            ref={senhaRef}
                            label="Senha"
                            value={senha}
                            onChangeText={setSenha}
                            placeholder="Pelo menos 6 caracteres"
                            icon="lock-closed-outline"
                            password
                            autoCapitalize="none"
                            autoCorrect={false}
                            autoComplete="new-password"
                            textContentType="newPassword"
                            editable={!carregando}
                            returnKeyType="next"
                            blurOnSubmit={false}
                            onSubmitEditing={() =>
                                confirmarSenhaRef.current?.focus()
                            }
                        />

                        <CrownlyInput
                            ref={confirmarSenhaRef}
                            label="Confirmar senha"
                            value={confirmarSenha}
                            onChangeText={setConfirmarSenha}
                            placeholder="Digite novamente"
                            icon="shield-checkmark-outline"
                            password
                            autoCapitalize="none"
                            autoCorrect={false}
                            autoComplete="new-password"
                            textContentType="newPassword"
                            editable={!carregando}
                            returnKeyType="done"
                            onSubmitEditing={criarConta}
                        />

                        <Button
                            mode="contained"
                            onPress={criarConta}
                            loading={carregando}
                            disabled={carregando}
                            style={styles.createButton}
                            contentStyle={styles.buttonContent}
                        >
                            Criar conta
                        </Button>

                        <View style={styles.loginArea}>
                            <Text
                                style={{
                                    color:
                                        theme.colors.textSecondary
                                }}
                            >
                                Já tem uma conta?
                            </Text>

                            <Button
                                compact
                                onPress={() =>
                                    navigation.goBack()
                                }
                            >
                                Entrar
                            </Button>
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>

            <Portal>
                <Dialog
                    visible={dialog.visible}
                    onDismiss={fecharDialog}
                    style={{
                        backgroundColor:
                            theme.colors.surface
                    }}
                >
                    <Dialog.Title
                        style={{
                            color:
                                theme.colors.text
                        }}
                    >
                        {dialog.titulo}
                    </Dialog.Title>

                    <Dialog.Content>
                        <Text
                            style={{
                                color:
                                    theme.colors.textSecondary
                            }}
                        >
                            {dialog.mensagem}
                        </Text>
                    </Dialog.Content>

                    <Dialog.Actions>
                        <Button
                            onPress={fecharDialog}
                            textColor={
                                theme.colors.primary
                            }
                        >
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

    keyboard: {
        flex: 1
    },

    content: {
        flexGrow: 1,
        paddingHorizontal: 28,
        paddingTop: 20,
        paddingBottom: 50
    },

    header: {
        flexDirection: 'row',
        alignItems: 'flex-start'
    },

    backButton: {
        width: 46,
        height: 46,
        borderRadius: 17,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 4
    },

    headerCenter: {
        flex: 1,
        alignItems: 'center'
    },

    headerSpace: {
        width: 46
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
        fontWeight: '700'
    },

    subtitle: {
        textAlign: 'center',
        marginTop: 7,
        lineHeight: 20
    },

    form: {
        marginTop: 25
    },

    createButton: {
        marginTop: 10,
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