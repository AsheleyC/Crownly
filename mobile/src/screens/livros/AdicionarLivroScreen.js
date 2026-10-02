import React, { useState } from 'react';
import { Image, Modal, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, IconButton, Menu, SegmentedButtons, Text, useTheme } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';

import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';
import CrownlyInput from '../../components/CrownlyInput';

export default function AdicionarLivroScreen({ navigation }) {
    const theme = useTheme();
    const { token } = useAuth();
    const [permission, requestPermission] = useCameraPermissions();

    const [modo, setModo] = useState('isbn');
    const [isbn, setIsbn] = useState('');
    const [livroEncontrado, setLivroEncontrado] = useState(null);
    const [buscando, setBuscando] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState('');

    const [cameraAberta, setCameraAberta] = useState(false);
    const [codigoLido, setCodigoLido] = useState(false);
    const [lanterna, setLanterna] = useState(false);

    const [titulo, setTitulo] = useState('');
    const [autor, setAutor] = useState('');
    const [paginas, setPaginas] = useState('');
    const [genero, setGenero] = useState('');
    const [editora, setEditora] = useState('');
    const [ano, setAno] = useState('');
    const [descricao, setDescricao] = useState('');

    const [status, setStatus] = useState('quero_ler');
    const [formato, setFormato] = useState('fisico');
    const [paginaAtual, setPaginaAtual] = useState('0');

    const [menuStatus, setMenuStatus] = useState(false);
    const [menuFormato, setMenuFormato] = useState(false);

    async function buscarLivro(isbnRecebido = isbn) {
        const isbnFormatado = isbnRecebido.replace(/[^0-9Xx]/g, '');

        if (!isbnFormatado) {
            setErro('Informe o ISBN.');
            return;
        }

        try {
            setErro('');
            setBuscando(true);
            setLivroEncontrado(null);

            const dados = await api(`/livros/isbn/${isbnFormatado}`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            setIsbn(isbnFormatado);
            setLivroEncontrado(dados.livro);
        } catch (error) {
            setLivroEncontrado(null);
            setErro(error.message);
        } finally {
            setBuscando(false);
        }
    }

    async function abrirCamera() {
        setErro('');

        if (!permission?.granted) {
            const resposta = await requestPermission();

            if (!resposta.granted) {
                setErro('É necessário permitir o acesso à câmera para escanear o ISBN.');
                return;
            }
        }

        setCodigoLido(false);
        setLanterna(false);
        setCameraAberta(true);
    }

    async function lerCodigo({ data }) {
        if (codigoLido) return;

        const codigo = data.replace(/\D/g, '');

        if (codigo.length !== 13 || (!codigo.startsWith('978') && !codigo.startsWith('979'))) {
            setCodigoLido(true);
            setErro('O código lido não parece ser um ISBN de livro.');
            setCameraAberta(false);
            return;
        }

        setCodigoLido(true);
        setIsbn(codigo);
        setCameraAberta(false);

        await buscarLivro(codigo);
    }

    function fecharCamera() {
        setCameraAberta(false);
        setCodigoLido(false);
        setLanterna(false);
    }

    async function adicionarLivroIsbn() {
        if (!livroEncontrado) return;

        await salvarLivro({
            ...livroEncontrado,
            status,
            formato,
            pagina_atual: paginaAtual,
            origem: livroEncontrado.origem || 'isbn'
        });
    }

    async function adicionarLivroManual() {
        if (!titulo.trim()) {
            setErro('Informe o título do livro.');
            return;
        }

        await salvarLivro({
            titulo,
            autor,
            total_paginas: paginas,
            genero,
            editora,
            ano_publicacao: ano,
            descricao,
            isbn: isbn || null,
            status,
            formato,
            pagina_atual: paginaAtual,
            origem: 'manual'
        });
    }

    async function salvarLivro(dadosLivro) {
        try {
            setErro('');
            setSalvando(true);

            await api('/livros', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify(dadosLivro)
            });

            navigation.goBack();
        } catch (error) {
            setErro(error.message);
        } finally {
            setSalvando(false);
        }
    }

    function labelStatus() {
        const opcoes = {
            quero_ler: 'Quero ler',
            lendo: 'Lendo',
            pausado: 'Pausado',
            lido: 'Lido',
            abandonado: 'Abandonado'
        };

        return opcoes[status];
    }

    function labelFormato() {
        const opcoes = {
            fisico: 'Físico',
            kindle: 'Kindle',
            ebook: 'eBook',
            audiobook: 'Audiobook'
        };

        return opcoes[formato];
    }

    function trocarModo(novoModo) {
        setModo(novoModo);
        setErro('');
        setLivroEncontrado(null);
        setIsbn('');
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
                <View style={styles.header}>
                    <IconButton icon="arrow-left" size={25} onPress={() => navigation.goBack()} />

                    <Text variant="headlineSmall" style={[styles.title, { color: theme.colors.text }]}>
                        Adicionar livro
                    </Text>

                    <View style={styles.headerSpace} />
                </View>

                <SegmentedButtons
                    value={modo}
                    onValueChange={trocarModo}
                    buttons={[
                        { value: 'isbn', label: 'ISBN', icon: 'barcode' },
                        { value: 'manual', label: 'Manual', icon: 'pencil' }
                    ]}
                    style={styles.segmented}
                />

                {modo === 'isbn' ? (
                    <>
                        <Text style={[styles.helperText, { color: theme.colors.textSecondary }]}>
                            Digite o ISBN ou escaneie o código de barras do livro.
                        </Text>

                        <CrownlyInput
                            label="ISBN"
                            value={isbn}
                            onChangeText={setIsbn}
                            placeholder="978..."
                            icon="barcode-outline"
                            keyboardType="number-pad"
                            autoCapitalize="none"
                        />

                        <Button
                            mode="contained"
                            onPress={() => buscarLivro()}
                            loading={buscando}
                            disabled={buscando}
                            style={styles.mainButton}
                            contentStyle={styles.buttonContent}
                        >
                            Buscar livro
                        </Button>

                        <Button
                            mode="outlined"
                            onPress={abrirCamera}
                            icon={() => <Ionicons name="scan-outline" size={21} color={theme.colors.primary} />}
                            style={styles.scanButton}
                            contentStyle={styles.buttonContent}
                        >
                            Escanear ISBN
                        </Button>

                        {livroEncontrado && (
                            <Card style={[styles.bookCard, { backgroundColor: theme.colors.surface }]}>
                                <Card.Content>
                                    <View style={styles.bookContent}>
                                        {livroEncontrado.capa_url ? (
                                            <Image source={{ uri: livroEncontrado.capa_url }} style={styles.cover} />
                                        ) : (
                                            <View style={[styles.coverPlaceholder, { backgroundColor: theme.colors.surfaceVariant }]}>
                                                <Ionicons name="book-outline" size={36} color={theme.colors.textSecondary} />
                                            </View>
                                        )}

                                        <View style={styles.bookInfo}>
                                            <Text variant="titleMedium" style={[styles.bookTitle, { color: theme.colors.text }]}>
                                                {livroEncontrado.titulo}
                                            </Text>

                                            {!!livroEncontrado.autor && (
                                                <Text style={{ color: theme.colors.textSecondary }}>
                                                    {livroEncontrado.autor}
                                                </Text>
                                            )}

                                            {!!livroEncontrado.total_paginas && (
                                                <Text style={[styles.bookDetail, { color: theme.colors.textSecondary }]}>
                                                    {livroEncontrado.total_paginas} páginas
                                                </Text>
                                            )}

                                            {!!livroEncontrado.editora && (
                                                <Text style={{ color: theme.colors.textSecondary }}>
                                                    {livroEncontrado.editora}
                                                </Text>
                                            )}
                                        </View>
                                    </View>
                                </Card.Content>
                            </Card>
                        )}
                    </>
                ) : (
                    <>
                        <CrownlyInput
                            label="Título"
                            value={titulo}
                            onChangeText={setTitulo}
                            placeholder="Nome do livro"
                            icon="book-outline"
                        />

                        <CrownlyInput
                            label="Autor"
                            value={autor}
                            onChangeText={setAutor}
                            placeholder="Nome do autor"
                            icon="person-outline"
                        />

                        <CrownlyInput
                            label="Número de páginas"
                            value={paginas}
                            onChangeText={setPaginas}
                            placeholder="Ex.: 350"
                            icon="reader-outline"
                            keyboardType="number-pad"
                        />

                        <CrownlyInput
                            label="ISBN"
                            value={isbn}
                            onChangeText={setIsbn}
                            placeholder="Opcional"
                            icon="barcode-outline"
                            keyboardType="number-pad"
                            autoCapitalize="none"
                        />

                        <CrownlyInput
                            label="Gênero"
                            value={genero}
                            onChangeText={setGenero}
                            placeholder="Ex.: Fantasia"
                            icon="sparkles-outline"
                        />

                        <CrownlyInput
                            label="Editora"
                            value={editora}
                            onChangeText={setEditora}
                            placeholder="Nome da editora"
                            icon="business-outline"
                        />

                        <CrownlyInput
                            label="Ano de publicação"
                            value={ano}
                            onChangeText={setAno}
                            placeholder="Ex.: 2026"
                            icon="calendar-outline"
                            keyboardType="number-pad"
                        />

                        <CrownlyInput
                            label="Descrição"
                            value={descricao}
                            onChangeText={setDescricao}
                            placeholder="Escreva uma pequena descrição..."
                            icon="document-text-outline"
                            multiline
                            numberOfLines={5}
                        />
                    </>
                )}

                {(modo === 'manual' || livroEncontrado) && (
                    <View style={styles.libraryOptions}>
                        <Text variant="titleMedium" style={[styles.optionsTitle, { color: theme.colors.text }]}>
                            Na sua biblioteca
                        </Text>

                        <Menu
                            visible={menuStatus}
                            onDismiss={() => setMenuStatus(false)}
                            anchor={
                                <Button
                                    mode="outlined"
                                    icon="bookmark-outline"
                                    onPress={() => setMenuStatus(true)}
                                    style={styles.optionButton}
                                    contentStyle={styles.optionContent}
                                >
                                    {labelStatus()}
                                </Button>
                            }
                        >
                            <Menu.Item onPress={() => { setStatus('quero_ler'); setMenuStatus(false); }} title="Quero ler" />
                            <Menu.Item onPress={() => { setStatus('lendo'); setMenuStatus(false); }} title="Lendo" />
                            <Menu.Item onPress={() => { setStatus('pausado'); setMenuStatus(false); }} title="Pausado" />
                            <Menu.Item onPress={() => { setStatus('lido'); setMenuStatus(false); }} title="Lido" />
                            <Menu.Item onPress={() => { setStatus('abandonado'); setMenuStatus(false); }} title="Abandonado" />
                        </Menu>

                        <Menu
                            visible={menuFormato}
                            onDismiss={() => setMenuFormato(false)}
                            anchor={
                                <Button
                                    mode="outlined"
                                    icon="book-open-page-variant-outline"
                                    onPress={() => setMenuFormato(true)}
                                    style={styles.optionButton}
                                    contentStyle={styles.optionContent}
                                >
                                    {labelFormato()}
                                </Button>
                            }
                        >
                            <Menu.Item onPress={() => { setFormato('fisico'); setMenuFormato(false); }} title="Físico" />
                            <Menu.Item onPress={() => { setFormato('kindle'); setMenuFormato(false); }} title="Kindle" />
                            <Menu.Item onPress={() => { setFormato('ebook'); setMenuFormato(false); }} title="eBook" />
                            <Menu.Item onPress={() => { setFormato('audiobook'); setMenuFormato(false); }} title="Audiobook" />
                        </Menu>

                        {status === 'lendo' && (
                            <CrownlyInput
                                label="Página atual"
                                value={paginaAtual}
                                onChangeText={setPaginaAtual}
                                placeholder="0"
                                icon="bookmark-outline"
                                keyboardType="number-pad"
                            />
                        )}
                    </View>
                )}

                {!!erro && (
                    <View style={[styles.errorBox, { backgroundColor: `${theme.colors.error}12` }]}>
                        <Ionicons name="alert-circle-outline" size={20} color={theme.colors.error} />
                        <Text style={[styles.errorText, { color: theme.colors.error }]}>
                            {erro}
                        </Text>
                    </View>
                )}

                {modo === 'manual' && (
                    <Button
                        mode="contained"
                        onPress={adicionarLivroManual}
                        loading={salvando}
                        disabled={salvando}
                        style={styles.saveButton}
                        contentStyle={styles.saveButtonContent}
                    >
                        Adicionar à biblioteca
                    </Button>
                )}

                {modo === 'isbn' && livroEncontrado && (
                    <Button
                        mode="contained"
                        onPress={adicionarLivroIsbn}
                        loading={salvando}
                        disabled={salvando}
                        style={styles.saveButton}
                        contentStyle={styles.saveButtonContent}
                    >
                        Adicionar à biblioteca
                    </Button>
                )}
            </ScrollView>

            <Modal visible={cameraAberta} animationType="slide" onRequestClose={fecharCamera}>
                <View style={styles.cameraContainer}>
                    <CameraView
                        style={StyleSheet.absoluteFillObject}
                        facing="back"
                        enableTorch={lanterna}
                        barcodeScannerSettings={{ barcodeTypes: ['ean13'] }}
                        onBarcodeScanned={codigoLido ? undefined : lerCodigo}
                    />

                    <SafeAreaView style={styles.cameraOverlay}>
                        <View style={styles.cameraHeader}>
                            <IconButton icon="close" size={28} iconColor="#FFFFFF" onPress={fecharCamera} style={styles.cameraIconButton} />

                            <Text variant="titleMedium" style={styles.cameraTitle}>
                                Escanear ISBN
                            </Text>

                            <IconButton
                                icon={lanterna ? 'flashlight' : 'flashlight-off'}
                                size={26}
                                iconColor="#FFFFFF"
                                onPress={() => setLanterna(!lanterna)}
                                style={styles.cameraIconButton}
                            />
                        </View>

                        <View style={styles.scannerArea}>
                            <View style={styles.scannerFrame}>
                                <View style={[styles.corner, styles.cornerTopLeft]} />
                                <View style={[styles.corner, styles.cornerTopRight]} />
                                <View style={[styles.corner, styles.cornerBottomLeft]} />
                                <View style={[styles.corner, styles.cornerBottomRight]} />
                            </View>

                            <Text style={styles.scannerText}>
                                Posicione o código de barras do livro dentro da área
                            </Text>
                        </View>
                    </SafeAreaView>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1
    },

    content: {
        padding: 24,
        paddingBottom: 60
    },

    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between'
    },

    title: {
        fontWeight: 'bold'
    },

    headerSpace: {
        width: 48
    },

    segmented: {
        marginVertical: 28
    },

    helperText: {
        lineHeight: 20,
        marginBottom: 2
    },

    mainButton: {
        marginTop: 20,
        borderRadius: 18
    },

    scanButton: {
        marginTop: 12,
        borderRadius: 18
    },

    buttonContent: {
        minHeight: 52
    },

    bookCard: {
        marginTop: 24,
        borderRadius: 24
    },

    bookContent: {
        flexDirection: 'row'
    },

    cover: {
        width: 90,
        height: 135,
        borderRadius: 10
    },

    coverPlaceholder: {
        width: 90,
        height: 135,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center'
    },

    bookInfo: {
        flex: 1,
        marginLeft: 18
    },

    bookTitle: {
        fontWeight: 'bold',
        marginBottom: 5
    },

    bookDetail: {
        marginTop: 12
    },

    libraryOptions: {
        marginTop: 30
    },

    optionsTitle: {
        fontWeight: 'bold',
        marginBottom: 14
    },

    optionButton: {
        marginBottom: 12,
        borderRadius: 16
    },

    optionContent: {
        minHeight: 52,
        justifyContent: 'flex-start'
    },

    errorBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
        padding: 14,
        borderRadius: 16,
        marginTop: 20
    },

    errorText: {
        flex: 1
    },

    saveButton: {
        marginTop: 24,
        borderRadius: 18
    },

    saveButtonContent: {
        minHeight: 54
    },

    cameraContainer: {
        flex: 1,
        backgroundColor: '#000000'
    },

    cameraOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.28)'
    },

    cameraHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 14,
        paddingTop: 5
    },

    cameraTitle: {
        color: '#FFFFFF',
        fontWeight: 'bold'
    },

    cameraIconButton: {
        backgroundColor: 'rgba(0, 0, 0, 0.35)'
    },

    scannerArea: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 30
    },

    scannerFrame: {
        width: '100%',
        maxWidth: 340,
        height: 180,
        position: 'relative'
    },

    corner: {
        position: 'absolute',
        width: 40,
        height: 40,
        borderColor: '#FFFFFF'
    },

    cornerTopLeft: {
        top: 0,
        left: 0,
        borderTopWidth: 4,
        borderLeftWidth: 4,
        borderTopLeftRadius: 10
    },

    cornerTopRight: {
        top: 0,
        right: 0,
        borderTopWidth: 4,
        borderRightWidth: 4,
        borderTopRightRadius: 10
    },

    cornerBottomLeft: {
        bottom: 0,
        left: 0,
        borderBottomWidth: 4,
        borderLeftWidth: 4,
        borderBottomLeftRadius: 10
    },

    cornerBottomRight: {
        bottom: 0,
        right: 0,
        borderBottomWidth: 4,
        borderRightWidth: 4,
        borderBottomRightRadius: 10
    },

    scannerText: {
        color: '#FFFFFF',
        textAlign: 'center',
        fontSize: 16,
        marginTop: 25,
        maxWidth: 310
    }
});