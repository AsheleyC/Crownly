import React, { useEffect, useState } from 'react';
import {
    Image,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
    ActivityIndicator,
    Button,
    IconButton,
    SegmentedButtons,
    Text,
    useTheme
} from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';

import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';
import CrownlyInput from '../../components/CrownlyInput';

function CapaLivro({ uri, style, theme, iconSize = 30 }) {
    const [erroImagem, setErroImagem] = useState(false);

    useEffect(() => {
        setErroImagem(false);
    }, [uri]);

    if (!uri || erroImagem) {
        return (
            <View
                style={[
                    style,
                    styles.coverFallback,
                    { backgroundColor: theme.colors.surfaceVariant }
                ]}
            >
                <Ionicons
                    name="book-outline"
                    size={iconSize}
                    color={theme.colors.textSecondary}
                />
            </View>
        );
    }

    return (
        <Image
            source={{ uri }}
            style={style}
            resizeMode="cover"
            onError={() => setErroImagem(true)}
        />
    );
}

export default function AdicionarLivroScreen({ navigation }) {
    const theme = useTheme();
    const { token } = useAuth();

    const [permission, requestPermission] = useCameraPermissions();

    const [modo, setModo] = useState('catalogo');

    const [destaques, setDestaques] = useState({
        romance: [],
        romantasia: [],
        fantasia: []
    });

    const [carregandoDestaques, setCarregandoDestaques] = useState(true);

    const [buscaCatalogo, setBuscaCatalogo] = useState('');
    const [resultadosCatalogo, setResultadosCatalogo] = useState([]);
    const [pesquisandoCatalogo, setPesquisandoCatalogo] = useState(false);

    const [livroSelecionado, setLivroSelecionado] = useState(null);
    const [modalLivroAberto, setModalLivroAberto] = useState(false);

    const [isbn, setIsbn] = useState('');
    const [buscando, setBuscando] = useState(false);

    const [cameraAberta, setCameraAberta] = useState(false);
    const [codigoLido, setCodigoLido] = useState(false);
    const [lanterna, setLanterna] = useState(false);
    const [erroCamera, setErroCamera] = useState('');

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

    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState('');

    useEffect(() => {
        carregarDestaques();
    }, []);

    async function carregarDestaques() {
        try {
            setCarregandoDestaques(true);

            const dados = await api('/livros/destaques', {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            setDestaques({
                romance: dados.romance || [],
                romantasia: dados.romantasia || [],
                fantasia: dados.fantasia || []
            });
        } catch (error) {
            console.log('Erro ao carregar destaques:', error.message);
        } finally {
            setCarregandoDestaques(false);
        }
    }

    async function pesquisarCatalogo() {
        if (buscaCatalogo.trim().length < 2) {
            setErro('Digite pelo menos 2 caracteres para pesquisar.');
            return;
        }

        try {
            setErro('');
            setPesquisandoCatalogo(true);

            const dados = await api(
                `/livros/catalogo?q=${encodeURIComponent(buscaCatalogo.trim())}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            setResultadosCatalogo(dados.resultados || []);

            if (!dados.resultados?.length) {
                setErro('Nenhum livro encontrado.');
            }
        } catch (error) {
            setResultadosCatalogo([]);
            setErro(error.message);
        } finally {
            setPesquisandoCatalogo(false);
        }
    }

    function abrirLivro(livro) {
        setLivroSelecionado(livro);
        setStatus('quero_ler');
        setFormato('fisico');
        setPaginaAtual('0');
        setModalLivroAberto(true);
    }

    async function buscarLivro(isbnRecebido = isbn) {
        const isbnFormatado = String(isbnRecebido).replace(/[^0-9Xx]/g, '');

        if (!isbnFormatado) {
            setErro('Informe o ISBN.');
            return;
        }

        try {
            setErro('');
            setBuscando(true);

            const dados = await api(`/livros/isbn/${isbnFormatado}`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            setIsbn(isbnFormatado);
            abrirLivro(dados.livro);
        } catch (error) {
            setErro(error.message);
        } finally {
            setBuscando(false);
        }
    }

    async function abrirCamera() {
        setErro('');
        setErroCamera('');

        try {
            let permissaoAtual = permission;

            if (!permissaoAtual?.granted) {
                permissaoAtual = await requestPermission();
            }

            if (!permissaoAtual?.granted) {
                setErro(
                    'Você precisa permitir o acesso à câmera para escanear o ISBN.'
                );
                return;
            }

            setCodigoLido(false);
            setLanterna(false);
            setCameraAberta(true);
        } catch (error) {
            setErro(
                `Não foi possível solicitar acesso à câmera: ${error.message}`
            );
        }
    }

    async function lerCodigo({ data }) {
        if (codigoLido) return;

        const codigo = String(data || '').replace(/\D/g, '');

        if (
            codigo.length !== 13 ||
            (!codigo.startsWith('978') && !codigo.startsWith('979'))
        ) {
            return;
        }

        setCodigoLido(true);
        setCameraAberta(false);
        setIsbn(codigo);

        await buscarLivro(codigo);
    }

    function fecharCamera() {
        setCameraAberta(false);
        setCodigoLido(false);
        setLanterna(false);
        setErroCamera('');
    }

    async function adicionarSelecionado() {
        if (!livroSelecionado) return;

        try {
            setErro('');
            setSalvando(true);

            await api('/livros', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    livro_id: livroSelecionado.id,
                    status,
                    formato,
                    pagina_atual: paginaAtual
                })
            });

            setModalLivroAberto(false);
            navigation.goBack();
        } catch (error) {
            setErro(error.message);
        } finally {
            setSalvando(false);
        }
    }

    async function adicionarManual() {
        if (!titulo.trim()) {
            setErro('Informe o título do livro.');
            return;
        }

        try {
            setErro('');
            setSalvando(true);

            await api('/livros', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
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
                })
            });

            navigation.goBack();
        } catch (error) {
            setErro(error.message);
        } finally {
            setSalvando(false);
        }
    }

    function statusNome(valor) {
        const nomes = {
            quero_ler: 'Quero ler',
            lendo: 'Lendo',
            lido: 'Lido',
            pausado: 'Pausado',
            abandonado: 'Abandonado'
        };

        return nomes[valor];
    }

    function formatoNome(valor) {
        const nomes = {
            fisico: 'Físico',
            kindle: 'Kindle',
            ebook: 'eBook',
            audiobook: 'Audiobook'
        };

        return nomes[valor];
    }

    function renderCardLivro(livro) {
        return (
            <Pressable
                key={livro.id}
                onPress={() => abrirLivro(livro)}
                style={({ pressed }) => [
                    styles.resultCard,
                    {
                        backgroundColor: theme.colors.surface,
                        borderColor: theme.colors.outline,
                        opacity: pressed ? 0.75 : 1
                    }
                ]}
            >
                <CapaLivro
                    uri={livro.capa_url}
                    style={styles.resultCover}
                    theme={theme}
                    iconSize={30}
                />

                <View style={styles.resultInfo}>
                    <Text
                        numberOfLines={2}
                        style={[styles.resultTitle, { color: theme.colors.text }]}
                    >
                        {livro.titulo}
                    </Text>

                    <Text
                        numberOfLines={1}
                        style={{ color: theme.colors.textSecondary }}
                    >
                        {livro.autor || 'Autor não disponível'}
                    </Text>

                    {!!livro.total_paginas && (
                        <Text
                            style={[
                                styles.resultDetail,
                                { color: theme.colors.textSecondary }
                            ]}
                        >
                            {livro.total_paginas} páginas
                        </Text>
                    )}
                </View>

                <Ionicons
                    name="add-circle-outline"
                    size={27}
                    color={theme.colors.primary}
                />
            </Pressable>
        );
    }

    function renderDestaque(livro) {
        return (
            <Pressable
                key={livro.id}
                onPress={() => abrirLivro(livro)}
                style={({ pressed }) => [
                    styles.featuredBook,
                    { opacity: pressed ? 0.75 : 1 }
                ]}
            >
                <CapaLivro
                    uri={livro.capa_url}
                    style={styles.featuredCover}
                    theme={theme}
                    iconSize={32}
                />

                <Text
                    numberOfLines={2}
                    style={[styles.featuredTitle, { color: theme.colors.text }]}
                >
                    {livro.titulo}
                </Text>

                <Text
                    numberOfLines={1}
                    style={[
                        styles.featuredAuthor,
                        { color: theme.colors.textSecondary }
                    ]}
                >
                    {livro.autor || ''}
                </Text>
            </Pressable>
        );
    }

    function renderSecaoDestaque(tituloSecao, livros) {
        if (!livros.length) return null;

        return (
            <View style={styles.featuredSection}>
                <Text
                    variant="titleLarge"
                    style={[
                        styles.featuredSectionTitle,
                        { color: theme.colors.text }
                    ]}
                >
                    {tituloSecao}
                </Text>

                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={styles.featuredRow}
                >
                    {livros.map(renderDestaque)}
                </ScrollView>
            </View>
        );
    }

    return (
        <SafeAreaView
            style={[
                styles.container,
                { backgroundColor: theme.colors.background }
            ]}
        >
            <KeyboardAvoidingView
                style={styles.container}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            >
                <ScrollView
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag"
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.content}
                >
                    <View style={styles.header}>
                        <IconButton
                            icon="arrow-left"
                            size={25}
                            onPress={() => navigation.goBack()}
                        />

                        <Text
                            variant="headlineSmall"
                            style={[
                                styles.title,
                                { color: theme.colors.text }
                            ]}
                        >
                            Adicionar livro
                        </Text>

                        <View style={styles.headerSpace} />
                    </View>

                    <SegmentedButtons
                        value={modo}
                        onValueChange={setModo}
                        buttons={[
                            {
                                value: 'catalogo',
                                label: 'Catálogo',
                                icon: 'bookshelf'
                            },
                            {
                                value: 'isbn',
                                label: 'ISBN',
                                icon: 'barcode'
                            },
                            {
                                value: 'manual',
                                label: 'Manual',
                                icon: 'pencil'
                            }
                        ]}
                        style={styles.segmented}
                    />

                    {modo === 'catalogo' && (
                        <>
                            <CrownlyInput
                                label="Pesquisar"
                                value={buscaCatalogo}
                                onChangeText={setBuscaCatalogo}
                                placeholder="Título ou autor"
                                icon="search-outline"
                                autoCapitalize="none"
                                autoCorrect={false}
                                returnKeyType="search"
                                onSubmitEditing={pesquisarCatalogo}
                            />

                            <Button
                                mode="contained"
                                onPress={pesquisarCatalogo}
                                loading={pesquisandoCatalogo}
                                disabled={pesquisandoCatalogo}
                                style={styles.mainButton}
                                contentStyle={styles.buttonContent}
                            >
                                Pesquisar
                            </Button>

                            {pesquisandoCatalogo && (
                                <View style={styles.loading}>
                                    <ActivityIndicator
                                        size="large"
                                        color={theme.colors.primary}
                                    />
                                </View>
                            )}

                            {!pesquisandoCatalogo &&
                                resultadosCatalogo.length > 0 && (
                                    <View style={styles.results}>
                                        <View style={styles.resultsHeader}>
                                            <Text
                                                variant="titleLarge"
                                                style={{
                                                    color: theme.colors.text,
                                                    fontWeight: '700'
                                                }}
                                            >
                                                Resultados
                                            </Text>

                                            <Pressable
                                                onPress={() => {
                                                    setResultadosCatalogo([]);
                                                    setBuscaCatalogo('');
                                                }}
                                            >
                                                <Text
                                                    style={{
                                                        color: theme.colors.primary
                                                    }}
                                                >
                                                    Limpar
                                                </Text>
                                            </Pressable>
                                        </View>

                                        {resultadosCatalogo.map(renderCardLivro)}
                                    </View>
                                )}

                            {!buscaCatalogo.trim() &&
                                resultadosCatalogo.length === 0 && (
                                    <>
                                        {carregandoDestaques ? (
                                            <View style={styles.loadingFeatured}>
                                                <ActivityIndicator
                                                    size="large"
                                                    color={theme.colors.primary}
                                                />

                                                <Text
                                                    style={{
                                                        color: theme.colors.textSecondary,
                                                        marginTop: 12
                                                    }}
                                                >
                                                    Preparando seu catálogo...
                                                </Text>
                                            </View>
                                        ) : (
                                            <>
                                                {renderSecaoDestaque(
                                                    'Romance',
                                                    destaques.romance
                                                )}

                                                {renderSecaoDestaque(
                                                    'Romantasia',
                                                    destaques.romantasia
                                                )}

                                                {renderSecaoDestaque(
                                                    'Fantasia',
                                                    destaques.fantasia
                                                )}
                                            </>
                                        )}
                                    </>
                                )}
                        </>
                    )}

                    {modo === 'isbn' && (
                        <>
                            <Text
                                style={[
                                    styles.helper,
                                    { color: theme.colors.textSecondary }
                                ]}
                            >
                                Digite o ISBN ou escaneie o código de barras da contracapa.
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
                                icon={() => (
                                    <Ionicons
                                        name="scan-outline"
                                        size={21}
                                        color={theme.colors.primary}
                                    />
                                )}
                                style={styles.scanButton}
                                contentStyle={styles.buttonContent}
                            >
                                Escanear ISBN
                            </Button>
                        </>
                    )}

                    {modo === 'manual' && (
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
                                placeholder="Descrição..."
                                icon="document-text-outline"
                                multiline
                                numberOfLines={5}
                            />

                            <Button
                                mode="contained"
                                onPress={adicionarManual}
                                loading={salvando}
                                disabled={salvando}
                                style={styles.manualButton}
                                contentStyle={styles.buttonContent}
                            >
                                Adicionar à biblioteca
                            </Button>
                        </>
                    )}

                    {!!erro && (
                        <View
                            style={[
                                styles.errorBox,
                                {
                                    backgroundColor: `${theme.colors.error}12`
                                }
                            ]}
                        >
                            <Ionicons
                                name="alert-circle-outline"
                                size={20}
                                color={theme.colors.error}
                            />

                            <Text
                                style={[
                                    styles.errorText,
                                    { color: theme.colors.error }
                                ]}
                            >
                                {erro}
                            </Text>
                        </View>
                    )}
                </ScrollView>
            </KeyboardAvoidingView>

            <Modal
                transparent
                visible={modalLivroAberto}
                animationType="slide"
                onRequestClose={() => setModalLivroAberto(false)}
            >
                <View style={styles.modalRoot}>
                    <Pressable
                        style={styles.modalOverlay}
                        onPress={() => setModalLivroAberto(false)}
                    />

                    <KeyboardAvoidingView
                        behavior={
                            Platform.OS === 'ios'
                                ? 'padding'
                                : 'height'
                        }
                        style={styles.modalKeyboard}
                    >
                        <View
                            style={[
                                styles.bottomSheet,
                                {
                                    backgroundColor:
                                        theme.colors.background
                                }
                            ]}
                        >
                            <View
                                style={[
                                    styles.sheetHandle,
                                    {
                                        backgroundColor:
                                            theme.colors.outline
                                    }
                                ]}
                            />

                            <ScrollView
                                showsVerticalScrollIndicator={false}
                                keyboardShouldPersistTaps="handled"
                                keyboardDismissMode="on-drag"
                                contentContainerStyle={styles.sheetContent}
                            >
                                {livroSelecionado && (
                                    <>
                                        <View style={styles.selectedBook}>
                                            <CapaLivro
                                                uri={livroSelecionado.capa_url}
                                                style={styles.selectedCover}
                                                theme={theme}
                                                iconSize={34}
                                            />

                                            <View style={styles.selectedInfo}>
                                                <Text
                                                    variant="titleLarge"
                                                    numberOfLines={3}
                                                    style={{
                                                        color: theme.colors.text,
                                                        fontWeight: '700'
                                                    }}
                                                >
                                                    {livroSelecionado.titulo}
                                                </Text>

                                                <Text
                                                    numberOfLines={2}
                                                    style={{
                                                        color:
                                                            theme.colors.textSecondary,
                                                        marginTop: 5
                                                    }}
                                                >
                                                    {livroSelecionado.autor ||
                                                        'Autor não disponível'}
                                                </Text>

                                                {!!livroSelecionado.total_paginas && (
                                                    <Text
                                                        style={{
                                                            color:
                                                                theme.colors.textSecondary,
                                                            marginTop: 8
                                                        }}
                                                    >
                                                        {
                                                            livroSelecionado.total_paginas
                                                        }{' '}
                                                        páginas
                                                    </Text>
                                                )}
                                            </View>
                                        </View>

                                        <Text
                                            style={[
                                                styles.optionLabel,
                                                {
                                                    color:
                                                        theme.colors.textSecondary
                                                }
                                            ]}
                                        >
                                            Status
                                        </Text>

                                        <ScrollView
                                            horizontal
                                            showsHorizontalScrollIndicator={false}
                                            contentContainerStyle={styles.chips}
                                        >
                                            {[
                                                'quero_ler',
                                                'lendo',
                                                'lido',
                                                'pausado'
                                            ].map(item => (
                                                <Pressable
                                                    key={item}
                                                    onPress={() =>
                                                        setStatus(item)
                                                    }
                                                    style={[
                                                        styles.chip,
                                                        {
                                                            backgroundColor:
                                                                status === item
                                                                    ? theme.colors.primary
                                                                    : theme.colors.surface,
                                                            borderColor:
                                                                status === item
                                                                    ? theme.colors.primary
                                                                    : theme.colors.outline
                                                        }
                                                    ]}
                                                >
                                                    <Text
                                                        style={{
                                                            color:
                                                                status === item
                                                                    ? theme.colors.onPrimary
                                                                    : theme.colors.text
                                                        }}
                                                    >
                                                        {statusNome(item)}
                                                    </Text>
                                                </Pressable>
                                            ))}
                                        </ScrollView>

                                        <Text
                                            style={[
                                                styles.optionLabel,
                                                {
                                                    color:
                                                        theme.colors.textSecondary
                                                }
                                            ]}
                                        >
                                            Formato
                                        </Text>

                                        <ScrollView
                                            horizontal
                                            showsHorizontalScrollIndicator={false}
                                            contentContainerStyle={styles.chips}
                                        >
                                            {[
                                                'fisico',
                                                'kindle',
                                                'ebook',
                                                'audiobook'
                                            ].map(item => (
                                                <Pressable
                                                    key={item}
                                                    onPress={() =>
                                                        setFormato(item)
                                                    }
                                                    style={[
                                                        styles.chip,
                                                        {
                                                            backgroundColor:
                                                                formato === item
                                                                    ? theme.colors.primary
                                                                    : theme.colors.surface,
                                                            borderColor:
                                                                formato === item
                                                                    ? theme.colors.primary
                                                                    : theme.colors.outline
                                                        }
                                                    ]}
                                                >
                                                    <Text
                                                        style={{
                                                            color:
                                                                formato === item
                                                                    ? theme.colors.onPrimary
                                                                    : theme.colors.text
                                                        }}
                                                    >
                                                        {formatoNome(item)}
                                                    </Text>
                                                </Pressable>
                                            ))}
                                        </ScrollView>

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

                                        <Button
                                            mode="contained"
                                            onPress={adicionarSelecionado}
                                            loading={salvando}
                                            disabled={salvando}
                                            style={styles.addButton}
                                            contentStyle={styles.buttonContent}
                                        >
                                            Adicionar à biblioteca
                                        </Button>
                                    </>
                                )}
                            </ScrollView>
                        </View>
                    </KeyboardAvoidingView>
                </View>
            </Modal>

            <Modal
                visible={cameraAberta}
                animationType="slide"
                onRequestClose={fecharCamera}
            >
                <View style={styles.cameraContainer}>
                    <CameraView
                        style={StyleSheet.absoluteFillObject}
                        facing="back"
                        enableTorch={lanterna}
                        barcodeScannerSettings={{
                            barcodeTypes: ['ean13']
                        }}
                        onBarcodeScanned={
                            codigoLido
                                ? undefined
                                : lerCodigo
                        }
                        onMountError={event =>
                            setErroCamera(
                                event.message ||
                                'Erro ao abrir a câmera.'
                            )
                        }
                    />

                    <SafeAreaView style={styles.cameraOverlay}>
                        <View style={styles.cameraHeader}>
                            <IconButton
                                icon="close"
                                size={28}
                                iconColor="#FFFFFF"
                                onPress={fecharCamera}
                                style={styles.cameraHeaderButton}
                            />

                            <Text
                                variant="titleMedium"
                                style={styles.cameraTitle}
                            >
                                Escanear ISBN
                            </Text>

                            <IconButton
                                icon={
                                    lanterna
                                        ? 'flashlight'
                                        : 'flashlight-off'
                                }
                                size={26}
                                iconColor="#FFFFFF"
                                onPress={() =>
                                    setLanterna(!lanterna)
                                }
                                style={styles.cameraHeaderButton}
                            />
                        </View>

                        <View style={styles.scannerArea}>
                            <View style={styles.scannerFrame}>
                                <View
                                    style={[
                                        styles.corner,
                                        styles.topLeft
                                    ]}
                                />

                                <View
                                    style={[
                                        styles.corner,
                                        styles.topRight
                                    ]}
                                />

                                <View
                                    style={[
                                        styles.corner,
                                        styles.bottomLeft
                                    ]}
                                />

                                <View
                                    style={[
                                        styles.corner,
                                        styles.bottomRight
                                    ]}
                                />
                            </View>

                            <Text style={styles.scannerText}>
                                Posicione o código de barras do livro dentro da área
                            </Text>

                            {!!erroCamera && (
                                <View style={styles.cameraError}>
                                    <Ionicons
                                        name="alert-circle-outline"
                                        size={22}
                                        color="#FFFFFF"
                                    />

                                    <Text style={styles.cameraErrorText}>
                                        {erroCamera}
                                    </Text>
                                </View>
                            )}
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
        paddingBottom: 70
    },

    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between'
    },

    title: {
        fontWeight: '700'
    },

    headerSpace: {
        width: 48
    },

    segmented: {
        marginVertical: 24
    },

    helper: {
        lineHeight: 20,
        marginBottom: 2
    },

    mainButton: {
        marginTop: 18,
        borderRadius: 17
    },

    scanButton: {
        marginTop: 11,
        borderRadius: 17
    },

    buttonContent: {
        minHeight: 52
    },

    loading: {
        paddingVertical: 40
    },

    loadingFeatured: {
        alignItems: 'center',
        paddingVertical: 55
    },

    results: {
        marginTop: 25
    },

    resultsHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center'
    },

    resultCard: {
        borderWidth: 1,
        borderRadius: 20,
        padding: 11,
        marginTop: 11,
        flexDirection: 'row',
        alignItems: 'center'
    },

    resultCover: {
        width: 62,
        height: 92,
        borderRadius: 8,
        overflow: 'hidden'
    },

    resultInfo: {
        flex: 1,
        paddingHorizontal: 13
    },

    resultTitle: {
        fontWeight: '700',
        fontSize: 15
    },

    resultDetail: {
        marginTop: 6,
        fontSize: 12
    },

    featuredSection: {
        marginTop: 30
    },

    featuredSectionTitle: {
        fontWeight: '700',
        marginBottom: 14
    },

    featuredRow: {
        gap: 14,
        paddingRight: 10
    },

    featuredBook: {
        width: 112
    },

    featuredCover: {
        width: 112,
        height: 168,
        borderRadius: 10,
        overflow: 'hidden'
    },

    featuredTitle: {
        fontSize: 14,
        fontWeight: '700',
        lineHeight: 18,
        marginTop: 9
    },

    featuredAuthor: {
        fontSize: 12,
        marginTop: 3
    },

    coverFallback: {
        alignItems: 'center',
        justifyContent: 'center'
    },

    manualButton: {
        marginTop: 24,
        borderRadius: 17
    },

    errorBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginTop: 18,
        padding: 13,
        borderRadius: 15
    },

    errorText: {
        flex: 1
    },

    modalRoot: {
        flex: 1,
        justifyContent: 'flex-end'
    },

    modalOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.45)'
    },

    modalKeyboard: {
        justifyContent: 'flex-end'
    },

    bottomSheet: {
        maxHeight: '85%',
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        paddingTop: 11
    },

    sheetContent: {
        paddingHorizontal: 22,
        paddingBottom: 30
    },

    sheetHandle: {
        width: 42,
        height: 5,
        borderRadius: 10,
        alignSelf: 'center',
        marginBottom: 18
    },

    selectedBook: {
        flexDirection: 'row',
        alignItems: 'center'
    },

    selectedCover: {
        width: 82,
        height: 123,
        borderRadius: 9,
        overflow: 'hidden'
    },

    selectedInfo: {
        flex: 1,
        marginLeft: 16
    },

    optionLabel: {
        fontSize: 12,
        fontWeight: '700',
        marginTop: 21,
        marginBottom: 9
    },

    chips: {
        gap: 8
    },

    chip: {
        borderWidth: 1,
        borderRadius: 20,
        paddingHorizontal: 15,
        paddingVertical: 9
    },

    addButton: {
        marginTop: 24,
        borderRadius: 18
    },

    cameraContainer: {
        flex: 1,
        backgroundColor: '#000000'
    },

    cameraOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.25)'
    },

    cameraHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 12
    },

    cameraTitle: {
        color: '#FFFFFF',
        fontWeight: '700'
    },

    cameraHeaderButton: {
        backgroundColor: 'rgba(0,0,0,0.3)'
    },

    scannerArea: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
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
        width: 42,
        height: 42,
        borderColor: '#FFFFFF'
    },

    topLeft: {
        top: 0,
        left: 0,
        borderTopWidth: 4,
        borderLeftWidth: 4,
        borderTopLeftRadius: 12
    },

    topRight: {
        top: 0,
        right: 0,
        borderTopWidth: 4,
        borderRightWidth: 4,
        borderTopRightRadius: 12
    },

    bottomLeft: {
        bottom: 0,
        left: 0,
        borderBottomWidth: 4,
        borderLeftWidth: 4,
        borderBottomLeftRadius: 12
    },

    bottomRight: {
        bottom: 0,
        right: 0,
        borderBottomWidth: 4,
        borderRightWidth: 4,
        borderBottomRightRadius: 12
    },

    scannerText: {
        color: '#FFFFFF',
        marginTop: 24,
        textAlign: 'center',
        fontSize: 15
    },

    cameraError: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
        backgroundColor: 'rgba(130,0,0,0.75)',
        borderRadius: 15,
        padding: 13,
        marginTop: 25
    },

    cameraErrorText: {
        color: '#FFFFFF',
        flex: 1
    }
});