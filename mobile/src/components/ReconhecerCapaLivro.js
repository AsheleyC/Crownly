import React, { useRef, useState } from 'react';
import {
    Image,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    View
} from 'react-native';
import {
    ActivityIndicator,
    Button,
    Text,
    useTheme
} from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';

import { api } from '../services/api';
import CrownlyInput from './CrownlyInput';
import BookCover from './BookCover';

const LIMITE_IMAGEM = 5 * 1024 * 1024;

function mensagemErro(error) {
    return (
        error?.mensagem ||
        error?.message ||
        'Não foi possível concluir a operação.'
    );
}

function obterTipoImagem(asset) {
    const tipo = String(asset?.mimeType || '').toLowerCase();

    if (
        tipo === 'image/jpeg' ||
        tipo === 'image/png' ||
        tipo === 'image/webp'
    ) {
        return tipo;
    }

    const extensao = String(asset?.uri || '')
        .split('?')[0]
        .split('.')
        .pop()
        .toLowerCase();

    if (extensao === 'png') return 'image/png';
    if (extensao === 'webp') return 'image/webp';

    return 'image/jpeg';
}

export default function ReconhecerCapaLivro({
    token,
    onSelecionarLivro
}) {
    const theme = useTheme();

    const requisicaoRef = useRef(0);
    const ocupadoRef = useRef(false);

    const [imagem, setImagem] = useState(null);
    const [reconhecendo, setReconhecendo] = useState(false);
    const [pesquisando, setPesquisando] = useState(false);

    const [titulo, setTitulo] = useState('');
    const [autor, setAutor] = useState('');
    const [linhas, setLinhas] = useState([]);
    const [textoCompleto, setTextoCompleto] = useState('');

    const [resultados, setResultados] = useState([]);
    const [pesquisaFeita, setPesquisaFeita] = useState(false);
    const [erro, setErro] = useState('');

    async function receberImagem(asset) {
        if (!asset?.uri) {
            setErro('Não foi possível acessar a imagem.');
            return;
        }

        if (
            asset.fileSize &&
            asset.fileSize > LIMITE_IMAGEM
        ) {
            setErro(
                'A imagem deve ter no máximo 5 MB. Escolha uma imagem menor.'
            );
            return;
        }

        requisicaoRef.current += 1;

        setImagem(asset);
        setErro('');
        setTitulo('');
        setAutor('');
        setLinhas([]);
        setTextoCompleto('');
        setResultados([]);
        setPesquisaFeita(false);
    }

    async function abrirCamera() {
        if (ocupadoRef.current) return;

        try {
            setErro('');

            const permissao =
                await ImagePicker.requestCameraPermissionsAsync();

            if (!permissao.granted) {
                setErro(
                    'Permita o acesso à câmera para fotografar a capa.'
                );
                return;
            }

            const resultado =
                await ImagePicker.launchCameraAsync({
                    mediaTypes: ['images'],
                    allowsEditing: false,
                    quality: 0.75
                });

            if (
                !resultado.canceled &&
                resultado.assets?.[0]
            ) {
                await receberImagem(resultado.assets[0]);
            }
        } catch (error) {
            setErro(mensagemErro(error));
        }
    }

    async function abrirGaleria() {
        if (ocupadoRef.current) return;

        try {
            setErro('');

            const permissao =
                await ImagePicker.requestMediaLibraryPermissionsAsync();

            if (!permissao.granted) {
                setErro(
                    'Permita o acesso às fotos para escolher uma capa.'
                );
                return;
            }

            const resultado =
                await ImagePicker.launchImageLibraryAsync({
                    mediaTypes: ['images'],
                    allowsEditing: false,
                    quality: 0.75,
                    selectionLimit: 1
                });

            if (
                !resultado.canceled &&
                resultado.assets?.[0]
            ) {
                await receberImagem(resultado.assets[0]);
            }
        } catch (error) {
            setErro(mensagemErro(error));
        }
    }


    async function reconhecerImagem() {
        if (!imagem?.uri || ocupadoRef.current) return;

        const tipo = obterTipoImagem(imagem);

        if (
            ![
                'image/jpeg',
                'image/png',
                'image/webp'
            ].includes(tipo)
        ) {
            setErro(
                'Formato não permitido. Escolha JPG, PNG ou WEBP.'
            );
            return;
        }

        if (!token) {
            setErro('Sua sessão expirou. Faça login novamente.');
            return;
        }

        const identificador = ++requisicaoRef.current;

        ocupadoRef.current = true;
        setReconhecendo(true);
        setErro('');
        setResultados([]);
        setPesquisaFeita(false);

        try {
            const baseUrl = String(
                process.env.EXPO_PUBLIC_API_URL || ''
            )
                .trim()
                .replace(/\/+$/, '');

            if (!baseUrl) {
                throw new Error(
                    'A URL da API não está configurada no mobile/.env.'
                );
            }

            const url = `${baseUrl}/livros/reconhecer-capa`;

            // Envia o arquivo diretamente, sem FormData.
            const resposta = await FileSystem.uploadAsync(
                url,
                imagem.uri,
                {
                    httpMethod: 'POST',
                    uploadType:
                        FileSystem.FileSystemUploadType.BINARY,
                    headers: {
                        Authorization: `Bearer ${token}`,
                        Accept: 'application/json',
                        'Content-Type': tipo
                    }
                }
            );

            let dados = {};

            try {
                dados = JSON.parse(resposta.body || '{}');
            } catch {
                throw new Error(
                    'O servidor retornou uma resposta inválida.'
                );
            }

            if (resposta.status < 200 || resposta.status >= 300) {
                throw new Error(
                    dados.mensagem ||
                    `Erro ao reconhecer imagem (${resposta.status}).`
                );
            }

            if (identificador !== requisicaoRef.current) {
                return;
            }

            setTitulo(dados.titulo_sugerido || '');
            setAutor(dados.autor_sugerido || '');

            setLinhas(
                Array.isArray(dados.linhas)
                    ? dados.linhas
                    : []
            );

            setTextoCompleto(
                dados.texto_reconhecido || ''
            );

            if (!dados.reconhecido) {
                setErro(
                    dados.mensagem ||
                    'Nenhum texto foi identificado. Tente outra foto.'
                );
            }
        } catch (error) {
            console.error(
                'Erro no reconhecimento da capa:',
                error
            );

            if (identificador === requisicaoRef.current) {
                setErro(
                    error?.message ||
                    'Não foi possível reconhecer a fotografia.'
                );
            }
        } finally {
            ocupadoRef.current = false;
            setReconhecendo(false);
        }
    }


    async function pesquisarLivro() {
        const tituloCorrigido = titulo.trim();
        const autorCorrigido = autor.trim();

        if (tituloCorrigido.length < 2) {
            setErro(
                'Informe pelo menos dois caracteres do título.'
            );
            return;
        }

        if (ocupadoRef.current) return;

        const identificador = ++requisicaoRef.current;

        ocupadoRef.current = true;
        setPesquisando(true);
        setPesquisaFeita(false);
        setErro('');
        setResultados([]);

        try {
            const consulta = [tituloCorrigido, autorCorrigido]
                .filter(Boolean)
                .join(' ');

            let dados = await api(
                `/livros/catalogo?q=${encodeURIComponent(consulta)}&limit=12&page=1`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            // Caso título + autor seja restritivo demais,
            // permite tentar apenas pelo título.
            if (
                !(dados.resultados || []).length &&
                autorCorrigido
            ) {
                dados = await api(
                    `/livros/catalogo?q=${encodeURIComponent(tituloCorrigido)}&limit=12&page=1`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    }
                );
            }

            if (identificador !== requisicaoRef.current) {
                return;
            }

            setResultados(
                Array.isArray(dados.resultados)
                    ? dados.resultados
                    : []
            );

            setPesquisaFeita(true);
        } catch (error) {
            if (identificador === requisicaoRef.current) {
                setErro(mensagemErro(error));
            }
        } finally {
            ocupadoRef.current = false;
            setPesquisando(false);
        }
    }

    function escolherLivro(livro) {
        if (!livro?.provider || !livro?.provider_id) {
            setErro(
                'Essa edição não possui identificador válido.'
            );
            return;
        }

        onSelecionarLivro?.(livro);
    }

    function limpar() {
        requisicaoRef.current += 1;

        setImagem(null);
        setTitulo('');
        setAutor('');
        setLinhas([]);
        setTextoCompleto('');
        setResultados([]);
        setPesquisaFeita(false);
        setErro('');
    }

    const ocupado = reconhecendo || pesquisando;

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={
                Platform.OS === 'ios'
                    ? 'padding'
                    : undefined
            }
        >
            <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.content}
            >
                <View
                    style={[
                        styles.iconCircle,
                        {
                            backgroundColor:
                                theme.colors.surfaceVariant
                        }
                    ]}
                >
                    <Ionicons
                        name="scan-outline"
                        size={35}
                        color={theme.colors.primary}
                    />
                </View>

                <Text
                    variant="titleLarge"
                    style={[
                        styles.title,
                        { color: theme.colors.text }
                    ]}
                >
                    Reconhecer livro pela capa
                </Text>

                <Text
                    style={[
                        styles.description,
                        {
                            color: theme.colors.textSecondary
                        }
                    ]}
                >
                    Fotografe a capa ou escolha uma imagem.
                    O Crownly tentará identificar o texto e
                    encontrar a edição correspondente.
                </Text>

                <View style={styles.actions}>
                    <Button
                        mode="contained"
                        icon="camera"
                        onPress={abrirCamera}
                        disabled={ocupado}
                        style={styles.action}
                    >
                        Tirar foto
                    </Button>

                    <Button
                        mode="outlined"
                        icon="image-multiple"
                        onPress={abrirGaleria}
                        disabled={ocupado}
                        style={styles.action}
                    >
                        Escolher da galeria
                    </Button>
                </View>

                {imagem && (
                    <View style={styles.previewArea}>
                        <Image
                            source={{ uri: imagem.uri }}
                            resizeMode="contain"
                            style={[
                                styles.preview,
                                {
                                    backgroundColor:
                                        theme.colors.surfaceVariant
                                }
                            ]}
                        />

                        <Button
                            mode="contained"
                            icon="text-recognition"
                            onPress={reconhecerImagem}
                            disabled={ocupado}
                            loading={reconhecendo}
                            style={styles.recognizeButton}
                        >
                            {reconhecendo
                                ? 'Reconhecendo texto...'
                                : 'Reconhecer capa'}
                        </Button>

                        <Button
                            mode="text"
                            icon="refresh"
                            onPress={limpar}
                            disabled={ocupado}
                        >
                            Escolher outra imagem
                        </Button>
                    </View>
                )}

                {(linhas.length > 0 || titulo.length > 0) && (
                    <View
                        style={[
                            styles.resultBox,
                            {
                                backgroundColor:
                                    theme.colors.surface,
                                borderColor:
                                    theme.colors.outlineVariant
                            }
                        ]}
                    >
                        <Text
                            variant="titleMedium"
                            style={[
                                styles.sectionTitle,
                                {
                                    color: theme.colors.text
                                }
                            ]}
                        >
                            Texto identificado
                        </Text>

                        <Text
                            style={[
                                styles.help,
                                {
                                    color:
                                        theme.colors.textSecondary
                                }
                            ]}
                        >
                            Confira os dados abaixo. Você pode
                            corrigir o título e o autor antes
                            de pesquisar.
                        </Text>

                        <CrownlyInput
                            label="Título do livro"
                            value={titulo}
                            onChangeText={setTitulo}
                            placeholder="Digite o título correto"
                            icon="book-open-variant"
                        />

                        <CrownlyInput
                            label="Autor (opcional)"
                            value={autor}
                            onChangeText={setAutor}
                            placeholder="Nome do autor"
                            icon="account-outline"
                        />

                        {linhas.length > 0 && (
                            <>
                                <Text
                                    style={[
                                        styles.linesLabel,
                                        {
                                            color:
                                                theme.colors.textSecondary
                                        }
                                    ]}
                                >
                                    Outras linhas reconhecidas
                                </Text>

                                <View style={styles.lines}>
                                    {linhas.map((linha, index) => (
                                        <Pressable
                                            key={`${index}-${linha}`}
                                            onPress={() =>
                                                setTitulo(linha)
                                            }
                                            style={[
                                                styles.line,
                                                {
                                                    backgroundColor:
                                                        theme.colors.surfaceVariant
                                                }
                                            ]}
                                        >
                                            <Text
                                                style={{
                                                    color:
                                                        theme.colors.text
                                                }}
                                            >
                                                {linha}
                                            </Text>
                                        </Pressable>
                                    ))}
                                </View>

                                <Text
                                    style={[
                                        styles.help,
                                        {
                                            color:
                                                theme.colors.textSecondary
                                        }
                                    ]}
                                >
                                    Toque em uma linha para utilizá-la
                                    como título.
                                </Text>
                            </>
                        )}

                        <Button
                            mode="contained"
                            icon="magnify"
                            onPress={pesquisarLivro}
                            loading={pesquisando}
                            disabled={
                                ocupado ||
                                titulo.trim().length < 2
                            }
                            style={styles.searchButton}
                        >
                            Pesquisar edições
                        </Button>
                    </View>
                )}

                {!!erro && (
                    <View
                        style={[
                            styles.errorBox,
                            {
                                backgroundColor:
                                    theme.colors.errorContainer
                            }
                        ]}
                    >
                        <Ionicons
                            name="alert-circle-outline"
                            size={21}
                            color={theme.colors.error}
                        />

                        <Text
                            style={[
                                styles.errorText,
                                {
                                    color:
                                        theme.colors.onErrorContainer
                                }
                            ]}
                        >
                            {erro}
                        </Text>
                    </View>
                )}

                {pesquisando && (
                    <View style={styles.loading}>
                        <ActivityIndicator
                            color={theme.colors.primary}
                        />

                        <Text
                            style={{
                                color: theme.colors.textSecondary
                            }}
                        >
                            Procurando edições...
                        </Text>
                    </View>
                )}

                {pesquisaFeita && (
                    <View style={styles.booksArea}>
                        <Text
                            variant="titleLarge"
                            style={{
                                color: theme.colors.text,
                                fontWeight: '700'
                            }}
                        >
                            Edições encontradas
                        </Text>

                        {resultados.length === 0 ? (
                            <Text
                                style={[
                                    styles.empty,
                                    {
                                        color:
                                            theme.colors.textSecondary
                                    }
                                ]}
                            >
                                Nenhuma edição encontrada.
                                Corrija o título e tente novamente.
                            </Text>
                        ) : (
                            <>
                                <Text
                                    style={[
                                        styles.help,
                                        {
                                            color:
                                                theme.colors.textSecondary
                                        }
                                    ]}
                                >
                                    Selecione a edição correta.
                                    Nenhum livro será adicionado
                                    automaticamente.
                                </Text>

                                {resultados.map((livro, index) => (
                                    <Pressable
                                        key={
                                            `${livro.provider}-${livro.provider_id}-${index}`
                                        }
                                        onPress={() =>
                                            escolherLivro(livro)
                                        }
                                        style={[
                                            styles.bookRow,
                                            {
                                                backgroundColor:
                                                    theme.colors.surface
                                            }
                                        ]}
                                    >
                                        <BookCover
                                            uri={livro.capa_url}
                                            titulo={livro.titulo}
                                            style={styles.bookCover}
                                            iconSize={20}
                                        />

                                        <View
                                            style={styles.bookInfo}
                                        >
                                            <Text
                                                numberOfLines={2}
                                                style={[
                                                    styles.bookTitle,
                                                    {
                                                        color:
                                                            theme.colors.text
                                                    }
                                                ]}
                                            >
                                                {livro.titulo}
                                            </Text>

                                            <Text
                                                numberOfLines={2}
                                                style={{
                                                    color:
                                                        theme.colors.textSecondary
                                                }}
                                            >
                                                {livro.autor ||
                                                    'Autor não informado'}
                                            </Text>

                                            {!!livro.editora && (
                                                <Text
                                                    numberOfLines={1}
                                                    style={{
                                                        color:
                                                            theme.colors.textSecondary,
                                                        fontSize: 11
                                                    }}
                                                >
                                                    {livro.editora}
                                                </Text>
                                            )}
                                        </View>

                                        <Ionicons
                                            name="chevron-forward"
                                            size={20}
                                            color={
                                                theme.colors.primary
                                            }
                                        />
                                    </Pressable>
                                ))}
                            </>
                        )}
                    </View>
                )}

                <View style={styles.footer}>
                    <Ionicons
                        name="shield-checkmark-outline"
                        size={17}
                        color={
                            theme.colors.textSecondary
                        }
                    />

                    <Text
                        style={[
                            styles.footerText,
                            {
                                color: theme.colors.textSecondary
                            }
                        ]}
                    >
                        A foto é enviada para reconhecimento,
                        mas esta função não a salva na
                        biblioteca nem a mantém armazenada
                        no backend.
                    </Text>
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
        paddingHorizontal: 22,
        paddingTop: 20,
        paddingBottom: 110
    },

    iconCircle: {
        width: 74,
        height: 74,
        borderRadius: 25,
        alignItems: 'center',
        justifyContent: 'center',
        alignSelf: 'center',
        marginTop: 15
    },

    title: {
        fontWeight: '700',
        textAlign: 'center',
        marginTop: 20
    },

    description: {
        fontSize: 13,
        lineHeight: 20,
        textAlign: 'center',
        marginTop: 10,
        marginBottom: 24
    },

    actions: {
        gap: 12
    },

    action: {
        borderRadius: 17
    },

    previewArea: {
        alignItems: 'center',
        marginTop: 25
    },

    preview: {
        width: 210,
        height: 280,
        borderRadius: 16
    },

    recognizeButton: {
        marginTop: 18,
        borderRadius: 17,
        width: '100%'
    },

    resultBox: {
        marginTop: 24,
        borderWidth: 1,
        borderRadius: 22,
        padding: 16
    },

    sectionTitle: {
        fontWeight: '700',
        marginBottom: 8
    },

    help: {
        fontSize: 12,
        lineHeight: 18,
        marginBottom: 15
    },

    linesLabel: {
        fontSize: 12,
        fontWeight: '700',
        marginTop: 17,
        marginBottom: 9
    },

    lines: {
        gap: 7
    },

    line: {
        padding: 10,
        borderRadius: 12
    },

    searchButton: {
        marginTop: 20,
        borderRadius: 17
    },

    errorBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
        padding: 13,
        borderRadius: 14,
        marginTop: 15
    },

    errorText: {
        flex: 1,
        fontSize: 12,
        lineHeight: 17
    },

    loading: {
        paddingVertical: 25,
        alignItems: 'center',
        gap: 10
    },

    booksArea: {
        marginTop: 28
    },

    empty: {
        marginTop: 15,
        fontSize: 13,
        lineHeight: 20
    },

    bookRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 13,
        borderRadius: 18,
        padding: 11,
        marginTop: 10
    },

    bookCover: {
        width: 59,
        height: 89,
        borderRadius: 5
    },

    bookInfo: {
        flex: 1,
        gap: 5
    },

    bookTitle: {
        fontSize: 13,
        fontWeight: '700'
    },

    footer: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 8,
        marginTop: 35
    },

    footerText: {
        flex: 1,
        fontSize: 11,
        lineHeight: 17
    }
});