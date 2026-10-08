import React, { useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Button, Dialog, Portal, Text, useTheme } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../services/api';
import CrownlyInput from '../../components/CrownlyInput';

export default function RecuperarSenhaScreen({ navigation }) {
    const theme = useTheme();

    const [etapa, setEtapa] = useState(0);
    const [email, setEmail] = useState('');
    const [codigo, setCodigo] = useState('');
    const [novaSenha, setNovaSenha] = useState('');
    const [confirmarNovaSenha, setConfirmarNovaSenha] = useState('');
    const [carregando, setCarregando] = useState(false);
    const [reenviando, setReenviando] = useState(false);
    const [concluido, setConcluido] = useState(false);
    const [dialog, setDialog] = useState({ visible: false, titulo: '', mensagem: '' });

    const etapas = [
        {
            titulo: 'Esqueceu sua senha?',
            descricao: 'Informe o e-mail cadastrado no Crownly para receber um código de recuperação.',
            icone: 'mail-outline'
        },
        {
            titulo: 'Verifique seu código',
            descricao: 'Digite o código de 6 números. Ele será válido por 10 minutos.',
            icone: 'shield-checkmark-outline'
        },
        {
            titulo: 'Crie uma nova senha',
            descricao: 'Escolha uma senha segura para voltar ao seu reino de leitura.',
            icone: 'lock-closed-outline'
        }
    ];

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

        if (concluido) {
            navigation.navigate('Login');
        }
    }

    function voltar() {
        if (carregando || reenviando) return;

        Keyboard.dismiss();

        if (etapa === 0) {
            navigation.goBack();
            return;
        }

        setEtapa(atual => atual - 1);
    }

    function emailValido(valor) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor);
    }

    async function solicitarCodigo() {
        if (carregando) return;

        const emailNormalizado = email.trim().toLowerCase();

        if (!emailValido(emailNormalizado)) {
            mostrarDialog('E-mail inválido', 'Informe um endereço de e-mail válido.');
            return;
        }

        Keyboard.dismiss();

        try {
            setCarregando(true);

            await api('/auth/recuperar-senha', {
                method: 'POST',
                body: JSON.stringify({
                    email: emailNormalizado
                })
            });

            setEmail(emailNormalizado);
            setCodigo('');
            setEtapa(1);
        } catch (error) {
            mostrarDialog(
                'Não foi possível solicitar o código',
                error?.message || 'Tente novamente em alguns instantes.'
            );
        } finally {
            setCarregando(false);
        }
    }

    async function reenviarCodigo() {
        if (reenviando || carregando) return;

        Keyboard.dismiss();

        try {
            setReenviando(true);

            await api('/auth/recuperar-senha', {
                method: 'POST',
                body: JSON.stringify({ email })
            });

            mostrarDialog(
                'Solicitação recebida',
                'Se o e-mail estiver cadastrado, um código de recuperação será disponibilizado. Aguarde pelo menos um minuto entre as solicitações.'
            );
        } catch (error) {
            mostrarDialog(
                'Não foi possível reenviar',
                error?.message || 'Tente novamente mais tarde.'
            );
        } finally {
            setReenviando(false);
        }
    }

    async function verificarCodigo() {
        if (carregando) return;

        if (!/^\d{6}$/.test(codigo)) {
            mostrarDialog('Código inválido', 'Digite os 6 números do código de recuperação.');
            return;
        }

        Keyboard.dismiss();

        try {
            setCarregando(true);

            await api('/auth/verificar-codigo', {
                method: 'POST',
                body: JSON.stringify({
                    email,
                    codigo
                })
            });

            setEtapa(2);
        } catch (error) {
            mostrarDialog(
                'Não foi possível verificar',
                error?.message || 'Verifique o código e tente novamente.'
            );
        } finally {
            setCarregando(false);
        }
    }

    async function redefinirSenha() {
        if (carregando) return;

        if (novaSenha.length < 6 || novaSenha.length > 72) {
            mostrarDialog('Senha inválida', 'A nova senha deve ter entre 6 e 72 caracteres.');
            return;
        }

        if (novaSenha !== confirmarNovaSenha) {
            mostrarDialog('Senhas diferentes', 'As duas senhas informadas não coincidem.');
            return;
        }

        Keyboard.dismiss();

        try {
            setCarregando(true);

            const dados = await api('/auth/redefinir-senha', {
                method: 'POST',
                body: JSON.stringify({
                    email,
                    codigo,
                    novaSenha,
                    confirmarNovaSenha
                })
            });

            setNovaSenha('');
            setConfirmarNovaSenha('');
            setCodigo('');
            setConcluido(true);

            mostrarDialog(
                'Senha atualizada',
                dados?.mensagem || 'Sua senha foi alterada com sucesso. Agora você pode entrar no Crownly.'
            );
        } catch (error) {
            mostrarDialog(
                'Não foi possível alterar a senha',
                error?.message || 'Verifique seus dados e tente novamente.'
            );
        } finally {
            setCarregando(false);
        }
    }

    function renderEtapaEmail() {
        return (
            <View style={styles.form}>
                <CrownlyInput
                    label="E-mail"
                    value={email}
                    onChangeText={setEmail}
                    placeholder="Digite seu e-mail cadastrado"
                    icon="mail-outline"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    editable={!carregando}
                    returnKeyType="done"
                    onSubmitEditing={solicitarCodigo}
                />

                <Button
                    mode="contained"
                    onPress={solicitarCodigo}
                    loading={carregando}
                    disabled={carregando}
                    style={styles.mainButton}
                    contentStyle={styles.mainButtonContent}
                >
                    Enviar código
                </Button>
            </View>
        );
    }

    function renderEtapaCodigo() {
        return (
            <View style={styles.form}>
                <View style={[styles.emailInfo, { backgroundColor: theme.colors.surfaceVariant }]}>
                    <Ionicons name="mail-outline" size={19} color={theme.colors.primary} />

                    <Text style={[styles.emailInfoText, { color: theme.colors.text }]}>
                        {email}
                    </Text>
                </View>

                <CrownlyInput
                    label="Código de verificação"
                    value={codigo}
                    onChangeText={valor => setCodigo(valor.replace(/[^0-9]/g, '').slice(0, 6))}
                    placeholder="Digite os 6 números"
                    icon="keypad-outline"
                    keyboardType="number-pad"
                    editable={!carregando}
                    style={styles.codeInput}
                />

                <Text style={[styles.helpText, { color: theme.colors.textSecondary }]}>
                    Se o endereço estiver cadastrado, o código será enviado para ele. Durante os testes no SENAI, consulte o terminal do backend.
                </Text>

                <Button
                    mode="contained"
                    onPress={verificarCodigo}
                    loading={carregando}
                    disabled={carregando || codigo.length !== 6}
                    style={styles.mainButton}
                    contentStyle={styles.mainButtonContent}
                >
                    Verificar código
                </Button>

                <Pressable
                    onPress={reenviarCodigo}
                    disabled={reenviando || carregando}
                    style={styles.secondaryButton}
                >
                    {reenviando ? (
                        <ActivityIndicator size="small" color={theme.colors.primary} />
                    ) : (
                        <Text style={[styles.secondaryButtonText, { color: theme.colors.primary }]}>
                            Solicitar outro código
                        </Text>
                    )}
                </Pressable>
            </View>
        );
    }

    function renderEtapaSenha() {
        return (
            <View style={styles.form}>
                <CrownlyInput
                    label="Nova senha"
                    value={novaSenha}
                    onChangeText={setNovaSenha}
                    placeholder="Digite sua nova senha"
                    icon="lock-closed-outline"
                    password
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="new-password"
                    editable={!carregando}
                />

                <CrownlyInput
                    label="Confirmar nova senha"
                    value={confirmarNovaSenha}
                    onChangeText={setConfirmarNovaSenha}
                    placeholder="Digite a senha novamente"
                    icon="shield-checkmark-outline"
                    password
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="new-password"
                    editable={!carregando}
                    style={styles.confirmInput}
                />

                <Text style={[styles.helpText, { color: theme.colors.textSecondary }]}>
                    Utilize uma senha de pelo menos 6 caracteres, diferente da anterior.
                </Text>

                <Button
                    mode="contained"
                    onPress={redefinirSenha}
                    loading={carregando}
                    disabled={carregando}
                    style={styles.mainButton}
                    contentStyle={styles.mainButtonContent}
                >
                    Salvar nova senha
                </Button>
            </View>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
            <KeyboardAvoidingView style={styles.keyboard} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
                    contentContainerStyle={styles.content}
                >
                    <View style={styles.header}>
                        <Pressable
                            onPress={voltar}
                            disabled={carregando || reenviando || concluido}
                            style={[styles.backButton, { backgroundColor: theme.colors.surface }]}
                        >
                            <Ionicons name="chevron-back" size={27} color={theme.colors.text} />
                        </Pressable>

                        <Text style={[styles.headerTitle, { color: theme.colors.text }]}>
                            Recuperar senha
                        </Text>

                        <View style={styles.headerSpace} />
                    </View>

                    <View style={styles.steps}>
                        {[0, 1, 2].map(numero => (
                            <View
                                key={numero}
                                style={[
                                    styles.step,
                                    {
                                        backgroundColor: numero <= etapa ? theme.colors.primary : theme.colors.surfaceVariant
                                    }
                                ]}
                            />
                        ))}
                    </View>

                    <View style={[styles.iconBox, { backgroundColor: theme.colors.surfaceVariant }]}>
                        <Ionicons name={etapas[etapa].icone} size={42} color={theme.colors.primary} />
                    </View>

                    <Text style={[styles.title, { color: theme.colors.text }]}>
                        {etapas[etapa].titulo}
                    </Text>

                    <Text style={[styles.description, { color: theme.colors.textSecondary }]}>
                        {etapas[etapa].descricao}
                    </Text>

                    {etapa === 0 && renderEtapaEmail()}
                    {etapa === 1 && renderEtapaCodigo()}
                    {etapa === 2 && renderEtapaSenha()}

                    <Text style={[styles.footer, { color: theme.colors.textSecondary }]}>
                        Crownly • Seu reino de leitura
                    </Text>
                </ScrollView>
            </KeyboardAvoidingView>

            <Portal>
                <Dialog
                    visible={dialog.visible}
                    onDismiss={fecharDialog}
                    style={{ backgroundColor: theme.colors.surface }}
                >
                    <Dialog.Title style={{ color: theme.colors.text }}>
                        {dialog.titulo}
                    </Dialog.Title>

                    <Dialog.Content>
                        <Text style={{ color: theme.colors.textSecondary }}>
                            {dialog.mensagem}
                        </Text>
                    </Dialog.Content>

                    <Dialog.Actions>
                        <Button onPress={fecharDialog}>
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
        paddingHorizontal: 24,
        paddingTop: 15,
        paddingBottom: 45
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

    headerTitle: {
        fontSize: 17,
        fontWeight: '700'
    },

    headerSpace: {
        width: 48
    },

    steps: {
        flexDirection: 'row',
        gap: 7,
        marginTop: 29
    },

    step: {
        flex: 1,
        height: 5,
        borderRadius: 5
    },

    iconBox: {
        width: 88,
        height: 88,
        borderRadius: 29,
        alignItems: 'center',
        justifyContent: 'center',
        alignSelf: 'center',
        marginTop: 50
    },

    title: {
        fontSize: 25,
        lineHeight: 33,
        fontWeight: '800',
        textAlign: 'center',
        marginTop: 25
    },

    description: {
        fontSize: 13,
        lineHeight: 21,
        textAlign: 'center',
        marginTop: 10
    },

    form: {
        marginTop: 33
    },

    emailInfo: {
        minHeight: 50,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
        borderRadius: 16,
        paddingHorizontal: 15,
        marginBottom: 15
    },

    emailInfoText: {
        flex: 1,
        fontSize: 12,
        fontWeight: '600'
    },

    codeInput: {
        marginTop: 8
    },

    confirmInput: {
        marginTop: 13
    },

    helpText: {
        fontSize: 12,
        lineHeight: 19,
        marginTop: 17
    },

    mainButton: {
        borderRadius: 18,
        marginTop: 25
    },

    mainButtonContent: {
        minHeight: 54
    },

    secondaryButton: {
        minHeight: 44,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 12
    },

    secondaryButtonText: {
        fontSize: 12,
        fontWeight: '700'
    },

    footer: {
        textAlign: 'center',
        fontSize: 11,
        marginTop: 50
    }
});