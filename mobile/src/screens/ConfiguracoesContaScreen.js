import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Avatar, Button, Dialog, Portal, Text, useTheme } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import CrownlyInput from '../components/CrownlyInput';

export default function ConfiguracoesContaScreen({ navigation }) {
    const theme = useTheme();
    const { usuario, token, logout, atualizarUsuario } = useAuth();

    const [dialogLogout, setDialogLogout] = useState(false);
    const [dialogPerfil, setDialogPerfil] = useState(false);
    const [dialogEmail, setDialogEmail] = useState(false);
    const [dialogSenha, setDialogSenha] = useState(false);
    const [dialogRemoverFoto, setDialogRemoverFoto] = useState(false);
    const [dialogMensagem, setDialogMensagem] = useState({ visible: false, titulo: '', mensagem: '' });

    const [nome, setNome] = useState(usuario?.nome || '');
    const [username, setUsername] = useState(usuario?.username || '');

    const [novoEmail, setNovoEmail] = useState(usuario?.email || '');
    const [senhaEmail, setSenhaEmail] = useState('');

    const [senhaAtual, setSenhaAtual] = useState('');
    const [novaSenha, setNovaSenha] = useState('');
    const [confirmarNovaSenha, setConfirmarNovaSenha] = useState('');

    const [salvandoPerfil, setSalvandoPerfil] = useState(false);
    const [salvandoEmail, setSalvandoEmail] = useState(false);
    const [salvandoSenha, setSalvandoSenha] = useState(false);
    const [salvandoFoto, setSalvandoFoto] = useState(false);

    function iniciais() {
        if (!usuario?.nome) return 'C';

        return usuario.nome
            .split(' ')
            .filter(Boolean)
            .slice(0, 2)
            .map(parte => parte[0])
            .join('')
            .toUpperCase();
    }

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

    function abrirEditarPerfil() {
        setNome(usuario?.nome || '');
        setUsername(usuario?.username || '');
        setDialogPerfil(true);
    }

    function abrirEditarEmail() {
        setNovoEmail(usuario?.email || '');
        setSenhaEmail('');
        setDialogEmail(true);
    }

    function abrirAlterarSenha() {
        setSenhaAtual('');
        setNovaSenha('');
        setConfirmarNovaSenha('');
        setDialogSenha(true);
    }

    async function salvarPerfil() {
        if (salvandoPerfil) return;

        try {
            setSalvandoPerfil(true);

            const dados = await api('/perfil', {
                method: 'PUT',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    nome: nome.trim(),
                    username: username.trim()
                })
            });

            await atualizarUsuario(dados.usuario);

            setDialogPerfil(false);

            mostrarMensagem(
                'Perfil atualizado',
                dados.mensagem || 'Seus dados foram atualizados com sucesso.'
            );
        } catch (error) {
            mostrarMensagem(
                'Não foi possível atualizar',
                error?.message || 'Não foi possível atualizar seu perfil.'
            );
        } finally {
            setSalvandoPerfil(false);
        }
    }

    async function salvarEmail() {
        if (salvandoEmail) return;

        try {
            setSalvandoEmail(true);

            const dados = await api('/perfil/email', {
                method: 'PUT',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    email: novoEmail.trim(),
                    senhaAtual: senhaEmail
                })
            });

            await atualizarUsuario(dados.usuario);

            setDialogEmail(false);
            setSenhaEmail('');

            mostrarMensagem(
                'E-mail atualizado',
                dados.mensagem || 'Seu e-mail foi atualizado com sucesso.'
            );
        } catch (error) {
            mostrarMensagem(
                'Não foi possível alterar o e-mail',
                error?.message || 'Não foi possível alterar seu e-mail.'
            );
        } finally {
            setSalvandoEmail(false);
        }
    }

    async function salvarSenha() {
        if (salvandoSenha) return;

        try {
            setSalvandoSenha(true);

            const dados = await api('/perfil/senha', {
                method: 'PUT',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    senhaAtual,
                    novaSenha,
                    confirmarNovaSenha
                })
            });

            setDialogSenha(false);
            setSenhaAtual('');
            setNovaSenha('');
            setConfirmarNovaSenha('');

            mostrarMensagem(
                'Senha atualizada',
                dados.mensagem || 'Sua senha foi alterada com sucesso.'
            );
        } catch (error) {
            mostrarMensagem(
                'Não foi possível alterar a senha',
                error?.message || 'Não foi possível alterar sua senha.'
            );
        } finally {
            setSalvandoSenha(false);
        }
    }

    function obterMimeType(asset) {
        if (asset?.mimeType) return asset.mimeType;

        const arquivo = String(asset?.fileName || '').toLowerCase();

        if (arquivo.endsWith('.png')) return 'image/png';
        if (arquivo.endsWith('.webp')) return 'image/webp';

        return 'image/jpeg';
    }

    async function escolherFoto() {
        if (salvandoFoto) return;

        try {
            const permissao = await ImagePicker.requestMediaLibraryPermissionsAsync();

            if (!permissao.granted) {
                mostrarMensagem(
                    'Permissão necessária',
                    'Permita o acesso às suas fotos para escolher uma imagem de perfil.'
                );

                return;
            }

            const resultado = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                allowsEditing: true,
                aspect: [1, 1],
                quality: 0.75,
                base64: true
            });

            if (resultado.canceled) return;

            const asset = resultado.assets?.[0];

            if (!asset?.base64) {
                mostrarMensagem(
                    'Não foi possível usar a foto',
                    'A imagem selecionada não pôde ser processada.'
                );

                return;
            }

            setSalvandoFoto(true);

            const dados = await api('/perfil/foto', {
                method: 'PUT',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    imagemBase64: asset.base64,
                    mimeType: obterMimeType(asset)
                })
            });

            await atualizarUsuario(dados.usuario);

            mostrarMensagem(
                'Foto atualizada',
                dados.mensagem || 'Sua foto de perfil foi atualizada.'
            );
        } catch (error) {
            mostrarMensagem(
                'Não foi possível alterar a foto',
                error?.message || 'Não foi possível alterar sua foto de perfil.'
            );
        } finally {
            setSalvandoFoto(false);
        }
    }

    async function removerFoto() {
        if (salvandoFoto) return;

        try {
            setDialogRemoverFoto(false);
            setSalvandoFoto(true);

            const dados = await api('/perfil/foto', {
                method: 'DELETE',
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            await atualizarUsuario(dados.usuario);

            mostrarMensagem(
                'Foto removida',
                dados.mensagem || 'Sua foto de perfil foi removida.'
            );
        } catch (error) {
            mostrarMensagem(
                'Não foi possível remover a foto',
                error?.message || 'Não foi possível remover sua foto de perfil.'
            );
        } finally {
            setSalvandoFoto(false);
        }
    }

    async function sair() {
        setDialogLogout(false);
        await logout();
    }

    function ItemConfiguracao({ icon, titulo, descricao, onPress, danger = false }) {
        return (
            <Pressable
                onPress={onPress}
                style={({ pressed }) => [
                    styles.item,
                    {
                        backgroundColor: theme.colors.surface,
                        borderColor: theme.colors.outline,
                        opacity: pressed ? 0.72 : 1
                    }
                ]}
            >
                <View
                    style={[
                        styles.itemIcon,
                        {
                            backgroundColor: danger ? `${theme.colors.error}10` : theme.colors.surfaceVariant
                        }
                    ]}
                >
                    <Ionicons name={icon} size={21} color={danger ? theme.colors.error : theme.colors.primary} />
                </View>

                <View style={styles.itemText}>
                    <Text style={[styles.itemTitle, { color: danger ? theme.colors.error : theme.colors.text }]}>
                        {titulo}
                    </Text>

                    <Text numberOfLines={1} style={[styles.itemDescription, { color: theme.colors.textSecondary }]}>
                        {descricao}
                    </Text>
                </View>

                <Ionicons name="chevron-forward" size={20} color={theme.colors.textSecondary} />
            </Pressable>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
            <KeyboardAvoidingView style={styles.keyboard} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
                <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
                    <View style={styles.header}>
                        <Pressable
                            onPress={() => navigation.goBack()}
                            style={({ pressed }) => [
                                styles.backButton,
                                {
                                    backgroundColor: theme.colors.surface,
                                    opacity: pressed ? 0.7 : 1
                                }
                            ]}
                        >
                            <Ionicons name="chevron-back" size={28} color={theme.colors.text} />
                        </Pressable>

                        <Text variant="headlineSmall" style={[styles.title, { color: theme.colors.text }]}>
                            Conta
                        </Text>

                        <View style={styles.headerSpace} />
                    </View>

                    <View style={styles.profile}>
                        <View style={styles.avatarArea}>
                            {usuario?.foto_url ? (
                                <Avatar.Image size={96} source={{ uri: usuario.foto_url }} />
                            ) : (
                                <Avatar.Text
                                    size={96}
                                    label={iniciais()}
                                    style={{ backgroundColor: theme.colors.surfaceVariant }}
                                    color={theme.colors.primary}
                                />
                            )}

                            <Pressable
                                onPress={escolherFoto}
                                disabled={salvandoFoto}
                                style={({ pressed }) => [
                                    styles.cameraButton,
                                    {
                                        backgroundColor: theme.colors.primary,
                                        borderColor: theme.colors.background,
                                        opacity: salvandoFoto ? 0.7 : pressed ? 0.8 : 1
                                    }
                                ]}
                            >
                                {salvandoFoto ? (
                                    <ActivityIndicator size="small" color={theme.colors.onPrimary} />
                                ) : (
                                    <Ionicons name="camera-outline" size={19} color={theme.colors.onPrimary} />
                                )}
                            </Pressable>
                        </View>

                        <Text variant="titleLarge" style={[styles.profileName, { color: theme.colors.text }]}>
                            {usuario?.nome || 'Usuário'}
                        </Text>

                        {!!usuario?.username && (
                            <Text style={[styles.profileUsername, { color: theme.colors.textSecondary }]}>
                                @{usuario.username}
                            </Text>
                        )}

                        <Pressable onPress={escolherFoto} disabled={salvandoFoto} hitSlop={8}>
                            <Text style={[styles.changePhoto, { color: theme.colors.primary }]}>
                                Alterar foto
                            </Text>
                        </Pressable>

                        {!!usuario?.foto_url && (
                            <Pressable onPress={() => setDialogRemoverFoto(true)} disabled={salvandoFoto} hitSlop={8}>
                                <Text style={[styles.removePhoto, { color: theme.colors.error }]}>
                                    Remover foto
                                </Text>
                            </Pressable>
                        )}
                    </View>

                    <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]}>
                        DADOS DA CONTA
                    </Text>

                    <ItemConfiguracao
                        icon="person-outline"
                        titulo="Editar perfil"
                        descricao={`${usuario?.nome || 'Nome'} · @${usuario?.username || 'usuario'}`}
                        onPress={abrirEditarPerfil}
                    />

                    <ItemConfiguracao
                        icon="mail-outline"
                        titulo="Alterar e-mail"
                        descricao={usuario?.email || 'E-mail não informado'}
                        onPress={abrirEditarEmail}
                    />

                    <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]}>
                        SEGURANÇA
                    </Text>

                    <ItemConfiguracao
                        icon="lock-closed-outline"
                        titulo="Alterar senha"
                        descricao="Atualize a senha usada para entrar"
                        onPress={abrirAlterarSenha}
                    />

                    <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]}>
                        SESSÃO
                    </Text>

                    <ItemConfiguracao
                        icon="log-out-outline"
                        titulo="Sair da conta"
                        descricao="Encerrar a sessão neste dispositivo"
                        onPress={() => setDialogLogout(true)}
                    />

                    <ItemConfiguracao
                        icon="trash-outline"
                        titulo="Excluir minha conta"
                        descricao="Apagar permanentemente seus dados"
                        onPress={() => navigation.navigate('ExcluirConta')}
                    />

                </ScrollView>
            </KeyboardAvoidingView>

            <Portal>
                <Dialog visible={dialogPerfil} onDismiss={() => !salvandoPerfil && setDialogPerfil(false)} style={{ backgroundColor: theme.colors.surface }}>
                    <Dialog.Title style={{ color: theme.colors.text }}>
                        Editar perfil
                    </Dialog.Title>

                    <Dialog.ScrollArea style={styles.dialogScrollArea}>
                        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.dialogContent}>
                            <CrownlyInput label="Nome" value={nome} onChangeText={setNome} icon="person-outline" placeholder="Seu nome" />

                            <CrownlyInput label="Nome de usuário" value={username} onChangeText={setUsername} icon="at-outline" placeholder="Seu usuário" autoCapitalize="none" autoCorrect={false} />
                        </ScrollView>
                    </Dialog.ScrollArea>

                    <Dialog.Actions>
                        <Button onPress={() => setDialogPerfil(false)} disabled={salvandoPerfil} textColor={theme.colors.textSecondary}>
                            Cancelar
                        </Button>

                        <Button onPress={salvarPerfil} loading={salvandoPerfil} disabled={salvandoPerfil}>
                            Salvar
                        </Button>
                    </Dialog.Actions>
                </Dialog>

                <Dialog visible={dialogEmail} onDismiss={() => !salvandoEmail && setDialogEmail(false)} style={{ backgroundColor: theme.colors.surface }}>
                    <Dialog.Title style={{ color: theme.colors.text }}>
                        Alterar e-mail
                    </Dialog.Title>

                    <Dialog.ScrollArea style={styles.dialogScrollArea}>
                        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.dialogContent}>
                            <CrownlyInput label="Novo e-mail" value={novoEmail} onChangeText={setNovoEmail} icon="mail-outline" placeholder="novo@email.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />

                            <CrownlyInput label="Senha atual" value={senhaEmail} onChangeText={setSenhaEmail} icon="lock-closed-outline" placeholder="Confirme sua senha" password autoCapitalize="none" autoCorrect={false} />
                        </ScrollView>
                    </Dialog.ScrollArea>

                    <Dialog.Actions>
                        <Button onPress={() => setDialogEmail(false)} disabled={salvandoEmail} textColor={theme.colors.textSecondary}>
                            Cancelar
                        </Button>

                        <Button onPress={salvarEmail} loading={salvandoEmail} disabled={salvandoEmail}>
                            Alterar
                        </Button>
                    </Dialog.Actions>
                </Dialog>

                <Dialog visible={dialogSenha} onDismiss={() => !salvandoSenha && setDialogSenha(false)} style={{ backgroundColor: theme.colors.surface }}>
                    <Dialog.Title style={{ color: theme.colors.text }}>
                        Alterar senha
                    </Dialog.Title>

                    <Dialog.ScrollArea style={styles.dialogScrollArea}>
                        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.dialogContent}>
                            <CrownlyInput label="Senha atual" value={senhaAtual} onChangeText={setSenhaAtual} icon="lock-closed-outline" placeholder="Sua senha atual" password autoCapitalize="none" autoCorrect={false} />

                            <CrownlyInput label="Nova senha" value={novaSenha} onChangeText={setNovaSenha} icon="key-outline" placeholder="Pelo menos 6 caracteres" password autoCapitalize="none" autoCorrect={false} />

                            <CrownlyInput label="Confirmar nova senha" value={confirmarNovaSenha} onChangeText={setConfirmarNovaSenha} icon="shield-checkmark-outline" placeholder="Digite novamente" password autoCapitalize="none" autoCorrect={false} />
                        </ScrollView>
                    </Dialog.ScrollArea>

                    <Dialog.Actions>
                        <Button onPress={() => setDialogSenha(false)} disabled={salvandoSenha} textColor={theme.colors.textSecondary}>
                            Cancelar
                        </Button>

                        <Button onPress={salvarSenha} loading={salvandoSenha} disabled={salvandoSenha}>
                            Alterar
                        </Button>
                    </Dialog.Actions>
                </Dialog>

                <Dialog visible={dialogRemoverFoto} onDismiss={() => setDialogRemoverFoto(false)} style={{ backgroundColor: theme.colors.surface }}>
                    <Dialog.Title style={{ color: theme.colors.text }}>
                        Remover foto
                    </Dialog.Title>

                    <Dialog.Content>
                        <Text style={{ color: theme.colors.textSecondary }}>
                            Deseja remover sua foto de perfil? Suas iniciais voltarão a aparecer no lugar.
                        </Text>
                    </Dialog.Content>

                    <Dialog.Actions>
                        <Button onPress={() => setDialogRemoverFoto(false)} textColor={theme.colors.textSecondary}>
                            Cancelar
                        </Button>

                        <Button onPress={removerFoto} textColor={theme.colors.error}>
                            Remover
                        </Button>
                    </Dialog.Actions>
                </Dialog>

                <Dialog visible={dialogLogout} onDismiss={() => setDialogLogout(false)} style={{ backgroundColor: theme.colors.surface }}>
                    <Dialog.Title style={{ color: theme.colors.text }}>
                        Sair da conta
                    </Dialog.Title>

                    <Dialog.Content>
                        <Text style={{ color: theme.colors.textSecondary }}>
                            Deseja realmente sair da sua conta?
                        </Text>
                    </Dialog.Content>

                    <Dialog.Actions>
                        <Button onPress={() => setDialogLogout(false)} textColor={theme.colors.textSecondary}>
                            Cancelar
                        </Button>

                        <Button onPress={sair} textColor={theme.colors.error}>
                            Sair
                        </Button>
                    </Dialog.Actions>
                </Dialog>

                <Dialog visible={dialogMensagem.visible} onDismiss={fecharMensagem} style={{ backgroundColor: theme.colors.surface }}>
                    <Dialog.Title style={{ color: theme.colors.text }}>
                        {dialogMensagem.titulo}
                    </Dialog.Title>

                    <Dialog.Content>
                        <Text style={{ color: theme.colors.textSecondary }}>
                            {dialogMensagem.mensagem}
                        </Text>
                    </Dialog.Content>

                    <Dialog.Actions>
                        <Button onPress={fecharMensagem}>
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
        paddingHorizontal: 22,
        paddingTop: 15,
        paddingBottom: 70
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

    title: {
        fontWeight: '700'
    },

    headerSpace: {
        width: 48
    },

    profile: {
        alignItems: 'center',
        marginTop: 30,
        marginBottom: 30
    },

    avatarArea: {
        position: 'relative'
    },

    cameraButton: {
        position: 'absolute',
        right: -4,
        bottom: -2,
        width: 38,
        height: 38,
        borderRadius: 19,
        borderWidth: 3,
        alignItems: 'center',
        justifyContent: 'center'
    },

    profileName: {
        fontWeight: '700',
        marginTop: 14
    },

    profileUsername: {
        marginTop: 3,
        fontSize: 13
    },

    changePhoto: {
        marginTop: 12,
        fontSize: 13,
        fontWeight: '700'
    },

    removePhoto: {
        marginTop: 7,
        fontSize: 12,
        fontWeight: '600'
    },

    sectionLabel: {
        fontSize: 12,
        fontWeight: '700',
        marginLeft: 5,
        marginTop: 20,
        marginBottom: 10
    },

    item: {
        minHeight: 78,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: 22,
        paddingHorizontal: 14,
        paddingVertical: 12,
        marginBottom: 10
    },

    itemIcon: {
        width: 46,
        height: 46,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center'
    },

    itemText: {
        flex: 1,
        paddingHorizontal: 13
    },

    itemTitle: {
        fontSize: 15,
        fontWeight: '700'
    },

    itemDescription: {
        fontSize: 12,
        marginTop: 3
    },

    dialogScrollArea: {
        maxHeight: 360,
        paddingHorizontal: 0
    },

    dialogContent: {
        paddingHorizontal: 24,
        paddingTop: 12,
        paddingBottom: 4
    }
});