import React, { useCallback, useState } from 'react';
import {
    Image,
    Platform,
    Pressable,
    ScrollView,
    Share,
    StyleSheet,
    TextInput,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
    ActivityIndicator,
    Button,
    Dialog,
    Portal,
    Text,
    useTheme
} from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import BookCover from '../components/BookCover';

const CAMPOS_INFORMACOES = [
    { chave: 'titulo', rotulo: 'Título', limite: 200 },
    { chave: 'autor', rotulo: 'Autor', limite: 150 },
    { chave: 'total_paginas', rotulo: 'Total de páginas', numerico: true },
    { chave: 'total_capitulos', rotulo: 'Total de capítulos', numerico: true },
    { chave: 'genero', rotulo: 'Gêneros' },
    { chave: 'descricao', rotulo: 'Sinopse', limite: 20000, multiline: true },
    { chave: 'isbn', rotulo: 'ISBN da sua edição', limite: 25 },
    { chave: 'editora', rotulo: 'Editora', limite: 150 },
    { chave: 'ano_publicacao', rotulo: 'Ano de publicação', numerico: true },
    { chave: 'idioma', rotulo: 'Idioma', limite: 50 }
];

const OPCOES_STATUS = [
    { id: 'quero_ler', nome: 'Quero ler', icone: 'bookmark-outline' },
    { id: 'lendo', nome: 'Lendo', icone: 'book-outline' },
    { id: 'lido', nome: 'Lido', icone: 'checkmark-circle-outline' },
    { id: 'pausado', nome: 'Pausado', icone: 'pause-circle-outline' },
    { id: 'abandonado', nome: 'Abandonado', icone: 'close-circle-outline' }
];

function organizarGenerosEmTags(genero) {
    if (!genero) return [];

    const traducoes = {
        'young adult fiction': 'Juvenil',
        'juvenile fiction': 'Juvenil',
        'young adult': 'Juvenil',
        fantasy: 'Fantasia',
        romance: 'Romance',
        romantic: 'Romance',
        historical: 'Histórico',
        history: 'História',
        mystery: 'Mistério',
        thriller: 'Suspense',
        thrillers: 'Suspense',
        fiction: 'Ficção',
        'science fiction': 'Ficção Científica',
        adventure: 'Aventura',
        horror: 'Terror',
        biography: 'Biografia',
        poetry: 'Poesia',
        classics: 'Clássicos',
        contemporary: 'Contemporâneo',
        literary: 'Literário',
        paranormal: 'Paranormal',
        dystopian: 'Distopia'
    };

    const normalizar = valor =>
        String(valor)
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .trim();

    const resultado = [];
    const encontrados = new Set();

    const partes = String(genero)
        .replace(/#/g, '')
        .split(/[/,;]+/)
        .map(item => item.trim())
        .filter(Boolean);

    for (const parte of partes) {
        const nome = traducoes[normalizar(parte)] || parte;
        const chave = normalizar(nome);

        if (!encontrados.has(chave)) {
            encontrados.add(chave);
            resultado.push(nome);
        }
    }

    return resultado;
}

// O backend usa YYYY-MM-DD; a interface exibe DD/MM/AAAA.
function dataParaTela(valor) {
    if (!valor) return '';
    const iso = String(valor).slice(0, 10);
    const partes = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return partes ? `${partes[3]}/${partes[2]}/${partes[1]}` : '';
}

function dataParaApi(valor) {
    const texto = String(valor || '').trim();
    if (!texto) return null;
    const partes = texto.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!partes) throw new Error('Informe as datas no formato DD/MM/AAAA.');

    const dia = Number(partes[1]);
    const mes = Number(partes[2]);
    const ano = Number(partes[3]);
    const bissexto = ano % 4 === 0 && (ano % 100 !== 0 || ano % 400 === 0);
    const diasMes = [31, bissexto ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

    if (ano < 1000 || mes < 1 || mes > 12 || dia < 1 || dia > diasMes[mes - 1]) {
        throw new Error('Informe uma data válida.');
    }

    return `${String(ano).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

function StatCard({ icon, titulo, valor, theme }) {
    return (
        <View
            style={[
                styles.statCard,
                {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.outline
                }
            ]}
        >
            <Ionicons
                name={icon}
                size={26}
                color={theme.colors.primary}
            />
            <Text
                style={[
                    styles.statTitle,
                    { color: theme.colors.textSecondary }
                ]}
            >
                {titulo}
            </Text>
            <Text
                style={[
                    styles.statValue,
                    { color: theme.colors.text }
                ]}
            >
                {valor ?? '—'}
            </Text>
        </View>
    );
}

export default function DetalhesLivroScreen({ route, navigation }) {
    const theme = useTheme();
    const { token } = useAuth();
    const { livroId } = route.params;

    const [livro, setLivro] = useState(null);
    const [carregando, setCarregando] = useState(true);
    const [salvandoImagem, setSalvandoImagem] = useState(false);
    const [salvandoStatus, setSalvandoStatus] = useState(false);
    const [salvandoNota, setSalvandoNota] = useState(false);
    const [salvandoResenha, setSalvandoResenha] = useState(false);
    const [salvandoProgresso, setSalvandoProgresso] = useState(false);
    const [salvandoInformacoes, setSalvandoInformacoes] = useState(false);
    const [restaurandoInformacoes, setRestaurandoInformacoes] = useState(false);

    const [dialogProgresso, setDialogProgresso] = useState(false);
    const [dialogInformacoes, setDialogInformacoes] = useState(false);
    const [dialogRestaurarInformacoes, setDialogRestaurarInformacoes] = useState(false);
    const [dialogRemover, setDialogRemover] = useState(false);
    const [dialogAparencia, setDialogAparencia] = useState(false);
    const [dialogStatus, setDialogStatus] = useState(false);
    const [dialogDatasLeitura, setDialogDatasLeitura] = useState(false);
    const [salvandoDatasLeitura, setSalvandoDatasLeitura] = useState(false);
    const [dataInicioEdicao, setDataInicioEdicao] = useState('');
    const [dataFimEdicao, setDataFimEdicao] = useState('');

    const [paginaNova, setPaginaNova] = useState('');
    const [textoResenha, setTextoResenha] = useState('');
    const [formInformacoes, setFormInformacoes] = useState({});
    const [generosEdicao, setGenerosEdicao] = useState([]);
    const [novoGenero, setNovoGenero] = useState('');

    const [erro, setErro] = useState('');
    const [aba, setAba] = useState('sobre');
    const [menuAberto, setMenuAberto] = useState(false);
    const [sinopseExpandida, setSinopseExpandida] = useState(false);

    const autorizacao = {
        Authorization: `Bearer ${token}`
    };

    useFocusEffect(
        useCallback(() => {
            carregar();
        }, [livroId, token])
    );

    async function carregar() {
        try {
            setErro('');
            setCarregando(true);

            const dados = await api(`/livros/${livroId}/detalhes`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            setLivro(dados);
            setTextoResenha(dados?.resenha || '');
        } catch (error) {
            setErro(error?.message || 'Não foi possível carregar o livro.');
        } finally {
            setCarregando(false);
        }
    }

    async function salvarNota(valor) {
        if (!livro || salvandoNota) return;

        const nota = Number(valor);

        if (
            !Number.isFinite(nota) ||
            nota < 0.5 ||
            nota > 5 ||
            !Number.isInteger(nota * 2)
        ) {
            return;
        }

        if (Number(livro.nota) === nota && livro.nota != null) {
            return;
        }

        const anterior = livro.nota;

        setErro('');
        setSalvandoNota(true);
        setLivro(atual => atual ? { ...atual, nota } : atual);

        try {
            const resultado = await api(
                `/anotacoes/livro/${livroId}/nota`,
                {
                    method: 'PUT',
                    headers: autorizacao,
                    body: JSON.stringify({ nota })
                }
            );

            setLivro(atual =>
                atual
                    ? { ...atual, nota: resultado?.nota ?? nota }
                    : atual
            );
        } catch (error) {
            setLivro(atual =>
                atual ? { ...atual, nota: anterior } : atual
            );

            setErro(error?.message || 'Não foi possível salvar a avaliação.');
        } finally {
            setSalvandoNota(false);
        }
    }

    async function removerNota() {
        if (!livro || salvandoNota) return;

        const anterior = livro.nota;

        setErro('');
        setSalvandoNota(true);
        setLivro(atual => atual ? { ...atual, nota: null } : atual);

        try {
            await api(`/anotacoes/livro/${livroId}/nota`, {
                method: 'PUT',
                headers: autorizacao,
                body: JSON.stringify({ nota: null })
            });
        } catch (error) {
            setLivro(atual =>
                atual ? { ...atual, nota: anterior } : atual
            );
            setErro(error?.message || 'Não foi possível remover a nota.');
        } finally {
            setSalvandoNota(false);
        }
    }

    async function salvarResenha() {
        if (!livro || salvandoResenha) return;

        const resenha = textoResenha.trim();

        if (resenha.length > 5000) {
            setErro('Sua opinião deve ter no máximo 5.000 caracteres.');
            return;
        }

        if (resenha === (livro.resenha || '')) return;

        try {
            setErro('');
            setSalvandoResenha(true);

            await api(`/livros/${livroId}/resenha`, {
                method: 'PUT',
                headers: autorizacao,
                body: JSON.stringify({ resenha })
            });

            setLivro(atual =>
                atual ? { ...atual, resenha } : atual
            );
            setTextoResenha(resenha);
        } catch (error) {
            setErro(error?.message || 'Não foi possível salvar a opinião.');
        } finally {
            setSalvandoResenha(false);
        }
    }

    function abrirEdicaoInformacoes() {
        if (!livro) return;

        const formulario = {};

        for (const campo of CAMPOS_INFORMACOES) {
            formulario[campo.chave] = String(livro[campo.chave] ?? '');
        }

        setFormInformacoes(formulario);
        setGenerosEdicao(organizarGenerosEmTags(livro.genero));
        setNovoGenero('');
        setDialogInformacoes(true);
    }

    function alterarCampoInformacoes(chave, valor) {
        setFormInformacoes(anterior => ({
            ...anterior,
            [chave]: valor
        }));
    }

    function normalizarGenero(valor) {
        return String(valor)
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .trim();
    }

    function adicionarGenero() {
        const nome = novoGenero
            .replace(/^#+/, '')
            .trim()
            .replace(/\s+/g, ' ');

        if (!nome) return;

        if (nome.length > 100 || /[#,;/]/.test(nome)) {
            setErro('Digite um gênero válido, sem vírgulas ou barras.');
            return;
        }

        const existe = generosEdicao.some(
            genero => normalizarGenero(genero) === normalizarGenero(nome)
        );

        if (!existe) {
            setGenerosEdicao(anterior => [...anterior, nome]);
        }

        setNovoGenero('');
    }

    function removerGenero(nome) {
        setGenerosEdicao(anterior =>
            anterior.filter(genero => genero !== nome)
        );
    }

    async function salvarInformacoes() {
        if (!livro || salvandoInformacoes) return;

        const titulo = String(formInformacoes.titulo || '').trim();

        if (!titulo) {
            setErro('O título do livro é obrigatório.');
            return;
        }

        const paginas = String(formInformacoes.total_paginas || '').trim();

        if (
            paginas &&
            (!/^\d+$/.test(paginas) ||
                !Number.isSafeInteger(Number(paginas)) ||
                Number(paginas) < 1)
        ) {
            setErro('Informe um total de páginas válido.');
            return;
        }

        if (
            paginas &&
            Number(paginas) < Number(livro.pagina_atual || 0)
        ) {
            setErro('O total de páginas não pode ser menor que o progresso atual.');
            return;
        }

        const pendente = novoGenero
            .replace(/^#+/, '')
            .trim()
            .replace(/\s+/g, ' ');

        if (pendente && (pendente.length > 100 || /[#,;/]/.test(pendente))) {
            setErro('Confira o novo gênero antes de salvar.');
            return;
        }

        const tags = [...generosEdicao];

        if (
            pendente &&
            !tags.some(genero =>
                normalizarGenero(genero) === normalizarGenero(pendente)
            )
        ) {
            tags.push(pendente);
        }

        const dados = {};

        for (const campo of CAMPOS_INFORMACOES) {
            const valor = String(formInformacoes[campo.chave] ?? '').trim();

            dados[campo.chave] = campo.numerico
                ? (valor === '' ? null : Number(valor))
                : valor;
        }

        dados.genero = tags.join(' / ');

        try {
            setErro('');
            setSalvandoInformacoes(true);

            const resultado = await api(`/livros/${livroId}/informacoes`, {
                method: 'PUT',
                headers: autorizacao,
                body: JSON.stringify(dados)
            });

            if (resultado?.livro) {
                setLivro(resultado.livro);
            } else {
                await carregar();
            }

            setGenerosEdicao(tags);
            setNovoGenero('');
            setDialogInformacoes(false);
        } catch (error) {
            setErro(
                error?.message ||
                'Não foi possível salvar as informações do livro.'
            );
        } finally {
            setSalvandoInformacoes(false);
        }
    }

    async function restaurarInformacoes() {
        if (!livro || restaurandoInformacoes) return;

        try {
            setErro('');
            setRestaurandoInformacoes(true);

            const resultado = await api(`/livros/${livroId}/informacoes`, {
                method: 'DELETE',
                headers: autorizacao
            });

            if (resultado?.livro) {
                setLivro(resultado.livro);
            } else {
                await carregar();
            }

            setDialogRestaurarInformacoes(false);
        } catch (error) {
            setErro(
                error?.message ||
                'Não foi possível restaurar as informações originais.'
            );
        } finally {
            setRestaurandoInformacoes(false);
        }
    }

    function abrirCalendarioLeitura(campo) {
        if (salvandoDatasLeitura) return;

        // Android: abre o calendário nativo sobre a janela de edição.
        if (Platform.OS !== 'android') {
            setErro('O calendário nativo desta versão está disponível no Android.');
            return;
        }

        const textoAtual = campo === 'inicio' ? dataInicioEdicao : dataFimEdicao;
        const partes = textoAtual.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
        const inicial = partes
            ? new Date(Number(partes[3]), Number(partes[2]) - 1, Number(partes[1]))
            : new Date();
        const dataInicial = Number.isNaN(inicial.getTime()) ? new Date() : inicial;

        DateTimePickerAndroid.open({
            value: dataInicial,
            mode: 'date',
            display: 'calendar',

            onValueChange: (evento, selecionada) => {
                if (!selecionada) return;

                const dia = String(selecionada.getDate()).padStart(2, '0');
                const mes = String(selecionada.getMonth() + 1).padStart(2, '0');
                const ano = String(selecionada.getFullYear()).padStart(4, '0');

                const texto = `${dia}/${mes}/${ano}`;

                setErro('');

                if (campo === 'inicio') {
                    setDataInicioEdicao(texto);
                } else {
                    setDataFimEdicao(texto);
                }
            },

            onDismiss: () => {
                // Usuário fechou o calendário sem escolher uma data.
            }
        });
    }

    function abrirEdicaoDatasLeitura() {
        if (!livro) return;
        setDataInicioEdicao(dataParaTela(livro.data_inicio));
        setDataFimEdicao(dataParaTela(livro.data_fim));
        setDialogDatasLeitura(true);
    }

    async function salvarDatasLeitura() {
        if (!livro || salvandoDatasLeitura) return;

        let data_inicio;
        let data_fim;
        try {
            data_inicio = dataParaApi(dataInicioEdicao);
            data_fim = dataParaApi(dataFimEdicao);
        } catch (error) {
            setErro(error.message);
            return;
        }

        if (data_inicio && data_fim && data_fim < data_inicio) {
            setErro('A data de término não pode ser anterior à data de início.');
            return;
        }

        try {
            setErro('');
            setSalvandoDatasLeitura(true);
            const resposta = await api(`/livros/${livroId}/datas-leitura`, {
                method: 'PUT',
                headers: autorizacao,
                body: JSON.stringify({ data_inicio, data_fim })
            });

            if (resposta?.livro) {
                setLivro(resposta.livro);
            } else {
                await carregar();
            }
            setDialogDatasLeitura(false);
        } catch (error) {
            setErro(error?.message || 'Não foi possível salvar as datas.');
        } finally {
            setSalvandoDatasLeitura(false);
        }
    }

    function abrirEdicaoProgresso() {
        if (!livro) return;

        const total = Number(livro.total_paginas);

        if (!Number.isInteger(total) || total < 1) {
            setErro(
                'Este livro precisa ter um total de páginas cadastrado.'
            );
            return;
        }

        setPaginaNova(String(livro.pagina_atual ?? 0));
        setDialogProgresso(true);
    }

    async function salvarProgresso() {
        if (!livro || salvandoProgresso) return;

        const valor = paginaNova.trim();
        const pagina = Number(valor);
        const total = Number(livro.total_paginas);

        if (!/^\d+$/.test(valor) || !Number.isSafeInteger(pagina)) {
            setErro('Informe uma página válida.');
            return;
        }

        if (pagina > total) {
            setErro(`A página não pode ultrapassar ${total}.`);
            return;
        }

        if (pagina === Number(livro.pagina_atual || 0)) {
            setDialogProgresso(false);
            return;
        }

        try {
            setErro('');
            setSalvandoProgresso(true);

            const resultado = await api(`/livros/${livroId}/progresso`, {
                method: 'PUT',
                headers: autorizacao,
                body: JSON.stringify({ pagina_atual: pagina })
            });

            setLivro(atual =>
                atual
                    ? {
                        ...atual,
                        pagina_atual: Number(resultado.pagina_atual)
                    }
                    : atual
            );

            setDialogProgresso(false);
        } catch (error) {
            setErro(error?.message || 'Não foi possível atualizar o progresso.');
        } finally {
            setSalvandoProgresso(false);
        }
    }

    function progresso() {
        const total = Number(livro?.total_paginas);

        if (!total || total < 1) return 0;

        return Math.min(
            Math.round((Number(livro.pagina_atual || 0) / total) * 100),
            100
        );
    }

    function formatarTempo(segundos) {
        const valor = Number(segundos) || 0;
        const horas = Math.floor(valor / 3600);
        const minutos = Math.floor((valor % 3600) / 60);

        return horas
            ? `${horas}h ${minutos}min`
            : `${minutos} min`;
    }

    function paginasPorMinuto() {
        const segundos = Number(livro?.tempo_total_segundos);
        const paginas = Number(livro?.paginas_lidas_sessoes);

        if (!segundos || !paginas) return '—';

        return (paginas / (segundos / 60)).toFixed(2);
    }

    async function compartilhar() {
        if (!livro) return;

        try {
            await Share.share({
                message: `${livro.titulo}${livro.autor ? ` — ${livro.autor}` : ''}`
            });
        } catch (error) {
            setErro(error?.message || 'Não foi possível compartilhar.');
        } finally {
            setMenuAberto(false);
        }
    }

    async function remover() {
        try {
            await api(`/livros/${livroId}/biblioteca`, {
                method: 'DELETE',
                headers: autorizacao
            });

            setDialogRemover(false);
            navigation.goBack();
        } catch (error) {
            setDialogRemover(false);
            setErro(error?.message || 'Não foi possível remover o livro.');
        }
    }

    async function atualizarStatus(novoStatus, abrirDepois = false) {
        if (!livro || salvandoStatus) return;

        if (novoStatus !== livro.status) {
            try {
                setErro('');
                setSalvandoStatus(true);

                await api(`/anotacoes/livro/${livroId}/status`, {
                    method: 'PUT',
                    headers: autorizacao,
                    body: JSON.stringify({ status: novoStatus })
                });

                setLivro(atual =>
                    atual ? { ...atual, status: novoStatus } : atual
                );

                try {
                    const atualizado = await api(
                        `/livros/${livroId}/detalhes`,
                        { headers: autorizacao }
                    );

                    if (atualizado) {
                        setLivro({
                            ...atualizado,
                            status: novoStatus
                        });
                    }
                } catch (erroAtualizacao) {
                    // O status já foi salvo.
                }
            } catch (error) {
                setErro(error?.message || 'Não foi possível atualizar o status.');
                return;
            } finally {
                setSalvandoStatus(false);
            }
        }

        setDialogStatus(false);

        if (abrirDepois) abrirLeitura();
    }

    function abrirLeitura() {
        navigation.navigate('Tabs', {
            screen: 'Ler',
            params: { livroId }
        });
    }

    function comecarLeitura() {
        if (salvandoStatus) return;

        if (livro.status === 'lendo') {
            abrirLeitura();
        } else {
            atualizarStatus('lendo', true);
        }
    }

    async function selecionarImagem(tipo) {
        try {
            setErro('');

            const permissao =
                await ImagePicker.requestMediaLibraryPermissionsAsync();

            if (!permissao.granted) {
                setDialogAparencia(false);
                setErro('Permita o acesso às fotos.');
                return;
            }

            const resultado =
                await ImagePicker.launchImageLibraryAsync({
                    mediaTypes: ['images'],
                    allowsEditing: true,
                    aspect: tipo === 'capa' ? [2, 3] : [1, 4],
                    quality: 0.75,
                    base64: true
                });

            if (resultado.canceled) return;

            const imagem = resultado.assets?.[0];

            if (!imagem?.base64) {
                setErro('Não foi possível ler a imagem.');
                return;
            }

            await salvarImagem(
                tipo,
                imagem.base64,
                imagem.mimeType || 'image/jpeg'
            );
        } catch (error) {
            setDialogAparencia(false);
            setErro(error?.message || 'Não foi possível selecionar a imagem.');
        }
    }

    async function salvarImagem(tipo, imagemBase64, mime) {
        try {
            setSalvandoImagem(true);

            const resposta = await api(`/livros/${livroId}/aparencia`, {
                method: 'PUT',
                headers: autorizacao,
                body: JSON.stringify({
                    tipo,
                    imagem_base64: imagemBase64,
                    mime
                })
            });

            setLivro(resposta.livro);
        } catch (error) {
            setDialogAparencia(false);
            setErro(error?.message || 'Não foi possível salvar a imagem.');
        } finally {
            setSalvandoImagem(false);
        }
    }

    async function restaurarAparencia(tipo) {
        try {
            setSalvandoImagem(true);

            const resposta = await api(
                `/livros/${livroId}/aparencia/${tipo}`,
                {
                    method: 'DELETE',
                    headers: autorizacao
                }
            );

            setLivro(resposta.livro);
        } catch (error) {
            setDialogAparencia(false);
            setErro(error?.message || 'Não foi possível restaurar a imagem.');
        } finally {
            setSalvandoImagem(false);
        }
    }

    function renderEstrelas(interativas = false) {
        const nota = Number(livro?.nota) || 0;

        return (
            <View style={styles.stars}>
                {[1, 2, 3, 4, 5].map(estrela => {
                    const nomeIcone = nota >= estrela
                        ? 'star'
                        : nota >= estrela - 0.5
                            ? 'star-half'
                            : 'star-outline';

                    const icone = (
                        <Ionicons
                            name={nomeIcone}
                            size={interativas ? 36 : 31}
                            color={
                                nota >= estrela - 0.5
                                    ? theme.colors.secondary
                                    : theme.colors.textSecondary
                            }
                        />
                    );

                    if (!interativas) {
                        return <View key={estrela}>{icone}</View>;
                    }

                    return (
                        <Pressable
                            key={estrela}
                            accessibilityRole="button"
                            accessibilityLabel={`Avaliar com ${estrela - 0.5} ou ${estrela} estrelas`}
                            disabled={salvandoNota}
                            onPress={evento => {
                                const x = evento?.nativeEvent?.locationX;
                                salvarNota(
                                    typeof x === 'number' && x < 22
                                        ? estrela - 0.5
                                        : estrela
                                );
                            }}
                            style={({ pressed }) => [
                                styles.estrelaInterativa,
                                {
                                    opacity: salvandoNota
                                        ? 0.45
                                        : pressed ? 0.65 : 1
                                }
                            ]}
                        >
                            {icone}
                        </Pressable>
                    );
                })}
            </View>
        );
    }

    function renderSobre() {
        const generosTags = organizarGenerosEmTags(livro.genero);

        return (
            <View style={styles.tabContent}>
                <View style={styles.informacoesActions}>
                    <View style={styles.informacoesHeaderText}>
                        <Text
                            style={[
                                styles.informacoesSectionTitle,
                                { color: theme.colors.text }
                            ]}
                        >
                            Informações do livro
                        </Text>

                        {Boolean(livro.possui_personalizacoes) && (
                            <Text
                                style={[
                                    styles.informacoesSubtitle,
                                    { color: theme.colors.textSecondary }
                                ]}
                            >
                                Dados personalizados para você
                            </Text>
                        )}
                    </View>

                    <Pressable
                        accessibilityRole="button"
                        onPress={abrirEdicaoInformacoes}
                        style={[
                            styles.informacoesEditButton,
                            { borderColor: theme.colors.primary }
                        ]}
                    >
                        <Ionicons
                            name="pencil-outline"
                            size={17}
                            color={theme.colors.primary}
                        />
                        <Text
                            style={[
                                styles.informacoesEditText,
                                { color: theme.colors.primary }
                            ]}
                        >
                            Editar
                        </Text>
                    </Pressable>
                </View>

                <View
                    style={[
                        styles.card,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.outline
                        }
                    ]}
                >
                    <Text
                        style={[
                            styles.cardLabel,
                            { color: theme.colors.textSecondary }
                        ]}
                    >
                        SINOPSE
                    </Text>

                    <Text
                        numberOfLines={sinopseExpandida ? undefined : 5}
                        style={[
                            styles.description,
                            { color: theme.colors.text }
                        ]}
                    >
                        {livro.descricao ||
                            'Ainda não temos uma sinopse cadastrada para este livro.'}
                    </Text>

                    {!!livro.descricao && livro.descricao.length > 220 && (
                        <Pressable
                            onPress={() =>
                                setSinopseExpandida(valor => !valor)
                            }
                            style={styles.verMais}
                        >
                            <Text
                                style={[
                                    styles.verMaisTexto,
                                    { color: theme.colors.primary }
                                ]}
                            >
                                {sinopseExpandida ? 'Ver menos' : 'Ver mais'}
                            </Text>
                            <Ionicons
                                name={sinopseExpandida ? 'chevron-up' : 'chevron-down'}
                                size={17}
                                color={theme.colors.primary}
                            />
                        </Pressable>
                    )}
                </View>

                <View style={styles.infoRow}>
                    <View
                        style={[
                            styles.infoCard,
                            {
                                backgroundColor: theme.colors.surface,
                                borderColor: theme.colors.outline
                            }
                        ]}
                    >
                        <Ionicons
                            name="document-text-outline"
                            size={25}
                            color={theme.colors.primary}
                        />
                        <Text
                            style={[
                                styles.infoLabel,
                                { color: theme.colors.textSecondary }
                            ]}
                        >
                            Total de páginas
                        </Text>
                        <Text
                            style={[
                                styles.infoValue,
                                { color: theme.colors.text }
                            ]}
                        >
                            {livro.total_paginas || '—'}
                        </Text>
                    </View>

                    <View
                        style={[
                            styles.infoCard,
                            {
                                backgroundColor: theme.colors.surface,
                                borderColor: theme.colors.outline
                            }
                        ]}
                    >
                        <Ionicons
                            name="star-outline"
                            size={26}
                            color={theme.colors.secondary}
                        />
                        <Text
                            style={[
                                styles.infoLabel,
                                { color: theme.colors.textSecondary }
                            ]}
                        >
                            Sua avaliação
                        </Text>
                        <Text
                            style={[
                                styles.infoValue,
                                { color: theme.colors.text }
                            ]}
                        >
                            {livro.nota ?? '—'}
                        </Text>
                    </View>
                </View>

                {(!!livro.editora ||
                    !!livro.ano_publicacao ||
                    !!livro.total_capitulos ||
                    !!livro.idioma ||
                    !!livro.isbn ||
                    generosTags.length > 0) && (
                        <View
                            style={[
                                styles.card,
                                {
                                    backgroundColor: theme.colors.surface,
                                    borderColor: theme.colors.outline
                                }
                            ]}
                        >
                            {!!livro.editora && (
                                <Text style={[styles.metadata, { color: theme.colors.text }]}>
                                    Editora: {livro.editora}
                                </Text>
                            )}

                            {!!livro.ano_publicacao && (
                                <Text style={[styles.metadata, { color: theme.colors.textSecondary }]}>
                                    Publicação: {livro.ano_publicacao}
                                </Text>
                            )}

                            {!!livro.total_capitulos && (
                                <Text style={[styles.metadata, { color: theme.colors.textSecondary }]}>
                                    Capítulos: {livro.total_capitulos}
                                </Text>
                            )}

                            {!!livro.idioma && (
                                <Text style={[styles.metadata, { color: theme.colors.textSecondary }]}>
                                    Idioma: {livro.idioma}
                                </Text>
                            )}

                            {!!livro.isbn && (
                                <Text style={[styles.metadata, { color: theme.colors.textSecondary }]}>
                                    ISBN: {livro.isbn}
                                </Text>
                            )}

                            {generosTags.length > 0 && (
                                <View style={{ marginTop: 16 }}>
                                    <Text
                                        style={[
                                            styles.cardLabel,
                                            {
                                                color: theme.colors.textSecondary,
                                                marginBottom: 12
                                            }
                                        ]}
                                    >
                                        GÊNEROS
                                    </Text>

                                    <View
                                        style={{
                                            flexDirection: 'row',
                                            flexWrap: 'wrap',
                                            gap: 8
                                        }}
                                    >
                                        {generosTags.map(genero => (
                                            <View
                                                key={genero}
                                                style={{
                                                    backgroundColor: theme.colors.surfaceVariant,
                                                    borderRadius: 20,
                                                    paddingHorizontal: 13,
                                                    paddingVertical: 8
                                                }}
                                            >
                                                <Text
                                                    style={{
                                                        color: theme.colors.primary,
                                                        fontSize: 12,
                                                        fontWeight: '600'
                                                    }}
                                                >
                                                    #{genero.replace(/\s+/g, '')}
                                                </Text>
                                            </View>
                                        ))}
                                    </View>
                                </View>
                            )}
                        </View>
                    )}

                <View
                    style={[
                        styles.card,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.outline
                        }
                    ]}
                >
                    <View style={styles.informacoesActions}>
                        <View style={styles.informacoesHeaderText}>
                            <Text style={[styles.informacoesSectionTitle, { color: theme.colors.text }]}>
                                Histórico de leitura
                            </Text>
                            <Text style={[styles.informacoesSubtitle, { color: theme.colors.textSecondary }]}>
                                Datas opcionais da sua biblioteca
                            </Text>
                        </View>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Editar datas de leitura"
                            onPress={abrirEdicaoDatasLeitura}
                            style={[styles.informacoesEditButton, { borderColor: theme.colors.primary }]}
                        >
                            <Ionicons name="calendar-outline" size={17} color={theme.colors.primary} />
                            <Text style={[styles.informacoesEditText, { color: theme.colors.primary }]}>
                                Editar
                            </Text>
                        </Pressable>
                    </View>
                    <Text style={[styles.metadata, { color: theme.colors.textSecondary }]}>
                        Início: {dataParaTela(livro.data_inicio) || 'Não informado'}
                    </Text>
                    <Text style={[styles.metadata, { color: theme.colors.textSecondary }]}>
                        Término: {dataParaTela(livro.data_fim) || 'Não informado'}
                    </Text>
                </View>
            </View>
        );
    }

    function renderInsights() {
        return (
            <View style={styles.tabContent}>
                <View
                    style={[
                        styles.card,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.outline
                        }
                    ]}
                >
                    <View style={styles.cardHeader}>
                        <Text
                            style={[
                                styles.cardLabel,
                                { color: theme.colors.textSecondary }
                            ]}
                        >
                            PROGRESSO
                        </Text>
                        <Text
                            style={[
                                styles.progressNumber,
                                { color: theme.colors.text }
                            ]}
                        >
                            {progresso()}%
                        </Text>
                    </View>

                    <View
                        style={[
                            styles.progressTrack,
                            { backgroundColor: theme.colors.surfaceVariant }
                        ]}
                    >
                        <View
                            style={[
                                styles.progressFill,
                                {
                                    width: `${progresso()}%`,
                                    backgroundColor: theme.colors.primary
                                }
                            ]}
                        />
                    </View>

                    <View style={styles.insightProgressFooter}>
                        <Text
                            style={[
                                styles.progressDescription,
                                { color: theme.colors.textSecondary }
                            ]}
                        >
                            {livro.status === 'lido'
                                ? 'Concluído'
                                : `${livro.pagina_atual || 0} de ${livro.total_paginas || '?'} páginas`}
                        </Text>
                        <Pressable
                            onPress={abrirEdicaoProgresso}
                            style={styles.editProgressButton}
                        >
                            <Ionicons
                                name="pencil-outline"
                                size={17}
                                color={theme.colors.primary}
                            />
                            <Text
                                style={[
                                    styles.editProgressText,
                                    { color: theme.colors.primary }
                                ]}
                            >
                                Editar
                            </Text>
                        </Pressable>
                    </View>
                </View>

                <View style={styles.statsGrid}>
                    <StatCard
                        icon="calendar-outline"
                        titulo="Dias para terminar"
                        valor={livro.dias_para_terminar || '—'}
                        theme={theme}
                    />
                    <StatCard
                        icon="repeat-outline"
                        titulo="Total de sessões"
                        valor={livro.total_sessoes}
                        theme={theme}
                    />
                    <StatCard
                        icon="time-outline"
                        titulo="Tempo de leitura"
                        valor={formatarTempo(livro.tempo_total_segundos)}
                        theme={theme}
                    />
                    <StatCard
                        icon="speedometer-outline"
                        titulo="Páginas / minuto"
                        valor={paginasPorMinuto()}
                        theme={theme}
                    />
                </View>
            </View>
        );
    }

    function renderAvaliacao() {
        const resenhaAlterada =
            textoResenha.trim() !== (livro.resenha || '');

        return (
            <View style={styles.tabContent}>
                <View
                    style={[
                        styles.card,
                        styles.ratingCard,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.outline
                        }
                    ]}
                >
                    <Text
                        variant="titleLarge"
                        style={[
                            styles.ratingTitle,
                            { color: theme.colors.text }
                        ]}
                    >
                        Sua avaliação
                    </Text>

                    <Text
                        style={[
                            styles.ratingInstruction,
                            { color: theme.colors.textSecondary }
                        ]}
                    >
                        Toque na metade esquerda ou direita de
                        cada estrela para avaliar de 0,5 em 0,5.
                    </Text>

                    {renderEstrelas(true)}

                    {salvandoNota ? (
                        <View style={styles.ratingSaving}>
                            <ActivityIndicator
                                size="small"
                                color={theme.colors.primary}
                            />
                            <Text style={{ color: theme.colors.textSecondary }}>
                                Salvando avaliação...
                            </Text>
                        </View>
                    ) : (
                        <Text
                            style={[
                                styles.ratingDescription,
                                { color: theme.colors.textSecondary }
                            ]}
                        >
                            {livro.nota != null
                                ? `${Number(livro.nota).toFixed(1).replace('.', ',')} de 5 estrelas`
                                : 'Você ainda não avaliou este livro.'}
                        </Text>
                    )}

                    {livro.nota != null && (
                        <Button
                            onPress={removerNota}
                            disabled={salvandoNota}
                            textColor={theme.colors.textSecondary}
                        >
                            Remover nota
                        </Button>
                    )}
                </View>

                <View
                    style={[
                        styles.card,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.outline
                        }
                    ]}
                >
                    <Text
                        style={[
                            styles.reviewTitle,
                            { color: theme.colors.text }
                        ]}
                    >
                        O que achou do livro?
                    </Text>

                    <Text
                        style={[
                            styles.reviewDescription,
                            { color: theme.colors.textSecondary }
                        ]}
                    >
                        Escreva sua opinião pessoal. Você pode
                        editá-la quando quiser.
                    </Text>

                    <TextInput
                        value={textoResenha}
                        onChangeText={setTextoResenha}
                        multiline
                        textAlignVertical="top"
                        placeholder="O que achou da história, dos personagens, do final...?"
                        placeholderTextColor={theme.colors.textSecondary}
                        maxLength={5000}
                        editable={!salvandoResenha}
                        style={[
                            styles.reviewInput,
                            {
                                color: theme.colors.text,
                                backgroundColor: theme.colors.background,
                                borderColor: theme.colors.outline
                            }
                        ]}
                    />

                    <Text
                        style={[
                            styles.reviewCount,
                            { color: theme.colors.textSecondary }
                        ]}
                    >
                        {textoResenha.length}/5000
                    </Text>

                    <Button
                        mode="contained"
                        icon="content-save-outline"
                        onPress={salvarResenha}
                        loading={salvandoResenha}
                        disabled={salvandoResenha || !resenhaAlterada}
                        style={styles.reviewButton}
                    >
                        Salvar opinião
                    </Button>
                </View>
            </View>
        );
    }

    if (carregando) {
        return (
            <SafeAreaView
                style={[
                    styles.loadingScreen,
                    { backgroundColor: theme.colors.background }
                ]}
            >
                <ActivityIndicator
                    size="large"
                    color={theme.colors.primary}
                />
            </SafeAreaView>
        );
    }

    if (!livro) {
        return (
            <SafeAreaView
                style={[
                    styles.loadingScreen,
                    { backgroundColor: theme.colors.background }
                ]}
            >
                <Text style={{ color: theme.colors.text }}>
                    Livro não encontrado.
                </Text>
                <Button onPress={() => navigation.goBack()}>
                    Voltar
                </Button>
            </SafeAreaView>
        );
    }

    const statusAtual = OPCOES_STATUS.find(
        opcao => opcao.id === livro.status
    );

    return (
        <SafeAreaView
            style={[
                styles.container,
                { backgroundColor: theme.colors.background }
            ]}
        >
            <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.content}
            >
                <View style={styles.topBar}>
                    <Pressable
                        onPress={() => navigation.goBack()}
                        style={[
                            styles.circleButton,
                            { backgroundColor: theme.colors.surface }
                        ]}
                    >
                        <Ionicons
                            name="chevron-back"
                            size={29}
                            color={theme.colors.text}
                        />
                    </Pressable>

                    <Pressable
                        onPress={() => setMenuAberto(!menuAberto)}
                        style={[
                            styles.circleButton,
                            { backgroundColor: theme.colors.surface }
                        ]}
                    >
                        <Ionicons
                            name="ellipsis-vertical"
                            size={26}
                            color={theme.colors.text}
                        />
                    </Pressable>

                    {menuAberto && (
                        <View
                            style={[
                                styles.menu,
                                {
                                    backgroundColor: theme.colors.surface,
                                    borderColor: theme.colors.outline
                                }
                            ]}
                        >
                            <Pressable
                                onPress={compartilhar}
                                style={styles.menuItem}
                            >
                                <Ionicons
                                    name="share-social-outline"
                                    size={22}
                                    color={theme.colors.text}
                                />
                                <Text
                                    style={[
                                        styles.menuText,
                                        { color: theme.colors.text }
                                    ]}
                                >
                                    Compartilhar livro
                                </Text>
                            </Pressable>

                            <Pressable
                                onPress={() => {
                                    setMenuAberto(false);
                                    setDialogAparencia(true);
                                }}
                                style={styles.menuItem}
                            >
                                <Ionicons
                                    name="images-outline"
                                    size={22}
                                    color={theme.colors.text}
                                />
                                <Text
                                    style={[
                                        styles.menuText,
                                        { color: theme.colors.text }
                                    ]}
                                >
                                    Personalizar aparência
                                </Text>
                            </Pressable>

                            <Pressable
                                onPress={() => {
                                    setMenuAberto(false);
                                    navigation.navigate('ArrumarEstante');
                                }}
                                style={styles.menuItem}
                            >
                                <Ionicons
                                    name="albums-outline"
                                    size={22}
                                    color={theme.colors.text}
                                />
                                <Text
                                    style={[
                                        styles.menuText,
                                        { color: theme.colors.text }
                                    ]}
                                >
                                    Organizar na estante
                                </Text>
                            </Pressable>

                            <Pressable
                                onPress={() => {
                                    setMenuAberto(false);
                                    setDialogRemover(true);
                                }}
                                style={styles.menuItem}
                            >
                                <Ionicons
                                    name="trash-outline"
                                    size={22}
                                    color={theme.colors.error}
                                />
                                <Text
                                    style={[
                                        styles.menuText,
                                        { color: theme.colors.error }
                                    ]}
                                >
                                    Remover da biblioteca
                                </Text>
                            </Pressable>
                        </View>
                    )}
                </View>

                <View style={styles.hero}>
                    <View style={styles.bookAppearance}>
                        <Pressable
                            disabled={salvandoImagem}
                            onPress={() => selecionarImagem('lombada')}
                            style={[
                                styles.spineButton,
                                {
                                    borderColor: theme.colors.outline,
                                    backgroundColor: livro.lombada_url
                                        ? 'transparent'
                                        : theme.colors.surface
                                }
                            ]}
                        >
                            {salvandoImagem ? (
                                <ActivityIndicator color={theme.colors.primary} />
                            ) : livro.lombada_url ? (
                                <>
                                    <Image
                                        source={{ uri: livro.lombada_url }}
                                        resizeMode="cover"
                                        style={styles.heroSpine}
                                    />
                                    <View
                                        style={[
                                            styles.spineEdit,
                                            { backgroundColor: theme.colors.primary }
                                        ]}
                                    >
                                        <Ionicons
                                            name="add"
                                            size={14}
                                            color={theme.colors.onPrimary}
                                        />
                                    </View>
                                </>
                            ) : (
                                <Ionicons
                                    name="add"
                                    size={33}
                                    color={theme.colors.textSecondary}
                                />
                            )}
                        </Pressable>

                        <BookCover
                            uri={livro.capa_url}
                            isbn={livro.isbn}
                            titulo={livro.titulo}
                            style={styles.cover}
                            iconSize={42}
                        />
                    </View>

                    {renderEstrelas(true)}

                    <Text
                        variant="headlineMedium"
                        style={[
                            styles.bookTitle,
                            { color: theme.colors.text }
                        ]}
                    >
                        {livro.titulo}
                    </Text>

                    <Text
                        variant="titleMedium"
                        style={[
                            styles.author,
                            { color: theme.colors.textSecondary }
                        ]}
                    >
                        {livro.autor || 'Autor não informado'}
                    </Text>

                    <Pressable
                        onPress={() => setDialogStatus(true)}
                        disabled={salvandoStatus}
                        style={[
                            styles.statusButton,
                            {
                                backgroundColor: theme.colors.surface,
                                borderColor: theme.colors.outline
                            }
                        ]}
                    >
                        <Ionicons
                            name={statusAtual?.icone || 'book-outline'}
                            size={19}
                            color={theme.colors.primary}
                        />
                        <Text
                            style={[
                                styles.statusButtonText,
                                { color: theme.colors.text }
                            ]}
                        >
                            {statusAtual?.nome || 'Definir status'}
                        </Text>
                        <Ionicons
                            name="chevron-down"
                            size={17}
                            color={theme.colors.textSecondary}
                        />
                    </Pressable>

                    {!!livro.total_paginas && (
                        <>
                            <View
                                style={[
                                    styles.mainProgressTrack,
                                    { backgroundColor: theme.colors.surfaceVariant }
                                ]}
                            >
                                <View
                                    style={[
                                        styles.mainProgressFill,
                                        {
                                            width: `${progresso()}%`,
                                            backgroundColor: theme.colors.primary
                                        }
                                    ]}
                                />
                            </View>

                            <View style={styles.mainProgressRow}>
                                <Text
                                    style={[
                                        styles.pageProgress,
                                        { color: theme.colors.textSecondary }
                                    ]}
                                >
                                    {livro.pagina_atual || 0} / {livro.total_paginas} páginas · {progresso()}% completo
                                </Text>
                                <Pressable
                                    onPress={abrirEdicaoProgresso}
                                    style={styles.editProgressButton}
                                >
                                    <Ionicons
                                        name="pencil-outline"
                                        size={17}
                                        color={theme.colors.primary}
                                    />
                                </Pressable>
                            </View>
                        </>
                    )}
                </View>

                <View style={styles.tabs}>
                    {[
                        ['sobre', 'book-outline', 'Sobre'],
                        ['insights', 'bulb-outline', 'Insights'],
                        ['avaliacao', 'star-outline', 'Avaliação']
                    ].map(([id, icone, titulo]) => (
                        <Pressable
                            key={id}
                            onPress={() => setAba(id)}
                            style={[
                                styles.tab,
                                aba === id && {
                                    backgroundColor: theme.colors.surface
                                }
                            ]}
                        >
                            <Ionicons
                                name={icone}
                                size={21}
                                color={
                                    aba === id
                                        ? theme.colors.primary
                                        : theme.colors.textSecondary
                                }
                            />
                            <Text
                                style={{
                                    color: aba === id
                                        ? theme.colors.text
                                        : theme.colors.textSecondary,
                                    fontWeight: aba === id ? '700' : '500'
                                }}
                            >
                                {titulo}
                            </Text>
                        </Pressable>
                    ))}
                </View>

                {aba === 'sobre' && renderSobre()}
                {aba === 'insights' && renderInsights()}
                {aba === 'avaliacao' && renderAvaliacao()}
            </ScrollView>

            <View
                style={[
                    styles.bottomActions,
                    {
                        backgroundColor: theme.colors.background,
                        borderColor: theme.colors.outline
                    }
                ]}
            >
                <Pressable
                    onPress={() => navigation.navigate('ArrumarEstante')}
                    style={[
                        styles.secondaryButton,
                        { borderColor: theme.colors.primary }
                    ]}
                >
                    <Ionicons
                        name="bookmark-outline"
                        size={20}
                        color={theme.colors.primary}
                    />
                    <Text
                        style={[
                            styles.secondaryButtonText,
                            { color: theme.colors.primary }
                        ]}
                    >
                        Organizar estante
                    </Text>
                </Pressable>

                <Pressable
                    onPress={comecarLeitura}
                    disabled={salvandoStatus}
                    style={[
                        styles.primaryButton,
                        {
                            backgroundColor: theme.colors.primary,
                            opacity: salvandoStatus ? 0.6 : 1
                        }
                    ]}
                >
                    {salvandoStatus ? (
                        <ActivityIndicator color={theme.colors.onPrimary} />
                    ) : (
                        <Ionicons
                            name="play"
                            size={19}
                            color={theme.colors.onPrimary}
                        />
                    )}
                    <Text
                        style={[
                            styles.primaryButtonText,
                            { color: theme.colors.onPrimary }
                        ]}
                    >
                        {salvandoStatus
                            ? 'Salvando...'
                            : livro.status === 'lido'
                                ? 'Ler novamente'
                                : livro.status === 'lendo'
                                    ? 'Continuar lendo'
                                    : 'Começar leitura'}
                    </Text>
                </Pressable>
            </View>

            <Portal>
                <Dialog
                    visible={dialogInformacoes}
                    onDismiss={() => {
                        if (!salvandoInformacoes) setDialogInformacoes(false);
                    }}
                    style={{ backgroundColor: theme.colors.surface }}
                >
                    <Dialog.Title style={{ color: theme.colors.text }}>
                        Editar informações
                    </Dialog.Title>

                    <Dialog.Content>
                        <ScrollView
                            style={styles.informacoesScroll}
                            keyboardShouldPersistTaps="handled"
                            showsVerticalScrollIndicator={false}
                        >
                            <Text
                                style={[
                                    styles.informacoesHelper,
                                    { color: theme.colors.textSecondary }
                                ]}
                            >
                                As alterações serão visíveis apenas na sua biblioteca.
                                Os dados do catálogo serão preservados.
                            </Text>

                            {CAMPOS_INFORMACOES.map(campo => (
                                <View
                                    key={campo.chave}
                                    style={styles.informacoesCampo}
                                >
                                    <Text
                                        style={[
                                            styles.informacoesLabel,
                                            { color: theme.colors.text }
                                        ]}
                                    >
                                        {campo.rotulo}
                                    </Text>

                                    {campo.chave === 'genero' ? (
                                        <View>
                                            <View
                                                style={{
                                                    flexDirection: 'row',
                                                    flexWrap: 'wrap',
                                                    gap: 8,
                                                    marginBottom: 12
                                                }}
                                            >
                                                {generosEdicao.map(genero => (
                                                    <Pressable
                                                        key={genero}
                                                        disabled={salvandoInformacoes}
                                                        onPress={() => removerGenero(genero)}
                                                        style={{
                                                            flexDirection: 'row',
                                                            alignItems: 'center',
                                                            gap: 7,
                                                            backgroundColor: theme.colors.surfaceVariant,
                                                            borderRadius: 20,
                                                            paddingHorizontal: 12,
                                                            paddingVertical: 8
                                                        }}
                                                    >
                                                        <Text
                                                            style={{
                                                                color: theme.colors.primary,
                                                                fontSize: 12,
                                                                fontWeight: '600'
                                                            }}
                                                        >
                                                            #{genero.replace(/\s+/g, '')}
                                                        </Text>
                                                        <Ionicons
                                                            name="close-circle"
                                                            size={17}
                                                            color={theme.colors.textSecondary}
                                                        />
                                                    </Pressable>
                                                ))}
                                            </View>

                                            <View
                                                style={{
                                                    flexDirection: 'row',
                                                    alignItems: 'center',
                                                    gap: 8
                                                }}
                                            >
                                                <TextInput
                                                    value={novoGenero}
                                                    onChangeText={setNovoGenero}
                                                    placeholder="Ex.: Fantasia"
                                                    placeholderTextColor={theme.colors.textSecondary}
                                                    maxLength={100}
                                                    editable={!salvandoInformacoes}
                                                    onSubmitEditing={adicionarGenero}
                                                    returnKeyType="done"
                                                    style={[
                                                        styles.informacoesInput,
                                                        {
                                                            flex: 1,
                                                            color: theme.colors.text,
                                                            backgroundColor: theme.colors.background,
                                                            borderColor: theme.colors.outline
                                                        }
                                                    ]}
                                                />
                                                <Pressable
                                                    onPress={adicionarGenero}
                                                    disabled={salvandoInformacoes}
                                                    style={{
                                                        width: 46,
                                                        height: 46,
                                                        borderRadius: 14,
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        backgroundColor: theme.colors.primary
                                                    }}
                                                >
                                                    <Ionicons
                                                        name="add"
                                                        size={24}
                                                        color={theme.colors.onPrimary}
                                                    />
                                                </Pressable>
                                            </View>

                                            <Text
                                                style={{
                                                    fontSize: 11,
                                                    marginTop: 8,
                                                    color: theme.colors.textSecondary
                                                }}
                                            >
                                                Toque no + para adicionar ou no X para remover.
                                            </Text>
                                        </View>
                                    ) : (
                                        <TextInput
                                            value={formInformacoes[campo.chave] ?? ''}
                                            onChangeText={valor =>
                                                alterarCampoInformacoes(
                                                    campo.chave,
                                                    valor
                                                )
                                            }
                                            placeholder={campo.rotulo}
                                            placeholderTextColor={theme.colors.textSecondary}
                                            keyboardType={campo.numerico ? 'number-pad' : 'default'}
                                            multiline={Boolean(campo.multiline)}
                                            textAlignVertical={campo.multiline ? 'top' : 'center'}
                                            maxLength={campo.limite || 9}
                                            editable={!salvandoInformacoes}
                                            style={[
                                                styles.informacoesInput,
                                                campo.multiline && styles.informacoesMultiline,
                                                {
                                                    color: theme.colors.text,
                                                    backgroundColor: theme.colors.background,
                                                    borderColor: theme.colors.outline
                                                }
                                            ]}
                                        />
                                    )}
                                </View>
                            ))}
                        </ScrollView>
                    </Dialog.Content>

                    <Dialog.Actions>
                        {Boolean(livro.possui_personalizacoes) && (
                            <Button
                                disabled={salvandoInformacoes}
                                textColor={theme.colors.textSecondary}
                                onPress={() => {
                                    setDialogInformacoes(false);
                                    setDialogRestaurarInformacoes(true);
                                }}
                            >
                                Restaurar
                            </Button>
                        )}
                        <Button
                            disabled={salvandoInformacoes}
                            onPress={() => setDialogInformacoes(false)}
                        >
                            Cancelar
                        </Button>
                        <Button
                            loading={salvandoInformacoes}
                            disabled={salvandoInformacoes}
                            onPress={salvarInformacoes}
                        >
                            Salvar
                        </Button>
                    </Dialog.Actions>
                </Dialog>

                <Dialog
                    visible={dialogRestaurarInformacoes}
                    onDismiss={() => {
                        if (!restaurandoInformacoes) {
                            setDialogRestaurarInformacoes(false);
                        }
                    }}
                    style={{ backgroundColor: theme.colors.surface }}
                >
                    <Dialog.Title style={{ color: theme.colors.text }}>
                        Restaurar dados do catálogo?
                    </Dialog.Title>
                    <Dialog.Content>
                        <Text style={{ color: theme.colors.textSecondary }}>
                            Suas informações personalizadas serão removidas.
                            O progresso, as notas e a resenha serão mantidos.
                        </Text>
                    </Dialog.Content>
                    <Dialog.Actions>
                        <Button
                            disabled={restaurandoInformacoes}
                            onPress={() => setDialogRestaurarInformacoes(false)}
                        >
                            Cancelar
                        </Button>
                        <Button
                            loading={restaurandoInformacoes}
                            disabled={restaurandoInformacoes}
                            onPress={restaurarInformacoes}
                        >
                            Restaurar
                        </Button>
                    </Dialog.Actions>
                </Dialog>

                <Dialog
                    visible={dialogDatasLeitura}
                    onDismiss={() => {
                        if (!salvandoDatasLeitura) setDialogDatasLeitura(false);
                    }}
                    style={{ backgroundColor: theme.colors.surface }}
                >
                    <Dialog.Title style={{ color: theme.colors.text }}>
                        Datas de leitura
                    </Dialog.Title>
                    <Dialog.Content>
                        <Text style={[styles.informacoesHelper, { color: theme.colors.textSecondary }]}>
                            Preencha uma, as duas ou nenhuma. Para apagar uma data, deixe o campo vazio.
                        </Text>
                        <View style={styles.informacoesCampo}>
                            <Text style={[styles.informacoesLabel, { color: theme.colors.text }]}>
                                Data de início (opcional)
                            </Text>
                            <View style={styles.dateFieldRow}>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="Abrir calendário da data de início"
                                    disabled={salvandoDatasLeitura}
                                    onPress={() => abrirCalendarioLeitura('inicio')}
                                    style={[styles.dateInput, styles.datePickerButton, {
                                        backgroundColor: theme.colors.background,
                                        borderColor: theme.colors.outline
                                    }]}
                                >
                                    <Text style={{ color: dataInicioEdicao ? theme.colors.text : theme.colors.textSecondary }}>
                                        {dataInicioEdicao || 'Selecionar data'}
                                    </Text>
                                    <Ionicons name="calendar-outline" size={22} color={theme.colors.primary} />
                                </Pressable>
                                {!!dataInicioEdicao && (
                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityLabel="Limpar data de início"
                                        disabled={salvandoDatasLeitura}
                                        onPress={() => setDataInicioEdicao('')}
                                        style={styles.dateClearButton}
                                    >
                                        <Ionicons name="close-circle-outline" size={25} color={theme.colors.textSecondary} />
                                    </Pressable>
                                )}
                            </View>
                        </View>
                        <View style={styles.informacoesCampo}>
                            <Text style={[styles.informacoesLabel, { color: theme.colors.text }]}>
                                Data de término (opcional)
                            </Text>
                            <View style={styles.dateFieldRow}>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="Abrir calendário da data de término"
                                    disabled={salvandoDatasLeitura}
                                    onPress={() => abrirCalendarioLeitura('fim')}
                                    style={[styles.dateInput, styles.datePickerButton, {
                                        backgroundColor: theme.colors.background,
                                        borderColor: theme.colors.outline
                                    }]}
                                >
                                    <Text style={{ color: dataFimEdicao ? theme.colors.text : theme.colors.textSecondary }}>
                                        {dataFimEdicao || 'Selecionar data'}
                                    </Text>
                                    <Ionicons name="calendar-outline" size={22} color={theme.colors.primary} />
                                </Pressable>
                                {!!dataFimEdicao && (
                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityLabel="Limpar data de término"
                                        disabled={salvandoDatasLeitura}
                                        onPress={() => setDataFimEdicao('')}
                                        style={styles.dateClearButton}
                                    >
                                        <Ionicons name="close-circle-outline" size={25} color={theme.colors.textSecondary} />
                                    </Pressable>
                                )}
                            </View>
                        </View>
                    </Dialog.Content>
                    <Dialog.Actions>
                        <Button disabled={salvandoDatasLeitura} onPress={() => setDialogDatasLeitura(false)}>
                            Cancelar
                        </Button>
                        <Button loading={salvandoDatasLeitura} disabled={salvandoDatasLeitura} onPress={salvarDatasLeitura}>
                            Salvar
                        </Button>
                    </Dialog.Actions>
                </Dialog>

                <Dialog
                    visible={dialogProgresso}
                    onDismiss={() => {
                        if (!salvandoProgresso) setDialogProgresso(false);
                    }}
                    style={{ backgroundColor: theme.colors.surface }}
                >
                    <Dialog.Title style={{ color: theme.colors.text }}>
                        Editar progresso
                    </Dialog.Title>
                    <Dialog.Content>
                        <Text
                            style={[
                                styles.editProgressHint,
                                { color: theme.colors.textSecondary }
                            ]}
                        >
                            Em qual página você está? Este ajuste não altera
                            o tempo, as sessões ou o status do livro.
                        </Text>
                        <TextInput
                            value={paginaNova}
                            onChangeText={setPaginaNova}
                            placeholder="Página atual"
                            placeholderTextColor={theme.colors.textSecondary}
                            keyboardType="number-pad"
                            maxLength={9}
                            selectTextOnFocus
                            editable={!salvandoProgresso}
                            style={[
                                styles.editProgressInput,
                                {
                                    color: theme.colors.text,
                                    backgroundColor: theme.colors.background,
                                    borderColor: theme.colors.outline
                                }
                            ]}
                        />
                        <Text
                            style={[
                                styles.editProgressLimit,
                                { color: theme.colors.textSecondary }
                            ]}
                        >
                            Página máxima: {livro.total_paginas}
                        </Text>
                    </Dialog.Content>
                    <Dialog.Actions>
                        <Button
                            disabled={salvandoProgresso}
                            onPress={() => setDialogProgresso(false)}
                        >
                            Cancelar
                        </Button>
                        <Button
                            loading={salvandoProgresso}
                            disabled={salvandoProgresso}
                            onPress={salvarProgresso}
                        >
                            Salvar
                        </Button>
                    </Dialog.Actions>
                </Dialog>

                <Dialog
                    visible={dialogStatus}
                    onDismiss={() => {
                        if (!salvandoStatus) setDialogStatus(false);
                    }}
                    style={{ backgroundColor: theme.colors.surface }}
                >
                    <Dialog.Title style={{ color: theme.colors.text }}>
                        Status de leitura
                    </Dialog.Title>
                    <Dialog.Content>
                        <Text
                            style={[
                                styles.statusDescription,
                                { color: theme.colors.textSecondary }
                            ]}
                        >
                            Como está sua leitura deste livro?
                        </Text>

                        {OPCOES_STATUS.map(opcao => {
                            const selecionado = livro.status === opcao.id;

                            return (
                                <Pressable
                                    key={opcao.id}
                                    disabled={salvandoStatus}
                                    onPress={() => atualizarStatus(opcao.id)}
                                    style={[
                                        styles.statusOption,
                                        {
                                            backgroundColor: selecionado
                                                ? theme.colors.surfaceVariant
                                                : theme.colors.surface,
                                            borderColor: selecionado
                                                ? theme.colors.primary
                                                : theme.colors.outline
                                        }
                                    ]}
                                >
                                    <Ionicons
                                        name={opcao.icone}
                                        size={21}
                                        color={
                                            selecionado
                                                ? theme.colors.primary
                                                : theme.colors.textSecondary
                                        }
                                    />
                                    <Text
                                        style={[
                                            styles.statusOptionText,
                                            { color: theme.colors.text }
                                        ]}
                                    >
                                        {opcao.nome}
                                    </Text>
                                    {selecionado && (
                                        <Ionicons
                                            name="checkmark-circle"
                                            size={22}
                                            color={theme.colors.primary}
                                        />
                                    )}
                                </Pressable>
                            );
                        })}
                    </Dialog.Content>
                    <Dialog.Actions>
                        <Button
                            disabled={salvandoStatus}
                            onPress={() => setDialogStatus(false)}
                        >
                            Fechar
                        </Button>
                    </Dialog.Actions>
                </Dialog>

                <Dialog
                    visible={dialogAparencia}
                    onDismiss={() => {
                        if (!salvandoImagem) setDialogAparencia(false);
                    }}
                    style={{ backgroundColor: theme.colors.surface }}
                >
                    <Dialog.Title style={{ color: theme.colors.text }}>
                        Personalizar aparência
                    </Dialog.Title>
                    <Dialog.Content>
                        <ScrollView
                            showsVerticalScrollIndicator={false}
                            style={styles.appearanceScroll}
                        >
                            <Text
                                style={[
                                    styles.appearanceExplanation,
                                    { color: theme.colors.textSecondary }
                                ]}
                            >
                                Se o livro não tiver uma imagem cadastrada,
                                a primeira poderá ser usada por todos.
                                Se já houver uma imagem, a alteração ficará
                                apenas na sua conta.
                            </Text>

                            <View
                                style={[
                                    styles.appearanceCard,
                                    { backgroundColor: theme.colors.surfaceVariant }
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.appearanceTitle,
                                        { color: theme.colors.text }
                                    ]}
                                >
                                    Capa
                                </Text>
                                <BookCover
                                    uri={livro.capa_url}
                                    isbn={livro.isbn}
                                    titulo={livro.titulo}
                                    style={styles.appearanceCover}
                                    iconSize={28}
                                />
                                <Text
                                    style={[
                                        styles.appearanceStatus,
                                        { color: theme.colors.textSecondary }
                                    ]}
                                >
                                    {livro.capa_personalizada_url
                                        ? 'Capa personalizada somente para você'
                                        : livro.capa_original_url
                                            ? 'Capa principal do livro'
                                            : 'Sem capa cadastrada'}
                                </Text>
                                <Button
                                    mode="outlined"
                                    icon="image-outline"
                                    disabled={salvandoImagem}
                                    onPress={() => selecionarImagem('capa')}
                                    style={styles.appearanceButton}
                                >
                                    Trocar capa
                                </Button>
                                {!!livro.capa_personalizada_url && (
                                    <Button
                                        disabled={salvandoImagem}
                                        onPress={() => restaurarAparencia('capa')}
                                    >
                                        Usar capa original
                                    </Button>
                                )}
                            </View>

                            <View
                                style={[
                                    styles.appearanceCard,
                                    { backgroundColor: theme.colors.surfaceVariant }
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.appearanceTitle,
                                        { color: theme.colors.text }
                                    ]}
                                >
                                    Lombada
                                </Text>
                                {livro.lombada_url ? (
                                    <Image
                                        source={{ uri: livro.lombada_url }}
                                        resizeMode="cover"
                                        style={styles.appearanceSpine}
                                    />
                                ) : (
                                    <View
                                        style={[
                                            styles.appearanceSpine,
                                            styles.spineEmpty,
                                            { backgroundColor: theme.colors.surface }
                                        ]}
                                    >
                                        <Ionicons
                                            name="book-outline"
                                            size={26}
                                            color={theme.colors.textSecondary}
                                        />
                                    </View>
                                )}
                                <Text
                                    style={[
                                        styles.appearanceStatus,
                                        { color: theme.colors.textSecondary }
                                    ]}
                                >
                                    {livro.lombada_personalizada_url
                                        ? 'Lombada personalizada somente para você'
                                        : livro.lombada_original_url
                                            ? 'Lombada principal do livro'
                                            : 'Sem lombada cadastrada'}
                                </Text>
                                <Button
                                    mode="outlined"
                                    icon="image-outline"
                                    disabled={salvandoImagem}
                                    onPress={() => selecionarImagem('lombada')}
                                    style={styles.appearanceButton}
                                >
                                    Trocar lombada
                                </Button>
                                {!!livro.lombada_personalizada_url && (
                                    <Button
                                        disabled={salvandoImagem}
                                        onPress={() => restaurarAparencia('lombada')}
                                    >
                                        Usar lombada original
                                    </Button>
                                )}
                            </View>

                            {salvandoImagem && (
                                <View style={styles.savingArea}>
                                    <ActivityIndicator color={theme.colors.primary} />
                                    <Text style={{ color: theme.colors.textSecondary }}>
                                        Salvando imagem...
                                    </Text>
                                </View>
                            )}
                        </ScrollView>
                    </Dialog.Content>
                    <Dialog.Actions>
                        <Button
                            disabled={salvandoImagem}
                            onPress={() => setDialogAparencia(false)}
                        >
                            Fechar
                        </Button>
                    </Dialog.Actions>
                </Dialog>

                <Dialog
                    visible={dialogRemover}
                    onDismiss={() => setDialogRemover(false)}
                    style={{ backgroundColor: theme.colors.surface }}
                >
                    <Dialog.Title style={{ color: theme.colors.text }}>
                        Remover da biblioteca?
                    </Dialog.Title>
                    <Dialog.Content>
                        <Text style={{ color: theme.colors.textSecondary }}>
                            Deseja remover "{livro.titulo}" da sua biblioteca?
                            O histórico relacionado também poderá ser afetado.
                        </Text>
                    </Dialog.Content>
                    <Dialog.Actions>
                        <Button onPress={() => setDialogRemover(false)}>
                            Cancelar
                        </Button>
                        <Button
                            onPress={remover}
                            textColor={theme.colors.error}
                        >
                            Remover
                        </Button>
                    </Dialog.Actions>
                </Dialog>

                <Dialog
                    visible={Boolean(erro)}
                    onDismiss={() => setErro('')}
                    style={{ backgroundColor: theme.colors.surface }}
                >
                    <Dialog.Title style={{ color: theme.colors.text }}>
                        Não foi possível concluir
                    </Dialog.Title>
                    <Dialog.Content>
                        <Text style={{ color: theme.colors.textSecondary }}>
                            {erro}
                        </Text>
                    </Dialog.Content>
                    <Dialog.Actions>
                        <Button onPress={() => setErro('')}>
                            OK
                        </Button>
                    </Dialog.Actions>
                </Dialog>
            </Portal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    dateFieldRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10
    },
    datePickerButton: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        minHeight: 48
    },
    dateClearButton: {
        minWidth: 34,
        height: 48,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 12,
        marginTop: 8
    },
    dateInput: {
        borderWidth: 1,
        borderRadius: 12,
        paddingHorizontal: 14,
        paddingVertical: 11,
        fontSize: 16,
        marginTop: 8,
        marginBottom: 12
    },
    container: {
        flex: 1
    },
    loadingScreen: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center'
    },
    content: {
        paddingBottom: 130
    },
    topBar: {
        paddingHorizontal: 22,
        paddingTop: 10,
        flexDirection: 'row',
        justifyContent: 'space-between',
        zIndex: 20
    },
    circleButton: {
        width: 52,
        height: 52,
        borderRadius: 21,
        alignItems: 'center',
        justifyContent: 'center'
    },
    menu: {
        position: 'absolute',
        top: 70,
        right: 22,
        width: 245,
        borderWidth: 1,
        borderRadius: 22,
        paddingVertical: 8,
        elevation: 8,
        zIndex: 30
    },
    menuItem: {
        minHeight: 55,
        paddingHorizontal: 17,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12
    },
    menuText: {
        fontSize: 15,
        fontWeight: '600'
    },
    hero: {
        alignItems: 'center',
        paddingHorizontal: 28,
        marginTop: 10
    },
    bookAppearance: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12
    },
    spineButton: {
        width: 42,
        height: 200,
        borderWidth: 1.5,
        borderStyle: 'dashed',
        borderRadius: 7,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden'
    },
    heroSpine: {
        width: '100%',
        height: '100%'
    },
    spineEdit: {
        position: 'absolute',
        right: 3,
        bottom: 3,
        width: 22,
        height: 22,
        borderRadius: 11,
        alignItems: 'center',
        justifyContent: 'center'
    },
    cover: {
        width: 176,
        height: 264,
        borderRadius: 15,
        overflow: 'hidden'
    },
    stars: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        marginTop: 22
    },
    estrelaInterativa: {
        width: 44,
        height: 48,
        alignItems: 'center',
        justifyContent: 'center'
    },
    bookTitle: {
        textAlign: 'center',
        fontWeight: '700',
        marginTop: 22
    },
    author: {
        textAlign: 'center',
        marginTop: 7
    },
    statusButton: {
        minHeight: 42,
        borderWidth: 1,
        borderRadius: 16,
        paddingHorizontal: 14,
        marginTop: 18,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9
    },
    statusButtonText: {
        fontSize: 14,
        fontWeight: '700'
    },
    statusDescription: {
        fontSize: 13,
        marginBottom: 14
    },
    statusOption: {
        minHeight: 52,
        borderWidth: 1,
        borderRadius: 15,
        paddingHorizontal: 14,
        marginBottom: 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12
    },
    statusOptionText: {
        flex: 1,
        fontSize: 15,
        fontWeight: '600'
    },
    mainProgressTrack: {
        width: '78%',
        height: 11,
        borderRadius: 7,
        overflow: 'hidden',
        marginTop: 28
    },
    mainProgressFill: {
        height: '100%',
        borderRadius: 7
    },
    pageProgress: {
        fontSize: 14,
        fontWeight: '600'
    },
    mainProgressRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        marginTop: 11
    },
    editProgressButton: {
        minWidth: 36,
        minHeight: 36,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5
    },
    editProgressText: {
        fontSize: 13,
        fontWeight: '700'
    },
    editProgressHint: {
        fontSize: 13,
        lineHeight: 20,
        marginBottom: 14
    },
    editProgressInput: {
        minHeight: 50,
        borderWidth: 1,
        borderRadius: 13,
        paddingHorizontal: 14,
        fontSize: 16
    },
    editProgressLimit: {
        marginTop: 9,
        fontSize: 12
    },
    tabs: {
        flexDirection: 'row',
        marginHorizontal: 22,
        marginTop: 30,
        gap: 5
    },
    tab: {
        flex: 1,
        minHeight: 50,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 7
    },
    tabContent: {
        paddingHorizontal: 22,
        paddingTop: 22
    },
    card: {
        borderWidth: 1,
        borderRadius: 22,
        padding: 20,
        marginBottom: 18
    },
    cardLabel: {
        fontSize: 12,
        fontWeight: '800'
    },
    description: {
        marginTop: 16,
        lineHeight: 24,
        fontSize: 15
    },
    verMais: {
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        marginTop: 10
    },
    verMaisTexto: {
        fontSize: 14,
        fontWeight: '700'
    },
    infoRow: {
        flexDirection: 'row',
        gap: 13,
        marginBottom: 18
    },
    infoCard: {
        flex: 1,
        minHeight: 145,
        borderWidth: 1,
        borderRadius: 22,
        padding: 17
    },
    infoLabel: {
        marginTop: 15,
        fontSize: 12
    },
    infoValue: {
        marginTop: 9,
        fontSize: 28,
        fontWeight: '700'
    },
    informacoesActions: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        marginBottom: 16
    },
    informacoesHeaderText: {
        flex: 1
    },
    informacoesSectionTitle: {
        fontSize: 17,
        fontWeight: '700'
    },
    informacoesSubtitle: {
        fontSize: 11,
        marginTop: 4
    },
    informacoesEditButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        borderWidth: 1,
        borderRadius: 14,
        paddingHorizontal: 12,
        paddingVertical: 9
    },
    informacoesEditText: {
        fontSize: 13,
        fontWeight: '700'
    },
    informacoesScroll: {
        maxHeight: 430
    },
    informacoesHelper: {
        fontSize: 12,
        lineHeight: 18,
        marginBottom: 16
    },
    informacoesCampo: {
        marginBottom: 13
    },
    informacoesLabel: {
        fontSize: 13,
        fontWeight: '600',
        marginBottom: 6
    },
    informacoesInput: {
        height: 48,
        borderWidth: 1,
        borderRadius: 12,
        paddingHorizontal: 12,
        fontSize: 14
    },
    informacoesMultiline: {
        minHeight: 130,
        height: 130,
        paddingTop: 12
    },
    metadata: {
        fontSize: 14,
        marginVertical: 4
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center'
    },
    progressNumber: {
        fontSize: 25,
        fontWeight: '700'
    },
    progressTrack: {
        height: 12,
        borderRadius: 10,
        overflow: 'hidden',
        marginTop: 18
    },
    progressFill: {
        height: '100%'
    },
    progressDescription: {
        flex: 1,
        marginTop: 0
    },
    insightProgressFooter: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 10,
        justifyContent: 'space-between'
    },
    statsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        gap: 13
    },
    statCard: {
        width: '48%',
        minHeight: 160,
        borderWidth: 1,
        borderRadius: 22,
        padding: 18
    },
    statTitle: {
        fontSize: 12,
        marginTop: 14
    },
    statValue: {
        fontSize: 25,
        fontWeight: '700',
        marginTop: 9
    },
    ratingCard: {
        alignItems: 'center',
        paddingVertical: 30
    },
    ratingTitle: {
        fontWeight: '700'
    },
    ratingInstruction: {
        marginTop: 12,
        fontSize: 13,
        lineHeight: 19,
        textAlign: 'center'
    },
    ratingDescription: {
        marginTop: 15,
        fontSize: 14,
        fontWeight: '600',
        textAlign: 'center'
    },
    ratingSaving: {
        marginTop: 15,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 9
    },
    reviewTitle: {
        fontSize: 18,
        fontWeight: '700'
    },
    reviewDescription: {
        marginTop: 8,
        marginBottom: 15,
        fontSize: 13,
        lineHeight: 19
    },
    reviewInput: {
        minHeight: 145,
        borderWidth: 1,
        borderRadius: 16,
        padding: 14,
        fontSize: 14,
        lineHeight: 21
    },
    reviewCount: {
        fontSize: 11,
        textAlign: 'right',
        marginTop: 7
    },
    reviewButton: {
        borderRadius: 16,
        marginTop: 17
    },
    bottomActions: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        flexDirection: 'row',
        gap: 10,
        paddingHorizontal: 18,
        paddingTop: 12,
        paddingBottom: 18,
        borderTopWidth: 1
    },
    secondaryButton: {
        flex: 1.15,
        height: 58,
        borderWidth: 1.5,
        borderRadius: 19,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8
    },
    secondaryButtonText: {
        fontWeight: '700'
    },
    primaryButton: {
        flex: 1,
        height: 58,
        borderRadius: 19,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8
    },
    primaryButtonText: {
        fontWeight: '700'
    },
    appearanceScroll: {
        maxHeight: 490
    },
    appearanceExplanation: {
        fontSize: 12,
        lineHeight: 18,
        marginBottom: 16
    },
    appearanceCard: {
        alignItems: 'center',
        borderRadius: 20,
        padding: 16,
        marginBottom: 14
    },
    appearanceTitle: {
        alignSelf: 'flex-start',
        fontSize: 17,
        fontWeight: '700',
        marginBottom: 14
    },
    appearanceCover: {
        width: 104,
        height: 156,
        borderRadius: 9,
        overflow: 'hidden'
    },
    appearanceSpine: {
        width: 42,
        height: 168,
        borderRadius: 5,
        overflow: 'hidden'
    },
    spineEmpty: {
        alignItems: 'center',
        justifyContent: 'center'
    },
    appearanceStatus: {
        textAlign: 'center',
        fontSize: 11,
        marginTop: 11,
        marginBottom: 12
    },
    appearanceButton: {
        width: '100%',
        borderRadius: 15
    },
    savingArea: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 12
    }
});