import React, { useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Button, Dialog, Portal, Text, useTheme } from 'react-native-paper';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../../contexts/AuthContext';
import { useAppTheme } from '../../contexts/ThemeContext';
import CrownlyInput from '../../components/CrownlyInput';

export default function LoginScreen({ navigation }) {
    const theme = useTheme();
    const { login } = useAuth();
    const { isDark, toggleTheme } = useAppTheme();

    const senhaRef = useRef(null);

    const [identificador, setIdentificador] = useState('');
    const [senha, setSenha] = useState('');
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

    async function entrar() {
        if (carregando) {
            return;
        }

        Keyboard.dismiss();

        try {
            setCarregando(true);

            await login(
                identificador.trim(),
                senha
            );
        } catch (error) {
            mostrarDialog(
                'Não foi possível entrar',
                error?.message ||
                'Ocorreu um erro ao realizar o login.'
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
                    contentContainerStyle={styles.scrollContent}
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode={
                        Platform.OS === 'ios'
                            ? 'interactive'
                            : 'on-drag'
                    }
                    showsVerticalScrollIndicator={false}
                >
                    <Pressable
                        onPress={toggleTheme}
                        style={({ pressed }) => [
                            styles.themeButton,
                            {
                                backgroundColor:
                                    theme.colors.surface,
                                borderColor:
                                    theme.colors.outline,
                                opacity:
                                    pressed
                                        ? 0.7
                                        : 1
                            }
                        ]}
                    >
                        <Ionicons
                            name={
                                isDark
                                    ? 'sunny-outline'
                                    : 'moon-outline'
                            }
                            size={21}
                            color={
                                theme.colors.textSecondary
                            }
                        />
                    </Pressable>

                    <View style={styles.content}>
                        <View
                            style={[
                                styles.logoBox,
                                {
                                    backgroundColor:
                                        theme.colors.surfaceVariant
                                }
                            ]}
                        >
                            <MaterialCommunityIcons
                                name="crown-outline"
                                size={34}
                                color={
                                    theme.colors.primary
                                }
                            />
                        </View>

                        <Text
                            style={[
                                styles.title,
                                {
                                    color:
                                        theme.colors.text
                                }
                            ]}
                        >
                            Crownly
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
                            Entre no seu reino de leitura
                        </Text>

                        <View style={styles.form}>
                            <CrownlyInput
                                label="E-mail ou usuário"
                                value={identificador}
                                onChangeText={
                                    setIdentificador
                                }
                                placeholder="Digite seu e-mail ou usuário"
                                icon="person-outline"
                                autoCapitalize="none"
                                autoCorrect={false}
                                autoComplete="username"
                                textContentType="username"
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
                                placeholder="Digite sua senha"
                                icon="lock-closed-outline"
                                password
                                autoCapitalize="none"
                                autoCorrect={false}
                                autoComplete="current-password"
                                textContentType="password"
                                editable={!carregando}
                                returnKeyType="done"
                                onSubmitEditing={entrar}
                            />

                            <Pressable
                                onPress={entrar}
                                disabled={carregando}
                                style={({ pressed }) => [
                                    styles.loginButton,
                                    {
                                        backgroundColor:
                                            theme.colors.primary,
                                        opacity:
                                            carregando
                                                ? 0.65
                                                : pressed
                                                    ? 0.82
                                                    : 1
                                    }
                                ]}
                            >
                                {carregando ? (
                                    <ActivityIndicator
                                        size="small"
                                        color={
                                            theme.colors.onPrimary
                                        }
                                    />
                                ) : (
                                    <Text
                                        style={[
                                            styles.loginButtonText,
                                            {
                                                color:
                                                    theme.colors.onPrimary
                                            }
                                        ]}
                                    >
                                        Entrar
                                    </Text>
                                )}
                            </Pressable>

                            <View style={styles.registerRow}>
                                <Text
                                    style={[
                                        styles.registerText,
                                        {
                                            color:
                                                theme.colors.textSecondary
                                        }
                                    ]}
                                >
                                    Ainda não tem uma conta?
                                </Text>

                                <Pressable
                                    onPress={() =>
                                        navigation.navigate(
                                            'Cadastro'
                                        )
                                    }
                                    hitSlop={8}
                                >
                                    <Text
                                        style={[
                                            styles.registerLink,
                                            {
                                                color:
                                                    theme.colors.primary
                                            }
                                        ]}
                                    >
                                        Criar conta
                                    </Text>
                                </Pressable>
                            </View>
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
                            variant="bodyMedium"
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

    scrollContent: {
        flexGrow: 1,
        paddingHorizontal: 24,
        paddingTop: 18,
        paddingBottom: 35
    },

    themeButton: {
        width: 44,
        height: 44,
        alignSelf: 'flex-end',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderRadius: 22
    },

    content: {
        flex: 1,
        justifyContent: 'center',
        paddingBottom: 55
    },

    logoBox: {
        width: 72,
        height: 72,
        alignSelf: 'center',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 24
    },

    title: {
        marginTop: 17,
        fontSize: 27,
        fontWeight: '700',
        textAlign: 'center'
    },

    subtitle: {
        marginTop: 5,
        fontSize: 13,
        textAlign: 'center'
    },

    form: {
        marginTop: 40
    },

    loginButton: {
        height: 54,
        marginTop: 5,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 17
    },

    loginButtonText: {
        fontSize: 14,
        fontWeight: '700'
    },

    registerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5,
        marginTop: 24
    },

    registerText: {
        fontSize: 12
    },

    registerLink: {
        fontSize: 12,
        fontWeight: '700'
    }
});